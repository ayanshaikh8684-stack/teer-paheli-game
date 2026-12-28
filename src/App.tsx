import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Grid3X3,
  Heart,
  Home,
  Lightbulb,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundEngine } from './audio';
import { ArrowTile } from './components/ArrowTile';
import { GameOverModal } from './components/GameOverModal';
import { LevelCompleteModal } from './components/LevelCompleteModal';
import { LevelSelectModal } from './components/LevelSelectModal';
import { findBlocker, getLevelConfig } from './levels';
import type {
  ArrowData,
  ConfettiPiece,
  FloatingScore,
  GamePhase,
  LevelConfig,
  SaveData,
} from './types';

const MAX_HEARTS = 3;
const MAX_HINTS_PER_LEVEL = 2;
const STORAGE_KEY = 'teer-paheli-save-v1';

const CONFETTI_COLORS = [
  '#F43F5E',
  '#F59E0B',
  '#10B981',
  '#2563EB',
  '#EC4899',
  '#06B6D4',
  '#FACC15',
];

function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      return {
        highestUnlocked:
          typeof parsed.highestUnlocked === 'number' && parsed.highestUnlocked >= 1
            ? Math.floor(parsed.highestUnlocked)
            : 1,
        bestScore: typeof parsed.bestScore === 'number' ? Math.max(0, parsed.bestScore) : 0,
        starsByLevel:
          parsed.starsByLevel && typeof parsed.starsByLevel === 'object'
            ? parsed.starsByLevel
            : {},
        soundEnabled: parsed.soundEnabled !== false,
      };
    }
  } catch {
    // Ignore storage access errors
  }
  return {
    highestUnlocked: 1,
    bestScore: 0,
    starsByLevel: {},
    soundEnabled: true,
  };
}

function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota or privacy mode errors
  }
}

function buildArrowsForLevel(config: LevelConfig): ArrowData[] {
  return config.arrows.map((item, idx) => ({
    id: `${config.level}-${item.row}-${item.col}-${idx}`,
    row: item.row,
    col: item.col,
    dir: item.dir,
    status: 'idle',
    enterDelay: Math.min(idx * 22, 340),
  }));
}

function createConfettiBurst(): ConfettiPiece[] {
  return Array.from({ length: 42 }, (_, i) => ({
    id: i,
    left: Math.random() * 100,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    size: 7 + Math.random() * 7,
    duration: 1.9 + Math.random() * 1.4,
    delay: Math.random() * 0.45,
    drift: (Math.random() - 0.5) * 140,
    spin: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540),
    isCircle: i % 3 === 0,
  }));
}

