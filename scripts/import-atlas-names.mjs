#!/usr/bin/env node
/**
 * Atlas place names in Chinese (简/繁), Spanish, French and Portuguese, as the app's Bibles spell them.
 * Run after scripts/import-atlas-details.mjs.
 *
 *   node scripts/import-atlas-names.mjs <cache folder>
 *
 * Candidate names come from Wikidata labels and aliases (CC0) for the places that have a
 * Wikidata id. Each candidate is checked against the verses that mention the place in
 * that language's Bible (CUV 简体 / 繁體, Reina-Valera 1909, Louis Segond, Bíblia Livre), and the one
 * those verses actually use wins: so Jericho is 耶利哥 (the Bible's name) rather than the
 * modern 杰里科. A place keeps its English name when no candidate is found in the text.
 * Wikidata answers are cached in the folder (wikidata-labels.json).
 *
 * Output: src/data/atlas/place-names.json  { [placeId]: { 'zh-Hans'?, 'zh-Hant'?, es?, fr?, pt? } }
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cacheDir = process.argv[2];
if (!cacheDir) {
  console.error('usage: node scripts/import-atlas-names.mjs <cache folder>');
  process.exit(1);
}
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const USER_AGENT = 'BibleStudyAtlasImporter/1.0 (open-source Bible study app; one-time data import)';

const places = readJson(join(root, 'src/data/atlas/places.json'));
const detailsDir = join(root, 'src/data/atlas/details');
const details = Object.assign(
  {},
  ...readdirSync(detailsDir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => readJson(join(detailsDir, f))),
);

// --- Wikidata labels and aliases (cached) ---
const LANGS = ['zh', 'zh-hans', 'zh-hant', 'zh-cn', 'zh-tw', 'zh-hk', 'es', 'fr', 'pt', 'pt-br'];
const cachePath = join(cacheDir, 'wikidata-labels.json');
const cache = existsSync(cachePath) ? readJson(cachePath) : {};
const qids = [...new Set(places.map((p) => details[p.id]?.wikidata).filter((q) => q && !(q in cache && 'pt' in cache[q])))];
for (let i = 0; i < qids.length; i += 50) {
  const batch = qids.slice(i, i + 50);
  const url =
    'https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels|aliases' +
    `&languages=${LANGS.join('|')}&ids=${batch.join('|')}`;
  let res;
  for (let attempt = 0; attempt < 6; attempt++) {
    res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (res.status !== 429) break;
    await sleep((Number(res.headers.get('retry-after')) || 10 * (attempt + 1)) * 1000);
  }
  if (!res.ok) throw new Error(`Wikidata ${res.status}`);
  const data = await res.json();
  for (const q of batch) {
    const e = data.entities?.[q] ?? {};
    const names = {};
    for (const lang of LANGS) {
      names[lang] = [e.labels?.[lang]?.value, ...(e.aliases?.[lang] ?? []).map((a) => a.value)].filter(Boolean);
    }
    cache[q] = names;
  }
  writeFileSync(cachePath, JSON.stringify(cache));
  process.stdout.write(`\rWikidata ${Math.min(i + 50, qids.length)}/${qids.length}`);
  await sleep(2000);
}
if (qids.length) process.stdout.write('\n');

// --- Bible texts ---
const bibles = {};
function verseText(translation, id) {
  const book = Math.floor(id / 1_000_000);
  const chapter = Math.floor(id / 1000) % 1000;
  const verse = id % 1000;
  const key = `${translation}/${String(book).padStart(2, '0')}`;
  if (!(key in bibles)) {
    const file = join(root, 'src/data/bibles', `${key}.json`);
    bibles[key] = existsSync(file) ? readJson(file) : null;
  }
  return bibles[key]?.[chapter - 1]?.[verse - 1] ?? '';
}

// Variants of a name worth trying: without "(ancient city)", "Tel ", "特尔", "城"...
function variants(name) {
  const out = new Set();
  const base = name.replace(/\s*[(（][^)）]*[)）]\s*/g, '').trim();
  out.add(base);
  out.add(base.replace(/^(tel|tell|tel·|río|monte|mont|mer|mar)\s+/i, ''));
  out.add(base.replace(/^(rio|antigo|antiga)\s+/i, '').replace(/\s+(antigo|antiga)$/i, ''));
  out.add(base.replace(/^(特尔|特爾|泰勒)/, ''));
  out.add(base.replace(/(城|古城|遗址|遺址)$/, ''));
  return [...out].filter((v) => v);
}

