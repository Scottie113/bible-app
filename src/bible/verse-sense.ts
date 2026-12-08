import type { VerseRef } from './verse-id';

/**
 * Which of a word's dictionary senses fits *this* verse. Both dictionaries list the verses
 * that show each sense; when the verse being read is one of them, that sense (with the
 * headings above it) explains why the word means what it does here. Pure text matching, no AI.
 *   STEPBible (English):  "III. ὁ λ., the Divine Word or Logos: Jhn.1:1, 14; τ. ζωῆς, 1Jn.1:1"
 *   CBOL (Chinese):       "3) (Piel) 成為特別的朋友 (士 14:20)"
 * Returns the lines to show, without the verse lists, or [] when the verse isn't cited.
 */

// STEPBible book codes, in the app's book order (Genesis = 1).
const STEP_BOOKS =
  'Gen Exo Lev Num Deu Jos Jdg Rut 1Sa 2Sa 1Ki 2Ki 1Ch 2Ch Ezr Neh Est Job Psa Pro Ecc Sng Isa Jer Lam Ezk Dan Hos Jol Amo Oba Jon Mic Nam Hab Zep Hag Zec Mal Mat Mrk Luk Jhn Act Rom 1Co 2Co Gal Eph Php Col 1Th 2Th 1Ti 2Ti Tit Phm Heb Jas 1Pe 2Pe 1Jn 2Jn 3Jn Jud Rev'.split(' ');

// CBOL's Chinese abbreviations, Traditional then Simplified, in the same order.
const CBOL_HANT =
  '創 出 利 民 申 書 士 得 撒上 撒下 王上 王下 代上 代下 拉 尼 斯 伯 詩 箴 傳 歌 賽 耶 哀 結 但 何 珥 摩 俄 拿 彌 鴻 哈 番 該 亞 瑪 太 可 路 約 徒 羅 林前 林後 加 弗 腓 西 帖前 帖後 提前 提後 多 門 來 雅 彼前 彼後 約一 約二 約三 猶 啟'.split(' ');
const CBOL_HANS =
  '创 出 利 民 申 书 士 得 撒上 撒下 王上 王下 代上 代下 拉 尼 斯 伯 诗 箴 传 歌 赛 耶 哀 结 但 何 珥 摩 俄 拿 弥 鸿 哈 番 该 亚 玛 太 可 路 约 徒 罗 林前 林后 加 弗 腓 西 帖前 帖后 提前 提后 多 门 来 雅 彼前 彼后 约一 约二 约三 犹 启'.split(' ');

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A pattern matching any of the codes, longest first (so 約一 wins over 約). */
function alternation(codes: string[]) {
  return [...new Set(codes)].sort((a, b) => b.length - a.length).map(escape).join('|');
}

const STEP_REF = new RegExp(`(?<![\\w])(${alternation(STEP_BOOKS)})\\.\\[?(\\d+):\\[?(\\d+)\\]?(?:-(\\d+))?`, 'g');
// After "Jhn.1:1": more verses of the same chapter (", 14") or chapters of the same book (" 7:29").
const STEP_MORE = /^(?:,\s*|\s+)\[?(\d+)(?::\[?(\d+)\]?)?\]?(?:-(\d+))?(?![\w.:])/;

const CBOL_BOOK = new RegExp(`(${alternation([...CBOL_HANT, ...CBOL_HANS])})\\s*(\\d+)\\s*[:：]\\s*(\\d+)(?:\\s*-\\s*(\\d+))?`, 'g');
const CBOL_MORE = /^\s*[,，、]\s*(\d+)(?:\s*-\s*(\d+))?(?!\s*[:：\d])/;

type Span = { start: number; end: number; hit: boolean };

const inRange = (verse: number, from: number, to?: string) => verse >= from && verse <= (to ? Number(to) : from);

/** STEPBible verse lists in one line: where each is, and whether it names our verse. */
function stepRefs(line: string, ref: VerseRef, books: [number, number]): Span[] {
  const spans: Span[] = [];
  for (const m of line.matchAll(STEP_REF)) {
    const book = STEP_BOOKS.indexOf(m[1]) + 1;
    // Greek entries also cite the Septuagint; only the right testament counts.
    if (book < books[0] || book > books[1]) continue;
    let chapter = Number(m[2]);
    let hit = book === ref.book && chapter === ref.chapter && inRange(ref.verse, Number(m[3]), m[4]);
    let end = m.index + m[0].length;
    for (let more = STEP_MORE.exec(line.slice(end)); more; more = STEP_MORE.exec(line.slice(end))) {
      if (more[2]) chapter = Number(more[1]);
      const verse = Number(more[2] ?? more[1]);
      hit ||= book === ref.book && chapter === ref.chapter && inRange(ref.verse, verse, more[3]);
      end += more[0].length;
    }
    spans.push({ start: m.index, end, hit });
  }
  return spans;
}

