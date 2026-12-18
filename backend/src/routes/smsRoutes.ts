import crypto from 'node:crypto';
import { Router } from 'express';
import {
  advanceSmsDeliveryStep,
  computeSmsCampaignStats,
  maskPhoneNumber,
} from '../../../src/lib/rules.ts';
import type {
  LanguageCode,
  SmsAudienceFilter,
  SmsCampaign,
  SmsEligibleRecipient,
  SmsRecipientDelivery,
  UserRole,
} from '../../../src/types/domain.ts';
import { getSupabaseAdmin } from '../integrations/supabase.ts';
import { authenticateRequest, requireAction } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { recordAuditLog } from '../services/auditService.ts';
import { getDemoState } from '../services/demoStore.ts';
import { createSmsCampaignSchema, simulateSmsStepSchema } from '../validators/schemas.ts';

export const smsRouter = Router();

// In-memory live-mode fallback ONLY used when 003_sms_campaigns.sql has not been applied to Supabase yet
const liveMemoryFallbackCampaigns: SmsCampaign[] = [];

function ensureDemoPrefix(text: string): string {
  const trimmed = text.trim();
  if (trimmed.toUpperCase().includes('DEMO') && trimmed.toUpperCase().includes('NOT ACTUALLY SENT')) {
    return trimmed;
  }
  return `[DEMO — NOT ACTUALLY SENT] ${trimmed}`;
}

function isMissingSmsTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const msg = (error.message || '').toLowerCase();
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    msg.includes('sms_campaigns') ||
    msg.includes('does not exist')
  );
}

interface RawRecipientSource {
  id: string;
  fullName: string;
  role: UserRole;
  city?: string;
  phone?: string;
  preferredLanguage: LanguageCode;
  isActive: boolean;
}

function filterEligibleRecipients(
  users: RawRecipientSource[],
  filter: SmsAudienceFilter,
  targetCity?: string,
  selectedUserIds?: string[],
): RawRecipientSource[] {
  const withPhone = users.filter((u) => u.isActive && Boolean(u.phone && u.phone.trim().length >= 7));
  switch (filter) {
    case 'all_citizens_with_phone':
      return withPhone.filter((u) => u.role === 'citizen');
    case 'all_users_with_phone':
      return withPhone;
    case 'city_residents': {
      const normalized = (targetCity || '').trim().toLowerCase();
      if (!normalized) return withPhone.filter((u) => u.role === 'citizen');
      return withPhone.filter((u) => (u.city || '').toLowerCase().includes(normalized));
    }
    case 'responders_only':
      return withPhone.filter((u) => u.role === 'emergency_responder');
    case 'custom_selection': {
      const set = new Set(selectedUserIds || []);
      return withPhone.filter((u) => set.has(u.id));
    }
    default:
      return withPhone;
  }
}

function pickLocalizedText(
  lang: LanguageCode,
  msg: { en: string; kn: string; hi: string },
): string {
  if (lang === 'kn') return msg.kn;
  if (lang === 'hi') return msg.hi;
  return msg.en;
}

function mapCampaignRow(
  row: Record<string, unknown>,
  deliveries: SmsRecipientDelivery[],
): SmsCampaign {
  return {
    id: String(row.id),
    alertId: row.alert_id ? String(row.alert_id) : null,
    title: String(row.title),
    severity: row.severity as SmsCampaign['severity'],
    affectedArea: String(row.affected_area),
    audienceFilter: row.audience_filter as SmsAudienceFilter,
    targetCity: row.target_city ? String(row.target_city) : undefined,
    messageEn: String(row.message_en),
    messageKn: String(row.message_kn),
    messageHi: String(row.message_hi),
    totalRecipients: Number(row.total_recipients ?? deliveries.length),
    queuedCount: Number(row.queued_count ?? 0),
    sentCount: Number(row.sent_count ?? 0),
    deliveredCount: Number(row.delivered_count ?? 0),
    failedCount: Number(row.failed_count ?? 0),
    isDemoSimulation: true,
    createdBy: String(row.created_by),
    createdByName: row.created_by_name ? String(row.created_by_name) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    deliveries,
  };
}

