/**
 * Three well-known Bible chronologies. The data is dated by Ussher (via Theographic);
 * the other two are reached by moving each date between fixed points both agree on
 * as the same moment (the Exodus, Solomon's temple, the fall of Samaria ...), scaling
 * evenly in between. After Nehemiah the Bible's dates are pinned by Persian, Greek and
 * Roman records, so the three chronologies agree there except for the life of Jesus.
 *
 * Years are astronomical: 0 = 1 BC, -1 = 2 BC, 1 = AD 1.
 */
import { t, type TKey } from '@/i18n';

export type ChronologyId = 'ussher' | 'thiele' | 'kitchen';

export type Chronology = {
  id: ChronologyId;
  /** Short button label. */
  label: string;
  scholars: string;
  /** Key dates, shown under the buttons. */
  summary: string;
  /** Before this (Ussher) year the chronology gives no dates: shown as "Beginnings". */
  datedFrom: number | null;
};

export const CHRONOLOGIES: Chronology[] = [
  {
    id: 'ussher',
    label: 'Ussher',
    scholars: 'James Ussher, Annals of the World (1650)',
    summary: 'Creation 4004 BC · Flood 2348 BC · Exodus 1491 BC · Temple 1012 BC · Jesus born 4 BC, crucified AD 33',
    datedFrom: null,
  },
  {
    id: 'thiele',
    label: 'Thiele · Hoehner',
    scholars: 'Edwin Thiele (kings), Eugene Merrill (early Exodus, from 1 Kings 6:1), Harold Hoehner (life of Christ)',
    summary: 'Abraham born 2166 BC · Exodus 1446 BC · Temple 966 BC · Jesus born 5 BC, crucified AD 33',
    datedFrom: -1995,
  },
  {
    id: 'kitchen',
    label: 'Kitchen',
    scholars: 'Kenneth Kitchen, On the Reliability of the Old Testament (2003); AD 30 crucifixion (Finegan, Meier)',
    summary: 'Patriarchs c. 1900–1700 BC · Exodus c. 1260 BC · Temple 967 BC · Jesus born 6 BC, crucified AD 30',
    datedFrom: -1995,
  },
];

const bc = (n: number) => 1 - n;
const ad = (n: number) => n;

// [Ussher (as in the data), Thiele/Merrill/Hoehner, Kitchen]
const ANCHORS: [number, number, number][] = [
  [bc(1996), bc(2166), bc(1925)], // Abraham born
  [bc(1921), bc(2091), bc(1850)], // Abraham enters Canaan
  [bc(1706), bc(1876), bc(1690)], // Jacob goes down to Egypt
  [bc(1491), bc(1446), bc(1260)], // Exodus
  [bc(1451), bc(1406), bc(1220)], // Crossing the Jordan
  [bc(1095), bc(1051), bc(1045)], // Saul anointed
  [bc(1048), bc(1004), bc(1003)], // David king in Jerusalem
  [bc(1011), bc(966), bc(967)], // Temple begun (1 Kings 6:1)
  [bc(970), bc(926), bc(925)], // Shishak invades (1 Kings 14:25)
  [bc(721), bc(722), bc(722)], // Fall of Samaria
  [bc(713), bc(701), bc(701)], // Sennacherib's campaign (2 Kings 18:13)
  [bc(588), bc(586), bc(587)], // Jerusalem falls
  [bc(539), bc(539), bc(539)], // Babylon falls to Persia (Daniel 5)
  [bc(536), bc(538), bc(538)], // Cyrus decree
  [bc(515), bc(516), bc(515)], // Second Temple finished
  [bc(446), bc(445), bc(445)], // Nehemiah's mission
  [bc(400), bc(400), bc(400)], // From here outside records fix the dates
  [bc(63), bc(63), bc(63)], // Pompey takes Jerusalem
  [bc(4), bc(5), bc(6)], // Jesus born
  [ad(9), ad(8), ad(7)], // Boy Jesus in the temple (age 12)
  [ad(26), ad(29), ad(28)], // Baptism (Luke 3:1)
  [ad(33), ad(33), ad(30)], // Crucifixion, Pentecost
  [ad(35), ad(35), ad(32)], // Paul's conversion
  [ad(51), ad(49), ad(49)], // Jerusalem council
  [ad(62), ad(62), ad(62)],
  [ad(96), ad(95), ad(95)], // Revelation
];

const COLUMN: Record<ChronologyId, 0 | 1 | 2> = { ussher: 0, thiele: 1, kitchen: 2 };

function convert(year: number, from: 0 | 1 | 2, to: 0 | 1 | 2): number {
  if (from === to) return year;
  const first = ANCHORS[0];
  const lastA = ANCHORS[ANCHORS.length - 1];
  if (year <= first[from]) return year - first[from] + first[to];
  if (year >= lastA[from]) return year - lastA[from] + lastA[to];
  for (let i = 1; i < ANCHORS.length; i++) {
    const a = ANCHORS[i - 1];
    const b = ANCHORS[i];
    if (year <= b[from]) {
      const span = b[from] - a[from];
      const t = span ? (year - a[from]) / span : 0;
      return Math.round(a[to] + t * (b[to] - a[to]));
    }
  }
  return year;
}

/** A year from the data (Ussher) in the chosen chronology; null = before its dates begin. */
export function fromUssher(year: number, chronology: ChronologyId): number | null {
  const c = CHRONOLOGIES.find((x) => x.id === chronology)!;
  if (c.datedFrom != null && year < c.datedFrom) return null;
  return convert(year, 0, COLUMN[chronology]);
}

/** A year in the chosen chronology back to the data's (Ussher) years. */
export function toUssher(year: number, chronology: ChronologyId): number {
  return convert(year, COLUMN[chronology], 0);
}

/** "538 BC", "AD 33" in the interface language (公元前538年, 538 a. C., 538 av. J.-C.). */
export function formatYear(year: number): string {
  return year <= 0 ? t('atlas.bc', { y: 1 - year }) : t('atlas.ad', { y: year });
}

/** A chronology's button label, scholars and key dates in the interface language. */
export function chronologyText(id: ChronologyId) {
  return {
    label: t(`atlas.chron.${id}.label` as TKey),
    scholars: t(`atlas.chron.${id}.scholars` as TKey),
    summary: t(`atlas.chron.${id}.summary` as TKey),
  };
}

/** Bible eras for the timeline, by their Ussher start year. */
export const ERAS: { key: string; name: string; start: number }[] = [
  { key: 'beginnings', name: 'Beginnings', start: bc(4004) },
  { key: 'patriarchs', name: 'Patriarchs', start: bc(1996) },
  { key: 'egypt', name: 'Israel in Egypt', start: bc(1706) },
  { key: 'exodus', name: 'Exodus & Wilderness', start: bc(1491) },
  { key: 'judges', name: 'Conquest & Judges', start: bc(1451) },
  { key: 'kingdom', name: 'United Kingdom', start: bc(1095) },
  { key: 'divided', name: 'Divided Kingdom', start: bc(975) },
  { key: 'exile', name: 'Exile', start: bc(588) },
  { key: 'persian', name: 'Persian Period', start: bc(538) },
  { key: 'greek', name: 'Greek Period', start: bc(332) },
  { key: 'roman', name: 'Roman Period & Gospels', start: bc(63) },
  { key: 'church', name: 'Early Church', start: ad(33) },
];
export const TIMELINE_END = ad(100);
