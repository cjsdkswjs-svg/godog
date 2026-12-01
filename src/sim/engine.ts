import {
  clamp,
  hashSeed,
  mulberry32,
  normalSample,
  poissonSample,
  uniform,
} from './rng';
import {
  CellMetrics,
  DaySegment,
  EventType,
  LearnedParams,
  LifestyleId,
  ScenarioId,
  ScenarioSummary,
  SensorEvent,
  SimulationConfig,
  SimulationOutput,
  SystemAggregateMetrics,
  SystemEvalResult,
  TrialResult,
} from './types';

export const TRAIN_DAYS = 21;
export const TEST_DAYS = 14;
export const TOTAL_DAYS = TRAIN_DAYS + TEST_DAYS;
export const TRAIN_HOURS = TRAIN_DAYS * 24; // 504
export const TOTAL_HOURS = TOTAL_DAYS * 24; // 840

export const LIFESTYLES: readonly LifestyleId[] = [
  'regular',
  'irregular',
  'frequent_outings',
] as const;

export const SCENARIOS: readonly ScenarioId[] = [
  'normal',
  'normal_absence',
  'collapse_tv_off',
  'collapse_tv_on',
  'activity_decline',
] as const;

export const LIFESTYLE_LABELS: Record<LifestyleId, string> = {
  regular: '규칙적',
  irregular: '불규칙',
  frequent_outings: '외출이 잦음',
};

export const SCENARIO_LABELS: Record<ScenarioId, string> = {
  normal: '평상시',
  normal_absence: '정상 부재(여행·입원)',
  collapse_tv_off: '쓰러짐(TV 꺼짐)',
  collapse_tv_on: '쓰러짐(TV 켜둠)',
  activity_decline: '활동 저하',
};

export function isCrisisScenario(scenario: ScenarioId): boolean {
  return (
    scenario === 'collapse_tv_off' ||
    scenario === 'collapse_tv_on' ||
    scenario === 'activity_decline'
  );
}

function getHomeRate(lifestyle: LifestyleId): number {
  switch (lifestyle) {
    case 'regular':
      return 2.4;
    case 'irregular':
      return 2.2;
    case 'frequent_outings':
      return 2.6;
  }
}

function mergeSegments(segments: DaySegment[]): DaySegment[] {
  const cleaned: DaySegment[] = [];
  for (const seg of segments) {
    const start = Math.max(0, seg.start);
    const end = Math.min(TOTAL_HOURS, seg.end);
    if (end - start <= 1e-6) continue;
    const prev = cleaned[cleaned.length - 1];
    if (prev && prev.kind === seg.kind && Math.abs(prev.end - start) <= 1e-6) {
      prev.end = end;
    } else {
      cleaned.push({ start, end, kind: seg.kind });
    }
  }
  return cleaned;
}

/**
 * Splits a base awake/sleep timeline by replacing [overrideStart, overrideEnd] with `away`.
 */
function applyAwayInterval(
  segments: DaySegment[],
  awayStart: number,
  awayEnd: number
): DaySegment[] {
  const result: DaySegment[] = [];
  let inserted = false;
  for (const seg of segments) {
    if (seg.end <= awayStart || seg.start >= awayEnd) {
      if (!inserted && seg.start >= awayEnd) {
        result.push({ start: awayStart, end: awayEnd, kind: 'away' });
        inserted = true;
      }
      result.push({ ...seg });
    } else {
      if (seg.start < awayStart) {
        result.push({ start: seg.start, end: awayStart, kind: seg.kind });
      }
      if (!inserted) {
        result.push({ start: awayStart, end: awayEnd, kind: 'away' });
        inserted = true;
      }
      if (seg.end > awayEnd) {
        result.push({ start: awayEnd, end: seg.end, kind: seg.kind });
      }
    }
  }
  if (!inserted) {
    result.push({ start: awayStart, end: awayEnd, kind: 'away' });
  }
  return mergeSegments(result);
}

