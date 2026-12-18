import { BOOK_NAMES_ES, BOOK_NAMES_FR, BOOK_NAMES_PT } from './book-names';
import { BOOK_ABBR_ZH_HANS, BOOK_NAMES_ZH_HANS } from './book-names-zh-hans';
import { BOOK_ABBR_ZH_HANT, BOOK_NAMES_ZH_HANT } from './book-names-zh-hant';
import type { Locale } from './index';

/** Book names per interface language (English comes from src/bible/books.ts). */
const NAMES: Record<Exclude<Locale, 'en'>, string[]> = {
  'zh-Hans': BOOK_NAMES_ZH_HANS,
  'zh-Hant': BOOK_NAMES_ZH_HANT,
  es: BOOK_NAMES_ES,
  fr: BOOK_NAMES_FR,
  pt: BOOK_NAMES_PT,
};

export function localizedBookName(id: number, locale: Locale, english: string): string {
  return locale === 'en' ? english : (NAMES[locale][id - 1] ?? english);
}

/** Every non-English way of writing each book: [names, Chinese short forms] by book id - 1. */
export function localizedAliases(index: number): { names: string[]; shortForms: string[] } {
  return {
    names: [BOOK_NAMES_ZH_HANS[index], BOOK_NAMES_ZH_HANT[index], BOOK_NAMES_ES[index], BOOK_NAMES_FR[index], BOOK_NAMES_PT[index]],
    shortForms: [BOOK_ABBR_ZH_HANS[index], BOOK_ABBR_ZH_HANT[index]],
  };
}
