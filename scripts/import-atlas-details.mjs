#!/usr/bin/env node
/**
 * Details for each Atlas place: dictionary text, where it is today, photos and links.
 * Run after scripts/import-atlas.mjs.
 *
 *   node scripts/import-atlas-details.mjs <folder> [--download-photos]
 *
 * Photos are shown straight from Wikimedia Commons, with their author and license.
 * --download-photos also stores each place's main photo with the website. Wikimedia
 * limits bulk downloads, so this goes slowly (hours for all of them) and adds about
 * 60 MB; it can be stopped and run again, and only fetches what is missing.
 *
 * The folder must contain:
 *   from github.com/robertrouse/theographic-bible-metadata (json/): places.json
 *     Easton's Bible Dictionary text (public domain), CC BY-SA 4.0 compilation
 *   from github.com/openbibleinfo/Bible-Geocoding-Data (data/): ancient.jsonl, image.jsonl
 *     OpenBible.info, CC BY 4.0: modern identifications, Wikidata ids, photo list
 * It also reads Wikidata (CC0) for Wikipedia article titles, and downloads each place's
 * main photo from Wikimedia Commons. Network results are cached in the folder, so
 * running it again only fetches what is new.
 *
 * Output:
 *   src/data/atlas/details/<a-z>.json   { [placeId]: Details }  (see src/atlas/details.ts)
 *   src/data/atlas/details/index.ts     lazy loader per first letter
 *   public/atlas/photos/<placeId>.jpg   main photo, 500 px wide (only with --download-photos)
 * Photos keep their own licenses (Creative Commons or public domain); each is stored
 * with its author, license and Commons page, and only freely licensed photos are used.
 */
import { Buffer } from 'node:buffer';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = process.argv[2];
const downloadPhotos = process.argv.includes('--download-photos');
if (!src) {
  console.error('usage: node scripts/import-atlas-details.mjs <folder>');
  process.exit(1);
}
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (name) => JSON.parse(readFileSync(join(src, name), 'utf8'));
const readLines = (name) =>
  readFileSync(join(src, name), 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l));

const USER_AGENT = 'BibleStudyAtlasImporter/1.0 (open-source Bible study app; one-time data import)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const atlasPlaces = JSON.parse(readFileSync(join(root, 'src/data/atlas/places.json'), 'utf8'));
const theographic = new Map(readJson('places.json').map((r) => [r.fields.slug, r.fields]));
const ancient = readLines('ancient.jsonl');
const images = new Map(readLines('image.jsonl').map((i) => [i.id, i]));

// Images by the place (ancient or modern id) they show.
const imagesOf = new Map();
for (const img of images.values())
  for (const id of Object.keys(img.descriptions ?? {})) {
    const list = imagesOf.get(id);
    if (list) list.push(img);
    else imagesOf.set(id, [img]);
  }

// Free licenses only (attribution is shown with every photo).
const LICENSES = {
  'CC-Zero': 'CC0',
  'CC-PD-Mark': 'Public domain',
  PD: 'Public domain',
  'CC-BY-2.0': 'CC BY 2.0',
  'CC-BY-2.5': 'CC BY 2.5',
  'CC-BY-3.0': 'CC BY 3.0',
  'CC-BY-4.0': 'CC BY 4.0',
  'CC-BY-SA-1.0': 'CC BY-SA 1.0',
  'CC-BY-SA-2.0': 'CC BY-SA 2.0',
  'CC-BY-SA-2.5': 'CC BY-SA 2.5',
  'CC-BY-SA-3.0': 'CC BY-SA 3.0',
  'CC-BY-SA-3.0-DE': 'CC BY-SA 3.0 DE',
  'CC-BY-SA-3.0-FR': 'CC BY-SA 3.0 FR',
  'CC-BY-SA-3.0-IGO': 'CC BY-SA 3.0 IGO',
  'CC-BY-SA-4.0': 'CC BY-SA 4.0',
  FAL: 'Free Art License',
  attribution: 'Attribution',
};

const stripTags = (s) => (s ?? '').replace(/<[^>]+>/g, '');
const normalize = (s) => s.toLowerCase().replace(/\s+\d+$/, '').trim();

// OpenBible entries by name, to match each Theographic place.
const ancientByName = new Map();
for (const a of ancient) {
  const key = normalize(a.friendly_id);
  const list = ancientByName.get(key);
  if (list) list.push(a);
  else ancientByName.set(key, [a]);
}

function matchAncient(place) {
  const f = theographic.get(place.id);
  const names = [place.name, f?.kjvName, f?.esvName].filter(Boolean).map(normalize);
  const candidates = [...new Set(names.flatMap((n) => ancientByName.get(n) ?? []))];
  if (!candidates.length) return undefined;
  const mine = new Set(place.refs.map(([v]) => v));
  let best;
  let bestOverlap = 0;
  for (const a of candidates) {
    const overlap = (a.verses ?? []).filter((v) => mine.has(Number(v.sort))).length;
    if (overlap > bestOverlap) {
      best = a;
      bestOverlap = overlap;
    }
  }
  return best ?? (candidates.length === 1 ? candidates[0] : undefined);
}

const wikidataId = (a) =>
  Object.values(a?.linked_data ?? {})
    .map((x) => x?.id)
    .find((id) => /^Q\d+$/.test(id ?? ''));

