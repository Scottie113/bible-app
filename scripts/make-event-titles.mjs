#!/usr/bin/env node
/**
 * Builds src/data/atlas/event-titles.json ({ id: { es, fr, pt, 'zh-Hans', 'zh-Hant' } }) from the
 * translations in .cache/events/<lang>.json (first pass: translate-event-titles.mjs) with the hand-review
 * corrections in .cache/events/fixes-<lang>.json applied on top.
 * Traditional Chinese is converted from Simplified with OpenCC (Taiwan standard), as for the map.
 *
 *   node scripts/make-event-titles.mjs
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as OpenCC from 'opencc-js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const toTraditional = OpenCC.Converter({ from: 'cn', to: 'tw' });
const events = JSON.parse(readFileSync(join(root, 'src/data/atlas/events.json'), 'utf8'));
const json = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {});
/** First pass, with the hand-review corrections (.cache/events/fixes-<lang>.json) on top. */
const read = (lang) => ({ ...json(join(root, '.cache/events', `${lang}.json`)), ...json(join(root, '.cache/events', `fixes-${lang}.json`)) });
const langs = { es: read('es'), fr: read('fr'), pt: read('pt'), 'zh-Hans': read('zh-Hans') };

const out = {};
let problems = 0;
for (const e of events) {
  const row = {};
  for (const [lang, titles] of Object.entries(langs)) {
    const s = titles[e.id]?.trim();
    if (!s) {
      console.error(`${lang} ${e.id}: missing (${e.title})`);
      problems++;
      continue;
    }
    row[lang] = s;
  }
  if (row['zh-Hans']) row['zh-Hant'] = toTraditional(row['zh-Hans']);
  out[e.id] = row;
}
writeFileSync(join(root, 'src/data/atlas/event-titles.json'), JSON.stringify(out));
console.log(`${events.length} events, ${problems} missing`);
