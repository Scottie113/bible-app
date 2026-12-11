import { useEffect, useState } from 'react';

import { articleLoaders, OBJECTS } from '@/data/objects';

import type { VerseId } from './verse-id';

/**
 * Things the Bible talks about — the temple, the lampstand, boats, clothing, chariots, swords —
 * with encyclopedia articles about them. Built by scripts/import-objects.mjs.
 */
export type ObjectCategory = 'worship' | 'clothing' | 'home' | 'work' | 'war';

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

export const CATEGORY_ORDER: ObjectCategory[] = ['worship', 'clothing', 'home', 'work', 'war'];

export const CATEGORY_NAMES: Record<ObjectCategory, string> = {
  worship: 'Worship and the Temple',
  clothing: 'Clothing',
  home: 'Home and daily life',
  work: 'Farming, travel and money',
  war: 'War and defense',
};

/** Verses of one chapter in a sorted list of verse ids. */
function inChapter(ids: VerseId[], book: number, chapter: number) {
  const first = book * 1_000_000 + chapter * 1_000;
  return ids.filter((id) => id > first && id < first + 1_000).map((id) => id - first);
}

export type ObjectInChapter = { object: BibleObject; mentioned: number[]; discussed: number[] };

/** The objects named or discussed in a chapter, with the verse numbers. */
export function objectsInChapter(book: number, chapter: number): ObjectInChapter[] {
  return OBJECTS.map((object) => ({
    object,
    mentioned: inChapter(object.mentioned, book, chapter),
    discussed: inChapter(object.discussed, book, chapter),
  })).filter((o) => o.mentioned.length || o.discussed.length);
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
