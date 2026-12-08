import type { Locale } from '@/i18n';
import { explainText, type ExplainKey } from '@/i18n/explain';

/**
 * What a word's form adds to its meaning, in plain words: "Present tense: the action is ongoing …",
 * "Ends with a pronoun: my". Built by rule from the grammar code (no AI), one sentence per point.
 *   Greek (Robinson):        "V-PAM-2S", "N-GSM"
 *   Hebrew (STEPBible/OSHB): "HVqrmsc/Sp1bs", "HR/Ncfsa" — "/" separates prefix, word and suffix,
 *   matching the "/" in the word's text, which tells us which preposition is attached.
 */
export function explainForm(morph: string, language: 'hebrew' | 'greek', locale: Locale, text = ''): string[] {
  if (!morph) return [];
  const keys = language === 'greek' ? greek(morph) : hebrew(morph, text, locale);
  return keys.map(([key, values]) => explainText(key, locale, values));
}

type Point = [ExplainKey, Record<string, string>?];

// ------------------------------------------------------------------ Greek

const GREEK_CASES = new Set(['N', 'G', 'D', 'A', 'V']);

function greekCase(tail: string | undefined): Point[] {
  const c = tail?.match(/^[123]?([NGDAV])[SP]/)?.[1];
  return c && GREEK_CASES.has(c) ? [[`g.case.${c}` as ExplainKey]] : [];
}

function greek(code: string): Point[] {
  const [pos, ...rest] = code.split('-');
  if (pos !== 'V') {
    // Nouns, adjectives and pronouns: the case. Articles just follow their noun, so they're skipped.
    return ['N', 'A', 'P', 'R', 'C', 'D', 'K', 'I', 'X', 'Q', 'F', 'S'].includes(pos) ? greekCase(rest[0]) : [];
  }
  const m = rest[0]?.match(/^2?([PIFARL])([AMPEDONQX])([ISOMNPR])$/);
  if (!m) return [];
  const [, tense, voice, mood] = m;
  const points: Point[] = [];
  if (mood === 'M') {
    points.push([tense === 'P' ? 'g.mood.M.P' : tense === 'A' ? 'g.mood.M.A' : 'g.mood.M']);
  } else if (mood === 'P' || mood === 'R') {
    points.push(['g.mood.P']);
    if (tense === 'P' || tense === 'A') points.push([`g.ptc.${tense}`]);
    else points.push([`g.${tense}` as ExplainKey]);
  } else {
    points.push([`g.${tense}` as ExplainKey]);
    points.push([`g.mood.${mood}` as ExplainKey]);
  }
  // Active is what a reader expects; only the other voices need a word.
  if (voice === 'M' || voice === 'P' || voice === 'E') points.push([`g.voice.${voice}` as ExplainKey]);
  else if (voice === 'D' || voice === 'O' || voice === 'N') points.push(['g.voice.D']);
  if (mood === 'P' || mood === 'R') points.push(...greekCase(rest[1]));
  return points;
}

// ------------------------------------------------------------------ Hebrew

const MAIN_STEMS = new Set(['q', 'Q', 'N', 'p', 'P', 'h', 'H', 't']);
const RARE_STEMS: Record<string, string> = {
  o: 'Polel', O: 'Polal', r: 'Hithpolel', m: 'Poel', M: 'Poal', k: 'Palel', K: 'Pulal', l: 'Pilpel',
  L: 'Polpal', f: 'Hithpalpel', D: 'Nithpael', j: 'Pealal', i: 'Pilel', u: 'Hothpaal', c: 'Tiphil',
  v: 'Hishtaphel', w: 'Nithpalel', y: 'Nithpoel', z: 'Hithpoel',
};
const PREPOSITIONS = new Set(['ב', 'ל', 'מ', 'כ']);

/** "1cs" "3ms" "2mp" … -> the pronoun key ("my", "his" …). */
function suffixKey(pgn: string): ExplainKey | undefined {
  const m = pgn.match(/^([123])([mfcb])?([sp])/);
  if (!m) return undefined;
  const [, person, gender, number] = m;
  if (person === '3' && number === 's') return gender === 'f' ? 'pn.3fs' : 'pn.3ms';
  return `pn.${person === '3' ? '3' : person}${number}` as ExplainKey;
}

function hebrew(code: string, text: string, locale: Locale): Point[] {
  const aramaic = code[0] === 'A';
  const parts = code.slice(1).split('/');
  const pieces = text.split('/');
  const points: Point[] = [];
  parts.forEach((part, i) => {
    const rest = part.slice(1);
    const next = parts[i + 1];
    const beforeSuffix = next?.startsWith('S');
    switch (part[0]) {
      case 'C':
        points.push(['h.and']);
        break;
      case 'R': {
        // Only attached prepositions (a prefix piece) get a note; the first Hebrew letter says which.
        const letter = pieces.length === parts.length ? pieces[i]?.match(/[א-ת]/)?.[0] : undefined;
        if (next && letter && PREPOSITIONS.has(letter)) points.push([`h.prep.${letter}` as ExplainKey]);
        break;
      }
      case 'T':
        if (rest[0] === 'd') points.push(['h.the']);
        else if (rest[0] === 'i' && next) points.push(['h.question']);
        else if (rest[0] === 'o') points.push(['h.object']);
        break;
      case 'V': {
        const stem = rest[0];
        if (!aramaic) {
          if (MAIN_STEMS.has(stem)) points.push([`h.stem.${stem}` as ExplainKey]);
          else if (RARE_STEMS[stem]) points.push(['h.stem.rare', { stem: RARE_STEMS[stem] }]);
        }
        const aspect = rest[1];
        if (aspect && 'pqiwhjvrsac'.includes(aspect)) points.push([`h.asp.${aspect}` as ExplainKey]);
        const state = (aspect === 'r' || aspect === 's') && rest.slice(2).match(/^[mfcb]?[spd]([acd])/)?.[1];
        if (state === 'c' && !beforeSuffix) points.push(['h.construct']);
        break;
      }
      case 'N':
      case 'A': {
        const m = rest.slice(1).match(/^([mfcb])?([spd])?([acd])?/);
        if (m?.[2] === 'd') points.push(['h.dual']);
        if (m?.[3] === 'c' && !beforeSuffix) points.push(['h.construct']);
        break;
      }
      case 'S': {
        const key = rest[0] === 'p' ? suffixKey(rest.slice(1)) : undefined;
        if (key) points.push(['h.suffix', { who: explainText(key, locale) }]);
        break;
      }
    }
  });
  return points;
}
