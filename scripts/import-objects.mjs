// Build the Bible objects data (temples, lampstands, boats, clothing, weapons …) from two
// public-domain encyclopedias in the CrossWire SWORD library:
//   International Standard Bible Encyclopedia (ISBE, 1915)  - ISBE.zip
//   Easton's Bible Dictionary (1897)                        - Easton.zip
// from https://crosswire.org/ftpmirror/pub/sword/packages/rawzip/
//
//   node scripts/import-objects.mjs <folder with the unzipped ISBE> <folder with the unzipped Easton>
//
// Writes src/data/objects/: index.ts (the list and where each object is mentioned) and one
// article file per object. "Mentioned" comes from the Hebrew/Greek words (Strong's numbers) in
// src/data/original, so it is the same in every language; the encyclopedias' own verse
// references are kept as "discussed" verses.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const [isbeDir, eastonDir] = process.argv.slice(2);
if (!isbeDir || !eastonDir) {
  console.error('usage: node scripts/import-objects.mjs <ISBE folder> <Easton folder>');
  process.exit(1);
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'src/data/objects');

/**
 * The objects. `strong`: Hebrew/Greek words for it (5 characters match every sense, e.g.
 * "H2719"; longer ones a single sense, e.g. "H1004Q" house = temple). `isbe` and `easton`:
 * article titles, in the order shown; "TITLE > III > 5" takes only that section of a long article
 * (several ISBE entries just say "See ARMOR, III, 5"); "TITLE #0" or "TITLE #2-" takes paragraphs
 * by number, for an entry about several things (Easton's ARK: Noah's ark, Moses' basket, the
 * ark of the covenant). `exclude`: verses where the word means something else.
 */
