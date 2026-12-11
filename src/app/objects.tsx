import { useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  CATEGORY_NAMES,
  CATEGORY_ORDER,
  objectsInChapter,
  useObjectArticle,
  type ArticleSection,
  type ObjectCategory,
  type ObjectInChapter,
} from '@/bible/objects';
import { useReadingLocation } from '@/bible/reading-location';
import { useChapter } from '@/bible/source';
import { formatRef, fromVerseId } from '@/bible/verse-id';
import { ChapterHeader } from '@/components/chapter-header';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n/use-i18n';

/**
 * PROTOTYPE, not linked from the tabs yet (open /objects): the things a chapter talks about —
 * the temple, the lampstand, boats, clothing, chariots, swords — and what the public-domain
 * encyclopedias say about each one. English only for now.
 */
export default function ObjectsScreen() {
  const { book, chapter, focus, translation, show } = useReadingLocation();
  const { bookName } = useI18n();
  const found = useMemo(() => objectsInChapter(book, chapter), [book, chapter]);
  const [open, setOpen] = useState<ObjectInChapter | null>(null);
  // A new chapter shows all of it; typing "John 2:1" in the box picks that verse.
  const key = `${book}:${chapter}:${focus?.key ?? ''}`;
  const [picked, setPicked] = useState<{ key: string; verse: number | null } | null>(null);
  const verse = picked?.key === key ? picked.verse : focus?.verse || null;
  const setVerse = (v: number | null) => setPicked({ key, verse: v });

  const verses = useMemo(
    () => [...new Set(found.flatMap((o) => [...o.mentioned, ...o.discussed]))].sort((a, b) => a - b),
    [found],
  );
  const shown = verse == null ? found : found.filter((o) => o.mentioned.includes(verse) || o.discussed.includes(verse));
  const where = verse == null ? `${bookName(book)} ${chapter}` : `${bookName(book)} ${chapter}:${verse}`;

  return (
    <Screen>
      <ChapterHeader />

      <ThemedView type="backgroundElement" style={styles.banner}>
        <ThemedText type="small">Prototype: objects in the Bible. Not linked in the app yet. English only.</ThemedText>
      </ThemedView>

      <ThemedText type="subtitle">Objects in {where}</ThemedText>

      {verses.length > 0 && (
        <View style={styles.chips}>
          <Chip label="Whole chapter" on={verse == null} onPress={() => setVerse(null)} />
          {verses.map((v) => (
            <Chip key={v} label={`v. ${v}`} on={verse === v} onPress={() => setVerse(v)} />
          ))}
        </View>
      )}

      {shown.length === 0 ? (
        <ThemedText themeColor="textSecondary">
          {verse == null
            ? 'None of the objects we have articles for are in this chapter.'
            : 'None of the objects we have articles for are in this verse.'}
        </ThemedText>
      ) : (
        CATEGORY_ORDER.map((category) => {
          const items = shown.filter((o) => o.object.category === category);
          if (!items.length) return null;
          return (
            <View key={category} style={styles.group}>
              <ThemedText type="smallBold" themeColor="textSecondary">
                {CATEGORY_NAMES[category as ObjectCategory]}
              </ThemedText>
              {items.map((o) => (
                <Pressable key={o.object.id} onPress={() => setOpen(o)} accessibilityRole="button">
                  {({ pressed }) => (
                    <ThemedView type={pressed ? 'backgroundSelected' : 'backgroundElement'} style={styles.card}>
                      <View style={styles.fill}>
                        <ThemedText type="smallBold">{o.object.name}</ThemedText>
                        <ThemedText type="small" themeColor="textSecondary">
                          {describeVerses(o)}
                        </ThemedText>
                      </View>
                      <ThemedText themeColor="textSecondary">›</ThemedText>
                    </ThemedView>
                  )}
                </Pressable>
              ))}
            </View>
          );
        })
      )}

      <ThemedText type="small" themeColor="textSecondary" style={styles.credit}>
        Articles: International Standard Bible Encyclopedia (1915) and Easton’s Bible Dictionary (1897), public domain
        (CrossWire SWORD library). Verses found from the Hebrew/Greek word tags of STEPBible.org (CC BY 4.0).
      </ThemedText>

      <ObjectSheet
        item={open}
        book={book}
        chapter={chapter}
        translation={translation}
        onClose={() => setOpen(null)}
        onGoToVerse={(id) => {
          setOpen(null);
          show(fromVerseId(id));
        }}
      />
    </Screen>
  );
}

