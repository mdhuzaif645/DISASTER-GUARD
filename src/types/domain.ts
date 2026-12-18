export type UserRole =
  | 'citizen'
  | 'emergency_responder'
  | 'government_official'
  | 'system_administrator';

export type LanguageCode = 'en' | 'kn' | 'hi';

export type DisasterCategory =
  | 'Flood'
  | 'Earthquake'
  | 'Cyclone'
  | 'Heavy rainfall'
  | 'Landslide'
  | 'Wildfire'
  | 'Heatwave'
  | 'Severe storm'
  | 'Tsunami'
  | 'Other emergencies';

export type AlertSeverity =
  | 'Information'
  | 'Advisory'
  | 'Watch'
  | 'Warning'
  | 'Critical';

export type AlertVerificationStatus =
  | 'verified_official'
  | 'pending_verification'
  | 'simulated_demo';

export type AlertPublicationStatus =
  | 'draft'
  | 'published'
  | 'expired'
  | 'withdrawn';

export type IncidentStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Assigned'
  | 'Responder Accepted'
  | 'Responding'
  | 'Assistance Provided'
  | 'Resolved'
  | 'Cancelled';

export type IncidentPriority = 'Low' | 'Medium' | 'High' | 'Critical';

export type AssignmentStatus =
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'reassigned'
  | 'completed';

export type ShelterCategory =
  | 'Emergency Shelter'
  | 'Hospital'
  | 'Relief Center'
  | 'Food Distribution'
  | 'Water Distribution'
  | 'Medical Assistance'
  | 'Rescue Support';

export type AvailabilityStatus = 'Open' | 'Limited' | 'Full' | 'Closed' | 'Unverified';

export type HazardCategory =
  | 'Flooded road'
  | 'Fallen tree'
  | 'Landslide'
  | 'Fire'
  | 'Blocked road'
  | 'Damaged building'
  | 'Waterlogging'
  | 'Infrastructure damage'
  | 'Other hazard';

export type ReportStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Verified'
  | 'Rejected'
  | 'Resolved';

export type SmsDeliveryStatus = 'queued' | 'sent' | 'delivered' | 'failed';

export type SmsAudienceFilter =
  | 'all_citizens_with_phone'
  | 'all_users_with_phone'
  | 'city_residents'
  | 'responders_only'
  | 'custom_selection';

export interface SmsRecipientDelivery {
  id: string;
  campaignId: string;
  recipientUserId?: string | null;
  recipientName: string;
  maskedPhone: string;
  phoneVerified: false;
  preferredLanguage: LanguageCode;
  localizedMessage: string;
  status: SmsDeliveryStatus;
  statusNote?: string;
  updatedAt: string;
}

export interface SmsCampaign {
  id: string;
  alertId?: string | null;
  title: string;
  severity: AlertSeverity;
  affectedArea: string;
  audienceFilter: SmsAudienceFilter;
  targetCity?: string;
  messageEn: string;
  messageKn: string;
  messageHi: string;
  totalRecipients: number;
  queuedCount: number;
  sentCount: number;
  deliveredCount: number;
  failedCount: number;
  isDemoSimulation: true;
  createdBy: string;
  createdByName?: string;
  createdAt: string;
  updatedAt: string;
  deliveries: SmsRecipientDelivery[];
}

export interface SmsEligibleRecipient {
  id: string;
  fullName: string;
  role: UserRole;
  city?: string;
  preferredLanguage: LanguageCode;
  maskedPhone: string | null;
  hasPhone: boolean;
  phoneVerified: false;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  phoneVerified?: false;
  preferredLanguage: LanguageCode;
  city?: string;
  address?: string;
  role: UserRole;
  isActive: boolean;
  isDemo?: boolean;
  createdAt: string;
}

export interface DisasterAlert {
  id: string;
  title: string;
  category: DisasterCategory;
  severity: AlertSeverity;
  description: string;
  affectedArea: string;
  safetyInstructions: string;
  sourceName: string;
  sourceUrl?: string;
  issuedAt: string;
  updatedAt: string;
  expiresAt?: string;
  verificationStatus: AlertVerificationStatus;
  publicationStatus: AlertPublicationStatus;
  isDemo: boolean;
  geoLat?: number;
  geoLng?: number;
  radiusKm?: number;
  acknowledged?: boolean;
}