// --- Wikipedia titles from Wikidata (cached) ---
const wikiCachePath = join(src, 'wikidata-sitelinks.json');
const wikiCache = existsSync(wikiCachePath) ? JSON.parse(readFileSync(wikiCachePath, 'utf8')) : {};
const matches = atlasPlaces.map((p) => [p, matchAncient(p)]);
const qids = [...new Set(matches.map(([, a]) => wikidataId(a)).filter((q) => q && !(q in wikiCache)))];
for (let i = 0; i < qids.length; i += 50) {
  const batch = qids.slice(i, i + 50);
  const url =
    'https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=sitelinks' +
    `&sitefilter=enwiki|zhwiki|eswiki|frwiki&ids=${batch.join('|')}`;
  let res;
  for (let attempt = 0; attempt < 6; attempt++) {
    res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (res.status !== 429) break;
    // Too many requests: wait as asked, or longer each time.
    await sleep((Number(res.headers.get('retry-after')) || 10 * (attempt + 1)) * 1000);
  }
  if (!res.ok) throw new Error(`Wikidata ${res.status}`);
  const data = await res.json();
  for (const q of batch) {
    const links = data.entities?.[q]?.sitelinks ?? {};
    wikiCache[q] = Object.fromEntries(
      Object.entries(links).map(([site, v]) => [site.replace(/wiki$/, ''), v.title]),
    );
  }
  writeFileSync(wikiCachePath, JSON.stringify(wikiCache));
  process.stdout.write(`\rWikidata ${Math.min(i + 50, qids.length)}/${qids.length}`);
  await sleep(1500);
}
if (qids.length) process.stdout.write('\n');

// --- Details per place ---
function eastonText(f) {
  const text = (f?.dictText ?? []).join('\n\n');
  // "[2 Kings 5:12](/2kgs#2Kgs.5.12)" -> "2 Kings 5:12"
  return text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\n{3,}/g, '\n\n').trim();
}

function photosFor(a) {
  if (!a) return [];
  const idents = (a.identifications ?? []).filter((i) => i.id_source === 'modern').map((i) => i.id);
  const order = [a.media?.thumbnail?.image_id, ...[a.id, ...idents].flatMap((id) => (imagesOf.get(id) ?? []).map((i) => i.id))];
  const out = [];
  for (const id of [...new Set(order.filter(Boolean))]) {
    const img = images.get(id);
    if (!img?.file_url || !LICENSES[img.license]) continue;
    const description = stripTags(Object.values(img.descriptions ?? {})[0]);
    const small = (w) =>
      img.width > w && img.thumbnail_url_pattern ? img.thumbnail_url_pattern.replace('####', String(w)) : img.file_url;
    out.push({
      url: small(500),
      thumb: small(330),
      width: img.width,
      height: img.height,
      caption: description,
      credit: img.credit || img.author || 'Unknown',
      license: LICENSES[img.license],
      page: img.credit_url ?? img.url,
    });
    if (out.length >= 4) break;
  }
  return out;
}

const photoDir = join(root, 'public/atlas/photos');
if (downloadPhotos) mkdirSync(photoDir, { recursive: true });

const details = {};
let downloaded = 0;
let withPhotos = 0;
for (const [place, a] of matches) {
  const f = theographic.get(place.id);
  const photos = photosFor(a);
  const q = wikidataId(a);
  const identifications = (a?.identifications ?? [])
    .map((i) => stripTags(i.description))
    .filter(Boolean)
    .slice(0, 4);
  const d = {
    ...(eastonText(f) ? { easton: eastonText(f) } : {}),
    ...(f?.comment ? { note: f.comment } : {}),
    ...(identifications.length ? { identifications } : {}),
    ...(a ? { openbible: `https://www.openbible.info/geo/ancient/${a.url_slug}` } : {}),
    ...(q ? { wikidata: q, wikipedia: wikiCache[q] ?? {} } : {}),
    ...(photos.length ? { photos } : {}),
  };
  // The main photo is stored with the website; the others load from Wikimedia Commons.
  if (photos.length) {
    withPhotos++;
    const file = join(photoDir, `${place.id}.jpg`);
    if (downloadPhotos && !existsSync(file)) {
      for (let attempt = 0; attempt < 6; attempt++) {
        const res = await fetch(photos[0].url, { headers: { 'User-Agent': USER_AGENT } });
        if (res.ok) {
          writeFileSync(file, Buffer.from(await res.arrayBuffer()));
          downloaded++;
          break;
        }
        // Too many requests: wait as long as Wikimedia asks.
        await sleep(res.status === 429 ? (Number(res.headers.get('retry-after')) || 15) * 1000 + 1000 : 2000);
      }
      process.stdout.write(`\rPhotos downloaded: ${downloaded}`);
      await sleep(2000);
    }
    if (existsSync(file)) photos[0].stored = true;
  }
  if (Object.keys(d).length) details[place.id] = d;
}
process.stdout.write('\n');

// Write one file per first letter, loaded when a place is opened.
const outDir = join(root, 'src/data/atlas/details');
mkdirSync(outDir, { recursive: true });
const chunks = {};
for (const [id, d] of Object.entries(details)) {
  const key = /^[a-z]/.test(id) ? id[0] : '_';
  (chunks[key] ??= {})[id] = d;
}
const keys = Object.keys(chunks).sort();
for (const k of keys) writeFileSync(join(outDir, `${k}.json`), JSON.stringify(chunks[k]));
writeFileSync(
  join(outDir, 'index.ts'),
  [
    '// Generated by scripts/import-atlas-details.mjs — do not edit.',
    "import type { PlaceDetails } from '@/atlas/details';",
    '',
    'export const loaders: Record<string, () => Promise<Record<string, PlaceDetails>>> = {',
    ...keys.map(
      (k) => `  '${k}': () => import('./${k}.json').then((m) => m.default as unknown as Record<string, PlaceDetails>),`,
    ),
    '};',
    '',
  ].join('\n'),
);

const matched = matches.filter(([, a]) => a).length;
console.log(
  `${atlasPlaces.length} places: ${matched} matched to OpenBible, ${Object.keys(details).length} with details, ` +
    `${withPhotos} with photos (${downloaded} downloaded now)`,
);
