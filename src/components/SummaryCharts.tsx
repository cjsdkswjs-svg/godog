import { useState } from 'react';
import { SCENARIO_LABELS } from '../sim/engine';
import { ScenarioSummary, SimulationOutput } from '../sim/types';

interface SummaryChartsProps {
  output: SimulationOutput;
}

const SHORT_SCENARIO_LABELS: Record<ScenarioSummary['scenario'], string> = {
  normal: '평상시',
  normal_absence: '정상 부재',
  collapse_tv_off: '쓰러짐(TV끔)',
  collapse_tv_on: '쓰러짐(TV켬)',
  activity_decline: '활동 저하',
};

interface BarChartProps {
  title: string;
  subtitle: string;
  unit: string;
  items: Array<{
    key: string;
    label: string;
    fullLabel: string;
    valA: number | null;
    valB: number | null;
  }>;
  maxValue: number;
  lowerIsBetter?: boolean;
}

function PairedBarChart({
  title,
  subtitle,
  unit,
  items,
  maxValue,
}: BarChartProps) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const width = 440;
  const height = 250;
  const padLeft = 40;
  const padRight = 14;
  const padTop = 26;
  const padBottom = 44;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const groupW = plotW / items.length;
  const barW = Math.min(26, groupW * 0.28);
  const gap = 6;

  const ticks = 4;
  const yTicks = Array.from({ length: ticks + 1 }, (_, i) => (maxValue / ticks) * i);

  const hoveredItem = items.find((it) => it.key === hoveredKey) ?? null;

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {subtitle}
          </p>
        </div>
        <span className="font-mono-tabular text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
          단위: {unit}
        </span>
      </div>

      <div className="relative mt-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${title} 시나리오별 시스템 A와 B 막대 그래프`}
          className="h-auto w-full select-none"
        >
          {yTicks.map((tick, idx) => {
            const y = padTop + plotH - (tick / maxValue) * plotH;
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  x2={width - padRight}
                  y1={y}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeDasharray={idx === 0 ? undefined : '3 3'}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 6}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 font-mono-tabular"
                  fontSize={10}
                >
                  {Math.round(tick)}
                </text>
              </g>
            );
          })}

          {items.map((item, idx) => {
            const cx = padLeft + groupW * (idx + 0.5);
            const xA = cx - barW - gap / 2;
            const xB = cx + gap / 2;

            const hA =
              item.valA !== null
                ? Math.max(2, Math.min(plotH, (item.valA / maxValue) * plotH))
                : 0;
            const hB =
              item.valB !== null
                ? Math.max(2, Math.min(plotH, (item.valB / maxValue) * plotH))
                : 0;

            const yA = padTop + plotH - hA;
            const yB = padTop + plotH - hB;

            const isHovered = hoveredKey === item.key;

            return (
              <g
                key={item.key}
                onMouseEnter={() => setHoveredKey(item.key)}
                onMouseLeave={() => setHoveredKey(null)}
                className="cursor-pointer"
              >
                <rect
                  x={padLeft + groupW * idx + 2}
                  y={padTop}
                  width={groupW - 4}
                  height={plotH}
                  rx={4}
                  className={
                    isHovered
                      ? 'fill-slate-100/70 dark:fill-slate-800/50'
                      : 'fill-transparent'
                  }
                />

                {/* System A Bar (Orange) */}
                {item.valA !== null ? (
                  <>
                    <rect
                      x={xA}
                      y={yA}
                      width={barW}
                      height={hA}
                      rx={2}
                      className="fill-orange-600 dark:fill-orange-400 transition-opacity"
                    />
                    <text
                      x={xA + barW / 2}
                      y={yA - 6}
                      textAnchor="middle"
                      className="fill-orange-700 dark:fill-orange-300 font-mono-tabular font-semibold"
                      fontSize={9.5}
                    >
                      {item.valA.toFixed(1)}
                    </text>
                  </>
                ) : (
                  <text
                    x={xA + barW / 2}
                    y={padTop + plotH - 12}
                    textAnchor="middle"
                    className="fill-slate-400 dark:fill-slate-500 font-mono-tabular"
                    fontSize={9}
                  >
                    미탐지
                  </text>
                )}

                {/* System B Bar (Teal) */}
                {item.valB !== null ? (
                  <>
                    <rect
                      x={xB}
                      y={yB}
                      width={barW}
                      height={hB}
                      rx={2}
                      className="fill-teal-600 dark:fill-teal-400 transition-opacity"
                    />
                    <text
                      x={xB + barW / 2}
                      y={yB - 6}
                      textAnchor="middle"
                      className="fill-teal-700 dark:fill-teal-300 font-mono-tabular font-semibold"
                      fontSize={9.5}
                    >
                      {item.valB.toFixed(1)}
                    </text>
                  </>
                ) : (
                  <text
                    x={xB + barW / 2}
                    y={padTop + plotH - 12}
                    textAnchor="middle"
                    className="fill-slate-400 dark:fill-slate-500 font-mono-tabular"
                    fontSize={9}
                  >
                    미탐지
                  </text>
                )}

                {/* X axis label */}
                <text
                  x={cx}
                  y={padTop + plotH + 16}
                  textAnchor="middle"
                  className="fill-slate-700 dark:fill-slate-300 font-medium"
                  fontSize={10.5}
                >
                  {item.label}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="mt-1 min-h-6 flex items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
          {hoveredItem ? (
            <div className="flex w-full items-center justify-between font-mono-tabular">
              <span className="font-sans font-medium text-slate-800 dark:text-slate-100">
                {hoveredItem.fullLabel}
              </span>
              <span>
                A:{' '}
                {hoveredItem.valA !== null
                  ? `${hoveredItem.valA.toFixed(1)}${unit}`
                  : '미탐지'}{' '}
                · B:{' '}
                {hoveredItem.valB !== null
                  ? `${hoveredItem.valB.toFixed(1)}${unit}`
                  : '미탐지'}
              </span>
            </div>
          ) : (
            <span className="text-slate-400 dark:text-slate-500">
              막대 위에 마우스를 올리면 상세 수치를 비교합니다
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function SummaryCharts({ output }: SummaryChartsProps) {
  const { scenarioSummaries, overallA, overallB, config } = output;
  const crisisSummaries = scenarioSummaries.filter((s) => s.isCrisis);

  const falseAlarmItems = scenarioSummaries.map((s) => ({
    key: s.scenario,
    label: SHORT_SCENARIO_LABELS[s.scenario],
    fullLabel: SCENARIO_LABELS[s.scenario],
    valA: s.a.falseAlarmRate,
    valB: s.b.falseAlarmRate,
  }));

  const missRateItems = crisisSummaries.map((s) => ({
    key: s.scenario,
    label: SHORT_SCENARIO_LABELS[s.scenario],
    fullLabel: SCENARIO_LABELS[s.scenario],
    valA: s.a.missRate,
    valB: s.b.missRate,
  }));

  const detTimes = crisisSummaries
    .flatMap((s) => [s.a.meanDetectionTime, s.b.meanDetectionTime])
    .filter((v): v is number => v !== null);
  const maxDetRaw = detTimes.length > 0 ? Math.max(...detTimes) : 48;
  const maxDetAxis = Math.max(30, Math.ceil(maxDetRaw / 20) * 20);

  const detTimeItems = crisisSummaries.map((s) => ({
    key: s.scenario,
    label: SHORT_SCENARIO_LABELS[s.scenario],
    fullLabel: SCENARIO_LABELS[s.scenario],
    valA: s.a.meanDetectionTime,
    valB: s.b.meanDetectionTime,
  }));

  return (
    <section id="results" aria-labelledby="results-heading" className="scroll-mt-20 space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="results-heading"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            2. 결과 요약
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            생활 유형 3종(규칙적·불규칙·외출 잦음)을 동일 비중으로 합산한 시나리오별 비교 결과입니다.
          </p>
        </div>

        <div className="flex items-center gap-5 text-xs font-medium text-slate-700 dark:text-slate-300 shrink-0">
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-3 w-3 rounded-sm bg-orange-600 dark:bg-orange-400"
              aria-hidden="true"
            />
            <span>시스템 A (전력·조도 단독)</span>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-3 w-3 rounded-sm bg-teal-600 dark:bg-teal-400"
              aria-hidden="true"
            />
            <span>시스템 B (패턴 학습·다중 센서)</span>
          </div>
        </div>
      </div>

      {/* Aggregate KPI strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            총 평가 가구 (짝 비교)
          </p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-slate-100">
            {(config.iterations * 15).toLocaleString('ko-KR')}
            <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-slate-400">
              가구 (시드 {config.seed})
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            전체 평균 오경보율
          </p>
          <div className="mt-1 flex items-baseline gap-3 font-mono-tabular">
            <span className="text-xl font-bold text-orange-600 dark:text-orange-400">
              A {overallA.falseAlarmRate.toFixed(1)}%
            </span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="text-xl font-bold text-teal-600 dark:text-teal-400">
              B {overallB.falseAlarmRate.toFixed(1)}%
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            위기 평균 미탐지율
          </p>
          <div className="mt-1 flex items-baseline gap-3 font-mono-tabular">
            <span className="text-xl font-bold text-orange-600 dark:text-orange-400">
              A {overallA.missRate.toFixed(1)}%
            </span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="text-xl font-bold text-teal-600 dark:text-teal-400">
              B {overallB.missRate.toFixed(1)}%
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            위기 평균 탐지 시간
          </p>
          <div className="mt-1 flex items-baseline gap-3 font-mono-tabular">
            <span className="text-xl font-bold text-orange-600 dark:text-orange-400">
              A{' '}
              {overallA.meanDetectionTime !== null
                ? `${overallA.meanDetectionTime.toFixed(1)}h`
                : '—'}
            </span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="text-xl font-bold text-teal-600 dark:text-teal-400">
              B{' '}
              {overallB.meanDetectionTime !== null
                ? `${overallB.meanDetectionTime.toFixed(1)}h`
                : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* 3 Bar Charts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <PairedBarChart
          title="오경보율"
          subtitle="비위기: 시험 중 경보 발생 비율 · 위기: t0 이전 경보 비율"
          unit="%"
          items={falseAlarmItems}
          maxValue={100}
        />
        <PairedBarChart
          title="미탐지율 (위기 3종)"
          subtitle="t0 이후 시험 종료까지 경보가 없었던 비율 (낮을수록 우수)"
          unit="%"
          items={missRateItems}
          maxValue={100}
        />
        <PairedBarChart
          title="평균 탐지 시간 (위기 3종)"
          subtitle="t0부터 첫 경보까지 소요 시간, 감지된 사례만 평균"
          unit="h"
          items={detTimeItems}
          maxValue={maxDetAxis}
        />
      </div>
    </section>
  );
}
