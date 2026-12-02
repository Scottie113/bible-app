#!/usr/bin/env node
/**
 * Check a translated batch of Easton entries against its English batch.
 *
 *   node scripts/easton-check.mjs <lang> <NN>      (lang: zh-Hans | es | fr; NN: batch, or "all")
 *
 * Reports: invalid JSON, missing or extra keys, [[n]] markers missing/duplicated/added,
 * translations suspiciously short, and (Chinese) long runs of English left untranslated.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const [lang, which] = process.argv.slice(2);
if (!lang || !which) {
  console.error('usage: node scripts/easton-check.mjs <lang> <NN|all>');
  process.exit(2);
}
const batches = which === 'all' ? readdirSync('.cache/easton/in').map((f) => f.slice(0, 2)) : [which.padStart(2, '0')];

const markers = (s) => (s.match(/\[\[\d+\]\]/g) ?? []).sort().join(' ');
let problems = 0;
const report = (b, id, msg) => {
  problems++;
  console.log(`${b} ${id}: ${msg}`);
};

for (const b of batches) {
  const src = JSON.parse(readFileSync(`.cache/easton/in/${b}.json`, 'utf8'));
  const path = `.cache/easton/out/${lang}/${b}.json`;
  if (!existsSync(path)) {
    report(b, '-', 'file missing');
    continue;
  }
  let out;
  try {
    out = JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    report(b, '-', `invalid JSON: ${e.message}`);
    continue;
  }
  for (const id of Object.keys(out)) if (!(id in src)) report(b, id, 'extra key');
  for (const [id, en] of Object.entries(src)) {
    const tr = out[id];
    if (typeof tr !== 'string' || !tr.trim()) {
      report(b, id, 'missing');
      continue;
    }
    if (markers(en) !== markers(tr)) report(b, id, `markers differ: English has [${markers(en)}], translation has [${markers(tr)}]`);
    const ratio = lang.startsWith('zh') ? tr.length / en.length : tr.length / en.length;
    const min = lang.startsWith('zh') ? 0.18 : 0.75;
    if (en.length > 80 && ratio < min) report(b, id, `looks too short (${tr.length} vs ${en.length} chars English)`);
    if (lang.startsWith('zh')) {
      // Leftover English: 4+ consecutive common English words.
      const m = tr.match(/\b(?:the|and|of|which|was|is|in|to|from|this|that|with)\b(?:[^一-鿿]{0,40}\b(?:the|and|of|which|was|is|in|to|from|this|that|with)\b){2,}/i);
      if (m) report(b, id, `untranslated English? "${m[0].slice(0, 60)}"`);
    } else {
      const m = tr.match(/\b(?:the|which|was|were|with|from|this|that)\b(?:\s+\S+){0,3}\s+\b(?:the|which|was|were|with|from|this|that)\b/i);
      if (m) report(b, id, `untranslated English? "${m[0].slice(0, 60)}"`);
    }
  }
}
console.log(problems ? `${problems} problem(s)` : 'OK');
process.exit(problems ? 1 : 0);
