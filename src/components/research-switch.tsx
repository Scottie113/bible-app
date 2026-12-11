import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n/use-i18n';

export type ResearchSide = 'atlas' | 'objects';

const BLUE = '#2563eb';

const memory: { side: ResearchSide } = { side: 'atlas' };

/** The side of Research last open, so the Research tab goes back to it. */
export const lastResearchSide = () => memory.side;

/** The two sides of the Research tab: Atlas and Encyclopedia. The open side is blue. */
export function ResearchSwitch({ side, inScreen }: { side: ResearchSide; inScreen?: boolean }) {
  const router = useRouter();
  const { t } = useI18n();
  useEffect(() => {
    memory.side = side;
  }, [side]);
  const sides: [ResearchSide, string][] = [
    ['atlas', t('tabs.atlas')],
    ['objects', t('tabs.encyclopedia')],
  ];
  return (
    // Inside <Screen> (encyclopedia) the page already starts
    // 12px lower than the atlas, so pull it up to sit at the same height on both sides.
    <View style={[styles.row, inScreen && styles.inScreen]}>
      <ThemedView type="backgroundElement" style={styles.track} accessibilityRole="tablist">
        {sides.map(([id, label]) => {
          const on = id === side;
          return (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => !on && router.navigate(id === 'atlas' ? '/atlas' : '/objects')}
              style={({ pressed }) => [styles.side, on && styles.on, pressed && !on && styles.pressed]}>
              <ThemedText type="small" themeColor={on ? undefined : 'textSecondary'} style={[styles.label, on && styles.onLabel]}>
                {label}
              </ThemedText>
            </Pressable>
          );
        })}
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center' },
  inScreen: { marginTop: Platform.OS === 'web' ? -12 : 0 },
  // Square-ish corners, unlike the round nav bar, so the switch reads as its own control.
  track: { flexDirection: 'row', borderRadius: 6, padding: 4, gap: 4, width: '100%', maxWidth: 420 },
  side: { flex: 1, alignItems: 'center', paddingVertical: Spacing.two, borderRadius: 4 },
  on: { backgroundColor: BLUE },
  pressed: { opacity: 0.6 },
  label: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  onLabel: { color: '#ffffff' },
});
