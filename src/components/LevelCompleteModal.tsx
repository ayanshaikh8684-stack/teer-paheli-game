import { ArrowRight, RotateCcw, Star } from 'lucide-react';

interface LevelCompleteModalProps {
  level: number;
  stars: number;
  levelPoints: number;
  heartBonus: number;
  totalScore: number;
  heartsRemaining: number;
  onNextLevel: () => void;
  onReplay: () => void;
}

export function LevelCompleteModal({
  level,
  stars,
  levelPoints,
  heartBonus,
  totalScore,
  heartsRemaining,
  onNextLevel,
  onReplay,
}: LevelCompleteModalProps) {
  const praise =
    stars === 3 ? 'शानदार!' : stars === 2 ? 'बहुत बढ़िया!' : 'शाबाश!';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-slate-900/45 backdrop-blur-sm anim-fade">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="स्तर पूरा हुआ"
        className="w-full max-w-sm rounded-[32px] bg-white p-7 text-center shadow-[0_24px_60px_-12px_rgba(15,23,42,0.35)] anim-modal"
      >
        <p className="font-display text-sm font-bold tracking-wide text-blue-600">
          स्तर {level}
        </p>
        <h2 className="font-display text-3xl font-extrabold text-slate-900 mt-0.5">
          {praise}
        </h2>
        <p className="text-sm font-medium text-slate-500 mt-1">
          स्तर सफलतापूर्वक पूरा हुआ
        </p>

        {/* Animated Stars */}
        <div
          className="flex items-center justify-center gap-3 my-6"
          aria-label={`${stars} में से 3 सितारे`}
        >
          {[0, 1, 2].map((index) => {
            const earned = index < stars;
            const isCenter = index === 1;
            return (
              <div
                key={index}
                className={isCenter ? '-translate-y-2' : ''}
              >
                <Star
                  size={isCenter ? 56 : 44}
                  strokeWidth={2.2}
                  style={{ animationDelay: `${140 + index * 170}ms` }}
                  className={
                    earned
                      ? 'anim-star fill-amber-400 text-amber-500 drop-shadow-[0_6px_12px_rgba(245,158,11,0.4)]'
                      : 'fill-slate-200 text-slate-300'
                  }
                />
              </div>
            );
          })}
        </div>

        {/* Clean Unboxed Score Breakdown */}
        <div className="bg-slate-50 rounded-2xl px-5 py-4 space-y-2.5 text-sm">
          <div className="flex items-center justify-between text-slate-600">
            <span>तीर के अंक</span>
            <span className="font-bold text-slate-900 tabular-nums">
              +{levelPoints}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-600">
            <span>दिल बोनस ({heartsRemaining} × 30)</span>
            <span className="font-bold text-emerald-600 tabular-nums">
              +{heartBonus}
            </span>
          </div>
          <div className="h-px bg-slate-200" />
          <div className="flex items-center justify-between pt-0.5">
            <span className="font-bold text-slate-900">कुल स्कोर</span>
            <span className="font-display text-2xl font-extrabold text-blue-600 tabular-nums">
              {totalScore}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onNextLevel}
            className="w-full min-h-[54px] rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 text-white font-display text-lg font-bold shadow-[0_5px_0_#1D4ED8,0_12px_20px_-6px_rgba(37,99,235,0.45)] hover:brightness-105 active:translate-y-[3px] active:shadow-[0_2px_0_#1D4ED8] transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <span>अगला स्तर</span>
            <ArrowRight size={20} strokeWidth={2.6} />
          </button>
          <button
            type="button"
            onClick={onReplay}
            className="w-full min-h-[48px] rounded-2xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 font-bold text-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw size={17} strokeWidth={2.4} />
            <span>दोबारा खेलें</span>
          </button>
        </div>
      </div>
    </div>
  );
}
