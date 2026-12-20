import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import {
  languageLabel,
  languageOf,
  useMeanings,
  useOriginalChapter,
  type MeaningLanguage,
  type Word,
} from '@/bible/original';
import { useReadingLocation } from '@/bible/reading-location';
import { useChapters } from '@/bible/source';
import { meaningsFor, translationsFor } from '@/bible/languages';
import { InDevelopmentError, useRemoteVersions } from '@/bible/remote';
import { getTranslation } from '@/bible/translations';
import { formatRef } from '@/bible/verse-id';
import { ChapterHeader } from '@/components/chapter-header';
import { InterlinearVerse, type InterlinearOptions } from '@/components/interlinear-verse';
import { LanguagePicker } from '@/components/language-picker';
import { PickerButton, SelectedChip } from '@/components/picker-button';
import { PickerSheet } from '@/components/picker-sheet';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useVerseScroll } from '@/components/use-verse-scroll';
import { VersionCredit } from '@/components/version-credit';
import { WordSheet } from '@/components/word-sheet';
import { Fonts, PickerColor, Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n/use-i18n';

/**
 * Original-language view: each verse in the Hebrew (Old Testament) or Greek
 * (New Testament) it was written in, word by word, with the chosen modern
 * translations underneath. Tap a word to see what it means and why it was
 * translated that way.
 */
export default function OriginalScreen() {
  const {
    book,
    chapter,
    compare,
    setCompareList,
    show,
    language: readerLanguage,
    meaning,
    setMeaning,
  } = useReadingLocation();
  const language = languageOf(book);
  const original = useOriginalChapter(book, chapter);
  useRemoteVersions(); // re-render when licensed versions become available
  const translations = useChapters(compare, book, chapter);
  const [showTranslit, setShowTranslit] = useState(true);
  const { t, bookName } = useI18n();
  const langName = languageLabel(language);
  const options: InterlinearOptions = { showTranslit, meaning };
  const meanings = useMeanings(meaning, book, chapter);
  const meaningChoices = meaningsFor(readerLanguage);
  const [picker, setPicker] = useState<'versions' | 'meaning' | null>(null);
  const meaningLabel = meaningChoices.find((m) => m.id === meaning)?.label ?? meaning;
  const [picked, setPicked] = useState<{ verse: number; word: Word } | null>(null);
  const { scrollRef, focused: highlight, onListLayout, onVerseLayout } = useVerseScroll();

  const onPressWord = useCallback((verse: number, word: Word) => setPicked({ verse, word }), []);

  const loaded =
    original.verses && compare.every((id) => translations[id]) && (meaning === 'en' || meaning === 'none' || meanings);
  const verseCount = Math.max(
    original.verses?.length ?? 0,
    ...compare.map((id) => translations[id]?.verses?.length ?? 0),
  );

  return (
    <Screen ref={scrollRef}>
      <ChapterHeader />

      <View style={styles.controls}>
        <View style={styles.row}>
          <LanguagePicker />
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {t('orig.compareWith', { lang: langName })}
        </ThemedText>
        <View style={styles.row}>
          <PickerButton label={t('orig.versions')} onPress={() => setPicker('versions')} color={PickerColor.version} />
          {compare.length ? (
            compare.map((id) => <SelectedChip key={id} label={getTranslation(id).abbreviation} color={PickerColor.version} />)
          ) : (
            <ThemedText type="small" themeColor="textSecondary">
              {t('orig.noneOnly', { lang: langName })}
            </ThemedText>
          )}
        </View>
        <View style={styles.row}>
          <PickerButton label={t('orig.meaning')} onPress={() => setPicker('meaning')} color={PickerColor.meaning} />
          <SelectedChip label={meaningLabel} color={PickerColor.meaning} />
          <Toggle
            label={t('orig.pronunciation')}
            on={showTranslit}
            onPress={() => setShowTranslit(!showTranslit)}
          />
        </View>
      </View>

      <PickerSheet
        visible={picker === 'versions'}
        title={t('orig.versionsTitle')}
        hint={t('orig.versionsHint', { lang: langName })}
        mode="many"
        options={translationsFor(readerLanguage).map((v) => ({ id: v.id, label: v.name, detail: t('read.shownAs', { abbr: v.abbreviation }) }))}
        selected={compare}
        onChange={setCompareList}
        onClose={() => setPicker(null)}
      />
      <PickerSheet
        visible={picker === 'meaning'}
        title={t('orig.meaningTitle')}
        hint={t('orig.meaningHint')}
        mode="one"
        options={meaningChoices}
        selected={[meaning]}
        onChange={([id]) => setMeaning(id as MeaningLanguage)}
        onClose={() => setPicker(null)}
      />

      <ThemedText type="subtitle" style={styles.heading}>
        {bookName(book)} {chapter}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {language === 'hebrew'
          ? t('orig.hebrewNote')
          : t('orig.greekNote')}
      </ThemedText>

      {original.error ? (
        <ThemedText themeColor="textSecondary">{t('orig.couldNotLoad', { lang: langName, error: original.error.message })}</ThemedText>
      ) : !loaded ? (
        <ActivityIndicator style={styles.loading} />
      ) : (
        <View style={styles.verses} onLayout={onListLayout}>
          {Array.from({ length: verseCount }, (_, i) => i + 1).map((verse) => (
            <ThemedView
              key={`${book}:${chapter}:${verse}`}
              type={highlight === verse ? 'backgroundSelected' : 'backgroundElement'}
              style={styles.verse}
              onLayout={(e) => onVerseLayout(verse, e)}>
              <ThemedText type="smallBold" themeColor="textSecondary">
                {formatRef({ book, chapter, verse })}
              </ThemedText>

              <InterlinearVerse
                words={original.verses?.[verse - 1] ?? []}
                language={language}
                options={options}
                meanings={meanings?.[verse - 1]}
                selectedIndex={picked?.verse === verse ? picked.word.index : undefined}
                onPressWord={(w) => onPressWord(verse, w)}
              />

              {compare.map((id) => {
                const state = translations[id];
                const tr = getTranslation(id);
                const text = state?.error
                  ? state.error instanceof InDevelopmentError
                    ? t('read.inDevelopment', { abbr: tr.abbreviation })
                    : t('orig.couldNotLoadShort', { error: state.error.message })
                  : state?.verses?.[verse - 1]?.text;
                return (
                  <ThemedText key={id} style={styles.translation} accessibilityLanguage={tr.language}>
                    <ThemedText type="smallBold" themeColor="textSecondary">
                      {tr.abbreviation}
                      {'  '}
                    </ThemedText>
                    {text || (
                      <ThemedText themeColor="textSecondary">
                        {tr.coverage === 'nt' && book < 40 ? t('orig.ntOnly') : '—'}
                      </ThemedText>
                    )}
                  </ThemedText>
                );
              })}
            </ThemedView>
          ))}
        </View>
      )}

      {compare.some((id) => getTranslation(id).notice || getTranslation(id).link) && (
        <View style={styles.credits}>
          {compare.map((id) => (
            <VersionCredit key={id} version={getTranslation(id)} passage={`${bookName(book)} ${chapter}`} />
          ))}
        </View>
      )}

      <WordSheet
        meaningLanguage={meaning}
        word={picked?.word ?? null}
        language={language}
        meaning={
          picked && meaning !== 'en' && meaning !== 'none'
            ? { label: meaningLabel, text: meanings?.[picked.verse - 1]?.[picked.word.index] ?? '' }
            : null
        }
        verseRef={picked ? { book, chapter, verse: picked.verse } : null}
        onClose={() => setPicked(null)}
        onGoToVerse={show}
      />
    </Screen>
  );
}

function Toggle({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView type={on ? 'backgroundSelected' : 'backgroundElement'} style={styles.toggle}>
        <ThemedText type="small" themeColor={on ? 'text' : 'textSecondary'}>
          {on ? '✓ ' : ''}
          {label}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  controls: { gap: Spacing.two },
  credits: { gap: Spacing.two, marginTop: Spacing.three },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.two },
  toggle: { paddingVertical: Spacing.one, paddingHorizontal: Spacing.three, borderRadius: Spacing.three },
  heading: { fontFamily: Fonts.serif },
  loading: { marginTop: Spacing.five },
  verses: { gap: Spacing.three },
  verse: { padding: Spacing.three, borderRadius: Spacing.three, gap: Spacing.two },
  translation: { fontFamily: Fonts.serif, fontSize: 17, lineHeight: 27, fontWeight: 400 },
  pressed: { opacity: 0.6 },
});
