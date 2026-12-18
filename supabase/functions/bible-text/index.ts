/**
 * Licensed Bible text (ESV, YouVersion versions such as NIV) for the app.
 *
 * The publishers' keys must stay secret, so the app asks this function instead of
 * calling them itself. Set the keys as Supabase secrets (either one is optional):
 *   npx supabase secrets set ESV_API_KEY=...       (api.esv.org)
 *   npx supabase secrets set YVP_APP_KEY=...       (platform.youversion.com)
 *   npx supabase functions deploy bible-text
 *
 * Requests (POST JSON):
 *   { "action": "available" }
 *     -> { esv: boolean, youversion: [{ id, abbreviation, title, language, copyright }] }
 *   { "action": "chapter", "provider": "esv", "book": "JHN", "bookName": "John", "chapter": 3 }
 *   { "action": "chapter", "provider": "youversion", "bible": 111, "book": "JHN", "chapter": 3 }
 *     -> { verses: string[] (index 0 = verse 1), copyright: string }
 *
 * Nothing is stored on disk. ESV text is cached in memory only, under ESV's 500-verse limit.
 */

const ESV_KEY = Deno.env.get('ESV_API_KEY') ?? '';
const YVP_KEY = Deno.env.get('YVP_APP_KEY') ?? '';
const YVP = 'https://api.youversion.com/v1';

/** The reader languages the app offers. */
const LANGUAGES = ['en', 'zh', 'es', 'fr', 'pt'];

const ESV_COPYRIGHT =
  'Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, ' +
  'a publishing ministry of Good News Publishers. Used by permission. All rights reserved.';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  try {
    const body = await req.json();
    if (body.action === 'available') return json(await available());
    if (body.action === 'chapter') {
      const book = String(body.book ?? '');
      const chapter = Number(body.chapter);
      if (!/^[1-3A-Z]{3}$/.test(book) || !Number.isInteger(chapter) || chapter < 1 || chapter > 150) {
        throw new HttpError(400, 'bad book or chapter');
      }
      if (body.provider === 'esv') return json(await esvChapter(String(body.bookName ?? ''), book, chapter));
      if (body.provider === 'youversion') {
        const bible = Number(body.bible);
        if (!Number.isInteger(bible) || bible < 1) throw new HttpError(400, 'bad bible id');
        return json(await yvChapter(bible, book, chapter));
      }
    }
    throw new HttpError(400, 'unknown request');
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    return json({ error: e instanceof Error ? e.message : String(e) }, status);
  }
});

// ---- Which versions this backend can serve ----

type YvBible = {
  id: number;
  abbreviation: string;
  localized_abbreviation?: string;
  title: string;
  localized_title?: string;
  language_tag: string;
  copyright?: string;
  promotional_content?: string;
};

type Listed = { id: number; abbreviation: string; title: string; language: string; copyright: string };

// ---- Short-term memory of things that rarely change ----
//
// YouVersion limits requests per app key. The list of licensed versions and each version's
// details (name, copyright line) are kept in memory for a while instead of being asked for on
// every app start and every chapter. Bible text itself is never kept: YouVersion's caching
// guide forbids storing it.

const LIST_FOR_MS = 60 * 60 * 1000; // the licensed list: 1 hour
const INFO_FOR_MS = 24 * 60 * 60 * 1000; // a version's name and copyright: 1 day
let listed: { at: number; youversion: Listed[] } | undefined;
const infos = new Map<number, { at: number; info: YvBible }>();

async function available() {
  // A YouVersion problem (bad key, outage, rate limit) must not hide ESV, so it only affects its
  // own list, and a list from earlier is kept rather than emptied.
  if (YVP_KEY && (!listed || Date.now() - listed.at > LIST_FOR_MS)) {
    try {
      const youversion: Listed[] = [];
      await listYouVersion(youversion);
      listed = { at: Date.now(), youversion };
    } catch (e) {
      console.error('YouVersion list failed:', e instanceof Error ? e.message : e);
    }
  }
  return { esv: !!ESV_KEY, youversion: YVP_KEY ? (listed?.youversion ?? []) : [] };
}