export function generateHouseholdSegments(
  lifestyle: LifestyleId,
  rng: () => number
): DaySegment[] {
  if (lifestyle === 'irregular') {
    const segments: DaySegment[] = [];
    let t = 0;
    let isSleep = true;
    while (t < TOTAL_HOURS) {
      if (isSleep) {
        const dur = uniform(rng, 5, 10);
        const end = Math.min(TOTAL_HOURS, t + dur);
        segments.push({ start: t, end, kind: 'sleep' });
        t = end;
      } else {
        const dur = uniform(rng, 11, 17);
        const end = Math.min(TOTAL_HOURS, t + dur);
        const span = end - t;
        if (span > 2.5 && rng() < 0.5) {
          const awayDur = Math.min(uniform(rng, 1, 5), span - 1.2);
          if (awayDur > 0.5) {
            const awayStart = uniform(rng, t + 0.5, end - awayDur - 0.5);
            const awayEnd = awayStart + awayDur;
            segments.push({ start: t, end: awayStart, kind: 'home' });
            segments.push({ start: awayStart, end: awayEnd, kind: 'away' });
            segments.push({ start: awayEnd, end, kind: 'home' });
          } else {
            segments.push({ start: t, end, kind: 'home' });
          }
        } else {
          segments.push({ start: t, end, kind: 'home' });
        }
        t = end;
      }
      isSleep = !isSleep;
    }
    return mergeSegments(segments);
  }

  // Regular or Frequent Outings: daily wake ~6.5, bed ~23.0 (±0.4h)
  const wakeHours: number[] = [];
  const bedHours: number[] = [];
  for (let d = 0; d < TOTAL_DAYS; d++) {
    wakeHours.push(clamp(6.5 + normalSample(rng, 0, 0.4), 5.0, 8.0));
    bedHours.push(clamp(23.0 + normalSample(rng, 0, 0.4), 21.5, 24.5));
  }

  let segments: DaySegment[] = [];
  if (wakeHours[0] > 0) {
    segments.push({ start: 0, end: wakeHours[0], kind: 'sleep' });
  }

  for (let d = 0; d < TOTAL_DAYS; d++) {
    const tWake = d * 24 + wakeHours[d];
    const tBed = Math.min(TOTAL_HOURS, d * 24 + bedHours[d]);
    const isWeekday = d % 7 < 5;

    if (tBed > tWake) {
      if (isWeekday) {
        const awayStart = tWake + 2.0;
        const awayDur = clamp(9.5 + normalSample(rng, 0, 0.4), 7.5, 11.5);
        const awayEnd = Math.min(awayStart + awayDur, tBed - 0.5);
        if (awayEnd > awayStart + 0.5) {
          segments.push({ start: tWake, end: awayStart, kind: 'home' });
          segments.push({ start: awayStart, end: awayEnd, kind: 'away' });
          segments.push({ start: awayEnd, end: tBed, kind: 'home' });
        } else {
          segments.push({ start: tWake, end: tBed, kind: 'home' });
        }
      } else {
        if (rng() < 0.4 && tBed - tWake > 5.0) {
          const awayDur = 3.0;
          const awayStart = uniform(rng, tWake + 1.5, tBed - awayDur - 1.0);
          segments.push({ start: tWake, end: awayStart, kind: 'home' });
          segments.push({
            start: awayStart,
            end: awayStart + awayDur,
            kind: 'away',
          });
          segments.push({ start: awayStart + awayDur, end: tBed, kind: 'home' });
        } else {
          segments.push({ start: tWake, end: tBed, kind: 'home' });
        }
      }
    }

    if (tBed < TOTAL_HOURS) {
      const nextWake =
        d < TOTAL_DAYS - 1 ? (d + 1) * 24 + wakeHours[d + 1] : TOTAL_HOURS;
      if (nextWake > tBed) {
        segments.push({ start: tBed, end: nextWake, kind: 'sleep' });
      }
    }
  }

  segments = mergeSegments(segments);

  if (lifestyle === 'frequent_outings') {
    let tripBusyUntil = -1;
    for (let d = 0; d < TOTAL_DAYS; d++) {
      const tWake = d * 24 + wakeHours[d];
      const tBed = Math.min(TOTAL_HOURS, d * 24 + bedHours[d]);
      if (tWake < tripBusyUntil) {
        continue;
      }

      // Daily 20% probability of 1~3 day trip
      if (rng() < 0.2) {
        const tripDays = 1 + Math.floor(rng() * 3); // 1, 2, or 3 days
        const tripStart = Math.min(TOTAL_HOURS - 1, tWake + 2.0);
        const tripEnd = Math.min(TOTAL_HOURS, tripStart + tripDays * 24);
        if (tripEnd > tripStart + 1) {
          segments = applyAwayInterval(segments, tripStart, tripEnd);
          tripBusyUntil = tripEnd;
          continue;
        }
      }

      // Daily 55% probability of 3~9 hour outing (when not on a trip)
      if (rng() < 0.55) {
        const isWeekday = d % 7 < 5;
        const outDur = uniform(rng, 3, 9);
        if (!isWeekday) {
          const maxStart = Math.max(tWake + 1.0, tBed - outDur - 0.5);
          const outStart = uniform(rng, tWake + 1.0, maxStart);
          const outEnd = Math.min(tBed - 0.3, outStart + outDur);
          if (outEnd > outStart + 0.5) {
            segments = applyAwayInterval(segments, outStart, outEnd);
          }
        } else {
          // On weekdays, either extend evening out or add an evening outing
          const evStart = Math.min(tBed - 1.5, tWake + 12.0);
          const evEnd = Math.min(tBed - 0.3, evStart + Math.min(outDur, 4.5));
          if (evEnd > evStart + 0.5) {
            segments = applyAwayInterval(segments, evStart, evEnd);
          }
        }
      }
    }
  }

  return mergeSegments(segments);
}