const OBJECTS = [
  // Worship
  { id: 'tabernacle', name: 'Tabernacle', category: 'worship', strong: ['H4908'], isbe: ['TABERNACLE'], easton: ['TABERNACLE'] },
  { id: 'temple', name: 'Temple', category: 'worship', strong: ['H1004Q', 'H1964G', 'G2411', 'G3485'], isbe: ['TEMPLE'], easton: ['TEMPLE'] },
  // Same word, other boxes: Joseph's coffin (Gen 50:26) and the temple money chest (2 Ki 12, 2 Chr 24).
  { id: 'ark-covenant', name: 'Ark of the Covenant', category: 'worship', strong: ['H0727', 'G2787G'],
    exclude: [1050026, 12012009, 12012010, 14024008, 14024010, 14024011], isbe: ['ARK OF THE COVENANT'], easton: ['ARK #2-'] },
  // Famous objects in Bible stories
  {
    id: 'noahs-ark',
    name: "Noah's ark",
    category: 'story',
    strong: ['H8392', 'G2787H'],
    // The same Hebrew word is used for baby Moses' basket.
    exclude: [2002003, 2002005],
    isbe: ['ARK OF NOAH'],
    easton: ['ARK #0'],
  },
  { id: 'altar', name: 'Altar', category: 'worship', strong: ['H4196', 'G2379'], isbe: ['ALTAR'], easton: ['ALTAR'] },
  { id: 'lampstand', name: 'Lampstand (menorah)', category: 'worship', strong: ['H4501', 'G3087'], isbe: ['CANDLESTICK, THE GOLDEN'], easton: ['CANDLESTICK'] },
  { id: 'showbread', name: 'Table of showbread', category: 'worship', strong: [], isbe: ['SHEWBREAD, TABLE OF', 'SHEWBREAD, THE'], easton: ['SHEWBREAD'] },
  { id: 'incense', name: 'Incense', category: 'worship', strong: ['H7004', 'G2368'], isbe: ['INCENSE'], easton: ['INCENSE'] },
  { id: 'laver', name: 'Laver (bronze basin)', category: 'worship', strong: ['H3595'], isbe: ['LAVER'], easton: ['LAVER'] },
  { id: 'ephod', name: 'Ephod', category: 'worship', strong: ['H0646'], isbe: ['EPHOD (1)'], easton: ['EPHOD'] },
  { id: 'breastpiece', name: "High priest's breastpiece", category: 'worship', strong: ['H2833'], isbe: ['BREASTPLATE OF THE HIGH PRIEST'], easton: ['BREASTPLATE'] },
  { id: 'trumpet', name: 'Trumpet and shofar', category: 'worship', strong: ['H2689', 'H7782', 'G4536'], isbe: ['MUSIC > III > 2'], easton: ['TRUMPETS'] },
  { id: 'harp', name: 'Harp and lyre', category: 'worship', strong: ['H3658', 'H5035B', 'G2788'], isbe: ['MUSIC > III > 1'], easton: ['HARP'] },
  { id: 'cymbal', name: 'Cymbals', category: 'worship', strong: ['H4700'], isbe: ['MUSIC > III > 3'], easton: ['CYMBALS'] },
  { id: 'mercy-seat', name: 'Mercy seat (atonement cover)', category: 'worship', strong: ['H3727', 'G2435'], isbe: [], easton: ['MERCY-SEAT'] },
  { id: 'veil', name: 'Temple curtain (veil)', category: 'worship', strong: ['H6532', 'G2665'], isbe: [], easton: ['VEIL, VAIL'] },
  { id: 'urim-thummim', name: 'Urim and Thummim', category: 'worship', strong: ['H0224', 'H8550'], isbe: ['URIM AND THUMMIM'], easton: ['URIM', 'THUMMIM'] },
  { id: 'censer', name: 'Censer (fire pan)', category: 'worship', strong: ['H4289', 'G2369'], isbe: ['CENSER'], easton: ['CENSER'] },
  { id: 'timbrel', name: 'Tambourine (timbrel)', category: 'worship', strong: ['H8596'], isbe: ['MUSIC > III > 3'], easton: ['TIMBREL'] },
  { id: 'pipe', name: 'Flute (pipe)', category: 'worship', strong: ['H2485', 'G0836'], isbe: ['MUSIC > III > 2'], easton: ['PIPE'] },
  { id: 'phylactery', name: 'Phylactery', category: 'worship', strong: ['G5440'], isbe: ['PHYLACTERY'], easton: ['PHYLACTERIES'] },
  { id: 'cross', name: 'Cross', category: 'story', strong: ['G4716'], isbe: ['CROSS'], easton: ['CROSS'] },
  { id: 'manger', name: 'Manger', category: 'story', strong: ['G5336'], isbe: ['MANGER'], easton: ['MANGER'] },
  { id: 'tablets', name: 'Tablets (of stone)', category: 'story', strong: ['H3871', 'G4109'], isbe: ['TABLET'], easton: ['TABLET'] },
  { id: 'throne', name: 'Throne', category: 'story', strong: ['H3678G', 'G2362'], isbe: ['THRONE'], easton: ['THRONE'] },
  // Clothing
  { id: 'clothing', name: 'Clothing', category: 'clothing', strong: ['H0899B', 'G2440'], isbe: ['DRESS'], easton: ['DRESS'] },
  { id: 'tunic', name: 'Tunic (coat)', category: 'clothing', strong: ['H3801', 'G5509'], isbe: ['DRESS > 4'], easton: ['COAT'] },
  { id: 'robe', name: 'Robe', category: 'clothing', strong: ['H4598', 'G4749'], isbe: ['DRESS > 3'], easton: [] },
  { id: 'belt', name: 'Belt (girdle)', category: 'clothing', strong: ['H0232', 'H0073', 'G2223'], isbe: ['ARMOR; ARMS > IV > 5'], easton: ['GIRDLE'] },
  { id: 'sandal', name: 'Sandals', category: 'clothing', strong: ['H5275', 'G5266'], isbe: ['DRESS > 6', 'SHOE; SHOE-LATCHET'], easton: ['SANDALS', 'SHOE'] },
  { id: 'turban', name: 'Turban', category: 'clothing', strong: ['H4701', 'H6797'], isbe: ['DRESS > 5', 'MITRE'], easton: ['MITRE'] },
  { id: 'crown', name: 'Crown', category: 'clothing', strong: ['H5850', 'G4735'], isbe: ['CROWN'], easton: ['CROWN'] },
  { id: 'seal', name: 'Seal and signet ring', category: 'clothing', strong: ['H2368', 'G4973'], isbe: ['SEAL'], easton: ['SEAL', 'SIGNET'] },
  { id: 'sackcloth', name: 'Sackcloth', category: 'clothing', strong: ['H8242', 'G4526'], isbe: [], easton: ['SACKCLOTH'] },
  { id: 'mantle', name: 'Mantle (cloak)', category: 'clothing', strong: ['H0155'], isbe: ['MANTLE'], easton: ['MANTLE'] },
  // Home and daily life
  { id: 'house', name: 'House', category: 'home', strong: ['H1004B', 'G3624G'], isbe: ['HOUSE'], easton: ['HOUSE'] },
  { id: 'housetop', name: 'Flat roof (housetop)', category: 'home', strong: ['H1406', 'G1430'], isbe: ['HOUSE > II > 1 > (10)'], easton: [] },
  { id: 'tent', name: 'Tent', category: 'home', strong: ['H0168G', 'G4633'], isbe: ['TENT'], easton: ['TENT'] },
  { id: 'lamp', name: 'Oil lamp', category: 'home', strong: ['H5216A', 'G3088'], isbe: ['LAMP; LAMPSTAND'], easton: ['LAMP'] },
  { id: 'millstone', name: 'Mill and millstone', category: 'home', strong: ['H7347', 'H6400', 'G3458', 'G3684'], isbe: ['MILL; MILLSTONE'], easton: ['MILL'] },
  { id: 'jar', name: 'Jar and pitcher', category: 'home', strong: ['H3537', 'G5201', 'G2765'], isbe: ['PITCHER'], easton: ['PITCHER'] },
  { id: 'well', name: 'Well and cistern', category: 'home', strong: ['H0875', 'G5421', 'H0877'], isbe: ['WELL', 'CISTERN; WELL; POOL; AQUEDUCT'], easton: ['WELL', 'CISTERN'] },
  { id: 'scroll', name: 'Scroll', category: 'home', strong: ['H4039', 'G0975'], isbe: ['ROLL (SCROLL)'], easton: ['ROLL'] },
  { id: 'cup', name: 'Cup', category: 'home', strong: ['H3563A', 'G4221'], isbe: ['CUP'], easton: ['CUP'] },
  { id: 'alabaster', name: 'Alabaster jar', category: 'home', strong: ['G0211'], isbe: ['ALABASTER'], easton: ['ALABASTER'] },
  { id: 'wineskin', name: 'Wineskin', category: 'home', strong: ['G0779', 'H4997'], isbe: ['BOTTLE'], easton: ['BOTTLE'] },
  { id: 'bed', name: 'Bed and mat', category: 'home', strong: ['H4296', 'G2825', 'G2895'], isbe: ['BED; BEDCHAMBER; BEDSTEAD'], easton: ['BED'] },
  { id: 'oven', name: 'Oven', category: 'home', strong: ['H8574H', 'G2823'], isbe: [], easton: ['OVEN'] },
  { id: 'table', name: 'Table', category: 'home', strong: ['H7979', 'G5132'], isbe: ['TABLE'], easton: [] },
  { id: 'door', name: 'Door', category: 'home', strong: ['H1817C', 'G2374'], isbe: ['DOOR'], easton: ['DOORS'] },
  { id: 'key', name: 'Key', category: 'home', strong: ['H4668', 'G2807'], isbe: ['KEY'], easton: ['KEY'] },
  { id: 'torch', name: 'Torch', category: 'home', strong: ['H3940'], isbe: ['TORCH'], easton: ['TORCHES'] },
  { id: 'tomb', name: 'Tomb', category: 'home', strong: ['H6913', 'G3419', 'G5028'], isbe: ['BURIAL'], easton: ['SEPULCHRE', 'GRAVE'] },
  // Farming, travel and trade
  { id: 'threshing-floor', name: 'Threshing floor', category: 'work', strong: ['H1637', 'G0257'], isbe: ['THRESHING-FLOOR', 'THRESHING'], easton: ['THRESHING'] },
  { id: 'winepress', name: 'Winepress', category: 'work', strong: ['H1660', 'H3342', 'G3025'], isbe: ['WINE; WINE PRESS'], easton: ['WINE-PRESS'] },
  { id: 'yoke', name: 'Yoke', category: 'work', strong: ['H5923', 'H4133', 'G2218'], isbe: ['YOKE'], easton: ['YOKE'] },
  { id: 'boat', name: 'Boats and ships', category: 'work', strong: ['G4143', 'G4142', 'H0591'], isbe: ['SHIPS AND BOATS'], easton: ['SHIPS'] },
  { id: 'net', name: 'Fishing net', category: 'work', strong: ['G1350', 'G0293', 'G4522'], isbe: ['FISHING'], easton: ['NET', 'FISH-HOOKS'] },
  { id: 'cart', name: 'Cart and wagon', category: 'work', strong: ['H5699'], isbe: ['CART'], easton: ['CART'] },
  { id: 'shekel', name: 'Shekel', category: 'work', strong: ['H8255'], isbe: ['SHEKEL', 'SHEKEL OF THE SANCTUARY; SACRED SHEKEL'], easton: ['SHEKEL'] },
  { id: 'talent', name: 'Talent', category: 'work', strong: ['H3603H', 'G5007'], isbe: ['TALENT'], easton: ['TALENT'] },
  { id: 'denarius', name: 'Denarius', category: 'work', strong: ['G1220'], isbe: ['DENARIUS', 'PENNY'], easton: ['PENNY'] },
  { id: 'sickle', name: 'Sickle', category: 'work', strong: ['H2770', 'G1407'], isbe: ['SICKLE'], easton: ['SICKLE'] },
  { id: 'balance', name: 'Scales (balance)', category: 'work', strong: ['H3976'], isbe: ['BALANCE'], easton: ['BALANCE'] },
  { id: 'brick', name: 'Brick', category: 'work', strong: ['H3843'], isbe: ['BRICK'], easton: ['BRICKS'] },
  { id: 'anchor', name: 'Anchor', category: 'work', strong: ['G0045'], isbe: [], easton: ['ANCHOR'] },
  { id: 'drachma', name: 'Drachma (silver coin)', category: 'work', strong: ['G1406'], isbe: ['DRACHMA; DRAM'], easton: [] },
  { id: 'mite', name: "Lepton (widow's mite)", category: 'work', strong: ['G3016'], isbe: ['MITE'], easton: ['MITE'] },
  { id: 'mina', name: 'Mina (pound)', category: 'work', strong: ['G3414'], isbe: ['POUND'], easton: ['POUND'] },
  // War
  { id: 'chariot', name: 'Chariot', category: 'war', strong: ['H7393G', 'H4818', 'G0716'], isbe: ['CHARIOT'], easton: ['CHARIOT'] },
  { id: 'sword', name: 'Sword', category: 'war', strong: ['H2719', 'G3162', 'G4501'], isbe: ['ARMOR; ARMS > III > 5'], easton: ['SWORD'] },
  { id: 'spear', name: 'Spear', category: 'war', strong: ['H2595', 'H7420', 'G3057'], isbe: ['ARMOR; ARMS > III > 4'], easton: [] },
  { id: 'shield', name: 'Shield', category: 'war', strong: ['H4043', 'H6793C', 'G2375'], isbe: ['ARMOR; ARMS > IV > 1'], easton: ['SHIELD'] },
  { id: 'bow', name: 'Bow and arrows', category: 'war', strong: ['H7198', 'H2671'], isbe: ['ARCHERY', 'ARMOR; ARMS > III > 3'], easton: ['BOW', 'ARROWS'] },
  { id: 'sling', name: 'Sling', category: 'war', strong: ['H7050A'], isbe: ['ARMOR; ARMS > III > 2'], easton: ['SLING'] },
  { id: 'helmet', name: 'Helmet', category: 'war', strong: ['H3553', 'G4030'], isbe: ['ARMOR; ARMS > IV > 2'], easton: ['HELMET'] },
  { id: 'armor', name: 'Armor', category: 'war', strong: ['H8302B', 'G3833'], isbe: ['ARMOR; ARMS'], easton: ['ARMOUR'] },
  { id: 'tower', name: 'Tower', category: 'war', strong: ['H4026M', 'G4444'], isbe: ['FORTIFICATION; FORT; FORTIFIED CITIES; FORTRESS > I > 5', 'CITY > II > 1'], easton: ['TOWERS'] },
  { id: 'gate', name: 'City gate', category: 'war', strong: ['H8179G', 'H8179H', 'G4439', 'G4440'], isbe: ['GATE', 'FORTIFICATION; FORT; FORTIFIED CITIES; FORTRESS > I > 8'], easton: ['GATE'] },
  { id: 'wall', name: 'City wall', category: 'war', strong: ['H2346G'], isbe: ['FORTIFICATION; FORT; FORTIFIED CITIES; FORTRESS > I > 4'], easton: ['WALL'] },
];

