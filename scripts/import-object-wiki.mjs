// The encyclopedia in other languages: for each Bible object, the opening of the matching
// Wikipedia article in Spanish, French, Portuguese and Chinese (Simplified and Traditional), found through
// the English article's language links. Wikipedia text is CC BY-SA 4.0, so the app shows the
// article title, a link to it and the licence with it.
//
//   node scripts/import-object-wiki.mjs [--only pt]     (--only: just these locales, comma-separated)
//
// Writes src/data/objects/wiki/<locale>.json: { [object id]: { title, url, paras } }.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Object id -> English Wikipedia article. Objects with no fitting article are left out. */
const ARTICLES = {
  tabernacle: 'Tabernacle',
  temple: 'Temple in Jerusalem',
  'ark-covenant': 'Ark of the Covenant',
  'noahs-ark': "Noah's Ark",
  altar: 'Altar (Bible)',
  lampstand: 'Temple menorah',
  showbread: 'Showbread',
  incense: 'Incense offering',
  laver: 'Molten Sea',
  ephod: 'Ephod',
  breastpiece: 'Priestly breastplate',
  trumpet: 'Shofar',
  harp: 'Kinnor',
  cymbal: 'Cymbal',
  'mercy-seat': 'Kapporet',
  veil: 'Parochet',
  'urim-thummim': 'Urim and Thummim',
  censer: 'Censer',
  timbrel: 'Tambourine',
  pipe: 'Aulos',
  phylactery: 'Tefillin',
  cross: 'Christian cross',
  manger: 'Manger',
  tablets: 'Tablets of Stone',
  throne: 'Throne',
  tunic: 'Tunic',
  robe: 'Robe',
  belt: 'Belt (clothing)',
  sandal: 'Sandal',
  turban: 'Mitznefet',
  crown: 'Crown',
  seal: 'Seal (emblem)',
  sackcloth: 'Sackcloth',
  house: 'Four-room house',
  tent: 'Tent',
  lamp: 'Oil lamp',
  millstone: 'Millstone',
  well: 'Water well',
  scroll: 'Scroll',
  alabaster: 'Alabastron',
  wineskin: 'Wineskin',
  oven: 'Tabun oven',
  torch: 'Torch',
  tomb: 'Rock-cut tomb',
  'threshing-floor': 'Threshing floor',
  winepress: 'Winepress',
  yoke: 'Yoke',
  boat: 'Sea of Galilee Boat',
  net: 'Fishing net',
  cart: 'Cart',
  shekel: 'Shekel',
  talent: 'Talent (measurement)',
  denarius: 'Denarius',
  sickle: 'Sickle',
  balance: 'Weighing scale',
  brick: 'Mudbrick',
  anchor: 'Anchor',
  drachma: 'Ancient drachma',
  mite: "Widow's mite",
  mina: 'Mina (unit)',
  chariot: 'Chariot',
  sword: 'Sword',
  spear: 'Spear',
  shield: 'Shield',
  bow: 'Bow and arrow',
  sling: 'Sling (weapon)',
  helmet: 'Helmet',
  armor: 'Body armor',
  gate: 'City gate',
  wall: 'Defensive wall',
};

/**
 * App locale -> Wikipedia site and script variant. Chinese openings are often a sentence or two,
 * so for Chinese the whole article is taken (full), not just the opening.
 */
const LOCALES = {
  es: { wiki: 'es' },
  fr: { wiki: 'fr' },
  pt: { wiki: 'pt' },
  'zh-Hans': { wiki: 'zh', variant: 'zh-hans', full: true },
  'zh-Hant': { wiki: 'zh', variant: 'zh-hant', full: true },
};

/** Section headings that end the article text: notes, references, links. */
const STOP =
  /^(参考|參考|参见|參見|注释|註釋|注解|註解|外部链接|外部連結|外部連接|延伸阅读|延伸閱讀|相关条目|相關條目|脚注|腳注|資料來源|资料来源|文献|文獻|另见|另見|參閱|参阅)/;

/** Chinese Wikipedia's note after a link to an archived copy of a page. */
const ARCHIVE_NOTE = /\s*（[页頁]面存[档檔][备備]份，存[于於][^）]*）/g;

