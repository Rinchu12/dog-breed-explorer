import { FlashList, type ListRenderItemInfo } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/common/empty-state';
import { ErrorBoundary } from '@/components/common/error-boundary';
import { Spacing } from '@/constants/theme';
import { useIsOnline } from '@/hooks/use-is-online';
import { useTheme } from '@/hooks/use-theme';
import { pluralize } from '@/utils/pluralize';
import { useFilterStore } from '@/store/filter-store';

import { BreedRow } from '../components/breed-row';
import { ListToolbar } from '../components/list-toolbar';
import { SectionHeader } from '../components/section-header';
import { SyncStatus } from '../components/sync-status';
import { useBreedListModel } from '../hooks/use-breed-list-model';
import { useCatalogQuery } from '../hooks/use-catalog-query';
import type { BreedListItem } from '../utils/list-items';

function openBreed(id: string) {
  router.push({ pathname: '/breed/[id]', params: { id } });
}

function renderItem({ item }: ListRenderItemInfo<BreedListItem>) {
  return item.kind === 'header' ? (
    <SectionHeader label={item.label} count={item.count} />
  ) : (
    <BreedRow breed={item.breed} onPress={openBreed} />
  );
}

const keyExtractor = (item: BreedListItem) => item.key;
const getItemType = (item: BreedListItem) => item.kind;

/** Shown instead of the list when nothing is cached yet (first launch). */
function CatalogPlaceholder() {
  const isOnline = useIsOnline();
  const { query, syncError } = useCatalogQuery();
  const retry = () => void query.refetch();

  if (query.isFetching) return <EmptyState loading title="Downloading the breed catalogue…" />;
  if (!isOnline) {
    return (
      <EmptyState
        title="You're offline"
        body="Connect to the internet once to download the breed catalogue. After that, it works offline."
        actionLabel="Retry"
        onAction={retry}
      />
    );
  }
  if (syncError || query.isError) {
    return (
      <EmptyState
        title="Couldn't load breeds"
        body="Check your connection and try again."
        actionLabel="Retry"
        onAction={retry}
      />
    );
  }
  return <EmptyState loading title="Downloading the breed catalogue…" />;
}

function BreedList() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const model = useBreedListModel();
  const { query, hasCatalog } = useCatalogQuery();
  const resetAll = useFilterStore((s) => s.resetAll);
  // Only a user-initiated refresh shows the pull-to-refresh spinner.
  const [manualRefreshing, setManualRefreshing] = useState(false);

  const isOnline = useIsOnline();
  const onRefresh = useCallback(() => {
    // Offline, TanStack pauses the fetch (its promise would not settle), so don't start one;
    // the status line already says "Offline · showing saved data".
    if (!isOnline) return;
    setManualRefreshing(true);
    query.refetch().finally(() => setManualRefreshing(false));
  }, [isOnline, query]);

  if (!hasCatalog) return <CatalogPlaceholder />;

  return (
    <FlashList
      data={model.items}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      getItemType={getItemType}
      stickyHeaderIndices={model.stickyHeaderIndices}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.three }}
      refreshControl={
        <RefreshControl refreshing={manualRefreshing} onRefresh={onRefresh} tintColor={theme.textSecondary} />
      }
      accessibilityLabel={`${model.breedCount} ${pluralize(model.breedCount, 'breed', 'breeds')}`}
      ListEmptyComponent={
        <EmptyState
          title="No breeds match"
          body="Try a different search or loosen your filters."
          actionLabel="Clear search and filters"
          onAction={resetAll}
        />
      }
    />
  );
}

export function BreedListScreen() {
  const theme = useTheme();
  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <ListToolbar onOpenFilters={() => router.push('/filters')} />
        <SyncStatus />
      </View>
      <ErrorBoundary>
        <BreedList />
      </ErrorBoundary>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.two,
    gap: Spacing.two,
  },
});
