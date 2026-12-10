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
