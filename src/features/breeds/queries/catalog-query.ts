/**
 * TanStack Query definition for the breed catalogue (server state).
 *
 * - The query's data is a normalized snapshot (`breedsById`, `breedIds`,
 *   `groupsById`) read back from SQLite after each sync, so the cache always
 *   mirrors what is persisted.
 * - At start-up the cache is seeded from SQLite with `updatedAt = lastSuccessAt`,
 *   so `staleTime` decides whether a background sync is needed. The app works
 *   offline without ever running the query function.
 * - Online/focus managers (see `query-client.ts`) refetch stale data on
 *   reconnect and on return to the foreground.
 */
import { queryOptions, type QueryClient } from '@tanstack/react-query';

import { env } from '@/config/env';
import type { BreedGroup, BreedSummary } from '@/features/breeds/types';
import { toBreedSummary } from '@/features/breeds/utils/summary';
import type { DogApi } from '@/services/api/dog-api';
import { queryKeys } from '@/services/query/query-keys';
import { runCatalogSync } from '@/services/sync/catalog-sync';
import {
  EMPTY_SYNC_META,
  type BreedRepository,
  type CatalogSnapshot,
  type SyncErrorInfo,
  type SyncMeta,
} from '@/services/sync/types';

/** After a failed or partial sync, refetch no sooner than this. */
export const RETRY_AFTER_ERROR_MS = 60_000;

export type CatalogData = {
  readonly breedsById: Readonly<Record<string, BreedSummary>>;
  /** Breed ids ordered by name. */
  readonly breedIds: readonly string[];
  readonly groupsById: Readonly<Record<string, BreedGroup>>;
  readonly meta: SyncMeta;
};

export type SyncProgress = { readonly done: number; readonly total: number };

export type CatalogQueryDeps = {
  readonly api: DogApi;
  readonly repository: BreedRepository;
  readonly queryClient: QueryClient;
  readonly now: () => number;
  readonly onProgress?: (progress: SyncProgress | null) => void;
};

/** Thrown when a sync fails outright, so TanStack keeps the cached data and exposes the error. */
export class CatalogSyncError extends Error {
  readonly info: SyncErrorInfo;

  constructor(info: SyncErrorInfo) {
    super(`Catalogue sync failed: ${info.kind}`);
    this.name = 'CatalogSyncError';
    this.info = info;
  }
}

export function buildCatalogData(
  summaries: readonly BreedSummary[],
  groups: readonly BreedGroup[],
  meta: SyncMeta,
): CatalogData {
  const breedsById: Record<string, BreedSummary> = {};
  for (const summary of summaries) breedsById[summary.id] = summary;
  const breedIds = Object.keys(breedsById).sort((a, b) =>
    breedsById[a].name.localeCompare(breedsById[b].name),
  );
  const groupsById: Record<string, BreedGroup> = {};
  for (const group of groups) groupsById[group.id] = group;
  return { breedsById, breedIds, groupsById, meta };
}

export function snapshotToCatalogData(snapshot: CatalogSnapshot): CatalogData {
  return buildCatalogData(snapshot.summaries, snapshot.groups, snapshot.meta);
}

/** Returns catalogue data with one breed's summary inserted or replaced. */
export function upsertSummary(data: CatalogData, summary: BreedSummary): CatalogData {
  if (data.breedsById[summary.id]) {
    return { ...data, breedsById: { ...data.breedsById, [summary.id]: summary } };
  }
  const summaries = [...data.breedIds.map((id) => data.breedsById[id]), summary];
  return buildCatalogData(summaries, Object.values(data.groupsById), data.meta);
}

/** Short stale time after an error so the next reconnect/foreground retries soon. */
export function catalogStaleTime(meta: SyncMeta | undefined, staleAfterMs: number): number {
  return meta?.lastError ? RETRY_AFTER_ERROR_MS : staleAfterMs;
}

/** "Data may be out of date" — based on the last *complete* sync, not the last attempt. */
export function isCatalogStale(meta: SyncMeta, now: number, staleAfterMs: number): boolean {
  return meta.lastSuccessAt === null || now - meta.lastSuccessAt >= staleAfterMs;
}

export function catalogQueryOptions(deps: CatalogQueryDeps) {
  const queryKey = queryKeys.breeds.catalog();

  return queryOptions({
    queryKey,
    queryFn: async (): Promise<CatalogData> => {
      const previous = deps.queryClient.getQueryData<CatalogData>(queryKey);
      // First launch: show breeds as each page arrives instead of after all six.
      const progressive = !previous || previous.breedIds.length === 0;
      let groups: readonly BreedGroup[] = previous ? Object.values(previous.groupsById) : [];
      let received: BreedSummary[] = [];
      let pagesDone = 0;

      deps.onProgress?.(null);
      try {
        const result = await runCatalogSync(deps, {
          previousMeta: previous?.meta ?? EMPTY_SYNC_META,
          onGroups: (next) => {
            groups = next;
          },
          onPage: ({ totalPages, records }) => {
            pagesDone += 1;
            deps.onProgress?.({ done: pagesDone, total: totalPages });
            if (!progressive) return;
            received = [...received, ...records.map((record) => toBreedSummary(record.detail))];
            deps.queryClient.setQueryData<CatalogData>(
              queryKey,
              buildCatalogData(received, groups, previous?.meta ?? EMPTY_SYNC_META),
            );
          },
        });
        if (result.status === 'failed') throw new CatalogSyncError(result.error);
        // Re-read the persisted snapshot so the cache mirrors SQLite exactly.
        return snapshotToCatalogData(await deps.repository.loadSnapshot());
      } finally {
        deps.onProgress?.(null);
      }
    },
    staleTime: (query) => catalogStaleTime(query.state.data?.meta, env.syncStaleAfterMs),
    // The catalogue is the app's core dataset: never garbage-collect it.
    gcTime: Infinity,
  });
}

/**
 * Seeds the query cache from SQLite before any screen mounts. Nothing is seeded
 * on first launch, so the query starts in `pending` and fetches immediately.
 */
export async function seedCatalogFromDisk(
  deps: Pick<CatalogQueryDeps, 'repository' | 'queryClient'>,
): Promise<void> {
  const snapshot = await deps.repository.loadSnapshot();
  if (snapshot.summaries.length === 0) return;
  deps.queryClient.setQueryData<CatalogData>(
    queryKeys.breeds.catalog(),
    snapshotToCatalogData(snapshot),
    // 0 = never fully synced → immediately stale → background sync when online.
    { updatedAt: snapshot.meta.lastSuccessAt ?? 0 },
  );
}
