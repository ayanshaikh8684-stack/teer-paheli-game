import { Grid3X3, HeartCrack, RotateCcw } from 'lucide-react';

interface GameOverModalProps {
  level: number;
  remainingArrows: number;
  totalScore: number;
  onRetry: () => void;
  onOpenLevels: () => void;
}

export function GameOverModal({
  level,
  remainingArrows,
  totalScore,
  onRetry,
  onOpenLevels,
}: GameOverModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-slate-900/45 backdrop-blur-sm anim-fade">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="दिल ख़त्म हो गए"
        className="w-full max-w-sm rounded-[32px] bg-white p-7 text-center shadow-[0_24px_60px_-12px_rgba(15,23,42,0.35)] anim-modal"
      >
        <div className="mx-auto w-20 h-20 rounded-full bg-rose-50 flex items-center justify-center mb-4">
          <HeartCrack size={42} className="text-rose-500" strokeWidth={2} />
        </div>

        <h2 className="font-display text-3xl font-extrabold text-slate-900">
          दिल ख़त्म हो गए!
        </h2>
        <p className="text-sm font-medium text-slate-500 mt-1.5">
          कोई बात नहीं — ध्यान से फिर कोशिश करें।
        </p>

        <div className="mt-6 bg-slate-50 rounded-2xl px-5 py-4 flex items-center justify-around text-center">
          <div>
            <div className="text-xs font-medium text-slate-500">स्तर</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 tabular-nums">
              {level}
            </div>
          </div>
          <div className="w-px h-9 bg-slate-200" />
          <div>
            <div className="text-xs font-medium text-slate-500">बचे तीर</div>
            <div className="font-display text-2xl font-extrabold text-rose-500 tabular-nums">
              {remainingArrows}
            </div>
          </div>
          <div className="w-px h-9 bg-slate-200" />
          <div>
            <div className="text-xs font-medium text-slate-500">स्कोर</div>
            <div className="font-display text-2xl font-extrabold text-blue-600 tabular-nums">
              {totalScore}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="w-full min-h-[54px] rounded-2xl bg-gradient-to-b from-rose-500 to-rose-600 text-white font-display text-lg font-bold shadow-[0_5px_0_#BE123C,0_12px_20px_-6px_rgba(225,29,72,0.45)] hover:brightness-105 active:translate-y-[3px] active:shadow-[0_2px_0_#BE123C] transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw size={20} strokeWidth={2.5} />
            <span>फिर से खेलें</span>
          </button>
          <button
            type="button"
            onClick={onOpenLevels}
            className="w-full min-h-[48px] rounded-2xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 font-bold text-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Grid3X3 size={17} strokeWidth={2.3} />
            <span>स्तर चुनें</span>
          </button>
        </div>
      </div>
    </div>
  );
}
