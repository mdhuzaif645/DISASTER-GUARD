import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import {
  canResponderAccessIncident,
  generateIncidentReference,
  isDuplicateRecentSos,
  isValidIncidentTransition,
} from '../../../src/lib/rules.ts';
import type {
  DisasterAlert,
  IncidentPriority,
  IncidentStatus,
  ShelterResource,
  SosIncident,
} from '../../../src/types/domain.ts';
import { getSupabaseAdmin } from '../integrations/supabase.ts';
import {
  authenticateRequest,
  optionalAuth,
  requireAction,
  requireRole,
} from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import {
  broadcastAlertNotification,
  createNotification,
  recordAuditLog,
} from '../services/auditService.ts';
import { getDemoState } from '../services/demoStore.ts';
import {
  assignResponderSchema,
  createAlertSchema,
  createSosSchema,
  responderActionSchema,
  shelterSchema,
  updateAlertSchema,
  updateIncidentStatusSchema,
  updateShelterSchema,
} from '../validators/schemas.ts';

export const operationsRouter = Router();

const uploadsDir = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.jpg';
      cb(null, `${crypto.randomUUID()}${safeExt}`);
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

function mapAlertRow(row: Record<string, unknown>, acknowledged = false): DisasterAlert {
  return {
    id: String(row.id),
    title: String(row.title),
    category: row.category as DisasterAlert['category'],
    severity: row.severity as DisasterAlert['severity'],
    description: String(row.description),
    affectedArea: String(row.affected_area),
    safetyInstructions: String(row.safety_instructions),
    sourceName: String(row.source_name),
    sourceUrl: row.source_url ? String(row.source_url) : undefined,
    issuedAt: String(row.issued_at),
    updatedAt: String(row.updated_at),
    expiresAt: row.expires_at ? String(row.expires_at) : undefined,
    verificationStatus: row.verification_status as DisasterAlert['verificationStatus'],
    publicationStatus: row.publication_status as DisasterAlert['publicationStatus'],
    isDemo: Boolean(row.is_demo),
    geoLat: row.geo_lat != null ? Number(row.geo_lat) : undefined,
    geoLng: row.geo_lng != null ? Number(row.geo_lng) : undefined,
    radiusKm: row.radius_km != null ? Number(row.radius_km) : undefined,
    acknowledged,
  };
}

function mapShelterRow(row: Record<string, unknown>): ShelterResource {
  return {
    id: String(row.id),
    name: String(row.name),
    category: row.category as ShelterResource['category'],
    address: String(row.address),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    contactPhone: row.contact_phone ? String(row.contact_phone) : undefined,
    capacity: Number(row.capacity ?? 0),
    occupancy: row.occupancy != null ? Number(row.occupancy) : null,
    availabilityStatus: row.availability_status as ShelterResource['availabilityStatus'],
    services: Array.isArray(row.services) ? row.services.map(String) : [],
    accessibilityFeatures: row.accessibility_features ? String(row.accessibility_features) : undefined,
    operatingStatus: String(row.operating_status ?? 'Active'),
    verificationStatus: row.verification_status as ShelterResource['verificationStatus'],
    sourceName: String(row.source_name),
    isDemo: Boolean(row.is_demo),
    lastUpdatedAt: String(row.last_updated_at),
  };
}

// ---------------- ALERTS ----------------

