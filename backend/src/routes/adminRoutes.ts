import crypto from 'node:crypto';
import { Router } from 'express';
import type { UserProfile, UserRole } from '../../../src/types/domain.ts';
import { env, isGeminiConfigured, isSupabaseConfigured } from '../config/env.ts';
import { checkSupabaseHealth, getSupabaseAdmin } from '../integrations/supabase.ts';
import { authenticateRequest, requireAction, requireRole } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { recordAuditLog } from '../services/auditService.ts';
import { getDemoState } from '../services/demoStore.ts';
import {
  adminCreateUserSchema,
  adminUpdateRoleSchema,
  adminUpdateStatusSchema,
  updateIntegrationSchema,
} from '../validators/schemas.ts';

export const adminRouter = Router();

// Public / Authenticated System Health Endpoint
adminRouter.get('/health', async (_req, res) => {
  const supaHealth = await checkSupabaseHealth();
  const demoSetting = getDemoState().integrations.find((i) => i.key === 'demo_mode');
  const demoEnabled = demoSetting?.enabled ?? true;
  res.json({
    status: supaHealth.connected || isGeminiConfigured() || demoEnabled ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    supabaseConfigured: supaHealth.configured,
    supabaseConnected: supaHealth.connected,
    supabaseError: supaHealth.error,
    geminiConfigured: isGeminiConfigured(),
    demoModeEnabled: demoEnabled,
    emergencyHelplines: env.helplines,
  });
});

// List Users (System Admin & Government Official can view responders)
adminRouter.get(
  '/admin/users',
  authenticateRequest,
  requireRole('system_administrator', 'government_official'),
  async (req, res, next) => {
    try {
      const user = req.user!;
      if (user.isDemo) {
        const users =
          user.role === 'government_official'
            ? getDemoState().users.filter((u) => u.role === 'emergency_responder')
            : getDemoState().users;
        res.json({ users });
        return;
      }

      const admin = getSupabaseAdmin()!;
      const [{ data: profiles, error }, { data: roleRows, error: roleError }] = await Promise.all([
        admin.from('profiles').select('*').order('created_at', { ascending: false }),
        admin.from('user_roles').select('user_id, role, is_active'),
      ]);

      if (error) throw new AppError(500, error.message, 'USERS_FETCH_FAILED');
      if (roleError) throw new AppError(500, roleError.message, 'ROLES_FETCH_FAILED');

      const roleByUserId = new Map<string, { role: UserRole; isActive: boolean }>();
      for (const r of roleRows || []) {
        roleByUserId.set(String(r.user_id), {
          role: (r.role || 'citizen') as UserRole,
          isActive: Boolean(r.is_active),
        });
      }

      let mapped: UserProfile[] = (profiles || []).map((p) => {
        const roleObj = roleByUserId.get(String(p.id));
        return {
          id: String(p.id),
          fullName: String(p.full_name),
          email: String(p.email),
          phone: p.phone ? String(p.phone) : undefined,
          preferredLanguage: (p.preferred_language || 'en') as UserProfile['preferredLanguage'],
          city: p.city ? String(p.city) : undefined,
          role: (roleObj?.role || 'citizen') as UserRole,
          isActive: Boolean(p.is_active),
          isDemo: false,
          createdAt: String(p.created_at),
        };
      });

      if (user.role === 'government_official') {
        mapped = mapped.filter((u) => u.role === 'emergency_responder');
      }

      res.json({ users: mapped });
    } catch (err) {
      next(err);
    }
  },
);