function cbolRefs(line: string, ref: VerseRef): Span[] {
  const spans: Span[] = [];
  for (const m of line.matchAll(CBOL_BOOK)) {
    const index = Math.max(CBOL_HANT.indexOf(m[1]), CBOL_HANS.indexOf(m[1]));
    const book = index + 1;
    const chapter = Number(m[2]);
    const here = book === ref.book && chapter === ref.chapter;
    let hit = here && inRange(ref.verse, Number(m[3]), m[4]);
    let end = m.index + m[0].length;
    for (let more = CBOL_MORE.exec(line.slice(end)); more; more = CBOL_MORE.exec(line.slice(end))) {
      hit ||= here && inRange(ref.verse, Number(more[1]), more[2]);
      end += more[0].length;
    }
    spans.push({ start: m.index, end, hit });
  }
  return spans;
}

/** The line without its verse lists and the punctuation they leave behind. */
function withoutRefs(line: string, spans: Span[]) {
  let out = '';
  let at = 0;
  for (const s of spans) {
    out += line.slice(at, s.start);
    at = s.end;
  }
  out += line.slice(at);
  return out
    .replace(/[(（]\s*(?:[;；,，、]\s*)*[)）]/g, '') // "(士 14:20)" -> "()" -> ""
    .replace(/\((?:T|WH|R|Rec|Tr|L)\b[^)]*\)/g, '') // manuscript notes such as "(T om.)"
    .replace(/\s*(?:[;,:]\s*)+(?=[;,.)]|$)/g, '')
    .replace(/,?\s*\bal\.?$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[,;:]$/, '');
}

// ------------------------------------------------------------------ STEPBible (English)

/** Outline depth of a STEPBible line: "I." 0, "1." 1, "(a)" 2; other lines aren't headings. */
function stepLevel(line: string) {
  if (/^[IVX]+\.\s/.test(line)) return 0;
  if (/^\d+\.\s/.test(line)) return 1;
  if (/^\([a-z]\)\s/.test(line)) return 2;
  return -1;
}

/** Split at top-level ";" (not inside brackets), keeping each piece's position. */
function clauses(line: string) {
  const out: { start: number; end: number }[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '(' || c === '[') depth++;
    else if ((c === ')' || c === ']') && depth > 0) depth--;
    else if (c === ';' && depth === 0) {
      out.push({ start, end: i });
      start = i + 1;
    }
  }
  out.push({ start, end: line.length });
  return out;
}

export function stepSense(def: string | undefined, ref: VerseRef | null, language: 'hebrew' | 'greek'): string[] {
  if (!def || !ref) return [];
  const books: [number, number] = language === 'greek' ? [40, 66] : [1, 39];
  const headings: string[] = [];
  for (const raw of def.split('\n')) {
    const line = raw.trim();
    const level = stepLevel(line);
    const spans = stepRefs(line, ref, books);
    const parts = clauses(line).map((c) => ({
      ...c,
      text: withoutRefs(line.slice(c.start, c.end), spans.filter((s) => s.start >= c.start && s.end <= c.end).map((s) => ({ ...s, start: s.start - c.start, end: s.end - c.start }))),
    }));
    const lead = parts[0]?.text ?? '';
    const hitPart = parts.find((p) => spans.some((s) => s.hit && s.start >= p.start && s.end <= p.end));
    if (level >= 0) {
      headings.length = Math.min(headings.length, level);
      headings[level] = lead;
    }
    if (!hitPart) continue;
    const lines = [...(level >= 0 ? headings.slice(0, level) : headings), lead];
    if (hitPart.text !== lead) lines.push(hitPart.text);
    return [...new Set(lines.filter(Boolean))];
  }
  return [];
}

// ------------------------------------------------------------------ CBOL (Chinese)

/** "1a1d) 牧羊人…" -> "1a1d". */
const outlineCode = (line: string) => line.trim().match(/^(\d+[a-z0-9]*)\)/)?.[1];

export function cbolSense(lines: string[], ref: VerseRef | null): string[] {
  if (!ref) return [];
  const byCode = new Map<string, string>();
  for (const line of lines) {
    const code = outlineCode(line);
    const spans = cbolRefs(line, ref);
    if (code) byCode.set(code, line);
    if (!spans.some((s) => s.hit)) continue;
    const ancestors: string[] = [];
    // "1a1d" -> "1", "1a", "1a1": each step adds a letter or digits.
    for (const m of code?.matchAll(/\d+|[a-z]/g) ?? []) {
      const prefix = code!.slice(0, m.index + m[0].length);
      if (prefix !== code && byCode.has(prefix)) {
        const parent = byCode.get(prefix)!;
        ancestors.push(withoutRefs(parent.trim(), cbolRefs(parent.trim(), ref)));
      }
    }
    return [...ancestors, withoutRefs(line.trim(), cbolRefs(line.trim(), ref))].filter(Boolean);
  }
  return [];
}
