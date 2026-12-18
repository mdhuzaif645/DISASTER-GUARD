import type {
  IncidentStatus,
  LanguageCode,
  ShelterResource,
  SmsDeliveryStatus,
  SmsRecipientDelivery,
  SosIncident,
  UserRole,
} from '../types/domain';

export type RbacAction =
  | 'view_public_alerts'
  | 'submit_sos'
  | 'submit_report'
  | 'manage_family_safety'
  | 'use_ai_assistant'
  | 'view_assigned_incidents'
  | 'accept_assignment'
  | 'update_assigned_incident'
  | 'publish_official_alert'
  | 'withdraw_official_alert'
  | 'moderate_community_report'
  | 'assign_responder'
  | 'verify_shelter'
  | 'manage_sms_campaigns'
  | 'manage_users'
  | 'manage_roles'
  | 'manage_integrations'
  | 'view_audit_logs'
  | 'view_system_health';

const ROLE_ACTIONS: Record<UserRole, ReadonlySet<RbacAction>> = {
  citizen: new Set<RbacAction>([
    'view_public_alerts',
    'submit_sos',
    'submit_report',
    'manage_family_safety',
    'use_ai_assistant',
  ]),
  emergency_responder: new Set<RbacAction>([
    'view_public_alerts',
    'use_ai_assistant',
    'view_assigned_incidents',
    'accept_assignment',
    'update_assigned_incident',
  ]),
  government_official: new Set<RbacAction>([
    'view_public_alerts',
    'use_ai_assistant',
    'publish_official_alert',
    'withdraw_official_alert',
    'moderate_community_report',
    'assign_responder',
    'verify_shelter',
    'manage_sms_campaigns',
    'view_audit_logs',
  ]),
  system_administrator: new Set<RbacAction>([
    'view_public_alerts',
    'use_ai_assistant',
    'manage_users',
    'manage_roles',
    'manage_integrations',
    'view_audit_logs',
    'view_system_health',
  ]),
};

export function canRolePerformAction(role: UserRole, action: RbacAction): boolean {
  return ROLE_ACTIONS[role]?.has(action) ?? false;
}

export function canSelfRegisterRole(requestedRole: string): boolean {
  return requestedRole === 'citizen';
}

export function validateLoginPortalMatch(
  selectedPortalRole: UserRole,
  assignedRole: UserRole,
): { allowed: boolean; message?: string } {
  if (selectedPortalRole !== assignedRole) {
    return {
      allowed: false,
      message: `Access denied: your account is assigned the "${formatRoleLabel(assignedRole)}" role, which does not match the "${formatRoleLabel(selectedPortalRole)}" portal selected.`,
    };
  }
  return { allowed: true };
}

export function formatRoleLabel(role: UserRole): string {
  switch (role) {
    case 'citizen':
      return 'Citizen';
    case 'emergency_responder':
      return 'Emergency Responder';
    case 'government_official':
      return 'Government Official';
    case 'system_administrator':
      return 'System Administrator';
  }
}

export function getDashboardPathForRole(role: UserRole): string {
  switch (role) {
    case 'citizen':
      return '/app/citizen';
    case 'emergency_responder':
      return '/app/responder';
    case 'government_official':
      return '/app/official';
    case 'system_administrator':
      return '/app/admin';
  }
}

const VALID_INCIDENT_TRANSITIONS: Record<IncidentStatus, readonly IncidentStatus[]> = {
  Submitted: ['Under Review', 'Assigned', 'Cancelled'],
  'Under Review': ['Assigned', 'Cancelled'],
  Assigned: ['Responder Accepted', 'Under Review', 'Assigned', 'Cancelled'],
  'Responder Accepted': ['Responding', 'Assistance Provided', 'Assigned', 'Cancelled'],
  Responding: ['Assistance Provided', 'Resolved'],
  'Assistance Provided': ['Resolved'],
  Resolved: [],
  Cancelled: [],
};

export function isValidIncidentTransition(
  current: IncidentStatus,
  next: IncidentStatus,
): boolean {
  if (current === next) return true;
  return VALID_INCIDENT_TRANSITIONS[current]?.includes(next) ?? false;
}

