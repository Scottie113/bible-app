import { useState } from 'react';
import { ActivityIndicator, Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { explainForm } from '@/bible/explain-form';
import { describeMorphology } from '@/bible/morphology';
import {
  displayGloss,
  displayOriginal,
  displayTranslit,
  hasRenderings,
  meaningLanguages,
  useCbolEntry,
  useLexiconEntry,
  useRenderings,
  type MeaningLanguage,
  type OriginalLanguage,
  type Word,
} from '@/bible/original';
import { formatRef, fromVerseId, type VerseRef } from '@/bible/verse-id';
import { cbolSense, stepSense } from '@/bible/verse-sense';
import { ORIGINAL_FONT } from '@/components/interlinear-verse';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n/use-i18n';

type Props = {
  word: Word | null;
  language: OriginalLanguage;
  verseRef: VerseRef | null;
  /** The word's meaning in the language chosen on the Original tab (besides English). */
  meaning?: { label: string; text: string } | null;
  /** The meaning language chosen on the Original tab; Spanish, French and Chinese replace the English lists. */
  meaningLanguage?: MeaningLanguage;
  onClose: () => void;
  onGoToVerse: (ref: VerseRef) => void;
};

/**
 * Everything about one Hebrew or Greek word: what it means here, its grammar,
 * the dictionary entry, how translators usually render it, and where else it
 * appears — so a reader can see *why* it was translated the way it was.
 */
export function WordSheet({ word, language, verseRef, meaning, meaningLanguage, onClose, onGoToVerse }: Props) {
  const { entry, loaded } = useLexiconEntry(word?.strong);
  // In the chosen language: how that language's Bible translated this word (none for English).
  const local = useRenderings(meaningLanguage, word?.strong);
  const localWords = local?.length ? local : undefined;
  const localSource = hasRenderings(meaningLanguage) ? meaningLanguages().find((m) => m.id === meaningLanguage)?.detail : undefined;
  const [fullDefinition, setFullDefinition] = useState(false);
  // With 中文 chosen the card is all Chinese: the CBOL dictionary (信望愛) replaces STEPBible's English
  // one, which shows only if CBOL has no entry for the word.
  const chinese = meaningLanguage === 'zh-Hans' || meaningLanguage === 'zh-Hant';
  const chineseDef = useCbolEntry(meaningLanguage, word?.strong);
  const chineseLines = chineseOnly(chineseDef);
  const [fullChinese, setFullChinese] = useState(false);
  const [allRefs, setAllRefs] = useState(false);
  const { t, locale } = useI18n();

  const close = () => {
    setFullDefinition(false);
    setFullChinese(false);
    setAllRefs(false);
    onClose();
  };

  const defLines = entry?.def.split('\n') ?? [];
  // Why it means this here: what its form adds, and the dictionary sense that cites this verse.
  // In the meaning language chosen on the Original tab (Chinese, Spanish, French), else the interface language.
  const noteLocale = meaningLanguage && meaningLanguage !== 'en' && meaningLanguage !== 'none' ? meaningLanguage : locale;
  const formNotes = word ? explainForm(word.morph, language, noteLocale, word.text) : [];
  const senseHere = chineseDef ? cbolSense(chineseLines, verseRef) : stepSense(entry?.def, verseRef, language);
  const refs = entry?.refs ?? [];

  return (
    <Modal visible={!!word} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel={t('word.closeDetails')} />
      <ThemedView style={styles.sheet}>
        <SafeAreaView edges={['bottom']} style={styles.fill}>
          {word && (
            <ScrollView contentContainerStyle={styles.content}>
              <View style={styles.header}>
                <View style={styles.fill}>
                  <ThemedText style={[styles.lemma, { fontFamily: ORIGINAL_FONT }]}>
                    {entry?.lemma ?? displayOriginal(word.text)}
                  </ThemedText>
                  <ThemedText themeColor="textSecondary">
                    {entry?.translit ?? displayTranslit(word.translit)} · {word.strong}
                  </ThemedText>
                </View>
                <Pressable onPress={close} hitSlop={12} accessibilityRole="button">
                  <ThemedText type="linkPrimary">{t('common.close')}</ThemedText>
                </Pressable>
              </View>

              <Section title={verseRef ? t('word.in', { ref: formatRef(verseRef) }) : t('word.inThisVerse')}>
                {/* Hebrew and English on separate lines so right-to-left text doesn't reorder the English. */}
                <ThemedText style={[styles.form, { fontFamily: ORIGINAL_FONT }]}>{displayOriginal(word.text)}</ThemedText>
                <ThemedText style={styles.ltr}>
                  {chinese
                    ? `${displayTranslit(word.translit)} — ${meaning?.text ? `“${meaning.text}”` : t('word.noWord')}`
                    : `${displayTranslit(word.translit)} — “${displayGloss(word.gloss)}”${
                        meaning ? ` · ${meaning.label}: ${meaning.text ? `“${meaning.text}”` : t('word.noWord')}` : ''
                      }`}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {describeMorphology(word.morph, language)}
                </ThemedText>
                {word.variant && (
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('word.variant')}
                  </ThemedText>
                )}
              </Section>

              {formNotes.length > 0 && (
                <Section title={t('word.formMeaning')}>
                  {formNotes.map((note) => (
                    <ThemedText key={note} type="small" style={styles.defLine}>
                      • {note}
                    </ThemedText>
                  ))}
                </Section>
              )}

              {!loaded ? (
                <ActivityIndicator style={styles.loading} />
              ) : !entry ? (
                <ThemedText themeColor="textSecondary">{t('word.noEntry', { id: word.strong })}</ThemedText>
              ) : (
                <>
                  <Section title={t('word.basicMeaning')}>
                    {localWords ? (
                      <>
                        <ThemedText type="smallBold">{localWords[0][0]}</ThemedText>
                        {!chinese && (
                          <ThemedText type="small" themeColor="textSecondary">
                            {t('word.inEnglish', { gloss: entry.gloss })}
                            {entry.pos ? `  ·  ${entry.pos}` : ''}
                          </ThemedText>
                        )}
                      </>
                    ) : (
                      <ThemedText type="smallBold">
                        {entry.gloss}
                        {entry.pos ? `  ·  ${entry.pos}` : ''}
                      </ThemedText>
                    )}
                  </Section>

                  {senseHere.length > 0 && verseRef && (
                    <Section title={t('word.senseHere', { ref: formatRef(verseRef) })}>
                      {senseHere.map((line, i) => (
                        <ThemedText key={i} type={i === senseHere.length - 1 ? 'smallBold' : 'small'} style={styles.senseLine}>
                          {line}
                        </ThemedText>
                      ))}
                      <ThemedText type="small" themeColor="textSecondary">
                        {t(chineseDef ? 'word.senseNoteCbol' : 'word.senseNote')}
                      </ThemedText>
                    </Section>
                  )}

                  {!!chineseDef && (
                    <Section title={t('word.dictionary')}>
                      {(fullChinese ? chineseLines : chineseLines.slice(0, 12)).map((line, i) => (
                        <ThemedText key={i} type="small" style={styles.defLine}>
                          {line}
                        </ThemedText>
                      ))}
                      {chineseLines.length > 12 && (
                        <Pressable onPress={() => setFullChinese(!fullChinese)} accessibilityRole="button">
                          <ThemedText type="linkPrimary">{fullChinese ? t('word.showLess') : t('word.showFull')}</ThemedText>
                        </Pressable>
                      )}
                      <ThemedText
                        type="small"
                        themeColor="textSecondary"
                        accessibilityRole="link"
                        onPress={() => Linking.openURL('https://bible.fhl.net/')}>
                        {t('word.cbolCredit')}
                      </ThemedText>
                    </Section>
                  )}

                  {localWords ? (
                    <Section title={t('word.howTranslatedLocal')}>
                      <View style={styles.chips}>
                        {localWords.map(([text, n]) => (
                          <ThemedView key={text} type="backgroundElement" style={styles.chip}>
                            <ThemedText type="small">
                              {text} <ThemedText type="small" themeColor="textSecondary">×{n}</ThemedText>
                            </ThemedText>
                          </ThemedView>
                        ))}
                      </View>
                      <ThemedText type="small" themeColor="textSecondary">
                        {t('word.localNote', { source: localSource ?? '' })}
                      </ThemedText>
                    </Section>
                  ) : !!entry.renderings?.length && (
                    <Section
                      title={t('word.howTranslated', {
                        n: entry.count ?? 0,
                        testament: t(language === 'hebrew' ? 'books.ot' : 'books.nt'),
                      })}>
                      <View style={styles.chips}>
                        {entry.renderings.map(([text, n]) => (
                          <ThemedView key={text} type="backgroundElement" style={styles.chip}>
                            <ThemedText type="small">
                              {text} <ThemedText type="small" themeColor="textSecondary">×{n}</ThemedText>
                            </ThemedText>
                          </ThemedView>
                        ))}
                      </View>
                      <ThemedText type="small" themeColor="textSecondary">
                        {t('word.renderingsNote')}
                      </ThemedText>
                    </Section>
                  )}

                  {!!entry.def && !chineseDef && (
                    <Section title={t('word.dictionary')}>
                      <ThemedText type="small" themeColor="textSecondary">
                        {t('word.englishOnly')}
                      </ThemedText>
                      {(fullDefinition ? defLines : defLines.slice(0, 6)).map((line, i) => (
                        <ThemedText key={i} type="small" style={styles.defLine}>
                          {line}
                        </ThemedText>
                      ))}
                      {defLines.length > 6 && (
                        <Pressable onPress={() => setFullDefinition(!fullDefinition)} accessibilityRole="button">
                          <ThemedText type="linkPrimary">{fullDefinition ? t('word.showLess') : t('word.showFull')}</ThemedText>
                        </Pressable>
                      )}
                    </Section>
                  )}

                  {refs.length > 0 && (
                    <Section
                      title={
                        (entry.verses ?? 0) > refs.length
                          ? t('word.whereExamples', { shown: refs.length, total: entry.verses ?? 0 })
                          : t('word.where', { n: refs.length })
                      }>
                      <View style={styles.chips}>
                        {(allRefs ? refs : refs.slice(0, 24)).map((id) => {
                          const ref = fromVerseId(id);
                          return (
                            <Pressable
                              key={id}
                              accessibilityRole="link"
                              onPress={() => {
                                close();
                                onGoToVerse(ref);
                              }}>
                              <ThemedView type="backgroundElement" style={styles.chip}>
                                <ThemedText type="small">{formatRef(ref)}</ThemedText>
                              </ThemedView>
                            </Pressable>
                          );
                        })}
                      </View>
                      {refs.length > 24 && (
                        <Pressable onPress={() => setAllRefs(!allRefs)} accessibilityRole="button">
                          <ThemedText type="linkPrimary">
                            {allRefs ? t('word.showFewer') : t('word.showMore', { n: refs.length - 24 })}
                          </ThemedText>
                        </Pressable>
                      )}
                    </Section>
                  )}
                </>
              )}

              <ThemedText type="small" themeColor="textSecondary" style={styles.credit}>
                {t('word.credit')}
              </ThemedText>
            </ScrollView>
          )}
        </SafeAreaView>
      </ThemedView>
    </Modal>
  );
}