async function fetchLiveRecipients(): Promise<RawRecipientSource[]> {
  const admin = getSupabaseAdmin();
  if (!admin) return [];

  const [{ data: profiles }, { data: roles }] = await Promise.all([
    admin.from('profiles').select('id, full_name, phone, city, preferred_language, is_active'),
    admin.from('user_roles').select('user_id, role, is_active'),
  ]);

  const roleMap = new Map<string, UserRole>();
  for (const r of roles || []) {
    if (r.is_active) {
      roleMap.set(String(r.user_id), (r.role || 'citizen') as UserRole);
    }
  }

  return (profiles || []).map((p) => ({
    id: String(p.id),
    fullName: String(p.full_name),
    role: roleMap.get(String(p.id)) || 'citizen',
    city: p.city ? String(p.city) : undefined,
    phone: p.phone ? String(p.phone) : undefined,
    preferredLanguage: (p.preferred_language || 'en') as LanguageCode,
    isActive: Boolean(p.is_active),
  }));
}

function summarizeAllCampaigns(campaigns: SmsCampaign[]) {
  const totalCampaigns = campaigns.length;
  const totalTargeted = campaigns.reduce((sum, c) => sum + c.totalRecipients, 0);
  const queuedCount = campaigns.reduce((sum, c) => sum + c.queuedCount, 0);
  const sentCount = campaigns.reduce((sum, c) => sum + c.sentCount, 0);
  const deliveredCount = campaigns.reduce((sum, c) => sum + c.deliveredCount, 0);
  const failedCount = campaigns.reduce((sum, c) => sum + c.failedCount, 0);
  const completedDenominator = deliveredCount + failedCount;
  const deliveryRatePercent =
    completedDenominator > 0 ? Math.round((deliveredCount / completedDenominator) * 100) : 0;

  return {
    totalCampaigns,
    totalTargeted,
    queuedCount,
    sentCount,
    deliveredCount,
    failedCount,
    deliveryRatePercent,
  };
}

// List Simulated SMS Campaigns + Eligible Recipients + Delivery Analytics (Government Official Only)
smsRouter.get(
  '/sms-campaigns',
  authenticateRequest,
  requireAction('manage_sms_campaigns'),
  async (req, res, next) => {
    try {
      const user = req.user!;
      if (user.isDemo) {
        const state = getDemoState();
        const eligibleRecipients: SmsEligibleRecipient[] = state.users
          .filter((u) => u.isActive)
          .map((u) => ({
            id: u.id,
            fullName: u.fullName,
            role: u.role,
            city: u.city,
            preferredLanguage: u.preferredLanguage,
            maskedPhone: u.phone ? maskPhoneNumber(u.phone) : null,
            hasPhone: Boolean(u.phone && u.phone.trim().length >= 7),
            phoneVerified: false,
          }));

        res.json({
          campaigns: state.smsCampaigns,
          eligibleRecipients,
          stats: summarizeAllCampaigns(state.smsCampaigns),
          storage: 'demo',
          migrationRequired: false,
        });
        return;
      }

      const rawUsers = await fetchLiveRecipients();
      const eligibleRecipients: SmsEligibleRecipient[] = rawUsers
        .filter((u) => u.isActive)
        .map((u) => ({
          id: u.id,
          fullName: u.fullName,
          role: u.role,
          city: u.city,
          preferredLanguage: u.preferredLanguage,
          maskedPhone: u.phone ? maskPhoneNumber(u.phone) : null,
          hasPhone: Boolean(u.phone && u.phone.trim().length >= 7),
          phoneVerified: false,
        }));

      const admin = getSupabaseAdmin()!;
      const { data: campRows, error: campErr } = await admin
        .from('sms_campaigns')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(40);

      if (campErr && isMissingSmsTableError(campErr)) {
        res.json({
          campaigns: liveMemoryFallbackCampaigns,
          eligibleRecipients,
          stats: summarizeAllCampaigns(liveMemoryFallbackCampaigns),
          storage: 'memory_fallback',
          migrationRequired: true,
        });
        return;
      }

      if (campErr) throw new AppError(500, campErr.message, 'SMS_FETCH_FAILED');

      const campaignIds = (campRows || []).map((c) => String(c.id));
      const deliveriesByCamp = new Map<string, SmsRecipientDelivery[]>();
      if (campaignIds.length > 0) {
        const { data: delRows } = await admin
          .from('sms_campaign_deliveries')
          .select('*')
          .in('campaign_id', campaignIds)
          .order('updated_at', { ascending: false });

        for (const d of delRows || []) {
          const cid = String(d.campaign_id);
          const list = deliveriesByCamp.get(cid) || [];
          list.push({
            id: String(d.id),
            campaignId: cid,
            recipientUserId: d.recipient_user_id ? String(d.recipient_user_id) : null,
            recipientName: String(d.recipient_name),
            maskedPhone: String(d.masked_phone),
            phoneVerified: false,
            preferredLanguage: (d.preferred_language || 'en') as LanguageCode,
            localizedMessage: String(d.localized_message),
            status: d.status as SmsRecipientDelivery['status'],
            statusNote: d.status_note ? String(d.status_note) : undefined,
            updatedAt: String(d.updated_at),
          });
          deliveriesByCamp.set(cid, list);
        }
      }

      const mapped = (campRows || []).map((c) =>
        mapCampaignRow(c, deliveriesByCamp.get(String(c.id)) || []),
      );

      res.json({
        campaigns: mapped,
        eligibleRecipients,
        stats: summarizeAllCampaigns(mapped),
        storage: 'supabase',
        migrationRequired: false,
      });
    } catch (err) {
      next(err);
    }
  },
);

