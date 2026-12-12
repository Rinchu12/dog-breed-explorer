import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';
import { useCatalogBootstrap } from '@/features/breeds/hooks/use-catalog-bootstrap';
import { useThumbnailPrefetch } from '@/features/breeds/hooks/use-thumbnail-prefetch';
import { t } from '@/localization';
import { queryClient, setupReactNativeQueryManagers } from '@/services/query/query-client';

export { RouteErrorFallback as ErrorBoundary } from '@/components/common/route-error-fallback';

SplashScreen.preventAutoHideAsync().catch(() => undefined);
setupReactNativeQueryManagers();

function useNavigationTheme() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const colors = Colors[scheme];
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.border,
    },
  };
}

function AppNavigator() {
  useThumbnailPrefetch();
  return (
    <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="index" options={{ title: t('list.title') }} />
      <Stack.Screen name="breed/[id]" options={{ title: '' }} />
      <Stack.Screen
        name="filters"
        options={{
          title: t('filters.title'),
          presentation: 'formSheet',
          sheetAllowedDetents: [0.85, 1],
          sheetGrabberVisible: true,
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const navigationTheme = useNavigationTheme();
  const bootstrap = useCatalogBootstrap();

  // Keep the splash up only until cached data is in the query cache (target: < 3 s to interactive).
  useEffect(() => {
    if (bootstrap === 'ready') SplashScreen.hideAsync().catch(() => undefined);
  }, [bootstrap]);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={navigationTheme}>
        {bootstrap === 'ready' ? <AppNavigator /> : null}
        <StatusBar style="auto" />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
