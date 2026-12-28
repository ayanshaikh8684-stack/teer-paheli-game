import type { ArrowData, Direction, LevelConfig } from './types';

export const DIR_DELTAS: Record<Direction, { dr: number; dc: number }> = {
  up: { dr: -1, dc: 0 },
  down: { dr: 1, dc: 0 },
  left: { dr: 0, dc: -1 },
  right: { dr: 0, dc: 1 },
};

const ALL_DIRS: Direction[] = ['up', 'down', 'left', 'right'];

/** Deterministic PRNG (Mulberry32) so every level number is consistent */
function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeFullMask(rows: number, cols: number): boolean[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => true));
}

function buildMask(rows: number, cols: number, style: number): boolean[][] {
  const mask = makeFullMask(rows, cols);
  if (style === 1 && rows >= 5 && cols >= 5) {
    // Chamfered corners
    mask[0][0] = false;
    mask[0][cols - 1] = false;
    mask[rows - 1][0] = false;
    mask[rows - 1][cols - 1] = false;
  } else if (style === 2 && rows >= 5 && cols >= 5) {
    // Center hole (donut board)
    const mr = Math.floor(rows / 2);
    const mc = Math.floor(cols / 2);
    mask[mr][mc] = false;
    if (rows % 2 === 0) mask[mr - 1][mc] = false;
    if (cols % 2 === 0) mask[mr][mc - 1] = false;
    if (rows % 2 === 0 && cols % 2 === 0) mask[mr - 1][mc - 1] = false;
  } else if (style === 3 && rows >= 5 && cols >= 5) {
    // Diamond-cut corners
    mask[0][0] = false;
    mask[0][cols - 1] = false;
    mask[rows - 1][0] = false;
    mask[rows - 1][cols - 1] = false;
    if (rows >= 6 && cols >= 6) {
      mask[0][1] = false;
      mask[1][0] = false;
      mask[0][cols - 2] = false;
      mask[1][cols - 1] = false;
      mask[rows - 2][0] = false;
      mask[rows - 1][1] = false;
      mask[rows - 2][cols - 1] = false;
      mask[rows - 1][cols - 2] = false;
    }
  }
  return mask;
}

/** Check whether an arrow's ray to the board edge is completely clear */
export function findBlocker(
  arrow: Pick<ArrowData, 'row' | 'col' | 'dir'>,
  activeArrows: Array<Pick<ArrowData, 'id' | 'row' | 'col' | 'status'>>,
  rows: number,
  cols: number,
): string | null {
  const { dr, dc } = DIR_DELTAS[arrow.dir];
  const occupied = new Map<string, string>();
  for (const item of activeArrows) {
    if (item.status === 'idle') {
      occupied.set(`${item.row},${item.col}`, item.id);
    }
  }

  let r = arrow.row + dr;
  let c = arrow.col + dc;
  while (r >= 0 && r < rows && c >= 0 && c < cols) {
    const hitId = occupied.get(`${r},${c}`);
    if (hitId) return hitId;
    r += dr;
    c += dc;
  }
  return null;
}

/** Verify a generated board is 100% solvable by greedy peeling */
function isBoardSolvable(
  arrows: Array<{ row: number; col: number; dir: Direction }>,
  rows: number,
  cols: number,
): boolean {
  const remaining = arrows.map((a, i) => ({ ...a, id: String(i), status: 'idle' as const }));
  while (remaining.length > 0) {
    const clearIndex = remaining.findIndex(
      (a) => findBlocker(a, remaining, rows, cols) === null,
    );
    if (clearIndex === -1) return false;
    remaining.splice(clearIndex, 1);
  }
  return true;
}

