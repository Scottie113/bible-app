import { useEffect, useState } from 'react';

import { articleLoaders, OBJECTS } from '@/data/objects';
import IMAGES from '@/data/objects/images.json';

import type { VerseId } from './verse-id';

/**
 * Things the Bible talks about — the temple, the lampstand, boats, clothing, chariots, swords —
 * with encyclopedia articles about them. Built by scripts/import-objects.mjs.
 */
export type ObjectCategory = 'story' | 'worship' | 'clothing' | 'home' | 'work' | 'war';

export type BibleObject = {
  id: string;
  name: string;
  category: ObjectCategory | string;
  /** Verses whose Hebrew/Greek names the object (from the word tags). */
  mentioned: VerseId[];
  /** More verses the encyclopedias discuss under this object. */
  discussed: VerseId[];
};

/** Plain text, or [text, verse id] for a verse reference. */
export type ArticlePiece = string | [string, VerseId];

export type ArticleSection = {
  title: string;
  /** For part of a longer article: the heading of that part ("Sword"). */
  section?: string;
  paras: ArticlePiece[][];
  source: 'isbe' | 'easton';
};

export type ObjectArticle = { easton: ArticleSection[]; isbe: ArticleSection[]; discussed: VerseId[] };

/** A picture from Wikimedia Commons (scripts/import-object-images.mjs), shown with its credit. */
export type ObjectImage = {
  caption: string;
  src: string;
  width: number;
  height: number;
  /** The file's page on Commons. */
  page: string;
  author: string;
  license: string;
  licenseUrl?: string;
};

export function objectImages(id: string | undefined): ObjectImage[] {
  return (id && (IMAGES as Record<string, ObjectImage[]>)[id]) || [];
}

export const CATEGORY_ORDER: ObjectCategory[] = ['story', 'worship', 'clothing', 'home', 'work', 'war'];

export const CATEGORY_NAMES: Record<ObjectCategory, string> = {
  story: 'Famous objects in Bible stories',
  worship: 'Worship and the Temple',
  clothing: 'Clothing',
  home: 'Home and daily life',
  work: 'Farming, travel and money',
  war: 'War and defense',
};

/** Where on the objects page: a whole book, one chapter, or one verse. */
export type ObjectScope = { book: number; chapter: number | null; verse: number | null };

/** The verse-id range a scope covers. */
function range({ book, chapter, verse }: ObjectScope): [number, number] {
  if (chapter == null) return [book * 1_000_000, (book + 1) * 1_000_000];
  const first = book * 1_000_000 + chapter * 1_000;
  return verse == null ? [first, first + 1_000] : [first + verse, first + verse + 1];
}

const within = (ids: VerseId[], [from, to]: [number, number]) => ids.filter((id) => id >= from && id < to);

export type ObjectFound = { object: BibleObject; mentioned: VerseId[]; discussed: VerseId[] };

/**
 * The objects named in a book, chapter or verse (by their Hebrew or Greek word), with the verse
 * ids. An object the encyclopedias only explain with a verse from here, without the verse naming
 * it, is not listed: `discussed` holds such verses only for objects that are also named here.
 */
export function objectsIn(scope: ObjectScope): ObjectFound[] {
  const r = range(scope);
  return OBJECTS.map((object) => ({ object, mentioned: within(object.mentioned, r), discussed: within(object.discussed, r) })).filter(
    (o) => o.mentioned.length,
  );
}

/** Chapters (of a book) or verses (of a chapter) that have any object, for the choice buttons. */
export function numbersWithObjects(found: ObjectFound[], level: 'chapter' | 'verse') {
  const all = found.flatMap((o) => o.mentioned);
  const numbers = all.map((id) => (level === 'chapter' ? Math.floor(id / 1_000) % 1_000 : id % 1_000));
  return [...new Set(numbers)].sort((a, b) => a - b);
}

const cache = new Map<string, Promise<ObjectArticle>>();

export function useObjectArticle(id: string | undefined) {
  const [state, setState] = useState<{ id?: string; article?: ObjectArticle }>({});
  useEffect(() => {
    if (!id || !articleLoaders[id]) return;
    let promise = cache.get(id);
    if (!promise) {
      promise = articleLoaders[id]();
      promise.catch(() => cache.delete(id));
      cache.set(id, promise);
    }
    let cancelled = false;
    promise.then((article) => !cancelled && setState({ id, article }));
    return () => {
      cancelled = true;
    };
  }, [id]);
  return id && state.id === id ? state.article : undefined;
}