/**
 * Whole article text as paragraphs; a section heading becomes a paragraph starting with "## ".
 * Stops at the notes and references, and leaves out headings with nothing under them.
 */
function fullText(extract) {
  const out = [];
  for (const raw of extract.split(/\n+/)) {
    const line = raw.replace(ARCHIVE_NOTE, '').trim();
    const heading = line.match(/^(=+)\s*(.*?)\s*\1$/);
    if (heading) {
      if (STOP.test(heading[2])) break;
      if (out.at(-1)?.startsWith('## ')) out.pop();
      if (heading[2]) out.push(`## ${heading[2]}`);
    } else if (line.length > 1) out.push(line);
  }
  while (out.at(-1)?.startsWith('## ')) out.pop();
  return out;
}

const UA = { 'User-Agent': 'BibleAppObjectsPrototype/0.1 (open-source study app; article lookup)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(wiki, params) {
  const url = `https://${wiki}.wikipedia.org/w/api.php?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`;
  for (const wait of [500, 10_000, 30_000, 60_000]) {
    await sleep(wait);
    const res = await fetch(url, { headers: UA });
    if (res.status === 429) continue;
    if (!res.ok) throw new Error(`${wiki}.wikipedia: ${res.status}`);
    return (await res.json()).query;
  }
  throw new Error(`${wiki}.wikipedia: rate limited`);
}

// 1. The English articles' links to the other languages (one article at a time: the API splits
// long lists of language links over several replies).
const ids = Object.keys(ARTICLES);
const links = {}; // object id -> { es: title, fr: title, zh: title }
for (const id of ids) {
  const query = await api('en', { action: 'query', titles: ARTICLES[id], prop: 'langlinks', lllimit: 'max', redirects: '1' });
  const page = query.pages[0];
  if (!page || page.missing) {
    console.warn(`no English article: ${ARTICLES[id]} (${id})`);
    continue;
  }
  links[id] = Object.fromEntries((page.langlinks ?? []).map((l) => [l.lang, l.title]));
}

// 2. The opening section (or, for full, the whole article) of each linked article, as plain text.
fs.mkdirSync(path.join(root, 'src/data/objects/wiki'), { recursive: true });
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
for (const [locale, { wiki, variant, full }] of Object.entries(LOCALES).filter(([l]) => !only || only.includes(l))) {
  const wanted = ids.filter((id) => links[id]?.[wiki]);
  const out = {};
  // Whole-article extracts come one page per request.
  const size = full ? 1 : 20;
  for (let i = 0; i < wanted.length; i += size) {
    const chunk = wanted.slice(i, i + size);
    const query = await api(wiki, {
      action: 'query',
      titles: chunk.map((id) => links[id][wiki]).join('|'),
      prop: 'extracts|info',
      inprop: 'url|varianttitles',
      ...(full ? { exsectionformat: 'wiki' } : { exintro: '1' }),
      explaintext: '1',
      exlimit: String(size),
      redirects: '1',
      ...(variant ? { variant } : {}),
    });
    const to = (title) => {
      for (const step of [...(query.normalized ?? []), ...(query.redirects ?? [])]) if (step.from === title) title = step.to;
      return title;
    };
    const pages = new Map(query.pages.map((p) => [p.title, p]));
    for (const id of chunk) {
      const page = pages.get(to(to(links[id][wiki])));
      const extract = page?.extract ?? '';
      const paras = full
        ? fullText(extract)
        : extract
            .split(/\n+/)
            .map((p) => p.trim())
            .filter((p) => p.length > 1)
            .slice(0, 6);
      if (!paras.length) continue;
      const title = (variant && page.varianttitles?.[variant]) || page.title;
      out[id] = { title, url: `${page.fullurl}${variant ? `?variant=${variant}` : ''}`, paras };
    }
  }
  fs.writeFileSync(path.join(root, `src/data/objects/wiki/${locale}.json`), JSON.stringify(out));
  const missing = ids.filter((id) => !out[id]);
  console.log(`${locale}: ${Object.keys(out).length} articles; none for ${missing.join(', ') || '-'}`);
}
