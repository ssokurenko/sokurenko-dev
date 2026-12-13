/**
 * Pure helpers for the hero word-search board (WordHunt.astro). Shared by
 * the server render (static first frame) and the client script (animation),
 * and unit-tested in tests/word-hunt.test.ts. No DOM access here.
 */

export const GRID = 8;
export const MIN_WORD = 3;

export type Dir = 'across' | 'down';
export interface Placement {
  dir: Dir;
  row: number;
  col: number;
  /** Flat cell indices (row * GRID + col), in reading order. */
  cells: number[];
}

/** Deterministic PRNG so the server-rendered frame is stable per build. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Throws with a readable message if a word can't live on the board. */
export function assertWord(word: string): string {
  const w = word.toUpperCase();
  if (!/^[A-Z]+$/.test(w)) {
    throw new Error(`hero word "${word}": letters A–Z only`);
  }
  if (w.length < MIN_WORD || w.length > GRID) {
    throw new Error(
      `hero word "${word}": must be ${MIN_WORD}–${GRID} letters`,
    );
  }
  return w;
}

export function cellsFor(
  dir: Dir,
  row: number,
  col: number,
  len: number,
): number[] {
  return Array.from({ length: len }, (_, i) =>
    dir === 'across' ? row * GRID + col + i : (row + i) * GRID + col,
  );
}

/**
 * A random fitting placement. `avoid` is the previous placement: the next
 * word prefers a different line so consecutive words don't stack up.
 */
export function place(
  len: number,
  rand: () => number,
  avoid?: Placement,
): Placement {
  const options: Placement[] = [];
  for (const dir of ['across', 'down'] as const) {
    for (let row = 0; row < GRID; row++) {
      for (let col = 0; col < GRID; col++) {
        const fits =
          dir === 'across' ? col + len <= GRID : row + len <= GRID;
        if (!fits) continue;
        options.push({ dir, row, col, cells: cellsFor(dir, row, col, len) });
      }
    }
  }
  const fresh = avoid
    ? options.filter((p) =>
        p.dir === avoid.dir
          ? p.dir === 'across'
            ? p.row !== avoid.row
            : p.col !== avoid.col
          : true,
      )
    : options;
  const pool = fresh.length ? fresh : options;
  return pool[Math.floor(rand() * pool.length)];
}

/**
 * Noise letters. Weighted toward common English letters so the board reads
 * like text rather than line noise, which makes the real word the one thing
 * that "clicks" — uniform A–Z is full of Q/X/Z and looks fake.
 */
const NOISE = 'EEEEAAAOOIINNSSTTRRLLCDUMHPGYBKFWVJXZQ';
export function noiseLetter(rand: () => number, bias = ''): string {
  // A third of the time draw from the target word itself: near-miss decoys
  // ("REA", "PYT…") build anticipation before the word resolves.
  if (bias && rand() < 0.33) {
    return bias[Math.floor(rand() * bias.length)];
  }
  return NOISE[Math.floor(rand() * NOISE.length)];
}
