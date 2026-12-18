// Translates the English encyclopedia articles (Easton's 1897 and ISBE 1915, both public domain)
// into Spanish, French, Portuguese and Simplified Chinese with a free model running on this computer through
// Ollama (https://ollama.com). This runs once, ahead of time; the app only shows the stored text.
//
//   ollama pull qwen2.5:14b
//   node scripts/translate-objects.mjs --lang es [--only manger,cross] [--model qwen2.5:14b] [--cpu] [--redo]
//
// Writes src/data/objects/translations/<lang>/<object id>.json, shaped like the English article
// ({ easton, isbe }) so the app can show it the same way. A stopped run can be started again:
// objects already translated are checked, and only the pieces that fail the checks below are
// translated again (all of them with --redo).
//
// Checks. Bible references inside the text stay links: each one is replaced by a marker such as
// ⟦3⟧ before translating and must come back exactly once. The translation's length must be in
// proportion to the English, it must not add paragraphs, and Spanish, French and Portuguese must not contain
// Chinese. (Given a short heading, the model sometimes writes a whole invented article instead.)
// A piece that still fails after three tries is kept in English and reported.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const articlesDir = path.join(root, 'src/data/objects/articles');

/** ratio: the translation's length in characters over the English length, as [min, max]. */
const LANGS = {
  es: { name: 'Spanish', bible: 'the Reina-Valera 1960', ratio: [0.6, 1.9] },
  fr: { name: 'French', bible: 'the Louis Segond', ratio: [0.6, 1.9] },
  pt: { name: 'Brazilian Portuguese', bible: 'the Almeida Bible', ratio: [0.6, 1.9] },
  'zh-Hans': { name: 'Simplified Chinese', bible: 'the Chinese Union Version (和合本)', ratio: [0.12, 0.9] },
};

const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const lang = arg('lang');
const model = arg('model') ?? 'qwen2.5:14b';
const only = arg('only')?.split(',');
const redo = args.includes('--redo');
const cpu = args.includes('--cpu'); // run on the processor, not the graphics card
if (!LANGS[lang]) {
  console.error(`--lang must be one of: ${Object.keys(LANGS).join(', ')}`);
  process.exit(1);
}
const { name, bible, ratio } = LANGS[lang];

const SYSTEM = `You translate a public-domain English Bible encyclopedia (Easton's Bible Dictionary, 1897, or the International Standard Bible Encyclopedia, 1915) into ${name}.
Rules:
- Translate the whole text faithfully. Do not leave anything out, add anything, summarize or comment.
- Markers like ⟦1⟧ stand for Bible references. Copy every marker exactly once, unchanged, at the matching place in the sentence.
- Keep transliterated Hebrew and Greek words (for example phatne, 'aron) and pronunciation guides (for example man'-jer) as they are.
- Write names of people, places and Bible books as ${bible} does.
- Reply with the translation only.`;

/** Short text (a title or a numbered subheading) is asked for as a heading, so it stays one. */
const SHORT = 80;

