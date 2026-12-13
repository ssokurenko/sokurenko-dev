/**
 * Words the home-page hero puzzle (WordHunt.astro) "finds", in the order it
 * finds them. Add or remove a line to change the rotation — nothing else
 * needs touching.
 *
 * - `word`  — what appears on the board: 3–8 letters A–Z (the board is
 *             8×8 and words run across or down only). Case is ignored.
 * - `sheet` — the cheat sheet the highlighted word links to, as its content
 *             id (`<section>/<slug>`, i.e. the path under src/content/docs/
 *             without `.md`). The build fails if that sheet does not exist,
 *             so a renamed or deleted sheet can never leave a dead link here.
 *
 * The first entry is also the word shown pre-highlighted in the static,
 * server-rendered board (no-JS and reduced-motion visitors see only that).
 */
export const HERO_WORDS: { word: string; sheet: string }[] = [
  { word: 'react', sheet: 'frontend/react' },
  { word: 'python', sheet: 'languages/python' },
  { word: 'pytest', sheet: 'tooling/pytest' },
  { word: 'docker', sheet: 'tooling/docker' },
  { word: 'rust', sheet: 'languages/rust' },
  { word: 'astro', sheet: 'frontend/astro' },
  { word: 'graphql', sheet: 'backend/graphql' },
  { word: 'redis', sheet: 'data/redis' },
  { word: 'tailwind', sheet: 'frontend/tailwind' },
  { word: 'git', sheet: 'tooling/git' },
  { word: 'fastapi', sheet: 'backend/fastapi' },
  { word: 'kafka', sheet: 'data/kafka' },
  { word: 'vitest', sheet: 'tooling/vitest' },
  { word: 'angular', sheet: 'frontend/angular' },
  { word: 'sql', sheet: 'languages/sql' },
  { word: 'nextjs', sheet: 'frontend/nextjs' },
  { word: 'zustand', sheet: 'frontend/zustand' },
  { word: 'regex', sheet: 'languages/regex' },
  { word: 'express', sheet: 'backend/express' },
  { word: 'csharp', sheet: 'languages/csharp' },
  { word: 'postgres', sheet: 'data/postgresql' },
  { word: 'nodejs', sheet: 'backend/nodejs' },
  { word: 'redux', sheet: 'frontend/redux' },
  { word: 'zod', sheet: 'backend/zod' },
];
