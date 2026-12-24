#!/usr/bin/env tsx
/**
 * Builds both Kindle PDFs for every cheat sheet. See
 * specs/03-pdf-generation.md#build-pipeline and specs/stories/epic-b-pdf.md
 * (B5 orchestrator, B6 manifest, B9 incremental cache — implemented
 * together since they share the same per-sheet loop).
 *
 * Usage:
 *   tsx scripts/pdf/build-pdfs.ts                  build into .pdf-cache/, write the manifest
 *   tsx scripts/pdf/build-pdfs.ts --dev --only ts   build one sheet into public/pdf/, no manifest
 *   tsx scripts/pdf/build-pdfs.ts --force           ignore the incremental cache
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import fg from 'fast-glob';
import matter from 'gray-matter';
import { PDFDocument } from 'pdf-lib';
import { assertTypstInstalled, typstCompile, REPO_ROOT } from './typst-runner.ts';
import { prepareBody } from './prepare-body.ts';
import { pdfContentHash, renderEntry } from './entry.ts';
import {
  cheatsheetSchema,
  hasTopicVersion,
  isStale,
  formatVerificationAge,
  VIDEO_LABEL,
} from '../../src/config/cheatsheet-schema.ts';

const args = process.argv.slice(2);
const FORCE = args.includes('--force');
const DEV = args.includes('--dev');
const onlyIdx = args.indexOf('--only');
const ONLY = onlyIdx !== -1 ? args[onlyIdx + 1] : undefined;
const outIdx = args.indexOf('--out');
const OUT_DIR = path.resolve(REPO_ROOT, outIdx !== -1 ? args[outIdx + 1] : DEV ? 'public/pdf' : '.pdf-cache');

const CONTENT_ROOT = path.join(REPO_ROOT, 'src/content/docs');
const CACHE_DIR = path.join(REPO_ROOT, '.pdf-cache');
const BODY_DIR = path.join(CACHE_DIR, 'body');
const ENTRY_DIR = path.join(CACHE_DIR, 'entry');
const HASHES_PATH = path.join(CACHE_DIR, 'hashes.json');
const MANIFEST_PATH = path.join(REPO_ROOT, 'src/generated/pdf-manifest.json');
const TYPST_TEMPLATE_FILES = [
  'typst/cheatsheet.typ',
  'typst/theme/colors.typ',
  'typst/theme/eink.tmTheme',
];

const FORMATS = ['small', 'large'] as const;
type Format = (typeof FORMATS)[number];

interface ManifestEntry {
  path: string;
  bytes: number;
  pages: number;
  hash: string;
}

function readTemplateFingerprint(): string {
  return TYPST_TEMPLATE_FILES.map((f) => readFileSync(path.join(REPO_ROOT, f), 'utf8')).join('\n---\n');
}

function loadHashes(): Record<string, string> {
  if (!existsSync(HASHES_PATH)) return {};
  return JSON.parse(readFileSync(HASHES_PATH, 'utf8'));
}

function saveHashes(hashes: Record<string, string>) {
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(HASHES_PATH, JSON.stringify(hashes, null, 2));
}

function formatConfigSource(format: Format): string {
  return readFileSync(path.join(REPO_ROOT, `typst/formats/kindle-${format}.typ`), 'utf8');
}

async function countPages(pdfPath: string): Promise<number> {
  const bytes = readFileSync(pdfPath);
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  return doc.getPageCount();
}

async function main() {
  assertTypstInstalled();

  const files = await fg('**/*.md', { cwd: CONTENT_ROOT, absolute: true });
  mkdirSync(BODY_DIR, { recursive: true });
  mkdirSync(ENTRY_DIR, { recursive: true });
  mkdirSync(OUT_DIR, { recursive: true });

  const templateFingerprint = readTemplateFingerprint();
  const hashes = loadHashes();
  const manifest: Record<string, Record<Format, ManifestEntry>> = existsSync(MANIFEST_PATH)
    ? JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'))
    : {};

  let built = 0;
  let skipped = 0;

  for (const file of files) {
    const raw = readFileSync(file, 'utf8');
    const { data, content } = matter(raw);
    const parsed = cheatsheetSchema.safeParse(data);
    if (!parsed.success || !parsed.data.cheatsheet) continue; // not a sheet (e.g. a section index)

    const cs = parsed.data.cheatsheet;
    if (cs.pdf === false) continue;
    if (ONLY && cs.slug !== ONLY) continue;

    const preparedBody = prepareBody(content);
    const bodyPath = path.join(BODY_DIR, `${cs.slug}.md`);
    writeFileSync(bodyPath, preparedBody);

    const url = `https://sokurenko.dev/${cs.section}/${cs.slug}/`;
    const lastVerified = cs.lastVerified.toISOString().slice(0, 10);
    // The template has always had a staleness notice and the params to
    // drive it, but nothing passed them — so the warning specs/06 promises
    // "also appears in the PDF" never did. A sideloaded PDF is exactly
    // where a reader can't check the site for a newer version, so it is
    // the output that needs the warning most.
    const stale = isStale(cs.lastVerified);
    const staleAge = stale
      ? formatVerificationAge(Math.round((Date.now() - cs.lastVerified.getTime()) / 86_400_000))
      : '';
    // A PDF can't play the video, but the cover QR already opens the page
    // that hosts it — so the front matter says so in one line rather than
    // adding a second code that readers would have to tell apart.
    const videoLine = cs.video
      ? `${VIDEO_LABEL} — scan the code to watch.`
      : '';

    for (const format of FORMATS) {
      // Root-relative paths: `typst compile` is invoked with `--root
      // REPO_ROOT` (see typst-runner.ts), under which an OS-absolute path
      // like `/Users/...` gets misread as `<root>/Users/...`. A leading
      // `/` here means "relative to --root", which is what we want.
      const entrySource = renderEntry({
        format,
        title: String((data as any).title ?? cs.slug),
        summary: cs.summary,
        url,
        topicVersion: hasTopicVersion(cs.topicVersion) ? cs.topicVersion : '',
        lastVerified,
        stale,
        staleAge,
        videoLine,
        bodyPath: '/' + path.relative(REPO_ROOT, bodyPath),
      });
      const contentHash = pdfContentHash({
        entry: entrySource,
        body: preparedBody,
        template: templateFingerprint,
        formatConfig: formatConfigSource(format),
      });

      const outFile = path.join(OUT_DIR, `${cs.slug}-kindle-${format}.pdf`);
      const cacheFile = path.join(CACHE_DIR, `${cs.slug}-kindle-${format}.pdf`);
      const targetFile = DEV ? outFile : cacheFile;
      // Keyed by the file the hash describes, not by slug + format: a
      // `--dev` build writes to public/pdf/ but used to record its hash
      // under the same key as .pdf-cache/, so the next full build saw a
      // matching hash, found the old .pdf-cache/ file, and shipped it.
      const cacheKey = path.relative(REPO_ROOT, targetFile);

      if (!FORCE && hashes[cacheKey] === contentHash && existsSync(targetFile)) {
        skipped++;
        if (!DEV) {
          manifest[cs.slug] ??= {} as Record<Format, ManifestEntry>;
          manifest[cs.slug][format] = {
            path: `/pdf/${cs.slug}-kindle-${format}.pdf`,
            bytes: statSync(targetFile).size,
            pages: await countPages(targetFile),
            hash: contentHash,
          };
        }
        continue;
      }

      const entryPath = path.join(ENTRY_DIR, `${cs.slug}-${format}.typ`);
      writeFileSync(entryPath, entrySource);

      try {
        typstCompile(entryPath, targetFile);
      } catch (err: any) {
        console.error(`\nFailed to compile ${cs.slug} (${format}):\n`);
        console.error(err.stderr ?? err.message);
        process.exit(1);
      }

      built++;
      hashes[cacheKey] = contentHash;

      if (!DEV) {
        manifest[cs.slug] ??= {} as Record<Format, ManifestEntry>;
        manifest[cs.slug][format] = {
          path: `/pdf/${cs.slug}-kindle-${format}.pdf`,
          bytes: statSync(targetFile).size,
          pages: await countPages(targetFile),
          hash: contentHash,
        };
      }
    }
  }

  saveHashes(hashes);

  if (!DEV) {
    mkdirSync(path.dirname(MANIFEST_PATH), { recursive: true });
    writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  }

  console.log(`PDF build: ${built} compiled, ${skipped} skipped (cached).`);
}

main();
