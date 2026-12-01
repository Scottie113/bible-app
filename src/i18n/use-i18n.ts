import { useMemo } from 'react';

import { bookName } from '@/bible/books';
import { useReadingLocation } from '@/bible/reading-location';

import { dateLocale, translate, type Locale, type TKey, type TVars } from './index';

/** Interface text in the reader's language. Components using it re-render when the language changes. */
export function useI18n() {
  const { locale } = useReadingLocation();
  return useMemo(
    () => ({
      locale: locale as Locale,
      t: (key: TKey, vars?: TVars) => translate(locale, key, vars),
      bookName,
      formatDate: (iso: string) => new Date(iso).toLocaleDateString(dateLocale(locale)),
    }),
    [locale],
  );
}