operationsRouter.get('/alerts', optionalAuth, async (req, res, next) => {
  try {
    const wantsDemo = req.user?.isDemo || req.query.demo === 'true';
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const severity = typeof req.query.severity === 'string' ? req.query.severity : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    if (wantsDemo) {
      const acks = req.user ? getDemoState().acknowledgedAlertIdsByUser[req.user.id] || [] : [];
      const includeDrafts = req.user?.role === 'government_official';
      const filtered = getDemoState()
        .alerts.filter((a) => (includeDrafts ? true : a.publicationStatus === 'published' || a.publicationStatus === 'expired'))
        .filter((a) => (!category || category === 'all' ? true : a.category === category))
        .filter((a) => (!severity || severity === 'all' ? true : a.severity === severity))
        .filter((a) =>
          !q
            ? true
            : a.title.toLowerCase().includes(q) ||
              a.affectedArea.toLowerCase().includes(q) ||
              a.description.toLowerCase().includes(q),
        )
        .map((a) => ({ ...a, acknowledged: acks.includes(a.id) }));

      res.json({ alerts: filtered, source: 'demo' });
      return;
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      res.json({
        alerts: [],
        source: 'unconfigured',
        message: 'Supabase not configured. Connect Supabase for live official alerts or activate Demo Mode.',
      });
      return;
    }

    let query = admin.from('alerts').select('*').eq('is_demo', false).order('issued_at', { ascending: false });
    if (req.user?.role !== 'government_official') {
      query = query.in('publication_status', ['published', 'expired']);
    }
    if (category && category !== 'all') query = query.eq('category', category);
    if (severity && severity !== 'all') query = query.eq('severity', severity);

    const { data, error } = await query;
    if (error) throw new AppError(500, error.message, 'ALERTS_FETCH_FAILED');

    let ackIds = new Set<string>();
    if (req.user) {
      const { data: ackRows } = await admin
        .from('alert_acknowledgements')
        .select('alert_id')
        .eq('user_id', req.user.id);
      ackIds = new Set((ackRows || []).map((r) => String(r.alert_id)));
    }

    const mapped = (data || [])
      .map((r) => mapAlertRow(r, ackIds.has(String(r.id))))
      .filter((a) =>
        !q
          ? true
          : a.title.toLowerCase().includes(q) ||
            a.affectedArea.toLowerCase().includes(q) ||
            a.description.toLowerCase().includes(q),
      );

    res.json({ alerts: mapped, source: 'supabase' });
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/alerts',
  authenticateRequest,
  requireAction('publish_official_alert'),
  async (req, res, next) => {
    try {
      const body = createAlertSchema.parse(req.body);
      const nowIso = new Date().toISOString();

      if (req.user!.isDemo) {
        const created: DisasterAlert = {
          id: `demo-alert-${crypto.randomUUID().slice(0, 8)}`,
          title: body.title.startsWith('[SIMULATED DEMO]') ? body.title : `[SIMULATED DEMO] ${body.title}`,
          category: body.category,
          severity: body.severity,
          description: body.description,
          affectedArea: body.affectedArea,
          safetyInstructions: body.safetyInstructions,
          sourceName: `${body.sourceName} (Demo Simulation)`,
          sourceUrl: body.sourceUrl || undefined,
          issuedAt: nowIso,
          updatedAt: nowIso,
          expiresAt: body.expiresAt || undefined,
          verificationStatus: 'simulated_demo',
          publicationStatus: body.publicationStatus,
          isDemo: true,
          geoLat: body.geoLat,
          geoLng: body.geoLng,
          radiusKm: body.radiusKm,
        };
        getDemoState().alerts.unshift(created);
        await recordAuditLog({
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'CREATE_DEMO_ALERT',
          resourceType: 'alert',
          resourceId: created.id,
          details: { title: created.title, severity: created.severity },
          isDemo: true,
        });
        let notifiedCitizens = 0;
        if (created.publicationStatus === 'published') {
          notifiedCitizens = await broadcastAlertNotification({
            title: created.title,
            severity: created.severity,
            affectedArea: created.affectedArea,
            safetyInstructions: created.safetyInstructions,
            isDemo: true,
          });
        }
        res.status(201).json({ alert: created, notifiedCitizens });
        return;
      }

      const admin = getSupabaseAdmin()!;
      const { data, error } = await admin
        .from('alerts')
        .insert({
          title: body.title,
          category: body.category,
          severity: body.severity,
          description: body.description,
          affected_area: body.affectedArea,
          safety_instructions: body.safetyInstructions,
          source_name: body.sourceName,
          source_url: body.sourceUrl || null,
          expires_at: body.expiresAt || null,
          verification_status: 'verified_official',
          publication_status: body.publicationStatus,
          is_demo: false,
          geo_lat: body.geoLat ?? null,
          geo_lng: body.geoLng ?? null,
          radius_km: body.radiusKm ?? null,
          created_by: req.user!.id,
          approved_by: req.user!.id,
        })
        .select('*')
        .single();

      if (error) throw new AppError(400, error.message, 'ALERT_CREATE_FAILED');
      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'CREATE_OFFICIAL_ALERT',
        resourceType: 'alert',
        resourceId: String(data.id),
        details: { title: body.title, severity: body.severity },
        ipAddress: req.ip,
        isDemo: false,
      });

      const mapped = mapAlertRow(data);
      let notifiedCitizens = 0;
      if (mapped.publicationStatus === 'published') {
        notifiedCitizens = await broadcastAlertNotification({
          title: mapped.title,
          severity: mapped.severity,
          affectedArea: mapped.affectedArea,
          safetyInstructions: mapped.safetyInstructions,
          isDemo: false,
        });
      }

      res.status(201).json({ alert: mapped, notifiedCitizens });
    } catch (err) {
      next(err);
    }
  },
);

