import { TRAIN_HOURS, isCrisisScenario } from './engine';
import { EventType, SimulationOutput, TrialResult } from './types';

export interface TrustedContact {
  id: string;
  name: string;
  relation: string;
  channel: string;
  selected: boolean;
}

export interface EscalationConfig {
  stage1WaitHours: number;
  stage2WaitHours: number;
  residentRespondsWhenSafe: boolean;
}

export interface SensorConsent {
  switch: boolean;
  light: boolean;
  door: boolean;
  water: boolean;
}

export interface EscalationStepResult {
  stage: 1 | 2 | 3;
  title: string;
  recipient: string;
  triggerHour: number;
  status: 'resolved' | 'escalated' | 'dispatched';
  detail: string;
}

export interface EscalationSimulationResult {
  alertHour: number | null;
  isCrisis: boolean;
  outcome: 'no_alert' | 'resolved_stage1' | 'dispatched_stage3';
  steps: EscalationStepResult[];
}

export interface DispatchComparison {
  totalNonCrisisTrials: number;
  systemAFalseAlerts: number;
  systemBFalseAlerts: number;
  systemBFalseDispatchesAfterStage1: number;
  avoidedDispatches: number;
}

export const DEFAULT_TRUSTED_CONTACTS: TrustedContact[] = [
  {
    id: 'c-1',
    name: '김영희',
    relation: '같은 층 이웃',
    channel: '문자·전화',
    selected: true,
  },
  {
    id: 'c-2',
    name: '박철수',
    relation: '건물 관리인',
    channel: '관리실 호출·문자',
    selected: false,
  },
  {
    id: 'c-3',
    name: '이수진',
    relation: '지정 가족·지인',
    channel: '모바일 알림',
    selected: false,
  },
];

export const DEFAULT_ESCALATION_CONFIG: EscalationConfig = {
  stage1WaitHours: 2,
  stage2WaitHours: 4,
  residentRespondsWhenSafe: true,
};

export const DEFAULT_SENSOR_CONSENT: SensorConsent = {
  switch: true,
  light: true,
  door: true,
  water: true,
};

export function formatTestHour(absHour: number): string {
  const rel = Math.max(0, absHour - TRAIN_HOURS);
  const day = Math.floor(rel / 24) + 1;
  const hour = rel % 24;
  return `시험 ${day}일차 ${hour.toFixed(1).replace(/\.0$/, '')}시`;
}

export function simulateEscalationForTrial(
  trial: TrialResult,
  escalation: EscalationConfig,
  primaryContact: TrustedContact | null
): EscalationSimulationResult {
  const alerts = trial.systemB.alerts;
  const crisis = isCrisisScenario(trial.scenario);
  const relevantAlert =
    crisis && trial.t0 !== null
      ? alerts.find((t) => t >= trial.t0!) ?? alerts[0] ?? null
      : alerts[0] ?? null;

  if (relevantAlert === null) {
    return {
      alertHour: null,
      isCrisis: crisis,
      outcome: 'no_alert',
      steps: [],
    };
  }

  const contactLabel = primaryContact
    ? `${primaryContact.name} (${primaryContact.relation})`
    : '미지정 (2차 건너뜀)';

  const canResolveAtStage1 = !crisis && escalation.residentRespondsWhenSafe;

  if (canResolveAtStage1) {
    return {
      alertHour: relevantAlert,
      isCrisis: crisis,
      outcome: 'resolved_stage1',
      steps: [
        {
          stage: 1,
          title: '1차: 자동 안부 확인 발송',
          recipient: '거주자 본인 (음성·문자 안내)',
          triggerHour: relevantAlert,
          status: 'resolved',
          detail: `${formatTestHour(relevantAlert)} 발송 → 거주자 '안전 응답' 확인으로 2·3차 출동 없이 종결`,
        },
      ],
    };
  }

  const stage2Hour = relevantAlert + escalation.stage1WaitHours;
  const stage3Hour = stage2Hour + escalation.stage2WaitHours;

  const steps: EscalationStepResult[] = [
    {
      stage: 1,
      title: '1차: 자동 안부 확인 발송',
      recipient: '거주자 본인 (음성·문자 안내)',
      triggerHour: relevantAlert,
      status: 'escalated',
      detail: `${formatTestHour(relevantAlert)} 발송 → ${escalation.stage1WaitHours}시간 무응답으로 2차 단계 이관`,
    },
    {
      stage: 2,
      title: '2차: 지정 이웃·관리인 확인 요청',
      recipient: contactLabel,
      triggerHour: stage2Hour,
      status: 'escalated',
      detail: `${formatTestHour(stage2Hour)} 알림 → ${escalation.stage2WaitHours}시간 내 안전 미확인 시 복지 담당자 연계`,
    },
    {
      stage: 3,
      title: '3차: 동주민센터 복지 담당자 방문 요청',
      recipient: '관할 동주민센터 돌봄·복지 담당자',
      triggerHour: stage3Hour,
      status: 'dispatched',
      detail: `${formatTestHour(stage3Hour)} 긴급 현장 방문 접수 (최종 개입)`,
    },
  ];

  return {
    alertHour: relevantAlert,
    isCrisis: crisis,
    outcome: 'dispatched_stage3',
    steps,
  };
}

