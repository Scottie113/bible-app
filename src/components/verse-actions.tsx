import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { objectsIn } from '@/bible/objects';
import { formatRef, fromVerseId } from '@/bible/verse-id';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { HighlightColors, MaxContentWidth, Spacing } from '@/constants/theme';
import { objectName } from '@/i18n/objects';
import { useI18n } from '@/i18n/use-i18n';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAccount, useStoreState } from '@/sync/account';
import { HIGHLIGHT_COLORS, type HighlightColor } from '@/sync/types';

type Props = {
  verseId: number;
  /** Text of the verse and its translation label, quoted when adding to a note. */
  quote: { text: string; translation: string };
  onClose: () => void;
  /** Notes and documents that mention this verse. */
  mentions?: VerseMention[];
  onOpenMention?: (mention: VerseMention) => void;
};

/** A note or document that mentions a verse. */
export type VerseMention = { kind: 'note' | 'doc'; id: string; title: string; snippet: string };

/** Bar shown under a tapped verse: highlight colors, add to note, close. */
export function VerseActions({ verseId, quote, onClose, mentions, onOpenMention }: Props) {
  const { session, store } = useAccount();
  const { highlights } = useStoreState();
  const router = useRouter();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [choosingNote, setChoosingNote] = useState(false);
  const { t } = useI18n();
  const label = formatRef(fromVerseId(verseId));
  const current = highlights[verseId];
  const currentColor = current && !current.deleted_at ? current.color : null;

  if (!session || !store) {
    return (
      <ThemedView type="backgroundElement" style={styles.panel}>
        <View style={styles.bar}>
          <ThemedText type="small">{label}</ThemedText>
          <Pressable onPress={() => router.push('/docs/notes')} accessibilityRole="link">
            <ThemedText type="linkPrimary">{t('verse.signInToHighlight')}</ThemedText>
          </Pressable>
          <CloseButton onPress={onClose} />
        </View>
        <VerseExtras verseId={verseId} mentions={mentions} onOpenMention={onOpenMention} />
      </ThemedView>
    );
  }

  const toggle = (color: HighlightColor) => store.setHighlight(verseId, currentColor === color ? null : color);

  return (
    <ThemedView type="backgroundElement" style={styles.panel}>
      <View style={styles.bar}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <View style={styles.colors}>
        {HIGHLIGHT_COLORS.map((color) => (
          <Pressable
            key={color}
            onPress={() => toggle(color)}
            accessibilityRole="button"
            accessibilityLabel={t(currentColor === color ? 'verse.removeHighlight' : 'verse.highlight', { color: t(`color.${color}`) })}
            accessibilityState={{ selected: currentColor === color }}
            hitSlop={4}>
            <View
              style={[
                styles.swatch,
                { backgroundColor: HighlightColors[scheme][color] },
                currentColor === color && styles.swatchOn,
              ]}
            />
          </Pressable>
        ))}
      </View>
      <Pressable onPress={() => setChoosingNote(true)} accessibilityRole="button">
        <ThemedText type="linkPrimary">{t('verse.addToNote')}</ThemedText>
      </Pressable>
      <CloseButton onPress={onClose} />
      </View>
      <VerseExtras verseId={verseId} mentions={mentions} onOpenMention={onOpenMention} />

      <ChooseNote
        visible={choosingNote}
        onClose={() => setChoosingNote(false)}
        onPick={(noteId) => {
          const line = `${label} (${quote.translation}) — “${quote.text}”`;
          const existing = noteId ? store.getState().notes[noteId] : undefined;
          const note = store.saveNote({
            id: existing?.id,
            title: existing?.title ?? label,
            body: existing ? `${existing.body.trimEnd()}\n\n${line}\n` : `${line}\n\n`,
          });
          setChoosingNote(false);
          onClose();
          router.push(`/docs/notes/${note.id}`);
        }}
      />
    </ThemedView>
  );
}

/**
 * Under the verse's buttons: the user's notes on the verse (if any), then the encyclopedia
 * entries that name something in it, each opening that entry in the Encyclopedia.
 */
