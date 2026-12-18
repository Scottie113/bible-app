import { en, type StringKey, type Strings } from './en';
import { es } from './es';
import { fr } from './fr';
import { pt } from './pt';
import { zhHans } from './zh-Hans';
import { zhHant } from './zh-Hant';

/**
 * Interface language. Follows the reader's Language choice; for Chinese it
 * follows the script of the version being read (简体 or 繁體).
 */
export type Locale = 'en' | 'zh-Hans' | 'zh-Hant' | 'es' | 'fr' | 'pt';

const TABLES: Record<Locale, Strings> = { en, 'zh-Hans': zhHans, 'zh-Hant': zhHant, es, fr, pt };

/** Keys that come in _one/_other pairs, used without the suffix: t('read.notes', { n: 3 }). */
type PluralKey = StringKey extends infer K ? (K extends `${infer Base}_one` ? Base : never) : never;
export type TKey = StringKey | PluralKey;
export type TVars = Record<string, string | number>;

// The current locale, for code that runs outside React components (e.g. formatting a
// reference). Set by ReadingLocationProvider while it renders, before its children.
let current: Locale = 'en';
export const setCurrentLocale = (locale: Locale) => {
  current = locale;
};
export const getLocale = () => current;

export function translate(locale: Locale, key: TKey, vars: TVars = {}): string {
  const table = TABLES[locale];
  let full = key as string;
  if (typeof vars.n === 'number' && !(key in table)) full = `${key}_${vars.n === 1 ? 'one' : 'other'}`;
  const text = table[full as StringKey] ?? en[full as StringKey] ?? key;
  // {example}/{example2} default to a reference written in this language.
  const fill: TVars = { example: table['ex.ref'], example2: table['ex.ref2'], ...vars };
  return text.replace(/\{(\w+)\}/g, (m, name: string) => (name in fill ? String(fill[name]) : m));
}

/** Translate with the current locale (outside React components). */
export const t = (key: TKey, vars?: TVars) => translate(current, key, vars);

/** All strings of one locale, e.g. to hand to the document editor. */
export const stringsFor = (locale: Locale): Strings => TABLES[locale];

/** BCP-47 tag for dates and numbers. */
export const dateLocale = (locale: Locale) =>
  ({ en: 'en-US', 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW', es: 'es', fr: 'fr', pt: 'pt-BR' })[locale];
