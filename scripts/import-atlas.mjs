#!/usr/bin/env node
/**
 * Import Bible places and events for the Atlas page.
 *
 *   node scripts/import-atlas.mjs <folder>
 *
 * The folder must contain, from github.com/robertrouse/theographic-bible-metadata (json/):
 *   places.json, events.json, verses.json, people.json
 * Theographic Bible Metadata is CC BY-SA 4.0 (Robert Rouse); its place coordinates come
 * from OpenBible.info (CC BY 4.0) and its descriptions from Easton's Bible Dictionary (public domain).
 * The files written here are shared under the same CC BY-SA 4.0 license.
 *
 * Years are astronomical (0 = 1 BC, -1 = 2 BC) and follow Theographic, which uses
 * Ussher's chronology. src/atlas/chronology.ts converts them to the other scholars'.
 *
 * Output:
 *   src/data/atlas/places.json  [{ id, name, type, lat, lon, refs: [[verseId, year], ...] }]
 *   src/data/atlas/events.json  [{ id, title, start, end, places: [placeId], refs: [verseId] }]
 *   src/data/atlas/people.json  [{ id, name, of?, n, v: [verseId | [first, last]] }]  (for search)
 *   src/data/atlas/verse-years.json  [[verseId, year], ...] where the year changes
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = process.argv[2];
if (!src) {
  console.error('usage: node scripts/import-atlas.mjs <folder with Theographic json files>');
  process.exit(1);
}
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => JSON.parse(readFileSync(join(src, name), 'utf8'));

const places = read('places.json');
const events = read('events.json');
const verses = read('verses.json');

/** "7D", "3M", "110Y" -> years. */
function durationYears(d) {
  const m = /^(\d+(?:\.\d+)?)([DMY])$/.exec(d ?? '');
  if (!m) return 0;
  const n = Number(m[1]);
  return m[2] === 'Y' ? n : m[2] === 'M' ? n / 12 : n / 365;
}

const eventById = new Map(
  events.map((r) => {
    const start = Number(r.fields.startDate);
    return [r.id, { start, years: durationYears(r.fields.duration) }];
  }),
);

// The year of each verse. A verse's own year has mistakes (John 2 is dated 4 BC), so a
// short event the verse belongs to wins; then the verse's year; then a long event's start
// (e.g. "Lifetime of Daniel"); then the nearest dated verse before it in the same book.
const verseRows = verses
  .map((r) => ({ rec: r.id, id: Number(r.fields.verseID), f: r.fields }))
  .sort((a, b) => a.id - b.id);
const yearOf = new Map(); // verse id -> year
const idOfRecord = new Map(); // Theographic record id -> verse id
let lastBook = 0;
let last = null;
const undatedAtBookStart = [];
for (const v of verseRows) {
  idOfRecord.set(v.rec, v.id);
  const book = Math.floor(v.id / 1_000_000);
  if (book !== lastBook) {
    lastBook = book;
    last = null;
    undatedAtBookStart.length = 0;
  }
  const evs = (v.f.event ?? []).map((id) => eventById.get(id)).filter(Boolean);
  const short = evs.filter((e) => e.years <= 2).sort((a, b) => a.years - b.years)[0];
  const long = evs.sort((a, b) => a.years - b.years)[0];
  let y = short?.start ?? v.f.yearNum ?? long?.start ?? last;
  if (y == null) {
    undatedAtBookStart.push(v.id);
    continue;
  }
  y = Math.round(y);
  yearOf.set(v.id, y);
  // Verses at the start of a book with no year take the first year found.
  for (const id of undatedAtBookStart.splice(0)) yearOf.set(id, y);
  last = y;
}