function describeVerses(o: ObjectInChapter) {
  const list = (vs: number[]) => (vs.length === 1 ? `v. ${vs[0]}` : `vv. ${vs.join(', ')}`);
  return [
    o.mentioned.length ? `Named in ${list(o.mentioned)}` : '',
    o.discussed.length ? `Discussed for ${list(o.discussed)}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}>
      <ThemedView type={on ? 'backgroundSelected' : 'backgroundElement'} style={[styles.chip, on && styles.chipOn]}>
        <ThemedText type={on ? 'smallBold' : 'small'}>{label}</ThemedText>
      </ThemedView>
    </Pressable>
  );
}

// ------------------------------------------------------------------ one object

type SheetProps = {
  item: ObjectInChapter | null;
  book: number;
  chapter: number;
  translation: string;
  onClose: () => void;
  onGoToVerse: (id: number) => void;
};

function ObjectSheet({ item, book, chapter, translation, onClose, onGoToVerse }: SheetProps) {
  const article = useObjectArticle(item?.object.id);
  const text = useChapter(translation, book, chapter);
  const [allPlaces, setAllPlaces] = useState(false);
  const here = item ? [...new Set([...item.mentioned, ...item.discussed])].sort((a, b) => a - b) : [];
  const elsewhere = item ? item.object.mentioned : [];

  const close = () => {
    setAllPlaces(false);
    onClose();
  };

  return (
    <Modal visible={!!item} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Close" />
      <ThemedView style={styles.sheet}>
        <SafeAreaView edges={['bottom']} style={styles.fill}>
          {item && (
            <ScrollView contentContainerStyle={styles.sheetContent}>
              <View style={styles.header}>
                <View style={styles.fill}>
                  <ThemedText type="subtitle">{item.object.name}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {CATEGORY_NAMES[item.object.category as ObjectCategory]}
                  </ThemedText>
                </View>
                <Pressable onPress={close} hitSlop={12} accessibilityRole="button">
                  <ThemedText type="linkPrimary">Close</ThemedText>
                </Pressable>
              </View>

              <Block title="In this chapter">
                {here.map((v) => (
                  <ThemedText key={v} type="small" style={styles.para}>
                    <ThemedText type="smallBold">{v} </ThemedText>
                    {text.verses?.find((x) => x.verse === v)?.text ?? ''}
                    {!item.mentioned.includes(v) && (
                      <ThemedText type="small" themeColor="textSecondary">
                        {'  '}(discussed in the encyclopedia)
                      </ThemedText>
                    )}
                  </ThemedText>
                ))}
              </Block>

              {!article ? (
                <ActivityIndicator style={styles.loading} />
              ) : (
                <>
                  {article.easton.length > 0 && (
                    <Block title="In brief · Easton’s Bible Dictionary (1897)">
                      {article.easton.map((s) => (
                        <ArticleText key={s.title} section={s} limit={99} onGoToVerse={onGoToVerse} />
                      ))}
                    </Block>
                  )}
                  {article.isbe.map((s) => (
                    <Block
                      key={`${s.title}${s.section ?? ''}`}
                      title={`In depth · ISBE (1915): ${titleCase(s.title)}${s.section ? ` — ${s.section}` : ''}`}>
                      <ArticleText section={s} limit={4} onGoToVerse={onGoToVerse} />
                    </Block>
                  ))}
                </>
              )}

              {elsewhere.length > 0 && (
                <Block title={`Named in ${elsewhere.length} verses of the Bible`}>
                  <View style={styles.chips}>
                    {(allPlaces ? elsewhere : elsewhere.slice(0, 30)).map((id) => (
                      <Pressable key={id} onPress={() => onGoToVerse(id)} accessibilityRole="link">
                        <ThemedView type="backgroundElement" style={styles.chip}>
                          <ThemedText type="small">{formatRef(fromVerseId(id))}</ThemedText>
                        </ThemedView>
                      </Pressable>
                    ))}
                  </View>
                  {elsewhere.length > 30 && (
                    <Pressable onPress={() => setAllPlaces(!allPlaces)} accessibilityRole="button">
                      <ThemedText type="linkPrimary">{allPlaces ? 'Show fewer' : `Show ${elsewhere.length - 30} more`}</ThemedText>
                    </Pressable>
                  )}
                </Block>
              )}
            </ScrollView>
          )}
        </SafeAreaView>
      </ThemedView>
    </Modal>
  );
}

/** "ARMOR; ARMS" -> "Armor; Arms". */
const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s;,(-])(\p{L})/gu, (_, a, b: string) => a + b.toUpperCase());

function ArticleText({ section, limit, onGoToVerse }: { section: ArticleSection; limit: number; onGoToVerse: (id: number) => void }) {
  const [all, setAll] = useState(false);
  const paras = all ? section.paras : section.paras.slice(0, limit);
  return (
    <>
      {paras.map((para, i) => (
        <ThemedText key={i} type="small" style={styles.para}>
          {para.map((piece, j) =>
            typeof piece === 'string' ? (
              piece
            ) : (
              <ThemedText key={j} type="small" style={styles.ref} onPress={() => onGoToVerse(piece[1])} accessibilityRole="link">
                {piece[0]}
              </ThemedText>
            ),
          )}
        </ThemedText>
      ))}
      {section.paras.length > limit && (
        <Pressable onPress={() => setAll(!all)} accessibilityRole="button">
          <ThemedText type="linkPrimary">{all ? 'Show less' : `Read all (${section.paras.length} paragraphs)`}</ThemedText>
        </Pressable>
      )}
    </>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.block}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {title}
      </ThemedText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  banner: { padding: Spacing.three, borderRadius: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { paddingVertical: Spacing.one, paddingHorizontal: Spacing.two, borderRadius: Spacing.two },
  chipOn: { borderWidth: 1, borderColor: '#888' },
  group: { gap: Spacing.two, marginTop: Spacing.two },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  credit: { marginTop: Spacing.four },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    maxHeight: '88%',
    minHeight: '50%',
    borderTopLeftRadius: Spacing.four,
    borderTopRightRadius: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  sheetContent: { padding: Spacing.four, gap: Spacing.four },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three },
  block: { gap: Spacing.two },
  para: { fontWeight: 400, lineHeight: 21 },
  ref: { textDecorationLine: 'underline', fontWeight: 400 },
  loading: { marginVertical: Spacing.four },
});