/** A version's details (name, copyright), from memory when asked for in the last day. */
async function bibleInfo(bible: number): Promise<YvBible> {
  const kept = infos.get(bible);
  if (kept && Date.now() - kept.at < INFO_FOR_MS) return kept.info;
  const info = (await yvGet(`${YVP}/bibles/${bible}`)) as YvBible;
  infos.set(bible, { at: Date.now(), info });
  return info;
}

async function listYouVersion(youversion: Listed[]) {
  for (const lang of LANGUAGES) {
    let token = '';
    do {
      const url = new URL(`${YVP}/bibles`);
      url.searchParams.append('language_ranges[]', lang);
      url.searchParams.set('page_size', '99');
      if (token) url.searchParams.set('page_token', token);
      const page = await yvGet(url);
      for (const b of page.data as YvBible[]) {
        youversion.push({
          id: b.id,
          abbreviation: b.localized_abbreviation || b.abbreviation,
          title: b.localized_title || b.title,
          language: b.language_tag,
          copyright: b.copyright || b.promotional_content || '',
        });
      }
      token = page.next_page_token ?? '';
    } while (token);
  }
}

// ---- ESV (api.esv.org) ----
//
// ESV terms (api.esv.org): at most 500 verses, and never more than half of a book, per
// request; at most 500 verses stored at once; at most 5,000 requests a day, 1,000 an hour
// and 60 a minute.

/**
 * Chapters longer than half their book (ESV numbering), with the book's total verses.
 * These are fetched in pieces so no single request returns more than half the book.
 * One-chapter books are also asked for by verse range, since "Jude 1" means verse 1.
 */
const LONG_CHAPTERS: Record<string, { chapter: number; verses: number; bookVerses: number }> = {
  OBA: { chapter: 1, verses: 21, bookVerses: 21 },
  HAG: { chapter: 2, verses: 23, bookVerses: 38 },
  PHM: { chapter: 1, verses: 25, bookVerses: 25 },
  '2JN': { chapter: 1, verses: 13, bookVerses: 13 },
  '3JN': { chapter: 1, verses: 15, bookVerses: 15 },
  JUD: { chapter: 1, verses: 25, bookVerses: 25 },
};

/** The ESV queries for one chapter: usually just "John 3". */
function esvQueries(bookName: string, book: string, chapter: number) {
  const long = LONG_CHAPTERS[book];
  if (!long || long.chapter !== chapter) return [`${bookName} ${chapter}`];
  const most = Math.floor(long.bookVerses / 2);
  const queries = [];
  for (let from = 1; from <= long.verses; from += most) {
    queries.push(`${bookName} ${chapter}:${from}-${Math.min(from + most - 1, long.verses)}`);
  }
  return queries;
}

// Short-term cache, shared by everyone this server instance answers: a popular chapter is
// fetched once instead of once per reader. Kept under ESV's 500-verse storage limit.
const ESV_CACHE_VERSES = 400;
const ESV_CACHE_MS = 12 * 60 * 60 * 1000;
const esvCache = new Map<string, { verses: string[]; at: number }>();
const esvPending = new Map<string, Promise<string[]>>();

function cacheGet(key: string) {
  const hit = esvCache.get(key);
  if (!hit) return undefined;
  esvCache.delete(key);
  if (Date.now() - hit.at > ESV_CACHE_MS) return undefined;
  esvCache.set(key, hit); // most recently used goes last
  return hit.verses;
}

function cachePut(key: string, verses: string[]) {
  esvCache.set(key, { verses, at: Date.now() });
  let total = 0;
  for (const v of esvCache.values()) total += v.verses.length;
  for (const [k, v] of esvCache) {
    if (total <= ESV_CACHE_VERSES) break;
    total -= v.verses.length;
    esvCache.delete(k);
  }
}

