#!/usr/bin/env node
/**
 * Convert an eBible.org "verse per line" file (…_vpl.txt) into the app's
 * per-book JSON files.
 *
 *   node scripts/import-vpl.mjs <translation-id> <path/to/xxx_vpl.txt> [--partial]
 *                               [--fill-from <path/to/traditional_vpl.txt>]
 *
 * --partial: the translation has only some books (e.g. New Testament only);
 * missing books are written as empty and not reported as errors.
 *
 * --fill-from: eBible's CUV Simplified (cmn-cu89s) leaves a space wherever the
 * character is outside GB2312: 崙 in 希伯崙, 希斯崙, 亞雅崙, 以弗崙, 沙崙… and the
 * rare 鵀 繸 讟 蔯 鐏. Each such verse is aligned with the Traditional edition
 * (cmn-cu89t) and the character is put back: 崙 as 仑, the others unchanged,
 * as CrossWire's ChiUns prints them. A gap matched to any other character
 * (a stray space in the source) is left alone.
 *
 * Output: src/data/bibles/<id>/<BB>.json  — an array of chapters, each an
 * array of verse strings (index 0 = verse 1; "" if a verse is missing),
 * plus src/data/bibles/<id>/index.ts which lazy-loads each book.
 *
 * Only the 66 books in src/bible/books.ts are kept (deuterocanon skipped
 * for now). Chapter counts are checked against books.ts.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [, , id, file, ...flags] = process.argv;
const partial = flags.includes('--partial');
const fillFrom = flags.includes('--fill-from') ? flags[flags.indexOf('--fill-from') + 1] : undefined;
if (!id || !file || !/^[a-z0-9-]+$/.test(id) || (flags.includes('--fill-from') && !fillFrom)) {
  console.error(
    'usage: node scripts/import-vpl.mjs <translation-id> <file_vpl.txt> [--partial] [--fill-from <traditional_vpl.txt>]',
  );
  process.exit(1);
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Read book codes and chapter counts from books.ts so there is one source of truth.
const booksSrc = readFileSync(join(root, 'src/bible/books.ts'), 'utf8');
const books = [...booksSrc.matchAll(/\['([0-9A-Z]{3})', '[^']+', (\d+),/g)].map((m, i) => ({
  id: i + 1,
  code: m[1],
  chapters: Number(m[2]),
}));
if (books.length !== 66) throw new Error(`expected 66 books in books.ts, found ${books.length}`);
const byCode = new Map(books.map((b) => [b.code, b]));

/** KJV marks supplied words as [was] and paragraphs as ¶ — keep plain text for now. */
function clean(text) {
  return text.replace(/¶\s*/g, '').replace(/[[\]]/g, '').replace(/\s+/g, ' ').trim();
}

/** Characters cmn-cu89s drops, as they should read in Simplified. */
const DROPPED = new Map([
  ['崙', '仑'],
  ['鵀', '鵀'],
  ['繸', '繸'],
  ['讟', '讟'],
  ['蔯', '蔯'],
  ['鐏', '鐏'],
]);
const HAN = /\p{Script=Han}/u;

/** Character alignment of a and b (Needleman–Wunsch); Simplified and Traditional Han count as similar. */
function align(a, b) {
  const score = (x, y) => (x === y ? 2 : HAN.test(y) && (x === ' ' || HAN.test(x)) ? 1 : -1);
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => -(i + j)),
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.max(d[i - 1][j - 1] + score(a[i - 1], b[j - 1]), d[i - 1][j] - 1, d[i][j - 1] - 1);
    }
  }
  const pairs = [];
  for (let i = a.length, j = b.length; i > 0 && j > 0; ) {
    if (d[i][j] === d[i - 1][j - 1] + score(a[i - 1], b[j - 1])) pairs.push([--i, --j]);
    else if (d[i][j] === d[i - 1][j] - 1) i--;
    else j--;
  }
  return pairs;
}

const companion = new Map();
if (fillFrom) {
  for (const line of readFileSync(fillFrom, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^(\S{3} \d+:\d+) ?(.*)$/);
    if (m) companion.set(m[1], m[2]);
  }
}
const fillCounts = new Map(); // character -> count
/** Put back characters the source dropped (a space right after a Han character). */
function fill(ref, text) {
  const other = companion.get(ref);
  if (!other || !/\p{Script=Han} /u.test(text)) return text;
  const a = [...text];
  const b = [...other];
  for (const [i, j] of align(a, b)) {
    if (a[i] === ' ' && HAN.test(a[i - 1] ?? '') && DROPPED.has(b[j])) {
      a[i] = DROPPED.get(b[j]);
      fillCounts.set(b[j], (fillCounts.get(b[j]) ?? 0) + 1);
    }
  }
  return a.join('');
}

const data = new Map(); // bookId -> chapters[][]
let kept = 0;
let skipped = 0;
for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
  if (!line.trim()) continue;
  const m = line.match(/^(\S{3}) (\d+):(\d+) ?(.*)$/);
  if (!m) throw new Error(`bad line: ${line.slice(0, 80)}`);
  const book = byCode.get(m[1]);
  if (!book) {
    skipped++;
    continue;
  }
  const chapter = Number(m[2]);
  const verse = Number(m[3]);
  const chapters = data.get(book.id) ?? [];
  data.set(book.id, chapters);
  const verses = (chapters[chapter - 1] ??= []);
  verses[verse - 1] = clean(fillFrom ? fill(`${m[1]} ${chapter}:${verse}`, m[4]) : m[4]);
  kept++;
}

const outDir = join(root, 'src/data/bibles', id);
mkdirSync(outDir, { recursive: true });
const problems = [];
for (const book of books) {
  const chapters = data.get(book.id);
  if (!chapters) {
    if (partial) writeFileSync(join(outDir, `${String(book.id).padStart(2, '0')}.json`), '[]');
    else problems.push(`${book.code}: missing`);
    continue;
  }
  if (chapters.length !== book.chapters) {
    problems.push(`${book.code}: ${chapters.length} chapters, expected ${book.chapters}`);
  }
  const filled = Array.from({ length: chapters.length }, (_, c) =>
    Array.from({ length: chapters[c]?.length ?? 0 }, (_, v) => chapters[c][v] ?? ''),
  );
  writeFileSync(join(outDir, `${String(book.id).padStart(2, '0')}.json`), JSON.stringify(filled));
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}

const loaders = books
  .map((b) => {
    const n = String(b.id).padStart(2, '0');
    return `  ${b.id}: () => import('./${n}.json').then((m) => m.default as BookText),`;
  })
  .join('\n');
writeFileSync(
  join(outDir, 'index.ts'),
  `// Generated by scripts/import-vpl.mjs — do not edit.\n` +
    `import type { BookLoaders, BookText } from '@/bible/types';\n\n` +
    `const loaders: BookLoaders = {\n${loaders}\n};\n\nexport default loaders;\n`,
);

console.log(`${id}: ${kept} verses in ${data.size} books written to ${outDir} (${skipped} other-book verses skipped)`);
if (fillFrom) {
  const total = [...fillCounts.values()].reduce((s, n) => s + n, 0);
  console.log(`filled ${total} dropped characters: ${[...fillCounts].map(([c, n]) => `${c}×${n}`).join(' ')}`);
}