const placeOut = [];
const placeIdOfRecord = new Map();
for (const r of places) {
  const f = r.fields;
  const lat = Number(f.latitude ?? f.openBibleLat);
  const lon = Number(f.longitude ?? f.openBibleLong);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || (!lat && !lon)) continue;
  const refs = (f.verses ?? [])
    .map((rec) => idOfRecord.get(rec))
    .filter((id) => id != null && yearOf.has(id))
    .sort((a, b) => a - b)
    .map((id) => [id, yearOf.get(id)]);
  if (!refs.length) continue;
  placeIdOfRecord.set(r.id, f.slug);
  placeOut.push({
    id: f.slug,
    name: f.displayTitle ?? f.kjvName,
    type: f.featureSubType && f.featureSubType !== f.featureType ? f.featureSubType : (f.featureType ?? 'Place'),
    lat: Math.round(lat * 1e4) / 1e4,
    lon: Math.round(lon * 1e4) / 1e4,
    refs,
  });
}

const eventOut = [];
for (const r of events) {
  const f = r.fields;
  const start = Number(f.startDate);
  if (!Number.isFinite(start)) continue;
  const years = durationYears(f.duration);
  const located = (f.locations ?? []).map((id) => placeIdOfRecord.get(id)).filter(Boolean);
  // Without stated locations, use the places named in its verses (most mentioned first).
  const counts = new Map();
  for (const id of f['places (from verses)'] ?? []) {
    const p = placeIdOfRecord.get(id);
    if (p) counts.set(p, (counts.get(p) ?? 0) + 1);
  }
  const fromVerses = [...counts].sort((a, b) => b[1] - a[1]).map(([p]) => p).slice(0, 4);
  eventOut.push({
    id: String(f.eventID),
    title: f.title,
    start: Math.round(start),
    end: Math.round(start + Math.max(0, years - 1 / 365)),
    places: located.length ? [...new Set(located)] : fromVerses,
    refs: (f.verses ?? []).map((rec) => idOfRecord.get(rec)).filter((id) => id != null).sort((a, b) => a - b),
  });
}
eventOut.sort((a, b) => a.start - b.start || a.end - b.end);

// Consecutive verse ids as [first, last] (a single verse stays a number).
function runs(ids) {
  const out = [];
  for (const id of ids) {
    const last = out[out.length - 1];
    if (last && id === last[1] + 1) last[1] = id;
    else out.push([id, id]);
  }
  return out.map(([a, b]) => (a === b ? a : [a, b]));
}

// People, for search: name, a short "son of ..." to tell people with the same name apart.
const people = read('people.json');
const personName = new Map(people.map((r) => [r.id, r.fields.name]));
const peopleOut = people
  .map((r) => {
    const f = r.fields;
    const ids = (f.verses ?? [])
      .map((rec) => idOfRecord.get(rec))
      .filter((id) => id != null)
      .sort((a, b) => a - b);
    const parent = personName.get(f.father?.[0]) ?? personName.get(f.mother?.[0]);
    const parentWord = f.gender === 'Female' ? 'daughter' : 'son';
    return {
      id: f.slug,
      name: f.name,
      ...(parent ? { of: `${parentWord} of ${parent}` } : {}),
      n: ids.length,
      v: runs(ids),
    };
  })
  .filter((p) => p.n > 0)
  .sort((a, b) => b.n - a.n);

// The year of every verse, as change points: [[verseId, year], ...] sorted; a verse has the
// year of the nearest change point at or before it.
const yearRuns = [];
for (const v of verseRows) {
  const y = yearOf.get(v.id);
  if (y == null) continue;
  if (!yearRuns.length || yearRuns[yearRuns.length - 1][1] !== y) yearRuns.push([v.id, y]);
}

const out = join(root, 'src/data/atlas');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'places.json'), JSON.stringify(placeOut));
writeFileSync(join(out, 'events.json'), JSON.stringify(eventOut));
writeFileSync(join(out, 'people.json'), JSON.stringify(peopleOut));
writeFileSync(join(out, 'verse-years.json'), JSON.stringify(yearRuns));
console.log(`${peopleOut.length} people, ${yearRuns.length} verse-year change points`);
console.log(
  `${placeOut.length} places, ${placeOut.reduce((n, p) => n + p.refs.length, 0)} place mentions, ` +
    `${eventOut.length} events (${eventOut.filter((e) => e.places.length).length} with places), ` +
    `${verseRows.length - yearOf.size} verses without a year`,
);
