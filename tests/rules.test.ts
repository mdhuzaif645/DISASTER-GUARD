import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceSmsDeliveryStep,
  buildLocalizedSmsTemplates,
  calculateDistanceKm,
  canResponderAccessIncident,
  canRolePerformAction,
  canSelfRegisterRole,
  computeChecklistProgress,
  computeSmsCampaignStats,
  countSmsSegments,
  findNearbyShelters,
  generateIncidentReference,
  isDuplicateRecentSos,
  isValidIncidentTransition,
  isValidPhoneInput,
  maskPhoneNumber,
  offsetCoordinatesKm,
  validateLoginPortalMatch,
} from '../src/lib/rules';

test('only citizens are allowed to self-register publicly', () => {
  assert.equal(canSelfRegisterRole('citizen'), true);
  assert.equal(canSelfRegisterRole('emergency_responder'), false);
  assert.equal(canSelfRegisterRole('government_official'), false);
  assert.equal(canSelfRegisterRole('system_administrator'), false);
});

test('portal role selector never grants privileges when mismatched', () => {
  const mismatch = validateLoginPortalMatch('system_administrator', 'citizen');
  assert.equal(mismatch.allowed, false);
  assert.ok(mismatch.message?.includes('Access denied'));

  const valid = validateLoginPortalMatch('government_official', 'government_official');
  assert.equal(valid.allowed, true);
});

test('least-privilege RBAC prevents admin from publishing alerts and limits SMS simulator to officials', () => {
  assert.equal(canRolePerformAction('government_official', 'publish_official_alert'), true);
  assert.equal(canRolePerformAction('system_administrator', 'publish_official_alert'), false);

  assert.equal(canRolePerformAction('government_official', 'manage_sms_campaigns'), true);
  assert.equal(canRolePerformAction('citizen', 'manage_sms_campaigns'), false);
  assert.equal(canRolePerformAction('emergency_responder', 'manage_sms_campaigns'), false);
  assert.equal(canRolePerformAction('system_administrator', 'manage_sms_campaigns'), false);

  assert.equal(canRolePerformAction('system_administrator', 'manage_roles'), true);
  assert.equal(canRolePerformAction('government_official', 'manage_roles'), false);

  assert.equal(canRolePerformAction('citizen', 'submit_sos'), true);
  assert.equal(canRolePerformAction('citizen', 'assign_responder'), false);
});

test('incident status transitions enforce operational lifecycle', () => {
  assert.equal(isValidIncidentTransition('Submitted', 'Assigned'), true);
  assert.equal(isValidIncidentTransition('Assigned', 'Responder Accepted'), true);
  assert.equal(isValidIncidentTransition('Responder Accepted', 'Responding'), true);
  assert.equal(isValidIncidentTransition('Responding', 'Resolved'), true);
  assert.equal(isValidIncidentTransition('Resolved', 'Submitted'), false);
  assert.equal(isValidIncidentTransition('Cancelled', 'Assigned'), false);
});

test('responders can only access incidents explicitly assigned to them', () => {
  assert.equal(canResponderAccessIncident('resp-1', { assignedResponderId: 'resp-1' }), true);
  assert.equal(canResponderAccessIncident('resp-2', { assignedResponderId: 'resp-1' }), false);
  assert.equal(canResponderAccessIncident('resp-1', { assignedResponderId: null }), false);
});

test('duplicate SOS detection prevents accidental double submissions within 2 minutes', () => {
  const now = Date.UTC(2026, 11, 10, 10, 0, 0);
  const existing = [
    {
      citizenId: 'user-1',
      incidentType: 'Flood / Waterlogging Rescue',
      manualLocation: 'Raghuvanahalli Bus Stop',
      status: 'Submitted' as const,
      createdAt: new Date(now - 30_000).toISOString(),
    },
  ];

  assert.equal(
    isDuplicateRecentSos(
      existing,
      {
        citizenId: 'user-1',
        incidentType: 'flood / waterlogging rescue',
        manualLocation: 'raghuvanahalli bus stop',
      },
      now,
    ),
    true,
  );

  assert.equal(
    isDuplicateRecentSos(
      existing,
      {
        citizenId: 'user-2',
        incidentType: 'Flood / Waterlogging Rescue',
        manualLocation: 'Raghuvanahalli Bus Stop',
      },
      now,
    ),
    false,
  );
});

