import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Platform, StyleSheet, View, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useReadingLocation } from '@/bible/reading-location';
import type { VerseRef } from '@/bible/verse-id';
import AtlasView from '@/components/atlas/atlas-view';
import { ResearchSwitch } from '@/components/research-switch';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n/use-i18n';

/** Bible atlas: map, timeline and evidence. */
export default function AtlasScreen() {
  const router = useRouter();
  const { show } = useReadingLocation();
  const dark = useColorScheme() === 'dark';
  const { locale } = useI18n();

  const onOpenVerse = useCallback(
    async (ref: VerseRef) => {
      show(ref);
      router.navigate('/');
    },
    [show, router],
  );

  return (
    <ThemedView style={styles.fill}>
      <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
        <View style={styles.body}>
          <View style={styles.switch}>
            <ResearchSwitch side="atlas" />
          </View>
          <AtlasView dark={dark} locale={locale} onOpenVerse={onOpenVerse} dom={{ style: { flex: 1 }, containerStyle: { flex: 1 } }} />
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // web: the tab bar floats at the top; native: it is at the bottom.
  body: { flex: 1, paddingTop: Platform.OS === 'web' ? 76 : 0, paddingBottom: BottomTabInset },
  switch: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
});