export interface IncidentStatusEvent {
  id: string;
  incidentId: string;
  status: IncidentStatus;
  note?: string;
  changedBy: string;
  changedByName?: string;
  createdAt: string;
}

export interface SosIncident {
  id: string;
  referenceCode: string;
  citizenId: string;
  citizenName?: string;
  incidentType: string;
  description: string;
  latitude?: number | null;
  longitude?: number | null;
  manualLocation: string;
  peopleCount: number;
  contactName: string;
  contactPhone: string;
  accessibilityNotes?: string;
  attachmentUrl?: string;
  priority: IncidentPriority;
  status: IncidentStatus;
  assignedResponderId?: string | null;
  assignedResponderName?: string | null;
  assignmentStatus?: AssignmentStatus;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  history: IncidentStatusEvent[];
}

export interface ShelterResource {
  id: string;
  name: string;
  category: ShelterCategory;
  address: string;
  latitude: number;
  longitude: number;
  contactPhone?: string;
  capacity: number;
  occupancy: number | null;
  availabilityStatus: AvailabilityStatus;
  services: string[];
  accessibilityFeatures?: string;
  operatingStatus: string;
  verificationStatus: 'verified_official' | 'pending' | 'simulated_demo';
  sourceName: string;
  isDemo: boolean;
  lastUpdatedAt: string;
}

export interface CommunityReport {
  id: string;
  reporterId: string;
  reporterLabel: string;
  category: HazardCategory;
  description: string;
  locationText: string;
  latitude?: number | null;
  longitude?: number | null;
  imageUrl?: string;
  status: ReportStatus;
  moderationNote?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PreparednessGuide {
  id: string;
  slug: string;
  category: string;
  title: string;
  beforeSteps: string[];
  duringSteps: string[];
  afterSteps: string[];
  kitItems: string[];
  precautions: string[];
  avoidActions: string[];
  sourceName: string;
  sourceUrl?: string;
  reviewedAt: string;
}

export interface EmergencyContact {
  id: string;
  userId: string;
  name: string;
  relationship: string;
  phone: string;
  email?: string;
  notes?: string;
}

export interface FamilyMember {
  id: string;
  displayName: string;
  relationship: string;
  phone?: string;
  shareLocationConsent: boolean;
  lastStatus?: 'safe' | 'need_assistance' | 'relocating' | 'unknown';
  lastCheckInAt?: string;
  lastLatitude?: number | null;
  lastLongitude?: number | null;
}

export interface SafetyCheckIn {
  id: string;
  userId: string;
  userName: string;
  status: 'safe' | 'need_assistance' | 'relocating';
  message?: string;
  latitude?: number | null;
  longitude?: number | null;
  locationShared: boolean;
  checkedInAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  eventType: string;
  title: string;
  body: string;
  linkPath?: string;
  isRead: boolean;
  isDemo: boolean;
  createdAt: string;
}

export interface NotificationPreferences {
  alertsEnabled: boolean;
  sosUpdatesEnabled: boolean;
  reportsEnabled: boolean;
  familyCheckinsEnabled: boolean;
  shelterUpdatesEnabled: boolean;
}

export interface AuditLogEntry {
  id: string;
  actorId?: string | null;
  actorName?: string;
  actorRole?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface IntegrationSetting {
  key: string;
  displayName: string;
  enabled: boolean;
  statusMessage: string;
  config: Record<string, unknown>;
  updatedAt: string;
}

export interface SystemHealthStatus {
  status: 'ok' | 'degraded';
  timestamp: string;
  supabaseConfigured: boolean;
  supabaseConnected: boolean;
  supabaseError?: string;
  geminiConfigured: boolean;
  demoModeEnabled: boolean;
  emergencyHelplines: {
    primary: string;
    disaster: string;
    ambulance: string;
  };
}