// Create Privileged / Managed Account (System Admin Only)
adminRouter.post(
  '/admin/users',
  authenticateRequest,
  requireAction('manage_users'),
  async (req, res, next) => {
    try {
      const body = adminCreateUserSchema.parse(req.body);
      const user = req.user!;

      if (user.isDemo) {
        const exists = getDemoState().users.some(
          (u) => u.email.toLowerCase() === body.email.toLowerCase(),
        );
        if (exists) throw new AppError(409, 'Email already exists in demo directory.', 'EMAIL_EXISTS');

        const created: UserProfile = {
          id: `demo-user-${crypto.randomUUID().slice(0, 8)}`,
          fullName: body.fullName,
          email: body.email,
          phone: body.phone,
          preferredLanguage: 'en',
          city: body.city || 'Bengaluru',
          role: body.role,
          isActive: true,
          isDemo: true,
          createdAt: new Date().toISOString(),
        };
        getDemoState().users.unshift(created);
        await recordAuditLog({
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          action: 'ADMIN_CREATE_USER',
          resourceType: 'profile',
          resourceId: created.id,
          details: { role: body.role, email: body.email },
          isDemo: true,
        });
        res.status(201).json({ user: created });
        return;
      }

      const admin = getSupabaseAdmin()!;
      const { data: createdAuth, error: authErr } = await admin.auth.admin.createUser({
        email: body.email,
        password: body.password,
        email_confirm: true,
        user_metadata: { full_name: body.fullName },
      });

      if (authErr || !createdAuth.user) {
        throw new AppError(400, authErr?.message || 'Unable to provision user.', 'USER_CREATE_FAILED');
      }

      const newId = createdAuth.user.id;
      await admin.from('profiles').insert({
        id: newId,
        full_name: body.fullName,
        email: body.email,
        phone: body.phone ?? null,
        city: body.city ?? null,
        preferred_language: 'en',
        is_active: true,
      });

      await admin.from('user_roles').insert({
        user_id: newId,
        role: body.role,
        assigned_by: user.id,
        is_active: true,
      });

      await recordAuditLog({
        actorId: user.id,
        actorRole: user.role,
        action: 'ADMIN_CREATE_USER',
        resourceType: 'profile',
        resourceId: newId,
        details: { role: body.role, email: body.email },
        ipAddress: req.ip,
        isDemo: false,
      });

      res.status(201).json({
        user: {
          id: newId,
          fullName: body.fullName,
          email: body.email,
          phone: body.phone,
          preferredLanguage: 'en',
          city: body.city,
          role: body.role,
          isActive: true,
          isDemo: false,
          createdAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/admin/users/:id/role',
  authenticateRequest,
  requireAction('manage_roles'),
  async (req, res, next) => {
    try {
      const body = adminUpdateRoleSchema.parse(req.body);
      const targetId = req.params.id;
      const user = req.user!;

      if (user.isDemo) {
        const target = getDemoState().users.find((u) => u.id === targetId);
        if (!target) throw new AppError(404, 'User not found.', 'NOT_FOUND');
        const prevRole = target.role;
        target.role = body.role;
        await recordAuditLog({
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          action: 'CHANGE_USER_ROLE',
          resourceType: 'user_roles',
          resourceId: targetId,
          details: { previousRole: prevRole, newRole: body.role },
          isDemo: true,
        });
        res.json({ user: target });
        return;
      }

      const admin = getSupabaseAdmin()!;
      const { error } = await admin
        .from('user_roles')
        .upsert(
          { user_id: targetId, role: body.role, assigned_by: user.id, is_active: true },
          { onConflict: 'user_id' },
        );

      if (error) throw new AppError(400, error.message, 'ROLE_UPDATE_FAILED');
      await recordAuditLog({
        actorId: user.id,
        actorRole: user.role,
        action: 'CHANGE_USER_ROLE',
        resourceType: 'user_roles',
        resourceId: targetId,
        details: { newRole: body.role },
        ipAddress: req.ip,
        isDemo: false,
      });
      res.json({ ok: true, role: body.role });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/admin/users/:id/status',
  authenticateRequest,
  requireAction('manage_users'),
  async (req, res, next) => {
    try {
      const body = adminUpdateStatusSchema.parse(req.body);
      const targetId = req.params.id;
      const user = req.user!;

      if (targetId === user.id && !body.isActive) {
        throw new AppError(400, 'You cannot suspend your own active administrator session.', 'SELF_SUSPEND_BLOCKED');
      }

      if (user.isDemo) {
        const target = getDemoState().users.find((u) => u.id === targetId);
        if (!target) throw new AppError(404, 'User not found.', 'NOT_FOUND');
        target.isActive = body.isActive;
        await recordAuditLog({
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          action: body.isActive ? 'REACTIVATE_USER' : 'SUSPEND_USER',
          resourceType: 'profile',
          resourceId: targetId,
          isDemo: true,
        });
        res.json({ user: target });
        return;
      }

      const admin = getSupabaseAdmin()!;
      await admin.from('profiles').update({ is_active: body.isActive }).eq('id', targetId);
      await recordAuditLog({
        actorId: user.id,
        actorRole: user.role,
        action: body.isActive ? 'REACTIVATE_USER' : 'SUSPEND_USER',
        resourceType: 'profile',
        resourceId: targetId,
        ipAddress: req.ip,
        isDemo: false,
      });
      res.json({ ok: true, isActive: body.isActive });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get(
  '/admin/audit-logs',
  authenticateRequest,
  requireAction('view_audit_logs'),
  async (req, res, next) => {
    try {
      const user = req.user!;
      if (user.isDemo) {
        res.json({ logs: getDemoState().auditLogs });
        return;
      }
      const admin = getSupabaseAdmin()!;
      const { data, error } = await admin
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw new AppError(500, error.message, 'AUDIT_FETCH_FAILED');
      res.json({
        logs: (data || []).map((l) => ({
          id: String(l.id),
          actorId: l.actor_id ? String(l.actor_id) : null,
          actorRole: l.actor_role ? String(l.actor_role) : undefined,
          action: String(l.action),
          resourceType: String(l.resource_type),
          resourceId: l.resource_id ? String(l.resource_id) : undefined,
          details: (l.details as Record<string, unknown>) || {},
          createdAt: String(l.created_at),
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get(
  '/admin/integrations',
  authenticateRequest,
  requireAction('manage_integrations'),
  async (req, res, next) => {
    try {
      if (req.user!.isDemo) {
        res.json({ integrations: getDemoState().integrations });
        return;
      }
      const admin = getSupabaseAdmin()!;
      const { data, error } = await admin.from('integration_settings').select('*').order('key');
      if (error) throw new AppError(500, error.message, 'INTEGRATIONS_FETCH_FAILED');
      res.json({
        integrations: (data || []).map((i) => ({
          key: String(i.key),
          displayName: String(i.display_name),
          enabled: Boolean(i.enabled),
          statusMessage: String(i.status_message || ''),
          config: (i.config as Record<string, unknown>) || {},
          updatedAt: String(i.updated_at),
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/admin/integrations/:key',
  authenticateRequest,
  requireAction('manage_integrations'),
  async (req, res, next) => {
    try {
      const body = updateIntegrationSchema.parse(req.body);
      const key = req.params.key;
      const user = req.user!;

      if (user.isDemo) {
        const target = getDemoState().integrations.find((i) => i.key === key);
        if (!target) throw new AppError(404, 'Integration setting not found.', 'NOT_FOUND');
        if (body.enabled !== undefined) target.enabled = body.enabled;
        if (body.statusMessage !== undefined) target.statusMessage = body.statusMessage;
        if (body.config !== undefined) target.config = { ...target.config, ...body.config };
        target.updatedAt = new Date().toISOString();
        await recordAuditLog({
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          action: 'UPDATE_INTEGRATION',
          resourceType: 'integration_settings',
          resourceId: key,
          details: body as Record<string, unknown>,
          isDemo: true,
        });
        res.json({ integration: target });
        return;
      }

      const admin = getSupabaseAdmin()!;
      const { data, error } = await admin
        .from('integration_settings')
        .update({
          ...(body.enabled !== undefined ? { enabled: body.enabled } : {}),
          ...(body.statusMessage !== undefined ? { status_message: body.statusMessage } : {}),
          ...(body.config !== undefined ? { config: body.config } : {}),
          updated_by: user.id,
          updated_at: new Date().toISOString(),
        })
        .eq('key', key)
        .select('*')
        .single();

      if (error) throw new AppError(400, error.message, 'INTEGRATION_UPDATE_FAILED');
      res.json({ integration: data });
    } catch (err) {
      next(err);
    }
  },
);

// Operational & Administrative Analytics Summary
adminRouter.get(
  '/analytics/summary',
  authenticateRequest,
  requireRole('government_official', 'system_administrator'),
  async (req, res, next) => {
    try {
      const user = req.user!;
      if (user.isDemo) {
        const state = getDemoState();
        const roleCounts = state.users.reduce<Record<string, number>>((acc, u) => {
          acc[u.role] = (acc[u.role] || 0) + 1;
          return acc;
        }, {});
        const alertSeverityCounts = state.alerts
          .filter((a) => a.publicationStatus === 'published')
          .reduce<Record<string, number>>((acc, a) => {
            acc[a.severity] = (acc[a.severity] || 0) + 1;
            return acc;
          }, {});
        const incidentStatusCounts = state.incidents.reduce<Record<string, number>>((acc, i) => {
          acc[i.status] = (acc[i.status] || 0) + 1;
          return acc;
        }, {});
        const totalShelterCapacity = state.shelters.reduce((sum, s) => sum + (s.capacity || 0), 0);
        const totalShelterOccupancy = state.shelters.reduce((sum, s) => sum + (s.occupancy || 0), 0);

        const totalTargeted = state.smsCampaigns.reduce((s, c) => s + c.totalRecipients, 0);
        const deliveredCount = state.smsCampaigns.reduce((s, c) => s + c.deliveredCount, 0);
        const failedCount = state.smsCampaigns.reduce((s, c) => s + c.failedCount, 0);
        const completed = deliveredCount + failedCount;

        res.json({
          totalUsers: state.users.length,
          activeUsers: state.users.filter((u) => u.isActive).length,
          roleCounts,
          activeAlerts: state.alerts.filter((a) => a.publicationStatus === 'published').length,
          openIncidents: state.incidents.filter((i) => i.status !== 'Resolved' && i.status !== 'Cancelled').length,
          criticalIncidents: state.incidents.filter((i) => i.priority === 'Critical' && i.status !== 'Resolved').length,
          pendingReports: state.reports.filter((r) => r.status === 'Submitted' || r.status === 'Under Review').length,
          availableShelters: state.shelters.filter((s) => s.availabilityStatus === 'Open' || s.availabilityStatus === 'Limited').length,
          alertSeverityCounts,
          incidentStatusCounts,
          totalShelterCapacity,
          totalShelterOccupancy,
          smsCampaignSummary: {
            totalCampaigns: state.smsCampaigns.length,
            totalTargeted,
            deliveredCount,
            failedCount,
            deliveryRatePercent: completed > 0 ? Math.round((deliveredCount / completed) * 100) : 0,
          },
          supabaseConfigured: isSupabaseConfigured(),
        });
        return;
      }

      const admin = getSupabaseAdmin()!;
      const [
        { data: profiles },
        { data: roles },
        { data: alertRows },
        { data: incidents },
        { count: pendingReports },
        { data: shelterRows },
        { data: smsRows, error: smsErr },
      ] = await Promise.all([
        admin.from('profiles').select('id, is_active'),
        admin.from('user_roles').select('role, is_active'),
        admin.from('alerts').select('severity, publication_status').eq('publication_status', 'published').eq('is_demo', false),
        admin.from('incidents').select('status, priority').eq('is_demo', false),
        admin.from('community_reports').select('id', { count: 'exact', head: true }).in('status', ['Submitted', 'Under Review']).eq('is_demo', false),
        admin.from('shelters').select('availability_status, capacity, occupancy').eq('is_demo', false),
        admin.from('sms_campaigns').select('total_recipients, delivered_count, failed_count'),
      ]);

      const roleCounts = (roles || []).reduce<Record<string, number>>((acc, r) => {
        acc[String(r.role)] = (acc[String(r.role)] || 0) + 1;
        return acc;
      }, {});

      const alertSeverityCounts = (alertRows || []).reduce<Record<string, number>>((acc, a) => {
        acc[String(a.severity)] = (acc[String(a.severity)] || 0) + 1;
        return acc;
      }, {});

      const incidentStatusCounts = (incidents || []).reduce<Record<string, number>>((acc, i) => {
        acc[String(i.status)] = (acc[String(i.status)] || 0) + 1;
        return acc;
      }, {});

      const shelters = shelterRows || [];
      const availableShelters = shelters.filter(
        (s) => s.availability_status === 'Open' || s.availability_status === 'Limited',
      ).length;
      const totalShelterCapacity = shelters.reduce((sum, s) => sum + Number(s.capacity || 0), 0);
      const totalShelterOccupancy = shelters.reduce((sum, s) => sum + Number(s.occupancy || 0), 0);

      const safeSmsRows = smsErr ? [] : smsRows || [];
      const totalTargeted = safeSmsRows.reduce((sum, r) => sum + Number(r.total_recipients || 0), 0);
      const deliveredCount = safeSmsRows.reduce((sum, r) => sum + Number(r.delivered_count || 0), 0);
      const failedCount = safeSmsRows.reduce((sum, r) => sum + Number(r.failed_count || 0), 0);
      const completed = deliveredCount + failedCount;

      res.json({
        totalUsers: (profiles || []).length,
        activeUsers: (profiles || []).filter((p) => p.is_active).length,
        roleCounts,
        activeAlerts: (alertRows || []).length,
        openIncidents: (incidents || []).filter((i) => i.status !== 'Resolved' && i.status !== 'Cancelled').length,
        criticalIncidents: (incidents || []).filter((i) => i.priority === 'Critical' && i.status !== 'Resolved').length,
        pendingReports: pendingReports ?? 0,
        availableShelters,
        alertSeverityCounts,
        incidentStatusCounts,
        totalShelterCapacity,
        totalShelterOccupancy,
        smsCampaignSummary: {
          totalCampaigns: safeSmsRows.length,
          totalTargeted,
          deliveredCount,
          failedCount,
          deliveryRatePercent: completed > 0 ? Math.round((deliveredCount / completed) * 100) : 0,
        },
        supabaseConfigured: isSupabaseConfigured(),
      });
    } catch (err) {
      next(err);
    }
  },
);