// Create a New Simulated SMS Campaign (DEMO — NOT ACTUALLY SENT)
smsRouter.post(
  '/sms-campaigns',
  authenticateRequest,
  requireAction('manage_sms_campaigns'),
  async (req, res, next) => {
    try {
      const body = createSmsCampaignSchema.parse(req.body);
      const user = req.user!;
      const nowIso = new Date().toISOString();

      const msgEn = ensureDemoPrefix(body.messageEn);
      const msgKn = ensureDemoPrefix(body.messageKn);
      const msgHi = ensureDemoPrefix(body.messageHi);
      const title = ensureDemoPrefix(body.title);

      const sourceUsers: RawRecipientSource[] = user.isDemo
        ? getDemoState().users.map((u) => ({
            id: u.id,
            fullName: u.fullName,
            role: u.role,
            city: u.city,
            phone: u.phone,
            preferredLanguage: u.preferredLanguage,
            isActive: u.isActive,
          }))
        : await fetchLiveRecipients();

      const matched = filterEligibleRecipients(
        sourceUsers,
        body.audienceFilter,
        body.targetCity,
        body.selectedUserIds,
      );

      if (matched.length === 0) {
        throw new AppError(
          400,
          'No eligible recipients with saved mobile numbers match the selected audience filter.',
          'NO_SMS_RECIPIENTS',
        );
      }

      const campaignId = user.isDemo
        ? `demo-sms-${crypto.randomUUID().slice(0, 8)}`
        : crypto.randomUUID();

      const deliveries: SmsRecipientDelivery[] = matched.map((r) => ({
        id: crypto.randomUUID(),
        campaignId,
        recipientUserId: r.id,
        recipientName: r.fullName,
        maskedPhone: maskPhoneNumber(r.phone!),
        phoneVerified: false,
        preferredLanguage: r.preferredLanguage,
        localizedMessage: pickLocalizedText(r.preferredLanguage, {
          en: msgEn,
          kn: msgKn,
          hi: msgHi,
        }),
        status: 'queued',
        statusNote: 'DEMO SIMULATION — Queued in simulator (not sent to any telecom gateway).',
        updatedAt: nowIso,
      }));

      const counts = computeSmsCampaignStats(deliveries);

      const campaign: SmsCampaign = {
        id: campaignId,
        alertId: body.alertId || null,
        title,
        severity: body.severity,
        affectedArea: body.affectedArea,
        audienceFilter: body.audienceFilter,
        targetCity: body.targetCity,
        messageEn: msgEn,
        messageKn: msgKn,
        messageHi: msgHi,
        totalRecipients: counts.totalRecipients,
        queuedCount: counts.queuedCount,
        sentCount: counts.sentCount,
        deliveredCount: counts.deliveredCount,
        failedCount: counts.failedCount,
        isDemoSimulation: true,
        createdBy: user.id,
        createdByName: user.fullName,
        createdAt: nowIso,
        updatedAt: nowIso,
        deliveries,
      };

      if (user.isDemo) {
        getDemoState().smsCampaigns.unshift(campaign);
        await recordAuditLog({
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          action: 'SIMULATED_SMS_CAMPAIGN_QUEUED',
          resourceType: 'sms_campaign',
          resourceId: campaign.id,
          details: { totalRecipients: campaign.totalRecipients, audience: body.audienceFilter, mode: 'demo_simulation' },
          isDemo: true,
        });
        res.status(201).json({ campaign, storage: 'demo' });
        return;
      }

      const admin = getSupabaseAdmin()!;
      const { error: insertErr } = await admin.from('sms_campaigns').insert({
        id: campaignId,
        alert_id: body.alertId || null,
        title,
        severity: body.severity,
        affected_area: body.affectedArea,
        audience_filter: body.audienceFilter,
        target_city: body.targetCity ?? null,
        message_en: msgEn,
        message_kn: msgKn,
        message_hi: msgHi,
        total_recipients: counts.totalRecipients,
        queued_count: counts.queuedCount,
        sent_count: counts.sentCount,
        delivered_count: counts.deliveredCount,
        failed_count: counts.failedCount,
        is_demo_simulation: true,
        created_by: user.id,
        created_by_name: user.fullName,
        created_at: nowIso,
        updated_at: nowIso,
      });

      if (insertErr && isMissingSmsTableError(insertErr)) {
        liveMemoryFallbackCampaigns.unshift(campaign);
        await recordAuditLog({
          actorId: user.id,
          actorRole: user.role,
          action: 'SIMULATED_SMS_CAMPAIGN_QUEUED',
          resourceType: 'sms_campaign',
          resourceId: campaign.id,
          details: { totalRecipients: campaign.totalRecipients, storage: 'memory_fallback' },
          ipAddress: req.ip,
          isDemo: false,
        });
        res.status(201).json({ campaign, storage: 'memory_fallback', migrationRequired: true });
        return;
      }

      if (insertErr) throw new AppError(400, insertErr.message, 'SMS_CAMPAIGN_CREATE_FAILED');

      const { error: delErr } = await admin.from('sms_campaign_deliveries').insert(
        deliveries.map((d) => ({
          id: d.id,
          campaign_id: campaignId,
          recipient_user_id: d.recipientUserId,
          recipient_name: d.recipientName,
          masked_phone: d.maskedPhone,
          phone_verified: false,
          preferred_language: d.preferredLanguage,
          localized_message: d.localizedMessage,
          status: d.status,
          status_note: d.statusNote,
          updated_at: d.updatedAt,
        })),
      );
      if (delErr) throw new AppError(400, delErr.message, 'SMS_DELIVERIES_CREATE_FAILED');

      await recordAuditLog({
        actorId: user.id,
        actorRole: user.role,
        action: 'SIMULATED_SMS_CAMPAIGN_QUEUED',
        resourceType: 'sms_campaign',
        resourceId: campaignId,
        details: { totalRecipients: counts.totalRecipients, audience: body.audienceFilter },
        ipAddress: req.ip,
        isDemo: false,
      });

      res.status(201).json({ campaign, storage: 'supabase', migrationRequired: false });
    } catch (err) {
      next(err);
    }
  },
);

