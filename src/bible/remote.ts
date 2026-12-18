import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { supabase } from '@/sync/supabase';

import { BOOKS } from './books';
import type { RemoteSource, Translation } from './types';

/**
 * Licensed versions (ESV, and whatever the YouVersion app key is licensed for, e.g. NIV)
 * come from the bible-text Supabase function, which holds the publishers' keys.
 *
 * Their text is never bundled or saved to disk. ESV's terms allow at most 500 verses
 * stored at once, so the in-memory cache below stays under that.
 */

type YouVersionBible = { id: number; abbreviation: string; title: string; language: string; copyright: string };
type Available = { esv: boolean; youversion: YouVersionBible[] };

const AVAILABLE_KEY = 'bible-app/v1/remote-versions';
const NONE: Available = { esv: false, youversion: [] };

let available: Available = NONE;
let started = false;
const listeners = new Set<() => void>();

function setAvailable(next: Available) {
  available = next;
  listeners.forEach((l) => l());
}

/** Ask the server once per app start which licensed versions it can serve (last answer shown meanwhile). */
export function loadAvailable() {
  if (started || !supabase) return;
  started = true;
  AsyncStorage.getItem(AVAILABLE_KEY)
    .then((saved) => {
      if (saved && available === NONE) setAvailable(JSON.parse(saved));
    })
    .catch(() => {});
  supabase.functions
    .invoke<Available>('bible-text', { body: { action: 'available' } })
    .then(({ data, error }) => {
      if (error || !data) return; // function not deployed yet: no licensed versions
      setAvailable(data);
      AsyncStorage.setItem(AVAILABLE_KEY, JSON.stringify(data)).catch(() => {});
    });
}

/** Re-renders when the list of licensed versions arrives. */
export function useRemoteVersions() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      loadAvailable();
      return () => listeners.delete(l);
    },
    () => available,
    () => available,
  );
}

export function isRemoteAvailable(t: Translation) {
  if (!t.remote) return true;
  if (t.remote.provider === 'esv') return available.esv;
  const bible = t.remote.bible;
  return available.youversion.some((b) => b.id === bible);
}

/** Two-letter family of a YouVersion language tag ("zh-Hant" stays, "zh-TW" -> "zh-Hant"). */
function appLanguage(tag: string) {
  const lower = tag.toLowerCase();
  if (lower.startsWith('zh')) return /hant|tw|hk|mo/.test(lower) ? 'zh-Hant' : 'zh-Hans';
  return lower.split('-')[0];
}

/**
 * YouVersion copies of Bibles the app already bundles (which also work offline), hidden from
 * the list: ASV, BSB, Louis Segond 1910, 免费的易读圣经, Bíblia Livre Para Todos, 当代译本 / 當代譯本
 * and Nova Bíblia Viva.
 */
const BUNDLED_ELSEWHERE = new Set([12, 3034, 93, 3354, 3254, 36, 1392, 1966]);

/** YouVersion versions this app key is licensed for, as translations ("yv-111" for NIV). */
export function youVersionTranslations(): Translation[] {
  return available.youversion.filter((b) => !BUNDLED_ELSEWHERE.has(b.id)).map((b) => ({
    id: `yv-${b.id}`,
    abbreviation: b.abbreviation,
    name: b.title,
    language: appLanguage(b.language),
    license: 'Licensed through YouVersion',
    source: `YouVersion Platform, Bible ${b.id}`,
    notice: b.copyright,
    remote: { provider: 'youversion', bible: b.id },
  }));
}

/** A YouVersion id seen before the list arrived (e.g. synced from another device). */
export function placeholderYouVersion(id: string): Translation | undefined {
  const m = id.match(/^yv-(\d+)$/);
  if (!m) return undefined;
  return {
    id,
    abbreviation: '…',
    name: '…',
    language: 'en',
    license: 'Licensed through YouVersion',
    source: `YouVersion Platform, Bible ${m[1]}`,
    remote: { provider: 'youversion', bible: Number(m[1]) },
  };
}

// ---- Chapter text ----

/**
 * The publisher turned down our key (no approved key yet). Screens say the version is
 * still in development instead of showing a raw error.
 */
export class InDevelopmentError extends Error {}
const KEY_REFUSED = /^(ESV|YouVersion): 40[13]$/;

/** The app's book codes (eBible.org VPL) that differ from the standard USFM codes the APIs use. */
const USFM: Record<string, string> = {
  SOL: 'SNG',
  EZE: 'EZK',
  JOE: 'JOL',
  NAH: 'NAM',
  MAR: 'MRK',
  JOH: 'JHN',
  PHI: 'PHP',
  JAM: 'JAS',
  '1JO': '1JN',
  '2JO': '2JN',
  '3JO': '3JN',
};

const MAX_CACHED_VERSES = 450; // under ESV's 500-verse limit
const chapters = new Map<string, Promise<{ verses: string[]; copyright: string }>>();
const sizes = new Map<string, number>();

function trimCache() {
  let total = [...sizes.values()].reduce((s, n) => s + n, 0);
  for (const key of chapters.keys()) {
    if (total <= MAX_CACHED_VERSES) break;
    total -= sizes.get(key) ?? 0;
    chapters.delete(key);
    sizes.delete(key);
  }
}

export function getRemoteChapter(remote: RemoteSource, book: number, chapter: number) {
  const key = `${JSON.stringify(remote)}:${book}:${chapter}`;
  const cached = chapters.get(key);
  if (cached) {
    // most recently used goes last
    chapters.delete(key);
    chapters.set(key, cached);
    return cached;
  }
  const info = BOOKS[book - 1];
  const client = supabase;
  const promise = (async () => {
    if (!client || !info) throw new Error('Licensed versions need the app backend');
    const { data, error } = await client.functions.invoke<{ verses: string[]; copyright: string; error?: string }>(
      'bible-text',
      {
        body: {
          action: 'chapter',
          ...remote,
          book: USFM[info.code] ?? info.code,
          bookName: info.name,
          chapter,
        },
      },
    );
    if (error || !data) {
      // The server explains itself in JSON ({ error: "ESV is busy…" }); show that when present.
      const reason = await (error as { context?: Response } | null)?.context
        ?.json()
        .then((b: { error?: string }) => b.error)
        .catch(() => undefined);
      if (reason && KEY_REFUSED.test(reason)) throw new InDevelopmentError(reason);
      throw new Error(reason ?? error?.message ?? 'No text');
    }
    return data;
  })();
  promise.then(
    (d) => {
      sizes.set(key, d.verses.length);
      trimCache();
    },
    () => chapters.delete(key),
  );
  chapters.set(key, promise);
  return promise;
}
