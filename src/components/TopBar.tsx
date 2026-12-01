import { Moon, Sun } from 'lucide-react';

interface TopBarProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export function TopBar({ theme, onToggleTheme }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <a
          href="#top"
          className="whitespace-nowrap shrink-0 text-base font-bold tracking-tight text-slate-900 dark:text-slate-100"
        >
          고독사 감지 가상 실험실
        </a>

        <nav
          aria-label="섹션 이동"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
        >
          <a
            href="#settings"
            className="whitespace-nowrap shrink-0 hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-white"
          >
            실험 설정
          </a>
          <a
            href="#results"
            className="whitespace-nowrap shrink-0 hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-white"
          >
            결과 비교
          </a>
          <a
            href="#timeline"
            className="whitespace-nowrap shrink-0 hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-white"
          >
            가구 타임라인
          </a>
          <a
            href="#care-workflow"
            className="whitespace-nowrap shrink-0 hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-white"
          >
            대응·사생활
          </a>
          <a
            href="#report"
            className="whitespace-nowrap shrink-0 hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-white"
          >
            보고서·한계
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                <span>라이트 모드</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>다크 모드</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