const isCjk = (s) => /[㐀-鿿]/.test(s);
const cjkName = isCjk;
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function similarity(a, b) {
  a = fold(a);
  b = fold(b);
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return 1 - d[a.length][b.length] / Math.max(a.length, b.length);
}
const TARGETS = [
  { locale: 'zh-Hans', bible: 'cuvs', langs: ['zh-hans', 'zh-cn', 'zh', 'zh-hant', 'zh-tw', 'zh-hk'] },
  { locale: 'zh-Hant', bible: 'cuvt', langs: ['zh-hant', 'zh-tw', 'zh-hk', 'zh', 'zh-hans', 'zh-cn'] },
  { locale: 'es', bible: 'rv1909', langs: ['es'] },
  { locale: 'fr', bible: 'lsg', langs: ['fr'] },
  // Bíblia Livre: Almeida's names in today's spelling (Egito, Moisés), as readers expect on a map.
  { locale: 'pt', bible: 'blivre', langs: ['pt-br', 'pt'] },
];

function count(texts, name) {
  if (isCjk(name)) {
    // One character ("但") is too likely to be an ordinary word.
    if ([...name].length < 2) return 0;
    return texts.filter((t) => t.includes(name)).length;
  }
  const re = new RegExp(`(?<![\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'u');
  return texts.filter((t) => re.test(t)).length;
}

const out = {};
const stats = Object.fromEntries(TARGETS.map((t) => [t.locale, 0]));
for (const place of places) {
  const q = details[place.id]?.wikidata;
  const labels = q ? cache[q] ?? {} : {};
  const verses = place.refs.slice(0, 80).map(([v]) => v);
  for (const target of TARGETS) {
    const texts = verses.map((v) => verseText(target.bible, v)).filter(Boolean);
    if (!texts.length) continue;
    const candidates = new Set(target.langs.flatMap((l) => (labels[l] ?? []).flatMap(variants)));
    // Spanish, French and Portuguese Bibles often keep the English spelling (Dan, Gath).
    if (!target.locale.startsWith('zh')) candidates.add(place.name);
    let best;
    let bestCount = 0;
    for (const c of candidates) {
      const n = count(texts, c);
      const closer = () => (cjkName(c) ? c.length > best.length : similarity(c, place.name) > similarity(best, place.name));
      if (n > bestCount || (n === bestCount && n > 0 && closer())) {
        best = c;
        bestCount = n;
      }
    }
    // The name must be in a good share of the verses that mention the place.
    if (best && bestCount >= Math.max(1, Math.ceil(texts.length * 0.3)) && best !== place.name) {
      (out[place.id] ??= {})[target.locale] = best;
      stats[target.locale]++;
    }
  }
}

// --- Second pass: places Wikidata didn't name. Find the name in the Bible text itself: a
// word that is in (nearly) every verse naming the place and rare elsewhere. For Spanish and
// French it must also look like the English name (Egypt -> Egipto, Égypte).
const BOOKS = 66;
function allVerses(translation) {
  const list = [];
  for (let b = 1; b <= BOOKS; b++) {
    const key = `${translation}/${String(b).padStart(2, '0')}`;
    if (!(key in bibles)) {
      const file = join(root, 'src/data/bibles', `${key}.json`);
      bibles[key] = existsSync(file) ? readJson(file) : null;
    }
    (bibles[key] ?? []).forEach((ch, c) => ch.forEach((text, v) => list.push([b * 1_000_000 + (c + 1) * 1000 + v + 1, text ?? ''])));
  }
  return list;
}

// Candidate words in a verse: CJK runs cut into 2-6 character pieces; capitalised words (1-3) for Latin text.
function grams(text, cjk) {
  const out = new Set();
  if (cjk) {
    for (const run of text.match(/[㐀-鿿]+/g) ?? [])
      for (let n = 2; n <= 6; n++) for (let i = 0; i + n <= run.length; i++) out.add(run.slice(i, i + n));
  } else {
    // Apostrophes split words: "l’Égypte" -> "Égypte".
    const words = text.match(/[\p{L}-]+/gu) ?? [];
    const capital = (w) => /^\p{Lu}/u.test(w);
    for (let i = 0; i < words.length; i++) {
      if (!capital(words[i])) continue;
      out.add(words[i]);
      if (i + 1 < words.length && capital(words[i + 1])) out.add(`${words[i]} ${words[i + 1]}`);
    }
  }
  return out;
}

let extra = 0;
for (const target of TARGETS) {
  const cjk = target.locale.startsWith('zh');
  const verses = allVerses(target.bible);
  if (!verses.length) continue;
  const textOf = new Map(verses);
  // In how many verses each candidate appears, across the whole Bible.
  const df = new Map();
  for (const [, text] of verses) for (const g of grams(text, cjk)) df.set(g, (df.get(g) ?? 0) + 1);
  const taken = new Set(Object.values(out).map((n) => n[target.locale]).filter(Boolean));

  for (const place of places) {
    if (out[place.id]?.[target.locale]) continue;
    const ids = [...new Set(place.refs.map(([v]) => v))];
    const texts = ids.map((v) => textOf.get(v)).filter(Boolean);
    // Chinese has no spaces, so a name is only found reliably with several verses to compare.
    if (texts.length < (cjk ? 4 : 1)) continue;
    const hits = new Map();
    for (const text of texts) for (const g of grams(text, cjk)) hits.set(g, (hits.get(g) ?? 0) + 1);
    let best;
    let bestScore = 0;
    for (const [g, h] of hits) {
      const coverage = h / texts.length;
      if (coverage < (cjk ? 0.6 : 0.5)) continue;
      const precision = h / df.get(g);
      if (precision < 0.35) continue;
      if (!cjk && similarity(g, place.name) < 0.5) continue;
      if (taken.has(g) && g !== place.name) continue;
      // Pieces of ordinary phrases, not names: "名叫客西" (named Gethse-), "的人".
      if (cjk && /名叫|叫作|地方|就是|他们|我们|你们|的人|所以|因为|耶和华/.test(g)) continue;
      // ...or starting with a little word: "叫客西马" instead of 客西马尼.
      if (cjk && /^[叫名在到往从和与同的了把被就也都又向对是]/.test(g)) continue;
      if (cjk && /[的了说說到在死掳擄问問治门門划劃直诸諸众眾去来來将將和是从從共一二三五六七八九十平要起]/.test(g)) continue;
      // A name cut short where the text lost a character ("希伯 " for 希伯仑).
      if (cjk && texts.filter((t) => t.includes(`${g} `)).length * 2 > h) continue;
      // Prefer covering the verses, then being specific to them, then the longer name (别是巴 over 别是).
      const score = coverage * precision + g.length * 0.001;
      if (score > bestScore) {
        best = g;
        bestScore = score;
      }
    }
    // "亚兰王" (king of Aram), "米甸人" (Midianites), "迦南地" (land of Canaan): keep the name itself.
    if (best && cjk && /[王人地]$/.test(best) && best.length > 2) {
      const shorter = best.slice(0, -1);
      // Shared names are right here: Syria and Aram are both 亚兰.
      if ((hits.get(shorter) ?? 0) >= (hits.get(best) ?? 0)) best = shorter;
    }
    if (best && best !== place.name) {
      (out[place.id] ??= {})[target.locale] = best;
      stats[target.locale]++;
      extra++;
    }
  }
}
console.log(`Second pass named ${extra} more`);

// "米甸人" (Midianites), "亚兰王" (king of Aram): the place is the name itself.
for (const names of Object.values(out))
  for (const l of ['zh-Hans', 'zh-Hant']) if (names[l]?.length > 2 && /[人王]$/.test(names[l])) names[l] = names[l].slice(0, -1);

// Portuguese names the passes above miss or cut short: Bíblia Livre writes "monte das Oliveiras",
// "mar Vermelho" in lower case, and Wikidata lacks some. Each is kept only if the Bíblia Livre has it.
const PT_NAMES = {
  Lebanon: 'Líbano', Negeb: 'Negueve', Nile: 'Nilo', 'Red Sea': 'Mar Vermelho', Asher: 'Aser',
  'Ramoth-gilead': 'Ramote de Gileade', Naphtali: 'Naftali', Zebulun: 'Zebulom', Arabah: 'Arabá',
  'Ephraim (Territory)': 'Efraim', 'Benjamin (Territory)': 'Benjamim', Issachar: 'Issacar', Ammon: 'Amom',
  Reuben: 'Rúben', 'River of Arnon': 'Arnom', Horeb: 'Horebe', 'Mount Horeb': 'Monte Horebe',
  'Mount of Olives': 'Monte das Oliveiras', 'Holy Place': 'Lugar Santo', 'Most Holy Place': 'Santo dos Santos',
  'Salt Sea': 'Mar Salgado', 'Sea of Galilee': 'Mar da Galileia', 'West Manasseh': 'Manassés',
  'East Manasseh (Half-Tribe)': 'Manassés',
};
{
  const text = allVerses('blivre').map(([, t]) => t).join('\n').toLowerCase();
  for (const [english, name] of Object.entries(PT_NAMES)) {
    const matching = places.filter((p) => p.name === english);
    if (!matching.length) console.warn(`PT_NAMES: no place "${english}"`);
    else if (!text.includes(name.toLowerCase())) console.warn(`PT_NAMES: "${name}" not in the Bíblia Livre`);
    else for (const p of matching) (out[p.id] ??= {}).pt = name;
  }
}

// A place named in one Chinese script but not the other: show that name rather than English.
for (const names of Object.values(out)) {
  if (names['zh-Hant'] && !names['zh-Hans']) names['zh-Hans'] = names['zh-Hant'];
  if (names['zh-Hans'] && !names['zh-Hant']) names['zh-Hant'] = names['zh-Hans'];
}

writeFileSync(join(root, 'src/data/atlas/place-names.json'), JSON.stringify(out));
console.log(
  `${places.length} places; names found: ` + Object.entries(stats).map(([l, n]) => `${l} ${n}`).join(', '),
);
