#!/usr/bin/env node
/**
 * First-pass translation of the Atlas event titles (src/data/atlas/events.json) with a free model
 * running on this computer through Ollama, like translate-easton-atlas.mjs. Runs once, ahead of
 * time; every title is then reviewed by hand before it goes into src/data/atlas/event-titles.json.
 *
 *   node scripts/translate-event-titles.mjs --lang es|fr|pt|zh-Hans [--model qwen2.5:14b] [--cpu]
 *
 * Writes .cache/events/<lang>.json ({ id: title }). Titles go 25 at a time as "id|title" lines;
 * a batch is saved as soon as it is done, so a stopped run picks up where it left off.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const LANGS = {
  es: { name: 'Spanish', bible: 'the Reina-Valera 1909 (e.g. Josué, Jericó, Nabucodonosor, Moisés)' },
  fr: { name: 'French', bible: 'the Louis Segond 1910 (e.g. Josué, Jéricho, Nebucadnetsar, Moïse)' },
  pt: { name: 'Brazilian Portuguese', bible: 'the Almeida Bible (e.g. Josué, Jericó, Nabucodonosor, Moisés)' },
  'zh-Hans': { name: 'Simplified Chinese', bible: 'the Chinese Union Version 和合本 (e.g. 约书亚, 耶利哥, 尼布甲尼撒, 摩西)' },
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

const SYSTEM = `You translate short titles of Bible events for a Bible atlas timeline into ${name}.
Each input line is "id|English title". Reply with exactly one line per input line, in the same order, as "id|translated title".
Rules:
- Keep each id unchanged. Translate only the title. Keep titles short, like headings.
- Write names of people, places and Bible books as ${bible} does.
- No numbering, notes or extra lines.`;

async function ask(text) {
  const res = await fetch('http://localhost:11434/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      stream: false,
      options: { temperature: 0.2, num_ctx: 4096, ...(cpu ? { num_gpu: 0 } : {}) },
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: text },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Ollama: ${res.status} ${await res.text()}`);
  return (await res.json()).message?.content ?? '';
}

const events = JSON.parse(readFileSync(join(root, 'src/data/atlas/events.json'), 'utf8'));
const outFile = join(root, '.cache/events', `${lang}.json`);
mkdirSync(dirname(outFile), { recursive: true });
const done = existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : {};
const todo = events.filter((e) => !done[e.id]);
console.log(`${lang}: ${Object.keys(done).length} done, ${todo.length} to go`);

for (let i = 0; i < todo.length; i += 25) {
  const batch = todo.slice(i, i + 25);
  const want = new Set(batch.map((e) => e.id));
  for (let attempt = 1; attempt <= 3; attempt++) {
    const reply = await ask(batch.map((e) => `${e.id}|${e.title}`).join('\n'));
    let got = 0;
    for (const line of reply.split('\n')) {
      const m = line.trim().match(/^(\d+)\s*\|\s*(.+)$/);
      if (m && want.has(m[1]) && !done[m[1]]) {
        done[m[1]] = m[2].trim();
        got++;
      }
    }
    writeFileSync(outFile, JSON.stringify(done, null, 1));
    if (batch.every((e) => done[e.id])) break;
    console.log(`  batch ${i / 25 + 1}: ${got} back, retrying the rest (try ${attempt})`);
    batch.splice(0, batch.length, ...batch.filter((e) => !done[e.id]));
  }
  console.log(`${lang}: ${Object.keys(done).length}/${events.length}`);
}
const missing = events.filter((e) => !done[e.id]).map((e) => e.id);
console.log(missing.length ? `${lang}: still missing ${missing.join(', ')}` : `${lang}: all done`);