// ---------------------------------------------------------------- SWORD zLD reader

function readZld(dir) {
  const conf = fs.readdirSync(path.join(dir, 'mods.d')).map((f) => fs.readFileSync(path.join(dir, 'mods.d', f), 'utf8'))[0];
  if (!/DistributionLicense=Public Domain/i.test(conf)) throw new Error(`${dir} is not marked Public Domain`);
  const base = path.join(dir, conf.match(/DataPath=\.?\/?(.*)/)[1].trim());
  const [idx, dat, zdx, zdt] = ['.idx', '.dat', '.zdx', '.zdt'].map((x) => fs.readFileSync(base + x));
  const blocks = new Map();
  const block = (n) => {
    if (!blocks.has(n)) {
      const raw = zlib.inflateSync(zdt.subarray(zdx.readUInt32LE(n * 8), zdx.readUInt32LE(n * 8) + zdx.readUInt32LE(n * 8 + 4)));
      const entries = [];
      for (let i = 0; i < raw.readUInt32LE(0); i++) {
        const o = raw.readUInt32LE(4 + i * 8);
        entries.push(raw.subarray(o, o + raw.readUInt32LE(8 + i * 8)).toString('utf8').replace(/\0+$/, ''));
      }
      blocks.set(n, entries);
    }
    return blocks.get(n);
  };
  const entries = new Map();
  for (let i = 0; i < idx.length / 8; i++) {
    const rec = dat.subarray(idx.readUInt32LE(i * 8), idx.readUInt32LE(i * 8) + idx.readUInt32LE(i * 8 + 4));
    const nl = rec.indexOf(10);
    if (rec.length - nl - 1 < 8) continue;
    const key = rec.subarray(0, nl).toString('utf8').replace(/\r$/, '');
    entries.set(key.toUpperCase(), block(rec.readUInt32LE(nl + 1))[rec.readUInt32LE(nl + 5)]);
  }
  return entries;
}

