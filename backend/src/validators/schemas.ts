import { z } from 'zod';
import { isValidPhoneInput } from '../../../src/lib/rules.ts';

export const roleSchema = z.enum([
  'citizen',
  'emergency_responder',
  'government_official',
  'system_administrator',
]);

export const languageSchema = z.enum(['en', 'kn', 'hi']);

export const registerCitizenSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  email: z.string().trim().email('Valid email address required'),
  phone: z
    .string()
    .trim()
    .max(24)
    .optional()
    .default('')
    .refine((v) => isValidPhoneInput(v), 'Valid phone number required (7 to 20 digits if provided)'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  preferredLanguage: languageSchema.default('en'),
  city: z.string().trim().max(120).optional(),
  address: z.string().trim().max(240).optional(),
  privacyConsent: z.literal(true, {
    message: 'Privacy policy consent is required to register',
  }),
  role: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email address required'),
  password: z.string().min(1, 'Password is required'),
  selectedPortalRole: roleSchema,
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email address required'),
});

export const resetPasswordSchema = z.object({
  accessToken: z.string().min(10, 'Valid password recovery token required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

export const bootstrapAdminSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(10, 'Admin password must be at least 10 characters').max(128),
  bootstrapSecret: z.string().min(1, 'Bootstrap secret is required'),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z
    .string()
    .trim()
    .max(24)
    .optional()
    .refine((v) => isValidPhoneInput(v ?? ''), 'Valid phone number required (7 to 20 digits if provided)'),
  preferredLanguage: languageSchema.optional(),
  city: z.string().trim().max(120).optional(),
  address: z.string().trim().max(240).optional(),
});

export const alertCategorySchema = z.enum([
  'Flood',
  'Earthquake',
  'Cyclone',
  'Heavy rainfall',
  'Landslide',
  'Wildfire',
  'Heatwave',
  'Severe storm',
  'Tsunami',
  'Other emergencies',
]);

export const alertSeveritySchema = z.enum([
  'Information',
  'Advisory',
  'Watch',
  'Warning',
  'Critical',
]);

export const createAlertSchema = z.object({
  title: z.string().trim().min(5).max(200),
  category: alertCategorySchema,
  severity: alertSeveritySchema,
  description: z.string().trim().min(10).max(2000),
  affectedArea: z.string().trim().min(3).max(300),
  safetyInstructions: z.string().trim().min(10).max(2000),
  sourceName: z.string().trim().min(2).max(160),
  sourceUrl: z.string().trim().url().optional().or(z.literal('')),
  expiresAt: z.string().optional(),
  publicationStatus: z.enum(['draft', 'published']).default('published'),
  geoLat: z.number().min(-90).max(90).optional(),
  geoLng: z.number().min(-180).max(180).optional(),
  radiusKm: z.number().min(0.5).max(500).optional(),
});

export const updateAlertSchema = z.object({
  title: z.string().trim().min(5).max(200).optional(),
  severity: alertSeveritySchema.optional(),
  description: z.string().trim().min(10).max(2000).optional(),
  affectedArea: z.string().trim().min(3).max(300).optional(),
  safetyInstructions: z.string().trim().min(10).max(2000).optional(),
  publicationStatus: z.enum(['draft', 'published', 'expired', 'withdrawn']).optional(),
  verificationStatus: z.enum(['verified_official', 'pending_verification', 'simulated_demo']).optional(),
});

export const createSosSchema = z.object({
  incidentType: z.string().trim().min(2).max(120),
  description: z.string().trim().min(8).max(2000),
  manualLocation: z.string().trim().min(3).max(300),
  latitude: z.coerce.number().min(-90).max(90).nullable().optional(),
  longitude: z.coerce.number().min(-180).max(180).nullable().optional(),
  peopleCount: z.coerce.number().int().min(1).max(500).default(1),
  contactName: z.string().trim().min(2).max(120),
  contactPhone: z.string().trim().min(7).max(24),
  accessibilityNotes: z.string().trim().max(500).optional(),
  priority: z.enum(['Low', 'Medium', 'High', 'Critical']).optional(),
});

export const assignResponderSchema = z.object({
  responderId: z.string().min(1),
  note: z.string().trim().max(500).optional(),
});

export const updateIncidentStatusSchema = z.object({
  status: z.enum([
    'Submitted',
    'Under Review',
    'Assigned',
    'Responder Accepted',
    'Responding',
    'Assistance Provided',
    'Resolved',
    'Cancelled',
  ]),
  priority: z.enum(['Low', 'Medium', 'High', 'Critical']).optional(),
  note: z.string().trim().max(800).optional(),
});

export const responderActionSchema = z.object({
  action: z.enum(['accept', 'decline']),
  reason: z.string().trim().max(500).optional(),
});

export const shelterSchema = z.object({
  name: z.string().trim().min(3).max(200),
  category: z.enum([
    'Emergency Shelter',
    'Hospital',
    'Relief Center',
    'Food Distribution',
    'Water Distribution',
    'Medical Assistance',
    'Rescue Support',
  ]),
  address: z.string().trim().min(4).max(300),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  contactPhone: z.string().trim().max(40).optional(),
  capacity: z.coerce.number().int().min(0).max(50000),
  occupancy: z.coerce.number().int().min(0).max(50000).nullable().optional(),
  availabilityStatus: z.enum(['Open', 'Limited', 'Full', 'Closed', 'Unverified']),
  services: z.array(z.string().trim().min(1)).default([]),
  accessibilityFeatures: z.string().trim().max(300).optional(),
  operatingStatus: z.string().trim().min(2).max(100).default('Active'),
  sourceName: z.string().trim().min(2).max(160).default('Municipal Disaster Cell'),
});

export const updateShelterSchema = z.object({
  occupancy: z.coerce.number().int().min(0).max(50000).nullable().optional(),
  availabilityStatus: z.enum(['Open', 'Limited', 'Full', 'Closed', 'Unverified']).optional(),
  operatingStatus: z.string().trim().max(100).optional(),
  verificationStatus: z.enum(['verified_official', 'pending', 'simulated_demo']).optional(),
  note: z.string().trim().max(400).optional(),
});

export const createReportSchema = z.object({
  category: z.enum([
    'Flooded road',
    'Fallen tree',
    'Landslide',
    'Fire',
    'Blocked road',
    'Damaged building',
    'Waterlogging',
    'Infrastructure damage',
    'Other hazard',
  ]),
  description: z.string().trim().min(8).max(1500),
  locationText: z.string().trim().min(3).max(300),
  latitude: z.coerce.number().min(-90).max(90).nullable().optional(),
  longitude: z.coerce.number().min(-180).max(180).nullable().optional(),
});

export const moderateReportSchema = z.object({
  status: z.enum(['Under Review', 'Verified', 'Rejected', 'Resolved']),
  moderationNote: z.string().trim().max(500).optional(),
});

export const emergencyContactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  relationship: z.string().trim().min(2).max(60),
  phone: z.string().trim().min(7).max(24),
  email: z.string().trim().email().optional().or(z.literal('')),
  notes: z.string().trim().max(300).optional(),
});

