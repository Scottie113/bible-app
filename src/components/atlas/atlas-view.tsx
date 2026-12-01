'use dom';

import './leaflet.css';
import './atlas.css';

import L from 'leaflet';
import type { DOMProps } from 'expo/dom';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import {
  CHRONOLOGIES,
  ERAS,
  TIMELINE_END,
  formatYear,
  fromUssher,
  toUssher,
  type ChronologyId,
} from '@/atlas/chronology';
import {
  events,
  placeById,
  places,
  placesInVerse,
  suggest,
  verseYear,
  type AtlasEvent,
  type Focus,
  type Place,
  type Suggestion,
} from '@/atlas/search';
import { loadDetails, storedPhotoUrl, type PlaceDetails } from '@/atlas/details';
import { findRefs } from '@/bible/find-refs';
import { formatRef, fromVerseId, type VerseRef } from '@/bible/verse-id';
import type { Locale } from '@/i18n';

/**
 * Bible atlas: a map of the places in the Bible with a timeline. Slide to a year and
 * the places mentioned around then are pinned. Search a person, place, book, chapter
 * or event and the timeline steps through the years it appears in.
 * Runs as a web component ('use dom'), so it is the same on the website and in the apps.
 */
type Props = {
  dark: boolean;
  /** Interface language: picks the Wikipedia language. */
  locale: Locale;
  onOpenVerse: (ref: VerseRef) => Promise<void>;
  dom?: DOMProps;
};

/** Null year = "Beginnings" for chronologies that don't date the time before Abraham. */
type Year = number | null;

const WINDOWS = [0, 1, 10, 50];
const windowLabel = (w: number) => (w === 0 ? 'same year' : `±${w} ${w === 1 ? 'year' : 'years'}`);

// Timeline room per era (busy, well-documented eras get more).
const ERA_WEIGHT: Record<string, number> = {
  beginnings: 6, patriarchs: 9, egypt: 5, exodus: 5, judges: 9, kingdom: 8,
  divided: 13, exile: 6, persian: 10, greek: 6, roman: 13, church: 9,
};

const TYPE_COLOR: Record<string, string> = {
  City: '#c0392b', Region: '#8e44ad', Country: '#8e44ad', Mountain: '#7f5a2b', Water: '#2471a3',
  River: '#2471a3', Island: '#16a085', Valley: '#4d8b31', Landmark: '#d68910',
};
const colorFor = (type: string) => TYPE_COLOR[type] ?? '#566573';

const KIND_LABEL: Record<Suggestion['kind'], string> = {
  year: 'Date', person: 'Person', place: 'Place', book: 'Book', chapter: 'Passage', event: 'Event', messiah: 'Prophecy',
};

const store = {
  get(key: string) {
    try {
      return localStorage.getItem(`bible-app/v1/atlas-${key}`);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(`bible-app/v1/atlas-${key}`, value);
    } catch {}
  },
};

/** The timeline's segments for a chronology: each era from..to in that chronology's years. */
function segmentsFor(chronology: ChronologyId) {
  const out: { key: string; name: string; from: Year; to: Year; weight: number }[] = [];
  ERAS.forEach((era, i) => {
    const nextStart = ERAS[i + 1]?.start ?? TIMELINE_END;
    const from = fromUssher(era.start, chronology);
    const to = fromUssher(nextStart, chronology);
    if (from == null || to == null) {
      // An era this chronology doesn't date (Beginnings) is a single stop.
      out.push({ key: era.key, name: era.name, from: null, to: null, weight: 3 });
    } else {
      out.push({ key: era.key, name: era.name, from, to, weight: ERA_WEIGHT[era.key] });
    }
  });
  const total = out.reduce((n, s) => n + s.weight, 0);
  let at = 0;
  return out.map((s) => {
    const seg = { ...s, p0: at / total, p1: (at + s.weight) / total };
    at += s.weight;
    return seg;
  });
}
type Segments = ReturnType<typeof segmentsFor>;

