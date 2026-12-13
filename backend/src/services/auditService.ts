import crypto from 'node:crypto';
import { getSupabaseAdmin } from '../integrations/supabase.ts';
import { getDemoState } from './demoStore.ts';

export async function recordAuditLog(params: {
  actorId?: string | null;
  actorName?: string;
  actorRole?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  isDemo: boolean;
}): Promise<void> {
  if (params.isDemo) {
    getDemoState().auditLogs.unshift({
      id: `audit-${crypto.randomUUID().slice(0, 8)}`,
      actorId: params.actorId ?? null,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      details: { ...(params.details ?? {}), mode: 'demo' },
      createdAt: new Date().toISOString(),
    });
    return;
  }

  const admin = getSupabaseAdmin();
  if (!admin) return;
  await admin.from('audit_logs').insert({
    actor_id: params.actorId ?? null,
    actor_role: params.actorRole ?? null,
    action: params.action,
    resource_type: params.resourceType,
    resource_id: params.resourceId ?? null,
    details: params.details ?? {},
    ip_address: params.ipAddress ?? null,
  });
}

export async function createNotification(params: {
  userId: string;
  eventType: string;
  title: string;
  body: string;
  linkPath?: string;
  isDemo: boolean;
}): Promise<void> {
  if (params.isDemo) {
    getDemoState().notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      userId: params.userId,
      eventType: params.eventType,
      title: params.title,
      body: params.body,
      linkPath: params.linkPath,
      isRead: false,
      isDemo: true,
      createdAt: new Date().toISOString(),
    });
    return;
  }

  const admin = getSupabaseAdmin();
  if (!admin) return;
  await admin.from('notifications').insert({
    user_id: params.userId,
    event_type: params.eventType,
    title: params.title,
    body: params.body,
    link_path: params.linkPath ?? null,
    is_demo: false,
  });
}

export async function broadcastAlertNotification(params: {
  title: string;
  severity: string;
  affectedArea: string;
  safetyInstructions: string;
  isDemo: boolean;
}): Promise<number> {
  const notifTitle = `[${params.severity}] ${params.title}`;
  const notifBody = `${params.affectedArea} — ${params.safetyInstructions}`.slice(0, 280);

  if (params.isDemo) {
    const state = getDemoState();
    const citizens = state.users.filter(
      (u) =>
        u.role === 'citizen' &&
        u.isActive &&
        state.preferencesByUser[u.id]?.alertsEnabled !== false,
    );
    for (const c of citizens) {
      await createNotification({
        userId: c.id,
        eventType: 'disaster_alert',
        title: notifTitle,
        body: notifBody,
        linkPath: '/app/alerts',
        isDemo: true,
      });
    }
    return citizens.length;
  }

  const admin = getSupabaseAdmin();
  if (!admin) return 0;

  try {
    const [{ data: citizenRoles }, { data: prefs }] = await Promise.all([
      admin.from('user_roles').select('user_id').eq('role', 'citizen').eq('is_active', true),
      admin.from('user_notification_preferences').select('user_id, alerts_enabled'),
    ]);

    const disabledSet = new Set<string>(
      (prefs || []).filter((p) => p.alerts_enabled === false).map((p) => String(p.user_id)),
    );

    const rows = (citizenRoles || [])
      .map((r) => String(r.user_id))
      .filter((uid) => !disabledSet.has(uid))
      .map((uid) => ({
        user_id: uid,
        event_type: 'disaster_alert',
        title: notifTitle,
        body: notifBody,
        link_path: '/app/alerts',
        is_demo: false,
      }));

    if (rows.length > 0) {
      await admin.from('notifications').insert(rows);
    }
    return rows.length;
  } catch {
    return 0;
  }
}
