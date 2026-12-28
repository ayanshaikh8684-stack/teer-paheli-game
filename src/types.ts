export type Direction = 'up' | 'down' | 'left' | 'right';

export type GamePhase = 'TITLE' | 'PLAYING' | 'LEVEL_COMPLETE' | 'GAME_OVER';

export interface ArrowData {
  id: string;
  row: number;
  col: number;
  dir: Direction;
  status: 'idle' | 'exiting' | 'gone';
  enterDelay: number;
}

export interface LevelConfig {
  level: number;
  rows: number;
  cols: number;
  arrows: Array<{ row: number; col: number; dir: Direction }>;
  mask: boolean[][];
}

export interface FloatingScore {
  id: number;
  row: number;
  col: number;
  text: string;
  isBonus: boolean;
}

export interface SaveData {
  highestUnlocked: number;
  bestScore: number;
  starsByLevel: Record<number, number>;
  soundEnabled: boolean;
}

export interface ConfettiPiece {
  id: number;
  left: number;
  color: string;
  size: number;
  duration: number;
  delay: number;
  drift: number;
  spin: number;
  isCircle: boolean;
}
