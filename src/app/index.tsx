import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';

import { useReadingLocation } from '@/bible/reading-location';
import { useChapter } from '@/bible/source';
import { translationsFor } from '@/bible/languages';
import { InDevelopmentError, useRemoteVersions } from '@/bible/remote';
import { getTranslation } from '@/bible/translations';
import { toVerseId } from '@/bible/verse-id';
import { ChapterHeader } from '@/components/chapter-header';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { LanguagePicker } from '@/components/language-picker';
import { PickerButton, SelectedChip } from '@/components/picker-button';
import { PickerSheet } from '@/components/picker-sheet';
import { useVerseScroll } from '@/components/use-verse-scroll';
import { VersionCredit } from '@/components/version-credit';
import { VerseActions, type VerseMention } from '@/components/verse-actions';
import { Fonts, HighlightColors, MaxContentWidth, PickerColor, Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n/use-i18n';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useStoreState } from '@/sync/account';

/** A note or document that mentions a verse. */
type Mention = VerseMention;

export default function ReadScreen() {
  const { book, chapter, language, translation, setTranslation } = useReadingLocation();
  useRemoteVersions(); // re-render when licensed versions become available
  const { verses, error } = useChapter(translation, book, chapter);
  const { scrollRef, focused, setFocused, onListLayout, onVerseLayout } = useVerseScroll();
  const { highlights, notes, documents } = useStoreState();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [notesFor, setNotesFor] = useState<Mention[] | null>(null);
  const [pickingVersion, setPickingVersion] = useState(false);
  const { t, bookName } = useI18n();
  const router = useRouter();

  // Which notes mention each verse of this chapter (and the chapter as a whole).
  const chapterStart = toVerseId({ book, chapter, verse: 0 });
  const notesByVerse = useMemo(() => {
    const map = new Map<number, Mention[]>();
    const add = (verseIds: number[], mention: Mention) => {
      for (const id of verseIds) {
        if (id < chapterStart || id >= chapterStart + 1000) continue;
        const list = map.get(id) ?? [];
        if (!list.some((m) => m.id === mention.id)) list.push(mention);
        map.set(id, list);
      }
    };
    for (const n of Object.values(notes)) {
      if (!n.deleted_at) add(n.verse_ids, { kind: 'note', id: n.id, title: n.title, snippet: n.body });
    }
    for (const d of Object.values(documents)) {
      if (!d.deleted_at) add(d.verse_ids, { kind: 'doc', id: d.id, title: d.title, snippet: d.plain_text });
    }
    return map;
  }, [notes, documents, chapterStart]);
  const chapterNotes = notesByVerse.get(chapterStart);

  const selected = focused && verses?.[focused - 1];
  const openMention = (m: Mention) => {
    setNotesFor(null);
    if (m.kind === 'note') router.push({ pathname: '/docs/notes/[id]', params: { id: m.id } });
    else router.push({ pathname: '/docs/[id]', params: { id: m.id } });
  };

  return (
    <Screen ref={scrollRef}>
      <ChapterHeader />
      <View style={styles.versionRow}>
        <LanguagePicker />
        <PickerButton label={t('read.version')} onPress={() => setPickingVersion(true)} color={PickerColor.version} />
        <SelectedChip label={getTranslation(translation).abbreviation} color={PickerColor.version} />
      </View>
      <PickerSheet
        visible={pickingVersion}
        title={t('read.versionTitle')}
        mode="one"
        options={translationsFor(language).map((v) => ({ id: v.id, label: v.name, detail: t('read.shownAs', { abbr: v.abbreviation }) }))}
        selected={[translation]}
        onChange={([id]) => setTranslation(id)}
        onClose={() => setPickingVersion(false)}
      />

      <View style={styles.headingRow}>
        <ThemedText type="subtitle" style={styles.heading}>
          {bookName(book)} {chapter}
        </ThemedText>
        {chapterNotes && <NoteMarker count={chapterNotes.length} onPress={() => setNotesFor(chapterNotes)} />}
      </View>

      {error ? (
        <ThemedText themeColor="textSecondary">
          {error instanceof InDevelopmentError
            ? t('read.inDevelopment', { abbr: getTranslation(translation).abbreviation })
            : t('read.couldNotLoad', { error: error.message })}
        </ThemedText>
      ) : !verses ? (
        <ActivityIndicator style={styles.loading} />
      ) : verses.length === 0 ? (
        <ThemedView type="backgroundElement" style={styles.notice}>
          <ThemedText type="smallBold">
            {getTranslation(translation).coverage === 'nt'
              ? t('read.ntOnly', { name: getTranslation(translation).name })
              : t('read.notInVersion', { ref: `${bookName(book)} ${chapter}` })}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('read.chooseAnother', { book: bookName(book) })}
          </ThemedText>
        </ThemedView>
      ) : (
        <View onLayout={onListLayout}>
          {verses.map((v) => {
            const highlight = highlights[v.id];
            const color = highlight && !highlight.deleted_at ? HighlightColors[scheme][highlight.color] : undefined;
            const verseNotes = notesByVerse.get(v.id);
            return (
              <View key={v.id} onLayout={(e) => onVerseLayout(v.verse, e)}>
                <Pressable onPress={() => setFocused(focused === v.verse ? null : v.verse)}>
                  <ThemedView
                    type={focused === v.verse ? 'backgroundSelected' : 'background'}
                    style={[styles.verse, color ? { backgroundColor: color } : null, focused === v.verse && styles.verseFocused]}>
                    <ThemedText style={styles.verseText}>
                      <ThemedText type="smallBold" themeColor="textSecondary" style={styles.number}>
                        {v.verse}{' '}
                      </ThemedText>
                      {v.text || <ThemedText themeColor="textSecondary">{t('read.verseMissing')}</ThemedText>}
                      {verseNotes && (
                        <ThemedText
                          onPress={() => setNotesFor(verseNotes)}
                          accessibilityRole="button"
                          accessibilityLabel={t('read.notes', { n: verseNotes.length })}
                          style={styles.inlineMarker}>
                          {'  '}📝{verseNotes.length > 1 ? verseNotes.length : ''}
                        </ThemedText>
                      )}
                    </ThemedText>
                  </ThemedView>
                </Pressable>
                {focused === v.verse && selected && (
                  <VerseActions
                    verseId={v.id}
                    quote={{ text: v.text, translation: getTranslation(translation).abbreviation }}
                    onClose={() => setFocused(null)}
                    mentions={verseNotes}
                    onOpenMention={openMention}
                  />
                )}
              </View>
            );
          })}
        </View>
      )}

      <VersionCredit version={getTranslation(translation)} passage={`${bookName(book)} ${chapter}`} style={styles.credit} />

      <NotesList
        notes={notesFor}
        onClose={() => setNotesFor(null)}
        onOpen={openMention}
      />
    </Screen>
  );
}

