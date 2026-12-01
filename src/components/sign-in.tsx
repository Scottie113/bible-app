import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Accent, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/use-i18n';
import { useAccount } from '@/sync/account';

/** Email + password sign in / create account. */
export function SignIn() {
  const { signIn, signUp } = useAccount();
  const theme = useTheme();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { t } = useI18n();

  const submit = async () => {
    if (!email.includes('@')) return setMessage(t('auth.enterEmail'));
    if (password.length < 8) return setMessage(t('auth.passwordLength'));
    setBusy(true);
    setMessage(null);
    const error = await (mode === 'in' ? signIn(email, password) : signUp(email, password));
    setBusy(false);
    setMessage(error);
  };

  const input = [styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }];

  return (
    <View style={styles.wrap}>
      <ThemedText type="subtitle">{mode === 'in' ? t('auth.signIn') : t('auth.createTitle')}</ThemedText>
      <ThemedText themeColor="textSecondary">
        {t('auth.intro')}
      </ThemedText>
      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder={t('auth.email')}
        placeholderTextColor={theme.textSecondary}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="username"
        style={input}
        accessibilityLabel={t('auth.email')}
      />
      <TextInput
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={submit}
        placeholder={t('auth.password')}
        placeholderTextColor={theme.textSecondary}
        secureTextEntry
        autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
        textContentType={mode === 'in' ? 'password' : 'newPassword'}
        style={input}
        accessibilityLabel={t('auth.passwordLabel')}
      />
      {message && <ThemedText type="small">{message}</ThemedText>}
      <Pressable onPress={submit} disabled={busy} accessibilityRole="button" style={({ pressed }) => pressed && styles.pressed}>
        <View style={styles.button}>
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <ThemedText style={styles.buttonText}>{mode === 'in' ? t('auth.signIn') : t('auth.createButton')}</ThemedText>
          )}
        </View>
      </Pressable>
      <Pressable
        onPress={() => {
          setMode(mode === 'in' ? 'up' : 'in');
          setMessage(null);
        }}
        accessibilityRole="button">
        <ThemedText type="linkPrimary">
          {mode === 'in' ? t('auth.toSignUp') : t('auth.toSignIn')}
        </ThemedText>
      </Pressable>
    </View>
  );
}

/** Shown when the app has no backend configured (no .env.local). */
export function AccountsNotSetUp() {
  const { t } = useI18n();
  return (
    <ThemedView type="backgroundElement" style={styles.notice}>
      <ThemedText type="smallBold">{t('auth.notAvailable')}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {t('auth.notAvailableBody')}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        (For the developer: set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY — see .env.example.)
      </ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.three, maxWidth: 420, width: '100%', alignSelf: 'center' },
  input: { borderRadius: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.three, fontSize: 16 },
  button: { backgroundColor: Accent, borderRadius: Spacing.two, paddingVertical: Spacing.three, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: 700 },
  pressed: { opacity: 0.7 },
  notice: { padding: Spacing.four, borderRadius: Spacing.three, gap: Spacing.two },
});