/** Count how many existing arrows in the board have their ray passing through (r, c) */
function countBlockedByCell(
  r: number,
  c: number,
  grid: Array<Array<Direction | null>>,
  rows: number,
  cols: number,
): number {
  let count = 0;
  for (const dir of ALL_DIRS) {
    // Walk opposite to `dir` to see if an arrow pointing in `dir` hits (r, c)
    const { dr, dc } = DIR_DELTAS[dir];
    let pr = r - dr;
    let pc = c - dc;
    while (pr >= 0 && pr < rows && pc >= 0 && pc < cols) {
      if (grid[pr][pc] === dir) {
        count += 1;
        break;
      }
      pr -= dr;
      pc -= dc;
    }
  }
  return count;
}

function isRayClearOnGrid(
  r: number,
  c: number,
  dir: Direction,
  grid: Array<Array<Direction | null>>,
  rows: number,
  cols: number,
): boolean {
  const { dr, dc } = DIR_DELTAS[dir];
  let nr = r + dr;
  let nc = c + dc;
  while (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
    if (grid[nr][nc] !== null) return false;
    nr += dr;
    nc += dc;
  }
  return true;
}

/**
 * Reverse-construction generator.
 * Each newly placed arrow is guaranteed to have a clear path past all previously
 * placed arrows, which mathematically guarantees the board is 100% solvable in
 * reverse insertion order — with no deadlocks!
 */
function generateSolvableLevel(
  level: number,
  rows: number,
  cols: number,
  targetCount: number,
  maskStyle: number,
): LevelConfig {
  const rng = createRng(level * 7919 + 2026);
  const mask = buildMask(rows, cols, maskStyle);

  const openCells: Array<{ row: number; col: number }> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (mask[r][c]) openCells.push({ row: r, col: c });
    }
  }

  const desired = Math.min(targetCount, openCells.length);

  // Try a few attempts to get the richest, fullest board
  let bestArrows: Array<{ row: number; col: number; dir: Direction }> = [];

  for (let attempt = 0; attempt < 18; attempt++) {
    const grid: Array<Array<Direction | null>> = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => null),
    );
    const placed: Array<{ row: number; col: number; dir: Direction }> = [];
    const dirCounts: Record<Direction, number> = { up: 0, down: 0, left: 0, right: 0 };

    while (placed.length < desired) {
      const candidates: Array<{
        row: number;
        col: number;
        dir: Direction;
        score: number;
      }> = [];

      for (const cell of openCells) {
        if (grid[cell.row][cell.col] !== null) continue;
        const blocksCount = countBlockedByCell(cell.row, cell.col, grid, rows, cols);

        for (const dir of ALL_DIRS) {
          if (!isRayClearOnGrid(cell.row, cell.col, dir, grid, rows, cols)) continue;

          // Higher score when this arrow actually blocks existing arrows (interesting puzzle!)
          // Plus balance direction diversity and gentle randomness.
          const isInterior =
            cell.row > 0 && cell.row < rows - 1 && cell.col > 0 && cell.col < cols - 1;
          const balanceBonus = 1.6 / (dirCounts[dir] + 1);
          const seedNoise = rng() * 3.2;
          const blockBonus = blocksCount * (level >= 4 ? 2.4 : 1.5);
          const centerBonus = placed.length < desired * 0.45 && isInterior ? 1.8 : 0;

          candidates.push({
            row: cell.row,
            col: cell.col,
            dir,
            score: blockBonus + balanceBonus + centerBonus + seedNoise,
          });
        }
      }

      if (candidates.length === 0) break;

      candidates.sort((a, b) => b.score - a.score);
      // Pick from top few candidates for natural variety
      const poolSize = Math.min(candidates.length, 4);
      const chosen = candidates[Math.floor(rng() * poolSize)];

      grid[chosen.row][chosen.col] = chosen.dir;
      placed.push({ row: chosen.row, col: chosen.col, dir: chosen.dir });
      dirCounts[chosen.dir] += 1;
    }

    if (placed.length > bestArrows.length && isBoardSolvable(placed, rows, cols)) {
      bestArrows = placed;
      if (bestArrows.length === desired) break;
    }
  }

  return {
    level,
    rows,
    cols,
    arrows: bestArrows,
    mask,
  };
}