test('incident reference generator and checklist math work deterministically', () => {
  const ref = generateIncidentReference(new Date('2026-12-10T00:00:00Z'), 'A1B2');
  assert.equal(ref, 'DG-SOS-20261210-A1B2');

  const prog = computeChecklistProgress(['a', 'b', 'a'], 4);
  assert.deepEqual(prog, { completed: 2, total: 4, percent: 50 });
});

test('geospatial helpers calculate distance, offset coordinates, and rank nearby shelters', () => {
  const offset = offsetCoordinatesKm(12.8856, 77.5453, 1.0, 1.0);
  const dist = calculateDistanceKm(12.8856, 77.5453, offset.lat, offset.lng);
  assert.ok(dist > 1.2 && dist < 1.6, `Expected ~1.41 km, got ${dist}`);

  const shelters = [
    { id: 'far', latitude: 13.05, longitude: 77.65 },
    { id: 'near', latitude: offset.lat, longitude: offset.lng },
    { id: 'too-far', latitude: 15.0, longitude: 78.0 },
  ];
  const nearby = findNearbyShelters(shelters, 12.8856, 77.5453, 25);
  assert.deepEqual(
    nearby.map((n) => n.shelter.id),
    ['near', 'far'],
  );
  assert.ok(nearby[0].distanceKm < nearby[1].distanceKm);
});

test('phone validation, masking, and localized SMS campaign helpers work without real SMS providers', () => {
  assert.equal(isValidPhoneInput('+91 98450 11001'), true);
  assert.equal(isValidPhoneInput('123'), false);
  assert.equal(maskPhoneNumber('+91 98450 11001'), '+****1001');
  assert.equal(maskPhoneNumber(''), 'No mobile saved');

  const templates = buildLocalizedSmsTemplates({
    title: 'Flash Flood Advisory',
    category: 'Flood',
    severity: 'Warning',
    affectedArea: 'Kanakapura Road',
    safetyInstructions: 'Move to higher ground.',
  });
  assert.ok(templates.en.includes('[DEMO — NOT ACTUALLY SENT]'));
  assert.ok(templates.kn.includes('[DEMO — NOT ACTUALLY SENT]'));
  assert.ok(templates.hi.includes('[DEMO — NOT ACTUALLY SENT]'));

  const gsmSeg = countSmsSegments('Short alert', 'en');
  assert.equal(gsmSeg.encoding, 'GSM-7');
  assert.equal(gsmSeg.segments, 1);

  const ucsSeg = countSmsSegments(templates.kn, 'kn');
  assert.equal(ucsSeg.encoding, 'UCS-2');
  assert.ok(ucsSeg.segments >= 2);

  const initialDeliveries = [
    {
      id: 'd1',
      campaignId: 'c1',
      recipientName: 'User One',
      maskedPhone: '+****1001',
      phoneVerified: false as const,
      preferredLanguage: 'en' as const,
      localizedMessage: templates.en,
      status: 'queued' as const,
      updatedAt: '2026-12-10T00:00:00Z',
    },
    {
      id: 'd2',
      campaignId: 'c1',
      recipientName: 'No Phone User',
      maskedPhone: 'No mobile saved',
      phoneVerified: false as const,
      preferredLanguage: 'hi' as const,
      localizedMessage: templates.hi,
      status: 'sent' as const,
      updatedAt: '2026-12-10T00:00:00Z',
    },
  ];

  const stepped = advanceSmsDeliveryStep(initialDeliveries, 'step', '2026-12-10T00:05:00Z');
  assert.equal(stepped[0].status, 'sent');
  assert.equal(stepped[1].status, 'failed');

  const stats = computeSmsCampaignStats(stepped);
  assert.equal(stats.totalRecipients, 2);
  assert.equal(stats.sentCount, 1);
  assert.equal(stats.failedCount, 1);
  assert.equal(stats.deliveryRatePercent, 0);

  const completed = advanceSmsDeliveryStep(stepped, 'complete_all', '2026-12-10T00:06:00Z');
  assert.equal(completed[0].status, 'delivered');
  assert.equal(completed[1].status, 'failed');
  assert.equal(computeSmsCampaignStats(completed).deliveryRatePercent, 50);
});


