import { useState } from 'react';

import { APP_LANGUAGES } from '@/bible/languages';
import { useReadingLocation } from '@/bible/reading-location';
import { PickerButton, SelectedChip } from '@/components/picker-button';
import { PickerSheet } from '@/components/picker-sheet';

/**
 * "Language ▾ English": choose the reading language. Only that language's
 * Bible versions and word meanings are offered afterwards.
 */
export function LanguagePicker() {
  const { language, setLanguage } = useReadingLocation();
  const [open, setOpen] = useState(false);
  const current = APP_LANGUAGES.find((l) => l.id === language) ?? APP_LANGUAGES[0];
  return (
    <>
      <PickerButton label="Language" onPress={() => setOpen(true)} />
      <SelectedChip label={current.label} />
      <PickerSheet
        visible={open}
        title="Language"
        hint="Bible versions and word meanings will be in this language."
        mode="one"
        options={APP_LANGUAGES}
        selected={[language]}
        onChange={([id]) => setLanguage(id as typeof language)}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
