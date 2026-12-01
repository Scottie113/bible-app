import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { DocsSubNav } from '@/components/docs-subnav';
import { Screen } from '@/components/screen';
import { AccountsNotSetUp, SignIn } from '@/components/sign-in';
import { getTemplates } from '@/components/editor/templates';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/use-i18n';
import { useAccount, useStoreState } from '@/sync/account';

/** Documents: sermons, study guides and other longer writing. */
export default function DocsScreen() {
  const { configured, session } = useAccount();
  const { t } = useI18n();
  if (!configured) {
    return (
      <Screen>
        <DocsSubNav />
        <ThemedText type="subtitle">{t('docs.title')}</ThemedText>
        <AccountsNotSetUp />
      </Screen>
    );
  }
  if (session === undefined) {
    return (
      <Screen>
        <DocsSubNav />
        <ActivityIndicator style={styles.loading} />
      </Screen>
    );
  }
  return (
    <Screen>
      <DocsSubNav />
      {session ? <DocsList /> : <SignIn />}
    </Screen>
  );
}

function DocsList() {
  const { documents } = useStoreState();
  const [query, setQuery] = useState('');
  const router = useRouter();
  const theme = useTheme();
  const { t, formatDate } = useI18n();

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(documents)
      .filter((d) => !d.deleted_at)
      .filter((d) => !q || d.title.toLowerCase().includes(q) || d.plain_text.toLowerCase().includes(q))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }, [documents, query]);

  return (
    <>
      <ThemedText type="subtitle">{t('docs.title')}</ThemedText>
      <ThemedText themeColor="textSecondary">
        {t('docs.intro')}
      </ThemedText>

      <View style={styles.templates}>
        {getTemplates().map((tpl) => (
          <Pressable
            key={tpl.id}
            onPress={() => router.push({ pathname: '/docs/[id]', params: { id: 'new', template: tpl.id } })}
            accessibilityRole="button"
            style={({ pressed }) => [styles.templateWrap, pressed && styles.pressed]}>
            <ThemedView type="backgroundElement" style={styles.template}>
              <ThemedText type="smallBold">+ {tpl.name}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {tpl.description}
              </ThemedText>
            </ThemedView>
          </Pressable>
        ))}
      </View>

      {Object.keys(documents).length > 0 && (
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('docs.search')}
          placeholderTextColor={theme.textSecondary}
          style={[styles.search, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          accessibilityLabel={t('docs.search')}
        />
      )}

      {list.length === 0 && query ? (
        <ThemedText themeColor="textSecondary">{t('docs.noMatch')}</ThemedText>
      ) : (
        list.map((doc) => (
          <Pressable
            key={doc.id}
            onPress={() => router.push({ pathname: '/docs/[id]', params: { id: doc.id } })}
            accessibilityRole="link">
            <ThemedView type="backgroundElement" style={styles.card}>
              <ThemedText type="smallBold" numberOfLines={1}>
                {doc.title || t('common.untitledDocument')}
              </ThemedText>
              {!!doc.plain_text.trim() && (
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
                  {doc.plain_text.trim()}
                </ThemedText>
              )}
              <ThemedText type="small" themeColor="textSecondary">
                {formatDate(doc.updated_at)}
                {doc.verse_ids.length ? ` · ${t('docs.verseLinks', { n: doc.verse_ids.length })}` : ''}
                {doc.note_ids.length ? ` · ${t('docs.notes', { n: doc.note_ids.length })}` : ''}
              </ThemedText>
            </ThemedView>
          </Pressable>
        ))
      )}
    </>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: Spacing.six },
  templates: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  templateWrap: { flexGrow: 1, flexBasis: 180 },
  template: { padding: Spacing.three, borderRadius: Spacing.three, gap: Spacing.one },
  search: { borderRadius: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 16 },
  card: { padding: Spacing.three, borderRadius: Spacing.three, gap: Spacing.one },
  pressed: { opacity: 0.7 },
});