// ---------------------------------------------------------------- articles

const OSIS = 'Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev'.split(' ');
const verseId = (book, chapter, verse) => book * 1_000_000 + chapter * 1_000 + verse;

const decode = (s) =>
  s
    .replace(/<lb\s*\/?>/g, ' ')
    .replace(/<\/?hi[^>]*>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));

/**
 * An entry's paragraphs, each a list of pieces: plain text, or [text, verse id] for a verse
 * reference. A reference written as a bare number ("18", "15:4") takes its book, and chapter,
 * from the reference before it: the encyclopedias' own tags for those are sometimes wrong.
 */
function paragraphs(xml, cited) {
  const paras = [];
  for (const [, inner] of xml.matchAll(/<p>([\s\S]*?)<\/p>/g)) {
    const pieces = [];
    let last = null;
    let at = 0;
    for (const m of inner.matchAll(/<ref osisRef="Bible:([^"]+)">([\s\S]*?)<\/ref>/g)) {
      const before = decode(inner.slice(at, m.index));
      if (before) pieces.push(before);
      at = m.index + m[0].length;
      const text = decode(m[2]);
      const [book, chapter, verse] = m[1].split('-')[0].split('.');
      let ref = { book: OSIS.indexOf(book) + 1, chapter: Number(chapter), verse: Number(verse) || 1 };
      const bare = text.trim().match(/^(\d+)(?::(\d+))?/);
      if (last && bare && !/[A-Za-z]/.test(text)) {
        ref = bare[2] ? { book: last.book, chapter: Number(bare[1]), verse: Number(bare[2]) } : { ...last, verse: Number(bare[1]) };
      }
      if (ref.book < 1 || !ref.chapter) {
        pieces.push(text);
        continue;
      }
      last = ref;
      const id = verseId(ref.book, ref.chapter, ref.verse);
      cited.add(id);
      pieces.push([text, id]);
    }
    const rest = decode(inner.slice(at));
    if (rest) pieces.push(rest);
    // Join neighbouring text pieces and tidy spaces.
    const merged = [];
    for (const p of pieces) {
      if (typeof p === 'string' && typeof merged.at(-1) === 'string') merged[merged.length - 1] += p;
      else merged.push(p);
    }
    const tidy = merged.map((p) => (typeof p === 'string' ? p.replace(/\s+/g, ' ') : p));
    if (tidy.some((p) => (typeof p === 'string' ? p.trim() : true))) paras.push(tidy);
  }
  return paras;
}

