import { describe, it, expect } from 'vitest';
import { pdfContentHash, renderEntry, type EntryParams } from '../scripts/pdf/entry.ts';

const base: EntryParams = {
  format: 'small',
  title: 'HTTP',
  summary: 'A summary.',
  url: 'https://sokurenko.dev/foundations/http/',
  topicVersion: '1.1',
  lastVerified: '2026-12-01',
  stale: false,
  staleAge: '',
  videoLine: '',
  bodyPath: '/.pdf-cache/body/http.md',
};

const hash = (params: EntryParams, rest: Partial<Parameters<typeof pdfContentHash>[0]> = {}) =>
  pdfContentHash({ entry: renderEntry(params), body: 'body', template: 'tpl', formatConfig: 'fmt', ...rest });

describe('PDF cache key', () => {
  it('is stable when nothing changed', () => {
    expect(hash({ ...base })).toBe(hash({ ...base }));
  });

  // The regression: the title comes from the page frontmatter, outside the
  // `cheatsheet` block the key used to hash, so a retitle was served stale.
  // Checking every parameter keeps the next one from repeating it.
  const changed: EntryParams = {
    format: 'large',
    title: 'HTTP and Web Caching',
    summary: 'Another summary.',
    url: 'https://sokurenko.dev/foundations/http-caching/',
    topicVersion: '2',
    lastVerified: '2026-12-02',
    stale: true,
    staleAge: '7 months',
    videoLine: 'Video walkthrough',
    bodyPath: '/.pdf-cache/body/http-caching.md',
  };
  it.each(Object.keys(changed) as (keyof EntryParams)[])('changes when %s changes', (key) => {
    expect(hash({ ...base, [key]: changed[key] })).not.toBe(hash(base));
  });

  it.each(['body', 'template', 'formatConfig'] as const)('changes when the %s changes', (key) => {
    expect(hash(base, { [key]: 'edited' })).not.toBe(hash(base));
  });
});

describe('renderEntry', () => {
  it('escapes quotes and backslashes in frontmatter text', () => {
    expect(renderEntry({ ...base, title: 'A "B" \\ C' })).toContain('title: "A \\"B\\" \\\\ C"');
  });
});
