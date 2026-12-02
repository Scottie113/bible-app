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
 * Nothing is stored here: ESV's terms cap stored text at 500 verses.
 */

const ESV_KEY = Deno.env.get('ESV_API_KEY') ?? '';
const YVP_KEY = Deno.env.get('YVP_APP_KEY') ?? '';
const YVP = 'https://api.youversion.com/v1';

/** The reader languages the app offers. */
const LANGUAGES = ['en', 'zh', 'es', 'fr'];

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

async function available() {
  const youversion = [];
  if (YVP_KEY) {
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
  return { esv: !!ESV_KEY, youversion };
}

// ---- ESV (api.esv.org) ----

async function esvChapter(bookName: string, book: string, chapter: number) {
  if (!ESV_KEY) throw new HttpError(503, 'ESV is not set up on this server');
  if (!/^[1-3]? ?[A-Za-z ]{2,30}$/.test(bookName)) throw new HttpError(400, 'bad book name');
  const url = new URL('https://api.esv.org/v3/passage/text/');
  url.searchParams.set('q', `${bookName} ${chapter}`);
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
  if (!res.ok) throw new HttpError(res.status === 429 ? 429 : 502, `ESV: ${res.status}`);
  const data = await res.json();
  const text: string = (data.passages ?? []).join(' ');
  const verses: string[] = [];
  // "[1] In the beginning… [2] The earth…"
  const parts = text.split(/\[(\d+)\]/);
  for (let i = 1; i < parts.length; i += 2) {
    verses[Number(parts[i]) - 1] = parts[i + 1].replace(/\s+/g, ' ').trim();
  }
  if (!verses.length) throw new HttpError(404, `ESV has no ${book} ${chapter}`);
  return { verses: Array.from(verses, (v) => v ?? ''), copyright: ESV_COPYRIGHT };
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
    .replace(/<([a-z0-9]+)\b[^>]*class="[^"]*\b(?:note|footnote|heading|label|yv-h|yv-n)\b[^"]*"[^>]*>[\s\S]*?<\/\1>/gi, ' ')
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
    const text = decode(chunk.replace(/<[^>]+>/g, ' '))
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
    yvGet(`${YVP}/bibles/${bible}`) as Promise<YvBible>,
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