function VerseExtras({
  verseId,
  mentions,
  onOpenMention,
}: {
  verseId: number;
  mentions?: VerseMention[];
  onOpenMention?: (mention: VerseMention) => void;
}) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const found = useMemo(() => {
    const ref = fromVerseId(verseId);
    return objectsIn({ book: ref.book, chapter: ref.chapter, verse: ref.verse });
  }, [verseId]);
  if (!found.length && !mentions?.length) return null;
  const ref = fromVerseId(verseId);
  return (
    <View style={styles.extras}>
      {!!mentions?.length && (
        <View style={styles.section}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            {t('verse.notes')}
          </ThemedText>
          {mentions.map((m) => (
            <Pressable key={m.id} onPress={() => onOpenMention?.(m)} accessibilityRole="link">
              <ThemedView type="background" style={styles.noteRow}>
                <ThemedText type="smallBold" numberOfLines={1}>
                  {m.kind === 'note' ? '📝 ' : '📄 '}
                  {m.title || (m.kind === 'note' ? t('common.untitledNote') : t('common.untitledDocument'))}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
                  {m.snippet.trim()}
                </ThemedText>
              </ThemedView>
            </Pressable>
          ))}
        </View>
      )}
      {!!found.length && (
        <View style={styles.section}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            {t('verse.encyclopedia')}
          </ThemedText>
          <View style={styles.entries}>
            {found.map(({ object }) => (
              <Pressable
                key={object.id}
                onPress={() =>
                  router.push({
                    pathname: '/objects',
                    params: { book: ref.book, chapter: ref.chapter, verse: ref.verse, open: object.id },
                  })
                }
                accessibilityRole="link">
                <ThemedView type="background" style={styles.entry}>
                  <ThemedText type="linkPrimary">📖 {objectName(object.id, object.name, locale)}</ThemedText>
                </ThemedView>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

function CloseButton({ onPress }: { onPress: () => void }) {
  const { t } = useI18n();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={t('common.close')} hitSlop={8} style={styles.close}>
      <ThemedText themeColor="textSecondary">✕</ThemedText>
    </Pressable>
  );
}

/** Pick an existing note (most recent first) or start a new one. */
function ChooseNote({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (noteId: string | null) => void;
}) {
  const { notes } = useStoreState();
  const { t } = useI18n();
  const recent = useMemo(
    () =>
      Object.values(notes)
        .filter((n) => !n.deleted_at)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
        .slice(0, 30),
    [notes],
  );
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('common.cancel')} />
      <ThemedView style={styles.sheet}>
        <SafeAreaView edges={['bottom']}>
          <ScrollView contentContainerStyle={styles.sheetContent}>
            <ThemedText type="smallBold">{t('verse.whichNote')}</ThemedText>
            <Pressable onPress={() => onPick(null)} accessibilityRole="button">
              <ThemedView type="backgroundSelected" style={styles.noteRow}>
                <ThemedText type="smallBold">{t('verse.newNote')}</ThemedText>
              </ThemedView>
            </Pressable>
            {recent.map((n) => (
              <Pressable key={n.id} onPress={() => onPick(n.id)} accessibilityRole="button">
                <ThemedView type="backgroundElement" style={styles.noteRow}>
                  <ThemedText type="small" numberOfLines={1}>
                    {n.title || t('common.untitledNote')}
                  </ThemedText>
                </ThemedView>
              </Pressable>
            ))}
          </ScrollView>
        </SafeAreaView>
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  panel: { padding: Spacing.three, borderRadius: Spacing.three, gap: Spacing.three },
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.three,
  },
  extras: { gap: Spacing.three },
  section: { gap: Spacing.two },
  entries: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  entry: { paddingVertical: Spacing.one, paddingHorizontal: Spacing.three, borderRadius: Spacing.four },
  colors: { flexDirection: 'row', gap: Spacing.two },
  swatch: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: 'rgba(0,0,0,0.15)' },
  swatchOn: { borderWidth: 3, borderColor: '#3c87f7' },
  close: { marginLeft: 'auto' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    maxHeight: '60%',
    borderTopLeftRadius: Spacing.four,
    borderTopRightRadius: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  sheetContent: { padding: Spacing.four, gap: Spacing.two },
  noteRow: { padding: Spacing.three, borderRadius: Spacing.two },
});