// Advance Simulation Lifecycle (queued -> sent -> delivered / failed)
smsRouter.post(
  '/sms-campaigns/:id/simulate',
  authenticateRequest,
  requireAction('manage_sms_campaigns'),
  async (req, res, next) => {
    try {
      const body = simulateSmsStepSchema.parse(req.body || {});
      const campaignId = req.params.id;
      const user = req.user!;
      const nowIso = new Date().toISOString();

      if (user.isDemo) {
        const campaign = getDemoState().smsCampaigns.find((c) => c.id === campaignId);
        if (!campaign) throw new AppError(404, 'Simulated SMS campaign not found.', 'NOT_FOUND');

        const nextDeliveries = advanceSmsDeliveryStep(campaign.deliveries, body.mode, nowIso);
        const stats = computeSmsCampaignStats(nextDeliveries);
        campaign.deliveries = nextDeliveries;
        campaign.queuedCount = stats.queuedCount;
        campaign.sentCount = stats.sentCount;
        campaign.deliveredCount = stats.deliveredCount;
        campaign.failedCount = stats.failedCount;
        campaign.updatedAt = nowIso;

        await recordAuditLog({
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          action: 'SIMULATED_SMS_STEP_EXECUTED',
          resourceType: 'sms_campaign',
          resourceId: campaign.id,
          details: { mode: body.mode, ...stats },
          isDemo: true,
        });

        res.json({ campaign });
        return;
      }

      const memCampaign = liveMemoryFallbackCampaigns.find((c) => c.id === campaignId);
      const admin = getSupabaseAdmin()!;
      const { data: campRow, error: campErr } = await admin
        .from('sms_campaigns')
        .select('*')
        .eq('id', campaignId)
        .maybeSingle();

      if (campErr && isMissingSmsTableError(campErr)) {
        if (!memCampaign) throw new AppError(404, 'Simulated SMS campaign not found.', 'NOT_FOUND');
        const nextDeliveries = advanceSmsDeliveryStep(memCampaign.deliveries, body.mode, nowIso);
        const stats = computeSmsCampaignStats(nextDeliveries);
        memCampaign.deliveries = nextDeliveries;
        memCampaign.queuedCount = stats.queuedCount;
        memCampaign.sentCount = stats.sentCount;
        memCampaign.deliveredCount = stats.deliveredCount;
        memCampaign.failedCount = stats.failedCount;
        memCampaign.updatedAt = nowIso;

        res.json({ campaign: memCampaign, storage: 'memory_fallback' });
        return;
      }

      if (!campRow) throw new AppError(404, 'Simulated SMS campaign not found.', 'NOT_FOUND');

      const { data: delRows } = await admin
        .from('sms_campaign_deliveries')
        .select('*')
        .eq('campaign_id', campaignId);

      const currentDeliveries: SmsRecipientDelivery[] = (delRows || []).map((d) => ({
        id: String(d.id),
        campaignId,
        recipientUserId: d.recipient_user_id ? String(d.recipient_user_id) : null,
        recipientName: String(d.recipient_name),
        maskedPhone: String(d.masked_phone),
        phoneVerified: false,
        preferredLanguage: (d.preferred_language || 'en') as LanguageCode,
        localizedMessage: String(d.localized_message),
        status: d.status as SmsRecipientDelivery['status'],
        statusNote: d.status_note ? String(d.status_note) : undefined,
        updatedAt: String(d.updated_at),
      }));

      const nextDeliveries = advanceSmsDeliveryStep(currentDeliveries, body.mode, nowIso);
      const stats = computeSmsCampaignStats(nextDeliveries);

      await Promise.all([
        ...nextDeliveries.map((d) =>
          admin
            .from('sms_campaign_deliveries')
            .update({ status: d.status, status_note: d.statusNote, updated_at: d.updatedAt })
            .eq('id', d.id),
        ),
        admin
          .from('sms_campaigns')
          .update({
            queued_count: stats.queuedCount,
            sent_count: stats.sentCount,
            delivered_count: stats.deliveredCount,
            failed_count: stats.failedCount,
            updated_at: nowIso,
          })
          .eq('id', campaignId),
      ]);

      await recordAuditLog({
        actorId: user.id,
        actorRole: user.role,
        action: 'SIMULATED_SMS_STEP_EXECUTED',
        resourceType: 'sms_campaign',
        resourceId: campaignId,
        details: { mode: body.mode, ...stats },
        ipAddress: req.ip,
        isDemo: false,
      });

      res.json({
        campaign: mapCampaignRow(
          {
            ...campRow,
            queued_count: stats.queuedCount,
            sent_count: stats.sentCount,
            delivered_count: stats.deliveredCount,
            failed_count: stats.failedCount,
            updated_at: nowIso,
          },
          nextDeliveries,
        ),
      });
    } catch (err) {
      next(err);
    }
  },
);
