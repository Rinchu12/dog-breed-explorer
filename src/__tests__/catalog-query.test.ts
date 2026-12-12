import { QueryClient } from '@tanstack/react-query';

import {
  refreshBreedDetailQueryOptions,
  localBreedDetailQueryOptions,
  DETAIL_REFRESH_AFTER_MS,
} from '@/features/breed-detail/queries/breed-detail-queries';
import {
  CatalogSyncError,
  catalogQueryOptions,
  seedCatalogFromDisk,
  upsertSummary,
  buildCatalogData,
  type CatalogData,
  type CatalogQueryDeps,
} from '@/features/breeds/queries/catalog-query';
import { toBreedSummary } from '@/features/breeds/utils/summary';
import type { DogApi, FetchAllBreedsResult } from '@/services/api/dog-api';
import { HttpError } from '@/services/api/http-client';
import { parseBreedResource, type BreedRecord } from '@/services/api/parsers';
import { queryKeys } from '@/services/query/query-keys';
import {
  EMPTY_SYNC_META,
  type BreedRepository,
  type CatalogSnapshot,
  type SyncMeta,
} from '@/services/sync/types';

import { GROUPS, fakeUuid, rawBreed } from './fixtures/breeds';

function record(name: string, id?: string): BreedRecord {
  const raw = rawBreed({ name, id });
  const detail = parseBreedResource(raw);
  if (!detail) throw new Error('bad fixture');
  return { detail, raw };
}

function inMemoryRepository(initial: BreedRecord[] = [], initialMeta: SyncMeta = EMPTY_SYNC_META) {
  const rows = new Map(initial.map((r) => [r.detail.id, { record: r, syncedAt: 1 }]));
  let groups = GROUPS;
  let meta = initialMeta;
  const repository: BreedRepository = {
    async loadSnapshot(): Promise<CatalogSnapshot> {
      return {
        summaries: [...rows.values()].map((row) => toBreedSummary(row.record.detail)),
        groups,
        meta,
      };
    },
    async loadDetail(id) {
      const row = rows.get(id);
      return row ? { detail: row.record.detail, refreshedAt: row.syncedAt } : null;
    },
    async replaceGroups(next) {
      groups = [...next];
    },
    async saveBreeds(records, syncedAt, prune) {
      if (prune) rows.clear();
      for (const r of records) rows.set(r.detail.id, { record: r, syncedAt });
    },
    async saveSyncMeta(next) {
      meta = next;
    },
  };
  return { repository, getMeta: () => meta };
}

type ApiOptions = {
  readonly fail?: boolean;
  readonly onFetchAll?: () => void;
  readonly fetchBreed?: DogApi['fetchBreed'];
};

function fakeApi(records: BreedRecord[], options: ApiOptions = {}): DogApi {
  const result: FetchAllBreedsResult = {
    records,
    totalPages: 2,
    failedPages: [],
    invalidCount: 0,
    expectedRecords: records.length,
    complete: true,
  };
  return {
    fetchGroups: async () => GROUPS,
    fetchBreed: options.fetchBreed ?? (async (id) => record('Refreshed', id)),
    fetchBreedPage: async () => Promise.reject(new Error('unused')),
    fetchAllBreeds: async (fetchOptions) => {
      options.onFetchAll?.();
      if (options.fail) throw new HttpError('network', 'offline', null);
      fetchOptions?.onPage?.({ page: 1, totalPages: 2, records: records.slice(0, 1) });
      fetchOptions?.onPage?.({ page: 2, totalPages: 2, records: records.slice(1) });
      return result;
    },
  };
}

const clients: QueryClient[] = [];

/** `gcTime: Infinity` schedules no garbage-collection timers, so Jest exits cleanly. */
function newClient(): QueryClient {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  return client;
}

afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
});

function names(data: CatalogData | undefined): string[] {
  return data ? data.breedIds.map((id) => data.breedsById[id].name) : [];
}

const NOW = 10_000_000;

describe('seedCatalogFromDisk', () => {
  it('seeds a normalized, name-sorted catalogue stamped with the last successful sync', async () => {
    const queryClient = newClient();
    const meta: SyncMeta = { lastSuccessAt: NOW - 5, lastAttemptAt: NOW - 5, lastError: null };
    const { repository } = inMemoryRepository([record('Zwergspitz'), record('Akita')], meta);

    await seedCatalogFromDisk({ repository, queryClient });

    const key = queryKeys.breeds.catalog();
    const data = queryClient.getQueryData<CatalogData>(key);
    expect(names(data)).toEqual(['Akita', 'Zwergspitz']);
    expect(Object.keys(data?.groupsById ?? {})).toHaveLength(GROUPS.length);
    expect(queryClient.getQueryState(key)?.dataUpdatedAt).toBe(NOW - 5);
  });

  it('seeds nothing on first launch, so the query fetches', async () => {
    const queryClient = newClient();
    await seedCatalogFromDisk({ repository: inMemoryRepository().repository, queryClient });
    expect(queryClient.getQueryData(queryKeys.breeds.catalog())).toBeUndefined();
  });
});