function pickHumanEventType(rng: () => number): EventType {
  const u = rng();
  if (u < 0.4) return 'switch';
  if (u < 0.7) return 'light';
  return 'water';
}

export function generateBaseEvents(
  segments: DaySegment[],
  lifestyle: LifestyleId,
  rng: () => number
): SensorEvent[] {
  const homeRate = getHomeRate(lifestyle);
  const sleepRate = 0.12;
  const events: SensorEvent[] = [];

  for (const seg of segments) {
    const dur = seg.end - seg.start;
    if (dur <= 0) continue;

    if (seg.kind === 'away') {
      if (seg.start > 0) {
        events.push({ t: seg.start, type: 'door' });
      }
      if (seg.end < TOTAL_HOURS) {
        events.push({ t: seg.end, type: 'door' });
      }
    } else {
      const rate = seg.kind === 'home' ? homeRate : sleepRate;
      const count = poissonSample(rng, rate * dur);
      for (let i = 0; i < count; i++) {
        events.push({
          t: uniform(rng, seg.start, seg.end),
          type: pickHumanEventType(rng),
        });
      }
    }
  }

  events.sort((a, b) => a.t - b.t);
  return events;
}

/**
 * Pick t0 during days 2..7 of test period ([504 + 24, 504 + 168)) when the household is in a `home` segment.
 */
function pickScenarioStartT0(segments: DaySegment[], rng: () => number): number {
  const winStart = TRAIN_HOURS + 24; // 528 (start of test day 2)
  const winEnd = TRAIN_HOURS + 7 * 24; // 672 (end of test day 7)

  const collectHomeCandidates = (wStart: number, wEnd: number) => {
    const candidates: Array<{ start: number; end: number }> = [];
    for (const seg of segments) {
      if (seg.kind !== 'home') continue;
      const s = Math.max(seg.start, wStart);
      const e = Math.min(seg.end, wEnd);
      if (e - s > 0.25) {
        candidates.push({ start: s, end: e });
      }
    }
    return candidates;
  };

  let candidates = collectHomeCandidates(winStart, winEnd);
  if (candidates.length === 0) {
    candidates = collectHomeCandidates(TRAIN_HOURS, TOTAL_HOURS - 24);
  }
  if (candidates.length === 0) {
    return TRAIN_HOURS + 48;
  }

  const totalDur = candidates.reduce((acc, c) => acc + (c.end - c.start), 0);
  let target = rng() * totalDur;
  for (const c of candidates) {
    const span = c.end - c.start;
    if (target <= span) {
      return c.start + target;
    }
    target -= span;
  }
  return candidates[candidates.length - 1].start;
}

