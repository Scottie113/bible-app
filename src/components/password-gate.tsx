import AsyncStorage from '@react-native-async-storage/async-storage';
import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Accent, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/use-i18n';

/**
 * Development lock: while the site is being built, visitors need a password
 * before anything else shows. Only active when the build sets
 * EXPO_PUBLIC_SITE_PASSWORD_SHA256 (a SHA-256 fingerprint of the password,
 * never the password itself) — the deploy workflow takes it from a GitHub
 * repository variable. Local development has no lock.
 *
 * Note: this keeps casual visitors out; it is not strong security (a
 * determined person could read the site's files).
 */
const REQUIRED = process.env.EXPO_PUBLIC_SITE_PASSWORD_SHA256?.trim().toLowerCase() || null;
const KEY = 'bible-app/v1/site-unlock';

const fingerprint = (text: string) => digestStringAsync(CryptoDigestAlgorithm.SHA256, text);

export function PasswordGate({ children }: { children: ReactNode }) {
  // No lock configured: show the app right away.
  const [state, setState] = useState<'checking' | 'locked' | 'open'>(REQUIRED ? 'checking' : 'open');

  useEffect(() => {
    if (!REQUIRED) return;
    // Opened before on this device with the current password?
    AsyncStorage.getItem(KEY)
      .then((saved) => setState(saved === REQUIRED ? 'open' : 'locked'))
      .catch(() => setState('locked'));
  }, []);

  if (state === 'open') return <>{children}</>;
  if (state === 'checking') {
    return (
      <ThemedView style={styles.fill}>
        <ActivityIndicator style={styles.center} />
      </ThemedView>
    );
  }
  return <LockScreen onUnlock={() => setState('open')} />;
}

function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const { t } = useI18n();
  const theme = useTheme();
  const [password, setPassword] = useState('');
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!password || busy) return;
    setBusy(true);
    const hash = (await fingerprint(password)).toLowerCase();
    setBusy(false);
    if (hash !== REQUIRED) {
      setWrong(true);
      return;
    }
    await AsyncStorage.setItem(KEY, hash).catch(() => {});
    onUnlock();
  };

  return (
    <ThemedView style={styles.fill}>
      <View style={styles.box}>
        <ThemedText type="subtitle">🔒 {t('app.name')}</ThemedText>
        <ThemedText themeColor="textSecondary">{t('gate.hint')}</ThemedText>
        <TextInput
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            setWrong(false);
          }}
          onSubmitEditing={submit}
          placeholder={t('gate.password')}
          placeholderTextColor={theme.textSecondary}
          secureTextEntry
          autoFocus
          autoCapitalize="none"
          autoComplete="off"
          style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }, wrong && styles.wrong]}
          accessibilityLabel={t('gate.password')}
        />
        {wrong && <ThemedText type="small">{t('gate.wrong')}</ThemedText>}
        <Pressable onPress={submit} disabled={busy} accessibilityRole="button" style={({ pressed }) => pressed && styles.pressed}>
          <View style={styles.button}>
            {busy ? <ActivityIndicator color="#fff" /> : <ThemedText style={styles.buttonText}>{t('gate.unlock')}</ThemedText>}
          </View>
        </Pressable>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'center', padding: Spacing.four },
  center: { alignSelf: 'center' },
  box: { width: '100%', maxWidth: 380, alignSelf: 'center', gap: Spacing.three },
  input: { borderRadius: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.three, fontSize: 16 },
  wrong: { borderWidth: 1, borderColor: '#d9534f' },
  button: { backgroundColor: Accent, borderRadius: Spacing.two, paddingVertical: Spacing.three, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: 700 },
  pressed: { opacity: 0.7 },
});
