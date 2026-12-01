import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  LIFESTYLES,
  LIFESTYLE_LABELS,
  SCENARIOS,
  SCENARIO_LABELS,
  TEST_DAYS,
  TRAIN_HOURS,
  runSingleTrial,
} from '../sim/engine';
import {
  EventType,
  LifestyleId,
  ScenarioId,
  SimulationConfig,
} from '../sim/types';

interface HouseholdTimelineProps {
  config: SimulationConfig;
  lifestyle: LifestyleId;
  scenario: ScenarioId;
  trialNum: number;
  onChangeLifestyle: (value: LifestyleId) => void;
  onChangeScenario: (value: ScenarioId) => void;
  onChangeTrialNum: (value: number) => void;
}

const EVENT_LABELS: Record<EventType, string> = {
  switch: '전력 조작(switch)',
  light: '조도 변화(light)',
  water: '수도 사용(water)',
  door: '현관문(door)',
  tv: 'TV 전력 변화(tv)',
};

export function HouseholdTimeline({
  config,
  lifestyle,
  scenario,
  trialNum,
  onChangeLifestyle,
  onChangeScenario,
  onChangeTrialNum,
}: HouseholdTimelineProps) {
  const [hoverInfo, setHoverInfo] = useState<string | null>(null);

  const clampedTrialNum = Math.max(1, Math.min(config.iterations, trialNum));

  const trial = useMemo(
    () => runSingleTrial(lifestyle, scenario, clampedTrialNum - 1, config),
    [lifestyle, scenario, clampedTrialNum, config]
  );

  const dayRows = useMemo(() => {
    const rows = [];
    for (let d = 0; d < TEST_DAYS; d++) {
      const dayStart = TRAIN_HOURS + d * 24;
      const dayEnd = dayStart + 24;

      const segs = trial.segments
        .filter((s) => s.end > dayStart && s.start < dayEnd)
        .map((s) => ({
          kind: s.kind,
          leftPct: ((Math.max(s.start, dayStart) - dayStart) / 24) * 100,
          widthPct:
            ((Math.min(s.end, dayEnd) - Math.max(s.start, dayStart)) / 24) *
            100,
        }));

      const events = trial.events
        .filter((e) => e.t >= dayStart && e.t < dayEnd)
        .map((e) => ({
          ...e,
          hourOfDay: e.t - dayStart,
          pct: ((e.t - dayStart) / 24) * 100,
        }));

      const alertsA = trial.systemA.alerts
        .filter((t) => t >= dayStart && t < dayEnd)
        .map((t) => ({
          t,
          hourOfDay: t - dayStart,
          pct: ((t - dayStart) / 24) * 100,
        }));

      const alertsB = trial.systemB.alerts
        .filter((t) => t >= dayStart && t < dayEnd)
        .map((t) => ({
          t,
          hourOfDay: t - dayStart,
          pct: ((t - dayStart) / 24) * 100,
        }));

      const t0Pct =
        trial.t0 !== null && trial.t0 >= dayStart && trial.t0 < dayEnd
          ? ((trial.t0 - dayStart) / 24) * 100
          : null;

      rows.push({
        dayIndex: d + 1,
        dayStart,
        segs,
        events,
        alertsA,
        alertsB,
        t0Pct,
      });
    }
    return rows;
  }, [trial]);

  const { learned } = trial;

  return (
    <section
      id="timeline"
      aria-labelledby="timeline-heading"
      className="scroll-mt-20 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <h2
            id="timeline-heading"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            4. 가구 한 곳 타임라인 (시험 기간 14일)
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            선택한 단일 가구의 시험 14일을 하루(0~24시) 한 줄씩 표시합니다. 앞선 21일 학습으로 산출한 B의 기준값도 아래에 함께 나타납니다.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label
              htmlFor="tl-lifestyle"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              생활 유형
            </label>
            <select
              id="tl-lifestyle"
              value={lifestyle}
              onChange={(e) => onChangeLifestyle(e.target.value as LifestyleId)}
              className="mt-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {LIFESTYLES.map((l) => (
                <option key={l} value={l}>
                  {LIFESTYLE_LABELS[l]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="tl-scenario"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              시나리오
            </label>
            <select
              id="tl-scenario"
              value={scenario}
              onChange={(e) => onChangeScenario(e.target.value as ScenarioId)}
              className="mt-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {SCENARIOS.map((s) => (
                <option key={s} value={s}>
                  {SCENARIO_LABELS[s]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="tl-trial"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              반복 번호 (1~{config.iterations})
            </label>
            <div className="mt-1 flex items-center gap-1">
              <button
                type="button"
                aria-label="이전 반복"
                disabled={clampedTrialNum <= 1}
                onClick={() => onChangeTrialNum(Math.max(1, clampedTrialNum - 1))}
                className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <input
                id="tl-trial"
                type="number"
                min={1}
                max={config.iterations}
                value={clampedTrialNum}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val)) {
                    onChangeTrialNum(
                      Math.max(1, Math.min(config.iterations, Math.round(val)))
                    );
                  }
                }}
                className="w-16 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-center font-mono-tabular text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="button"
                aria-label="다음 반복"
                disabled={clampedTrialNum >= config.iterations}
                onClick={() =>
                  onChangeTrialNum(
                    Math.min(config.iterations, clampedTrialNum + 1)
                  )
                }
                className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Legend & Hover Probe */}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-4 rounded-xs bg-indigo-100 border border-indigo-200 dark:bg-indigo-950/80 dark:border-indigo-800" />
            수면 구간
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-4 rounded-xs bg-amber-100 border border-amber-200 dark:bg-amber-950/70 dark:border-amber-800" />
            집 밖(외출) 구간
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-0.5 bg-sky-600 dark:bg-sky-400" />
            사람 조작(전력·조도·수도)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rotate-45 bg-violet-600 dark:bg-violet-400" />
            현관문(door)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500 dark:bg-amber-400" />
            TV 전력 변화
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3.5 w-0.5 bg-rose-600 dark:bg-rose-400" />
            이상 발생(t0)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-orange-600 dark:bg-orange-400" />
            A 경보
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-teal-600 dark:bg-teal-400" />
            B 경보
          </span>
        </div>

        <div className="font-mono-tabular text-xs text-slate-700 dark:text-slate-200 shrink-0 min-h-4">
          {hoverInfo ??
            (trial.t0 !== null
              ? `이상 시점 t0 = 시험 ${(Math.floor((trial.t0 - TRAIN_HOURS) / 24) + 1)}일차 ${(
                  (trial.t0 - TRAIN_HOURS) % 24
                ).toFixed(1)}시`
              : '평상시 (이상 사건 없음)')}
        </div>
      </div>

      {/* 14-day timeline grid */}
      <div className="mt-3 overflow-x-auto" data-testid="household-timeline-grid">
        <div className="min-w-[680px]">
          {/* Hour axis */}
          <div className="mb-1.5 flex items-center gap-3 text-[11px] font-mono-tabular text-slate-400 dark:text-slate-500">
            <div className="w-14 shrink-0 text-right">시험일</div>
            <div className="relative flex-1 h-4">
              {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((hr) => (
                <span
                  key={hr}
                  style={{ left: `${(hr / 24) * 100}%` }}
                  className={`absolute whitespace-nowrap ${
                    hr === 0
                      ? 'translate-x-0'
                      : hr === 24
                      ? '-translate-x-full'
                      : '-translate-x-1/2'
                  }`}
                >
                  {hr}시
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            {dayRows.map((row) => (
              <div key={row.dayIndex} className="flex items-center gap-3">
                <div className="w-14 shrink-0 text-right font-mono-tabular text-xs font-medium text-slate-600 dark:text-slate-400">
                  {row.dayIndex}일차
                </div>

                <div className="relative h-8 flex-1 overflow-hidden rounded border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/70">
                  {/* Subtle 6h gridlines */}
                  {[6, 12, 18].map((hr) => (
                    <div
                      key={hr}
                      style={{ left: `${(hr / 24) * 100}%` }}
                      className="pointer-events-none absolute inset-y-0 w-px bg-slate-200/70 dark:bg-slate-800/70"
                    />
                  ))}

                  {/* Sleep & Away bands */}
                  {row.segs.map((seg, i) => {
                    if (seg.kind === 'home') return null;
                    return (
                      <div
                        key={i}
                        style={{
                          left: `${seg.leftPct}%`,
                          width: `${seg.widthPct}%`,
                        }}
                        className={
                          seg.kind === 'sleep'
                            ? 'absolute inset-y-0 bg-indigo-100/80 dark:bg-indigo-950/60'
                            : 'absolute inset-y-0 bg-amber-100/80 dark:bg-amber-950/55'
                        }
                      />
                    );
                  })}

                  {/* Events */}
                  {row.events.map((ev, i) => {
                    if (ev.type === 'door') {
                      return (
                        <span
                          key={`ev-${i}`}
                          onMouseEnter={() =>
                            setHoverInfo(
                              `시험 ${row.dayIndex}일차 ${ev.hourOfDay.toFixed(1)}시 · ${EVENT_LABELS[ev.type]}`
                            )
                          }
                          onMouseLeave={() => setHoverInfo(null)}
                          title={`시험 ${row.dayIndex}일차 ${ev.hourOfDay.toFixed(1)}시 · ${EVENT_LABELS[ev.type]}`}
                          style={{ left: `${ev.pct}%` }}
                          className="absolute top-1/2 z-10 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 cursor-crosshair bg-violet-600 dark:bg-violet-400"
                        />
                      );
                    }
                    if (ev.type === 'tv') {
                      return (
                        <span
                          key={`ev-${i}`}
                          onMouseEnter={() =>
                            setHoverInfo(
                              `시험 ${row.dayIndex}일차 ${ev.hourOfDay.toFixed(1)}시 · ${EVENT_LABELS[ev.type]}`
                            )
                          }
                          onMouseLeave={() => setHoverInfo(null)}
                          title={`시험 ${row.dayIndex}일차 ${ev.hourOfDay.toFixed(1)}시 · ${EVENT_LABELS[ev.type]}`}
                          style={{ left: `${ev.pct}%` }}
                          className="absolute bottom-1.5 z-10 h-1.5 w-1.5 -translate-x-1/2 cursor-crosshair rounded-full bg-amber-500 dark:bg-amber-400"
                        />
                      );
                    }
                    return (
                      <span
                        key={`ev-${i}`}
                        onMouseEnter={() =>
                          setHoverInfo(
                            `시험 ${row.dayIndex}일차 ${ev.hourOfDay.toFixed(1)}시 · ${EVENT_LABELS[ev.type]}`
                          )
                        }
                        onMouseLeave={() => setHoverInfo(null)}
                        title={`시험 ${row.dayIndex}일차 ${ev.hourOfDay.toFixed(1)}시 · ${EVENT_LABELS[ev.type]}`}
                        style={{ left: `${ev.pct}%` }}
                        className="absolute top-1.5 bottom-3 w-0.5 -translate-x-1/2 cursor-crosshair bg-sky-600/80 hover:bg-sky-800 dark:bg-sky-400/80"
                      />
                    );
                  })}

                  {/* t0 vertical line */}
                  {row.t0Pct !== null && (
                    <div
                      style={{ left: `${row.t0Pct}%` }}
                      title="이상 발생 시점 t0"
                      className="absolute inset-y-0 z-20 w-0.5 -translate-x-1/2 bg-rose-600 dark:bg-rose-400"
                    >
                      <span className="absolute top-0 left-1 rounded-xs bg-rose-600 px-1 text-[9px] font-bold text-white dark:bg-rose-500">
                        t0
                      </span>
                    </div>
                  )}

                  {/* System A alert markers */}
                  {row.alertsA.map((al, i) => (
                    <button
                      key={`aa-${i}`}
                      type="button"
                      onMouseEnter={() =>
                        setHoverInfo(
                          `시험 ${row.dayIndex}일차 ${al.hourOfDay.toFixed(0)}시 · 시스템 A 경보`
                        )
                      }
                      onMouseLeave={() => setHoverInfo(null)}
                      aria-label={`시험 ${row.dayIndex}일차 ${al.hourOfDay.toFixed(0)}시 시스템 A 경보`}
                      style={{ left: `${al.pct}%` }}
                      className="absolute top-0.5 z-30 flex -translate-x-1/2 items-center rounded-xs bg-orange-600 px-1 text-[9px] font-bold text-white shadow-xs dark:bg-orange-500"
                    >
                      A
                    </button>
                  ))}

                  {/* System B alert markers */}
                  {row.alertsB.map((al, i) => (
                    <button
                      key={`ab-${i}`}
                      type="button"
                      onMouseEnter={() =>
                        setHoverInfo(
                          `시험 ${row.dayIndex}일차 ${al.hourOfDay.toFixed(0)}시 · 시스템 B 경보`
                        )
                      }
                      onMouseLeave={() => setHoverInfo(null)}
                      aria-label={`시험 ${row.dayIndex}일차 ${al.hourOfDay.toFixed(0)}시 시스템 B 경보`}
                      style={{ left: `${al.pct}%` }}
                      className="absolute bottom-0.5 z-30 flex -translate-x-1/2 items-center rounded-xs bg-teal-600 px-1 text-[9px] font-bold text-white shadow-xs dark:bg-teal-500"
                    >
                      B
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* B's Learned Parameters Strip */}
      <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            시스템 B 학습 기준값 (앞선 21일 학습 데이터 산출)
          </h3>
          <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
            이 가구 경보 결과: A {trial.systemA.alerts.length}회 / B{' '}
            {trial.systemB.alerts.length}회
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              집 안 기준 (thHome)
            </div>
            <div className="mt-0.5 font-mono-tabular text-base font-bold text-teal-700 dark:text-teal-300">
              {learned.thHome.toFixed(1)}시간
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              부재 기준 (thAway)
            </div>
            <div className="mt-0.5 font-mono-tabular text-base font-bold text-teal-700 dark:text-teal-300">
              {learned.thAway.toFixed(1)}시간
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              평상시 활동률 (rate)
            </div>
            <div className="mt-0.5 font-mono-tabular text-base font-bold text-slate-900 dark:text-slate-100">
              {learned.rate.toFixed(2)}회/h
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              저하 경보선 ({Math.round(config.bActivityDeclineRatio * 100)}%)
            </div>
            <div className="mt-0.5 font-mono-tabular text-base font-bold text-slate-900 dark:text-slate-100">
              {(learned.rate * config.bActivityDeclineRatio).toFixed(2)}회/h
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              학습 최대 집 안 공백
            </div>
            <div className="mt-0.5 font-mono-tabular text-base font-semibold text-slate-800 dark:text-slate-200">
              {learned.maxHomeGap.toFixed(1)}시간
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              학습 최대 부재 길이
            </div>
            <div className="mt-0.5 font-mono-tabular text-base font-semibold text-slate-800 dark:text-slate-200">
              {learned.maxAwayLen.toFixed(1)}시간
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
