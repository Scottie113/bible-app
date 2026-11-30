import { MEANING_LANGUAGES, type MeaningLanguage } from './original';
import { DEFAULT_TRANSLATION, getTranslation, TRANSLATIONS } from './translations';
import type { Translation } from './types';

/**
 * The reader's language. It decides which Bible versions are offered (Read
 * and Original tabs) and which language the meaning under each Hebrew/Greek
 * word is shown in.
 */
export type AppLanguage = 'en' | 'zh' | 'es' | 'fr';

export const APP_LANGUAGES: { id: AppLanguage; label: string; detail: string }[] = [
  { id: 'en', label: 'English', detail: 'KJV, World English Bible' },
  { id: 'zh', label: '中文', detail: '和合本 · 当代译本 · 世界中文圣经 · 易读圣经 (简体 / 繁體)' },
  { id: 'es', label: 'Español', detail: 'Reina-Valera 1909' },
  { id: 'fr', label: 'Français', detail: 'Louis Segond 1910 · sens des mots : Darby' },
];

export const DEFAULT_LANGUAGE: AppLanguage = 'en';

/** "zh-Hans" -> "zh" */
const family = (tag: string) => tag.split('-')[0] as AppLanguage;

export function languageOfTranslation(id: string): AppLanguage {
  return family(getTranslation(id).language);
}

export function translationsFor(language: AppLanguage): Translation[] {
  const list = TRANSLATIONS.filter((t) => family(t.language) === language);
  return list.length ? list : TRANSLATIONS.filter((t) => t.id === DEFAULT_TRANSLATION);
}

const MEANINGS: Record<AppLanguage, MeaningLanguage[]> = {
  en: ['en', 'none'],
  zh: ['zh-Hans', 'zh-Hant', 'none'],
  es: ['es', 'none'],
  fr: ['fr', 'none'],
};

/** Meaning choices for a language: its own language(s) plus "no meaning". */
export function meaningsFor(language: AppLanguage) {
  return MEANING_LANGUAGES.filter((m) => MEANINGS[language].includes(m.id));
}

export function isAppLanguage(value: unknown): value is AppLanguage {
  return APP_LANGUAGES.some((l) => l.id === value);
}

/**
 * Bring a reading setup in line with a language: keep what already fits,
 * otherwise use that language's first version / default meaning.
 */
export function fitToLanguage(
  language: AppLanguage,
  current: { translation: string; compare: string[]; meaning: MeaningLanguage },
) {
  const versions = translationsFor(language).map((t) => t.id);
  const compare = current.compare.filter((id) => versions.includes(id));
  return {
    translation: versions.includes(current.translation) ? current.translation : versions[0],
    compare: compare.length ? compare : [versions[0]],
    meaning: MEANINGS[language].includes(current.meaning) ? current.meaning : MEANINGS[language][0],
  };
}
