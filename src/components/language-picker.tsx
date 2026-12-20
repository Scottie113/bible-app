import { useState } from 'react';

import { APP_LANGUAGES } from '@/bible/languages';
import { useReadingLocation } from '@/bible/reading-location';
import { PickerButton, SelectedChip } from '@/components/picker-button';
import { PickerSheet } from '@/components/picker-sheet';
import { PickerColor } from '@/constants/theme';
import { useI18n } from '@/i18n/use-i18n';

/**
 * "Language ▾ English": choose the reading language. Only that language's
 * Bible versions and word meanings are offered afterwards.
 */
export function LanguagePicker() {
  const { language, setLanguage } = useReadingLocation();
  const [open, setOpen] = useState(false);
  const { t } = useI18n();
  const current = APP_LANGUAGES.find((l) => l.id === language) ?? APP_LANGUAGES[0];
  return (
    <>
      <PickerButton label={t('language.button')} onPress={() => setOpen(true)} color={PickerColor.language} />
      <SelectedChip label={current.label} color={PickerColor.language} />
      <PickerSheet
        visible={open}
        title={t('language.button')}
        hint={t('language.hint')}
        mode="one"
        options={APP_LANGUAGES}
        selected={[language]}
        onChange={([id]) => setLanguage(id as typeof language)}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