async function translate(text) {
  const short = text.length <= SHORT;
  const content = short
    ? `Translate this heading into ${name}. Reply with the translated heading only, nothing else:\n\n${text}`
    : text;
  // Streamed, so a long paragraph on a slow computer doesn't run into fetch's reply timeout.
  const res = await fetch('http://localhost:11434/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      stream: true,
      options: {
        temperature: 0.2,
        num_ctx: 8192,
        // A runaway reply is cut off well past the length a translation needs.
        num_predict: Math.ceil(text.length * 0.8) + 60,
        ...(cpu ? { num_gpu: 0 } : {}),
      },
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content },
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

/** Whether a translation looks like a translation of the English, not something else. */
function plausible(english, translated) {
  const strip = (t) => t.replace(/⟦\d+⟧/g, '').trim();
  const en = strip(english);
  const out = strip(translated);
  if (!out) return !en;
  if (lang !== 'zh-Hans' && /[㐀-鿿]/.test(out)) return false;
  if (/\n/.test(out) && !/\n/.test(en)) return false;
  const r = out.length / en.length;
  // Short text has more room: a two-letter word can become a ten-letter one.
  const max = en.length <= SHORT ? ratio[1] * 2 + 12 / en.length : ratio[1];
  const min = en.length <= SHORT ? ratio[0] / 3 : ratio[0];
  return r >= min && r <= max;
}

/** A paragraph's pieces as text with numbered markers in place of the references. */
function toMarked(pieces) {
  const refs = [];
  const text = pieces
    .map((p) => {
      if (typeof p === 'string') return p;
      refs.push(p);
      return `⟦${refs.length}⟧`;
    })
    .join('');
  return { text, refs };
}

/** Back from marked text to pieces, or null when the markers did not come back one each. */
function fromMarked(text, refs) {
  const parts = text.split(/⟦(\d+)⟧/);
  const seen = new Set();
  const pieces = [];
  let bad = false;
  parts.forEach((part, i) => {
    if (i % 2 === 0) {
      if (part) pieces.push(part);
      return;
    }
    const n = Number(part);
    if (seen.has(n) || !refs[n - 1]) bad = true;
    seen.add(n);
    pieces.push(refs[n - 1]);
  });
  if (bad || seen.size !== refs.length) return null;
  return pieces;
}

let kept = 0;
let fixed = 0;

/** A paragraph (pieces), translated; `done` is an earlier translation, kept when it passes. */
async function translatePieces(pieces, done, where) {
  const { text, refs } = toMarked(pieces);
  if (!/[A-Za-z]{2}/.test(text.replace(/⟦\d+⟧/g, ''))) return pieces; // only references
  if (done && !redo) {
    const back = toMarked(done);
    if (fromMarked(back.text, back.refs) && plausible(text, back.text)) return done;
    fixed++;
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    const reply = await translate(text);
    const back = fromMarked(reply, refs);
    if (back && plausible(text, reply)) return back;
  }
  kept++;
  console.warn(`  kept in English (translation failed the checks): ${where}`);
  return pieces;
}

async function translateSections(sections, done, id, source) {
  const out = [];
  for (const [s, section] of sections.entries()) {
    const before = done?.[s];
    const paras = [];
    for (const [i, para] of section.paras.entries()) {
      // ISBE ends an article with its author's name: keep that as it is.
      const last = i === section.paras.length - 1;
      const text = toMarked(para).text;
      if (source === 'isbe' && last && para.length === 1 && text.length < 60 && !/[.:;]/.test(text)) {
        paras.push(para);
        continue;
      }
      paras.push(await translatePieces(para, before?.paras?.[i], `${id} ${source} ¶${i + 1}`));
    }
    const [title] = await translatePieces([section.title], before && [before.title], `${id} ${source} title`);
    out.push({ ...section, title, paras });
  }
  return out;
}

const outDir = path.join(root, 'src/data/objects/translations', lang);
fs.mkdirSync(outDir, { recursive: true });
const ids = fs
  .readdirSync(articlesDir)
  .map((f) => f.replace(/\.json$/, ''))
  .filter((id) => !only || only.includes(id));

const started = Date.now();
for (const [n, id] of ids.entries()) {
  const file = path.join(outDir, `${id}.json`);
  const done = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  if (done?.reviewed) continue; // corrected by hand: never touch it again
  const t = Date.now();
  const fixedBefore = fixed;
  const article = JSON.parse(fs.readFileSync(path.join(articlesDir, `${id}.json`), 'utf8'));
  const result = {
    easton: await translateSections(article.easton, done?.easton, id, 'easton'),
    isbe: await translateSections(article.isbe, done?.isbe, id, 'isbe'),
  };
  if (done && !redo && fixed === fixedBefore) continue; // already translated, and all of it passes
  // reviewed by hand while this object was being translated: keep the hand-corrected file
  if (fs.existsSync(file) && JSON.parse(fs.readFileSync(file, 'utf8')).reviewed) { console.log(`${lang} ${id}: reviewed meanwhile, kept`); continue; }
  fs.writeFileSync(file, JSON.stringify(result));
  const note = done && !redo ? ` (${fixed - fixedBefore} pieces translated again)` : '';
  console.log(`${lang} ${n + 1}/${ids.length} ${id}: ${Math.round((Date.now() - t) / 1000)}s${note}`);
}
console.log(`done in ${Math.round((Date.now() - started) / 60000)} min; ${kept} pieces kept in English`);
