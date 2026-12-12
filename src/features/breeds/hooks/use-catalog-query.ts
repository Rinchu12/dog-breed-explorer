import { useQuery } from '@tanstack/react-query';

import { breedQueryDeps } from '@/services/catalog-services';
import { useSyncProgressStore } from '@/store/sync-progress-store';

import { CatalogSyncError, catalogQueryOptions, type CatalogData } from '../queries/catalog-query';

/** Query options bound to the app's real services. Created once. */
export const appCatalogQuery = catalogQueryOptions({
  ...breedQueryDeps,
  onProgress: (progress) => useSyncProgressStore.getState().setProgress(progress),
});

const EMPTY_CATALOG: CatalogData = {
  breedsById: {},
  breedIds: [],
  groupsById: {},
  meta: { lastSuccessAt: null, lastAttemptAt: null, lastError: null },
};

/** The catalogue query plus convenience fields shared by the list, filters and status UI. */
export function useCatalogQuery() {
  const query = useQuery(appCatalogQuery);
  const syncError =
    query.error instanceof CatalogSyncError
      ? query.error.info
      : query.error
        ? { kind: 'unknown' as const }
        : (query.data?.meta.lastError ?? null);

  return {
    query,
    catalog: query.data ?? EMPTY_CATALOG,
    hasCatalog: (query.data?.breedIds.length ?? 0) > 0,
    syncError,
  };
}
