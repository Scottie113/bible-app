import { usePathname, useRouter } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { HAS_DOCUMENTS } from '@/constants/edition';
import { Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n/use-i18n';

/** The Documents tab holds documents and notes: this switches between their lists. The website has notes only. */
export function DocsSubNav() {
  if (!HAS_DOCUMENTS) return null;
  return <SubNav />;
}

function SubNav() {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useI18n();
  const onNotes = pathname.startsWith('/docs/notes');

  const items = [
    { href: '/docs', label: t('tabs.documents'), active: !onNotes },
    { href: '/docs/notes', label: t('tabs.notes'), active: onNotes },
  ] as const;

  return (
    <ThemedView type="backgroundElement" style={styles.bar} accessibilityRole="tablist">
      {items.map((item) => (
        <Pressable
          key={item.href}
          onPress={() => !item.active && router.replace(item.href)}
          accessibilityRole="tab"
          accessibilityState={{ selected: item.active }}
          style={({ pressed }) => pressed && styles.pressed}>
          <ThemedView type={item.active ? 'backgroundSelected' : 'backgroundElement'} style={styles.item}>
            <ThemedText type={item.active ? 'smallBold' : 'small'} themeColor={item.active ? 'text' : 'textSecondary'}>
              {item.label}
            </ThemedText>
          </ThemedView>
        </Pressable>
      ))}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignSelf: 'flex-start', padding: 4, borderRadius: Spacing.three, gap: 4 },
  item: { paddingVertical: Spacing.one, paddingHorizontal: Spacing.three, borderRadius: Spacing.two },
  pressed: { opacity: 0.7 },
});
