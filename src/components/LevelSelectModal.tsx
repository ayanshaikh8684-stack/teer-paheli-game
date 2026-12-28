import { Lock, Star, X } from 'lucide-react';
import { PRESET_LEVEL_COUNT } from '../levels';

interface LevelSelectModalProps {
  currentLevel: number;
  highestUnlocked: number;
  starsByLevel: Record<number, number>;
  onSelectLevel: (level: number) => void;
  onClose: () => void;
}

export function LevelSelectModal({
  currentLevel,
  highestUnlocked,
  starsByLevel,
  onSelectLevel,
  onClose,
}: LevelSelectModalProps) {
  const totalVisible = Math.max(PRESET_LEVEL_COUNT, highestUnlocked + 4);
  const levels = Array.from({ length: totalVisible }, (_, i) => i + 1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-slate-900/45 backdrop-blur-sm anim-fade"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="स्तर चुनें"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[82dvh] flex flex-col rounded-t-[32px] sm:rounded-[32px] bg-white shadow-[0_24px_60px_-12px_rgba(15,23,42,0.35)] anim-modal overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-slate-900">
              स्तर चुनें
            </h2>
            <p className="text-xs font-medium text-slate-500">
              खुले हुए स्तर: {highestUnlocked}
            </p>
          </div>
          <button
            type="button"
            aria-label="बंद करें"
            onClick={onClose}
            className="w-11 h-11 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer transition-colors"
          >
            <X size={20} strokeWidth={2.5} />
          </button>
        </div>

        {/* Scrollable grid */}
        <div className="p-5 overflow-y-auto grid grid-cols-4 gap-3">
          {levels.map((lvl) => {
            const unlocked = lvl <= highestUnlocked;
            const stars = starsByLevel[lvl] ?? 0;
            const isCurrent = lvl === currentLevel;

            return (
              <button
                key={lvl}
                type="button"
                disabled={!unlocked}
                onClick={() => onSelectLevel(lvl)}
                className={[
                  'relative min-h-[68px] rounded-2xl flex flex-col items-center justify-center gap-1 transition-all tabular-nums',
                  unlocked
                    ? isCurrent
                      ? 'bg-blue-600 text-white shadow-[0_4px_0_#1E3A8A] cursor-pointer hover:brightness-105'
                      : 'bg-slate-50 text-slate-900 shadow-[0_3px_0_#CBD5E1] cursor-pointer hover:bg-blue-50'
                    : 'bg-slate-100/70 text-slate-400 cursor-not-allowed',
                ].join(' ')}
              >
                {unlocked ? (
                  <>
                    <span className="font-display text-xl font-extrabold leading-none">
                      {lvl}
                    </span>
                    <div className="flex items-center gap-0.5" aria-hidden="true">
                      {[0, 1, 2].map((i) => (
                        <Star
                          key={i}
                          size={11}
                          strokeWidth={2}
                          className={
                            i < stars
                              ? 'fill-amber-400 text-amber-400'
                              : isCurrent
                                ? 'fill-white/30 text-white/30'
                                : 'fill-slate-200 text-slate-300'
                          }
                        />
                      ))}
                    </div>
                  </>
                ) : (
                  <Lock size={18} strokeWidth={2.2} />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
