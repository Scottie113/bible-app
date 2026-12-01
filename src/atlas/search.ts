/**
 * Atlas data and search: places, events, people and the year of every verse.
 * A search result becomes a Focus: a set of verses. The timeline then steps through
 * the years those verses happen in, and the map pins their places.
 */
import { BOOKS, bookName, normalizeName } from '@/bible/books';
import { formatRef, fromVerseId, parseRef } from '@/bible/verse-id';
import EVENTS from '@/data/atlas/events.json';
import PLACES from '@/data/atlas/places.json';
import VERSE_YEARS from '@/data/atlas/verse-years.json';

import { HISTORY } from './history';
import { MESSIANIC_PROPHECIES } from './prophecies';

export type Place = { id: string; name: string; type: string; lat: number; lon: number; refs: [number, number][] };
export type AtlasEvent = { id: string; title: string; start: number; end: number; places: string[]; refs: number[] };
type Person = { id: string; name: string; of?: string; n: number; v: (number | [number, number])[] };

export const places = PLACES as Place[];
export const events = EVENTS as AtlasEvent[];
export const placeById = new Map(places.map((p) => [p.id, p]));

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

const words = (n: number) => `${n.toLocaleString()} ${n === 1 ? 'verse' : 'verses'}`;
const firstRef = (ids: number[]) => (ids.length ? `first in ${formatRef(fromVerseId(ids[0]))}` : '');

/** Verses of a book or chapter: those that name a place, plus where the year changes. */
function versesIn(from: number, to: number) {
  const ids = new Set<number>();
  for (const v of placesInVerse.keys()) if (v >= from && v <= to) ids.add(v);
  for (const [v] of yearRuns) if (v >= from && v <= to) ids.add(v);
  return [...ids].sort((a, b) => a - b);
}

const messiahFocus = (): Focus => ({
  kind: 'messiah',
  label: 'Prophecies of the Messiah',
  sub: `${MESSIANIC_PROPHECIES.length} Old Testament verses`,
  verses: MESSIANIC_PROPHECIES,
});

/** Parse "538 BC", "AD 30", "30 AD", "1446 bc", "1446 BCE". */
function parseYear(q: string): number | undefined {
  const m = q.trim().match(/^(?:(ad|ce)\s*)?(\d{1,4})\s*(bc|bce|b\.c\.?|ad|a\.d\.?|ce)?$/i);
  if (!m || (!m[1] && !m[3])) return undefined;
  const n = Number(m[2]);
  const era = (m[1] ?? m[3]).toLowerCase().replace(/\./g, '');
  return era.startsWith('b') ? 1 - n : n;
}

/** Suggestions for what someone typed, best first. */
export async function suggest(query: string): Promise<Suggestion[]> {
  const q = normalizeName(query);
  if (q.length < 2) return [];
  const out: Suggestion[] = [];

  const year = parseYear(query);
  if (year != null) out.push({ kind: 'year', label: `Go to ${year <= 0 ? `${1 - year} BC` : `AD ${year}`}`, year });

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
      sub: `${b.chapters} chapters`,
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
      sub: [p.of, words(p.n), p.of ? '' : firstRef(ids)].filter(Boolean).join(' · '),
      make: () => ({
        kind: 'person',
        label: p.name,
        sub: isJesus ? 'with the Old Testament prophecies about him' : p.of,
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
        label: 'Jesus Christ',
        sub: `${words(ids.length)} · with the prophecies about him`,
        make: () => ({
          kind: 'person',
          label: 'Jesus',
          sub: 'with the Old Testament prophecies about him',
          verses: [...new Set([...ids, ...MESSIANIC_PROPHECIES])].sort((a, b) => a - b),
        }),
      });
    }
    const f = messiahFocus();
    out.push({ kind: 'messiah', label: f.label, sub: f.sub, make: messiahFocus });
  }

  // Places.
  for (const p of places.filter((x) => normalizeName(x.name).startsWith(q)).sort((a, b) => b.refs.length - a.refs.length).slice(0, 5)) {
    out.push({
      kind: 'place',
      label: p.name,
      sub: `${p.type} · ${words(p.refs.length)}`,
      make: () => ({ kind: 'place', label: p.name, sub: p.type, verses: p.refs.map(([v]) => v), places: [p.id] }),
    });
  }

  // History and evidence: title, place or source contains the words.
  for (const h of HISTORY.filter((x) => normalizeName(`${x.title} ${x.place} ${x.source}`).includes(q)).slice(0, 5)) {
    out.push({ kind: h.kind, label: h.title, sub: h.place, id: h.id });
  }

  // Events whose title contains the words.
  for (const e of events.filter((x) => normalizeName(x.title).includes(q)).slice(0, 4)) {
    out.push({
      kind: 'event',
      label: e.title,
      make: () => ({ kind: 'event', label: e.title, verses: e.refs, places: e.places }),
    });
  }
  return out;
}
