import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { ScreenHeader } from '@/components/layout/screen-header';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useCatalogBootstrap } from '@/features/breeds/hooks/use-catalog-bootstrap';
import { useThumbnailPrefetch } from '@/features/breeds/hooks/use-thumbnail-prefetch';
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
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerBackButtonDisplayMode: 'minimal',
        // Explicit header colours: the native header doesn't reliably pick up a
        // navigation-theme change after it is created, but it does follow option changes.
        headerStyle: { backgroundColor: theme.background },
        headerTintColor: theme.primary,
        headerTitleStyle: { color: theme.text },
        contentStyle: { backgroundColor: theme.background },
      }}>
      <Stack.Screen
        name="index"
        options={{
          title: 'Dog Breeds',
          // JS header: the filter sheet sits on top of this screen, and Android's native
          // header ignores theme changes while its screen isn't the top one.
          header: ({ options }) => <ScreenHeader title={options.title ?? ''} />,
        }}
      />
      <Stack.Screen name="breed/[id]" options={{ title: '' }} />
      <Stack.Screen
        name="filters"
        options={{
          title: 'Filters',
          // Transparent modal: the screen draws its own backdrop and bottom card, so the
          // card's shadow can follow the theme (native form sheets don't allow that).
          presentation: 'transparentModal',
          // The screen animates itself (backdrop fade + sheet slide), see useSheetTransition.
          animation: 'none',
          headerShown: false,
          // Override the stack's opaque background so the list stays visible behind the backdrop.
          contentStyle: { backgroundColor: 'transparent' },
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