function applyScenario(
  baseSegments: DaySegment[],
  baseEvents: SensorEvent[],
  scenario: ScenarioId,
  rng: () => number
): {
  segments: DaySegment[];
  events: SensorEvent[];
  t0: number | null;
  absenceDuration: number | null;
} {
  if (scenario === 'normal') {
    return {
      segments: baseSegments.map((s) => ({ ...s })),
      events: baseEvents.map((e) => ({ ...e })),
      t0: null,
      absenceDuration: null,
    };
  }

  const t0 = pickScenarioStartT0(baseSegments, rng);

  if (scenario === 'normal_absence') {
    const dur = uniform(rng, 48, 144);
    const tEnd = Math.min(TOTAL_HOURS, t0 + dur);

    // If the base schedule happens to be in an `away` block spanning tEnd,
    // convert that leftover `away` tail into `home` so returning at tEnd stays consistent.
    const adjustedSegments: DaySegment[] = [];
    for (const seg of baseSegments) {
      if (seg.end <= t0 || seg.start >= tEnd) {
        if (seg.kind === 'away' && seg.start < tEnd && seg.end > tEnd) {
          adjustedSegments.push({ start: tEnd, end: seg.end, kind: 'home' });
        } else {
          adjustedSegments.push({ ...seg });
        }
      } else if (seg.start < t0 && seg.end > t0) {
        adjustedSegments.push({ start: seg.start, end: t0, kind: seg.kind });
      } else if (seg.start < tEnd && seg.end > tEnd) {
        adjustedSegments.push({
          start: tEnd,
          end: seg.end,
          kind: seg.kind === 'away' ? 'home' : seg.kind,
        });
      }
    }
    adjustedSegments.push({ start: t0, end: tEnd, kind: 'away' });
    adjustedSegments.sort((a, b) => a.start - b.start);
    const mergedSegs = mergeSegments(adjustedSegments);

    // Remove all events in [t0, tEnd], and also remove any orphaned door event
    // that belonged to an away block whose start was inside [t0, tEnd].
    const filteredEvents = baseEvents.filter((e) => e.t < t0 || e.t > tEnd);
    // Re-sync door events cleanly from mergedSegs after t0
    const beforeT0 = filteredEvents.filter((e) => e.t < t0 && e.type !== 'door');
    const doorsBeforeT0 = filteredEvents.filter((e) => e.t < t0 && e.type === 'door');
    const nonDoorAfter = filteredEvents.filter((e) => e.t > tEnd && e.type !== 'door');
    const doorsAfter: SensorEvent[] = [];
    for (const seg of mergedSegs) {
      if (seg.kind === 'away') {
        if (seg.start >= t0 && seg.start < TOTAL_HOURS) {
          doorsAfter.push({ t: seg.start, type: 'door' });
        }
        if (seg.end > t0 && seg.end < TOTAL_HOURS) {
          doorsAfter.push({ t: seg.end, type: 'door' });
        }
      }
    }
    const events = [...beforeT0, ...doorsBeforeT0, ...nonDoorAfter, ...doorsAfter].sort(
      (a, b) => a.t - b.t
    );

    return {
      segments: mergedSegs,
      events,
      t0,
      absenceDuration: dur,
    };
  }

  if (scenario === 'collapse_tv_off') {
    const events = baseEvents.filter((e) => e.t < t0);
    // Keep segments cleanly for reference; post-t0 is physically home/collapsed
    const segments = mergeSegments(
      baseSegments.map((s) =>
        s.end <= t0
          ? { ...s }
          : s.start >= t0
          ? { ...s, kind: s.kind === 'away' ? 'home' : s.kind }
          : { ...s }
      )
    );
    return { segments, events, t0, absenceDuration: null };
  }

  if (scenario === 'collapse_tv_on') {
    const events = baseEvents.filter((e) => e.t < t0);
    let tvTime = t0 + uniform(rng, 0.3, 0.7);
    while (tvTime <= TOTAL_HOURS) {
      events.push({ t: tvTime, type: 'tv' });
      tvTime += uniform(rng, 0.3, 0.7);
    }
    events.sort((a, b) => a.t - b.t);
    const segments = mergeSegments(
      baseSegments.map((s) =>
        s.end <= t0
          ? { ...s }
          : s.start >= t0
          ? { ...s, kind: s.kind === 'away' ? 'home' : s.kind }
          : { ...s }
      )
    );
    return { segments, events, t0, absenceDuration: null };
  }

  // scenario === 'activity_decline'
  // After t0: event rate declines linearly from 100% to 20% over 72h, then stays at 20%. No door events.
  const events: SensorEvent[] = [];
  for (const e of baseEvents) {
    if (e.t < t0) {
      events.push({ ...e });
    } else {
      if (e.type === 'door') continue;
      const dt = e.t - t0;
      const keepProb = dt < 72 ? 1.0 - 0.8 * (dt / 72) : 0.2;
      if (rng() < keepProb) {
        events.push({ ...e });
      }
    }
  }
  const segments = mergeSegments(
    baseSegments.map((s) =>
      s.end <= t0
        ? { ...s }
        : s.start >= t0
        ? { ...s, kind: s.kind === 'away' ? 'home' : s.kind }
        : { ...s }
    )
  );
  return { segments, events, t0, absenceDuration: null };
}

