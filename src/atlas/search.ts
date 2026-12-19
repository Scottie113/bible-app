/**
 * Atlas data and search: places, events, people and the year of every verse.
 * A search result becomes a Focus: a set of verses. The timeline then steps through
 * the years those verses happen in, and the map pins their places.
 */
import { BOOKS, bookName, normalizeName } from '@/bible/books';
import { formatRef, fromVerseId, parseRef } from '@/bible/verse-id';
import PLACE_NAMES from '@/data/atlas/place-names.json';
import { getLocale, t, type Locale, type TKey } from '@/i18n';
import EVENT_TITLES from '@/data/atlas/event-titles.json';
import EVENTS from '@/data/atlas/events.json';
import PLACES from '@/data/atlas/places.json';
import VERSE_YEARS from '@/data/atlas/verse-years.json';

import { HISTORY, historyText } from './history';
import { MESSIANIC_PROPHECIES } from './prophecies';

export type Place = { id: string; name: string; type: string; lat: number; lon: number; refs: [number, number][] };
export type AtlasEvent = { id: string; title: string; start: number; end: number; places: string[]; refs: number[] };
type Person = {
  id: string;
  name: string;
  /** Father (or mother) and whether the person is a woman, to tell people with one name apart. */
  parent?: string;
  female?: true;
  n: number;
  v: (number | [number, number])[];
};

export const places = PLACES as Place[];
export const events = EVENTS as AtlasEvent[];
export const placeById = new Map(places.map((p) => [p.id, p]));

/** Place names in other languages (from Wikidata), by place id. */
const placeNames = PLACE_NAMES as Record<string, Partial<Record<Exclude<Locale, 'en'>, string>>>;

/** A place's name in the interface language, or its English (KJV) name. */
export function placeName(p: Place): string;
export function placeName(p: Place | undefined): string | undefined;
export function placeName(p: Place | undefined) {
  if (!p) return undefined;
  const locale = getLocale();
  return (locale === 'en' ? undefined : placeNames[p.id]?.[locale]) ?? p.name;
}

/** Event titles in other languages (machine-translated, then reviewed by hand), by event id. */
const eventTitles = EVENT_TITLES as Record<string, Partial<Record<Exclude<Locale, 'en'>, string>>>;

/** An event's title in the interface language, or its English title. */
export function eventTitle(e: AtlasEvent) {
  const locale = getLocale();
  return (locale === 'en' ? undefined : eventTitles[e.id]?.[locale]) ?? e.title;
}

/** Places named in each verse. */
export const placesInVerse = new Map<number, string[]>();
for (const p of places) {
  for (const [v] of p.refs) {
    const list = placesInVerse.get(v);
    if (list) list.push(p.id);
    else placesInVerse.set(v, [p.id]);
  }
}

const yearRuns = VERSE_YEARS as [number, number][];
/** The (Ussher) year of a verse. */
export function verseYear(id: number): number {
  let lo = 0;
  let hi = yearRuns.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (yearRuns[mid][0] <= id) lo = mid;
    else hi = mid - 1;
  }
  return yearRuns[lo][1];
}

let peoplePromise: Promise<Person[]> | null = null;
/** People are loaded the first time someone searches. */
export const loadPeople = () =>
  (peoplePromise ??= import('@/data/atlas/people.json').then((m) => m.default as unknown as Person[]));

const expand = (v: Person['v']) =>
  v.flatMap((x) => (Array.isArray(x) ? Array.from({ length: x[1] - x[0] + 1 }, (_, i) => x[0] + i) : [x]));

export type FocusKind = 'person' | 'place' | 'book' | 'chapter' | 'event' | 'messiah';

export type Focus = {
  kind: FocusKind;
  label: string;
  sub?: string;
  verses: number[];
  /** The searched place, or an event's places: always pinned and outlined. */
  places?: string[];
};

export type Suggestion =
  | { kind: 'year'; label: string; year: number }
  | { kind: 'history' | 'evidence'; label: string; sub?: string; id: string }
  | { kind: FocusKind; label: string; sub?: string; make: () => Focus };

const words = (n: number) => t('atlas.verses', { n });
const firstRef = (ids: number[]) => (ids.length ? t('atlas.firstIn', { ref: formatRef(fromVerseId(ids[0])) }) : '');
const relation = (p: Person) => (p.parent ? t(p.female ? 'atlas.daughterOf' : 'atlas.sonOf', { name: p.parent }) : undefined);

/** Verses of a book or chapter: those that name a place, plus where the year changes. */
function versesIn(from: number, to: number) {
  const ids = new Set<number>();
  for (const v of placesInVerse.keys()) if (v >= from && v <= to) ids.add(v);
  for (const [v] of yearRuns) if (v >= from && v <= to) ids.add(v);
  return [...ids].sort((a, b) => a - b);
}

const messiahFocus = (): Focus => ({
  kind: 'messiah',
  label: t('atlas.messiahProphecies'),
  sub: t('atlas.otVerses', { n: MESSIANIC_PROPHECIES.length }),
  verses: MESSIANIC_PROPHECIES,
});

/**
 * Parse a year in any app language: "538 BC", "AD 30", "1446 BCE", "公元前538年", "公元30年",
 * "538 a. C.", "30 d. C.", "538 av. J.-C.", "30 apr. J.-C.".
 */
