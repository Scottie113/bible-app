import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';

import { ReadingLocationProvider } from '@/bible/reading-location';
import AppTabs from '@/components/app-tabs';
import { PasswordGate } from '@/components/password-gate';
import { AccountProvider } from '@/sync/account';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AccountProvider>
        <ReadingLocationProvider>
          <PasswordGate>
            <AppTabs />
          </PasswordGate>
        </ReadingLocationProvider>
      </AccountProvider>
    </ThemeProvider>
  );
}
