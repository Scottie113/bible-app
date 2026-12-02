import { Linking, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { Translation } from '@/bible/types';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

/**
 * The copyright notice and link a version's license requires under its text. Licensed
 * versions (ESV…) also name the passage shown, e.g. "John 3 (ESV)".
 */
export function VersionCredit({
  version,
  passage,
  style,
}: {
  version: Translation;
  /** The passage on screen, e.g. "John 3". */
  passage?: string;
  style?: StyleProp<ViewStyle>;
}) {
  if (!version.notice && !version.link) return null;
  return (
    <View style={[styles.box, style]}>
      {!!version.remote && !!passage && (
        <ThemedText type="small" themeColor="textSecondary" style={[styles.text, styles.passage]}>
          {passage} ({version.abbreviation})
        </ThemedText>
      )}
      {!!version.notice && (
        <ThemedText type="small" themeColor="textSecondary" style={styles.text}>
          {version.notice}
        </ThemedText>
      )}
      {version.link && (
        <ThemedText
          type="small"
          themeColor="textSecondary"
          style={[styles.text, styles.link]}
          accessibilityRole="link"
          onPress={() => Linking.openURL(version.link!.url)}>
          {version.link.label}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.one },
  text: { fontSize: 11, lineHeight: 16 },
  link: { textDecorationLine: 'underline' },
  passage: { fontWeight: 700 },
});