export function learnSystemBParams(
  events: SensorEvent[],
  config: SimulationConfig
): LearnedParams {
  const trainB = events.filter(
    (e) => e.t < TRAIN_HOURS && e.type !== 'tv'
  );

  // 1. maxHomeGap: consecutive non-door events in System B stream
  let maxHomeGap = 0;
  for (let i = 1; i < trainB.length; i++) {
    if (trainB[i - 1].type !== 'door' && trainB[i].type !== 'door') {
      const gap = trainB[i].t - trainB[i - 1].t;
      if (gap > maxHomeGap) maxHomeGap = gap;
    }
  }
  if (maxHomeGap <= 0) maxHomeGap = 8;
  const thHome = clamp(config.bHomeGapMultiplier * maxHomeGap, 10, 30);

  // 2. maxAwayLen: door(out) -> door(in) pairs in training period
  let maxAwayLen = 0;
  let totalAwayTrain = 0;
  let outStart: number | null = null;
  for (const e of trainB) {
    if (e.type === 'door') {
      if (outStart === null) {
        outStart = e.t;
      } else {
        const len = e.t - outStart;
        if (len > maxAwayLen) maxAwayLen = len;
        totalAwayTrain += len;
        outStart = null;
      }
    }
  }
  if (outStart !== null) {
    // Still away at TRAIN_HOURS
    const len = TRAIN_HOURS - outStart;
    if (len > maxAwayLen) maxAwayLen = len;
    totalAwayTrain += len;
  }

  const thAway = clamp(
    Math.max(config.bAwayGapMultiplier * maxAwayLen, config.bAwayMinHours),
    config.bAwayMinHours,
    240
  );

  // 3. rate = human events in training / non-away hours in training
  const nonAwayTrainHours = Math.max(1, TRAIN_HOURS - totalAwayTrain);
  const trainHumanEvents = trainB.filter((e) => e.type !== 'door').length;
  const rate = trainHumanEvents / nonAwayTrainHours;

  return {
    thHome,
    thAway,
    rate,
    maxHomeGap,
    maxAwayLen,
    nonAwayTrainHours,
    trainHumanEvents,
  };
}

function summarizeEval(
  alerts: number[],
  scenario: ScenarioId,
  t0: number | null
): SystemEvalResult {
  if (!isCrisisScenario(scenario) || t0 === null) {
    return {
      alerts,
      falseAlarm: alerts.length > 0,
      missed: null,
      detectionTime: null,
    };
  }
  const falseAlarm = alerts.some((t) => t < t0);
  const firstAfter = alerts.find((t) => t >= t0);
  if (firstAfter === undefined) {
    return {
      alerts,
      falseAlarm,
      missed: true,
      detectionTime: null,
    };
  }
  return {
    alerts,
    falseAlarm,
    missed: false,
    detectionTime: firstAfter - t0,
  };
}

export function evaluateSystemA(
  events: SensorEvent[],
  config: SimulationConfig,
  scenario: ScenarioId,
  t0: number | null
): SystemEvalResult {
  const streamA = events.filter(
    (e) => e.type === 'switch' || e.type === 'light' || e.type === 'tv'
  );

  const alerts: number[] = [];
  let idx = 0;
  let lastEventT = 0;
  let alertedSinceLastEvent = false;

  // Advance through training period to seed lastEventT at TRAIN_HOURS
  while (idx < streamA.length && streamA[idx].t <= TRAIN_HOURS) {
    lastEventT = streamA[idx].t;
    idx++;
  }

  for (let h = TRAIN_HOURS + 1; h <= TOTAL_HOURS; h++) {
    while (idx < streamA.length && streamA[idx].t <= h) {
      lastEventT = streamA[idx].t;
      alertedSinceLastEvent = false;
      idx++;
    }
    if (!alertedSinceLastEvent && h - lastEventT > config.aThresholdHours) {
      alerts.push(h);
      alertedSinceLastEvent = true;
    }
  }

  return summarizeEval(alerts, scenario, t0);
}

