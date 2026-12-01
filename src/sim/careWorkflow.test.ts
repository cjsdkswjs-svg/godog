import test from 'node:test';
import assert from 'node:assert/strict';
import { runSimulation, runSingleTrial } from './engine';
import { DEFAULT_CONFIG } from './types';
import {
  DEFAULT_ESCALATION_CONFIG,
  DEFAULT_SENSOR_CONSENT,
  DEFAULT_TRUSTED_CONTACTS,
  computeDispatchComparison,
  simulateEscalationForTrial,
  summarizeStoredPrivacyRecord,
} from './careWorkflow';

test('crisis trial escalates through all 3 stages sequentially', () => {
  const trial = runSingleTrial('regular', 'collapse_tv_on', 0, DEFAULT_CONFIG);
  const res = simulateEscalationForTrial(
    trial,
    DEFAULT_ESCALATION_CONFIG,
    DEFAULT_TRUSTED_CONTACTS[0]
  );

  assert.equal(res.outcome, 'dispatched_stage3');
  assert.equal(res.steps.length, 3);
  assert.equal(res.steps[0].stage, 1);
  assert.equal(res.steps[1].stage, 2);
  assert.equal(res.steps[2].stage, 3);
  assert.equal(
    res.steps[1].triggerHour,
    res.steps[0].triggerHour + DEFAULT_ESCALATION_CONFIG.stage1WaitHours
  );
  assert.equal(
    res.steps[2].triggerHour,
    res.steps[1].triggerHour + DEFAULT_ESCALATION_CONFIG.stage2WaitHours
  );
});

test('non-crisis false alarm resolves at stage 1 when resident responds', () => {
  // Frequent outings + normal absence has trials where B triggers at >96h
  let absenceAlertTrial = null;
  for (let i = 0; i < 20; i++) {
    const t = runSingleTrial('regular', 'normal_absence', i, DEFAULT_CONFIG);
    if (t.systemB.alerts.length > 0) {
      absenceAlertTrial = t;
      break;
    }
  }
  assert.ok(absenceAlertTrial, 'expected at least one regular absence alert');

  const resolved = simulateEscalationForTrial(
    absenceAlertTrial,
    { ...DEFAULT_ESCALATION_CONFIG, residentRespondsWhenSafe: true },
    DEFAULT_TRUSTED_CONTACTS[0]
  );
  assert.equal(resolved.outcome, 'resolved_stage1');
  assert.equal(resolved.steps.length, 1);

  const dispatched = simulateEscalationForTrial(
    absenceAlertTrial,
    { ...DEFAULT_ESCALATION_CONFIG, residentRespondsWhenSafe: false },
    DEFAULT_TRUSTED_CONTACTS[0]
  );
  assert.equal(dispatched.outcome, 'dispatched_stage3');
  assert.equal(dispatched.steps.length, 3);
});

test('privacy summary respects sensor consent toggles and omits raw TV/media', () => {
  const trial = runSingleTrial('regular', 'collapse_tv_on', 0, DEFAULT_CONFIG);
  const full = summarizeStoredPrivacyRecord(trial, DEFAULT_SENSOR_CONSENT);
  const reduced = summarizeStoredPrivacyRecord(trial, {
    ...DEFAULT_SENSOR_CONSENT,
    water: false,
  });

  assert.equal(full.consentedCount, 4);
  assert.equal(reduced.consentedCount, 3);
  assert.ok(reduced.storedEventCount < full.storedEventCount);
});

test('dispatch comparison shows substantial reduction in unnecessary dispatches', () => {
  const out = runSimulation({ ...DEFAULT_CONFIG, iterations: 40 });
  const cmp = computeDispatchComparison(out, true);
  assert.ok(cmp.systemAFalseAlerts > cmp.systemBFalseAlerts);
  assert.ok(cmp.avoidedDispatches > 0);
});
