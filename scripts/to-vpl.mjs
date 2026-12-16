#!/usr/bin/env node
/**
 * Turn a CrossWire SWORD zText module or a folder of USFM files into an eBible.org-style
 * "verse per line" file, so scripts/import-vpl.mjs can import it like the eBible Bibles.
 *
 *   node scripts/to-vpl.mjs sword <module folder> <KJV|NRSV> <out_vpl.txt>
 *   node scripts/to-vpl.mjs usfm  <usfm folder> <out_vpl.txt>
 *
 * SWORD: entries are read in versification order (module heading, testament heading, then per
 * book a book heading, per chapter a chapter heading and its verses). Verse counts come from
 * the app's KJV text; NRSV differs from KJV only in 3 John (15 verses) and Revelation 12 (18).
 * Notes, headings and other markup are dropped; only the verse text is kept.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { openZText } from './sword-reader.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CODES = (
  'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN ' +
  'HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI ' +
  '2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'
).split(' ');

/** The book codes eBible's verse-per-line files (and scripts/import-vpl.mjs) use. */
const VPL = (
  'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SOL ISA JER LAM EZE DAN ' +
  'HOS JOE AMO OBA JON MIC NAH HAB ZEP HAG ZEC MAL MAT MAR LUK JOH ACT ROM 1CO 2CO GAL EPH PHI COL 1TH 2TH 1TI ' +
  '2TI TIT PHM HEB JAM 1PE 2PE 1JO 2JO 3JO JUD REV'
).split(' ');

/** verses[book][chapter] = number of verses, from the app's KJV. */
function kjvCounts() {
  return CODES.map((_, b) => {
    const file = join(root, 'src/data/bibles/kjv', `${String(b + 1).padStart(2, '0')}.json`);
    return JSON.parse(readFileSync(file, 'utf8')).map((ch) => ch.length);
  });
}

/** OSIS/ThML entry -> plain verse text. */
function plain(entry) {
  return entry
    .replace(/<note[\s\S]*?<\/note>/g, '')
    .replace(/<title[\s\S]*?<\/title>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function fromSword(dir, v11n) {
  const counts = kjvCounts();
  if (v11n === 'NRSV') {
    counts[63][0] = 15; // 3 John
    counts[65][11] = 18; // Revelation 12
  } else if (v11n !== 'KJV') throw new Error(`unsupported versification ${v11n}`);
  const mod = openZText(dir);
  const lines = [];
  for (const [testament, books] of [
    ['ot', [0, 39]],
    ['nt', [39, 66]],
  ]) {
    const entries = mod.entries(testament);
    let i = 2; // module heading, testament heading
    for (let b = books[0]; b < books[1]; b++) {
      i++; // book heading
      counts[b].forEach((n, c) => {
        i++; // chapter heading
        for (let v = 1; v <= n; v++, i++) {
          const text = plain(entries[i] ?? '');
          if (text) lines.push(`${VPL[b]} ${c + 1}:${v} ${text}`);
        }
      });
    }
    if (i > entries.length) throw new Error(`${testament}: read ${i} entries, module has ${entries.length}`);
  }
  return lines;
}

function fromUsfm(dir) {
  const lines = [];
  for (const file of readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.usfm')).sort()) {
    const text = readFileSync(join(dir, file), 'utf8');
    const code = text.match(/\\id\s+(\S+)/)?.[1]?.toUpperCase();
    if (!CODES.includes(code)) continue;
    let chapter = 0;
    for (const part of text.split(/(?=\\c\s+\d+)/)) {
      const c = part.match(/^\\c\s+(\d+)/);
      if (c) chapter = Number(c[1]);
      if (!chapter) continue;
      for (const m of part.matchAll(/\\v\s+(\d+)(?:-\d+)?\s([\s\S]*?)(?=\\v\s+\d+|$)/g)) {
        const t = m[2]
          .replace(/\\f\s[\s\S]*?\\f\*/g, '')
          .replace(/\\x\s[\s\S]*?\\x\*/g, '')
          .replace(/\\(s\d?|ms\d?|mr|r|d|sp|cl|cp|toc\d?|h|mt\d?)\s[^\n]*/g, '')
          .replace(/\\w\s([^|\\]*)\|[^\\]*\\w\*/g, '$1')
          .replace(/\\[a-z]+\d?\*?/g, '')
          .replace(/\s+/g, ' ')
          .trim();
        if (t) lines.push(`${VPL[CODES.indexOf(code)]} ${chapter}:${m[1]} ${t}`);
      }
    }
  }
  return lines;
}

const [kind, src, a, b] = process.argv.slice(2);
const lines = kind === 'sword' ? fromSword(src, a) : kind === 'usfm' ? fromUsfm(src) : null;
const out = kind === 'sword' ? b : a;
if (!lines || !out) {
  console.error('usage: node scripts/to-vpl.mjs sword <module folder> <KJV|NRSV> <out.txt> | usfm <folder> <out.txt>');
  process.exit(1);
}
writeFileSync(out, lines.join('\n') + '\n');
console.log(`${lines.length} verses -> ${out}`);
