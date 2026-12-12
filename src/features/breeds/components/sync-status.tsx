import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Banner } from '@/components/common/banner';
import { ThemedText } from '@/components/themed-text';
import { env } from '@/config/env';
import { Spacing } from '@/constants/theme';
import { useIsOnline } from '@/hooks/use-is-online';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/localization';
import { useSyncProgressStore } from '@/store/sync-progress-store';
import { formatRelativeTime } from '@/utils/relative-time';

import { useCatalogQuery } from '../hooks/use-catalog-query';
import { isCatalogStale } from '../queries/catalog-query';
import { syncErrorMessage } from '../utils/sync-messages';

/** Data-freshness line ("Last synced 2 hours ago") plus an error banner for failed/partial syncs. */
export function SyncStatus() {
  const theme = useTheme();
  const now = useNow();
  const isOnline = useIsOnline();
  const progress = useSyncProgressStore((s) => s.progress);
  const { query, catalog, syncError } = useCatalogQuery();
  const [dismissedErrorKey, setDismissedErrorKey] = useState<string | null>(null);
  const { meta } = catalog;
  const syncing = query.isFetching;

  const lastSynced =
    meta.lastSuccessAt !== null
      ? t('sync.lastSynced', { relative: formatRelativeTime(meta.lastSuccessAt, now) })
      : t('sync.neverSynced');

  let line: string;
  if (syncing) {
    line = progress
      ? t('sync.syncingProgress', { done: progress.done, total: progress.total })
      : t('sync.syncing');
  } else if (!isOnline) {
    line = `${t('sync.offline')} · ${lastSynced}`;
  } else {
    line = lastSynced;
  }
  const stale = !syncing && meta.lastSuccessAt !== null && isCatalogStale(meta, now, env.syncStaleAfterMs);

  // A dismissal applies to this error only; a newer failure shows the banner again.
  const errorKey = `${query.errorUpdatedAt}:${query.dataUpdatedAt}`;
  const showError = syncError !== null && !syncing && dismissedErrorKey !== errorKey;

  return (
    <View style={styles.container}>
      <View style={styles.line} accessibilityRole="text" accessibilityLiveRegion="polite">
        {syncing ? <ActivityIndicator size="small" color={theme.textSecondary} /> : null}
        {!isOnline ? (
          <ThemedText type="caption" themeColor="warning" importantForAccessibility="no">
            ●
          </ThemedText>
        ) : null}
        <ThemedText type="caption" themeColor="textSecondary" style={styles.text}>
          {stale ? `${line} · ${t('sync.stale')}` : line}
        </ThemedText>
      </View>
      {showError && syncError ? (
        <Banner
          tone={syncError.kind === 'offline' ? 'warning' : 'error'}
          message={syncErrorMessage(syncError)}
          actionLabel={isOnline ? t('common.retry') : undefined}
          onAction={() => void query.refetch()}
          onDismiss={() => setDismissedErrorKey(errorKey)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  text: {
    flexShrink: 1,
  },
});
