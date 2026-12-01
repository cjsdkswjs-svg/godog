import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, normalSample, poissonSample } from './rng';
import { runSimulation, LIFESTYLE_LABELS, SCENARIO_LABELS } from './engine';
import { DEFAULT_CONFIG } from './types';

test('mulberry32 is strictly deterministic and stays in [0, 1)', () => {
  const r1 = mulberry32(2026);
  const r2 = mulberry32(2026);
  for (let i = 0; i < 1000; i++) {
    const a = r1();
    const b = r2();
    assert.equal(a, b);
    assert.ok(a >= 0 && a < 1);
  }
});

test('Box-Muller normalSample matches target mean and std', () => {
  const rng = mulberry32(12345);
  const n = 5000;
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const x = normalSample(rng, 10, 2);
    sum += x;
    sumSq += x * x;
  }
  const mean = sum / n;
  const variance = sumSq / n - mean * mean;
  assert.ok(Math.abs(mean - 10) < 0.1, `mean was ${mean}`);
  assert.ok(Math.abs(Math.sqrt(variance) - 2) < 0.1, `std was ${Math.sqrt(variance)}`);
});

test('Knuth poissonSample matches target lambda', () => {
  const rng = mulberry32(999);
  const n = 5000;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const k = poissonSample(rng, 2.4);
    assert.ok(Number.isInteger(k) && k >= 0);
    sum += k;
  }
  const mean = sum / n;
  assert.ok(Math.abs(mean - 2.4) < 0.1, `poisson mean was ${mean}`);
});

test('full simulation is deterministic for identical config', () => {
  const out1 = runSimulation({ ...DEFAULT_CONFIG, iterations: 20 });
  const out2 = runSimulation({ ...DEFAULT_CONFIG, iterations: 20 });
  assert.deepEqual(out1.scenarioSummaries, out2.scenarioSummaries);
  assert.deepEqual(out1.cells, out2.cells);
});

test('default simulation matches prompt validation benchmarks', () => {
  const out = runSimulation(DEFAULT_CONFIG);
  const byScenario = new Map(out.scenarioSummaries.map((s) => [s.scenario, s]));

  console.log('--- Scenario Summaries (Default Config: seed=2026, N=100) ---');
  for (const s of out.scenarioSummaries) {
    console.log(
      `${SCENARIO_LABELS[s.scenario]}: A[FA=${s.a.falseAlarmRate.toFixed(1)}%, Miss=${s.a.missRate?.toFixed(1) ?? '-'}%, Det=${s.a.meanDetectionTime?.toFixed(1) ?? '-'}h] | B[FA=${s.b.falseAlarmRate.toFixed(1)}%, Miss=${s.b.missRate?.toFixed(1) ?? '-'}%, Det=${s.b.meanDetectionTime?.toFixed(1) ?? '-'}h]`
    );
  }
  console.log('--- Per Lifestyle Details ---');
  for (const c of out.cells) {
    console.log(
      `  [${LIFESTYLE_LABELS[c.lifestyle]}] ${SCENARIO_LABELS[c.scenario]}: A[FA=${c.a.falseAlarmRate.toFixed(1)}%, Miss=${c.a.missRate?.toFixed(1) ?? '-'}, Det=${c.a.meanDetectionTime?.toFixed(1) ?? '-'}] | B[FA=${c.b.falseAlarmRate.toFixed(1)}%, Miss=${c.b.missRate?.toFixed(1) ?? '-'}, Det=${c.b.meanDetectionTime?.toFixed(1) ?? '-'}]`
    );
  }

  // 1. TV-on collapse: A miss = 100%, B miss = 0%
  const tvOn = byScenario.get('collapse_tv_on')!;
  assert.equal(tvOn.a.missRate, 100);
  assert.equal(tvOn.b.missRate, 0);

  // 2. TV-off collapse: A mean detection ~23h, B mean detection ~14h
  const tvOff = byScenario.get('collapse_tv_off')!;
  assert.ok(
    tvOff.a.meanDetectionTime !== null &&
      tvOff.a.meanDetectionTime >= 20 &&
      tvOff.a.meanDetectionTime <= 26,
    `Expected A TV-off detection ~23h, got ${tvOff.a.meanDetectionTime}`
  );
  assert.ok(
    tvOff.b.meanDetectionTime !== null &&
      tvOff.b.meanDetectionTime >= 11 &&
      tvOff.b.meanDetectionTime <= 17,
    `Expected B TV-off detection ~14h, got ${tvOff.b.meanDetectionTime}`
  );

  // 3. Normal absence: A false alarm = 100%, B false alarm = 40~50%
  const absence = byScenario.get('normal_absence')!;
  assert.equal(absence.a.falseAlarmRate, 100);
  assert.ok(
    absence.b.falseAlarmRate >= 35 && absence.b.falseAlarmRate <= 55,
    `Expected B normal absence FA 40~50%, got ${absence.b.falseAlarmRate}`
  );
});