export const familyMemberSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  relationship: z.string().trim().min(2).max(60),
  phone: z.string().trim().max(24).optional(),
  shareLocationConsent: z.boolean().default(false),
});

export const safetyCheckInSchema = z.object({
  status: z.enum(['safe', 'need_assistance', 'relocating']),
  message: z.string().trim().max(400).optional(),
  shareLocation: z.boolean().default(false),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
});

export const aiChatSchema = z.object({
  message: z.string().trim().min(2).max(2000),
  language: languageSchema.default('en'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(4000),
      }),
    )
    .max(10)
    .optional(),
});

export const adminCreateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(7).max(24).optional(),
  password: z.string().min(8).max(128),
  role: roleSchema,
  city: z.string().trim().max(120).optional(),
});

export const adminUpdateRoleSchema = z.object({
  role: roleSchema,
});

export const adminUpdateStatusSchema = z.object({
  isActive: z.boolean(),
});

export const notificationPrefsSchema = z.object({
  alertsEnabled: z.boolean(),
  sosUpdatesEnabled: z.boolean(),
  reportsEnabled: z.boolean(),
  familyCheckinsEnabled: z.boolean(),
  shelterUpdatesEnabled: z.boolean(),
});

export const updateIntegrationSchema = z.object({
  enabled: z.boolean().optional(),
  statusMessage: z.string().trim().max(300).optional(),
  config: z.record(z.string(), z.unknown()).optional(),
});

export const smsAudienceFilterSchema = z.enum([
  'all_citizens_with_phone',
  'all_users_with_phone',
  'city_residents',
  'responders_only',
  'custom_selection',
]);

export const createSmsCampaignSchema = z.object({
  alertId: z.string().optional().nullable(),
  title: z.string().trim().min(3).max(200),
  severity: alertSeveritySchema,
  affectedArea: z.string().trim().min(2).max(240),
  audienceFilter: smsAudienceFilterSchema,
  targetCity: z.string().trim().max(120).optional(),
  selectedUserIds: z.array(z.string()).optional(),
  messageEn: z.string().trim().min(5).max(800),
  messageKn: z.string().trim().min(5).max(800),
  messageHi: z.string().trim().min(5).max(800),
});

export const simulateSmsStepSchema = z.object({
  mode: z.enum(['step', 'complete_all']).default('step'),
});
