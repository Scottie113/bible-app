#!/usr/bin/env node
/**
 * Translates the Easton's Bible Dictionary entries shown in the Atlas place panels (1897, public
 * domain) with a free model running on this computer through Ollama, like translate-objects.mjs
 * does for the encyclopedia. This runs once, ahead of time; the app only shows the stored text.
 *
 *   node scripts/translate-easton-atlas.mjs --lang pt [--model qwen2.5:14b] [--cpu]
 *
 * Reads the English batches .cache/easton/in/NN.json (from scripts/easton-batches.mts) and writes
 * .cache/easton/out/<lang>/NN.json, the format scripts/easton-check.mjs and
 * scripts/make-atlas-easton-i18n.mjs expect. Each entry is saved as soon as it is done, so a
 * stopped run picks up where it left off. [[n]] markers stand for Bible references and must come
 * back exactly once each; a paragraph that still fails after three tries is kept in English and
 * reported, for the hand review.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const LANGS = {
  pt: { name: 'Brazilian Portuguese', bible: 'the Almeida Bible (Bíblia Livre spelling, e.g. Gilgal, Siquém, Ebal, Gerizim, Siló, Betel, Hesbom, Jordão)' },
};
const args = process.argv.slice(2);
const arg = (n) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : undefined);
const lang = arg('lang');
const model = arg('model') ?? 'qwen2.5:14b';
const cpu = args.includes('--cpu');
if (!LANGS[lang]) {
  console.error(`--lang must be one of: ${Object.keys(LANGS).join(', ')}`);
  process.exit(1);
}
const { name, bible } = LANGS[lang];

const SYSTEM = `You translate entries of Easton's Bible Dictionary (1897, public domain) into ${name} for a Bible atlas.
Rules:
- Translate the whole text faithfully. Do not leave anything out, add anything, summarize or comment.
- Markers like [[0]] stand for Bible references. Copy every marker exactly once, unchanged, at the matching place in the sentence.
- Bare chapter and verse numbers without a marker (for example (15:4; 16:9) or ver. 5) stay as numbers.
- Keep transliterated Hebrew and Greek words and modern Arabic site names (Khirbet el-Mefjir, Tell el-Jurn) as written.
- Keep Easton's miles and feet.
- Write names of people, places and Bible books as ${bible} does.
- Reply with the translation only.`;

async function translate(text) {
  const res = await fetch('http://localhost:11434/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      stream: true,
      options: { temperature: 0.2, num_ctx: 8192, num_predict: Math.ceil(text.length * 0.8) + 60, ...(cpu ? { num_gpu: 0 } : {}) },
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: text },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Ollama: ${res.status} ${await res.text()}`);
  let reply = '';
  let buffer = '';
  const decoder = new TextDecoder();
  for await (const chunk of res.body) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) if (line.trim()) reply += JSON.parse(line).message?.content ?? '';
  }
  return reply.trim();
}

const markers = (s) => (s.match(/\[\[\d+\]\]/g) ?? []).sort().join(' ');
function passes(en, tr) {
  if (!tr || markers(en) !== markers(tr)) return false;
  if (/[㐀-鿿]/.test(tr) || (/\n/.test(tr) && !/\n/.test(en))) return false;
  const strip = (t) => t.replace(/\[\[\d+\]\]/g, '').trim();
  const r = strip(tr).length / Math.max(1, strip(en).length);
  return strip(en).length < 40 ? r > 0.3 && r < 4 : r > 0.6 && r < 1.9;
}

let kept = 0;
async function translateEntry(id, english) {
  // Paragraph by paragraph: shorter requests keep the model on track.
  const paras = english.split(/(\n\s*\n\s*)/);
  const out = [];
  for (let i = 0; i < paras.length; i++) {
    const p = paras[i];
    if (i % 2 === 1 || !/[A-Za-z]{2}/.test(p.replace(/\[\[\d+\]\]/g, ''))) {
      out.push(p);
      continue;
    }
    let done = null;
    for (let attempt = 0; attempt < 3 && !done; attempt++) {
      const reply = await translate(p.trim());
      if (passes(p.trim(), reply)) done = reply;
    }
    if (!done) {
      kept++;
      console.warn(`  kept in English (translation failed the checks): ${id} ¶${i / 2 + 1}`);
    }
    out.push(done ?? p);
  }
  return out.join('');
}

const inDir = join(root, '.cache/easton/in');
const outDir = join(root, '.cache/easton/out', lang);
mkdirSync(outDir, { recursive: true });
const started = Date.now();
for (const file of readdirSync(inDir).filter((f) => f.endsWith('.json')).sort()) {
  const src = JSON.parse(readFileSync(join(inDir, file), 'utf8'));
  const path = join(outDir, file);
  const out = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
  const ids = Object.keys(src);
  for (const [n, id] of ids.entries()) {
    if (typeof out[id] === 'string' && out[id].trim()) continue;
    const t = Date.now();
    out[id] = await translateEntry(id, src[id]);
    // Same key order as the English batch.
    writeFileSync(path, JSON.stringify(Object.fromEntries(ids.filter((k) => k in out).map((k) => [k, out[k]])), null, 1));
    console.log(`${lang} ${file} ${n + 1}/${ids.length} ${id}: ${Math.round((Date.now() - t) / 1000)}s`);
  }
}
console.log(`done in ${Math.round((Date.now() - started) / 60000)} min; ${kept} paragraphs kept in English`);