export default function App() {
  const [saveData, setSaveData] = useState<SaveData>(() => {
    const initial = loadSaveData();
    soundEngine.setEnabled(initial.soundEnabled);
    return initial;
  });

  const [phase, setPhase] = useState<GamePhase>('TITLE');
  const [levelNum, setLevelNum] = useState<number>(() => saveData.highestUnlocked);
  const [levelConfig, setLevelConfig] = useState<LevelConfig>(() =>
    getLevelConfig(saveData.highestUnlocked),
  );
  const [arrows, setArrows] = useState<ArrowData[]>(() =>
    buildArrowsForLevel(getLevelConfig(saveData.highestUnlocked)),
  );
  const [hearts, setHearts] = useState<number>(MAX_HEARTS);
  const [heartAnimTick, setHeartAnimTick] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [scoreAtLevelStart, setScoreAtLevelStart] = useState<number>(0);
  const [levelPoints, setLevelPoints] = useState<number>(0);
  const [heartBonus, setHeartBonus] = useState<number>(0);
  const [earnedStars, setEarnedStars] = useState<number>(3);
  const [hintsLeft, setHintsLeft] = useState<number>(MAX_HINTS_PER_LEVEL);
  const [hintedId, setHintedId] = useState<string | null>(null);
  const [shakingId, setShakingId] = useState<string | null>(null);
  const [blockerId, setBlockerId] = useState<string | null>(null);
  const [floatingScores, setFloatingScores] = useState<FloatingScore[]>([]);
  const [confetti, setConfetti] = useState<ConfettiPiece[]>([]);
  const [showLevelSelect, setShowLevelSelect] = useState<boolean>(false);
  const [streak, setStreak] = useState<number>(0);

  // Refs for race-free rapid tapping and timer cleanup
  const arrowsRef = useRef<ArrowData[]>(arrows);
  const heartsRef = useRef<number>(hearts);
  const phaseRef = useRef<GamePhase>(phase);
  const streakRef = useRef<number>(streak);
  const levelPointsRef = useRef<number>(levelPoints);
  const scoreRef = useRef<number>(score);
  const scoreIdRef = useRef<number>(0);
  const timersRef = useRef<number[]>([]);
  const boardWrapRef = useRef<HTMLDivElement | null>(null);
  const [exitDistancePx, setExitDistancePx] = useState<number>(480);

  useEffect(() => {
    arrowsRef.current = arrows;
  }, [arrows]);
  useEffect(() => {
    heartsRef.current = hearts;
  }, [hearts]);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    streakRef.current = streak;
  }, [streak]);
  useEffect(() => {
    levelPointsRef.current = levelPoints;
  }, [levelPoints]);
  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => clearAllTimers, [clearAllTimers]);

  // Measure viewport so exiting arrows slide cleanly past the screen edges
  useEffect(() => {
    const updateDist = () => {
      setExitDistancePx(Math.max(window.innerWidth, window.innerHeight) * 0.72 + 120);
    };
    updateDist();
    window.addEventListener('resize', updateDist);
    return () => window.removeEventListener('resize', updateDist);
  }, []);

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSaveData((prev) => {
      const next = updater(prev);
      persistSaveData(next);
      return next;
    });
  }, []);

  const startLevel = useCallback(
    (targetLevel: number, baseScore: number) => {
      clearAllTimers();
      const config = getLevelConfig(targetLevel);
      const freshArrows = buildArrowsForLevel(config);

      setLevelNum(targetLevel);
      setLevelConfig(config);
      setArrows(freshArrows);
      arrowsRef.current = freshArrows;

      setHearts(MAX_HEARTS);
      heartsRef.current = MAX_HEARTS;

      setScore(baseScore);
      scoreRef.current = baseScore;
      setScoreAtLevelStart(baseScore);

      setLevelPoints(0);
      levelPointsRef.current = 0;
      setHeartBonus(0);

      setStreak(0);
      streakRef.current = 0;

      setHintsLeft(MAX_HINTS_PER_LEVEL);
      setHintedId(null);
      setShakingId(null);
      setBlockerId(null);
      setFloatingScores([]);
      setConfetti([]);
      setShowLevelSelect(false);

      setPhase('PLAYING');
      phaseRef.current = 'PLAYING';
    },
    [clearAllTimers],
  );

  const toggleSound = useCallback(() => {
    setSaveData((prev) => {
      const nextEnabled = !prev.soundEnabled;
      soundEngine.setEnabled(nextEnabled);
      if (nextEnabled) {
        soundEngine.playClick();
      }
      const next = { ...prev, soundEnabled: nextEnabled };
      persistSaveData(next);
      return next;
    });
  }, []);

  const triggerLevelComplete = useCallback(
    (completedLevel: number, remainingHearts: number, earnedPts: number) => {
      const stars = remainingHearts >= 3 ? 3 : remainingHearts === 2 ? 2 : 1;
      const bonus = remainingHearts * 30;
      const finalScore = scoreRef.current + bonus;

      setEarnedStars(stars);
      setHeartBonus(bonus);
      setScore(finalScore);
      scoreRef.current = finalScore;

      updateSave((prev) => ({
        ...prev,
        highestUnlocked: Math.max(prev.highestUnlocked, completedLevel + 1),
        bestScore: Math.max(prev.bestScore, finalScore),
        starsByLevel: {
          ...prev.starsByLevel,
          [completedLevel]: Math.max(prev.starsByLevel[completedLevel] ?? 0, stars),
        },
      }));

      setPhase('LEVEL_COMPLETE');
      phaseRef.current = 'LEVEL_COMPLETE';
      setConfetti(createConfettiBurst());
      soundEngine.playVictory();

      for (let i = 0; i < stars; i++) {
        scheduleTimer(() => soundEngine.playStar(i), 200 + i * 170);
      }

      // Keep earnedPts referenced cleanly
      void earnedPts;
    },
    [scheduleTimer, updateSave],
  );

  const handleArrowTap = useCallback(
    (tapped: ArrowData) => {
      if (phaseRef.current !== 'PLAYING') return;

      const currentArrows = arrowsRef.current;
      const liveArrow = currentArrows.find((a) => a.id === tapped.id);
      if (!liveArrow || liveArrow.status !== 'idle') return;

      const hitId = findBlocker(
        liveArrow,
        currentArrows,
        levelConfig.rows,
        levelConfig.cols,
      );

      if (hitId === null) {
        // Clear path! Slide out with combo points + pop sound
        const nextStreak = streakRef.current + 1;
        streakRef.current = nextStreak;
        setStreak(nextStreak);

        const comboExtra = nextStreak >= 2 ? Math.min(nextStreak - 1, 5) * 5 : 0;
        const pointsGained = 10 + comboExtra;

        const nextLevelPoints = levelPointsRef.current + pointsGained;
        levelPointsRef.current = nextLevelPoints;
        setLevelPoints(nextLevelPoints);

        const nextScore = scoreRef.current + pointsGained;
        scoreRef.current = nextScore;
        setScore(nextScore);

        soundEngine.playPop(nextStreak);

        if (hintedId === liveArrow.id) {
          setHintedId(null);
        }

        // Update arrows synchronously via ref so rapid taps see the opened path immediately
        const updatedArrows = currentArrows.map((a) =>
          a.id === liveArrow.id ? { ...a, status: 'exiting' as const } : a,
        );
        arrowsRef.current = updatedArrows;
        setArrows(updatedArrows);

        // Floating score popup
        const popupId = ++scoreIdRef.current;
        setFloatingScores((prev) => [
          ...prev,
          {
            id: popupId,
            row: liveArrow.row,
            col: liveArrow.col,
            text: comboExtra > 0 ? `+${pointsGained}` : `+10`,
            isBonus: comboExtra > 0,
          },
        ]);
        scheduleTimer(() => {
          setFloatingScores((prev) => prev.filter((p) => p.id !== popupId));
        }, 840);

        // Remove from DOM after slide finishes
        scheduleTimer(() => {
          setArrows((prev) => {
            const next = prev.map((a) =>
              a.id === liveArrow.id ? { ...a, status: 'gone' as const } : a,
            );
            arrowsRef.current = next;
            return next;
          });
        }, 490);

        // Check if all arrows are now cleared
        const stillIdle = updatedArrows.some((a) => a.status === 'idle');
        if (!stillIdle) {
          const capturedHearts = heartsRef.current;
          const capturedPts = nextLevelPoints;
          scheduleTimer(() => {
            triggerLevelComplete(levelNum, capturedHearts, capturedPts);
          }, 420);
        }
      } else {
        // Blocked! Shake arrow, pulse blocking tile, lose a heart
        soundEngine.playBlocked();
        streakRef.current = 0;
        setStreak(0);

        setShakingId(null);
        setBlockerId(null);
        // Trigger restart of shake animation cleanly
        window.requestAnimationFrame(() => {
          setShakingId(liveArrow.id);
          setBlockerId(hitId);
        });
        scheduleTimer(() => {
          setShakingId((cur) => (cur === liveArrow.id ? null : cur));
          setBlockerId((cur) => (cur === hitId ? null : cur));
        }, 460);

        const nextHearts = Math.max(0, heartsRef.current - 1);
        heartsRef.current = nextHearts;
        setHearts(nextHearts);
        setHeartAnimTick((t) => t + 1);

        if (nextHearts === 0) {
          phaseRef.current = 'GAME_OVER';
          scheduleTimer(() => {
            soundEngine.playGameOver();
            setPhase('GAME_OVER');
          }, 420);
        }
      }
    },
    [
      hintedId,
      levelConfig.cols,
      levelConfig.rows,
      levelNum,
      scheduleTimer,
      triggerLevelComplete,
    ],
  );

  const handleUseHint = useCallback(() => {
    if (phaseRef.current !== 'PLAYING' || hintsLeft <= 0) return;

    const currentArrows = arrowsRef.current;
    const clearArrow = currentArrows.find(
      (a) =>
        a.status === 'idle' &&
        findBlocker(a, currentArrows, levelConfig.rows, levelConfig.cols) === null,
    );
    if (!clearArrow) return;

    soundEngine.playHint();
    setHintsLeft((prev) => Math.max(0, prev - 1));
    setHintedId(clearArrow.id);
  }, [hintsLeft, levelConfig.cols, levelConfig.rows]);

  const handleRestartLevel = useCallback(() => {
    soundEngine.playClick();
    startLevel(levelNum, scoreAtLevelStart);
  }, [levelNum, scoreAtLevelStart, startLevel]);

  const handleNextLevel = useCallback(() => {
    soundEngine.playClick();
    startLevel(levelNum + 1, scoreRef.current);
  }, [levelNum, startLevel]);

  const handleGoHome = useCallback(() => {
    soundEngine.playClick();
    clearAllTimers();
    setConfetti([]);
    setShowLevelSelect(false);
    setPhase('TITLE');
    phaseRef.current = 'TITLE';
  }, [clearAllTimers]);

  const handleSelectLevel = useCallback(
    (selected: number) => {
      soundEngine.playClick();
      startLevel(selected, 0);
    },
    [startLevel],
  );

  const totalArrows = levelConfig.arrows.length;
  const remainingCount = useMemo(
    () => arrows.filter((a) => a.status === 'idle').length,
    [arrows],
  );
  const clearedCount = totalArrows - remainingCount;
  const progressPct = totalArrows > 0 ? Math.round((clearedCount / totalArrows) * 100) : 0;

  // Responsive board gap scales neatly with grid density
  const cellGapClass =
    levelConfig.cols >= 7
      ? 'gap-1.5 sm:gap-2'
      : levelConfig.cols >= 5
        ? 'gap-2 sm:gap-2.5'
        : 'gap-2.5 sm:gap-3.5';

  const cellPadClass =
    levelConfig.cols >= 7
      ? 'p-2.5 sm:p-3.5'
      : levelConfig.cols >= 5
        ? 'p-3 sm:p-4'
        : 'p-4 sm:p-5';

  const totalStarsEarned = useMemo(
    () => Object.values(saveData.starsByLevel).reduce((sum, s) => sum + s, 0),
    [saveData.starsByLevel],
  );

  // Subtle decorative background arrows on wide desktop screens only
  const decoArrows = (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden opacity-[0.06] hidden md:block"
    >
      <svg
        viewBox="0 0 64 64"
        className="w-24 h-24 text-rose-500 absolute top-16 left-16 -rotate-12"
      >
        <path
          d="M12 32H50M34 14L52 32L34 50"
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <svg
        viewBox="0 0 64 64"
        className="w-28 h-28 text-blue-600 absolute bottom-20 right-20 rotate-12"
      >
        <path
          d="M12 32H50M34 14L52 32L34 50"
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <svg
        viewBox="0 0 64 64"
        className="w-20 h-20 text-emerald-500 absolute bottom-24 left-24 -rotate-90"
      >
        <path
          d="M12 32H50M34 14L52 32L34 50"
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <svg
        viewBox="0 0 64 64"
        className="w-20 h-20 text-amber-500 absolute top-24 right-24 rotate-90"
      >
        <path
          d="M12 32H50M34 14L52 32L34 50"
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );

  // Build lookup map of active arrows by row,col for crisp slot rendering
  const arrowGridMap = useMemo(() => {
    const map = new Map<string, ArrowData[]>();
    for (const a of arrows) {
      if (a.status === 'gone') continue;
      const key = `${a.row},${a.col}`;
      const list = map.get(key) ?? [];
      list.push(a);
      map.set(key, list);
    }
    return map;
  }, [arrows]);

  return (
    <div className="puzzle-canvas-bg relative min-h-[100dvh] w-full flex flex-col items-center overflow-hidden select-none">
      {decoArrows}

      {/* Victory Confetti Layer */}
      {confetti.length > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[60] overflow-hidden"
        >
          {confetti.map((piece) => (
            <span
              key={piece.id}
              className="anim-confetti absolute top-0 block"
              style={
                {
                  left: `${piece.left}%`,
                  width: `${piece.size}px`,
                  height: `${piece.isCircle ? piece.size : piece.size * 0.55}px`,
                  borderRadius: piece.isCircle ? '9999px' : '2px',
                  backgroundColor: piece.color,
                  '--dur': `${piece.duration}s`,
                  '--delay': `${piece.delay}s`,
                  '--drift': `${piece.drift}px`,
                  '--spin': `${piece.spin}deg`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* ---------------- TITLE SCREEN ---------------- */}
      {phase === 'TITLE' && (
        <main className="relative z-10 w-full max-w-md flex-1 flex flex-col items-center justify-between px-6 py-8 sm:py-12">
          {/* Top sound button */}
          <div className="w-full flex items-center justify-between">
            <div className="text-xs font-semibold text-slate-500 tabular-nums">
              {saveData.bestScore > 0 ? (
                <span>
                  सर्वोत्तम: <strong className="text-slate-800">{saveData.bestScore}</strong>
                </span>
              ) : (
                <span>बिना विज्ञापन · ऑफ़लाइन</span>
              )}
            </div>
            <button
              type="button"
              onClick={toggleSound}
              aria-label={saveData.soundEnabled ? 'ध्वनि बंद करें' : 'ध्वनि चालू करें'}
              className="w-11 h-11 rounded-2xl bg-white text-slate-700 shadow-[0_3px_0_#CBD5E1] hover:bg-slate-50 active:translate-y-[2px] flex items-center justify-center cursor-pointer transition-all"
            >
              {saveData.soundEnabled ? (
                <Volume2 size={21} strokeWidth={2.3} />
              ) : (
                <VolumeX size={21} strokeWidth={2.3} className="text-slate-400" />
              )}
            </button>
          </div>

          {/* Hero Emblem & Title */}
          <div className="flex flex-col items-center text-center my-auto py-6">
            {/* Playful 2x2 Tactile Arrow Emblem */}
            <div className="anim-bob mb-7 p-3 rounded-[28px] bg-white shadow-[0_14px_34px_-10px_rgba(37,99,235,0.25),0_6px_0_#DBEAFE] grid grid-cols-2 gap-2.5 w-32 h-32">
              <div className="rounded-xl bg-gradient-to-b from-[#FF5C77] to-[#E11D48] shadow-[0_3px_0_#9F1239] flex items-center justify-center">
                <svg viewBox="0 0 48 48" className="w-7 h-7 -rotate-90" aria-hidden="true">
                  <path
                    d="M9 24H37M25 11L38 24L25 37"
                    fill="none"
                    stroke="#FFF"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div className="rounded-xl bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8] shadow-[0_3px_0_#1E3A8A] flex items-center justify-center">
                <svg viewBox="0 0 48 48" className="w-7 h-7" aria-hidden="true">
                  <path
                    d="M9 24H37M25 11L38 24L25 37"
                    fill="none"
                    stroke="#FFF"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div className="rounded-xl bg-gradient-to-b from-[#2DD4BF] to-[#059669] shadow-[0_3px_0_#065F46] flex items-center justify-center">
                <svg viewBox="0 0 48 48" className="w-7 h-7 rotate-180" aria-hidden="true">
                  <path
                    d="M9 24H37M25 11L38 24L25 37"
                    fill="none"
                    stroke="#FFF"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div className="rounded-xl bg-gradient-to-b from-[#FBBF24] to-[#D97706] shadow-[0_3px_0_#92400E] flex items-center justify-center">
                <svg viewBox="0 0 48 48" className="w-7 h-7 rotate-90" aria-hidden="true">
                  <path
                    d="M9 24H37M25 11L38 24L25 37"
                    fill="none"
                    stroke="#FFF"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>

            <h1 className="font-display text-5xl sm:text-6xl font-extrabold text-slate-900 tracking-tight leading-tight text-balance">
              तीर पहेली
            </h1>
            <p className="mt-2.5 text-base font-medium text-slate-600 max-w-xs leading-relaxed">
              रास्ता साफ़ होने पर तीर टैप करें और सभी तीर बोर्ड से बाहर निकालें
            </p>

            {/* Progress stats for returning players */}
            {(saveData.highestUnlocked > 1 || totalStarsEarned > 0) && (
              <div className="mt-5 flex items-center gap-3 text-sm font-semibold text-slate-600 tabular-nums">
                <span>स्तर {saveData.highestUnlocked}</span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="inline-flex items-center gap-1">
                  <Star size={15} className="fill-amber-400 text-amber-500" />
                  {totalStarsEarned} सितारे
                </span>
              </div>
            )}

            {/* Primary CTA */}
            <div className="mt-8 w-full max-w-xs flex flex-col gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  startLevel(saveData.highestUnlocked, 0);
                }}
                className="w-full min-h-[60px] rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 text-white font-display text-2xl font-bold shadow-[0_6px_0_#1D4ED8,0_16px_28px_-8px_rgba(37,99,235,0.5)] hover:brightness-105 active:translate-y-[4px] active:shadow-[0_2px_0_#1D4ED8] transition-all flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap"
              >
                <Play size={24} className="fill-white" />
                <span>
                  {saveData.highestUnlocked > 1
                    ? `खेल जारी रखें · ${saveData.highestUnlocked}`
                    : 'खेलना शुरू करें'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowLevelSelect(true);
                }}
                className="w-full min-h-[50px] rounded-2xl bg-white text-slate-800 font-bold text-base shadow-[0_4px_0_#CBD5E1] hover:bg-slate-50 active:translate-y-[2px] active:shadow-[0_2px_0_#CBD5E1] transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Grid3X3 size={18} strokeWidth={2.4} className="text-blue-600" />
                <span>स्तर चुनें</span>
              </button>
            </div>
          </div>

          {/* Minimal unboxed 3-step guide */}
          <div className="w-full flex items-center justify-center gap-3 text-xs font-medium text-slate-500">
            <span>तीर टैप करें</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>साफ़ रास्ता खोजें</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="inline-flex items-center gap-1">
              <Heart size={13} className="fill-rose-500 text-rose-500" />
              3 दिल
            </span>
          </div>
        </main>
      )}

      {/* ---------------- ACTIVE PLAY SCREEN ---------------- */}
      {phase !== 'TITLE' && (
        <div className="relative z-10 w-full max-w-lg flex-1 flex flex-col justify-between px-4 sm:px-6 pt-3.5 pb-5 sm:py-6 min-h-[100dvh]">
          {/* Compact Top HUD */}
          <header className="w-full flex items-center justify-between gap-2">
            {/* Home + Level indicator */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={handleGoHome}
                aria-label="मुख्य पृष्ठ"
                className="w-11 h-11 rounded-2xl bg-white text-slate-700 shadow-[0_3px_0_#CBD5E1] hover:bg-slate-50 active:translate-y-[2px] flex items-center justify-center shrink-0 cursor-pointer transition-all"
              >
                <Home size={20} strokeWidth={2.4} />
              </button>
              <div className="leading-tight">
                <div className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                  स्तर {levelNum}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 tabular-nums whitespace-nowrap">
                  {clearedCount}/{totalArrows} साफ़
                </div>
              </div>
            </div>

            {/* Hearts */}
            <div
              className="flex items-center gap-1.5"
              aria-label={`बचे हुए दिल: ${hearts}`}
            >
              {[0, 1, 2].map((i) => {
                const filled = i < hearts;
                const justLost = i === hearts && heartAnimTick > 0;
                return (
                  <Heart
                    key={`${i}-${justLost ? heartAnimTick : 0}`}
                    size={26}
                    strokeWidth={2.2}
                    className={[
                      'transition-colors duration-200',
                      filled
                        ? 'fill-rose-500 text-rose-600 drop-shadow-[0_2px_4px_rgba(225,29,72,0.3)]'
                        : 'fill-slate-200 text-slate-300',
                      justLost ? 'anim-heart-loss' : '',
                    ].join(' ')}
                  />
                );
              })}
            </div>

            {/* Score + Sound */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="text-right leading-tight pr-0.5">
                <div className="text-[10px] font-semibold text-slate-400">
                  स्कोर
                </div>
                <div className="font-display text-xl sm:text-2xl font-extrabold text-blue-600 tabular-nums">
                  {score}
                </div>
              </div>
              <button
                type="button"
                onClick={toggleSound}
                aria-label={saveData.soundEnabled ? 'ध्वनि बंद करें' : 'ध्वनि चालू करें'}
                className="w-11 h-11 rounded-2xl bg-white text-slate-700 shadow-[0_3px_0_#CBD5E1] hover:bg-slate-50 active:translate-y-[2px] flex items-center justify-center cursor-pointer transition-all"
              >
                {saveData.soundEnabled ? (
                  <Volume2 size={20} strokeWidth={2.3} />
                ) : (
                  <VolumeX size={20} strokeWidth={2.3} className="text-slate-400" />
                )}
              </button>
            </div>
          </header>

          {/* Thin Smooth Progress Strip + Combo indicator */}
          <div className="w-full mt-3.5 mb-2 flex flex-col gap-1.5">
            <div className="h-2.5 w-full rounded-full bg-slate-200/80 overflow-hidden p-0.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-blue-500 transition-[width] duration-300 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 h-4 px-0.5">
              <span>
                {remainingCount > 0 ? `बचे तीर: ${remainingCount}` : 'शानदार!'}
              </span>
              {streak >= 2 && phase === 'PLAYING' && (
                <span className="font-bold text-amber-600 tabular-nums anim-fade">
                  लगातार ×{streak}!
                </span>
              )}
            </div>
          </div>

          {/* Central Responsive Puzzle Board */}
          <main
            ref={boardWrapRef}
            className="flex-1 flex items-center justify-center py-2"
          >
            <div
              className={[
                'relative w-full aspect-square max-w-[min(100%,calc(100dvh-235px),440px)]',
                'rounded-[28px] bg-white',
                'shadow-[0_18px_40px_-14px_rgba(15,23,42,0.16),0_6px_0_#DDE6F2]',
                cellPadClass,
              ].join(' ')}
            >
              {/* Grid of cells */}
              <div
                className={`relative w-full h-full grid ${cellGapClass}`}
                style={{
                  gridTemplateColumns: `repeat(${levelConfig.cols}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${levelConfig.rows}, minmax(0, 1fr))`,
                }}
              >
                {Array.from({ length: levelConfig.rows }).map((_, r) =>
                  Array.from({ length: levelConfig.cols }).map((__, c) => {
                    const playable = levelConfig.mask[r]?.[c] ?? true;
                    const cellArrows = arrowGridMap.get(`${r},${c}`) ?? [];
                    const popupHere = floatingScores.filter(
                      (p) => p.row === r && p.col === c,
                    );

                    return (
                      <div
                        key={`${r}-${c}`}
                        className={[
                          'relative w-full h-full rounded-[22%]',
                          playable ? 'bg-[#EEF3FA]' : 'bg-transparent',
                        ].join(' ')}
                      >
                        {cellArrows.map((arrow) => (
                          <div
                            key={arrow.id}
                            className="absolute inset-0"
                          >
                            <ArrowTile
                              arrow={arrow}
                              isShaking={shakingId === arrow.id}
                              isBlocker={blockerId === arrow.id}
                              isHinted={hintedId === arrow.id}
                              onTap={handleArrowTap}
                              exitDistancePx={exitDistancePx}
                            />
                          </div>
                        ))}

                        {/* Floating score popups */}
                        {popupHere.map((popup) => (
                          <span
                            key={popup.id}
                            className={[
                              'anim-score pointer-events-none absolute left-1/2 top-1/2 z-50 font-display font-extrabold whitespace-nowrap drop-shadow-[0_2px_2px_rgba(255,255,255,0.95)]',
                              popup.isBonus
                                ? 'text-xl text-amber-500'
                                : 'text-lg text-emerald-600',
                            ].join(' ')}
                          >
                            {popup.text}
                          </span>
                        ))}
                      </div>
                    );
                  }),
                )}
              </div>
            </div>
          </main>

          {/* Bottom Thumb-Zone Action Controls */}
          <footer className="w-full pt-2 grid grid-cols-3 gap-3">
            <button
              type="button"
              disabled={hintsLeft <= 0 || phase !== 'PLAYING'}
              onClick={handleUseHint}
              className={[
                'min-h-[52px] rounded-2xl font-bold text-sm flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer',
                hintsLeft > 0 && phase === 'PLAYING'
                  ? 'bg-amber-400 text-amber-950 shadow-[0_4px_0_#D97706] hover:brightness-105 active:translate-y-[2px] active:shadow-[0_2px_0_#D97706]'
                  : 'bg-slate-200 text-slate-400 shadow-[0_3px_0_#CBD5E1] cursor-not-allowed',
              ].join(' ')}
            >
              <Lightbulb size={18} strokeWidth={2.5} />
              <span>संकेत</span>
              <span className="font-display font-extrabold tabular-nums">
                ({hintsLeft})
              </span>
            </button>

            <button
              type="button"
              onClick={handleRestartLevel}
              className="min-h-[52px] rounded-2xl bg-white text-slate-800 font-bold text-sm shadow-[0_4px_0_#CBD5E1] hover:bg-slate-50 active:translate-y-[2px] active:shadow-[0_2px_0_#CBD5E1] flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer"
            >
              <RotateCcw size={18} strokeWidth={2.4} className="text-rose-500" />
              <span>दोबारा</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setShowLevelSelect(true);
              }}
              className="min-h-[52px] rounded-2xl bg-white text-slate-800 font-bold text-sm shadow-[0_4px_0_#CBD5E1] hover:bg-slate-50 active:translate-y-[2px] active:shadow-[0_2px_0_#CBD5E1] flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer"
            >
              <Grid3X3 size={18} strokeWidth={2.4} className="text-blue-600" />
              <span>स्तर</span>
            </button>
          </footer>
        </div>
      )}

      {/* ---------------- MODALS ---------------- */}
      {phase === 'LEVEL_COMPLETE' && (
        <LevelCompleteModal
          level={levelNum}
          stars={earnedStars}
          levelPoints={levelPoints}
          heartBonus={heartBonus}
          totalScore={score}
          heartsRemaining={hearts}
          onNextLevel={handleNextLevel}
          onReplay={handleRestartLevel}
        />
      )}

      {phase === 'GAME_OVER' && (
        <GameOverModal
          level={levelNum}
          remainingArrows={remainingCount}
          totalScore={score}
          onRetry={handleRestartLevel}
          onOpenLevels={() => setShowLevelSelect(true)}
        />
      )}

      {showLevelSelect && (
        <LevelSelectModal
          currentLevel={levelNum}
          highestUnlocked={saveData.highestUnlocked}
          starsByLevel={saveData.starsByLevel}
          onSelectLevel={handleSelectLevel}
          onClose={() => {
            soundEngine.playClick();
            setShowLevelSelect(false);
          }}
        />
      )}
    </div>
  );
}