// Stay under ESV's request limits (a little below them, to leave room for other instances),
// and stop asking entirely while ESV says we are over.
const ESV_LIMITS = [
  { ms: 60_000, max: 50 },
  { ms: 3_600_000, max: 900 },
  { ms: 86_400_000, max: 4_500 },
];
const esvCalls: number[] = [];
let esvBlockedUntil = 0;

function takeEsvRequest() {
  const now = Date.now();
  if (now < esvBlockedUntil) throw new HttpError(429, 'ESV is busy. Try again in a little while.');
  while (esvCalls.length && now - esvCalls[0] > 86_400_000) esvCalls.shift();
  for (const { ms, max } of ESV_LIMITS) {
    if (esvCalls.filter((t) => now - t <= ms).length >= max) {
      throw new HttpError(429, 'ESV is busy. Try again in a little while.');
    }
  }
  esvCalls.push(now);
}

async function esvFetch(query: string) {
  takeEsvRequest();
  const url = new URL('https://api.esv.org/v3/passage/text/');
  url.searchParams.set('q', query);
  for (const [k, v] of Object.entries({
    'include-passage-references': 'false',
    'include-verse-numbers': 'true',
    'include-first-verse-numbers': 'true',
    'include-footnotes': 'false',
    'include-footnote-body': 'false',
    'include-headings': 'false',
    'include-short-copyright': 'false',
    'include-selahs': 'true',
    'indent-poetry': 'false',
    'indent-paragraphs': '0',
  })) {
    url.searchParams.set(k, v);
  }
  const res = await fetch(url, { headers: { Authorization: `Token ${ESV_KEY}` } });
  if (res.status === 429) {
    const wait = Number(res.headers.get('Retry-After')) || 60;
    esvBlockedUntil = Date.now() + wait * 1000;
    throw new HttpError(429, 'ESV is busy. Try again in a little while.');
  }
  if (!res.ok) throw new HttpError(502, `ESV: ${res.status}`);
  const data = await res.json();
  return (data.passages ?? []).join(' ') as string;
}

async function esvChapter(bookName: string, book: string, chapter: number) {
  if (!ESV_KEY) throw new HttpError(503, 'ESV is not set up on this server');
  if (!/^[1-3]? ?[A-Za-z ]{2,30}$/.test(bookName)) throw new HttpError(400, 'bad book name');
  const key = `${book}.${chapter}`;
  const cached = cacheGet(key);
  if (cached) return { verses: cached, copyright: ESV_COPYRIGHT };

  let pending = esvPending.get(key);
  if (!pending) {
    pending = (async () => {
      const verses: string[] = [];
      for (const query of esvQueries(bookName, book, chapter)) {
        // "[1] In the beginning… [2] The earth…"
        const parts = (await esvFetch(query)).split(/\[(\d+)\]/);
        for (let i = 1; i < parts.length; i += 2) {
          verses[Number(parts[i]) - 1] = parts[i + 1].replace(/\s+/g, ' ').trim();
        }
      }
      if (!verses.length) throw new HttpError(404, `ESV has no ${book} ${chapter}`);
      const all = Array.from(verses, (v) => v ?? '');
      cachePut(key, all);
      return all;
    })().finally(() => esvPending.delete(key));
    esvPending.set(key, pending);
  }
  return { verses: await pending, copyright: ESV_COPYRIGHT };
}

// ---- YouVersion Platform ----

async function yvGet(url: URL | string) {
  const res = await fetch(url, { headers: { 'X-YVP-App-Key': YVP_KEY, Accept: 'application/json' } });
  if (res.status === 403) throw new HttpError(403, 'This version is not licensed for this app');
  if (res.status === 404) throw new HttpError(404, 'Not found');
  if (!res.ok) throw new HttpError(res.status === 429 ? 429 : 502, `YouVersion: ${res.status}`);
  return res.json();
}