/** Handcrafted starter levels so Levels 1-3 feel super intuitive and immediately rewarding */
const HANDCRAFTED_LEVELS: Record<number, LevelConfig> = {
  1: {
    level: 1,
    rows: 3,
    cols: 3,
    mask: makeFullMask(3, 3),
    arrows: [
      { row: 0, col: 1, dir: 'up' },
      { row: 1, col: 0, dir: 'right' },
      { row: 1, col: 1, dir: 'up' },
      { row: 1, col: 2, dir: 'right' },
      { row: 2, col: 1, dir: 'down' },
    ],
  },
  2: {
    level: 2,
    rows: 3,
    cols: 3,
    mask: makeFullMask(3, 3),
    arrows: [
      { row: 0, col: 0, dir: 'right' },
      { row: 0, col: 1, dir: 'up' },
      { row: 0, col: 2, dir: 'down' },
      { row: 1, col: 0, dir: 'up' },
      { row: 1, col: 1, dir: 'left' },
      { row: 2, col: 1, dir: 'down' },
      { row: 2, col: 2, dir: 'left' },
    ],
  },
  3: {
    level: 3,
    rows: 4,
    cols: 4,
    mask: makeFullMask(4, 4),
    arrows: [
      { row: 0, col: 1, dir: 'left' },
      { row: 0, col: 2, dir: 'up' },
      { row: 1, col: 0, dir: 'right' },
      { row: 1, col: 1, dir: 'up' },
      { row: 1, col: 2, dir: 'right' },
      { row: 1, col: 3, dir: 'up' },
      { row: 2, col: 0, dir: 'down' },
      { row: 2, col: 1, dir: 'left' },
      { row: 2, col: 2, dir: 'down' },
      { row: 3, col: 1, dir: 'right' },
      { row: 3, col: 2, dir: 'right' },
    ],
  },
};

export function getLevelConfig(level: number): LevelConfig {
  const safeLevel = Math.max(1, Math.floor(level));
  if (HANDCRAFTED_LEVELS[safeLevel]) {
    return HANDCRAFTED_LEVELS[safeLevel];
  }

  // Smooth difficulty curve with growing boards and varied symmetric masks
  if (safeLevel === 4) {
    return generateSolvableLevel(4, 4, 4, 13, 0);
  }
  if (safeLevel === 5) {
    return generateSolvableLevel(5, 4, 4, 15, 0);
  }
  if (safeLevel === 6) {
    return generateSolvableLevel(6, 5, 5, 17, 1);
  }
  if (safeLevel === 7) {
    return generateSolvableLevel(7, 5, 5, 20, 2);
  }
  if (safeLevel === 8) {
    return generateSolvableLevel(8, 5, 5, 22, 0);
  }
  if (safeLevel === 9) {
    return generateSolvableLevel(9, 5, 5, 25, 0);
  }
  if (safeLevel === 10) {
    return generateSolvableLevel(10, 6, 6, 24, 3);
  }
  if (safeLevel === 11) {
    return generateSolvableLevel(11, 6, 6, 28, 1);
  }
  if (safeLevel === 12) {
    return generateSolvableLevel(12, 6, 6, 32, 2);
  }
  if (safeLevel <= 15) {
    const style = (safeLevel - 13) % 3;
    return generateSolvableLevel(safeLevel, 6, 6, 30 + (safeLevel - 12) * 2, style);
  }
  if (safeLevel <= 20) {
    const style = (safeLevel - 16) % 4;
    return generateSolvableLevel(safeLevel, 7, 7, Math.min(46, 34 + (safeLevel - 16) * 3), style);
  }

  // Endless progression beyond level 20
  const gridSize = safeLevel % 3 === 0 ? 8 : 7;
  const maxArrows = gridSize === 8 ? Math.min(58, 46 + (safeLevel % 12)) : 45;
  const style = safeLevel % 4;
  return generateSolvableLevel(safeLevel, gridSize, gridSize, maxArrows, style);
}

export const PRESET_LEVEL_COUNT = 24;