/** Heading kinds, outermost first: "III." "5." "(10)". */
const KINDS = [/^[IVX]+\./, /^\d+\./, /^\(\d+\)/];
const kindOf = (text) => (text.length < 90 ? KINDS.findIndex((re) => re.test(text)) : -1);

/**
 * The part of an article under a heading path such as ["III", "5"]: in each range, the last
 * heading with that number (the first ones are the table of contents), up to the next heading
 * of the same or an outer kind.
 */
function section(paras, markers) {
  const text = (p) => p.map((x) => (typeof x === 'string' ? x : x[0])).join('').trim();
  let start = 0;
  let end = paras.length;
  const titles = [];
  for (const marker of markers) {
    const kind = KINDS.findIndex((re) => re.test(`${marker}.`) || re.test(marker));
    let found = -1;
    for (let i = start; i < end; i++) {
      const t = text(paras[i]);
      if (kindOf(t) === kind && (t.startsWith(`${marker}.`) || t.startsWith(`${marker} `))) found = i;
    }
    if (found < 0) throw new Error(`no section ${markers.join(' > ')}`);
    let stop = found + 1;
    while (stop < end && !(kindOf(text(paras[stop])) >= 0 && kindOf(text(paras[stop])) <= kind) && !/^LITERATURE/.test(text(paras[stop]))) stop++;
    titles.push(text(paras[found]).replace(/^\S+\s+/, '').replace(/[.:;]$/, ''));
    [start, end] = [found + 1, stop];
  }
  return { paras: paras.slice(start, end), heading: titles.at(-1) };
}