const decode = (s: string) =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

/**
 * Split chapter HTML into verses. The raw markup isn't documented, so this looks for
 * the usual verse-start markers (an element with v="16", data-usfm="JHN.3.16" or
 * data-verse="16") and drops headings, footnotes and verse-number labels.
 */
function splitHtml(html: string, book: string, chapter: number): string[] | undefined {
  const cleaned = html
    .replace(/<(h\d|header)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<([a-z0-9]+)\b[^>]*class="[^"]*\b(?:note|footnote|heading|label|yv-h|yv-n|yv-vlbl)\b[^"]*"[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    // Small capitals (L<sc>ord</sc>) are LORD.
    .replace(/<span\b[^>]*class="[^"]*\bsc\b[^"]*"[^>]*>([^<]*)<\/span>/gi, (_, s: string) => s.toUpperCase())
    .replace(/<([a-z0-9]+)\b[^>]*data-verse-footnote[^>]*>[\s\S]*?<\/\1>/gi, ' ');
  const marker = new RegExp(
    `<[a-z0-9]+\\b[^>]*?(?:\\bv="(\\d+)"|data-usfm="${book}\\.${chapter}\\.(\\d+)"|data-verse="(\\d+)")[^>]*>`,
    'gi',
  );
  const starts: { verse: number; at: number }[] = [];
  for (const m of cleaned.matchAll(marker)) {
    const verse = Number(m[1] ?? m[2] ?? m[3]);
    if (!starts.length || verse !== starts[starts.length - 1].verse) starts.push({ verse, at: m.index! });
  }
  if (starts.length < 2) return undefined;
  const verses: string[] = [];
  starts.forEach((s, i) => {
    const chunk = cleaned.slice(s.at, starts[i + 1]?.at ?? cleaned.length);
    // Lines and paragraphs become spaces; inline tags (names, small capitals, words of Jesus)
    // vanish, so "L<span>ord</span>" and "叫<span>尼哥德慕</span>，" don't split apart.
    const text = decode(chunk.replace(/<\/?(?:div|p|br|li|tr|td|table|blockquote)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, ''))
      .replace(/\s+/g, ' ')
      .trim()
      .replace(new RegExp(`^${s.verse}\\s+`), '');
    verses[s.verse - 1] = verses[s.verse - 1] ? `${verses[s.verse - 1]} ${text}` : text;
  });
  return Array.from(verses, (v) => v ?? '');
}

async function yvChapter(bible: number, book: string, chapter: number) {
  if (!YVP_KEY) throw new HttpError(503, 'YouVersion is not set up on this server');
  const [info, passage] = await Promise.all([
    bibleInfo(bible),
    yvGet(`${YVP}/bibles/${bible}/passages/${book}.${chapter}?format=html&include_headings=false&include_notes=false`),
  ]);
  const copyright = info.copyright || info.promotional_content || '';
  const verses = splitHtml(String(passage.content ?? ''), book, chapter);
  if (verses) return { verses, copyright };

  // Fallback: one request per verse (plain text).
  const list = await yvGet(`${YVP}/bibles/${bible}/books/${book}/chapters/${chapter}/verses`);
  const ids: string[] = (list.data ?? []).map((v: { passage_id: string }) => v.passage_id);
  const out: string[] = [];
  for (let i = 0; i < ids.length; i += 10) {
    await Promise.all(
      ids.slice(i, i + 10).map(async (id) => {
        const n = Number(id.split('.')[2]);
        const p = await yvGet(`${YVP}/bibles/${bible}/passages/${id}?format=text`);
        out[n - 1] = String(p.content ?? '').replace(/\s+/g, ' ').trim();
      }),
    );
  }
  return { verses: Array.from(out, (v) => v ?? ''), copyright };
}