const SLIDER_MAX = 1000;

function yearAt(position: number, segs: Segments): Year {
  const p = position / SLIDER_MAX;
  const s = segs.find((x) => p <= x.p1) ?? segs[segs.length - 1];
  if (s.from == null || s.to == null) return null;
  const t = (p - s.p0) / (s.p1 - s.p0 || 1);
  return Math.round(s.from + t * (s.to - s.from));
}

function positionOf(year: Year, segs: Segments): number {
  if (year == null) {
    const s = segs.find((x) => x.from == null) ?? segs[0];
    return Math.round(((s.p0 + s.p1) / 2) * SLIDER_MAX);
  }
  const s = segs.find((x) => x.from != null && x.to != null && year < x.to) ?? segs[segs.length - 1];
  if (s.from == null || s.to == null) return 0;
  const t = Math.min(1, Math.max(0, (year - s.from) / (s.to - s.from || 1)));
  return Math.round((s.p0 + t * (s.p1 - s.p0)) * SLIDER_MAX);
}

const eraOf = (year: Year, segs: Segments) =>
  segs.find((s) => (year == null ? s.from == null : s.from != null && s.to != null && year < s.to)) ?? segs[segs.length - 1];

const inWindow = (y: Year, at: Year, w: number) => (at == null ? y == null : y != null && Math.abs(y - at) <= w);
const yearLabel = (y: Year) => (y == null ? 'Beginnings' : formatYear(y));

