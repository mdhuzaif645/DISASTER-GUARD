import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import type {
  CommunityReport,
  EmergencyContact,
  FamilyMember,
  SafetyCheckIn,
} from '../../../src/types/domain.ts';
import { isGeminiConfigured } from '../config/env.ts';
import { askDisasterAssistant, GeminiUpstreamError } from '../integrations/gemini.ts';
import { getSupabaseAdmin } from '../integrations/supabase.ts';
import { authenticateRequest, optionalAuth, requireAction } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { createNotification, recordAuditLog } from '../services/auditService.ts';
import { getDemoState, OFFICIAL_PREPAREDNESS_GUIDES } from '../services/demoStore.ts';
import {
  aiChatSchema,
  createReportSchema,
  emergencyContactSchema,
  familyMemberSchema,
  moderateReportSchema,
  notificationPrefsSchema,
  safetyCheckInSchema,
} from '../validators/schemas.ts';

export const communityRouter = Router();

const uploadsDir = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const reportUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.jpg';
      cb(null, `report-${crypto.randomUUID()}${safeExt}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      cb(new AppError(400, 'Only JPEG, PNG, and WebP images are permitted.', 'INVALID_FILE_TYPE'));
      return;
    }
    cb(null, true);
  },
});

// ---------------- COMMUNITY HAZARD REPORTS ----------------

communityRouter.get('/reports', optionalAuth, async (req, res, next) => {
  try {
    const wantsDemo = req.user?.isDemo || req.query.demo === 'true';
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';

    if (wantsDemo) {
      let list = getDemoState().reports;
      if (req.user?.role !== 'government_official') {
        list = list.filter(
          (r) => r.status === 'Verified' || r.status === 'Resolved' || r.reporterId === req.user?.id,
        );
      }
      if (statusFilter && statusFilter !== 'all') {
        list = list.filter((r) => r.status === statusFilter);
      }
      res.json({ reports: list, source: 'demo' });
      return;
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      res.json({ reports: [], source: 'unconfigured' });
      return;
    }

    let query = admin.from('community_reports').select('*').eq('is_demo', false).order('created_at', { ascending: false });
    if (req.user?.role !== 'government_official') {
      if (req.user) {
        query = query.or(`status.in.(Verified,Resolved),reporter_id.eq.${req.user.id}`);
      } else {
        query = query.in('status', ['Verified', 'Resolved']);
      }
    }
    if (statusFilter && statusFilter !== 'all') {
      query = query.eq('status', statusFilter);
    }

    const { data, error } = await query;
    if (error) throw new AppError(500, error.message, 'REPORTS_FETCH_FAILED');

    const reports: CommunityReport[] = (data || []).map((r) => ({
      id: String(r.id),
      reporterId: r.reporter_id === req.user?.id || req.user?.role === 'government_official' ? String(r.reporter_id) : 'protected',
      reporterLabel: 'Community Member (Identity Protected)',
      category: r.category as CommunityReport['category'],
      description: String(r.description),
      locationText: String(r.location_text),
      latitude: r.latitude != null ? Number(r.latitude) : null,
      longitude: r.longitude != null ? Number(r.longitude) : null,
      imageUrl: r.image_path ? String(r.image_path) : undefined,
      status: r.status as CommunityReport['status'],
      isDemo: false,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));

    res.json({ reports, source: 'supabase' });
  } catch (err) {
    next(err);
  }
});

communityRouter.post(
  '/reports',
  authenticateRequest,
  requireAction('submit_report'),
  reportUpload.single('image'),
  async (req, res, next) => {
    try {
      const body = createReportSchema.parse(req.body);
      const user = req.user!;
      const imageUrl = req.file ? `/uploads/${req.file.filename}` : undefined;
      const nowIso = new Date().toISOString();

      if (user.isDemo) {
        const created: CommunityReport = {
          id: `demo-rep-${crypto.randomUUID().slice(0, 8)}`,
          reporterId: user.id,
          reporterLabel: 'Community Member (Protected)',
          category: body.category,
          description: body.description,
          locationText: body.locationText,
          latitude: body.latitude ?? null,
          longitude: body.longitude ?? null,
          imageUrl,
          status: 'Submitted',
          isDemo: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        getDemoState().reports.unshift(created);
        res.status(201).json({ report: created });
        return;
      }

      const admin = getSupabaseAdmin()!;
      const { data, error } = await admin
        .from('community_reports')
        .insert({
          reporter_id: user.id,
          category: body.category,
          description: body.description,
          location_text: body.locationText,
          latitude: body.latitude ?? null,
          longitude: body.longitude ?? null,
          image_path: imageUrl ?? null,
          status: 'Submitted',
          is_demo: false,
        })
        .select('*')
        .single();

      if (error) throw new AppError(400, error.message, 'REPORT_CREATE_FAILED');
      res.status(201).json({
        report: {
          id: String(data.id),
          reporterId: user.id,
          reporterLabel: 'Community Member (Protected)',
          category: body.category,
          description: body.description,
          locationText: body.locationText,
          latitude: body.latitude ?? null,
          longitude: body.longitude ?? null,
          imageUrl,
          status: 'Submitted',
          isDemo: false,
          createdAt: String(data.created_at),
          updatedAt: String(data.updated_at),
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

communityRouter.patch(
  '/reports/:id/moderate',
  authenticateRequest,
  requireAction('moderate_community_report'),
  async (req, res, next) => {
    try {
      const body = moderateReportSchema.parse(req.body);
      const reportId = req.params.id;
      const user = req.user!;
      const nowIso = new Date().toISOString();

      if (user.isDemo) {
        const target = getDemoState().reports.find((r) => r.id === reportId);
        if (!target) throw new AppError(404, 'Community report not found.', 'NOT_FOUND');
        target.status = body.status;
        if (body.moderationNote) target.moderationNote = body.moderationNote;
        target.updatedAt = nowIso;

        await createNotification({
          userId: target.reporterId,
          eventType: 'report_moderation',
          title: `[Demo] Hazard Report ${body.status}`,
          body: `Your ${target.category} report at ${target.locationText} is now marked ${body.status}.`,
          linkPath: '/app/reports',
          isDemo: true,
        });
        await recordAuditLog({
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          action: 'MODERATE_REPORT',
          resourceType: 'community_report',
          resourceId: target.id,
          details: { status: body.status, note: body.moderationNote },
          isDemo: true,
        });

        res.json({ report: target });
        return;
      }

      const admin = getSupabaseAdmin()!;
      const { data: current } = await admin
        .from('community_reports')
        .select('*')
        .eq('id', reportId)
        .maybeSingle();
      if (!current) throw new AppError(404, 'Community report not found.', 'NOT_FOUND');

      const { data: updated, error } = await admin
        .from('community_reports')
        .update({ status: body.status })
        .eq('id', reportId)
        .select('*')
        .single();

      if (error) throw new AppError(400, error.message, 'MODERATION_FAILED');

      await admin.from('report_moderation_history').insert({
        report_id: reportId,
        moderator_id: user.id,
        previous_status: current.status,
        new_status: body.status,
        moderation_note: body.moderationNote ?? null,
      });

      await createNotification({
        userId: String(current.reporter_id),
        eventType: 'report_moderation',
        title: `Hazard Report ${body.status}`,
        body: `Your ${current.category} report has been marked ${body.status}.`,
        linkPath: '/app/reports',
        isDemo: false,
      });

      await recordAuditLog({
        actorId: user.id,
        actorRole: user.role,
        action: 'MODERATE_REPORT',
        resourceType: 'community_report',
        resourceId: reportId,
        details: { newStatus: body.status },
        ipAddress: req.ip,
        isDemo: false,
      });

      res.json({ report: updated });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------- PREPAREDNESS GUIDES ----------------

communityRouter.get('/preparedness', async (_req, res, next) => {
  try {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data } = await admin.from('preparedness_guides').select('*').order('category');
      if (data && data.length > 0) {
        res.json({
          guides: data.map((g) => ({
            id: String(g.id),
            slug: String(g.slug),
            category: String(g.category),
            title: String(g.title),
            beforeSteps: g.before_steps || [],
            duringSteps: g.during_steps || [],
            afterSteps: g.after_steps || [],
            kitItems: g.kit_items || [],
            precautions: g.precautions || [],
            avoidActions: g.avoid_actions || [],
            sourceName: String(g.source_name),
            sourceUrl: g.source_url ? String(g.source_url) : undefined,
            reviewedAt: String(g.reviewed_at),
          })),
          source: 'supabase',
        });
        return;
      }
    }
    res.json({ guides: OFFICIAL_PREPAREDNESS_GUIDES, source: 'reference_bundle' });
  } catch (err) {
    next(err);
  }
});

// ---------------- FAMILY SAFETY & CONTACTS ----------------

communityRouter.get('/family', authenticateRequest, async (req, res, next) => {
  try {
    const user = req.user!;
    if (user.isDemo) {
      const contacts = getDemoState().contacts.filter((c) => c.userId === user.id);
      const members = getDemoState().familyMembers[user.id] || [];
      const checkIns = getDemoState().checkIns.filter((c) => c.userId === user.id);
      res.json({ contacts, members, checkIns, source: 'demo' });
      return;
    }

    const admin = getSupabaseAdmin()!;
    const [{ data: contactRows }, { data: groupRows }, { data: checkinRows }] = await Promise.all([
      admin.from('emergency_contacts').select('*').eq('user_id', user.id).order('created_at'),
      admin.from('family_groups').select('*, family_members(*)').eq('owner_id', user.id),
      admin
        .from('safety_checkins')
        .select('*')
        .eq('user_id', user.id)
        .order('checked_in_at', { ascending: false })
        .limit(20),
    ]);

    const contacts: EmergencyContact[] = (contactRows || []).map((c) => ({
      id: String(c.id),
      userId: String(c.user_id),
      name: String(c.name),
      relationship: String(c.relationship),
      phone: String(c.phone),
      email: c.email ? String(c.email) : undefined,
      notes: c.notes ? String(c.notes) : undefined,
    }));

    const members: FamilyMember[] = ((groupRows?.[0]?.family_members as Array<Record<string, unknown>>) || []).map(
      (m) => ({
        id: String(m.id),
        displayName: String(m.display_name),
        relationship: String(m.relationship),
        phone: m.phone ? String(m.phone) : undefined,
        shareLocationConsent: Boolean(m.share_location_consent),
        lastStatus: 'unknown',
      }),
    );

    const checkIns: SafetyCheckIn[] = (checkinRows || []).map((c) => ({
      id: String(c.id),
      userId: String(c.user_id),
      userName: user.fullName,
      status: c.status as SafetyCheckIn['status'],
      message: c.message ? String(c.message) : undefined,
      latitude: c.location_shared && c.latitude != null ? Number(c.latitude) : null,
      longitude: c.location_shared && c.longitude != null ? Number(c.longitude) : null,
      locationShared: Boolean(c.location_shared),
      checkedInAt: String(c.checked_in_at),
    }));

    res.json({ contacts, members, checkIns, source: 'supabase' });
  } catch (err) {
    next(err);
  }
});

communityRouter.post('/family/contacts', authenticateRequest, async (req, res, next) => {
  try {
    const body = emergencyContactSchema.parse(req.body);
    const user = req.user!;

    if (user.isDemo) {
      const created: EmergencyContact = {
        id: `demo-contact-${crypto.randomUUID().slice(0, 8)}`,
        userId: user.id,
        name: body.name,
        relationship: body.relationship,
        phone: body.phone,
        email: body.email || undefined,
        notes: body.notes || undefined,
      };
      getDemoState().contacts.push(created);
      res.status(201).json({ contact: created });
      return;
    }

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('emergency_contacts')
      .insert({
        user_id: user.id,
        name: body.name,
        relationship: body.relationship,
        phone: body.phone,
        email: body.email || null,
        notes: body.notes || null,
      })
      .select('*')
      .single();

    if (error) throw new AppError(400, error.message, 'CONTACT_CREATE_FAILED');
    res.status(201).json({
      contact: {
        id: String(data.id),
        userId: user.id,
        name: body.name,
        relationship: body.relationship,
        phone: body.phone,
        email: body.email || undefined,
        notes: body.notes || undefined,
      },
    });
  } catch (err) {
    next(err);
  }
});

communityRouter.delete('/family/contacts/:id', authenticateRequest, async (req, res, next) => {
  try {
    const user = req.user!;
    const contactId = req.params.id;
    if (user.isDemo) {
      getDemoState().contacts = getDemoState().contacts.filter(
        (c) => !(c.id === contactId && c.userId === user.id),
      );
      res.json({ deleted: true });
      return;
    }
    const admin = getSupabaseAdmin()!;
    await admin.from('emergency_contacts').delete().eq('id', contactId).eq('user_id', user.id);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

communityRouter.post('/family/members', authenticateRequest, async (req, res, next) => {
  try {
    const body = familyMemberSchema.parse(req.body);
    const user = req.user!;
    if (user.isDemo) {
      const list = getDemoState().familyMembers[user.id] || [];
      const created: FamilyMember = {
        id: `fm-${crypto.randomUUID().slice(0, 8)}`,
        displayName: body.displayName,
        relationship: body.relationship,
        phone: body.phone,
        shareLocationConsent: body.shareLocationConsent,
        lastStatus: 'unknown',
      };
      list.push(created);
      getDemoState().familyMembers[user.id] = list;
      res.status(201).json({ member: created });
      return;
    }

    const admin = getSupabaseAdmin()!;
    let { data: group } = await admin
      .from('family_groups')
      .select('id')
      .eq('owner_id', user.id)
      .maybeSingle();

    if (!group) {
      const { data: createdGroup } = await admin
        .from('family_groups')
        .insert({ owner_id: user.id, name: `${user.fullName}'s Household` })
        .select('id')
        .single();
      group = createdGroup;
    }

    const { data, error } = await admin
      .from('family_members')
      .insert({
        group_id: group!.id,
        display_name: body.displayName,
        relationship: body.relationship,
        phone: body.phone ?? null,
        share_location_consent: body.shareLocationConsent,
      })
      .select('*')
      .single();

    if (error) throw new AppError(400, error.message, 'FAMILY_MEMBER_FAILED');
    res.status(201).json({
      member: {
        id: String(data.id),
        displayName: body.displayName,
        relationship: body.relationship,
        phone: body.phone,
        shareLocationConsent: body.shareLocationConsent,
        lastStatus: 'unknown',
      },
    });
  } catch (err) {
    next(err);
  }
});

