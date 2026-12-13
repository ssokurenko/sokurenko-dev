import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HERO_WORDS } from '../src/config/hero-words';
import {
  GRID,
  assertWord,
  mulberry32,
  place,
} from '../src/components/home/word-hunt';

describe('hero word list', () => {
  it.each(HERO_WORDS)('$word fits the board', ({ word }) => {
    expect(() => assertWord(word)).not.toThrow();
  });

  it.each(HERO_WORDS)('$word links to an existing sheet', ({ sheet }) => {
    expect(existsSync(`src/content/docs/${sheet}.md`)).toBe(true);
  });

  it('has no duplicates', () => {
    const words = HERO_WORDS.map((h) => h.word.toUpperCase());
    expect(new Set(words).size).toBe(words.length);
  });
});

describe('word-hunt helpers', () => {
  it('rejects words that cannot fit', () => {
    expect(() => assertWord('kubernetes')).toThrow();
    expect(() => assertWord('uv')).toThrow();
    expect(() => assertWord('c#')).toThrow();
  });

  it('always places words inside one row or column', () => {
    const rand = mulberry32(1);
    let prev;
    for (let n = 0; n < 500; n++) {
      const len = 3 + (n % (GRID - 2));
      const p = place(len, rand, prev);
      expect(p.cells).toHaveLength(len);
      const rows = new Set(p.cells.map((c) => Math.floor(c / GRID)));
      const cols = new Set(p.cells.map((c) => c % GRID));
      if (p.dir === 'across') expect(rows.size).toBe(1);
      else expect(cols.size).toBe(1);
      expect(Math.max(...p.cells)).toBeLessThan(GRID * GRID);
      prev = p;
    }
  });
});
