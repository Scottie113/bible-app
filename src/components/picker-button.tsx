import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Accent, Spacing } from '@/constants/theme';

/** Opens a picker window: "Versions ▾". */
export function PickerButton({ label, onPress, color = Accent }: { label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => pressed && styles.pressed}>
      <View style={[styles.button, { borderColor: color }]}>
        <ThemedText type="smallBold" style={{ color }}>
          {label} ▾
        </ThemedText>
      </View>
    </Pressable>
  );
}

/** Shows something that is selected (not a button), tinted to match its picker button. */
export function SelectedChip({ label, color }: { label: string; color?: string }) {
  if (!color) {
    return (
      <ThemedView type="backgroundSelected" style={styles.chip}>
        <ThemedText type="smallBold">{label}</ThemedText>
      </ThemedView>
    );
  }
  return (
    <View style={[styles.chip, { backgroundColor: `${color}2e` }]}>
      <ThemedText type="smallBold">{label}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.three,
    borderWidth: 1,
  },
  chip: { paddingVertical: Spacing.one, paddingHorizontal: Spacing.three, borderRadius: Spacing.three },
  pressed: { opacity: 0.6 },
});
