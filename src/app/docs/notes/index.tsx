import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { refLabel, findRefs } from '@/bible/find-refs';
import { DocsSubNav } from '@/components/docs-subnav';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { HAS_DOCUMENTS } from '@/constants/edition';
import { Accent, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/use-i18n';
import { useAccount, useStoreState } from '@/sync/account';
import { canImportBackup, pickBackupFile, saveBackupFile } from '@/sync/backup-file';

export default function NotesScreen() {
  return (
    <Screen>
      <DocsSubNav />
      <NotesList />
    </Screen>
  );
}

/** "Saved on this device", with buttons to export a backup file and import one. */
function Backup() {
  const { store } = useAccount();
  const { t } = useI18n();
  const [message, setMessage] = useState<string | null>(null);
  const day = new Date().toISOString().slice(0, 10);
  const exportFile = async () => {
    setMessage(null);
    try {
      await saveBackupFile(`interlinear-bible-backup-${day}.json`, store.exportBackup());
    } catch {
      // Share sheet closed: nothing to do.
    }
  };
  const importFile = async () => {
    setMessage(null);
    const text = await pickBackupFile();
    if (text == null) return;
    const n = store.importBackup(text);
    setMessage(n == null ? t('backup.notBackup') : n === 0 ? t('backup.nothingNew') : t('backup.imported', { n }));
  };
  return (
    <ThemedView type="backgroundElement" style={styles.backup}>
      <ThemedText type="small" themeColor="textSecondary">
        {t(HAS_DOCUMENTS ? 'backup.onDevice' : 'backup.onDeviceNotes')}
        {Platform.OS === 'web' ? ` ${t('backup.browserWarning')}` : ''}
      </ThemedText>
      <View style={styles.backupButtons}>
        <Pressable onPress={exportFile} accessibilityRole="button">
          <ThemedText type="linkPrimary">{t('backup.export')}</ThemedText>
        </Pressable>
        {canImportBackup && (
          <Pressable onPress={importFile} accessibilityRole="button">
            <ThemedText type="linkPrimary">{t('backup.import')}</ThemedText>
          </Pressable>
        )}
      </View>
      {message && <ThemedText type="smallBold">{message}</ThemedText>}
    </ThemedView>
  );
}

function NotesList() {
  const { notes } = useStoreState();
  const [query, setQuery] = useState('');
  const router = useRouter();
  const theme = useTheme();
  const { t, formatDate } = useI18n();

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(notes)
      .filter((n) => !n.deleted_at)
      .filter((n) => !q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }, [notes, query]);

  return (
    <>
      <View style={styles.header}>
        <ThemedText type="subtitle">{t('notes.title')}</ThemedText>
        <Pressable onPress={() => router.push('/docs/notes/new')} accessibilityRole="button" style={({ pressed }) => pressed && styles.pressed}>
          <View style={styles.newButton}>
            <ThemedText style={styles.newButtonText}>{t('notes.new')}</ThemedText>
          </View>
        </Pressable>
      </View>

      <Backup />

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('notes.search')}
        placeholderTextColor={theme.textSecondary}
        style={[styles.search, { color: theme.text, backgroundColor: theme.backgroundElement }]}
        accessibilityLabel={t('notes.search')}
      />

      {list.length === 0 ? (
        <ThemedText themeColor="textSecondary">
          {query
            ? t('notes.noMatch')
            : t('notes.empty')}
        </ThemedText>
      ) : (
        list.map((note) => {
          const refs = findRefs(note.body);
          return (
            <Pressable key={note.id} onPress={() => router.push(`/docs/notes/${note.id}`)} accessibilityRole="link">
              <ThemedView type="backgroundElement" style={styles.card}>
                <ThemedText type="smallBold" numberOfLines={1}>
                  {note.title || t('common.untitledNote')}
                </ThemedText>
                {!!note.body.trim() && (
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
                    {note.body.trim()}
                  </ThemedText>
                )}
                <View style={styles.refs}>
                  {[...new Set(refs.map(refLabel))].slice(0, 4).map((label) => (
                    <ThemedView key={label} type="backgroundSelected" style={styles.ref}>
                      <ThemedText type="small">{label}</ThemedText>
                    </ThemedView>
                  ))}
                  <ThemedText type="small" themeColor="textSecondary" style={styles.date}>
                    {formatDate(note.updated_at)}
                  </ThemedText>
                </View>
              </ThemedView>
            </Pressable>
          );
        })
      )}
    </>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  newButton: { backgroundColor: Accent, borderRadius: Spacing.two, paddingVertical: Spacing.two, paddingHorizontal: Spacing.three },
  newButtonText: { color: '#fff', fontWeight: 700 },
  backup: { padding: Spacing.three, borderRadius: Spacing.three, gap: Spacing.two },
  backupButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.four },
  search: { borderRadius: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 16 },
  card: { padding: Spacing.three, borderRadius: Spacing.three, gap: Spacing.one },
  refs: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.two, marginTop: Spacing.one },
  ref: { paddingVertical: 2, paddingHorizontal: Spacing.two, borderRadius: Spacing.two },
  date: { marginLeft: 'auto' },
  pressed: { opacity: 0.7 },
});