function parseYear(q: string): number | undefined {
  const text = q.trim().toLowerCase().replace(/\s+/g, ' ');
  const zh = text.match(/^(公元前|前|公元)\s*(\d{1,4})\s*年?$/);
  if (zh) return zh[1] === '公元' ? Number(zh[2]) : 1 - Number(zh[2]);
  const m = text.match(
    /^(?:(ad|ce)\s*)?(\d{1,4})\s*(bce?|b\.c\.?|ad|a\.d\.?|ce|a\. ?c\.?|d\. ?c\.?|av\. ?j\.?-?c\.?|apr\. ?j\.?-?c\.?)?$/,
  );
  if (!m || (!m[1] && !m[3])) return undefined;
  const n = Number(m[2]);
  const era = (m[1] ?? m[3]).replace(/[\s.]/g, '');
  const before = era.startsWith('b') || era === 'ac' || era.startsWith('av');
  return before ? 1 - n : n;
}

/** Suggestions for what someone typed, best first. */
export async function suggest(query: string): Promise<Suggestion[]> {
  const q = normalizeName(query);
  if (q.length < 2) return [];
  const out: Suggestion[] = [];

  const year = parseYear(query);
  if (year != null)
    out.push({
      kind: 'year',
      label: t('atlas.goTo', { date: year <= 0 ? t('atlas.bc', { y: 1 - year }) : t('atlas.ad', { y: year }) }),
      year,
    });

  // A chapter or verse: "Daniel 5", "Juan 3:16".
  const ref = parseRef(query);
  if (ref) {
    const from = ref.book * 1_000_000 + ref.chapter * 1_000 + (ref.verse || 1);
    const to = ref.book * 1_000_000 + ref.chapter * 1_000 + (ref.verse ? (ref.endVerse ?? ref.verse) : 999);
    const label = formatRef({ ...ref, verse: ref.verse }, ref.endVerse);
    out.push({ kind: 'chapter', label, make: () => ({ kind: 'chapter', label, verses: versesIn(from, to) }) });
  }

  // Books by name in any app language.
  for (const b of BOOKS) {
    const names = [b.name, ...b.localNames, ...b.aliases].map(normalizeName);
    if (!names.some((n) => n.startsWith(q))) continue;
    const label = bookName(b.id);
    out.push({
      kind: 'book',
      label,
      sub: t('atlas.chapters', { n: b.chapters }),
      make: () => ({ kind: 'book', label, verses: versesIn(b.id * 1_000_000, b.id * 1_000_000 + 999_999) }),
    });
    if (out.filter((s) => s.kind === 'book').length >= 3) break;
  }

  const messiah = /^(mess|mesi|christ|cristo|jesus|jesu|jes|耶稣|耶穌|基督|弥赛亚|彌賽亞)/.test(q);

  // People (with the messianic prophecies added to Jesus).
  const people = await loadPeople();
  const matches = people.filter((p) => normalizeName(p.name).startsWith(q)).slice(0, 6);
  for (const p of matches) {
    const isJesus = p.id === 'jesus_905';
    const ids = expand(p.v);
    out.push({
      kind: 'person',
      label: p.name,
      sub: [relation(p), words(p.n), p.parent ? '' : firstRef(ids)].filter(Boolean).join(' · '),
      make: () => ({
        kind: 'person',
        label: p.name,
        sub: isJesus ? t('atlas.withProphecies') : relation(p),
        verses: isJesus ? [...new Set([...ids, ...MESSIANIC_PROPHECIES])].sort((a, b) => a - b) : ids,
      }),
    });
  }
  if (messiah) {
    const jesus = people.find((p) => p.id === 'jesus_905');
    if (jesus && !matches.includes(jesus)) {
      const ids = expand(jesus.v);
      out.push({
        kind: 'person',
        label: t('atlas.jesusChrist'),
        sub: `${words(ids.length)} · ${t('atlas.withProphecies')}`,
        make: () => ({
          kind: 'person',
          label: t('atlas.jesusChrist'),
          sub: t('atlas.withProphecies'),
          verses: [...new Set([...ids, ...MESSIANIC_PROPHECIES])].sort((a, b) => a - b),
        }),
      });
    }
    const f = messiahFocus();
    out.push({ kind: 'messiah', label: f.label, sub: f.sub, make: messiahFocus });
  }

  // Places, by their English name or their name in any app language.
  const placeMatches = places
    .filter((x) => [x.name, ...Object.values(placeNames[x.id] ?? {})].some((n) => normalizeName(n).startsWith(q)))
    .sort((a, b) => b.refs.length - a.refs.length)
    .slice(0, 5);
  for (const p of placeMatches) {
    const name = placeName(p);
    const type = t(`atlas.type.${p.type}` as TKey);
    out.push({
      kind: 'place',
      label: name,
      sub: `${type} · ${words(p.refs.length)}`,
      make: () => ({ kind: 'place', label: name, sub: type, verses: p.refs.map(([v]) => v), places: [p.id] }),
    });
  }

  // History and evidence: title, place or source contains the words.
  const historyMatches = HISTORY.filter((x) => {
    const local = historyText(x);
    return normalizeName(`${x.title} ${x.place} ${x.source} ${local.title} ${local.place}`).includes(q);
  }).slice(0, 5);
  for (const h of historyMatches) out.push({ kind: h.kind, label: historyText(h).title, sub: historyText(h).place, id: h.id });

  // Events whose title (English or the interface language) contains the words.
  for (const e of events.filter((x) => normalizeName(`${x.title} ${eventTitle(x)}`).includes(q)).slice(0, 4)) {
    out.push({
      kind: 'event',
      label: eventTitle(e),
      make: () => ({ kind: 'event', label: eventTitle(e), verses: e.refs, places: e.places }),
    });
  }
  return out;
}