export function generateIncidentReference(
  date: Date = new Date(),
  randomPart?: string,
): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const suffix =
    randomPart ??
    Math.random().toString(36).substring(2, 6).toUpperCase();
  return `DG-SOS-${y}${m}${d}-${suffix}`;
}

export function computeChecklistProgress(
  completedIds: readonly string[],
  totalCount: number,
): { completed: number; total: number; percent: number } {
  if (totalCount <= 0) return { completed: 0, total: 0, percent: 0 };
  const uniqueCompleted = new Set(completedIds).size;
  const bounded = Math.min(uniqueCompleted, totalCount);
  return {
    completed: bounded,
    total: totalCount,
    percent: Math.round((bounded / totalCount) * 100),
  };
}

export function isDuplicateRecentSos(
  existing: Pick<SosIncident, 'citizenId' | 'incidentType' | 'manualLocation' | 'status' | 'createdAt'>[],
  candidate: { citizenId: string; incidentType: string; manualLocation: string },
  nowMs: number = Date.now(),
  windowMs: number = 2 * 60 * 1000,
): boolean {
  const normalizedType = candidate.incidentType.trim().toLowerCase();
  const normalizedLocation = candidate.manualLocation.trim().toLowerCase();
  return existing.some((inc) => {
    if (inc.citizenId !== candidate.citizenId) return false;
    if (inc.status === 'Resolved' || inc.status === 'Cancelled') return false;
    const age = nowMs - new Date(inc.createdAt).getTime();
    if (age < 0 || age > windowMs) return false;
    return (
      inc.incidentType.trim().toLowerCase() === normalizedType &&
      inc.manualLocation.trim().toLowerCase() === normalizedLocation
    );
  });
}

export function canResponderAccessIncident(
  responderId: string,
  incident: Pick<SosIncident, 'assignedResponderId'>,
): boolean {
  return Boolean(responderId && incident.assignedResponderId === responderId);
}

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusKm * c * 100) / 100;
}

export function offsetCoordinatesKm(
  lat: number,
  lng: number,
  northKm: number,
  eastKm: number,
): { lat: number; lng: number } {
  const dLat = northKm / 111.32;
  const cosLat = Math.max(0.1, Math.cos((lat * Math.PI) / 180));
  const dLng = eastKm / (111.32 * cosLat);
  const clampedLat = Math.max(-90, Math.min(90, lat + dLat));
  const clampedLng = Math.max(-180, Math.min(180, lng + dLng));
  return {
    lat: Number(clampedLat.toFixed(5)),
    lng: Number(clampedLng.toFixed(5)),
  };
}

export function findNearbyShelters<
  T extends Pick<ShelterResource, 'id' | 'latitude' | 'longitude'>,