export default function AtlasView({ dark, locale, onOpenVerse }: Props) {
  const [chronology, setChronology] = useState<ChronologyId>(
    () => (CHRONOLOGIES.find((c) => c.id === store.get('chronology'))?.id ?? 'ussher') as ChronologyId,
  );
  const [year, setYear] = useState<Year>(() => {
    const saved = store.get('year');
    return saved && Number.isFinite(Number(saved)) ? Number(saved) : -537; // Return from exile
  });
  const [windowYears, setWindowYears] = useState(() => {
    const saved = Number(store.get('window'));
    return WINDOWS.includes(saved) && store.get('window') ? saved : 10;
  });
  const [focus, setFocus] = useState<Focus | null>(null);
  const [selected, setSelected] = useState<{ kind: 'place' | 'event'; id: string } | null>(null);
  const [showInfo, setShowInfo] = useState(false);

  useEffect(() => store.set('chronology', chronology), [chronology]);
  useEffect(() => store.set('year', year == null ? '' : String(year)), [year]);
  useEffect(() => store.set('window', String(windowYears)), [windowYears]);

  const segs = useMemo(() => segmentsFor(chronology), [chronology]);

  // Every mention's year in the chosen chronology.
  const datedPlaces = useMemo(
    () => places.map((p) => ({ place: p, refs: p.refs.map(([v, y]) => [v, fromUssher(y, chronology)] as [number, Year]) })),
    [chronology],
  );
  const datedEvents = useMemo(
    () => events.map((e) => ({ event: e, start: fromUssher(e.start, chronology), end: fromUssher(e.end, chronology) })),
    [chronology],
  );

  // A search: its verses by year, and the timeline's stops (each year it appears in).
  const focused = useMemo(() => {
    if (!focus) return null;
    const verses = focus.verses.map((v) => [v, fromUssher(verseYear(v), chronology)] as [number, Year]);
    const keys = new Map<string, Year>();
    for (const [, y] of verses) keys.set(String(y), y);
    const stops = [...keys.values()].sort((a, b) => (a == null ? -1 : b == null ? 1 : a - b));
    const allPlaces = new Set(focus.places ?? []);
    for (const v of focus.verses) for (const p of placesInVerse.get(v) ?? []) allPlaces.add(p);
    return { verses, stops, allPlaces };
  }, [focus, chronology]);

  // What the map and panel show at the current year.
  const { pins, current, focusVerses } = useMemo(() => {
    const hits = new Map<string, number[]>();
    let fv: number[] = [];
    if (focused) {
      fv = focused.verses.filter(([, y]) => inWindow(y, year, windowYears)).map(([v]) => v);
      for (const v of fv)
        for (const p of placesInVerse.get(v) ?? []) {
          const list = hits.get(p);
          if (list) list.push(v);
          else hits.set(p, [v]);
        }
      for (const p of focus?.places ?? []) if (!hits.has(p)) hits.set(p, []);
    } else {
      for (const { place, refs } of datedPlaces) {
        const v = refs.filter(([, y]) => inWindow(y, year, windowYears)).map(([id]) => id);
        if (v.length) hits.set(place.id, v);
      }
    }
    const inFocus = focused ? new Set(fv) : null;
    const cur = datedEvents
      .filter(({ start, end }) =>
        year == null ? start == null : start != null && end != null && start - windowYears <= year && end + windowYears >= year,
      )
      // With a search, only events that share its verses.
      .filter(({ event }) => !inFocus || event.refs.some((v) => inFocus.has(v)))
      // Short events first: "Cyrus decree" before "Lifetime of Daniel".
      .sort((a, b) => a.event.end - a.event.start - (b.event.end - b.event.start) || a.event.start - b.event.start);
    if (!focused) for (const { event } of cur) for (const id of event.places) if (!hits.has(id)) hits.set(id, []);
    return { pins: hits, current: cur.map((c) => c.event), focusVerses: fv };
  }, [focused, focus, datedPlaces, datedEvents, year, windowYears]);

  const selectedEvent = selected?.kind === 'event' ? events.find((e) => e.id === selected.id) : undefined;
  const highlight = useMemo(
    () =>
      new Set([
        ...(focus?.places ?? []),
        ...(selectedEvent?.places ?? (selected?.kind === 'place' ? [selected.id] : [])),
      ]),
    [selected, selectedEvent, focus],
  );

  // --- map ---
  const mapEl = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!mapEl.current || map.current) return;
    const m = L.map(mapEl.current, { center: [32.5, 38], zoom: 5, minZoom: 3, maxZoom: 11, worldCopyJump: true });
    L.tileLayer('https://dh.gu.se/tiles/imperium/{z}/{x}/{y}.png', {
      maxZoom: 11,
      attribution:
        'Map: <a href="https://imperium.ahlfeldt.se/" target="_blank" rel="noreferrer">Digital Atlas of the Roman Empire</a>, Johan Åhlfeldt, CC BY 4.0',
    }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    // The container can change size after it first appears.
    const resize = new ResizeObserver(() => m.invalidateSize());
    resize.observe(mapEl.current);
    return () => {
      resize.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layer.current;
    if (!group) return;
    group.clearLayers();
    const ordered = [...pins].sort((a, b) => Number(highlight.has(a[0])) - Number(highlight.has(b[0])));
    for (const [id, verses] of ordered) {
      const p = placeById.get(id);
      if (!p) continue;
      const on = highlight.has(id);
      const marker = L.circleMarker([p.lat, p.lon], {
        radius: Math.min(14, 5 + Math.sqrt(verses.length) * 1.6) + (on ? 3 : 0),
        color: on ? '#111' : '#fff',
        weight: on ? 3 : 1.5,
        fillColor: colorFor(p.type),
        fillOpacity: 0.9,
      });
      marker.bindTooltip(`${p.name}${verses.length ? ` · ${verses.length}` : ''}`, { direction: 'top', offset: [0, -6] });
      marker.on('click', () => setSelected({ kind: 'place', id }));
      marker.addTo(group);
    }
  }, [pins, highlight]);

  const fitTo = (ids: Iterable<string>) => {
    const pts = [...ids].map((id) => placeById.get(id)).filter(Boolean) as Place[];
    if (!map.current || !pts.length) return;
    if (pts.length === 1) map.current.setView([pts[0].lat, pts[0].lon], Math.max(map.current.getZoom(), 7), { animate: false });
    else map.current.fitBounds(L.latLngBounds(pts.map((p) => [p.lat, p.lon])), { padding: [40, 40], maxZoom: 8, animate: false });
  };

  // Show the selected event's places.
  useEffect(() => {
    if (selectedEvent) fitTo(selectedEvent.places);
  }, [selectedEvent]);

  const changeChronology = (id: ChronologyId) => {
    if (id === chronology) return;
    // Keep the same moment: convert through the data's own years.
    const ussher = year == null ? null : toUssher(year, chronology);
    setYear(ussher == null ? fromUssher(-4003, id) : fromUssher(ussher, id));
    setChronology(id);
  };

  const openFocus = (f: Focus) => {
    const verses = f.verses.map((v) => [v, fromUssher(verseYear(v), chronology)] as [number, Year]);
    // Start at the first year with something on the map.
    const start = verses.find(([v]) => placesInVerse.has(v)) ?? verses[0];
    setFocus(f);
    setSelected(null);
    setWindowYears(0);
    if (start) setYear(start[1]);
    // A place: zoom to it. Anything else: show everywhere it happens.
    const all = new Set(f.places ?? []);
    if (f.kind !== 'place') for (const v of f.verses) for (const p of placesInVerse.get(v) ?? []) all.add(p);
    fitTo(all);
  };

  const pick = (s: Suggestion) => {
    if (s.kind === 'year') {
      setFocus(null);
      setSelected(null);
      setYear(s.year);
    } else openFocus(s.make());
  };

  const era = eraOf(year, segs);
  const info = CHRONOLOGIES.find((c) => c.id === chronology)!;
  const selectedPlace = selected?.kind === 'place' ? placeById.get(selected.id) : undefined;

  // Focus timeline: one step per year the search appears in.
  const stops = focused?.stops ?? [];
  const distance = (s: Year) => (s == null || year == null ? (s === year ? 0 : Infinity) : Math.abs(s - year));
  const stopIndex = stops.reduce<number>((best, s, i) => (distance(s) < distance(stops[best]) ? i : best), 0);

  return (
    <div className={`atlas-root${dark ? ' dark' : ''}`}>
      <div className="atlas-top">
        <SearchBox onPick={pick} />
        <span className="atlas-label">Dates by</span>
        <div className="atlas-segmented" role="radiogroup" aria-label="Chronology">
          {CHRONOLOGIES.map((c) => (
            <button
              key={c.id}
              role="radio"
              aria-checked={c.id === chronology}
              className={c.id === chronology ? 'on' : ''}
              onClick={() => changeChronology(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
        <button className="atlas-info-btn" onClick={() => setShowInfo((s) => !s)} aria-expanded={showInfo}>
          {showInfo ? 'Hide' : 'About these dates'}
        </button>
      </div>
      {showInfo && (
        <div className="atlas-info">
          <strong>{info.scholars}</strong>
          <div>{info.summary}</div>
          <div className="atlas-muted">
            Dates in the ancient world are estimates. Where these scholars differ most is before King David; from the
            Persian period on, Persian, Greek and Roman records fix the dates.
          </div>
        </div>
      )}

      <div className="atlas-main">
        <div ref={mapEl} className="atlas-map" />

        <aside className="atlas-panel">
          {selectedPlace ? (
            <PlacePanel
              place={selectedPlace}
              verses={pins.get(selectedPlace.id) ?? []}
              chronology={chronology}
              locale={locale}
              onBack={() => setSelected(null)}
              onOpenVerse={onOpenVerse}
            />
          ) : selectedEvent ? (
            <EventPanel
              event={selectedEvent}
              chronology={chronology}
              onBack={() => setSelected(null)}
              onOpenVerse={onOpenVerse}
              onPlace={(id) => setSelected({ kind: 'place', id })}
            />
          ) : (
            <>
              {focus && (
                <div className="atlas-focus">
                  <div>
                    <strong>{focus.label}</strong>
                    {focus.sub && <div className="atlas-muted">{focus.sub}</div>}
                    <div className="atlas-muted">
                      {focus.kind === 'book' || focus.kind === 'chapter'
                        ? ''
                        : `${focus.verses.length.toLocaleString()} ${focus.verses.length === 1 ? 'verse' : 'verses'} · `}
                      {stops.length}{' '}
                      {stops.length === 1 ? 'point in time' : 'points in time'}
                    </div>
                  </div>
                  <button onClick={() => setFocus(null)} aria-label="Clear search">
                    ✕
                  </button>
                </div>
              )}
              <h2>{yearLabel(year)}</h2>
              <div className="atlas-muted">
                {era.name} · {pins.size} {pins.size === 1 ? 'place' : 'places'}
              </div>
              {focus && (
                <>
                  <h3>Verses at this time</h3>
                  {focusVerses.length ? (
                    <VerseList ids={focusVerses} onOpenVerse={onOpenVerse} />
                  ) : (
                    <div className="atlas-muted">None at this time. Slide the timeline.</div>
                  )}
                  {pins.size > 0 && (
                    <>
                      <h3>Places</h3>
                      <div className="atlas-refs">
                        {[...pins.keys()].map((id) => (
                          <button key={id} onClick={() => setSelected({ kind: 'place', id })}>
                            {placeById.get(id)?.name ?? id}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}
              <h3>{focus ? 'Events' : `Happening ${year == null ? 'then' : windowYears ? `within ${windowYears} ${windowYears === 1 ? 'year' : 'years'}` : 'this year'}`}</h3>
              {current.length === 0 && <div className="atlas-muted">No recorded events. Slide the timeline.</div>}
              <ul className="atlas-list">
                {current.slice(0, 40).map((e) => (
                  <li key={e.id}>
                    <button onClick={() => setSelected({ kind: 'event', id: e.id })}>
                      <span>{e.title}</span>
                      <span className="atlas-muted">{rangeLabel(e, chronology)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>

      <div className="atlas-timeline">
        <div className="atlas-year">
          <strong>{yearLabel(year)}</strong>
          <span className="atlas-muted">{focus ? focus.label : era.name}</span>
          <span className="atlas-spacer" />
          {focus ? (
            <>
              <button onClick={() => setYear(stops[Math.max(0, stopIndex - 1)])} aria-label="Previous point in time">‹</button>
              <button onClick={() => setYear(stops[Math.min(stops.length - 1, stopIndex + 1)])} aria-label="Next point in time">›</button>
            </>
          ) : (
            <>
              <button onClick={() => setYear((y) => (y == null ? y : y - 1))} aria-label="One year earlier">‹</button>
              <button onClick={() => setYear((y) => (y == null ? y : y + 1))} aria-label="One year later">›</button>
            </>
          )}
          <select value={windowYears} onChange={(e) => setWindowYears(Number(e.target.value))} aria-label="How wide a time">
            {WINDOWS.map((w) => (
              <option key={w} value={w}>
                {windowLabel(w)}
              </option>
            ))}
          </select>
        </div>
        {focus ? (
          <>
            <div className="atlas-ticks" aria-hidden>
              {stops.map((s, i) => (
                <button
                  key={String(s)}
                  className={i === stopIndex ? 'on' : ''}
                  style={{ left: `${stops.length > 1 ? (i / (stops.length - 1)) * 100 : 50}%` }}
                  title={yearLabel(s)}
                  onClick={() => setYear(s)}
                />
              ))}
            </div>
            <input
              className="atlas-slider"
              type="range"
              min={0}
              max={Math.max(0, stops.length - 1)}
              value={stopIndex}
              onChange={(e) => setYear(stops[Number(e.target.value)])}
              aria-label="Point in time"
              aria-valuetext={yearLabel(year)}
            />
            <div className="atlas-ends atlas-muted">
              <span>{stops.length ? yearLabel(stops[0]) : ''}</span>
              <button onClick={() => setFocus(null)}>Show all of history</button>
              <span>{stops.length ? yearLabel(stops[stops.length - 1]) : ''}</span>
            </div>
          </>
        ) : (
          <>
            <div className="atlas-eras" aria-hidden>
              {segs.map((s, i) => (
                <button
                  key={s.key}
                  className={`${s.key === era.key ? 'on' : ''} ${i % 2 ? 'alt' : ''}`}
                  style={{ width: `${(s.p1 - s.p0) * 100}%` }}
                  title={s.name}
                  onClick={() => setYear(s.from)}>
                  {s.name}
                </button>
              ))}
            </div>
            <input
              className="atlas-slider"
              type="range"
              min={0}
              max={SLIDER_MAX}
              value={positionOf(year, segs)}
              onChange={(e) => setYear(yearAt(Number(e.target.value), segs))}
              aria-label="Year"
              aria-valuetext={yearLabel(year)}
            />
          </>
        )}
      </div>
      <div className="atlas-credit">
        Places and events: Theographic Bible Metadata (CC BY-SA 4.0), OpenBible.info (CC BY 4.0)
      </div>
    </div>
  );
}

function SearchBox({ onPick }: { onPick: (s: Suggestion) => void }) {
  const [text, setText] = useState('');
  const [results, setResults] = useState<Suggestion[]>([]);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const request = useRef(0);

  useEffect(() => {
    const n = ++request.current;
    suggest(text).then((r) => {
      if (n !== request.current) return;
      setResults(r);
      setActive(0);
    });
  }, [text]);

  const choose = (s: Suggestion) => {
    onPick(s);
    setText(s.label);
    setOpen(false);
  };

  return (
    <div className="atlas-search">
      <input
        type="search"
        value={text}
        placeholder="Search people, places, books, dates…"
        aria-label="Search"
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive((a) => Math.min(results.length - 1, a + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((a) => Math.max(0, a - 1));
          } else if (e.key === 'Enter' && results[active]) {
            choose(results[active]);
          } else if (e.key === 'Escape') setOpen(false);
        }}
      />
      {open && results.length > 0 && (
        <ul className="atlas-suggest" role="listbox">
          {results.map((s, i) => (
            <li key={`${s.kind}-${s.label}-${i}`} role="option" aria-selected={i === active}>
              <button className={i === active ? 'on' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(s)}>
                <span className="atlas-kind">{KIND_LABEL[s.kind]}</span>
                <span>
                  {s.label}
                  {'sub' in s && s.sub && <span className="atlas-muted"> · {s.sub}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function rangeLabel(e: AtlasEvent, chronology: ChronologyId) {
  const s = fromUssher(e.start, chronology);
  const en = fromUssher(e.end, chronology);
  if (s == null) return 'Beginnings';
  return en != null && en !== s ? `${formatYear(s)} – ${formatYear(en)}` : formatYear(s);
}

function VerseList({ ids, onOpenVerse }: { ids: number[]; onOpenVerse: Props['onOpenVerse'] }) {
  const [all, setAll] = useState(false);
  const shown = all ? ids : ids.slice(0, 30);
  return (
    <div className="atlas-refs">
      {shown.map((id) => (
        <button key={id} onClick={() => onOpenVerse(fromVerseId(id))}>
          {formatRef(fromVerseId(id))}
        </button>
      ))}
      {!all && ids.length > shown.length && <button onClick={() => setAll(true)}>+{ids.length - shown.length} more</button>}
    </div>
  );
}

function PlacePanel({
  place,
  verses,
  chronology,
  locale,
  onBack,
  onOpenVerse,
}: {
  place: Place;
  verses: number[];
  chronology: ChronologyId;
  locale: Locale;
  onBack: () => void;
  onOpenVerse: Props['onOpenVerse'];
}) {
  const years = place.refs.map(([, y]) => fromUssher(y, chronology)).filter((y): y is number => y != null);
  const first = years.length ? Math.min(...years) : null;
  const last = years.length ? Math.max(...years) : null;
  // Details load per place; until they arrive for this place, show "Loading".
  const [loaded, setLoaded] = useState<{ id: string; details: PlaceDetails | null } | null>(null);
  const details = loaded?.id === place.id ? loaded.details : undefined;

  useEffect(() => {
    let live = true;
    loadDetails(place.id)
      .then((d) => live && setLoaded({ id: place.id, details: d ?? null }))
      .catch(() => live && setLoaded({ id: place.id, details: null }));
    return () => {
      live = false;
    };
  }, [place.id]);

  const idents = details?.identifications ?? [];
  return (
    <>
      <button className="atlas-back" onClick={onBack}>‹ Back</button>
      {details?.photos && <Photos key={place.id} placeId={place.id} photos={details.photos} />}
      <h2>{place.name}</h2>
      <div className="atlas-muted">
        <span className="atlas-dot" style={{ background: colorFor(place.type) }} /> {place.type}
        {details?.note ? ` · ${details.note}` : ''}
      </div>
      {idents.length > 0 && (
        <div className="atlas-today">
          <span className="atlas-muted">Today: </span>
          {idents[0]}
          {idents.length > 1 && <span className="atlas-muted"> (other proposals: {idents.slice(1).join(', ')})</span>}
        </div>
      )}

      <h3>Mentioned at this time</h3>
      {verses.length ? <VerseList ids={verses} onOpenVerse={onOpenVerse} /> : <div className="atlas-muted">Part of an event at this time.</div>}
      <h3>All mentions</h3>
      <div className="atlas-muted">
        {place.refs.length} verses{first != null && last != null ? `, ${formatYear(first)} – ${formatYear(last)}` : ''}
      </div>
      <VerseList ids={place.refs.map(([v]) => v)} onOpenVerse={onOpenVerse} />

      {details === undefined && <div className="atlas-muted atlas-loading">Loading…</div>}
      {details?.wikipedia && <WikipediaSummary titles={details.wikipedia} locale={locale} />}
      {details?.easton && (
        <>
          <h3>Easton’s Bible Dictionary</h3>
          <Collapsible>
            <LinkedText text={details.easton} onOpenVerse={onOpenVerse} />
          </Collapsible>
          <div className="atlas-source">M. G. Easton, Illustrated Bible Dictionary (1897), public domain</div>
        </>
      )}
      {details && (details.openbible || details.wikidata) && (
        <>
          <h3>Learn more</h3>
          <div className="atlas-links">
            {details.openbible && (
              <a href={details.openbible} target="_blank" rel="noreferrer">
                OpenBible.info: identifications, maps and evidence
              </a>
            )}
            {details.wikidata && (
              <a href={`https://www.wikidata.org/wiki/${details.wikidata}`} target="_blank" rel="noreferrer">
                Wikidata
              </a>
            )}
          </div>
        </>
      )}
    </>
  );
}

/** Photos of the place: the first stored with the website, the rest from Wikimedia Commons. */
function Photos({ placeId, photos }: { placeId: string; photos: PlaceDetails['photos'] & object }) {
  const [index, setIndex] = useState(0);
  const photo = photos[Math.min(index, photos.length - 1)];
  const src = photo.stored ? storedPhotoUrl(placeId) : index === 0 ? photo.url : photo.thumb;
  return (
    <figure className="atlas-photo">
      <a href={photo.page} target="_blank" rel="noreferrer">
        <img src={src} alt={photo.caption} loading="lazy" />
      </a>
      {photos.length > 1 && (
        <div className="atlas-photo-nav">
          {photos.map((p, i) => (
            <button key={p.page} className={i === index ? 'on' : ''} onClick={() => setIndex(i)} aria-label={`Photo ${i + 1}`} />
          ))}
        </div>
      )}
      <figcaption>
        {photo.caption && <span>{photo.caption}. </span>}
        <span className="atlas-muted">
          Photo: {photo.credit},{' '}
          <a href={photo.page} target="_blank" rel="noreferrer">
            {photo.license}
          </a>
        </span>
      </figcaption>
    </figure>
  );
}

const WIKI_LANG: Record<Locale, { site: 'en' | 'zh' | 'es' | 'fr'; variant?: string }> = {
  en: { site: 'en' },
  'zh-Hans': { site: 'zh', variant: 'zh-hans' },
  'zh-Hant': { site: 'zh', variant: 'zh-hant' },
  es: { site: 'es' },
  fr: { site: 'fr' },
};

type Summary = { extract: string; url: string; site: string };

/** The article's opening paragraph, fetched live in the reader's language (English if missing). */
function WikipediaSummary({ titles, locale }: { titles: NonNullable<PlaceDetails['wikipedia']>; locale: Locale }) {
  const [fetched, setFetched] = useState<{ key: string; summary: Summary } | null>(null);
  const key = `${locale}|${titles.en ?? ''}|${titles.zh ?? ''}`;
  const summary = fetched?.key === key ? fetched.summary : null;
  useEffect(() => {
    let live = true;
    const want = WIKI_LANG[locale];
    const site = titles[want.site] ? want.site : titles.en ? 'en' : undefined;
    if (!site) return;
    const title = titles[site]!;
    const headers: Record<string, string> = {};
    if (site === 'zh' && want.variant) headers['Accept-Language'] = want.variant;
    fetch(`https://${site}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`, { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (live && j?.extract)
          setFetched({
            key,
            summary: {
              extract: j.extract,
              url: j.content_urls?.desktop?.page ?? `https://${site}.wikipedia.org/wiki/${encodeURIComponent(title)}`,
              site,
            },
          });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [titles, locale, key]);
  if (!summary) return null;
  return (
    <>
      <h3>Wikipedia</h3>
      <p className="atlas-text">{summary.extract}</p>
      <div className="atlas-source">
        From{' '}
        <a href={summary.url} target="_blank" rel="noreferrer">
          Wikipedia
        </a>{' '}
        ({summary.site}), CC BY-SA 4.0
      </div>
    </>
  );
}

/** Long text shows its start, with "Read more". */
function Collapsible({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`atlas-collapsible${open ? ' open' : ''}`}>
      <div className="atlas-text">{children}</div>
      <button onClick={() => setOpen((o) => !o)}>{open ? 'Show less' : 'Read more'}</button>
    </div>
  );
}

/** Text with its Bible references as links. */
function LinkedText({ text, onOpenVerse }: { text: string; onOpenVerse: Props['onOpenVerse'] }) {
  const parts: ReactNode[] = [];
  let at = 0;
  for (const f of findRefs(text)) {
    if (f.start > at) parts.push(text.slice(at, f.start));
    parts.push(
      <button key={f.start} className="atlas-inline-ref" onClick={() => onOpenVerse({ ...f.ref, verse: f.ref.verse || 1 })}>
        {f.text}
      </button>,
    );
    at = f.end;
  }
  parts.push(text.slice(at));
  return <>{parts}</>;
}

function EventPanel({
  event,
  chronology,
  onBack,
  onOpenVerse,
  onPlace,
}: {
  event: AtlasEvent;
  chronology: ChronologyId;
  onBack: () => void;
  onOpenVerse: Props['onOpenVerse'];
  onPlace: (id: string) => void;
}) {
  return (
    <>
      <button className="atlas-back" onClick={onBack}>‹ Back</button>
      <h2>{event.title}</h2>
      <div className="atlas-muted">{rangeLabel(event, chronology)}</div>
      {event.places.length > 0 && (
        <>
          <h3>Where</h3>
          <div className="atlas-refs">
            {event.places.map((id) => (
              <button key={id} onClick={() => onPlace(id)}>
                {placeById.get(id)?.name ?? id}
              </button>
            ))}
          </div>
        </>
      )}
      <h3>Verses</h3>
      <VerseList ids={event.refs} onOpenVerse={onOpenVerse} />
    </>
  );
}
