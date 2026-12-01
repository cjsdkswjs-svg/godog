import { useEffect, useMemo, useState } from 'react';
import { TopBar } from './components/TopBar';
import { SettingsPanel } from './components/SettingsPanel';
import { SummaryCharts } from './components/SummaryCharts';
import { ResultsTable } from './components/ResultsTable';
import { HouseholdTimeline } from './components/HouseholdTimeline';
import { CareAndPrivacySection } from './components/CareAndPrivacySection';
import { ReportAndLimitations } from './components/ReportAndLimitations';
import { runSimulation, runSingleTrial } from './sim/engine';
import {
  DEFAULT_CONFIG,
  LifestyleId,
  ScenarioId,
  SimulationConfig,
} from './sim/types';

function getInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem('lab-theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [config, setConfig] = useState<SimulationConfig>(DEFAULT_CONFIG);
  const [selectedLifestyle, setSelectedLifestyle] =
    useState<LifestyleId>('regular');
  const [selectedScenario, setSelectedScenario] =
    useState<ScenarioId>('collapse_tv_on');
  const [selectedTrialNum, setSelectedTrialNum] = useState<number>(1);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('lab-theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const output = useMemo(() => runSimulation(config), [config]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleRun = (nextConfig: SimulationConfig) => {
    setConfig(nextConfig);
  };

  const handleReset = () => {
    setConfig(DEFAULT_CONFIG);
  };

  const handleJumpToAlertSample = (targetScenario: ScenarioId) => {
    setSelectedScenario(targetScenario);
    for (let i = 1; i <= Math.min(config.iterations, 25); i++) {
      const t = runSingleTrial(selectedLifestyle, targetScenario, i - 1, config);
      if (t.systemB.alerts.length > 0) {
        setSelectedTrialNum(i);
        return;
      }
    }
    setSelectedTrialNum(1);
  };

  return (
    <div id="top" className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <TopBar theme={theme} onToggleTheme={handleToggleTheme} />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Problem Context & Hypothesis Hero */}
        <section className="space-y-4 border-b border-slate-200 pb-6 dark:border-slate-800">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100 text-balance">
                1인 가구 고독사 예방: 스마트플러그 한계 검증과 돌봄 설계 실험실
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                모든 가구에 동일한 무변화 시간(24시간)을 적용하는 기존 전력·조도 방식(시스템 A)은 잦은 외출 시 오경보가, TV·조명이 켜진 쓰러짐에는 미탐지가 발생할 수 있습니다. 본 실험실은 결정론적 가상 가구 데이터로 이 가설을 검증하고, 개인 패턴 학습·다중 센서·3단계 안부 확인·원본 미저장 사생활 보호를 결합한 대안(시스템 B)을 비교합니다.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 shrink-0 font-mono-tabular">
              <span>학습 21일 + 시험 14일</span>
              <span aria-hidden="true">·</span>
              <span>유형 3종 × 시나리오 5종</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                01. 비침습 다중 변화량 감지
              </div>
              <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                영상·음성 대신 전력·조도·현관문·수도 변화 여부만 수집해 개인 평소 패턴과 다른 이상을 포착합니다.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                02. 3단계 안부 확인 및 대응
              </div>
              <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                이상 감지 시 1차 자동 안부 확인 → 2차 지정 이웃·관리인 → 3차 복지 담당자 방문 순서로 대응합니다.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                03. 곁을 지키는 사생활 보호
              </div>
              <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                원본 데이터는 버리고 변화량만 보관하며, 센서 동의와 알림 수신자를 거주민 본인이 직접 선택합니다.
              </p>
            </div>
          </div>
        </section>

        <SettingsPanel
          config={config}
          onRun={handleRun}
          onReset={handleReset}
        />

        <SummaryCharts output={output} />

        <ResultsTable output={output} />

        <HouseholdTimeline
          config={config}
          lifestyle={selectedLifestyle}
          scenario={selectedScenario}
          trialNum={selectedTrialNum}
          onChangeLifestyle={setSelectedLifestyle}
          onChangeScenario={setSelectedScenario}
          onChangeTrialNum={setSelectedTrialNum}
        />

        <CareAndPrivacySection
          config={config}
          output={output}
          selectedLifestyle={selectedLifestyle}
          selectedScenario={selectedScenario}
          selectedTrialNum={selectedTrialNum}
          onJumpToAlertSample={handleJumpToAlertSample}
        />

        <ReportAndLimitations output={output} />
      </main>

      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        고독사 감지 가상 실험실 · 외부 API 없이 브라우저 내 고정 시드 코드로 연산
      </footer>
    </div>
  );
}