export function computeDispatchComparison(
  output: SimulationOutput,
  residentRespondsWhenSafe: boolean
): DispatchComparison {
  const nonCrisisCells = output.cells.filter(
    (c) => !isCrisisScenario(c.scenario)
  );
  let totalNonCrisisTrials = 0;
  let aFalse = 0;
  let bFalse = 0;

  for (const cell of nonCrisisCells) {
    totalNonCrisisTrials += cell.a.totalTrials;
    aFalse += Math.round((cell.a.falseAlarmRate / 100) * cell.a.totalTrials);
    bFalse += Math.round((cell.b.falseAlarmRate / 100) * cell.b.totalTrials);
  }

  // System A sends directly to 동주민센터; System B filters via 1차 자동 안부 확인
  const bAfterStage1 = residentRespondsWhenSafe ? 0 : bFalse;
  return {
    totalNonCrisisTrials,
    systemAFalseAlerts: aFalse,
    systemBFalseAlerts: bFalse,
    systemBFalseDispatchesAfterStage1: bAfterStage1,
    avoidedDispatches: Math.max(0, aFalse - bAfterStage1),
  };
}

export function summarizeStoredPrivacyRecord(
  trial: TrialResult,
  consent: SensorConsent
): {
  consentedCount: number;
  storedEventCount: number;
  discardedRawSignals: string[];
  storedSummaryRows: Array<{ label: string; value: string }>;
} {
  const allowedTypes = new Set<EventType>();
  if (consent.switch) allowedTypes.add('switch');
  if (consent.light) allowedTypes.add('light');
  if (consent.door) allowedTypes.add('door');
  if (consent.water) allowedTypes.add('water');

  const storedEvents = trial.events.filter((e) => allowedTypes.has(e.type));

  return {
    consentedCount: allowedTypes.size,
    storedEventCount: storedEvents.length,
    discardedRawSignals: [
      '실내 CCTV·카메라 영상 (미수집)',
      '마이크 음성·대화 녹음 (미수집)',
      '실시간 전력 소비 파형 원본 (폐기)',
      '가전별 상세 사용 내역·외출 목적지 (폐기)',
    ],
    storedSummaryRows: [
      {
        label: '동의 센서 변화 이벤트(시각·종류 플래그만)',
        value: `${storedEvents.length.toLocaleString('ko-KR')}건 (35일)`,
      },
      {
        label: '학습된 개인 집 안 무변화 기준 (thHome)',
        value: `${trial.learned.thHome.toFixed(1)}시간`,
      },
      {
        label: '학습된 개인 외출 허용 기준 (thAway)',
        value: `${trial.learned.thAway.toFixed(1)}시간`,
      },
      {
        label: '평상시 시간당 활동 빈도 요약 (rate)',
        value: `${trial.learned.rate.toFixed(2)}회/h`,
      },
    ],
  };
}
