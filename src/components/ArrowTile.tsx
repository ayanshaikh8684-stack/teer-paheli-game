import type { CSSProperties } from 'react';
import type { ArrowData, Direction } from '../types';

interface ArrowTileProps {
  arrow: ArrowData;
  isShaking: boolean;
  isBlocker: boolean;
  isHinted: boolean;
  onTap: (arrow: ArrowData) => void;
  exitDistancePx: number;
}

const DIRECTION_STYLES: Record<
  Direction,
  {
    face: string;
    hover: string;
    shadow: string;
    rotation: number;
    label: string;
    exitTransform: (dist: number) => string;
    shakeClass: string;
  }
> = {
  up: {
    face: 'bg-gradient-to-b from-[#FF5C77] to-[#E11D48]',
    hover: 'hover:brightness-105',
    shadow: '0 4px 0 #9F1239, 0 8px 16px -4px rgba(225, 29, 72, 0.35)',
    rotation: -90,
    label: 'ऊपर तीर',
    exitTransform: (d) => `translate3d(0, -${d}px, 0) scale(0.92)`,
    shakeClass: 'anim-shake-up',
  },
  down: {
    face: 'bg-gradient-to-b from-[#FBBF24] to-[#D97706]',
    hover: 'hover:brightness-105',
    shadow: '0 4px 0 #92400E, 0 8px 16px -4px rgba(217, 119, 6, 0.35)',
    rotation: 90,
    label: 'नीचे तीर',
    exitTransform: (d) => `translate3d(0, ${d}px, 0) scale(0.92)`,
    shakeClass: 'anim-shake-down',
  },
  left: {
    face: 'bg-gradient-to-b from-[#2DD4BF] to-[#059669]',
    hover: 'hover:brightness-105',
    shadow: '0 4px 0 #065F46, 0 8px 16px -4px rgba(5, 150, 105, 0.35)',
    rotation: 180,
    label: 'बाएँ तीर',
    exitTransform: (d) => `translate3d(-${d}px, 0, 0) scale(0.92)`,
    shakeClass: 'anim-shake-left',
  },
  right: {
    face: 'bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8]',
    hover: 'hover:brightness-105',
    shadow: '0 4px 0 #1E3A8A, 0 8px 16px -4px rgba(29, 78, 216, 0.38)',
    rotation: 0,
    label: 'दाएँ तीर',
    exitTransform: (d) => `translate3d(${d}px, 0, 0) scale(0.92)`,
    shakeClass: 'anim-shake-right',
  },
};

export function ArrowTile({
  arrow,
  isShaking,
  isBlocker,
  isHinted,
  onTap,
  exitDistancePx,
}: ArrowTileProps) {
  if (arrow.status === 'gone') return null;

  const styleMeta = DIRECTION_STYLES[arrow.dir];
  const isExiting = arrow.status === 'exiting';

  const inlineStyle: CSSProperties = {
    boxShadow: styleMeta.shadow,
    animationDelay: !isExiting && !isShaking ? `${arrow.enterDelay}ms` : undefined,
    transform: isExiting ? styleMeta.exitTransform(exitDistancePx) : undefined,
    opacity: isExiting ? 0 : 1,
    transition: isExiting
      ? 'transform 430ms cubic-bezier(0.32, 0.04, 0.22, 1), opacity 380ms ease-in 90ms'
      : 'filter 140ms ease, transform 120ms ease',
    zIndex: isExiting ? 40 : isHinted ? 25 : isBlocker ? 20 : 10,
  };

  return (
    <button
      type="button"
      aria-label={styleMeta.label}
      disabled={isExiting}
      onClick={() => onTap(arrow)}
      style={inlineStyle}
      className={[
        'group relative w-full h-full rounded-[22%] flex items-center justify-center',
        'cursor-pointer select-none focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-300',
        'active:translate-y-[2px]',
        styleMeta.face,
        !isExiting ? styleMeta.hover : 'pointer-events-none',
        !isExiting && !isShaking && !isBlocker && !isHinted ? 'anim-enter' : '',
        isShaking ? styleMeta.shakeClass : '',
        isBlocker ? 'anim-blocker ring-4 ring-rose-400' : '',
        isHinted ? 'anim-hint' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Subtle glossy top rim highlight */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[10%] top-[6%] h-[28%] rounded-full bg-white/30"
      />

      {/* Crisp directional vector arrow */}
      <svg
        viewBox="0 0 48 48"
        className="relative w-[64%] h-[64%] drop-shadow-[0_2px_1px_rgba(0,0,0,0.2)] transition-transform duration-150 group-active:scale-90"
        style={{ transform: `rotate(${styleMeta.rotation}deg)` }}
        aria-hidden="true"
      >
        <path
          d="M9 24H37M25 11L38 24L25 37"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