function NoteMarker({ count, onPress }: { count: number; onPress: () => void }) {
  const { t } = useI18n();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={t('read.notes', { n: count })}>
      <ThemedView type="backgroundElement" style={styles.marker}>
        <ThemedText type="small">📝 {count}</ThemedText>
      </ThemedView>
    </Pressable>
  );
}

/** Small popup listing the notes that mention a verse. */
function NotesList({
  notes,
  onClose,
  onOpen,
}: {
  notes: Mention[] | null;
  onClose: () => void;
  onOpen: (mention: Mention) => void;
}) {
  const { t } = useI18n();
  return (
    <Modal visible={!!notes} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('common.close')} />
      <ThemedView style={styles.popup}>
        <ThemedText type="smallBold">{t('read.mentions')}</ThemedText>
        {notes?.map((n) => (
          <Pressable key={n.id} onPress={() => onOpen(n)} accessibilityRole="link">
            <ThemedView type="backgroundElement" style={styles.popupRow}>
              <ThemedText type="smallBold" numberOfLines={1}>
                {n.kind === 'note' ? '📝 ' : '📄 '}
                {n.title || (n.kind === 'note' ? t('common.untitledNote') : t('common.untitledDocument'))}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
                {n.snippet.trim()}
              </ThemedText>
            </ThemedView>
          </Pressable>
        ))}
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  notice: { padding: Spacing.three, borderRadius: Spacing.three, gap: Spacing.one },
  credit: { marginTop: Spacing.three },
  versionRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.two },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  heading: { fontFamily: Fonts.serif },
  loading: { marginTop: Spacing.five },
  verse: { paddingVertical: Spacing.one, paddingHorizontal: Spacing.two, borderRadius: Spacing.one },
  verseFocused: { borderWidth: 1, borderColor: '#3c87f7' },
  verseText: { fontFamily: Fonts.serif, fontSize: 18, lineHeight: 30, fontWeight: 400 },
  number: { fontSize: 12 },
  inlineMarker: { fontSize: 14 },
  marker: { paddingVertical: Spacing.one, paddingHorizontal: Spacing.two, borderRadius: Spacing.two },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.35)' },
  popup: {
    zIndex: 1, // above the dimmed backdrop (which is absolutely positioned)
    marginTop: 'auto',
    marginBottom: 'auto',
    marginHorizontal: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.two,
    borderRadius: Spacing.four,
    width: '90%',
    maxWidth: MaxContentWidth / 1.5,
    alignSelf: 'center',
  },
  popupRow: { padding: Spacing.three, borderRadius: Spacing.two, gap: Spacing.one },
});