operationsRouter.patch(
  '/alerts/:id',
  authenticateRequest,
  requireAction('publish_official_alert'),
  async (req, res, next) => {
    try {
      const body = updateAlertSchema.parse(req.body);
      const alertId = req.params.id;

      if (req.user!.isDemo) {
        const target = getDemoState().alerts.find((a) => a.id === alertId);
        if (!target) throw new AppError(404, 'Alert not found.', 'NOT_FOUND');
        const wasPublished = target.publicationStatus === 'published';
        if (body.title) target.title = body.title;
        if (body.severity) target.severity = body.severity;
        if (body.description) target.description = body.description;
        if (body.affectedArea) target.affectedArea = body.affectedArea;
        if (body.safetyInstructions) target.safetyInstructions = body.safetyInstructions;
        if (body.publicationStatus) target.publicationStatus = body.publicationStatus;
        if (body.verificationStatus) target.verificationStatus = body.verificationStatus;
        target.updatedAt = new Date().toISOString();

        await recordAuditLog({
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'UPDATE_DEMO_ALERT',
          resourceType: 'alert',
          resourceId: target.id,
          details: body as Record<string, unknown>,
          isDemo: true,
        });
        if (!wasPublished && target.publicationStatus === 'published') {
          await broadcastAlertNotification({
            title: target.title,
            severity: target.severity,
            affectedArea: target.affectedArea,
            safetyInstructions: target.safetyInstructions,
            isDemo: true,
          });
        }
        res.json({ alert: target });
        return;
      }

      const admin = getSupabaseAdmin()!;
      const { data: beforeRow } = await admin
        .from('alerts')
        .select('publication_status')
        .eq('id', alertId)
        .maybeSingle();

      const { data, error } = await admin
        .from('alerts')
        .update({
          ...(body.title ? { title: body.title } : {}),
          ...(body.severity ? { severity: body.severity } : {}),
          ...(body.description ? { description: body.description } : {}),
          ...(body.affectedArea ? { affected_area: body.affectedArea } : {}),
          ...(body.safetyInstructions ? { safety_instructions: body.safetyInstructions } : {}),
          ...(body.publicationStatus ? { publication_status: body.publicationStatus } : {}),
          ...(body.verificationStatus ? { verification_status: body.verificationStatus } : {}),
        })
        .eq('id', alertId)
        .select('*')
        .single();

      if (error) throw new AppError(400, error.message, 'ALERT_UPDATE_FAILED');
      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'UPDATE_OFFICIAL_ALERT',
        resourceType: 'alert',
        resourceId: alertId,
        details: body as Record<string, unknown>,
        ipAddress: req.ip,
        isDemo: false,
      });
      const mapped = mapAlertRow(data);
      if (beforeRow?.publication_status !== 'published' && mapped.publicationStatus === 'published') {
        await broadcastAlertNotification({
          title: mapped.title,
          severity: mapped.severity,
          affectedArea: mapped.affectedArea,
          safetyInstructions: mapped.safetyInstructions,
          isDemo: false,
        });
      }
      res.json({ alert: mapped });
    } catch (err) {
      next(err);
    }
  },
);

operationsRouter.post('/alerts/:id/acknowledge', authenticateRequest, async (req, res, next) => {
  try {
    const alertId = req.params.id;
    if (req.user!.isDemo) {
      const acks = getDemoState().acknowledgedAlertIdsByUser[req.user!.id] || [];
      if (!acks.includes(alertId)) {
        acks.push(alertId);
        getDemoState().acknowledgedAlertIdsByUser[req.user!.id] = acks;
      }
      res.json({ acknowledged: true });
      return;
    }

    const admin = getSupabaseAdmin()!;
    const { error } = await admin.from('alert_acknowledgements').upsert(
      { alert_id: alertId, user_id: req.user!.id },
      { onConflict: 'alert_id,user_id' },
    );
    if (error) throw new AppError(400, error.message, 'ACK_FAILED');
    res.json({ acknowledged: true });
  } catch (err) {
    next(err);
  }
});

// ---------------- SOS & INCIDENTS ----------------

