import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useI18n } from '@/i18n/use-i18n';
import { useReadingLocation } from '@/bible/reading-location';
import { parseRef } from '@/bible/verse-id';
import { BookPicker } from '@/components/book-picker';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Top bar shared by Read and Compare: previous / "John 3 ▾" / next, plus a
 * box where you can type a reference like "Rom 8:28" or "Psalm 23".
 */
export function ChapterHeader() {
  const { book, chapter, goTo, show, next, previous } = useReadingLocation();
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState('');
  const [invalid, setInvalid] = useState(false);
  const theme = useTheme();
  const { t, bookName } = useI18n();

  const submit = () => {
    const ref = parseRef(query);
    if (!ref) {
      setInvalid(true);
      return;
    }
    show(ref);
    setQuery('');
    setInvalid(false);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <NavButton label="‹" onPress={previous} accessibilityLabel={t('nav.previousChapter')} />
        <Pressable
          onPress={() => setPicking(true)}
          accessibilityRole="button"
          accessibilityLabel={t('nav.chooseBookChapter')}
          style={({ pressed }) => [styles.title, pressed && styles.pressed]}>
          <ThemedText type="smallBold" style={styles.titleText}>
            {bookName(book)} {chapter} ▾
          </ThemedText>
        </Pressable>
        <NavButton label="›" onPress={next} accessibilityLabel={t('nav.nextChapter')} />
      </View>

      <ThemedView type="backgroundElement" style={[styles.search, invalid && styles.invalid]}>
        <TextInput
          value={query}
          onChangeText={(text) => {
            setQuery(text);
            setInvalid(false);
          }}
          onSubmitEditing={submit}
          placeholder={t('nav.goTo')}
          placeholderTextColor={theme.textSecondary}
          returnKeyType="go"
          autoCorrect={false}
          autoCapitalize="words"
          style={[styles.input, { color: theme.text }]}
          accessibilityLabel={t('nav.goToLabel')}
        />
      </ThemedView>
      {invalid && (
        <ThemedText type="small" themeColor="textSecondary">
          {t('nav.notFound')}
        </ThemedText>
      )}

      <BookPicker
        visible={picking}
        currentBook={book}
        onClose={() => setPicking(false)}
        onPick={(b, c) => goTo(b, c)}
      />
    </View>
  );
}

function NavButton({ label, onPress, accessibilityLabel }: { label: string; onPress: () => void; accessibilityLabel: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView type="backgroundElement" style={styles.navButton}>
        <ThemedText type="default">{label}</ThemedText>
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  title: { flex: 1, alignItems: 'center', paddingVertical: Spacing.two },
  titleText: { fontSize: 18 },
  navButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  search: { borderRadius: Spacing.two, paddingHorizontal: Spacing.three },
  invalid: { borderWidth: 1, borderColor: '#d9534f' },
  input: { paddingVertical: Spacing.two, fontSize: 16 },
  pressed: { opacity: 0.6 },
});