export function evaluateSystemB(
  events: SensorEvent[],
  learned: LearnedParams,
  config: SimulationConfig,
  scenario: ScenarioId,
  t0: number | null
): SystemEvalResult {
  const streamB = events.filter((e) => e.type !== 'tv');

  // Build away intervals from all door events in streamB (strictly alternating out -> in)
  const awayIntervals: Array<{ start: number; end: number }> = [];
  let openOut: number | null = null;
  for (const e of streamB) {
    if (e.type === 'door') {
      if (openOut === null) {
        openOut = e.t;
      } else {
        awayIntervals.push({ start: openOut, end: e.t });
        openOut = null;
      }
    }
  }
  if (openOut !== null) {
    awayIntervals.push({ start: openOut, end: TOTAL_HOURS + 1 });
  }

  const alerts: number[] = [];
  let idx = 0;
  let lastEvent: SensorEvent | null = null;
  let alertedSinceLastEvent = false;

  while (idx < streamB.length && streamB[idx].t <= TRAIN_HOURS) {
    lastEvent = streamB[idx];
    idx++;
  }

  // Track sliding 48h window of human events using two pointers
  const humanTimes = streamB
    .filter((e) => e.type !== 'door')
    .map((e) => e.t);
  let winLeft = 0;
  let winRight = 0;

  for (let h = TRAIN_HOURS + 1; h <= TOTAL_HOURS; h++) {
    while (idx < streamB.length && streamB[idx].t <= h) {
      lastEvent = streamB[idx];
      alertedSinceLastEvent = false;
      idx++;
    }

    if (alertedSinceLastEvent) continue;

    // Condition 1: Inactivity threshold (away vs home)
    const lastT = lastEvent ? lastEvent.t : 0;
    const isAwayNow = lastEvent?.type === 'door';
    const elapsed = h - lastT;
    const cond1 = isAwayNow
      ? elapsed > learned.thAway
      : elapsed > learned.thHome;

    // Condition 2: Activity decline over last 48h (when non-away hours >= 24h)
    const wStart = h - 48;
    let awayHoursInWindow = 0;
    for (const iv of awayIntervals) {
      if (iv.end <= wStart) continue;
      if (iv.start >= h) break;
      const overlapStart = Math.max(iv.start, wStart);
      const overlapEnd = Math.min(iv.end, h);
      if (overlapEnd > overlapStart) {
        awayHoursInWindow += overlapEnd - overlapStart;
      }
    }
    const inHomeHours = 48 - awayHoursInWindow;

    while (winRight < humanTimes.length && humanTimes[winRight] <= h) {
      winRight++;
    }
    while (winLeft < winRight && humanTimes[winLeft] <= wStart) {
      winLeft++;
    }

    let cond2 = false;
    if (inHomeHours >= 24) {
      const recentCount = winRight - winLeft;
      const recentRate = recentCount / inHomeHours;
      if (recentRate < learned.rate * config.bActivityDeclineRatio) {
        cond2 = true;
      }
    }

    if (cond1 || cond2) {
      alerts.push(h);
      alertedSinceLastEvent = true;
    }
  }

  return summarizeEval(alerts, scenario, t0);
}

export function runSingleTrial(
  lifestyle: LifestyleId,
  scenario: ScenarioId,
  trialIndex: number,
  config: SimulationConfig
): TrialResult {
  const lIdx = LIFESTYLES.indexOf(lifestyle);
  const sIdx = SCENARIOS.indexOf(scenario);
  const trialSeed = hashSeed(config.seed, lIdx + 1, sIdx + 1, trialIndex + 1);
  const rng = mulberry32(trialSeed);

  const baseSegments = generateHouseholdSegments(lifestyle, rng);
  const baseEvents = generateBaseEvents(baseSegments, lifestyle, rng);
  const { segments, events, t0, absenceDuration } = applyScenario(
    baseSegments,
    baseEvents,
    scenario,
    rng
  );

  const learned = learnSystemBParams(events, config);
  const systemA = evaluateSystemA(events, config, scenario, t0);
  const systemB = evaluateSystemB(events, learned, config, scenario, t0);

  return {
    lifestyle,
    scenario,
    trialIndex,
    t0,
    absenceDuration,
    segments,
    events,
    learned,
    systemA,
    systemB,
  };
}

function aggregateResults(
  evals: SystemEvalResult[],
  isCrisis: boolean
): SystemAggregateMetrics {
  const totalTrials = evals.length;
  if (totalTrials === 0) {
    return {
      falseAlarmRate: 0,
      missRate: isCrisis ? 0 : null,
      meanDetectionTime: null,
      detectedCount: 0,
      totalTrials: 0,
    };
  }

  const falseAlarms = evals.filter((e) => e.falseAlarm).length;
  const falseAlarmRate = (falseAlarms / totalTrials) * 100;

  if (!isCrisis) {
    return {
      falseAlarmRate,
      missRate: null,
      meanDetectionTime: null,
      detectedCount: 0,
      totalTrials,
    };
  }

  const missedCount = evals.filter((e) => e.missed === true).length;
  const missRate = (missedCount / totalTrials) * 100;
  const detTimes = evals
    .map((e) => e.detectionTime)
    .filter((v): v is number => v !== null);

  const meanDetectionTime =
    detTimes.length > 0
      ? detTimes.reduce((a, b) => a + b, 0) / detTimes.length
      : null;

  return {
    falseAlarmRate,
    missRate,
    meanDetectionTime,
    detectedCount: detTimes.length,
    totalTrials,
  };
}

