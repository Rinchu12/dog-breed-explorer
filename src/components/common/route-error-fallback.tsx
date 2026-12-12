import type { ErrorBoundaryProps } from 'expo-router';
import { View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

import { ErrorFallback } from './error-fallback';

/** Route-level fallback exported as `ErrorBoundary` from route files. */
export function RouteErrorFallback({ retry }: ErrorBoundaryProps) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <ErrorFallback onRetry={() => void retry()} />
    </View>
  );
}