/**
 * A CBOL entry as lines, without blank lines (each line already has the section's spacing)
 * and without its English King James count ("欽定本 - word 218, saying 50, …" and the lines
 * that continue it), so the Chinese card stays in Chinese.
 */
function chineseOnly(def: string | undefined) {
  const lines: string[] = [];
  let inKjv = false;
  for (const line of def?.split('\n') ?? []) {
    if (!line.trim()) continue;
    if (/^\s*(欽定本|钦定本|AV)\s*-/.test(line)) inKjv = true;
    else if (inKjv && !/^\s/.test(line)) inKjv = false;
    if (!inKjv) lines.push(line);
  }
  return lines;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {title}
      </ThemedText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    maxHeight: '80%',
    minHeight: '45%',
    borderTopLeftRadius: Spacing.four,
    borderTopRightRadius: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  content: { padding: Spacing.four, gap: Spacing.four },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three },
  lemma: { fontSize: 32, lineHeight: 46, fontWeight: 400, textAlign: 'left' },
  form: { fontSize: 22, lineHeight: 34, fontWeight: 400, textAlign: 'left' },
  ltr: { writingDirection: 'ltr', textAlign: 'left' },
  section: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { paddingVertical: Spacing.one, paddingHorizontal: Spacing.two, borderRadius: Spacing.two },
  defLine: { fontWeight: 400 },
  senseLine: { writingDirection: 'ltr', textAlign: 'left' },
  loading: { marginVertical: Spacing.four },
  credit: { marginTop: Spacing.two },
});
