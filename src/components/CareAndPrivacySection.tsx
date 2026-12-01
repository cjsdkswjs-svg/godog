import { useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { LIFESTYLE_LABELS, SCENARIO_LABELS, runSingleTrial } from '../sim/engine';
import {
  DEFAULT_ESCALATION_CONFIG,
  DEFAULT_SENSOR_CONSENT,
  DEFAULT_TRUSTED_CONTACTS,
  EscalationConfig,
  SensorConsent,
  TrustedContact,
  computeDispatchComparison,
  formatTestHour,
  simulateEscalationForTrial,
  summarizeStoredPrivacyRecord,
} from '../sim/careWorkflow';
import {
  LifestyleId,
  ScenarioId,
  SimulationConfig,
  SimulationOutput,
} from '../sim/types';

interface CareAndPrivacySectionProps {
  config: SimulationConfig;
  output: SimulationOutput;
  selectedLifestyle: LifestyleId;
  selectedScenario: ScenarioId;
  selectedTrialNum: number;
  onJumpToAlertSample: (scenario: ScenarioId) => void;
}

export function CareAndPrivacySection({
  config,
  output,
  selectedLifestyle,
  selectedScenario,
  selectedTrialNum,
  onJumpToAlertSample,
}: CareAndPrivacySectionProps) {
  const [escalation, setEscalation] = useState<EscalationConfig>(
    DEFAULT_ESCALATION_CONFIG
  );
  const [consent, setConsent] = useState<SensorConsent>(DEFAULT_SENSOR_CONSENT);
  const [contacts, setContacts] = useState<TrustedContact[]>(
    DEFAULT_TRUSTED_CONTACTS
  );
  const [newName, setNewName] = useState('');
  const [newRelation, setNewRelation] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);

  const clampedTrialNum = Math.max(
    1,
    Math.min(config.iterations, selectedTrialNum)
  );

  const trial = useMemo(
    () =>
      runSingleTrial(
        selectedLifestyle,
        selectedScenario,
        clampedTrialNum - 1,
        config
      ),
    [selectedLifestyle, selectedScenario, clampedTrialNum, config]
  );

  const primaryContact = useMemo(
    () => contacts.find((c) => c.selected) ?? contacts[0] ?? null,
    [contacts]
  );

  const escalationResult = useMemo(
    () => simulateEscalationForTrial(trial, escalation, primaryContact),
    [trial, escalation, primaryContact]
  );

  const dispatchComparison = useMemo(
    () =>
      computeDispatchComparison(output, escalation.residentRespondsWhenSafe),
    [output, escalation.residentRespondsWhenSafe]
  );

  const privacyAudit = useMemo(
    () => summarizeStoredPrivacyRecord(trial, consent),
    [trial, consent]
  );

  const handleSelectPrimaryContact = (id: string) => {
    setContacts((prev) =>
      prev.map((c) => ({ ...c, selected: c.id === id }))
    );
  };

  const handleDeleteContact = (id: string) => {
    setContacts((prev) => {
      const filtered = prev.filter((c) => c.id !== id);
      if (filtered.length > 0 && !filtered.some((c) => c.selected)) {
        filtered[0] = { ...filtered[0], selected: true };
      }
      return filtered;
    });
  };

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    const trimmedRel = newRelation.trim();
    if (!trimmedName || !trimmedRel) {
      setContactError('수신자 이름과 관계(예: 이웃, 관리인)를 모두 입력하세요.');
      return;
    }
    const created: TrustedContact = {
      id: `c-${Date.now()}`,
      name: trimmedName,
      relation: trimmedRel,
      channel: '문자·전화',
      selected: contacts.length === 0,
    };
    setContacts((prev) => [...prev, created]);
    setNewName('');
    setNewRelation('');
    setContactError(null);
  };

  const sensorOptions: Array<{
    key: keyof SensorConsent;
    label: string;
    desc: string;
  }> = [
    { key: 'switch', label: '전력 변화 (switch)', desc: '가전 작동 전환 여부' },
    { key: 'light', label: '조도 변화 (light)', desc: '실내 점등·소등 변화' },
    { key: 'door', label: '현관문 열림 (door)', desc: '외출·귀가 시점만 기록' },
    { key: 'water', label: '수도 사용 (water)', desc: '유량 발생 시각만 기록' },
  ];

  return (
    <section
      id="care-workflow"
      aria-labelledby="care-workflow-heading"
      className="scroll-mt-20 space-y-6"
    >
      <div className="flex flex-col gap-1 border-b border-slate-200 pb-3 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="care-workflow-heading"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            5. 제안 시스템 운영 설계: 단계별 알림 및 사생활 보호
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            감지된 이상 신호를 3단계 안부 확인으로 연결하고, 원본 미저장·본인 동의·직접 지정 수신자 원칙으로 구현한 대응 흐름입니다.
          </p>
        </div>
        <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400 shrink-0">
          대상 가구: {LIFESTYLE_LABELS[selectedLifestyle]} ·{' '}
          {SCENARIO_LABELS[selectedScenario]} · #{clampedTrialNum}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: 3-Stage Escalation Flow */}
        <div className="lg:col-span-7 flex flex-col rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <BellRing
                className="h-4 w-4 text-teal-600 dark:text-teal-400 shrink-0"
                aria-hidden="true"
              />
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                단계별 알림 대응 시뮬레이터 (1차 → 2차 → 3차)
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span>1차 대기</span>
                <select
                  aria-label="1차 안부 확인 응답 대기 시간"
                  value={escalation.stage1WaitHours}
                  onChange={(e) =>
                    setEscalation((prev) => ({
                      ...prev,
                      stage1WaitHours: Number(e.target.value),
                    }))
                  }
                  className="rounded border border-slate-300 bg-slate-50 px-2 py-1 font-mono-tabular text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value={1}>1시간</option>
                  <option value={2}>2시간</option>
                  <option value={3}>3시간</option>
                  <option value={4}>4시간</option>
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span>2차 대기</span>
                <select
                  aria-label="2차 이웃 확인 대기 시간"
                  value={escalation.stage2WaitHours}
                  onChange={(e) =>
                    setEscalation((prev) => ({
                      ...prev,
                      stage2WaitHours: Number(e.target.value),
                    }))
                  }
                  className="rounded border border-slate-300 bg-slate-50 px-2 py-1 font-mono-tabular text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value={2}>2시간</option>
                  <option value={4}>4시간</option>
                  <option value={6}>6시간</option>
                  <option value={8}>8시간</option>
                </select>
              </label>
            </div>
          </div>

          {/* Safe-response toggle */}
          <div className="mt-4 flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-950">
            <label
              htmlFor="safe-response-toggle"
              className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              <input
                id="safe-response-toggle"
                type="checkbox"
                checked={escalation.residentRespondsWhenSafe}
                onChange={(e) =>
                  setEscalation((prev) => ({
                    ...prev,
                    residentRespondsWhenSafe: e.target.checked,
                  }))
                }
                className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
              />
              <span>
                비위기(오경보) 상황에서 1차 자동 안부 확인에 거주자가 응답함으로 가정
              </span>
            </label>
            <span className="font-mono-tabular text-xs font-semibold text-teal-700 dark:text-teal-300 shrink-0">
              {escalationResult.alertHour !== null
                ? `최초 감지: ${formatTestHour(escalationResult.alertHour)}`
                : '감지된 경보 없음'}
            </span>
          </div>

          {/* 3-Stage Step Cards */}
          <div className="mt-4 flex-1">
            {escalationResult.outcome === 'no_alert' ? (
              <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-5 text-sm dark:border-slate-700 dark:bg-slate-950/60">
                <div>
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    선택한 가구({SCENARIO_LABELS[selectedScenario]}, #{clampedTrialNum})에서는 시스템 B 경보가 발생하지 않았습니다.
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    평상시이거나 외출이 학습된 부재 임계({trial.learned.thAway.toFixed(1)}시간) 이내여서 단계별 알림을 발송하지 않고 안정을 유지했습니다.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onJumpToAlertSample('collapse_tv_on')}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    위기 사례(TV 켜둠)로 보기
                  </button>
                  <button
                    type="button"
                    onClick={() => onJumpToAlertSample('normal_absence')}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    장기 부재 사례로 보기
                  </button>
                </div>
              </div>
            ) : (
              <ol className="space-y-3" data-testid="escalation-steps">
                {escalationResult.steps.map((step) => (
                  <li
                    key={step.stage}
                    className="rounded-lg border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {step.title}
                      </span>
                      <span
                        className={`font-mono-tabular text-xs font-semibold ${
                          step.status === 'resolved'
                            ? 'text-teal-700 dark:text-teal-300'
                            : step.status === 'dispatched'
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {step.status === 'resolved'
                          ? '● 안전 확인 종결'
                          : step.status === 'dispatched'
                          ? '▲ 현장 방문 요청'
                          : '→ 무응답 시 다음 단계'}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      수신 대상: <span className="font-medium text-slate-800 dark:text-slate-200">{step.recipient}</span>
                    </div>
                    <p className="mt-1 font-mono-tabular text-xs text-slate-700 dark:text-slate-300">
                      {step.detail}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Dispatch Reduction Comparison across Simulation */}
          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                비위기 시나리오({dispatchComparison.totalNonCrisisTrials.toLocaleString('ko-KR')}가구) 기준 불필요한 현장 방문 절감
              </span>
              <span className="font-mono-tabular text-teal-700 dark:text-teal-300 font-semibold">
                출동 {dispatchComparison.avoidedDispatches.toLocaleString('ko-KR')}건 절감
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
                <div className="text-slate-500 dark:text-slate-400">
                  A 방식 즉시 동주민센터 통보
                </div>
                <div className="mt-0.5 font-mono-tabular text-base font-bold text-orange-600 dark:text-orange-400">
                  {dispatchComparison.systemAFalseAlerts.toLocaleString('ko-KR')}건
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
                <div className="text-slate-500 dark:text-slate-400">
                  B 방식 1차 안부 확인 발송
                </div>
                <div className="mt-0.5 font-mono-tabular text-base font-bold text-teal-600 dark:text-teal-400">
                  {dispatchComparison.systemBFalseAlerts.toLocaleString('ko-KR')}건
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
                <div className="text-slate-500 dark:text-slate-400">
                  B 1차 확인 후 3차 현장 방문
                </div>
                <div className="mt-0.5 font-mono-tabular text-base font-bold text-slate-900 dark:text-slate-100">
                  {dispatchComparison.systemBFalseDispatchesAfterStage1.toLocaleString('ko-KR')}건
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Privacy Protection, Sensor Consent & Contact Selection */}
        <div className="lg:col-span-5 flex flex-col rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
            <ShieldCheck
              className="h-4 w-4 text-teal-600 dark:text-teal-400 shrink-0"
              aria-hidden="true"
            />
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                사생활 보호 · 동의 및 지정 수신자
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                지켜보는 도구가 아니라 곁을 지키는 도구를 지향합니다.
              </p>
            </div>
          </div>

          {/* 1. Sensor Consent Toggles */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>본인 센서 수집 동의 ({privacyAudit.consentedCount}/4 활성)</span>
              <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                저장 이벤트 {privacyAudit.storedEventCount.toLocaleString('ko-KR')}건
              </span>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {sensorOptions.map((opt) => (
                <label
                  key={opt.key}
                  className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:hover:bg-slate-800/70"
                >
                  <input
                    type="checkbox"
                    checked={consent[opt.key]}
                    onChange={(e) =>
                      setConsent((prev) => ({
                        ...prev,
                        [opt.key]: e.target.checked,
                      }))
                    }
                    className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                  />
                  <span>
                    <span className="block font-semibold text-slate-800 dark:text-slate-200">
                      {opt.label}
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      {opt.desc}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* 2. Original Data Discarded vs Change-only Stored */}
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
            <div className="font-semibold text-slate-800 dark:text-slate-200">
              원본 미저장 · 변화량만 보관 원칙 확인
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-400">
                  수집·저장 안 함 (원본 배제)
                </div>
                <ul className="mt-1 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                  {privacyAudit.discardedRawSignals.map((item) => (
                    <li key={item}>· {item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                  저장 데이터 (변화량·요약만)
                </div>
                <ul className="mt-1 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                  {privacyAudit.storedSummaryRows.map((row) => (
                    <li key={row.label} className="flex justify-between gap-2">
                      <span className="truncate">{row.label}</span>
                      <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-200 shrink-0">
                        {row.value}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* 3. Trusted 2nd-Stage Contact Selector */}
          <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <UserCheck className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              <span>본인 지정 2차 알림 수신자 선택</span>
            </div>

            <div className="mt-2 space-y-1.5">
              {contacts.map((contact) => (
                <div
                  key={contact.id}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                    contact.selected
                      ? 'border-teal-500 bg-teal-50/70 dark:border-teal-600 dark:bg-teal-950/35'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950'
                  }`}
                >
                  <label className="flex flex-1 cursor-pointer items-center gap-2">
                    <input
                      type="radio"
                      name="primary-trusted-contact"
                      checked={contact.selected}
                      onChange={() => handleSelectPrimaryContact(contact.id)}
                      className="h-3.5 w-3.5 border-slate-300 text-teal-600 focus:ring-teal-600"
                    />
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {contact.name}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      · {contact.relation} · {contact.channel}
                    </span>
                  </label>
                  {contact.selected && (
                    <CheckCircle2
                      className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteContact(contact.id)}
                    aria-label={`${contact.name} 수신자 삭제`}
                    className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-rose-600 dark:hover:bg-slate-800 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddContact} className="mt-2.5 flex flex-col gap-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    if (contactError) setContactError(null);
                  }}
                  placeholder="이름 (예: 홍길동)"
                  aria-label="새 수신자 이름"
                  className="w-1/2 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <input
                  type="text"
                  value={newRelation}
                  onChange={(e) => {
                    setNewRelation(e.target.value);
                    if (contactError) setContactError(null);
                  }}
                  placeholder="관계 (예: 옆집 이웃)"
                  aria-label="새 수신자 관계"
                  className="w-1/2 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="submit"
                  aria-label="수신자 추가"
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>추가</span>
                </button>
              </div>
              {contactError && (
                <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {contactError}
                </p>
              )}
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
