import { useMemo, useState } from 'react';
import { ActivityIndicator, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BOOKS, bookName, findBook } from '@/bible/books';
import {
  CATEGORY_ORDER,
  numbersWithObjects,
  objectImages,
  objectsIn,
  useObjectArticle,
  useObjectWiki,
  type ArticleSection,
  type ObjectCategory,
  type ObjectFound,
  type ObjectImage,
  type ObjectScope,
  type ObjectWiki,
} from '@/bible/objects';
import { useLocalSearchParams } from 'expo-router';

import { useReadingLocation } from '@/bible/reading-location';
import { useChapter } from '@/bible/source';
import { formatRef, fromVerseId, parseRef } from '@/bible/verse-id';
import { ResearchSwitch } from '@/components/research-switch';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { Locale } from '@/i18n';
import { objectName, objectsText, type ObjectsKey } from '@/i18n/objects';
import { useI18n } from '@/i18n/use-i18n';

/**
 * Research ▸ Encyclopedia: the things the Bible talks about — the temple, the lampstand, boats,
 * clothing, chariots, swords — listed for a whole book, then narrowed to a chapter and a verse,
 * with what the public-domain encyclopedias (English) and Wikipedia (other languages) say.
 */

/** Interface text for this page in the reader's language. */
function useObjectsText() {
  const { locale } = useI18n();
  return { locale, tx: (key: ObjectsKey, values?: Record<string, string | number>) => objectsText(key, locale, values) };
}