communityRouter.post('/family/checkin', authenticateRequest, async (req, res, next) => {
  try {
    const body = safetyCheckInSchema.parse(req.body);
    const user = req.user!;
    const nowIso = new Date().toISOString();

    // Privacy safeguard: never store or expose coordinates unless explicit shareLocation consent is true
    const lat = body.shareLocation ? body.latitude ?? null : null;
    const lng = body.shareLocation ? body.longitude ?? null : null;

    if (user.isDemo) {
      const created: SafetyCheckIn = {
        id: `chk-${crypto.randomUUID().slice(0, 8)}`,
        userId: user.id,
        userName: user.fullName,
        status: body.status,
        message: body.message,
        latitude: lat,
        longitude: lng,
        locationShared: body.shareLocation,
        checkedInAt: nowIso,
      };
      getDemoState().checkIns.unshift(created);
      await createNotification({
        userId: user.id,
        eventType: 'family_checkin',
        title: `[Demo] Safety Check-in Recorded (${body.status.replace('_', ' ')})`,
        body: body.message || 'Household safety check-in updated.',
        linkPath: '/app/family',
        isDemo: true,
      });
      res.status(201).json({ checkIn: created });
      return;
    }

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('safety_checkins')
      .insert({
        user_id: user.id,
        status: body.status,
        message: body.message ?? null,
        latitude: lat,
        longitude: lng,
        location_shared: body.shareLocation,
      })
      .select('*')
      .single();

    if (error) throw new AppError(400, error.message, 'CHECKIN_FAILED');

    await createNotification({
      userId: user.id,
      eventType: 'family_checkin',
      title: `Safety Check-in Recorded (${body.status.replace('_', ' ')})`,
      body: body.message || 'Household safety check-in updated.',
      linkPath: '/app/family',
      isDemo: false,
    });

    res.status(201).json({
      checkIn: {
        id: String(data.id),
        userId: user.id,
        userName: user.fullName,
        status: body.status,
        message: body.message,
        latitude: lat,
        longitude: lng,
        locationShared: body.shareLocation,
        checkedInAt: String(data.checked_in_at),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---------------- NOTIFICATIONS ----------------

communityRouter.get('/notifications', authenticateRequest, async (req, res, next) => {
  try {
    const user = req.user!;
    if (user.isDemo) {
      const notifications = getDemoState().notifications.filter((n) => n.userId === user.id);
      const preferences = getDemoState().preferencesByUser[user.id] ?? {
        alertsEnabled: true,
        sosUpdatesEnabled: true,
        reportsEnabled: true,
        familyCheckinsEnabled: true,
        shelterUpdatesEnabled: true,
      };
      res.json({ notifications, preferences });
      return;
    }

    const admin = getSupabaseAdmin()!;
    const [{ data: notifs }, { data: prefs }] = await Promise.all([
      admin
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50),
      admin
        .from('user_notification_preferences')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle(),
    ]);

    res.json({
      notifications: (notifs || []).map((n) => ({
        id: String(n.id),
        userId: String(n.user_id),
        eventType: String(n.event_type),
        title: String(n.title),
        body: String(n.body),
        linkPath: n.link_path ? String(n.link_path) : undefined,
        isRead: Boolean(n.is_read),
        isDemo: Boolean(n.is_demo),
        createdAt: String(n.created_at),
      })),
      preferences: prefs
        ? {
            alertsEnabled: Boolean(prefs.alerts_enabled),
            sosUpdatesEnabled: Boolean(prefs.sos_updates_enabled),
            reportsEnabled: Boolean(prefs.reports_enabled),
            familyCheckinsEnabled: Boolean(prefs.family_checkins_enabled),
            shelterUpdatesEnabled: Boolean(prefs.shelter_updates_enabled),
          }
        : {
            alertsEnabled: true,
            sosUpdatesEnabled: true,
            reportsEnabled: true,
            familyCheckinsEnabled: true,
            shelterUpdatesEnabled: true,
          },
    });
  } catch (err) {
    next(err);
  }
});

communityRouter.patch('/notifications/:id/read', authenticateRequest, async (req, res, next) => {
  try {
    const user = req.user!;
    const notifId = req.params.id;
    if (user.isDemo) {
      const target = getDemoState().notifications.find(
        (n) => n.id === notifId && n.userId === user.id,
      );
      if (target) target.isRead = true;
      res.json({ ok: true });
      return;
    }
    const admin = getSupabaseAdmin()!;
    await admin
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notifId)
      .eq('user_id', user.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

communityRouter.post('/notifications/read-all', authenticateRequest, async (req, res, next) => {
  try {
    const user = req.user!;
    if (user.isDemo) {
      getDemoState().notifications
        .filter((n) => n.userId === user.id)
        .forEach((n) => {
          n.isRead = true;
        });
      res.json({ ok: true });
      return;
    }
    const admin = getSupabaseAdmin()!;
    await admin.from('notifications').update({ is_read: true }).eq('user_id', user.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

communityRouter.put('/notifications/preferences', authenticateRequest, async (req, res, next) => {
  try {
    const body = notificationPrefsSchema.parse(req.body);
    const user = req.user!;
    if (user.isDemo) {
      getDemoState().preferencesByUser[user.id] = body;
      res.json({ preferences: body });
      return;
    }
    const admin = getSupabaseAdmin()!;
    await admin.from('user_notification_preferences').upsert(
      {
        user_id: user.id,
        alerts_enabled: body.alertsEnabled,
        sos_updates_enabled: body.sosUpdatesEnabled,
        reports_enabled: body.reportsEnabled,
        family_checkins_enabled: body.familyCheckinsEnabled,
        shelter_updates_enabled: body.shelterUpdatesEnabled,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );
    res.json({ preferences: body });
  } catch (err) {
    next(err);
  }
});

// ---------------- AI DISASTER ASSISTANT (BACKEND GEMINI PROXY) ----------------

communityRouter.post('/ai/chat', authenticateRequest, async (req, res, next) => {
  try {
    const body = aiChatSchema.parse(req.body);
    if (!isGeminiConfigured()) {
      throw new AppError(
        503,
        'Gemini AI Assistant is not configured on the server. Set GEMINI_API_KEY in environment secrets.',
        'GEMINI_NOT_CONFIGURED',
      );
    }

    let alertsSummary = '';
    if (req.user!.isDemo) {
      alertsSummary = getDemoState()
        .alerts.filter((a) => a.publicationStatus === 'published')
        .slice(0, 3)
        .map((a) => `- [${a.severity}] ${a.title} (${a.affectedArea})`)
        .join('\n');
    } else {
      const admin = getSupabaseAdmin();
      if (admin) {
        const { data } = await admin
          .from('alerts')
          .select('title, severity, affected_area')
          .eq('publication_status', 'published')
          .eq('is_demo', false)
          .limit(4);
        alertsSummary = (data || [])
          .map((a) => `- [${a.severity}] ${a.title} (${a.affected_area})`)
          .join('\n');
      }
    }

    const result = await askDisasterAssistant({
      message: body.message,
      language: body.language,
      activeAlertsSummary: alertsSummary,
      history: body.history,
    });

    res.json(result);
  } catch (err) {
    if (err instanceof GeminiUpstreamError) {
      next(new AppError(err.statusCode, err.message, err.code));
      return;
    }
    if (err instanceof Error && err.message === 'GEMINI_NOT_CONFIGURED') {
      next(new AppError(503, 'Gemini API key is not configured on the server.', 'GEMINI_NOT_CONFIGURED'));
      return;
    }
    next(err);
  }
});
