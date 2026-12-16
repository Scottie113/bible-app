#!/usr/bin/env node
/**
 * Build the Atlas history/evidence translations the app loads.
 *
 *   node scripts/make-atlas-history-i18n.mjs
 *
 * Source: scripts/atlas-history-translations.json, by entry id:
 *   { "zh-Hans": [title, place, summary], "es": [...], "fr": [...], "pt": [...] }
 * Traditional Chinese is converted from Simplified with OpenCC (Taiwan standard, like the
 * CUV 繁體 the app uses).
 *
 * Output: src/atlas/history-i18n.json  { [id]: { 'zh-Hans', 'zh-Hant', es, fr, pt: [title, place, summary] } }
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import * as OpenCC from 'opencc-js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = JSON.parse(readFileSync(join(root, 'scripts/atlas-history-translations.json'), 'utf8'));
const toTraditional = OpenCC.Converter({ from: 'cn', to: 'tw' });

const out = {};
for (const [id, langs] of Object.entries(source)) {
  out[id] = { ...langs };
  if (langs['zh-Hans']) out[id]['zh-Hant'] = langs['zh-Hans'].map((s) => toTraditional(s));
}
writeFileSync(join(root, 'src/atlas/history-i18n.json'), JSON.stringify(out, null, 1));
console.log(`${Object.keys(out).length} entries`);