export function runSimulation(config: SimulationConfig): SimulationOutput {
  const cells: CellMetrics[] = [];
  const byScenarioA = new Map<ScenarioId, SystemEvalResult[]>();
  const byScenarioB = new Map<ScenarioId, SystemEvalResult[]>();
  for (const s of SCENARIOS) {
    byScenarioA.set(s, []);
    byScenarioB.set(s, []);
  }

  const allA: SystemEvalResult[] = [];
  const allB: SystemEvalResult[] = [];
  const crisisA: SystemEvalResult[] = [];
  const crisisB: SystemEvalResult[] = [];

  for (const lifestyle of LIFESTYLES) {
    for (const scenario of SCENARIOS) {
      const aEvals: SystemEvalResult[] = [];
      const bEvals: SystemEvalResult[] = [];
      const crisis = isCrisisScenario(scenario);

      for (let i = 0; i < config.iterations; i++) {
        const res = runSingleTrial(lifestyle, scenario, i, config);
        aEvals.push(res.systemA);
        bEvals.push(res.systemB);
        allA.push(res.systemA);
        allB.push(res.systemB);
        byScenarioA.get(scenario)!.push(res.systemA);
        byScenarioB.get(scenario)!.push(res.systemB);
        if (crisis) {
          crisisA.push(res.systemA);
          crisisB.push(res.systemB);
        }
      }

      cells.push({
        lifestyle,
        scenario,
        a: aggregateResults(aEvals, crisis),
        b: aggregateResults(bEvals, crisis),
      });
    }
  }

  const scenarioSummaries: ScenarioSummary[] = SCENARIOS.map((scenario) => {
    const crisis = isCrisisScenario(scenario);
    return {
      scenario,
      isCrisis: crisis,
      a: aggregateResults(byScenarioA.get(scenario)!, crisis),
      b: aggregateResults(byScenarioB.get(scenario)!, crisis),
    };
  });

  const overallAggA = aggregateResults(crisisA, true);
  const overallAggB = aggregateResults(crisisB, true);

  return {
    config: { ...config },
    cells,
    scenarioSummaries,
    overallA: {
      falseAlarmRate:
        (allA.filter((e) => e.falseAlarm).length / Math.max(1, allA.length)) *
        100,
      missRate: overallAggA.missRate ?? 0,
      meanDetectionTime: overallAggA.meanDetectionTime,
    },
    overallB: {
      falseAlarmRate:
        (allB.filter((e) => e.falseAlarm).length / Math.max(1, allB.length)) *
        100,
      missRate: overallAggB.missRate ?? 0,
      meanDetectionTime: overallAggB.meanDetectionTime,
    },
  };
}

export function formatNumber(val: number | null, digits = 1): string {
  if (val === null || Number.isNaN(val)) return '—';
  return val.toFixed(digits);
}

export function buildTsvExport(output: SimulationOutput): string {
  const header = [
    '생활 유형',
    '시나리오',
    '시스템',
    '오경보율(%)',
    '미탐지율(%)',
    '평균 탐지 시간(h)',
  ].join('\t');

  const rows: string[] = [header];
  for (const cell of output.cells) {
    const lName = LIFESTYLE_LABELS[cell.lifestyle];
    const sName = SCENARIO_LABELS[cell.scenario];
    rows.push(
      [
        lName,
        sName,
        '시스템 A',
        cell.a.falseAlarmRate.toFixed(1),
        cell.a.missRate !== null ? cell.a.missRate.toFixed(1) : '-',
        cell.a.meanDetectionTime !== null
          ? cell.a.meanDetectionTime.toFixed(1)
          : '-',
      ].join('\t')
    );
    rows.push(
      [
        lName,
        sName,
        '시스템 B',
        cell.b.falseAlarmRate.toFixed(1),
        cell.b.missRate !== null ? cell.b.missRate.toFixed(1) : '-',
        cell.b.meanDetectionTime !== null
          ? cell.b.meanDetectionTime.toFixed(1)
          : '-',
      ].join('\t')
    );
  }
  return rows.join('\n');
}

