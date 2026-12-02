import { Linking, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { Translation } from '@/bible/types';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

/** The copyright notice and link a version's license requires under its text. */
export function VersionCredit({ version, style }: { version: Translation; style?: StyleProp<ViewStyle> }) {
  if (!version.notice && !version.link) return null;
  return (
    <View style={[styles.box, style]}>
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
});
