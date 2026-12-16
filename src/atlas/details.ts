/** What the Atlas knows about a place beyond its verses (see scripts/import-atlas-details.mjs). */
export type PlacePhoto = {
  /** 500 px wide, from Wikimedia Commons. */
  url: string;
  /** 330 px wide. */
  thumb: string;
  width: number;
  height: number;
  caption: string;
  credit: string;
  license: string;
  /** The photo's page on Wikimedia Commons (full size, license details). */
  page: string;
  /** Stored with the website at atlas/photos/<placeId>.jpg. */
  stored?: boolean;
};

export type PlaceDetails = {
  /** Easton's Bible Dictionary (1897, public domain). */
  easton?: string;
  /** Short note, e.g. "Now Barada River". */
  note?: string;
  /** Modern places it is identified with, best first (OpenBible.info). */
  identifications?: string[];
  openbible?: string;
  wikidata?: string;
  /** Wikipedia article titles by language: en, zh, es, fr. */
  wikipedia?: Partial<Record<'en' | 'zh' | 'es' | 'fr' | 'pt', string>>;
  photos?: PlacePhoto[];
};

const cache = new Map<string, Promise<Record<string, PlaceDetails>>>();

export async function loadDetails(placeId: string): Promise<PlaceDetails | undefined> {
  const { loaders } = await import('@/data/atlas/details');
  const key = /^[a-z]/.test(placeId) ? placeId[0] : '_';
  const load = loaders[key];
  if (!load) return undefined;
  if (!cache.has(key)) cache.set(key, load());
  return (await cache.get(key)!)[placeId];
}

/** Where a stored photo is served (the website may live under /bible-app). */
export const storedPhotoUrl = (placeId: string) => `${process.env.EXPO_BASE_URL ?? ''}/atlas/photos/${placeId}.jpg`;

const eastonCache = new Map<string, Promise<Record<string, string>>>();

/**
 * Easton's entry for a place translated into the reader's language, with [[n]] markers where
 * the English has its n-th Bible reference (see scripts/make-atlas-easton-i18n.mjs).
 * undefined when there is no translation (English, or not translated).
 */
export async function loadEastonTranslation(placeId: string, locale: string): Promise<string | undefined> {
  if (locale === 'en') return undefined;
  const { loaders } = await import('@/data/atlas/easton');
  const key = `${locale}/${/^[a-z]/.test(placeId) ? placeId[0] : '_'}`;
  const load = loaders[key];
  if (!load) return undefined;
  if (!eastonCache.has(key)) eastonCache.set(key, load());
  return (await eastonCache.get(key)!)[placeId];
}
