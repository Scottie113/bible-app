'use dom';

import './leaflet.css';
import './atlas.css';

import L from 'leaflet';
import type { DOMProps } from 'expo/dom';
import { useEffect, useMemo, useRef, useState } from 'react';

import {
  CHRONOLOGIES,
  ERAS,
  TIMELINE_END,
  formatYear,
  fromUssher,
  toUssher,
  type ChronologyId,
} from '@/atlas/chronology';
import { formatRef, fromVerseId, type VerseRef } from '@/bible/verse-id';
import EVENTS from '@/data/atlas/events.json';
import PLACES from '@/data/atlas/places.json';

/**
 * Bible atlas: a map of the places in the Bible with a timeline. Slide to a year and
 * the places mentioned around then are pinned. Runs as a web component ('use dom'),
 * so it is the same on the website and in the phone/tablet apps.
 */
type Props = {
  dark: boolean;
  onOpenVerse: (ref: VerseRef) => Promise<void>;
  dom?: DOMProps;
};

type Place = { id: string; name: string; type: string; lat: number; lon: number; refs: [number, number][] };
type AtlasEvent = { id: string; title: string; start: number; end: number; places: string[]; refs: number[] };

const places = PLACES as Place[];
const events = EVENTS as AtlasEvent[];
const placeById = new Map(places.map((p) => [p.id, p]));

/** Null year = "Beginnings" for chronologies that don't date the time before Abraham. */
type Year = number | null;

const WINDOWS = [1, 10, 50];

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

const SLIDER_MAX = 1000;

function yearAt(position: number, segs: ReturnType<typeof segmentsFor>): Year {
  const p = position / SLIDER_MAX;
  const s = segs.find((x) => p <= x.p1) ?? segs[segs.length - 1];
  if (s.from == null || s.to == null) return null;
  const t = (p - s.p0) / (s.p1 - s.p0 || 1);
  return Math.round(s.from + t * (s.to - s.from));
}

function positionOf(year: Year, segs: ReturnType<typeof segmentsFor>): number {
  if (year == null) {
    const s = segs.find((x) => x.from == null) ?? segs[0];
    return Math.round(((s.p0 + s.p1) / 2) * SLIDER_MAX);
  }
  const s = segs.find((x) => x.from != null && x.to != null && year < x.to) ?? segs[segs.length - 1];
  if (s.from == null || s.to == null) return 0;
  const t = Math.min(1, Math.max(0, (year - s.from) / (s.to - s.from || 1)));
  return Math.round((s.p0 + t * (s.p1 - s.p0)) * SLIDER_MAX);
}

const inWindow = (y: Year, at: Year, w: number) => (at == null ? y == null : y != null && Math.abs(y - at) <= w);