describe('catalogQueryOptions', () => {
  function deps(api: DogApi, repository: BreedRepository, queryClient: QueryClient): CatalogQueryDeps {
    return { api, repository, queryClient, now: () => NOW };
  }

  it('syncs, persists and returns the snapshot re-read from storage', async () => {
    const queryClient = newClient();
    const { repository, getMeta } = inMemoryRepository();
    const data = await queryClient.fetchQuery(
      catalogQueryOptions(deps(fakeApi([record('B'), record('A')]), repository, queryClient)),
    );
    expect(names(data)).toEqual(['A', 'B']);
    expect(data.meta.lastSuccessAt).toBe(NOW);
    expect(getMeta().lastError).toBeNull();
  });

  it('dedupes concurrent fetches into one sync', async () => {
    const queryClient = newClient();
    const onFetchAll = jest.fn();
    const options = catalogQueryOptions(
      deps(fakeApi([record('A')], { onFetchAll }), inMemoryRepository().repository, queryClient),
    );
    await Promise.all([queryClient.fetchQuery(options), queryClient.fetchQuery(options)]);
    expect(onFetchAll).toHaveBeenCalledTimes(1);
  });

  it('shows breeds page by page on first launch and reports progress', async () => {
    const queryClient = newClient();
    const seen: number[] = [];
    const progress: ({ done: number; total: number } | null)[] = [];
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      const data = event.query.state.data as CatalogData | undefined;
      if (data) seen.push(data.breedIds.length);
    });
    await queryClient.fetchQuery(
      catalogQueryOptions({
        ...deps(fakeApi([record('A'), record('B')]), inMemoryRepository().repository, queryClient),
        onProgress: (p) => progress.push(p),
      }),
    );
    unsubscribe();
    expect(seen).toContain(1);
    expect(progress).toEqual([null, { done: 1, total: 2 }, { done: 2, total: 2 }, null]);
  });

  it('keeps cached data and exposes a typed error when the sync fails', async () => {
    const queryClient = newClient();
    const meta: SyncMeta = { lastSuccessAt: 1, lastAttemptAt: 1, lastError: null };
    const { repository, getMeta } = inMemoryRepository([record('Cached')], meta);
    await seedCatalogFromDisk({ repository, queryClient });

    const options = catalogQueryOptions(deps(fakeApi([], { fail: true }), repository, queryClient));
    await expect(queryClient.fetchQuery(options)).rejects.toBeInstanceOf(CatalogSyncError);

    const state = queryClient.getQueryState(queryKeys.breeds.catalog());
    expect(names(state?.data as CatalogData)).toEqual(['Cached']);
    expect((state?.error as CatalogSyncError).info).toEqual({ kind: 'network' });
    // "Last synced" is unchanged; the failed attempt is persisted.
    expect(getMeta()).toEqual({ lastSuccessAt: 1, lastAttemptAt: NOW, lastError: { kind: 'network' } });
  });
});

describe('upsertSummary', () => {
  it('replaces an existing breed or inserts a new one in name order', () => {
    const a = toBreedSummary(record('Alpha', fakeUuid(501)).detail);
    const c = toBreedSummary(record('Charlie', fakeUuid(503)).detail);
    const data = buildCatalogData([c, a], GROUPS, EMPTY_SYNC_META);

    const renamed = upsertSummary(data, { ...a, name: 'Alpha 2' });
    expect(names(renamed)).toEqual(['Alpha 2', 'Charlie']);

    const b = toBreedSummary(record('Bravo', fakeUuid(502)).detail);
    expect(names(upsertSummary(data, b))).toEqual(['Alpha', 'Bravo', 'Charlie']);
  });
});

describe('breed detail queries', () => {
  const id = fakeUuid(9001);

  function setup(fetchBreed?: DogApi['fetchBreed']) {
    const queryClient = newClient();
    const { repository } = inMemoryRepository([record('Original', id)]);
    const deps = { api: fakeApi([], { fetchBreed }), repository, queryClient, now: () => NOW };
    return { queryClient, repository, deps };
  }

  it('refreshes a stale record and updates storage, detail and catalogue caches', async () => {
    const { queryClient, repository, deps } = setup();
    await seedCatalogFromDisk({ repository, queryClient });
    await queryClient.fetchQuery(localBreedDetailQueryOptions(deps, id));

    await expect(queryClient.fetchQuery(refreshBreedDetailQueryOptions(deps, id))).resolves.toBe(NOW);

    expect(queryClient.getQueryData(queryKeys.breeds.detail(id))).toEqual({
      detail: expect.objectContaining({ name: 'Refreshed' }),
      refreshedAt: NOW,
    });
    expect(names(queryClient.getQueryData(queryKeys.breeds.catalog()))).toEqual(['Refreshed']);
    expect((await repository.loadDetail(id))?.detail.name).toBe('Refreshed');
  });

  it('skips the request when the local copy is fresh', async () => {
    const fetchBreed = jest.fn(async (breedId: string) => record('Refreshed', breedId));
    const { queryClient, deps } = setup(fetchBreed);
    queryClient.setQueryData(queryKeys.breeds.detail(id), {
      detail: record('Original', id).detail,
      refreshedAt: NOW - DETAIL_REFRESH_AFTER_MS + 1,
    });
    await queryClient.fetchQuery(refreshBreedDetailQueryOptions(deps, id));
    expect(fetchBreed).not.toHaveBeenCalled();
  });

  it('passes the abort signal to the request', async () => {
    let received: AbortSignal | undefined;
    const { queryClient, deps } = setup(async (breedId, signal) => {
      received = signal;
      return record('Refreshed', breedId);
    });
    await queryClient.fetchQuery(refreshBreedDetailQueryOptions(deps, id));
    expect(received).toBeInstanceOf(AbortSignal);
  });
});
