import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  LIFESTYLE_LABELS,
  SCENARIO_LABELS,
  buildTsvExport,
  formatNumber,
  isCrisisScenario,
} from '../sim/engine';
import { SimulationOutput } from '../sim/types';

interface ResultsTableProps {
  output: SimulationOutput;
}

type Winner = 'a' | 'b' | 'tie' | 'none';

function getBetterLower(
  a: number | null,
  b: number | null,
  preferDetected = false
): Winner {
  if (a === null && b === null) return 'none';
  if (preferDetected) {
    if (a === null && b !== null) return 'b';
    if (b === null && a !== null) return 'a';
  }
  if (a === null || b === null) return 'none';
  if (Math.abs(a - b) < 0.05) return 'tie';
  return a < b ? 'a' : 'b';
}

export function ResultsTable({ output }: ResultsTableProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyTsv = async () => {
    const tsv = buildTsvExport(output);
    try {
      await navigator.clipboard.writeText(tsv);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = tsv;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <section
      id="table"
      aria-labelledby="table-heading"
      className="scroll-mt-20 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <h2
            id="table-heading"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            3. 상세 결과표
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            생활 유형 3종 × 시나리오 5종별 시스템 A·B 성능 비교입니다. 각 지표에서 더 나은 쪽(낮은 값)을 굵게 강조합니다.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyTsv}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              <span>복사됨</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>표 복사(탭 구분)</span>
            </>
          )}
        </button>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[780px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <th scope="col" rowSpan={2} className="py-2.5 pr-3 font-semibold">
                생활 유형
              </th>
              <th scope="col" rowSpan={2} className="py-2.5 px-3 font-semibold">
                시나리오
              </th>
              <th
                scope="colgroup"
                colSpan={2}
                className="border-l border-slate-200 py-1.5 px-3 text-center font-semibold dark:border-slate-800"
              >
                오경보율 (%)
              </th>
              <th
                scope="colgroup"
                colSpan={2}
                className="border-l border-slate-200 py-1.5 px-3 text-center font-semibold dark:border-slate-800"
              >
                미탐지율 (%)
              </th>
              <th
                scope="colgroup"
                colSpan={2}
                className="border-l border-slate-200 py-1.5 px-3 text-center font-semibold dark:border-slate-800"
              >
                평균 탐지 시간 (h)
              </th>
            </tr>
            <tr className="border-b border-slate-200 text-xs dark:border-slate-800">
              <th className="border-l border-slate-200 py-1.5 px-3 text-right font-semibold text-orange-600 dark:border-slate-800 dark:text-orange-400">
                시스템 A
              </th>
              <th className="py-1.5 px-3 text-right font-semibold text-teal-600 dark:text-teal-400">
                시스템 B
              </th>
              <th className="border-l border-slate-200 py-1.5 px-3 text-right font-semibold text-orange-600 dark:border-slate-800 dark:text-orange-400">
                시스템 A
              </th>
              <th className="py-1.5 px-3 text-right font-semibold text-teal-600 dark:text-teal-400">
                시스템 B
              </th>
              <th className="border-l border-slate-200 py-1.5 px-3 text-right font-semibold text-orange-600 dark:border-slate-800 dark:text-orange-400">
                시스템 A
              </th>
              <th className="py-1.5 px-3 text-right font-semibold text-teal-600 dark:text-teal-400">
                시스템 B
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {output.cells.map((cell, idx) => {
              const crisis = isCrisisScenario(cell.scenario);
              const faWinner = getBetterLower(
                cell.a.falseAlarmRate,
                cell.b.falseAlarmRate
              );
              const missWinner = getBetterLower(
                cell.a.missRate,
                cell.b.missRate
              );
              const detWinner = getBetterLower(
                cell.a.meanDetectionTime,
                cell.b.meanDetectionTime,
                crisis
              );
              const showLifestyle = idx % 5 === 0;

              return (
                <tr
                  key={`${cell.lifestyle}-${cell.scenario}`}
                  className={`transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40 ${
                    idx > 0 && showLifestyle
                      ? 'border-t-2 border-slate-200 dark:border-slate-700'
                      : ''
                  }`}
                >
                  <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {showLifestyle ? LIFESTYLE_LABELS[cell.lifestyle] : ''}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {SCENARIO_LABELS[cell.scenario]}
                  </td>

                  {/* False Alarm */}
                  <td
                    className={`border-l border-slate-100 py-2.5 px-3 text-right font-mono-tabular dark:border-slate-800 ${
                      faWinner === 'a'
                        ? 'bg-orange-50/80 font-bold text-orange-700 dark:bg-orange-950/40 dark:text-orange-300'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {faWinner === 'a' && (
                      <span className="mr-1 text-[10px]" aria-label="우수">
                        ★
                      </span>
                    )}
                    {formatNumber(cell.a.falseAlarmRate)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono-tabular ${
                      faWinner === 'b'
                        ? 'bg-teal-50/80 font-bold text-teal-700 dark:bg-teal-950/40 dark:text-teal-300'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {faWinner === 'b' && (
                      <span className="mr-1 text-[10px]" aria-label="우수">
                        ★
                      </span>
                    )}
                    {formatNumber(cell.b.falseAlarmRate)}
                  </td>

                  {/* Miss Rate */}
                  <td
                    className={`border-l border-slate-100 py-2.5 px-3 text-right font-mono-tabular dark:border-slate-800 ${
                      missWinner === 'a'
                        ? 'bg-orange-50/80 font-bold text-orange-700 dark:bg-orange-950/40 dark:text-orange-300'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {missWinner === 'a' && (
                      <span className="mr-1 text-[10px]" aria-label="우수">
                        ★
                      </span>
                    )}
                    {formatNumber(cell.a.missRate)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono-tabular ${
                      missWinner === 'b'
                        ? 'bg-teal-50/80 font-bold text-teal-700 dark:bg-teal-950/40 dark:text-teal-300'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {missWinner === 'b' && (
                      <span className="mr-1 text-[10px]" aria-label="우수">
                        ★
                      </span>
                    )}
                    {formatNumber(cell.b.missRate)}
                  </td>

                  {/* Detection Time */}
                  <td
                    className={`border-l border-slate-100 py-2.5 px-3 text-right font-mono-tabular dark:border-slate-800 ${
                      detWinner === 'a'
                        ? 'bg-orange-50/80 font-bold text-orange-700 dark:bg-orange-950/40 dark:text-orange-300'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {detWinner === 'a' && (
                      <span className="mr-1 text-[10px]" aria-label="우수">
                        ★
                      </span>
                    )}
                    {crisis && cell.a.meanDetectionTime === null
                      ? '미탐지'
                      : formatNumber(cell.a.meanDetectionTime)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono-tabular ${
                      detWinner === 'b'
                        ? 'bg-teal-50/80 font-bold text-teal-700 dark:bg-teal-950/40 dark:text-teal-300'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {detWinner === 'b' && (
                      <span className="mr-1 text-[10px]" aria-label="우수">
                        ★
                      </span>
                    )}
                    {crisis && cell.b.meanDetectionTime === null
                      ? '미탐지'
                      : formatNumber(cell.b.meanDetectionTime)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
