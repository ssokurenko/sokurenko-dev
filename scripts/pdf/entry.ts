import { createHash } from 'node:crypto';

/** Every value the template receives for one sheet in one format. */
export interface EntryParams {
  format: 'small' | 'large';
  title: string;
  summary: string;
  url: string;
  /** Empty when there is no version to pin — the template drops the segment. */
  topicVersion: string;
  lastVerified: string;
  stale: boolean;
  staleAge: string;
  videoLine: string;
  /** Root-relative (leading `/`), as `typst compile --root` expects. */
  bodyPath: string;
}

/** The generated `.typ` file that `typst compile` is run on. */
export function renderEntry(p: EntryParams): string {
  return [
    `#import "/typst/cheatsheet.typ": cheatsheet`,
    `#import "/typst/formats/kindle-${p.format}.typ": format`,
    '#cheatsheet(',
    '  format: format,',
    `  title: ${JSON.stringify(p.title)},`,
    `  summary: ${JSON.stringify(p.summary)},`,
    `  url: ${JSON.stringify(p.url)},`,
    `  topic-version: ${JSON.stringify(p.topicVersion)},`,
    `  last-verified: ${JSON.stringify(p.lastVerified)},`,
    `  stale: ${p.stale},`,
    `  stale-age: ${JSON.stringify(p.staleAge)},`,
    `  video-line: ${JSON.stringify(p.videoLine)},`,
    `  body-path: ${JSON.stringify(p.bodyPath)},`,
    ')',
  ].join('\n');
}

/**
 * Cache key for one PDF. It hashes the entry file itself rather than a
 * hand-kept list of the values in it: that list went stale every time the
 * template gained a parameter, and it never held the page title, so a
 * retitled sheet kept its old cover. Hashing the entry also covers
 * `staleAge`, which changes with the calendar and not with the source.
 * Add an input here only if it reaches the PDF without passing through the
 * entry, the body, the template or the format config.
 */
export function pdfContentHash(inputs: {
  entry: string;
  body: string;
  template: string;
  formatConfig: string;
}): string {
  return createHash('sha256')
    .update([inputs.entry, inputs.body, inputs.template, inputs.formatConfig, 'typst:0.15.x'].join('\n---\n'))
    .digest('hex');
}