export default function AtlasView({ dark, onOpenVerse }: Props) {
  const [chronology, setChronology] = useState<ChronologyId>(
    () => (CHRONOLOGIES.find((c) => c.id === store.get('chronology'))?.id ?? 'ussher') as ChronologyId,
  );
  const [year, setYear] = useState<Year>(() => {
    const saved = Number(store.get('year'));
    return Number.isFinite(saved) && store.get('year') ? saved : -537; // Return from exile
  });
  const [windowYears, setWindowYears] = useState(() => Number(store.get('window')) || 10);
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

  // Places mentioned within the window, and events happening in it.
  const { pins, current } = useMemo(() => {
    const hits = new Map<string, number[]>();
    for (const { place, refs } of datedPlaces) {
      const v = refs.filter(([, y]) => inWindow(y, year, windowYears)).map(([id]) => id);
      if (v.length) hits.set(place.id, v);
    }
    const cur = datedEvents
      .filter(({ start, end }) =>
        year == null
          ? start == null
          : start != null && end != null && start - windowYears <= year && end + windowYears >= year,
      )
      // Short events first: "Cyrus decree" before "Lifetime of Daniel".
      .sort((a, b) => a.event.end - a.event.start - (b.event.end - b.event.start) || a.event.start - b.event.start);
    for (const { event } of cur) for (const id of event.places) if (!hits.has(id)) hits.set(id, []);
    return { pins: hits, current: cur.map((c) => c.event) };
  }, [datedPlaces, datedEvents, year, windowYears]);

  const selectedEvent = selected?.kind === 'event' ? events.find((e) => e.id === selected.id) : undefined;
  const highlight = useMemo(() => new Set(selectedEvent?.places ?? (selected?.kind === 'place' ? [selected.id] : [])), [selected, selectedEvent]);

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

  // Show the selected event's places.
  useEffect(() => {
    if (!selectedEvent || !map.current) return;
    const pts = selectedEvent.places.map((id) => placeById.get(id)).filter(Boolean) as Place[];
    if (pts.length === 1) map.current.panTo([pts[0].lat, pts[0].lon]);
    else if (pts.length > 1) map.current.fitBounds(L.latLngBounds(pts.map((p) => [p.lat, p.lon])), { padding: [60, 60], maxZoom: 8 });
  }, [selectedEvent]);

  const changeChronology = (id: ChronologyId) => {
    if (id === chronology) return;
    // Keep the same moment: convert through the data's own years.
    const ussher = year == null ? null : toUssher(year, chronology);
    setYear(ussher == null ? fromUssher(-4003, id) : fromUssher(ussher, id));
    setChronology(id);
  };

  const era = segs.find((s) => (year == null ? s.from == null : s.from != null && s.to != null && year < s.to)) ?? segs[segs.length - 1];
  const info = CHRONOLOGIES.find((c) => c.id === chronology)!;
  const selectedPlace = selected?.kind === 'place' ? placeById.get(selected.id) : undefined;

  return (
    <div className={`atlas-root${dark ? ' dark' : ''}`}>
      <div className="atlas-top">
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
              onBack={() => setSelected(null)}
              onOpenVerse={onOpenVerse}
            />
          ) : selectedEvent ? (
            <EventPanel event={selectedEvent} chronology={chronology} onBack={() => setSelected(null)} onOpenVerse={onOpenVerse} onPlace={(id) => setSelected({ kind: 'place', id })} />
          ) : (
            <>
              <h2>{year == null ? 'Beginnings' : formatYear(year)}</h2>
              <div className="atlas-muted">
                {era.name} · {pins.size} {pins.size === 1 ? 'place' : 'places'}
              </div>
              <h3>Happening {year == null ? 'then' : `within ${windowYears} ${windowYears === 1 ? 'year' : 'years'}`}</h3>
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
          <strong>{year == null ? 'Beginnings' : formatYear(year)}</strong>
          <span className="atlas-muted">{era.name}</span>
          <span className="atlas-spacer" />
          <button onClick={() => setYear((y) => (y == null ? y : y - 1))} aria-label="One year earlier">‹</button>
          <button onClick={() => setYear((y) => (y == null ? y : y + 1))} aria-label="One year later">›</button>
          <label className="atlas-muted">
            ±
            <select value={windowYears} onChange={(e) => setWindowYears(Number(e.target.value))}>
              {WINDOWS.map((w) => (
                <option key={w} value={w}>
                  {w} {w === 1 ? 'year' : 'years'}
                </option>
              ))}
            </select>
          </label>
        </div>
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
          aria-valuetext={year == null ? 'Beginnings' : formatYear(year)}
        />
      </div>
      <div className="atlas-credit">
        Places and events: Theographic Bible Metadata (CC BY-SA 4.0), OpenBible.info (CC BY 4.0)
      </div>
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
  onBack,
  onOpenVerse,
}: {
  place: Place;
  verses: number[];
  chronology: ChronologyId;
  onBack: () => void;
  onOpenVerse: Props['onOpenVerse'];
}) {
  const years = place.refs.map(([, y]) => fromUssher(y, chronology)).filter((y): y is number => y != null);
  const first = years.length ? Math.min(...years) : null;
  const last = years.length ? Math.max(...years) : null;
  return (
    <>
      <button className="atlas-back" onClick={onBack}>‹ Back</button>
      <h2>{place.name}</h2>
      <div className="atlas-muted">
        <span className="atlas-dot" style={{ background: colorFor(place.type) }} /> {place.type}
      </div>
      <h3>Mentioned at this time</h3>
      {verses.length ? <VerseList ids={verses} onOpenVerse={onOpenVerse} /> : <div className="atlas-muted">Part of an event at this time.</div>}
      <h3>All mentions</h3>
      <div className="atlas-muted">
        {place.refs.length} verses{first != null && last != null ? `, ${formatYear(first)} – ${formatYear(last)}` : ''}
      </div>
      <VerseList ids={place.refs.map(([v]) => v)} onOpenVerse={onOpenVerse} />
    </>
  );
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
