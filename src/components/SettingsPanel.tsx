import { useEffect, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { DEFAULT_CONFIG, SimulationConfig } from '../sim/types';

interface SettingsPanelProps {
  config: SimulationConfig;
  onRun: (nextConfig: SimulationConfig) => void;
  onReset: () => void;
}

interface FieldErrors {
  seed?: string;
  iterations?: string;
  aThresholdHours?: string;
  bHomeGapMultiplier?: string;
  bAwayGapMultiplier?: string;
  bAwayMinHours?: string;
  bActivityDeclineRatio?: string;
}

export function SettingsPanel({ config, onRun, onReset }: SettingsPanelProps) {
  const [draft, setDraft] = useState<Record<keyof SimulationConfig, string>>({
    seed: String(config.seed),
    iterations: String(config.iterations),
    aThresholdHours: String(config.aThresholdHours),
    bHomeGapMultiplier: String(config.bHomeGapMultiplier),
    bAwayGapMultiplier: String(config.bAwayGapMultiplier),
    bAwayMinHours: String(config.bAwayMinHours),
    bActivityDeclineRatio: String(config.bActivityDeclineRatio),
  });
  const [errors, setErrors] = useState<FieldErrors>({});

  useEffect(() => {
    setDraft({
      seed: String(config.seed),
      iterations: String(config.iterations),
      aThresholdHours: String(config.aThresholdHours),
      bHomeGapMultiplier: String(config.bHomeGapMultiplier),
      bAwayGapMultiplier: String(config.bAwayGapMultiplier),
      bAwayMinHours: String(config.bAwayMinHours),
      bActivityDeclineRatio: String(config.bActivityDeclineRatio),
    });
    setErrors({});
  }, [config]);

  const updateField = (key: keyof SimulationConfig, value: string) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const validateAndSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: FieldErrors = {};

    const seed = Number(draft.seed);
    if (!draft.seed.trim() || !Number.isInteger(seed) || seed < 1 || seed > 2147483647) {
      nextErrors.seed = '1 이상의 정수를 입력하세요.';
    }

    const iterations = Number(draft.iterations);
    if (!draft.iterations.trim() || !Number.isInteger(iterations) || iterations < 10 || iterations > 500) {
      nextErrors.iterations = '10~500 사이 정수를 입력하세요.';
    }

    const aThresholdHours = Number(draft.aThresholdHours);
    if (!draft.aThresholdHours.trim() || !Number.isFinite(aThresholdHours) || aThresholdHours < 1 || aThresholdHours > 168) {
      nextErrors.aThresholdHours = '1~168시간 범위로 입력하세요.';
    }

    const bHomeGapMultiplier = Number(draft.bHomeGapMultiplier);
    if (!draft.bHomeGapMultiplier.trim() || !Number.isFinite(bHomeGapMultiplier) || bHomeGapMultiplier < 0.5 || bHomeGapMultiplier > 5) {
      nextErrors.bHomeGapMultiplier = '0.5~5.0 범위로 입력하세요.';
    }

    const bAwayGapMultiplier = Number(draft.bAwayGapMultiplier);
    if (!draft.bAwayGapMultiplier.trim() || !Number.isFinite(bAwayGapMultiplier) || bAwayGapMultiplier < 0.5 || bAwayGapMultiplier > 5) {
      nextErrors.bAwayGapMultiplier = '0.5~5.0 범위로 입력하세요.';
    }

    const bAwayMinHours = Number(draft.bAwayMinHours);
    if (!draft.bAwayMinHours.trim() || !Number.isFinite(bAwayMinHours) || bAwayMinHours < 12 || bAwayMinHours > 240) {
      nextErrors.bAwayMinHours = '12~240시간 범위로 입력하세요.';
    }

    const bActivityDeclineRatio = Number(draft.bActivityDeclineRatio);
    if (!draft.bActivityDeclineRatio.trim() || !Number.isFinite(bActivityDeclineRatio) || bActivityDeclineRatio < 0.05 || bActivityDeclineRatio > 0.9) {
      nextErrors.bActivityDeclineRatio = '0.05~0.90 범위로 입력하세요.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onRun({
      seed,
      iterations,
      aThresholdHours,
      bHomeGapMultiplier,
      bAwayGapMultiplier,
      bAwayMinHours,
      bActivityDeclineRatio,
    });
  };

  const handleReset = () => {
    setDraft({
      seed: String(DEFAULT_CONFIG.seed),
      iterations: String(DEFAULT_CONFIG.iterations),
      aThresholdHours: String(DEFAULT_CONFIG.aThresholdHours),
      bHomeGapMultiplier: String(DEFAULT_CONFIG.bHomeGapMultiplier),
      bAwayGapMultiplier: String(DEFAULT_CONFIG.bAwayGapMultiplier),
      bAwayMinHours: String(DEFAULT_CONFIG.bAwayMinHours),
      bActivityDeclineRatio: String(DEFAULT_CONFIG.bActivityDeclineRatio),
    });
    setErrors({});
    onReset();
  };

  const fields: Array<{
    key: keyof SimulationConfig;
    label: string;
    unit: string;
    step: string;
    hint: string;
  }> = [
    {
      key: 'seed',
      label: '난수 시드',
      unit: '정수',
      step: '1',
      hint: '동일 시드·설정 시 동일 결과 재현',
    },
    {
      key: 'iterations',
      label: '반복 횟수 (N)',
      unit: '회',
      step: '10',
      hint: '유형×시나리오 셀당 반복 수',
    },
    {
      key: 'aThresholdHours',
      label: 'A 기준 시간',
      unit: '시간',
      step: '1',
      hint: '전력·조도 무변화 경보 임계',
    },
    {
      key: 'bHomeGapMultiplier',
      label: 'B 집 안 공백 배수',
      unit: '배',
      step: '0.1',
      hint: 'thHome = clamp(배수×최대공백, 10, 30)',
    },
    {
      key: 'bAwayGapMultiplier',
      label: 'B 부재 공백 배수',
      unit: '배',
      step: '0.1',
      hint: 'thAway = clamp(max(배수×최대부재, 최소), 240)',
    },
    {
      key: 'bAwayMinHours',
      label: 'B 부재 최소 기준',
      unit: '시간',
      step: '6',
      hint: '외출 시 최소 허용 경과 시간',
    },
    {
      key: 'bActivityDeclineRatio',
      label: 'B 활동 저하 비율',
      unit: '비율',
      step: '0.05',
      hint: '최근 48h 이벤트율 < rate × 비율',
    },
  ];

  return (
    <section
      id="settings"
      aria-labelledby="settings-heading"
      className="scroll-mt-20 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <h2
            id="settings-heading"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            1. 실험 설정
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            학습 21일 + 시험 14일(총 35일) 연속 시간 가상 가구 데이터를 생성해 시스템 A와 B를 짝 비교합니다.
          </p>
        </div>
        <div className="flex items-center gap-2.5 pt-2 sm:pt-0 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>기본값</span>
          </button>
          <button
            type="submit"
            form="sim-settings-form"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 whitespace-nowrap shrink-0 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>실행</span>
          </button>
        </div>
      </div>

      <form
        id="sim-settings-form"
        onSubmit={validateAndSubmit}
        noValidate
        className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7"
      >
        {fields.map((f) => {
          const err = errors[f.key];
          const inputId = `cfg-${f.key}`;
          return (
            <div key={f.key} className="flex flex-col">
              <label
                htmlFor={inputId}
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {f.label}
              </label>
              <div className="relative mt-1.5">
                <input
                  id={inputId}
                  name={f.key}
                  type="number"
                  step={f.step}
                  value={draft[f.key]}
                  onChange={(e) => updateField(f.key, e.target.value)}
                  aria-invalid={Boolean(err)}
                  aria-describedby={err ? `${inputId}-err` : `${inputId}-hint`}
                  className={`w-full rounded-lg border bg-slate-50 px-3 py-2 pr-12 font-mono-tabular text-sm text-slate-900 transition-colors focus:bg-white focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900 ${
                    err
                      ? 'border-rose-500 focus:ring-rose-500/30'
                      : 'border-slate-300 focus:border-teal-600 focus:ring-teal-600/20 dark:border-slate-700 dark:focus:border-teal-400'
                  }`}
                />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-500 dark:text-slate-400">
                  {f.unit}
                </span>
              </div>
              {err ? (
                <p
                  id={`${inputId}-err`}
                  role="alert"
                  className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  {err}
                </p>
              ) : (
                <p
                  id={`${inputId}-hint`}
                  className="mt-1 text-xs leading-snug text-slate-500 dark:text-slate-400"
                >
                  {f.hint}
                </p>
              )}
            </div>
          );
        })}
      </form>
    </section>
  );
}