>(
  shelters: readonly T[],
  centerLat: number,
  centerLng: number,
  maxDistanceKm = 25,
): Array<{ shelter: T; distanceKm: number }> {
  return shelters
    .map((shelter) => ({
      shelter,
      distanceKm: calculateDistanceKm(centerLat, centerLng, shelter.latitude, shelter.longitude),
    }))
    .filter((entry) => entry.distanceKm <= maxDistanceKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

// ---------------- PHONE & SIMULATED SMS CAMPAIGN LOGIC ----------------

export function isValidPhoneInput(rawPhone: string): boolean {
  const trimmed = rawPhone.trim();
  if (!trimmed) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15 && /^\+?[0-9\s\-()]+$/.test(trimmed);
}

export function maskPhoneNumber(rawPhone?: string | null): string {
  const trimmed = (rawPhone || '').trim();
  if (!trimmed) return 'No mobile saved';
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 4) return 'Invalid number';
  const suffix = digits.slice(-4);
  return `${trimmed.startsWith('+') ? '+' : ''}****${suffix}`;
}

export function buildLocalizedSmsTemplates(input: {
  title: string;
  category: string;
  severity: string;
  affectedArea: string;
  safetyInstructions: string;
}): Record<LanguageCode, string> {
  const cleanTitle = input.title.replace(/^\[SIMULATED DEMO\]\s*/i, '').trim();
  const shortInstr = input.safetyInstructions.trim().slice(0, 110);
  return {
    en: `[DEMO — NOT ACTUALLY SENT] DisasterGuard ${input.severity.toUpperCase()} (${input.category}): ${cleanTitle} in ${input.affectedArea}. ${shortInstr} Emergency: 112.`,
    kn: `[DEMO — NOT ACTUALLY SENT] DisasterGuard ಎಚ್ಚರಿಕೆ (${input.severity}): ${input.affectedArea} ಪ್ರದೇಶದಲ್ಲಿ ${input.category} ಸೂಚನೆ — ${cleanTitle}. ಸುರಕ್ಷಿತವಾಗಿರಿ, ತುರ್ತು ಸಹಾಯಕ್ಕೆ 112 ಗೆ ಕರೆ ಮಾಡಿ.`,
    hi: `[DEMO — NOT ACTUALLY SENT] DisasterGuard चेतावनी (${input.severity}): ${input.affectedArea} में ${input.category} अलर्ट — ${cleanTitle}. सुरक्षित रहें, आपातकाल में 112 पर कॉल करें।`,
  };
}

export function countSmsSegments(
  text: string,
  language: LanguageCode,
): { chars: number; segments: number; encoding: 'GSM-7' | 'UCS-2' } {
  const chars = text.length;
  const hasUnicode = language !== 'en' || /[^\u0000-\u007F]/.test(text);
  const perSegment = hasUnicode ? 70 : 160;
  return {
    chars,
    segments: chars === 0 ? 0 : Math.ceil(chars / perSegment),
    encoding: hasUnicode ? 'UCS-2' : 'GSM-7',
  };
}

export function computeSmsCampaignStats(
  deliveries: ReadonlyArray<Pick<SmsRecipientDelivery, 'status'>>,
): {
  totalRecipients: number;
  queuedCount: number;
  sentCount: number;
  deliveredCount: number;
  failedCount: number;
  deliveryRatePercent: number;
} {
  let queuedCount = 0;
  let sentCount = 0;
  let deliveredCount = 0;
  let failedCount = 0;

  for (const d of deliveries) {
    if (d.status === 'queued') queuedCount += 1;
    else if (d.status === 'sent') sentCount += 1;
    else if (d.status === 'delivered') deliveredCount += 1;
    else if (d.status === 'failed') failedCount += 1;
  }

  const totalRecipients = deliveries.length;
  const completedCount = deliveredCount + failedCount;
  const deliveryRatePercent =
    completedCount > 0 ? Math.round((deliveredCount / completedCount) * 100) : 0;

  return {
    totalRecipients,
    queuedCount,
    sentCount,
    deliveredCount,
    failedCount,
    deliveryRatePercent,
  };
}

export function advanceSmsDeliveryStep(
  deliveries: readonly SmsRecipientDelivery[],
  mode: 'step' | 'complete_all' = 'step',
  nowIso: string = new Date().toISOString(),
): SmsRecipientDelivery[] {
  return deliveries.map((d, index) => {
    const invalidPhone =
      !d.maskedPhone ||
      d.maskedPhone === 'No mobile saved' ||
      d.maskedPhone === 'Invalid number';

    const resolveFinalStatus = (idx: number): { status: SmsDeliveryStatus; note: string } => {
      if (invalidPhone) {
        return {
          status: 'failed',
          note: 'DEMO SIMULATION — Missing or invalid unverified phone number (NOT ACTUALLY SENT).',
        };
      }
      // Deterministically simulate ~10% carrier failure on multi-recipient batches
      if (idx % 9 === 8) {
        return {
          status: 'failed',
          note: 'DEMO SIMULATION — Simulated carrier unreachable / DND timeout.',
        };
      }
      return {
        status: 'delivered',
        note: 'DEMO SIMULATION — Simulated handset delivery receipt (NOT ACTUALLY SENT).',
      };
    };

    if (mode === 'complete_all') {
      if (d.status === 'queued' || d.status === 'sent') {
        const next = resolveFinalStatus(index);
        return { ...d, status: next.status, statusNote: next.note, updatedAt: nowIso };
      }
      return d;
    }

    if (d.status === 'queued') {
      return {
        ...d,
        status: 'sent',
        statusNote: 'DEMO SIMULATION — Dispatched to simulated SMS queue (NOT ACTUALLY SENT).',
        updatedAt: nowIso,
      };
    }

    if (d.status === 'sent') {
      const next = resolveFinalStatus(index);
      return { ...d, status: next.status, statusNote: next.note, updatedAt: nowIso };
    }

    return d;
  });
}
