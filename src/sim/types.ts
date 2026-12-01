export type LifestyleId = 'regular' | 'irregular' | 'frequent_outings';

export type ScenarioId =
  | 'normal'
  | 'normal_absence'
  | 'collapse_tv_off'
  | 'collapse_tv_on'
  | 'activity_decline';

export type EventType = 'switch' | 'light' | 'water' | 'door' | 'tv';

export type SegmentKind = 'sleep' | 'home' | 'away';

export interface SimulationConfig {
  seed: number;
  iterations: number;
  aThresholdHours: number;
  bHomeGapMultiplier: number;
  bAwayGapMultiplier: number;
  bAwayMinHours: number;
  bActivityDeclineRatio: number;
}

export const DEFAULT_CONFIG: SimulationConfig = {
  seed: 2026,
  iterations: 100,
  aThresholdHours: 24,
  bHomeGapMultiplier: 1.5,
  bAwayGapMultiplier: 1.5,
  bAwayMinHours: 96,
  bActivityDeclineRatio: 0.35,
};

export interface DaySegment {
  start: number;
  end: number;
  kind: SegmentKind;
}

export interface SensorEvent {
  t: number;
  type: EventType;
}

export interface LearnedParams {
  thHome: number;
  thAway: number;
  rate: number;
  maxHomeGap: number;
  maxAwayLen: number;
  nonAwayTrainHours: number;
  trainHumanEvents: number;
}

export interface SystemEvalResult {
  alerts: number[];
  falseAlarm: boolean;
  missed: boolean | null; // null for non-crisis scenarios
  detectionTime: number | null; // tAlert - t0 when detected in crisis scenarios
}

export interface TrialResult {
  lifestyle: LifestyleId;
  scenario: ScenarioId;
  trialIndex: number;
  t0: number | null;
  absenceDuration: number | null;
  segments: DaySegment[];
  events: SensorEvent[];
  learned: LearnedParams;
  systemA: SystemEvalResult;
  systemB: SystemEvalResult;
}

export interface SystemAggregateMetrics {
  falseAlarmRate: number; // 0..100
  missRate: number | null; // 0..100 or null for non-crisis
  meanDetectionTime: number | null; // hours or null if 0 detections or non-crisis
  detectedCount: number;
  totalTrials: number;
}

export interface CellMetrics {
  lifestyle: LifestyleId;
  scenario: ScenarioId;
  a: SystemAggregateMetrics;
  b: SystemAggregateMetrics;
}

export interface ScenarioSummary {
  scenario: ScenarioId;
  isCrisis: boolean;
  a: SystemAggregateMetrics;
  b: SystemAggregateMetrics;
}

export interface SimulationOutput {
  config: SimulationConfig;
  cells: CellMetrics[];
  scenarioSummaries: ScenarioSummary[];
  overallA: {
    falseAlarmRate: number;
    missRate: number;
    meanDetectionTime: number | null;
  };
  overallB: {
    falseAlarmRate: number;
    missRate: number;
    meanDetectionTime: number | null;
  };
}
