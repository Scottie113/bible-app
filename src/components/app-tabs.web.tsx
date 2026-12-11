import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  TabTriggerSlotProps,
  TabListProps,
} from 'expo-router/ui';
import { useEffect } from 'react';
import { Image, Pressable, View, StyleSheet, useWindowDimensions, type PressableProps } from 'react-native';

import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useI18n } from '@/i18n/use-i18n';

import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

export default function AppTabs() {
  const { t, locale } = useI18n();
  // Browser tab title and page language follow the chosen language.
  useEffect(() => {
    document.title = t('app.name');
    document.documentElement.lang = locale;
  }, [t, locale]);
  // Browsers keep a site's old tab icon for a long time. A new address for the icon
  // makes them fetch the Bible-book one. Bump the version when the icon changes again.
  useEffect(() => {
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (icon && !icon.href.includes('?')) icon.href = `${icon.href}?v=2`;
  }, []);
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="home" href="/" asChild>
            <TabButton>{t('tabs.read')}</TabButton>
          </TabTrigger>
          <TabTrigger name="compare" href="/compare" asChild>
            <TabButton>{t('tabs.original')}</TabButton>
          </TabTrigger>
          <TabTrigger name="docs" href="/docs" asChild>
            <TabButton>{t('tabs.documents')}</TabButton>
          </TabTrigger>
          <TabTrigger name="atlas" href="/atlas" asChild>
            <TabButton>{t('tabs.atlas')}</TabButton>
          </TabTrigger>
          {/* Prototype page with no button yet: open it at /objects. */}
          <TabTrigger name="objects" href="/objects" style={styles.hidden} />
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

export function TabButton({ children, isFocused, ...props }: TabTriggerSlotProps) {
  return (
    // TabTriggerSlotProps types its ref for View; Pressable accepts the same element at runtime.
    <Pressable {...(props as PressableProps)} style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView
        type={isFocused ? 'backgroundSelected' : 'backgroundElement'}
        style={styles.tabButtonView}>
        <ThemedText type="small" themeColor={isFocused ? 'text' : 'textSecondary'} style={styles.tabLabel}>
          {children}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  // Phones: no room for the app name next to four tabs.
  const narrow = useWindowDimensions().width < 560;
  const { t } = useI18n();
  const dark = useColorScheme() === 'dark';
  return (
    <View {...props} style={[styles.tabListContainer, narrow && styles.tabListNarrow]}>
      <ThemedView type="backgroundElement" style={[styles.innerContainer, narrow && styles.innerNarrow]}>
        {!narrow && (
          // The logo's dark lettering needs a light backing in dark mode.
          <View style={[styles.brand, dark && styles.brandOnDark]}>
            <Image
              source={require('@/assets/images/logo.png')}
              style={styles.logo}
              resizeMode="contain"
              accessibilityRole="header"
              accessibilityLabel={t('app.name')}
            />
          </View>
        )}

        {props.children}
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { display: 'none' },
  tabListContainer: {
    position: 'absolute',
    width: '100%',
    padding: Spacing.three,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  innerContainer: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.five,
    borderRadius: Spacing.five,
    flexDirection: 'row',
    alignItems: 'center',
    flexGrow: 1,
    gap: Spacing.two,
    maxWidth: MaxContentWidth,
  },
  tabListNarrow: { padding: Spacing.two },
  innerNarrow: { paddingHorizontal: Spacing.two, justifyContent: 'space-between', gap: Spacing.one },
  brand: {
    marginRight: 'auto',
    borderRadius: Spacing.two,
  },
  brandOnDark: {
    backgroundColor: '#fbf7ec',
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
  },
  logo: {
    // logo.png is 1200 x 242
    height: 36,
    width: 36 * (1200 / 242),
  },
  pressed: {
    opacity: 0.7,
  },
  tabLabel: { fontSize: 16, lineHeight: 22 },
  tabButtonView: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.three,
  },
});