/** A short entry that only points elsewhere ("See ARMOR, III, 5."). */
const isRedirect = (paras) => {
  const all = paras.flat().map((x) => (typeof x === 'string' ? x : x[0])).join(' ');
  return all.length < 160 && /\bsee\b/i.test(all);
};

// ---------------------------------------------------------------- where each object is mentioned

function mentions() {
  const byStrong = new Map();
  for (const o of OBJECTS) for (const s of o.strong) byStrong.set(s, o.id);
  const found = new Map(OBJECTS.map((o) => [o.id, new Set()]));
  const dir = path.join(root, 'src/data/original');
  for (const file of fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f))) {
    const book = Number(file.slice(0, 2));
    JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')).forEach((chapter, c) =>
      chapter.forEach((verse, v) => {
        for (const word of verse) {
          const strong = word[3];
          if (!strong) continue;
          const id = byStrong.get(strong) ?? byStrong.get(strong.slice(0, 5));
          if (id) found.get(id).add(verseId(book, c + 1, v + 1));
        }
      }),
    );
  }
  return found;
}

// ---------------------------------------------------------------- write

const isbe = readZld(isbeDir);
const easton = readZld(eastonDir);
const found = mentions();
// Only this script's files: images.json comes from scripts/import-object-images.mjs.
fs.rmSync(path.join(out, 'articles'), { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'articles'), { recursive: true });

