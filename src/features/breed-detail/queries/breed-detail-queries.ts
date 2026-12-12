/**
 * Detail screen queries.
 *
 * `local` reads the full record from SQLite (instant, works offline, never
 * stale). `refresh` enriches it with `GET /breeds/:id` when the cached copy is
 * older than `DETAIL_REFRESH_AFTER_MS`, then writes the result back into
 * SQLite, the local query and the catalogue query. TanStack aborts the request
 * (via `signal`) when the screen unmounts, and pauses it while offline.
 */
import { queryOptions, type QueryClient } from '@tanstack/react-query';

import { upsertSummary, type CatalogData } from '@/features/breeds/queries/catalog-query';
import { toBreedSummary } from '@/features/breeds/utils/summary';
import type { DogApi } from '@/services/api/dog-api';
import { queryKeys } from '@/services/query/query-keys';
import type { BreedRepository, StoredDetail } from '@/services/sync/types';

/** Re-fetch a single breed when the cached copy is older than this. */
export const DETAIL_REFRESH_AFTER_MS = 60 * 60 * 1000;

export type BreedDetailQueryDeps = {
  readonly api: DogApi;
  readonly repository: BreedRepository;
  readonly queryClient: QueryClient;
  readonly now: () => number;
};

export function localBreedDetailQueryOptions(deps: BreedDetailQueryDeps, id: string) {
  return queryOptions({
    queryKey: queryKeys.breeds.detail(id),
    queryFn: () => deps.repository.loadDetail(id),
    // Local disk read: run regardless of connectivity, and only invalidated by `refresh`.
    networkMode: 'always',
    staleTime: Infinity,
  });
}

/** Resolves to the time the record was last refreshed. */
export function refreshBreedDetailQueryOptions(deps: BreedDetailQueryDeps, id: string) {
  return queryOptions({
    queryKey: queryKeys.breeds.detailRefresh(id),
    queryFn: async ({ signal }): Promise<number> => {
      const local = deps.queryClient.getQueryData<StoredDetail | null>(queryKeys.breeds.detail(id));
      if (local && deps.now() - local.refreshedAt < DETAIL_REFRESH_AFTER_MS) {
        return local.refreshedAt; // Fresh enough: no request.
      }
      const record = await deps.api.fetchBreed(id, signal);
      const refreshedAt = deps.now();
      await deps.repository.saveBreeds([record], refreshedAt, false);
      deps.queryClient.setQueryData<StoredDetail | null>(queryKeys.breeds.detail(id), {
        detail: record.detail,
        refreshedAt,
      });
      deps.queryClient.setQueryData<CatalogData>(queryKeys.breeds.catalog(), (catalog) =>
        catalog ? upsertSummary(catalog, toBreedSummary(record.detail)) : catalog,
      );
      return refreshedAt;
    },
    staleTime: DETAIL_REFRESH_AFTER_MS,
  });
}
