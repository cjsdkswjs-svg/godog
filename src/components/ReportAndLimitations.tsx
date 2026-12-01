import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { buildReportText } from '../sim/engine';
import { SimulationOutput } from '../sim/types';

interface ReportAndLimitationsProps {
  output: SimulationOutput;
}

const LIMITATIONS = [
  {
    title: '가상 데이터 기반 모의실험',
    body: '실제 가구에서 수집한 장기 센서 로그가 아니라, 규칙 기반 일과(수면·집 안·외출)와 고정 시드 확률 분포(Box-Muller 정규분포, Knuth 푸아송 분포)로 합성한 가상 데이터입니다.',
  },
  {
    title: '센서 신호의 단순화',
    body: '실제 IoT 현장에서 발생하는 통신 누락, 배터리 방전, 센서 노이즈, 반려동물·방문자·다인 가구 간섭 등은 모델링에서 단순화되어 배제되어 있습니다.',
  },
  {
    title: 'TV 켜둠 시나리오의 가정',
    body: "'쓰러짐(TV 켜둠)' 시나리오는 시스템 A(스마트플러그 등 단일 전력·조도 센서)가 TV 화면 밝기·전력 소모 변동을 거주자의 지속적인 활동 신호로 간주한다는 가정하에 구성되었습니다.",
  },
  {
    title: '임상·현장 효과 증명이 아닌 설계 방향 비교',
    body: '이 실험실의 수치는 특정 제품이나 정책의 실제 예방 효과를 입증하지 않으며, 단일 무변화 임계 방식(A)과 개인 생활 패턴 학습·다중 센서 결합 방식(B) 사이의 구조적 차이와 트레이드오프를 비교하기 위한 도구입니다.',
  },
];

export function ReportAndLimitations({ output }: ReportAndLimitationsProps) {
  const [copied, setCopied] = useState(false);
  const reportText = buildReportText(output);

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(reportText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = reportText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* 5. Auto-generated Report */}
      <section
        id="report"
        aria-labelledby="report-heading"
        className="scroll-mt-20 lg:col-span-7 flex flex-col rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2
              id="report-heading"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              6. 보고서용 결과 요약 문장
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              현재 시뮬레이션 수치로 자동 작성된 초안입니다.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyReport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                <span>복사됨</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>문장 복사</span>
              </>
            )}
          </button>
        </div>

        <div
          data-testid="report-text"
          className="mt-4 flex-1 space-y-3 rounded-lg border border-slate-100 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
        >
          {reportText.split('\n\n').map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>
      </section>

      {/* 7. Assumptions & Limitations */}
      <section
        id="limitations"
        aria-labelledby="limitations-heading"
        className="scroll-mt-20 lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
          <h2
            id="limitations-heading"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            7. 가정과 한계
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            실험 결과 해석 시 반드시 고려해야 할 전제 조건입니다.
          </p>
        </div>

        <ol className="mt-4 space-y-4">
          {LIMITATIONS.map((item, idx) => (
            <li key={item.title} className="text-sm">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                0{idx + 1}. {item.title}
              </div>
              <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                {item.body}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
