'use dom';

import './leaflet.css';
import './atlas.css';

import L from 'leaflet';
import type { DOMProps } from 'expo/dom';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import {
  CHRONOLOGIES,
  chronologyText,
  ERAS,
  TIMELINE_END,
  formatYear,
  fromUssher,
  toUssher,
  type ChronologyId,
} from '@/atlas/chronology';
import {
  eventTitle,
  events,
  placeById,
  placeName,
  places,
  placesInVerse,
  suggest,
  verseYear,
  type AtlasEvent,
  type Focus,
  type Place,
  type Suggestion,
} from '@/atlas/search';
import { loadDetails, loadEastonTranslation, storedPhotoUrl, type PlaceDetails } from '@/atlas/details';
import { HISTORY, historyById, historyText, type HistoryEntry } from '@/atlas/history';
import { findRefs } from '@/bible/find-refs';
import { formatRef, fromVerseId, type VerseRef } from '@/bible/verse-id';
import { setCurrentLocale, t, type Locale, type TKey } from '@/i18n';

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
const windowLabel = (w: number) => (w === 0 ? t('atlas.sameYear') : t('atlas.window', { n: w }));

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

/** Past zoom 11 (the last level of map tiles) the tiles are enlarged. */
const MAX_ZOOM = 15;

/** A marker on the map, for finding every marker under a tap. */
type Target = {
  latlng: L.LatLng;
  radius: number;
  label: string;
  color?: string;
  diamond?: HistoryEntry['kind'];
  select: () => void;
};

/**
 * A tap on a marker: if other markers overlap it there, list them all in a small popup to
 * choose from (with a button to zoom in until they separate); otherwise open it straight away.
 */
function tapMarker(m: L.Map, e: L.LeafletMouseEvent, tapped: Target, targets: Target[]) {
  L.DomEvent.stopPropagation(e);
  const at = m.latLngToContainerPoint(e.latlng);
  const here = targets.filter((x) => m.latLngToContainerPoint(x.latlng).distanceTo(at) <= x.radius + 4);
  if (here.length < 2) return tapped.select();
  const box = L.DomUtil.create('div', 'atlas-pick');
  // The list opens under the finger; ignore the rest of the tap that opened it.
  box.style.pointerEvents = 'none';
  setTimeout(() => (box.style.pointerEvents = ''), 400);
  L.DomUtil.create('div', 'atlas-pick-title', box).textContent = t('atlas.pickPlace', { n: here.length });
  for (const x of here.reverse()) {
    const button = L.DomUtil.create('button', '', box);
    button.type = 'button';
    const mark = L.DomUtil.create('span', x.diamond ? `atlas-hist-key ${x.diamond}` : 'atlas-dot', button);
    if (x.color) mark.style.background = x.color;
    button.append(` ${x.label}`);
    button.onclick = () => {
      m.closePopup();
      x.select();
    };
  }
  if (m.getZoom() < m.getMaxZoom()) {
    const zoom = L.DomUtil.create('button', 'atlas-pick-zoom', box);
    zoom.type = 'button';
    zoom.textContent = t('atlas.zoomHere');
    zoom.onclick = () => {
      m.closePopup();
      m.setView(e.latlng, Math.min(m.getMaxZoom(), m.getZoom() + 3));
    };
  }
  L.popup({ closeButton: true, autoPan: true, className: 'atlas-pick-popup', offset: [0, -4] })
    .setLatLng(e.latlng)
    .setContent(box)
    .openOn(m);
}

const KIND_LABEL: Record<Suggestion['kind'], TKey> = {
  year: 'atlas.kind.year', person: 'atlas.kind.person', place: 'atlas.kind.place', book: 'atlas.kind.book',
  chapter: 'atlas.kind.chapter', event: 'atlas.kind.event', messiah: 'atlas.kind.messiah',
  history: 'atlas.history', evidence: 'atlas.evidence',
};

