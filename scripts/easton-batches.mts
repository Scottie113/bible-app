/**
 * Split the Atlas's Easton's Bible Dictionary entries into batches for translation.
 *
 *   npx tsx scripts/easton-batches.mts
 *
 * Each Bible reference the app links is replaced by a marker [[n]] (n = its order in the
 * English text), so translations keep the links: the app swaps each marker for the reference
 * in the reader's language. Writes .cache/easton/in/NN.json: { placeId: text }.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { findRefs } from '@/bible/find-refs';

const WORDS_PER_BATCH = 7500;
const dir = 'src/data/atlas/details';
const entries: [string, string][] = [];
for (const f of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  const data = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Record<string, { easton?: string }>;
  for (const [id, d] of Object.entries(data)) if (d.easton) entries.push([id, d.easton]);
}

export function markRefs(text: string): string {
  let out = '';
  let at = 0;
  findRefs(text).forEach((r, i) => {
    out += text.slice(at, r.start) + `[[${i}]]`;
    at = r.end;
  });
  return out + text.slice(at);
}

mkdirSync('.cache/easton/in', { recursive: true });
let batch: Record<string, string> = {};
let words = 0;
let n = 0;
const flush = () => {
  writeFileSync(`.cache/easton/in/${String(n++).padStart(2, '0')}.json`, JSON.stringify(batch, null, 1));
  batch = {};
  words = 0;
};
for (const [id, text] of entries) {
  batch[id] = markRefs(text);
  words += text.split(/\s+/).length;
  if (words >= WORDS_PER_BATCH) flush();
}
if (words) flush();
console.log(`${entries.length} entries in ${n} batches`);
