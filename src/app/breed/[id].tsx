import { Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { EmptyState } from '@/components/common/empty-state';
import { BreedDetailScreen } from '@/features/breed-detail/screens/breed-detail-screen';
import { parseBreedId } from '@/features/breeds/utils/breed-id';
import { useTheme } from '@/hooks/use-theme';

export { RouteErrorFallback as ErrorBoundary } from '@/components/common/route-error-fallback';

export default function BreedDetailRoute() {
  const theme = useTheme();
  const params = useLocalSearchParams();
  const id = parseBreedId(params.id);

  if (!id) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <Stack.Screen options={{ title: '' }} />
        <EmptyState title="Breed not found" body="This breed is not in the saved catalogue. Go back and pick another breed." />
      </View>
    );
  }
  // Keyed so tab and gallery state reset when navigating between breeds.
  return <BreedDetailScreen key={id} id={id} />;
}