operationsRouter.get('/incidents', authenticateRequest, async (req, res, next) => {
  try {
    const user = req.user!;
    if (user.isDemo) {
      let list = getDemoState().incidents;
      if (user.role === 'citizen') {
        list = list.filter((i) => i.citizenId === user.id);
      } else if (user.role === 'emergency_responder') {
        list = list.filter((i) => canResponderAccessIncident(user.id, i));
      } else if (user.role === 'system_administrator') {
        // System administrators see aggregate counts/metadata, not private citizen SOS details
        list = list.map((i) => ({
          ...i,
          description: '[Restricted Operational Content]',
          contactPhone: '[Protected]',
        }));
      }
      res.json({ incidents: list, source: 'demo' });
      return;
    }

    const admin = getSupabaseAdmin()!;
    let query = admin
      .from('incidents')
      .select(`
        *,
        incident_assignments (responder_id, assignment_status),
        incident_status_history (id, status, note, changed_by, created_at)
      `)
      .eq('is_demo', false)
      .order('created_at', { ascending: false });

    if (user.role === 'citizen') {
      query = query.eq('citizen_id', user.id);
    }

    const { data, error } = await query;
    if (error) throw new AppError(500, error.message, 'INCIDENTS_FETCH_FAILED');

    let rows = (data || []) as Array<Record<string, unknown>>;
    if (user.role === 'emergency_responder') {
      rows = rows.filter((r) => {
        const assigns = (r.incident_assignments as Array<Record<string, unknown>>) || [];
        return assigns.some((a) => String(a.responder_id) === user.id);
      });
    }

    const mapped: SosIncident[] = rows.map((r) => {
      const assigns = (r.incident_assignments as Array<Record<string, unknown>>) || [];
      const activeAssign = assigns.find((a) => a.assignment_status !== 'reassigned') || assigns[0];
      const hist = ((r.incident_status_history as Array<Record<string, unknown>>) || []).map((h) => ({
        id: String(h.id),
        incidentId: String(r.id),
        status: h.status as IncidentStatus,
        note: h.note ? String(h.note) : undefined,
        changedBy: String(h.changed_by || ''),
        createdAt: String(h.created_at),
      }));

      return {
        id: String(r.id),
        referenceCode: String(r.reference_code),
        citizenId: String(r.citizen_id),
        incidentType: String(r.incident_type),
        description: user.role === 'system_administrator' ? '[Restricted]' : String(r.description),
        latitude: r.latitude != null ? Number(r.latitude) : null,
        longitude: r.longitude != null ? Number(r.longitude) : null,
        manualLocation: String(r.manual_location),
        peopleCount: Number(r.people_count ?? 1),
        contactName: String(r.contact_name),
        contactPhone: user.role === 'system_administrator' ? '[Protected]' : String(r.contact_phone),
        accessibilityNotes: r.accessibility_notes ? String(r.accessibility_notes) : undefined,
        attachmentUrl: r.attachment_path ? String(r.attachment_path) : undefined,
        priority: r.priority as IncidentPriority,
        status: r.status as IncidentStatus,
        assignedResponderId: activeAssign ? String(activeAssign.responder_id) : null,
        assignmentStatus: activeAssign
          ? (activeAssign.assignment_status as SosIncident['assignmentStatus'])
          : undefined,
        isDemo: false,
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
        history: hist.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      };
    });

    res.json({ incidents: mapped, source: 'supabase' });
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/incidents',
  authenticateRequest,
  requireAction('submit_sos'),
  upload.single('photo'),
  async (req, res, next) => {
    try {
      const body = createSosSchema.parse(req.body);
      const user = req.user!;
      const attachmentUrl = req.file ? `/uploads/${req.file.filename}` : undefined;
      const nowIso = new Date().toISOString();
      const referenceCode = generateIncidentReference(new Date());

      if (user.isDemo) {
        const duplicate = isDuplicateRecentSos(getDemoState().incidents, {
          citizenId: user.id,
          incidentType: body.incidentType,
          manualLocation: body.manualLocation,
        });
        if (duplicate) {
          throw new AppError(
            409,
            'A matching active SOS request was already submitted within the last 2 minutes. Track it in your active SOS timeline.',
            'DUPLICATE_SOS_PREVENTED',
          );
        }

        const newIncident: SosIncident = {
          id: `demo-inc-${crypto.randomUUID().slice(0, 8)}`,
          referenceCode,
          citizenId: user.id,
          citizenName: user.fullName,
          incidentType: body.incidentType,
          description: body.description,
          latitude: body.latitude ?? null,
          longitude: body.longitude ?? null,
          manualLocation: body.manualLocation,
          peopleCount: body.peopleCount,
          contactName: body.contactName,
          contactPhone: body.contactPhone,
          accessibilityNotes: body.accessibilityNotes,
          attachmentUrl,
          priority: body.priority || 'High',
          status: 'Submitted',
          assignedResponderId: null,
          assignedResponderName: null,
          isDemo: true,
          createdAt: nowIso,
          updatedAt: nowIso,
          history: [
            {
              id: `hist-${crypto.randomUUID().slice(0, 8)}`,
              incidentId: 'pending',
              status: 'Submitted',
              note: 'Simulated Demo SOS logged (not transmitted to real emergency services).',
              changedBy: user.id,
              changedByName: user.fullName,
              createdAt: nowIso,
            },
          ],
        };
        newIncident.history[0].incidentId = newIncident.id;
        getDemoState().incidents.unshift(newIncident);

        await createNotification({
          userId: user.id,
          eventType: 'sos_confirmation',
          title: `[Demo] SOS Logged: ${referenceCode}`,
          body: 'Simulated SOS saved in Demo Mode. Not transmitted to real emergency dispatch.',
          linkPath: '/app/sos',
          isDemo: true,
        });

        res.status(201).json({
          incident: newIncident,
          simulated: true,
          message: 'Simulated Demo SOS saved. Note: Demo mode does not dispatch real emergency teams.',
        });
        return;
      }

      const admin = getSupabaseAdmin()!;
      const { data: recentRows } = await admin
        .from('incidents')
        .select('citizen_id, incident_type, manual_location, status, created_at')
        .eq('citizen_id', user.id)
        .gte('created_at', new Date(Date.now() - 2 * 60 * 1000).toISOString());

      if (
        isDuplicateRecentSos(
          (recentRows || []).map((r) => ({
            citizenId: String(r.citizen_id),
            incidentType: String(r.incident_type),
            manualLocation: String(r.manual_location),
            status: r.status as IncidentStatus,
            createdAt: String(r.created_at),
          })),
          {
            citizenId: user.id,
            incidentType: body.incidentType,
            manualLocation: body.manualLocation,
          },
        )
      ) {
        throw new AppError(
          409,
          'Duplicate SOS prevented: you already submitted an identical active request within the last 2 minutes.',
          'DUPLICATE_SOS_PREVENTED',
        );
      }

      const { data, error } = await admin
        .from('incidents')
        .insert({
          reference_code: referenceCode,
          citizen_id: user.id,
          incident_type: body.incidentType,
          description: body.description,
          latitude: body.latitude ?? null,
          longitude: body.longitude ?? null,
          manual_location: body.manualLocation,
          people_count: body.peopleCount,
          contact_name: body.contactName,
          contact_phone: body.contactPhone,
          accessibility_notes: body.accessibilityNotes ?? null,
          attachment_path: attachmentUrl ?? null,
          priority: body.priority || 'High',
          status: 'Submitted',
          is_demo: false,
        })
        .select('*')
        .single();

      if (error) throw new AppError(400, error.message, 'SOS_CREATE_FAILED');

      await admin.from('incident_status_history').insert({
        incident_id: data.id,
        status: 'Submitted',
        note: 'SOS request submitted by citizen.',
        changed_by: user.id,
      });

      await createNotification({
        userId: user.id,
        eventType: 'sos_confirmation',
        title: `SOS Confirmed: ${referenceCode}`,
        body: 'Your emergency assistance request has been logged for official review.',
        linkPath: '/app/sos',
        isDemo: false,
      });

      await recordAuditLog({
        actorId: user.id,
        actorRole: user.role,
        action: 'SOS_SUBMITTED',
        resourceType: 'incident',
        resourceId: String(data.id),
        details: { referenceCode, priority: data.priority },
        ipAddress: req.ip,
        isDemo: false,
      });

      res.status(201).json({
        incident: {
          id: String(data.id),
          referenceCode,
          citizenId: user.id,
          incidentType: body.incidentType,
          description: body.description,
          latitude: body.latitude ?? null,
          longitude: body.longitude ?? null,
          manualLocation: body.manualLocation,
          peopleCount: body.peopleCount,
          contactName: body.contactName,
          contactPhone: body.contactPhone,
          accessibilityNotes: body.accessibilityNotes,
          attachmentUrl,
          priority: data.priority,
          status: 'Submitted',
          isDemo: false,
          createdAt: String(data.created_at),
          updatedAt: String(data.updated_at),
          history: [
            {
              id: 'init',
              incidentId: String(data.id),
              status: 'Submitted',
              note: 'SOS request submitted by citizen.',
              changedBy: user.id,
              createdAt: String(data.created_at),
            },
          ],
        },
        simulated: false,
      });
    } catch (err) {
      next(err);
    }
  },
);

// Assign Responder (Government Official Only)
operationsRouter.post(
  '/incidents/:id/assign',
  authenticateRequest,
  requireAction('assign_responder'),
  async (req, res, next) => {
    try {
      const body = assignResponderSchema.parse(req.body);
      const incidentId = req.params.id;
      const user = req.user!;
      const nowIso = new Date().toISOString();

      if (user.isDemo) {
        const inc = getDemoState().incidents.find((i) => i.id === incidentId);
        const responder = getDemoState().users.find(
          (u) => u.id === body.responderId && u.role === 'emergency_responder',
        );
        if (!inc) throw new AppError(404, 'Incident not found.', 'NOT_FOUND');
        if (!responder) throw new AppError(400, 'Selected user is not an active Emergency Responder.', 'INVALID_RESPONDER');

        inc.assignedResponderId = responder.id;
        inc.assignedResponderName = responder.fullName;
        inc.assignmentStatus = 'pending';
        inc.status = 'Assigned';
        inc.updatedAt = nowIso;
        inc.history.push({
          id: `hist-${crypto.randomUUID().slice(0, 8)}`,
          incidentId: inc.id,
          status: 'Assigned',
          note: body.note || `Assigned to ${responder.fullName}`,
          changedBy: user.id,
          changedByName: user.fullName,
          createdAt: nowIso,
        });

        await createNotification({
          userId: responder.id,
          eventType: 'sos_assignment',
          title: `[Demo] Assigned Incident ${inc.referenceCode}`,
          body: `${inc.incidentType} at ${inc.manualLocation}`,
          linkPath: '/app/responder/incidents',
          isDemo: true,
        });
        await createNotification({
          userId: inc.citizenId,
          eventType: 'sos_update',
          title: `[Demo] Responder Assigned to ${inc.referenceCode}`,
          body: `${responder.fullName} has been assigned to your SOS request.`,
          linkPath: '/app/sos',
          isDemo: true,
        });
        await recordAuditLog({
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          action: 'ASSIGN_RESPONDER',
          resourceType: 'incident',
          resourceId: inc.id,
          details: { responderId: responder.id, referenceCode: inc.referenceCode },
          isDemo: true,
        });

        res.json({ incident: inc });
        return;
      }

      const admin = getSupabaseAdmin()!;
      const { data: responderRole } = await admin
        .from('user_roles')
        .select('role, is_active')
        .eq('user_id', body.responderId)
        .maybeSingle();

      if (!responderRole || responderRole.role !== 'emergency_responder' || !responderRole.is_active) {
        throw new AppError(400, 'Target user is not an active Emergency Responder.', 'INVALID_RESPONDER');
      }

      await admin
        .from('incident_assignments')
        .update({ assignment_status: 'reassigned' })
        .eq('incident_id', incidentId)
        .in('assignment_status', ['pending', 'accepted']);

      await admin.from('incident_assignments').upsert(
        {
          incident_id: incidentId,
          responder_id: body.responderId,
          assigned_by: user.id,
          assignment_status: 'pending',
          notes: body.note ?? null,
        },
        { onConflict: 'incident_id,responder_id' },
      );

      const { data: updated } = await admin
        .from('incidents')
        .update({ status: 'Assigned' })
        .eq('id', incidentId)
        .select('*')
        .single();

      await admin.from('incident_status_history').insert({
        incident_id: incidentId,
        status: 'Assigned',
        note: body.note || 'Responder assigned by Government Official.',
        changed_by: user.id,
      });

      await createNotification({
        userId: body.responderId,
        eventType: 'sos_assignment',
        title: `New Incident Assigned: ${updated?.reference_code || incidentId}`,
        body: body.note || 'Review assignment and accept/respond promptly.',
        linkPath: '/app/responder/incidents',
        isDemo: false,
      });

      if (updated?.citizen_id) {
        await createNotification({
          userId: String(updated.citizen_id),
          eventType: 'sos_update',
          title: `Responder Assigned to ${updated.reference_code || incidentId}`,
          body: body.note || 'An emergency response unit has been assigned to your SOS request.',
          linkPath: '/app/sos',
          isDemo: false,
        });
      }

      await recordAuditLog({
        actorId: user.id,
        actorRole: user.role,
        action: 'ASSIGN_RESPONDER',
        resourceType: 'incident',
        resourceId: incidentId,
        details: { responderId: body.responderId },
        ipAddress: req.ip,
        isDemo: false,
      });

      res.json({ incident: updated });
    } catch (err) {
      next(err);
    }
  },
);

// Responder Accept/Decline Assignment
operationsRouter.post(
  '/incidents/:id/respond',
  authenticateRequest,
  requireRole('emergency_responder'),
  async (req, res, next) => {
    try {
      const body = responderActionSchema.parse(req.body);
      const incidentId = req.params.id;
      const user = req.user!;
      const nowIso = new Date().toISOString();

      if (user.isDemo) {
        const inc = getDemoState().incidents.find((i) => i.id === incidentId);
        if (!inc) throw new AppError(404, 'Incident not found.', 'NOT_FOUND');
        if (!canResponderAccessIncident(user.id, inc)) {
          throw new AppError(403, 'Access denied: this incident is not assigned to you.', 'FORBIDDEN_INCIDENT');
        }

        if (body.action === 'accept') {
          inc.assignmentStatus = 'accepted';
          inc.status = 'Responder Accepted';
          inc.history.push({
            id: `hist-${crypto.randomUUID().slice(0, 8)}`,
            incidentId: inc.id,
            status: 'Responder Accepted',
            note: 'Responder accepted assignment and is preparing dispatch.',
            changedBy: user.id,
            changedByName: user.fullName,
            createdAt: nowIso,
          });
          await createNotification({
            userId: inc.citizenId,
            eventType: 'sos_status_update',
            title: `[Demo] Responder Accepted ${inc.referenceCode}`,
            body: `${user.fullName} accepted your SOS assignment and is preparing dispatch.`,
            linkPath: '/app/sos',
            isDemo: true,
          });
        } else {
          inc.assignmentStatus = 'declined';
          inc.assignedResponderId = null;
          inc.assignedResponderName = null;
          inc.status = 'Under Review';
          inc.history.push({
            id: `hist-${crypto.randomUUID().slice(0, 8)}`,
            incidentId: inc.id,
            status: 'Under Review',
            note: `Assignment declined by responder: ${body.reason || 'Unit unavailable'}`,
            changedBy: user.id,
            changedByName: user.fullName,
            createdAt: nowIso,
          });
          await createNotification({
            userId: inc.citizenId,
            eventType: 'sos_status_update',
            title: `[Demo] SOS ${inc.referenceCode} Returned Under Review`,
            body: 'Operations center is reassigning another available unit to your request.',
            linkPath: '/app/sos',
            isDemo: true,
          });
        }
        inc.updatedAt = nowIso;
        res.json({ incident: inc });
        return;
      }

      const admin = getSupabaseAdmin()!;
      const { data: assignRow } = await admin
        .from('incident_assignments')
        .select('*')
        .eq('incident_id', incidentId)
        .eq('responder_id', user.id)
        .maybeSingle();

      if (!assignRow) {
        throw new AppError(403, 'Access denied: this incident is not assigned to you.', 'FORBIDDEN_INCIDENT');
      }

      const { data: incRow } = await admin
        .from('incidents')
        .select('citizen_id, reference_code')
        .eq('id', incidentId)
        .maybeSingle();

      if (body.action === 'accept') {
        await admin
          .from('incident_assignments')
          .update({ assignment_status: 'accepted', accepted_at: nowIso })
          .eq('id', assignRow.id);
        await admin.from('incidents').update({ status: 'Responder Accepted' }).eq('id', incidentId);
        await admin.from('incident_status_history').insert({
          incident_id: incidentId,
          status: 'Responder Accepted',
          note: 'Responder accepted assignment.',
          changed_by: user.id,
        });
        if (incRow?.citizen_id) {
          await createNotification({
            userId: String(incRow.citizen_id),
            eventType: 'sos_status_update',
            title: `Responder Accepted ${incRow.reference_code || incidentId}`,
            body: 'Your assigned responder accepted the request and is preparing dispatch.',
            linkPath: '/app/sos',
            isDemo: false,
          });
        }
      } else {
        await admin
          .from('incident_assignments')
          .update({ assignment_status: 'declined', declined_reason: body.reason ?? 'Unavailable' })
          .eq('id', assignRow.id);
        await admin.from('incidents').update({ status: 'Under Review' }).eq('id', incidentId);
        await admin.from('incident_status_history').insert({
          incident_id: incidentId,
          status: 'Under Review',
          note: `Responder declined: ${body.reason || 'Unavailable'}`,
          changed_by: user.id,
        });
        if (incRow?.citizen_id) {
          await createNotification({
            userId: String(incRow.citizen_id),
            eventType: 'sos_status_update',
            title: `SOS ${incRow.reference_code || incidentId} Returned Under Review`,
            body: 'Operations center is assigning another responder unit.',
            linkPath: '/app/sos',
            isDemo: false,
          });
        }
      }

      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  },
);

// Update Incident Status (Authorized Official or Assigned Responder, or Citizen Cancel while Submitted)
operationsRouter.patch('/incidents/:id/status', authenticateRequest, async (req, res, next) => {
  try {
    const body = updateIncidentStatusSchema.parse(req.body);
    const incidentId = req.params.id;
    const user = req.user!;
    const nowIso = new Date().toISOString();

    if (user.isDemo) {
      const inc = getDemoState().incidents.find((i) => i.id === incidentId);
      if (!inc) throw new AppError(404, 'Incident not found.', 'NOT_FOUND');

      if (user.role === 'citizen') {
        if (inc.citizenId !== user.id || body.status !== 'Cancelled' || inc.status !== 'Submitted') {
          throw new AppError(403, 'Citizens may only cancel their own Submitted SOS requests.', 'FORBIDDEN');
        }
      } else if (user.role === 'emergency_responder') {
        if (!canResponderAccessIncident(user.id, inc)) {
          throw new AppError(403, 'Access denied: incident is not assigned to your unit.', 'FORBIDDEN_INCIDENT');
        }
      } else if (user.role !== 'government_official') {
        throw new AppError(403, 'Only authorized officials or assigned responders may update incident status.', 'FORBIDDEN');
      }

      if (!isValidIncidentTransition(inc.status, body.status)) {
        throw new AppError(
          400,
          `Invalid status transition from "${inc.status}" to "${body.status}".`,
          'INVALID_TRANSITION',
        );
      }

      inc.status = body.status;
      if (body.priority && user.role === 'government_official') inc.priority = body.priority;
      if (body.status === 'Resolved') inc.assignmentStatus = 'completed';
      inc.updatedAt = nowIso;
      inc.history.push({
        id: `hist-${crypto.randomUUID().slice(0, 8)}`,
        incidentId: inc.id,
        status: body.status,
        note: body.note,
        changedBy: user.id,
        changedByName: user.fullName,
        createdAt: nowIso,
      });

      await createNotification({
        userId: inc.citizenId,
        eventType: 'sos_status_update',
        title: `[Demo] SOS ${inc.referenceCode}: ${body.status}`,
        body: body.note || `Incident status updated by ${user.fullName}.`,
        linkPath: '/app/sos',
        isDemo: true,
      });
      if (user.role === 'government_official' && inc.assignedResponderId) {
        await createNotification({
          userId: inc.assignedResponderId,
          eventType: 'sos_status_update',
          title: `[Demo] Dispatch Update ${inc.referenceCode}: ${body.status}`,
          body: body.note || `Status updated by ${user.fullName}.`,
          linkPath: '/app/responder/incidents',
          isDemo: true,
        });
      }
      await recordAuditLog({
        actorId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'UPDATE_INCIDENT_STATUS',
        resourceType: 'incident',
        resourceId: inc.id,
        details: { status: body.status, note: body.note },
        isDemo: true,
      });

      res.json({ incident: inc });
      return;
    }

    const admin = getSupabaseAdmin()!;
    const { data: current } = await admin.from('incidents').select('*').eq('id', incidentId).maybeSingle();
    if (!current) throw new AppError(404, 'Incident not found.', 'NOT_FOUND');

    if (user.role === 'citizen') {
      if (current.citizen_id !== user.id || body.status !== 'Cancelled' || current.status !== 'Submitted') {
        throw new AppError(403, 'Citizens may only cancel their own Submitted SOS requests.', 'FORBIDDEN');
      }
    } else if (user.role === 'emergency_responder') {
      const { data: assign } = await admin
        .from('incident_assignments')
        .select('id')
        .eq('incident_id', incidentId)
        .eq('responder_id', user.id)
        .maybeSingle();
      if (!assign) throw new AppError(403, 'Incident not assigned to you.', 'FORBIDDEN_INCIDENT');
    } else if (user.role !== 'government_official') {
      throw new AppError(403, 'Unauthorized role for incident updates.', 'FORBIDDEN');
    }

    if (!isValidIncidentTransition(current.status as IncidentStatus, body.status)) {
      throw new AppError(400, `Invalid status transition from "${current.status}" to "${body.status}".`, 'INVALID_TRANSITION');
    }

    const { data: updated, error } = await admin
      .from('incidents')
      .update({
        status: body.status,
        ...(body.priority && user.role === 'government_official' ? { priority: body.priority } : {}),
      })
      .eq('id', incidentId)
      .select('*')
      .single();

    if (error) throw new AppError(400, error.message, 'INCIDENT_UPDATE_FAILED');

    await admin.from('incident_status_history').insert({
      incident_id: incidentId,
      status: body.status,
      note: body.note ?? null,
      changed_by: user.id,
    });

    await createNotification({
      userId: String(current.citizen_id),
      eventType: 'sos_status_update',
      title: `SOS ${current.reference_code}: ${body.status}`,
      body: body.note || `Incident updated to ${body.status}.`,
      linkPath: '/app/sos',
      isDemo: false,
    });

    if (user.role === 'government_official') {
      const { data: activeAssign } = await admin
        .from('incident_assignments')
        .select('responder_id')
        .eq('incident_id', incidentId)
        .in('assignment_status', ['pending', 'accepted'])
        .maybeSingle();
      if (activeAssign?.responder_id) {
        await createNotification({
          userId: String(activeAssign.responder_id),
          eventType: 'sos_status_update',
          title: `Dispatch Update ${current.reference_code}: ${body.status}`,
          body: body.note || `Status updated by Government Official.`,
          linkPath: '/app/responder/incidents',
          isDemo: false,
        });
      }
    }

    await recordAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: 'UPDATE_INCIDENT_STATUS',
      resourceType: 'incident',
      resourceId: incidentId,
      details: { status: body.status },
      ipAddress: req.ip,
      isDemo: false,
    });

    res.json({ incident: updated });
  } catch (err) {
    next(err);
  }
});

// ---------------- SHELTERS & RELIEF RESOURCES ----------------

operationsRouter.get('/shelters', optionalAuth, async (req, res, next) => {
  try {
    const wantsDemo = req.user?.isDemo || req.query.demo === 'true';
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    if (wantsDemo) {
      const list = getDemoState()
        .shelters.filter((s) => (!category || category === 'all' ? true : s.category === category))
        .filter((s) =>
          !q ? true : s.name.toLowerCase().includes(q) || s.address.toLowerCase().includes(q),
        );
      res.json({ shelters: list, source: 'demo' });
      return;
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      res.json({ shelters: [], source: 'unconfigured' });
      return;
    }

    let query = admin.from('shelters').select('*').eq('is_demo', false).order('last_updated_at', { ascending: false });
    if (category && category !== 'all') query = query.eq('category', category);

    const { data, error } = await query;
    if (error) throw new AppError(500, error.message, 'SHELTERS_FETCH_FAILED');

    const list = (data || [])
      .map(mapShelterRow)
      .filter((s) =>
        !q ? true : s.name.toLowerCase().includes(q) || s.address.toLowerCase().includes(q),
      );
    res.json({ shelters: list, source: 'supabase' });
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/shelters',
  authenticateRequest,
  requireAction('verify_shelter'),
  async (req, res, next) => {
    try {
      const body = shelterSchema.parse(req.body);
      const user = req.user!;
      const nowIso = new Date().toISOString();

      if (user.isDemo) {
        const created: ShelterResource = {
          id: `demo-shelter-${crypto.randomUUID().slice(0, 8)}`,
          ...body,
          occupancy: body.occupancy ?? null,
          verificationStatus: 'simulated_demo',
          isDemo: true,
          lastUpdatedAt: nowIso,
        };
        getDemoState().shelters.unshift(created);
        res.status(201).json({ shelter: created });
        return;
      }

      const admin = getSupabaseAdmin()!;
      const { data, error } = await admin
        .from('shelters')
        .insert({
          name: body.name,
          category: body.category,
          address: body.address,
          latitude: body.latitude,
          longitude: body.longitude,
          contact_phone: body.contactPhone ?? null,
          capacity: body.capacity,
          occupancy: body.occupancy ?? null,
          availability_status: body.availabilityStatus,
          services: body.services,
          accessibility_features: body.accessibilityFeatures ?? null,
          operating_status: body.operatingStatus,
          verification_status: 'verified_official',
          source_name: body.sourceName,
          is_demo: false,
          updated_by: user.id,
        })
        .select('*')
        .single();

      if (error) throw new AppError(400, error.message, 'SHELTER_CREATE_FAILED');
      res.status(201).json({ shelter: mapShelterRow(data) });
    } catch (err) {
      next(err);
    }
  },
);

operationsRouter.patch(
  '/shelters/:id',
  authenticateRequest,
  requireRole('government_official', 'emergency_responder'),
  async (req, res, next) => {
    try {
      const body = updateShelterSchema.parse(req.body);
      const shelterId = req.params.id;
      const user = req.user!;
      const nowIso = new Date().toISOString();

      if (body.verificationStatus && user.role !== 'government_official') {
        throw new AppError(403, 'Only Government Officials can verify shelter records.', 'FORBIDDEN');
      }

      if (user.isDemo) {
        const target = getDemoState().shelters.find((s) => s.id === shelterId);
        if (!target) throw new AppError(404, 'Shelter not found.', 'NOT_FOUND');
        if (body.occupancy !== undefined) target.occupancy = body.occupancy;
        if (body.availabilityStatus) target.availabilityStatus = body.availabilityStatus;
        if (body.operatingStatus) target.operatingStatus = body.operatingStatus;
        if (body.verificationStatus && user.role === 'government_official') {
          target.verificationStatus = body.verificationStatus;
        }
        target.lastUpdatedAt = nowIso;
        res.json({ shelter: target });
        return;
      }

      const admin = getSupabaseAdmin()!;
      const { data, error } = await admin
        .from('shelters')
        .update({
          ...(body.occupancy !== undefined ? { occupancy: body.occupancy } : {}),
          ...(body.availabilityStatus ? { availability_status: body.availabilityStatus } : {}),
          ...(body.operatingStatus ? { operating_status: body.operatingStatus } : {}),
          ...(body.verificationStatus ? { verification_status: body.verificationStatus } : {}),
          last_updated_at: nowIso,
          updated_by: user.id,
        })
        .eq('id', shelterId)
        .select('*')
        .single();

      if (error) throw new AppError(400, error.message, 'SHELTER_UPDATE_FAILED');
      await admin.from('shelter_updates').insert({
        shelter_id: shelterId,
        updated_by: user.id,
        occupancy: body.occupancy ?? null,
        availability_status: data.availability_status,
        note: body.note ?? null,
      });

      res.json({ shelter: mapShelterRow(data) });
    } catch (err) {
      next(err);
    }
  },
);