const categoryName = (category: ObjectCategory, locale: Locale) => objectsText(`cat.${category}` as ObjectsKey, locale);
export default function ObjectsScreen() {
  const location = useReadingLocation();
  const { bookName } = useI18n();
  const { locale, tx } = useObjectsText();
  const [scope, setScope] = useState<ObjectScope>({ book: location.book, chapter: null, verse: null });
  const [choosingBook, setChoosingBook] = useState(false);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<ObjectFound | null>(null);

  // Opened from a verse in the Read tab: /objects?book=43&chapter=3&verse=16&open=<object id>.
  const params = useLocalSearchParams<{ book?: string; chapter?: string; verse?: string; open?: string }>();
  // Applied while rendering (not in an effect) whenever the link changes, as React recommends.
  const linkKey = params.book ? `${params.book}|${params.chapter}|${params.verse}|${params.open}` : null;
  const [appliedLink, setAppliedLink] = useState<string | null>(null);
  if (linkKey && linkKey !== appliedLink) {
    setAppliedLink(linkKey);
    const c = params.chapter ? Number(params.chapter) : null;
    const v = params.verse ? Number(params.verse) : null;
    const next = { book: Number(params.book), chapter: c, verse: c == null ? null : v };
    setScope(next);
    setOpen(params.open ? (objectsIn(next).find((o) => o.object.id === params.open) ?? null) : null);
  }

  const { book, chapter, verse } = scope;
  const found = useMemo(() => objectsIn(scope), [scope]);
  // The choice buttons list only chapters / verses that have something.
  const inBook = useMemo(() => objectsIn({ book, chapter: null, verse: null }), [book]);
  const inChapter = useMemo(() => (chapter == null ? [] : objectsIn({ book, chapter, verse: null })), [book, chapter]);
  const chapters = useMemo(() => numbersWithObjects(inBook, 'chapter'), [inBook]);
  const verses = useMemo(() => numbersWithObjects(inChapter, 'verse'), [inChapter]);

  const where = `${bookName(book)}${chapter == null ? '' : ` ${chapter}`}${verse == null ? '' : `:${verse}`}`;
  const goBook = (b: number) => setScope({ book: Math.min(66, Math.max(1, b)), chapter: null, verse: null });
  const goVerse = (id: number) => {
    const ref = fromVerseId(id);
    setOpen(null);
    setScope({ book: ref.book, chapter: ref.chapter, verse: ref.verse });
  };
  const submit = () => {
    const ref = parseRef(query);
    const book = ref ? undefined : findBook(query.trim());
    if (ref) setScope({ book: ref.book, chapter: ref.chapter, verse: ref.verse || null });
    else if (book) setScope({ book: book.id, chapter: null, verse: null });
    else return;
    setQuery('');
    setChoosingBook(false);
  };

  return (
    <Screen underBar>
      <ResearchSwitch side="objects" inScreen />

      {/* Book: arrows step through the books; the name opens the list of books. */}
      <View style={styles.bookRow}>
        <RoundButton label="‹" onPress={() => goBook(book - 1)} disabled={book <= 1} accessibilityLabel={tx('previousBook')} />
        <Pressable
          onPress={() => setChoosingBook(!choosingBook)}
          accessibilityRole="button"
          accessibilityLabel={tx('chooseBook')}
          style={styles.bookName}>
          <ThemedText type="subtitle">{bookName(book)} ▾</ThemedText>
        </Pressable>
        <RoundButton label="›" onPress={() => goBook(book + 1)} disabled={book >= 66} accessibilityLabel={tx('nextBook')} />
      </View>

      <ThemedView type="backgroundElement" style={styles.search}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={submit}
          placeholder={tx('goTo')}
          placeholderTextColor="#888"
          style={styles.searchInput}
          returnKeyType="go"
        />
      </ThemedView>

      {choosingBook && (
        <View style={styles.bookList}>
          {(['OT', 'NT'] as const).map((testament) => (
            <View key={testament} style={styles.step}>
              <ThemedText type="smallBold" themeColor="textSecondary">
                {tx(testament === 'OT' ? 'oldTestament' : 'newTestament')}
              </ThemedText>
              <View style={styles.chips}>
                {BOOKS.filter((b) => b.testament === testament).map((b) => (
                  <Chip
                    key={b.id}
                    label={bookName(b.id)}
                    on={b.id === book}
                    onPress={() => {
                      goBook(b.id);
                      setChoosingBook(false);
                    }}
                  />
                ))}
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Chapter, then verse: only the ones that have objects. */}
      <View style={styles.step}>
        <ThemedText type="smallBold" themeColor="textSecondary">
          {tx('chapter')}
        </ThemedText>
        <View style={styles.chips}>
          <Chip label={tx('wholeBook')} on={chapter == null} onPress={() => setScope({ book, chapter: null, verse: null })} />
          {chapters.map((c) => (
            <Chip key={c} label={String(c)} on={chapter === c} onPress={() => setScope({ book, chapter: c, verse: null })} />
          ))}
        </View>
      </View>

      {chapter != null && (
        <View style={styles.step}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            {tx('verse')}
          </ThemedText>
          <View style={styles.chips}>
            <Chip label={tx('wholeChapter')} on={verse == null} onPress={() => setScope({ book, chapter, verse: null })} />
            {verses.map((v) => (
              <Chip key={v} label={String(v)} on={verse === v} onPress={() => setScope({ book, chapter, verse: v })} />
            ))}
          </View>
        </View>
      )}

      <ThemedText type="subtitle" style={styles.heading}>
        {tx('objectsIn', { where })}
        <ThemedText themeColor="textSecondary"> · {found.length}</ThemedText>
      </ThemedText>

      {found.length === 0 ? (
        <ThemedText themeColor="textSecondary">{tx('none')}</ThemedText>
      ) : (
        CATEGORY_ORDER.map((category) => {
          const items = found.filter((o) => o.object.category === category);
          if (!items.length) return null;
          return (
            <View key={category} style={styles.group}>
              <ThemedText type="smallBold" themeColor="textSecondary">
                {categoryName(category as ObjectCategory, locale)}
              </ThemedText>
              {items.map((o) => (
                <Pressable key={o.object.id} onPress={() => setOpen(o)} accessibilityRole="button">
                  {({ pressed }) => (
                    <ThemedView type={pressed ? 'backgroundSelected' : 'backgroundElement'} style={styles.card}>
                      {objectImages(o.object.id)[0] && (
                        <Image source={{ uri: objectImages(o.object.id)[0].src }} style={styles.thumb} accessibilityIgnoresInvertColors />
                      )}
                      <View style={styles.fill}>
                        <ThemedText type="smallBold">{objectName(o.object.id, o.object.name, locale)}</ThemedText>
                        <ThemedText type="small" themeColor="textSecondary">
                          {describe(o, scope, tx)}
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
        {tx('credits')}
      </ThemedText>

      <ObjectSheet
        item={open}
        scope={scope}
        where={where}
        translation={location.translation}
        onClose={() => setOpen(null)}
        onGoToVerse={goVerse}
      />
    </Screen>
  );
}

/** "Named in 12 verses (8 chapters)" for a book, "Named in vv. 3, 6" for a chapter. */
function describe(o: ObjectFound, scope: ObjectScope, tx: ReturnType<typeof useObjectsText>['tx']) {
  const ids = o.mentioned;
  if (!ids.length) return '';
  if (scope.chapter == null) {
    const c = new Set(ids.map((id) => Math.floor(id / 1_000))).size;
    return tx('namedInBook', {
      verses: ids.length === 1 ? tx('verseCount1') : tx('verseCountN', { n: ids.length }),
      chapters: c === 1 ? tx('chapterCount1') : tx('chapterCountN', { n: c }),
    });
  }
  if (scope.verse != null) return tx('namedHere');
  const list = ids.map((id) => id % 1_000).join(', ');
  return tx(ids.length === 1 ? 'namedInVerse1' : 'namedInVerseN', { list });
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

function RoundButton({
  label,
  onPress,
  disabled,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel: string;
}) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
      <ThemedView type="backgroundElement" style={[styles.round, disabled && styles.disabled]}>
        <ThemedText type="subtitle">{label}</ThemedText>
      </ThemedView>
    </Pressable>
  );
}

// ------------------------------------------------------------------ one object

type SheetProps = {
  item: ObjectFound | null;
  scope: ObjectScope;
  where: string;
  translation: string;
  onClose: () => void;
  onGoToVerse: (id: number) => void;
};

function ObjectSheet({ item, scope, where, translation, onClose, onGoToVerse }: SheetProps) {
  const { locale, tx } = useObjectsText();
  const article = useObjectArticle(item?.object.id, locale);
  const wiki = useObjectWiki(item?.object.id, locale);
  // Verse text only when a chapter is chosen; for a whole book the verses are listed as buttons.
  const text = useChapter(translation, scope.book, scope.chapter ?? 1);
  const [allPlaces, setAllPlaces] = useState(false);
  const here = item ? [...new Set([...item.mentioned, ...item.discussed])].sort((a, b) => a - b) : [];
  const elsewhere = item ? item.object.mentioned : [];

  const close = () => {
    setAllPlaces(false);
    onClose();
  };

  return (
    <Modal visible={!!item} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel={tx('close')} />
      <ThemedView style={styles.sheet}>
        <SafeAreaView edges={['bottom']} style={styles.fill}>
          {item && (
            <ScrollView contentContainerStyle={styles.sheetContent}>
              <View style={styles.header}>
                <View style={styles.fill}>
                  <ThemedText type="subtitle">{objectName(item.object.id, item.object.name, locale)}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {categoryName(item.object.category as ObjectCategory, locale)}
                  </ThemedText>
                </View>
                <Pressable onPress={close} hitSlop={12} accessibilityRole="button">
                  <ThemedText type="linkPrimary">{tx('close')}</ThemedText>
                </Pressable>
              </View>

              <Pictures images={objectImages(item.object.id)} />

              <Block title={tx('in', { where })}>
                {scope.chapter == null ? (
                  <PlaceChips ids={here} onPress={onGoToVerse} />
                ) : (
                  here.map((id) => {
                    const v = id % 1_000;
                    return (
                      <ThemedText key={id} type="small" style={styles.para}>
                        <ThemedText type="smallBold">{v} </ThemedText>
                        {text.verses?.find((x) => x.verse === v)?.text ?? ''}
                        {!item.mentioned.includes(id) && (
                          <ThemedText type="small" themeColor="textSecondary">
                            {'  '}
                            {tx('discussed')}
                          </ThemedText>
                        )}
                      </ThemedText>
                    );
                  })
                )}
              </Block>

              {/* Other languages: Wikipedia's own article first, then the English encyclopedias. */}
              {wiki === undefined ? (
                <ActivityIndicator style={styles.loading} />
              ) : wiki ? (
                <WikiText wiki={wiki} />
              ) : (
                locale !== 'en' && (
                  <ThemedText type="small" themeColor="textSecondary">
                    {tx('noWikipedia')}
                  </ThemedText>
                )
              )}
              {wiki && !article?.translated && (
                <ThemedText type="smallBold" style={styles.english}>
                  {tx('inEnglish')}
                </ThemedText>
              )}

              {!article ? (
                <ActivityIndicator style={styles.loading} />
              ) : (
                <>
                  {article.easton.length > 0 && (
                    <Block title={tx(article.translated ? 'eastonTr' : 'easton')}>
                      {article.easton.map((s) => (
                        <ArticleText key={s.title} section={s} limit={99} localRefs={article.translated} onGoToVerse={onGoToVerse} />
                      ))}
                    </Block>
                  )}
                  {article.isbe.map((s) => (
                    <Block
                      key={`${s.title}${s.section ?? ''}`}
                      title={tx(article.translated ? 'isbeTr' : 'isbe', { title: `${titleCase(s.title)}${s.section ? ` — ${s.section}` : ''}` })}>
                      <ArticleText section={s} limit={4} localRefs={article.translated} onGoToVerse={onGoToVerse} />
                    </Block>
                  ))}
                </>
              )}

              {elsewhere.length > 0 && (
                <Block title={tx('namedInBible', { n: elsewhere.length })}>
                  <PlaceChips ids={allPlaces ? elsewhere : elsewhere.slice(0, 30)} onPress={onGoToVerse} />
                  {elsewhere.length > 30 && (
                    <Pressable onPress={() => setAllPlaces(!allPlaces)} accessibilityRole="button">
                      <ThemedText type="linkPrimary">{allPlaces ? tx('showFewer') : tx('showMore', { n: elsewhere.length - 30 })}</ThemedText>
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

/** The object's pictures, one at a time, with arrows, caption and the credit the licence asks for. */
function Pictures({ images }: { images: ObjectImage[] }) {
  const { tx } = useObjectsText();
  const [index, setIndex] = useState(0);
  if (!images.length) return null;
  const i = index % images.length;
  const image = images[i];
  const step = (by: number) => setIndex((n) => (n + by + images.length) % images.length);
  return (
    <View style={styles.block}>
      <ThemedView type="backgroundElement" style={styles.picture}>
        <Image
          source={{ uri: image.src }}
          style={[styles.pictureImage, { aspectRatio: image.width / image.height }]}
          resizeMode="contain"
          accessibilityLabel={image.caption}
        />
        {images.length > 1 && (
          <View style={styles.pictureNav}>
            <RoundButton label="‹" onPress={() => step(-1)} accessibilityLabel={tx('previousPicture')} />
            <ThemedText type="small" themeColor="textSecondary">
              {i + 1} / {images.length}
            </ThemedText>
            <RoundButton label="›" onPress={() => step(1)} accessibilityLabel={tx('nextPicture')} />
          </View>
        )}
      </ThemedView>
      <ThemedText type="small">{image.caption}</ThemedText>
      <ThemedText
        type="small"
        themeColor="textSecondary"
        accessibilityRole="link"
        onPress={() => Linking.openURL(image.page)}>
        {image.author} · {image.license} · Wikimedia Commons
      </ThemedText>
    </View>
  );
}

function PlaceChips({ ids, onPress }: { ids: number[]; onPress: (id: number) => void }) {
  return (
    <View style={styles.chips}>
      {ids.map((id) => (
        <Pressable key={id} onPress={() => onPress(id)} accessibilityRole="link">
          <ThemedView type="backgroundElement" style={styles.chip}>
            <ThemedText type="small">{formatRef(fromVerseId(id))}</ThemedText>
          </ThemedView>
        </Pressable>
      ))}
    </View>
  );
}

/** "ARMOR; ARMS" -> "Armor; Arms". */
const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s;,(-])(\p{L})/gu, (_, a, b: string) => a + b.toUpperCase());

/** A verse link's label with the book named in the reader's language: "Eph. 2:16" → "Efesios 2:16". */
function localRef(label: string, id: number) {
  const m = label.match(/(\d+(?::\d+)?(?:[-–]\d+)?)\s*$/);
  if (!m || !/[A-Za-z]/.test(label.slice(0, m.index))) return label;
  return `${bookName(Math.floor(id / 1_000_000))} ${m[1]}`;
}

function ArticleText({
  section,
  limit,
  localRefs,
  onGoToVerse,
}: {
  section: ArticleSection;
  limit: number;
  localRefs?: boolean;
  onGoToVerse: (id: number) => void;
}) {
  const { tx } = useObjectsText();
  const [all, setAll] = useState(false);
  // The preview skips the article's contents list and headings and starts with real text.
  const long = section.paras.filter((p) => p.reduce((n, x) => n + (typeof x === 'string' ? x : x[0]).length, 0) >= 120);
  const preview = (long.length ? long : section.paras).slice(0, limit);
  const paras = all ? section.paras : preview;
  return (
    <>
      {paras.map((para, i) => (
        <ThemedText key={i} type="small" style={styles.para}>
          {para.map((piece, j) =>
            typeof piece === 'string' ? (
              piece
            ) : (
              <ThemedText key={j} type="small" style={styles.ref} onPress={() => onGoToVerse(piece[1])} accessibilityRole="link">
                {localRefs ? localRef(piece[0], piece[1]) : piece[0]}
              </ThemedText>
            ),
          )}
        </ThemedText>
      ))}
      {section.paras.length > preview.length && (
        <Pressable onPress={() => setAll(!all)} accessibilityRole="button">
          <ThemedText type="linkPrimary">{all ? tx('showLess') : tx('readAll', { n: section.paras.length })}</ThemedText>
        </Pressable>
      )}
    </>
  );
}

/** The Wikipedia article's opening, with its title, a link to the whole article and the licence. */
function WikiText({ wiki }: { wiki: ObjectWiki }) {
  const { tx } = useObjectsText();
  const [all, setAll] = useState(false);
  // The short view: two paragraphs, never ending on a section heading.
  const opening = wiki.paras.slice(0, 2).filter((p, i, a) => !(i === a.length - 1 && p.startsWith('## ')));
  const paras = all ? wiki.paras : opening;
  return (
    <Block title={tx('wikipedia', { title: wiki.title })}>
      {paras.map((p, i) =>
        // A paragraph starting "## " is a section heading of the article.
        p.startsWith('## ') ? (
          <ThemedText key={i} type="smallBold" style={styles.wikiHeading} accessibilityRole="header">
            {p.slice(3)}
          </ThemedText>
        ) : (
          <ThemedText key={i} type="small" style={styles.para}>
            {p}
          </ThemedText>
        ),
      )}
      {wiki.paras.length > 2 && (
        <Pressable onPress={() => setAll(!all)} accessibilityRole="button">
          <ThemedText type="linkPrimary">
            {all ? tx('showLess') : tx('readAll', { n: wiki.paras.filter((p) => !p.startsWith('## ')).length })}
          </ThemedText>
        </Pressable>
      )}
      <ThemedText type="small" themeColor="textSecondary">
        <ThemedText type="small" style={styles.ref} onPress={() => Linking.openURL(wiki.url)} accessibilityRole="link">
          {tx('wikipediaRead')}
        </ThemedText>
        {' · '}
        {tx('wikipediaCredit')}
      </ThemedText>
    </Block>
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
  bookRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  bookName: { flex: 1, alignItems: 'center' },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.35 },
  search: { borderRadius: Spacing.two, paddingHorizontal: Spacing.three },
  searchInput: { paddingVertical: Spacing.two, fontSize: 14 },
  bookList: { gap: Spacing.three },
  step: { gap: Spacing.two },
  heading: { marginTop: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { paddingVertical: Spacing.one, paddingHorizontal: Spacing.two, borderRadius: Spacing.two, minWidth: 32, alignItems: 'center' },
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
  thumb: { width: 56, height: 56, borderRadius: Spacing.two, backgroundColor: '#ddd' },
  picture: { borderRadius: Spacing.three, overflow: 'hidden', alignItems: 'center', paddingBottom: Spacing.two },
  pictureImage: { width: '100%', maxHeight: 380 },
  pictureNav: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, marginTop: Spacing.two },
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
  wikiHeading: { marginTop: Spacing.two },
  ref: { textDecorationLine: 'underline', fontWeight: 400 },
  loading: { marginVertical: Spacing.four },
  english: { marginTop: Spacing.two },
});
