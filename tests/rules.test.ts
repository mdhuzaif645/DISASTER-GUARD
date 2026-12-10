import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canResponderAccessIncident,
  canRolePerformAction,
  canSelfRegisterRole,
  computeChecklistProgress,
  generateIncidentReference,
  isDuplicateRecentSos,
  isValidIncidentTransition,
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

test('least-privilege RBAC prevents admin from publishing alerts and official from managing roles', () => {
  assert.equal(canRolePerformAction('government_official', 'publish_official_alert'), true);
  assert.equal(canRolePerformAction('system_administrator', 'publish_official_alert'), false);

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