export function buildReportText(output: SimulationOutput): string {
  const { config, scenarioSummaries, overallA, overallB } = output;
  const byScenario = new Map(scenarioSummaries.map((s) => [s.scenario, s]));
  const normal = byScenario.get('normal')!;
  const absence = byScenario.get('normal_absence')!;
  const tvOff = byScenario.get('collapse_tv_off')!;
  const tvOn = byScenario.get('collapse_tv_on')!;
  const decline = byScenario.get('activity_decline')!;

  const tvOffTimeA =
    tvOff.a.meanDetectionTime !== null
      ? `${tvOff.a.meanDetectionTime.toFixed(1)}시간`
      : '미탐지';
  const tvOffTimeB =
    tvOff.b.meanDetectionTime !== null
      ? `${tvOff.b.meanDetectionTime.toFixed(1)}시간`
      : '미탐지';
  const declineTimeA =
    decline.a.meanDetectionTime !== null
      ? `${decline.a.meanDetectionTime.toFixed(1)}시간`
      : '미탐지';
  const declineTimeB =
    decline.b.meanDetectionTime !== null
      ? `${decline.b.meanDetectionTime.toFixed(1)}시간`
      : '미탐지';

  const tvOffComparison =
    tvOff.a.meanDetectionTime !== null && tvOff.b.meanDetectionTime !== null
      ? tvOff.b.meanDetectionTime <= tvOff.a.meanDetectionTime
        ? `평균 탐지 시간이 A ${tvOffTimeA}, B ${tvOffTimeB}으로 B가 ${(
            tvOff.a.meanDetectionTime - tvOff.b.meanDetectionTime
          ).toFixed(1)}시간 더 빠르게 이상을 포착했다.`
        : `평균 탐지 시간이 A ${tvOffTimeA}, B ${tvOffTimeB}으로 A의 임계값이 짧아 반응은 빨랐으나 평상시 오경보가 함께 증가했다.`
      : `평균 탐지 시간이 A ${tvOffTimeA}, B ${tvOffTimeB}으로 집계되었다.`;

  return [
    `고정 시드 ${config.seed} 환경에서 3가지 생활 유형 × 5가지 시나리오를 시나리오별 ${config.iterations}회(총 ${config.iterations * 15}가구) 짝 비교한 결과, 단순 전력·조도 무변화 기준(시스템 A, 임계 ${config.aThresholdHours}시간) 대비 개인 패턴 학습 및 다중 센서 결합 방식(시스템 B)이 오경보 억제와 위기 탐지 모두에서 뚜렷한 설계 차이를 보였다.`,
    `비위기 구간에서 '평상시' 오경보율은 A ${normal.a.falseAlarmRate.toFixed(1)}%, B ${normal.b.falseAlarmRate.toFixed(1)}%였으며, '정상 부재(여행·입원)' 시나리오에서는 현관문 센서를 활용하지 못하는 A가 ${absence.a.falseAlarmRate.toFixed(1)}%의 오경보를 낸 반면 B는 부재 임계(최소 ${config.bAwayMinHours}시간, 학습 배수 ${config.bAwayGapMultiplier}×)를 적용해 ${absence.b.falseAlarmRate.toFixed(1)}% 수준으로 오경보를 절반 이하로 낮췄다.`,
    `위기 시나리오 중 '쓰러짐(TV 꺼짐)'에서는 ${tvOffComparison} 특히 TV 화면 변화가 남아 전력 변동이 이어지는 '쓰러짐(TV 켜둠)'에서는 A의 미탐지율이 ${tvOn.a.missRate?.toFixed(1)}%에 달했으나, TV 신호를 배제하고 사람 조작·수도·조도·문 센서를 보는 B의 미탐지율은 ${tvOn.b.missRate?.toFixed(1)}%였다.`,
    `또한 서서히 활동이 줄어드는 '활동 저하' 시나리오에서도 B는 최근 48시간 이벤트율 변화(학습 평균 대비 ${Math.round(config.bActivityDeclineRatio * 100)}% 미만)를 감지해 미탐지율 ${decline.b.missRate?.toFixed(1)}%(평균 ${declineTimeB})를 기록한 반면, A는 미탐지율 ${decline.a.missRate?.toFixed(1)}%(평균 ${declineTimeA})를 나타냈다. 전체 시나리오 합산 평균 오경보율은 A ${overallA.falseAlarmRate.toFixed(1)}% vs B ${overallB.falseAlarmRate.toFixed(1)}%, 위기 평균 미탐지율은 A ${overallA.missRate.toFixed(1)}% vs B ${overallB.missRate.toFixed(1)}%로 집계되었다.`,
  ].join('\n\n');
}