const list = [];
for (const o of OBJECTS) {
  const cited = new Set();
  const take = (source, titles, name) =>
    titles
      .map((spec) => {
        const [named, ...markers] = spec.split(' > ');
        const [title, pick] = named.split(' #');
        const xml = source.get(title);
        if (!xml) return null;
        const whole = paragraphs(xml, new Set());
        if (pick) {
          const [from, to] = pick.split('-');
          const paras = whole.slice(Number(from), to === undefined ? Number(from) + 1 : to ? Number(to) + 1 : undefined);
          for (const p of paras) for (const x of p) if (typeof x !== 'string') cited.add(x[1]);
          return { title, paras, source: name };
        }
        if (!markers.length) return isRedirect(whole) ? null : { title, paras: paragraphs(xml, cited), source: name };
        const { paras, heading } = section(whole, markers);
        for (const p of paras) for (const x of p) if (typeof x !== 'string') cited.add(x[1]);
        return { title, section: heading, paras, source: name };
      })
      .filter((a) => a?.paras.length);
  const article = { easton: take(easton, o.easton, 'easton'), isbe: take(isbe, o.isbe, 'isbe') };
  if (!article.isbe.length) console.warn(`no ISBE article for ${o.id}`);
  for (const v of o.exclude ?? []) found.get(o.id).delete(v);
  const mentioned = [...found.get(o.id)].sort((a, b) => a - b);
  const discussed = [...cited].filter((v) => !found.get(o.id).has(v) && !o.exclude?.includes(v)).sort((a, b) => a - b);
  fs.writeFileSync(path.join(out, 'articles', `${o.id}.json`), JSON.stringify({ ...article, discussed }));
  list.push({ id: o.id, name: o.name, category: o.category, mentioned, discussed });
  console.log(`${o.id.padEnd(16)} ${String(mentioned.length).padStart(5)} verses  ${String(discussed.length).padStart(4)} more discussed`);
}

const header = `// Generated by scripts/import-objects.mjs — do not edit.
// Articles: International Standard Bible Encyclopedia (1915) and Easton's Bible Dictionary (1897),
// public domain, from the CrossWire SWORD library. Verses: STEPBible Hebrew/Greek word tags (CC BY 4.0).
import type { BibleObject, ObjectArticle } from '@/bible/objects';
`;
fs.writeFileSync(
  path.join(out, 'index.ts'),
  `${header}
export const OBJECTS: BibleObject[] = ${JSON.stringify(list)};

export const articleLoaders: Record<string, () => Promise<ObjectArticle>> = {
${OBJECTS.map((o) => `  '${o.id}': () => import('./articles/${o.id}.json').then((m) => m.default as unknown as ObjectArticle),`).join('\n')}
};
`,
);
console.log(`${OBJECTS.length} objects written to ${path.relative(root, out)}`);