/** Place type in the interface language ("City", "城市"...). */
const typeName = (type: string) => t(`atlas.type.${type}` as TKey) ?? type;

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
      out.push({ key: era.key, name: t(`atlas.era.${era.key}` as TKey), from: null, to: null, weight: 3 });
    } else {
      out.push({ key: era.key, name: t(`atlas.era.${era.key}` as TKey), from, to, weight: ERA_WEIGHT[era.key] });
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
const yearLabel = (y: Year) => (y == null ? t('atlas.beginnings') : formatYear(y));

export default function AtlasView({ dark, locale, onOpenVerse }: Props) {
  // Text inside this component (and verse references) follow the interface language.
  setCurrentLocale(locale);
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
  const [selected, setSelected] = useState<{ kind: 'place' | 'event' | 'history'; id: string } | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [showHistory, setShowHistory] = useState(() => store.get('history') !== 'off');
  useEffect(() => store.set('history', showHistory ? 'on' : 'off'), [showHistory]);

  useEffect(() => store.set('chronology', chronology), [chronology]);
  useEffect(() => store.set('year', year == null ? '' : String(year)), [year]);
  useEffect(() => store.set('window', String(windowYears)), [windowYears]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- era names follow the language
  const segs = useMemo(() => segmentsFor(chronology), [chronology, locale]);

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

  // History and evidence: shown when its own date, or the Bible verses it relates to
  // (in the chosen chronology), fall in the window. With a search, only those sharing its verses.
  const history = useMemo(() => {
    if (!showHistory || year == null) return [];
    const inFocus = focus ? new Set(focus.verses) : null;
    return HISTORY.filter((h) => {
      if (inFocus && !h.verses.some((v) => inFocus.has(v))) return false;
      if (h.start - windowYears <= year && h.end + windowYears >= year) return true;
      return h.verses.some((v) => inWindow(fromUssher(verseYear(v), chronology), year, windowYears));
    });
  }, [showHistory, year, windowYears, focus, chronology]);

  const selectedEvent = selected?.kind === 'event' ? events.find((e) => e.id === selected.id) : undefined;
  const selectedHistory = selected?.kind === 'history' ? historyById.get(selected.id) : undefined;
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
    // The map's tiles stop at zoom 11; past that Leaflet enlarges them, so places that sit
    // close together (Jerusalem and its neighbours) can still be pulled apart.
    const m = L.map(mapEl.current, { center: [32.5, 38], zoom: 5, minZoom: 3, maxZoom: MAX_ZOOM, worldCopyJump: true });
    L.tileLayer('https://dh.gu.se/tiles/imperium/{z}/{x}/{y}.png', {
      maxZoom: MAX_ZOOM,
      maxNativeZoom: 11,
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
    const m = map.current;
    if (!group || !m) return;
    group.clearLayers();
    m.closePopup();
    // Everything drawn, so a tap can find all the markers under the finger.
    const targets: Target[] = [];
    const ordered = [...pins].sort((a, b) => Number(highlight.has(a[0])) - Number(highlight.has(b[0])));
    for (const [id, verses] of ordered) {
      const p = placeById.get(id);
      if (!p) continue;
      const on = highlight.has(id);
      const radius = Math.min(14, 5 + Math.sqrt(verses.length) * 1.6) + (on ? 3 : 0);
      const marker = L.circleMarker([p.lat, p.lon], {
        radius,
        color: on ? '#111' : '#fff',
        weight: on ? 3 : 1.5,
        fillColor: colorFor(p.type),
        fillOpacity: 0.9,
      });
      marker.bindTooltip(`${placeName(p)}${verses.length ? ` · ${verses.length}` : ''}`, { direction: 'top', offset: [0, -6] });
      const target: Target = {
        latlng: L.latLng(p.lat, p.lon),
        radius,
        label: placeName(p),
        color: colorFor(p.type),
        select: () => setSelected({ kind: 'place', id }),
      };
      targets.push(target);
      marker.on('click', (e) => tapMarker(m, e, target, targets));
      marker.addTo(group);
    }
    // History and evidence: diamonds, drawn above the places.
    for (const h of history) {
      const on = selectedHistory?.id === h.id;
      const marker = L.marker([h.lat, h.lon], {
        icon: L.divIcon({
          className: `atlas-hist ${h.kind}${on ? ' on' : ''}`,
          html: '<span></span>',
          iconSize: on ? [22, 22] : [16, 16],
        }),
        zIndexOffset: on ? 1000 : 500,
        keyboard: false,
      });
      marker.bindTooltip(`${t(h.kind === 'evidence' ? 'atlas.evidence' : 'atlas.history')}: ${historyText(h).title}`, {
        direction: 'top',
        offset: [0, -8],
      });
      const target: Target = {
        latlng: L.latLng(h.lat, h.lon),
        radius: on ? 11 : 8,
        label: `${t(h.kind === 'evidence' ? 'atlas.evidence' : 'atlas.history')}: ${historyText(h).title}`,
        diamond: h.kind,
        select: () => setSelected({ kind: 'history', id: h.id }),
      };
      targets.push(target);
      marker.on('click', (e) => tapMarker(m, e, target, targets));
      marker.addTo(group);
    }
    // locale: names and tooltips follow the language.
  }, [pins, highlight, history, selectedHistory, locale]);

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
    } else if (s.kind === 'history' || s.kind === 'evidence') {
      const h = historyById.get(s.id);
      if (!h) return;
      setFocus(null);
      setShowHistory(true);
      setYear(h.start);
      setSelected({ kind: 'history', id: h.id });
      map.current?.setView([h.lat, h.lon], Math.max(map.current.getZoom(), 6), { animate: false });
    } else if ('make' in s) openFocus(s.make());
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
        <span className="atlas-label">{t('atlas.datesBy')}</span>
        <div className="atlas-segmented" role="radiogroup" aria-label={t('atlas.chronology')}>
          {CHRONOLOGIES.map((c) => (
            <button
              key={c.id}
              role="radio"
              aria-checked={c.id === chronology}
              className={c.id === chronology ? 'on' : ''}
              onClick={() => changeChronology(c.id)}>
              {chronologyText(c.id).label}
            </button>
          ))}
        </div>
        <button className="atlas-info-btn" onClick={() => setShowInfo((s) => !s)} aria-expanded={showInfo}>
          {showInfo ? t('atlas.hide') : t('atlas.aboutDates')}
        </button>
        <label className="atlas-toggle">
          <input type="checkbox" checked={showHistory} onChange={(e) => setShowHistory(e.target.checked)} />
          <span className="atlas-hist-key history" /> {t('atlas.history')}
          <span className="atlas-hist-key evidence" /> {t('atlas.evidence')}
        </label>
      </div>
      {showInfo && (
        <div className="atlas-info">
          <strong>{chronologyText(info.id).scholars}</strong>
          <div>{chronologyText(info.id).summary}</div>
          <div className="atlas-muted">{t('atlas.datesNote')}</div>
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
          ) : selectedHistory ? (
            <HistoryPanel
              entry={selectedHistory}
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
                        : `${t('atlas.verses', { n: focus.verses.length })} · `}
                      {t('atlas.points', { n: stops.length })}
                    </div>
                  </div>
                  <button onClick={() => setFocus(null)} aria-label={t('atlas.clearSearch')}>
                    ✕
                  </button>
                </div>
              )}
              <h2>{yearLabel(year)}</h2>
              <div className="atlas-muted">
                {era.name} · {t('atlas.places', { n: pins.size })}
              </div>
              {focus && (
                <>
                  <h3>{t('atlas.versesNow')}</h3>
                  {focusVerses.length ? (
                    <VerseList ids={focusVerses} onOpenVerse={onOpenVerse} />
                  ) : (
                    <div className="atlas-muted">{t('atlas.noneNow')}</div>
                  )}
                  {pins.size > 0 && (
                    <>
                      <h3>{t('atlas.placesHeading')}</h3>
                      <div className="atlas-refs">
                        {[...pins.keys()].map((id) => (
                          <button key={id} onClick={() => setSelected({ kind: 'place', id })}>
                            {placeName(placeById.get(id)) ?? id}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}
              {history.length > 0 && (
                <>
                  <h3>{t('atlas.historyAndEvidence')}</h3>
                  <ul className="atlas-list">
                    {history.map((h) => (
                      <li key={h.id}>
                        <button onClick={() => setSelected({ kind: 'history', id: h.id })}>
                          <span>
                            <span className={`atlas-hist-key ${h.kind}`} /> {historyText(h).title}
                          </span>
                          <span className="atlas-muted">
                            {t(h.kind === 'evidence' ? 'atlas.evidence' : 'atlas.history')} · {historyDate(h)} ·{' '}
                            {historyText(h).place}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <h3>
                {focus
                  ? t('atlas.events')
                  : year == null
                    ? t('atlas.happeningThen')
                    : windowYears
                      ? t('atlas.happeningWithin', { n: windowYears })
                      : t('atlas.happeningThisYear')}
              </h3>
              {current.length === 0 && <div className="atlas-muted">{t('atlas.noEvents')}</div>}
              <ul className="atlas-list">
                {current.slice(0, 40).map((e) => (
                  <li key={e.id}>
                    <button onClick={() => setSelected({ kind: 'event', id: e.id })}>
                      <span>{eventTitle(e)}</span>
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
              <button onClick={() => setYear(stops[Math.max(0, stopIndex - 1)])} aria-label={t('atlas.prevPoint')}>‹</button>
              <button onClick={() => setYear(stops[Math.min(stops.length - 1, stopIndex + 1)])} aria-label={t('atlas.nextPoint')}>›</button>
            </>
          ) : (
            <>
              <button onClick={() => setYear((y) => (y == null ? y : y - 1))} aria-label={t('atlas.yearEarlier')}>‹</button>
              <button onClick={() => setYear((y) => (y == null ? y : y + 1))} aria-label={t('atlas.yearLater')}>›</button>
            </>
          )}
          <select value={windowYears} onChange={(e) => setWindowYears(Number(e.target.value))} aria-label={t('atlas.windowLabel')}>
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
              aria-label={t('atlas.pointLabel')}
              aria-valuetext={yearLabel(year)}
            />
            <div className="atlas-ends atlas-muted">
              <span>{stops.length ? yearLabel(stops[0]) : ''}</span>
              <button onClick={() => setFocus(null)}>{t('atlas.showAll')}</button>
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
              aria-label={t('atlas.yearLabel')}
              aria-valuetext={yearLabel(year)}
            />
          </>
        )}
      </div>
      <div className="atlas-credit">
        {t('atlas.credit')}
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
        placeholder={t('atlas.search')}
        aria-label={t('atlas.searchLabel')}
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
                <span className="atlas-kind">{t(KIND_LABEL[s.kind])}</span>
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

/** "c. 539 BC", "486–465 BC", "27 BC – AD 14". */
function historyDate(h: HistoryEntry) {
  const date = h.start === h.end ? formatYear(h.start) : t('atlas.range', { from: formatYear(h.start), to: formatYear(h.end) });
  return h.approx ? t('atlas.circa', { date }) : date;
}

function HistoryPanel({
  entry,
  chronology,
  locale,
  onBack,
  onOpenVerse,
}: {
  entry: HistoryEntry;
  chronology: ChronologyId;
  locale: Locale;
  onBack: () => void;
  onOpenVerse: Props['onOpenVerse'];
}) {
  // When the Bible passage happens in the chosen chronology, to compare with the outside date.
  const bibleYear = entry.verses.length ? fromUssher(verseYear(entry.verses[0]), chronology) : null;
  const chronologyName = chronologyText(chronology).label;
  const text = historyText(entry);
  return (
    <>
      <button className="atlas-back" onClick={onBack}>{t('atlas.back')}</button>
      <WikipediaImage key={entry.wikipedia} title={entry.wikipedia} />
      <div className={`atlas-badge ${entry.kind}`}>{t(entry.kind === 'evidence' ? 'atlas.evidence' : 'atlas.history')}</div>
      <h2>{text.title}</h2>
      <div className="atlas-muted">
        {historyDate(entry)} · {text.place}
      </div>
      <p className="atlas-text atlas-summary">{text.summary}</p>
      <dl className="atlas-facts">
        <dt>{t('atlas.source')}</dt>
        <dd>{entry.source}</dd>
        {entry.found && (
          <>
            <dt>{t('atlas.found')}</dt>
            <dd>{entry.found}</dd>
          </>
        )}
        {entry.keptAt && (
          <>
            <dt>{t('atlas.keptAt')}</dt>
            <dd>{entry.keptAt}</dd>
          </>
        )}
      </dl>
      {entry.refs.length > 0 && (
        <>
          <h3>{t('atlas.inTheBible')}</h3>
          <RefChips refs={entry.refs} onOpenVerse={onOpenVerse} />
          {bibleYear != null && (
            <div className="atlas-source">
              {t('atlas.bibleDateBy', { name: chronologyName, date: formatYear(bibleYear) })}
            </div>
          )}
        </>
      )}
      <WikipediaSummary titles={{ en: entry.wikipedia }} locale={locale} />
      <h3>{t('atlas.learnMore')}</h3>
      <div className="atlas-links">
        <a
          href={`https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(entry.wikipedia)}`}
          target="_blank"
          rel="noreferrer">
          {t('atlas.wikipedia')}: {entry.wikipedia} {locale === 'en' ? '' : t('atlas.inEnglish')}
        </a>
      </div>
    </>
  );
}

/** Passage references ("Ezra 1:1-4") as buttons, shown in the interface language. */
function RefChips({ refs, onOpenVerse }: { refs: string[]; onOpenVerse: Props['onOpenVerse'] }) {
  return (
    <div className="atlas-refs">
      {refs.map((r) => {
        const found = findRefs(r)[0];
        if (!found) return null;
        const ref = { ...found.ref, verse: found.ref.verse || 1 };
        return (
          <button key={r} onClick={() => onOpenVerse(ref)}>
            {formatRef(found.ref, found.endVerse)}
          </button>
        );
      })}
    </div>
  );
}

type WikiImageInfo = { src: string; page: string; artist: string; license: string };

/**
 * The article's lead image from Wikimedia Commons, shown only when Commons gives its
 * license and author, so it can be credited.
 */
function WikipediaImage({ title }: { title: string }) {
  const [image, setImage] = useState<WikiImageInfo | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const summary = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`).then((r) =>
        r.ok ? r.json() : null,
      );
      const original: string | undefined = summary?.originalimage?.source;
      const thumb: string | undefined = summary?.thumbnail?.source;
      if (!original || !thumb) return;
      // The URL may end in tracking parameters (?utm_source=...): keep only the file name.
      const file = decodeURIComponent(new URL(original).pathname.split('/').pop() ?? '');
      const meta = await fetch(
        `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=extmetadata|url&titles=${encodeURIComponent(`File:${file}`)}`,
      ).then((r) => (r.ok ? r.json() : null));
      const page = Object.values(meta?.query?.pages ?? {})[0] as
        | { imageinfo?: { descriptionurl?: string; extmetadata?: Record<string, { value?: string }> }[] }
        | undefined;
      const ii = page?.imageinfo?.[0];
      const license = ii?.extmetadata?.LicenseShortName?.value;
      if (!live || !ii || !license) return;
      const artist = (ii.extmetadata?.Artist?.value ?? '').replace(/<[^>]+>/g, '').trim() || 'Unknown';
      setImage({ src: thumb, page: ii.descriptionurl ?? original, artist, license });
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [title]);
  if (!image) return null;
  return (
    <figure className="atlas-photo">
      <a href={image.page} target="_blank" rel="noreferrer">
        <img src={image.src} alt={title} />
      </a>
      <figcaption>
        <span className="atlas-muted">
          {t('atlas.image', { credit: image.artist })}{' '}
          <a href={image.page} target="_blank" rel="noreferrer">
            {image.license}
          </a>
        </span>
      </figcaption>
    </figure>
  );
}

function rangeLabel(e: AtlasEvent, chronology: ChronologyId) {
  const s = fromUssher(e.start, chronology);
  const en = fromUssher(e.end, chronology);
  if (s == null) return t('atlas.beginnings');
  return en != null && en !== s ? t('atlas.range', { from: formatYear(s), to: formatYear(en) }) : formatYear(s);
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
      {!all && ids.length > shown.length && <button onClick={() => setAll(true)}>{t('atlas.more', { n: ids.length - shown.length })}</button>}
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
      <button className="atlas-back" onClick={onBack}>{t('atlas.back')}</button>
      {details?.photos && <Photos key={place.id} placeId={place.id} photos={details.photos} />}
      <h2>{placeName(place)}</h2>
      <div className="atlas-muted">
        {placeName(place) !== place.name && <>{place.name} · </>}
        <span className="atlas-dot" style={{ background: colorFor(place.type) }} /> {typeName(place.type)}
        {details?.note ? ` · ${details.note}` : ''}
      </div>
      {idents.length > 0 && (
        <div className="atlas-today">
          <span className="atlas-muted">{t('atlas.today')} </span>
          {idents[0]}
          {idents.length > 1 && <span className="atlas-muted"> ({t('atlas.otherProposals', { list: idents.slice(1).join(', ') })})</span>}
        </div>
      )}

      <h3>{t('atlas.mentionedNow')}</h3>
      {verses.length ? (
        <VerseList ids={verses} onOpenVerse={onOpenVerse} />
      ) : (
        <div className="atlas-muted">{t('atlas.partOfEvent')}</div>
      )}
      <h3>{t('atlas.allMentions')}</h3>
      <div className="atlas-muted">
        {t('atlas.verses', { n: place.refs.length })}
        {first != null && last != null ? ` · ${t('atlas.range', { from: formatYear(first), to: formatYear(last) })}` : ''}
      </div>
      <VerseList ids={place.refs.map(([v]) => v)} onOpenVerse={onOpenVerse} />

      {details === undefined && <div className="atlas-muted atlas-loading">{t('atlas.loading')}</div>}
      {details?.wikipedia && <WikipediaSummary titles={details.wikipedia} locale={locale} />}
      {details?.easton && <Easton placeId={place.id} english={details.easton} locale={locale} onOpenVerse={onOpenVerse} />}
      {details && (details.openbible || details.wikidata) && (
        <>
          <h3>{t('atlas.learnMore')}</h3>
          <div className="atlas-links">
            {details.openbible && (
              <a href={details.openbible} target="_blank" rel="noreferrer">
                {t('atlas.openbible')}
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
  // The arrows wrap around: past the last photo comes the first.
  const step = (by: number) => setIndex((i) => (i + by + photos.length) % photos.length);
  const src = photo.stored ? storedPhotoUrl(placeId) : index === 0 ? photo.url : photo.thumb;
  return (
    <figure className="atlas-photo">
      <a href={photo.page} target="_blank" rel="noreferrer">
        <img src={src} alt={photo.caption} loading="lazy" />
      </a>
      {photos.length > 1 && (
        <div className="atlas-photo-nav">
          <button type="button" className="atlas-photo-arrow prev" onClick={() => step(-1)} aria-label={t('atlas.photoPrev')} />
          {photos.map((p, i) => (
            <button key={p.page} className={i === index ? 'on' : ''} onClick={() => setIndex(i)} aria-label={t('atlas.photoN', { n: i + 1 })} />
          ))}
          <button type="button" className="atlas-photo-arrow next" onClick={() => step(1)} aria-label={t('atlas.photoNext')} />
        </div>
      )}
      <figcaption>
        {photo.caption && <span>{photo.caption}. </span>}
        <span className="atlas-muted">
          {t('atlas.photo', { credit: photo.credit })}{' '}
          <a href={photo.page} target="_blank" rel="noreferrer">
            {photo.license}
          </a>
        </span>
      </figcaption>
    </figure>
  );
}

const WIKI_LANG: Record<Locale, { site: 'en' | 'zh' | 'es' | 'fr' | 'pt'; variant?: string }> = {
  en: { site: 'en' },
  'zh-Hans': { site: 'zh', variant: 'zh-hans' },
  'zh-Hant': { site: 'zh', variant: 'zh-hant' },
  es: { site: 'es' },
  fr: { site: 'fr' },
  pt: { site: 'pt' },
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
    (async () => {
      let site: string | undefined = titles[want.site] ? want.site : undefined;
      let title = site ? titles[want.site] : undefined;
      // Only the English article is known: ask Wikipedia for the same article in the reader's language.
      if (!title && titles.en && want.site !== 'en') {
        const j = await fetch(
          `https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=langlinks&lllang=${want.site}&titles=${encodeURIComponent(titles.en)}`,
        ).then((r) => (r.ok ? r.json() : null));
        const page = Object.values(j?.query?.pages ?? {})[0] as { langlinks?: { '*': string }[] } | undefined;
        const linked = page?.langlinks?.[0]?.['*'];
        if (linked) {
          site = want.site;
          title = linked;
        }
      }
      if (!title && titles.en) {
        site = 'en';
        title = titles.en;
      }
      if (!site || !title) return;
      const headers: Record<string, string> = {};
      if (site === 'zh' && want.variant) headers['Accept-Language'] = want.variant;
      const j = await fetch(`https://${site}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`, {
        headers,
      }).then((r) => (r.ok ? r.json() : null));
      if (live && j?.extract)
        setFetched({
          key,
          summary: {
            extract: j.extract,
            url: j.content_urls?.desktop?.page ?? `https://${site}.wikipedia.org/wiki/${encodeURIComponent(title)}`,
            site,
          },
        });
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [titles, locale, key]);
  if (!summary) return null;
  // "From {link}, CC BY-SA 4.0" with the link in its place for each language.
  const [before, after] = t('atlas.fromWikipedia', { link: '\u0000' }).split('\u0000');
  return (
    <>
      <h3>{t('atlas.wikipedia')}</h3>
      <p className="atlas-text">{summary.extract}</p>
      <div className="atlas-source">
        {before}
        <a href={summary.url} target="_blank" rel="noreferrer">
          {t('atlas.wikipedia')} ({summary.site})
        </a>
        {after}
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
      <button onClick={() => setOpen((o) => !o)}>{open ? t('atlas.showLess') : t('atlas.readMore')}</button>
    </div>
  );
}

/** Easton's entry, translated into the reader's language when a translation exists. */
function Easton({
  placeId,
  english,
  locale,
  onOpenVerse,
}: {
  placeId: string;
  english: string;
  locale: Locale;
  onOpenVerse: Props['onOpenVerse'];
}) {
  const key = `${locale}:${placeId}`;
  const [loaded, setLoaded] = useState<{ key: string; text: string | null } | null>(null);
  const [showEnglish, setShowEnglish] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    loadEastonTranslation(placeId, locale)
      .then((text) => live && setLoaded({ key, text: text ?? null }))
      .catch(() => live && setLoaded({ key, text: null }));
    return () => {
      live = false;
    };
  }, [placeId, locale, key]);

  const translated = loaded?.key === key ? loaded.text : null;
  // Each [[n]] marker becomes the English text's n-th reference, written in the reader's language.
  const text = useMemo(() => {
    if (!translated) return null;
    const refs = findRefs(english);
    return translated.replace(/\[\[(\d+)\]\]/g, (m, n) => {
      const r = refs[Number(n)];
      return r ? formatRef(r.ref, r.endVerse) : '';
    });
  }, [translated, english, locale]); // eslint-disable-line react-hooks/exhaustive-deps -- locale: book names follow the language
  const original = !text || showEnglish === key;

  return (
    <>
      <h3>{t('atlas.easton')}</h3>
      <Collapsible>
        <LinkedText text={original ? english : text} onOpenVerse={onOpenVerse} />
      </Collapsible>
      <div className="atlas-source">
        {text ? t('atlas.eastonCreditTranslated') : t('atlas.eastonCredit')}
        {text && (
          <>
            {' '}
            <button className="atlas-link-button" onClick={() => setShowEnglish(original ? null : key)}>
              {original ? t('atlas.eastonShowTranslation') : t('atlas.eastonShowEnglish')}
            </button>
          </>
        )}
      </div>
    </>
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
      <button className="atlas-back" onClick={onBack}>{t('atlas.back')}</button>
      <h2>{eventTitle(event)}</h2>
      <div className="atlas-muted">{rangeLabel(event, chronology)}</div>
      {event.places.length > 0 && (
        <>
          <h3>{t('atlas.where')}</h3>
          <div className="atlas-refs">
            {event.places.map((id) => (
              <button key={id} onClick={() => onPlace(id)}>
                {placeName(placeById.get(id)) ?? id}
              </button>
            ))}
          </div>
        </>
      )}
      <h3>{t('atlas.versesHeading')}</h3>
      <VerseList ids={event.refs} onOpenVerse={onOpenVerse} />
    </>
  );
}
