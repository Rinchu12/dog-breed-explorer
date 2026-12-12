import type { BreedGroup } from '@/features/breeds/types';
import type { DogApi, FetchAllBreedsResult } from '@/services/api/dog-api';
import { HttpError } from '@/services/api/http-client';
import { parseBreedResource, type BreedRecord } from '@/services/api/parsers';
import { classifySyncError, runCatalogSync } from '@/services/sync/catalog-sync';
import { EMPTY_SYNC_META, type BreedRepository, type SyncMeta } from '@/services/sync/types';

import { GROUPS, rawBreed } from './fixtures/breeds';

function record(name: string): BreedRecord {
  const raw = rawBreed({ name });
  const detail = parseBreedResource(raw);
  if (!detail) throw new Error('bad fixture');
  return { detail, raw };
}

function fakeRepository() {
  const saved: { records: readonly BreedRecord[]; prune: boolean }[] = [];
  let groups: readonly BreedGroup[] = [];
  let meta: SyncMeta = EMPTY_SYNC_META;
  const repository: BreedRepository = {
    loadSnapshot: async () => ({ summaries: [], groups: [...groups], meta }),
    loadDetail: async () => null,
    replaceGroups: async (next) => {
      groups = next;
    },
    saveBreeds: async (records, _syncedAt, pruneOthers) => {
      saved.push({ records, prune: pruneOthers });
    },
    saveSyncMeta: async (next) => {
      meta = next;
    },
  };
  return { repository, saved, getMeta: () => meta, getGroups: () => groups };
}

function fakeApi(overrides: Partial<DogApi>): DogApi {
  const unexpected = () => Promise.reject(new Error('not expected'));
  return {
    fetchGroups: async () => GROUPS,
    fetchBreed: unexpected,
    fetchBreedPage: unexpected,
    fetchAllBreeds: unexpected,
    ...overrides,
  };
}

function allBreeds(partial: Partial<FetchAllBreedsResult> = {}): FetchAllBreedsResult {
  return {
    records: [record('A'), record('B')],
    totalPages: 6,
    failedPages: [],
    invalidCount: 0,
    expectedRecords: 2,
    complete: true,
    ...partial,
  };
}

const NOW = 1_700_000_000_000;
const PREVIOUS: SyncMeta = { lastSuccessAt: NOW - 86_400_000, lastAttemptAt: NOW - 86_400_000, lastError: null };

describe('runCatalogSync', () => {
  it('saves groups and breeds, prunes, and advances lastSuccessAt on a complete sync', async () => {
    const repo = fakeRepository();
    const result = await runCatalogSync(
      { api: fakeApi({ fetchAllBreeds: async () => allBreeds() }), repository: repo.repository, now: () => NOW },
      { previousMeta: PREVIOUS },
    );
    expect(result.status).toBe('success');
    expect(repo.getGroups()).toEqual(GROUPS);
    expect(repo.saved).toEqual([{ records: expect.any(Array), prune: true }]);
    expect(repo.getMeta()).toEqual({ lastSuccessAt: NOW, lastAttemptAt: NOW, lastError: null });
  });

  it('keeps cached breeds and the previous lastSuccessAt when some pages fail', async () => {
    const repo = fakeRepository();
    const result = await runCatalogSync(
      {
        api: fakeApi({ fetchAllBreeds: async () => allBreeds({ failedPages: [4], complete: false }) }),
        repository: repo.repository,
        now: () => NOW,
      },
      { previousMeta: PREVIOUS },
    );
    expect(result.status).toBe('partial');
    expect(repo.saved[0].prune).toBe(false);
    expect(repo.getMeta()).toEqual({
      lastSuccessAt: PREVIOUS.lastSuccessAt,
      lastAttemptAt: NOW,
      lastError: { kind: 'partial', failedPages: 1, totalPages: 6 },
    });
  });

  it('treats a groups failure as partial but still stores breeds', async () => {
    const repo = fakeRepository();
    const result = await runCatalogSync(
      {
        api: fakeApi({
          fetchGroups: async () => Promise.reject(new HttpError('server', 'down', 503)),
          fetchAllBreeds: async () => allBreeds(),
        }),
        repository: repo.repository,
        now: () => NOW,
      },
      { previousMeta: PREVIOUS },
    );
    expect(result.status).toBe('partial');
    expect(repo.saved).toHaveLength(1);
  });

  it('records a classified error and writes no breeds when the sync fails', async () => {
    const repo = fakeRepository();
    const result = await runCatalogSync(
      {
        api: fakeApi({ fetchAllBreeds: async () => Promise.reject(new HttpError('timeout', 'slow')) }),
        repository: repo.repository,
        now: () => NOW,
      },
      { previousMeta: PREVIOUS },
    );
    expect(result).toMatchObject({ status: 'failed', error: { kind: 'timeout' } });
    expect(repo.saved).toHaveLength(0);
    expect(repo.getMeta().lastSuccessAt).toBe(PREVIOUS.lastSuccessAt);
  });
});

describe('classifySyncError', () => {
  it('maps transport errors to user-facing kinds without leaking messages', () => {
    expect(classifySyncError(new HttpError('client', 'secret detail', 404))).toEqual({ kind: 'server' });
    expect(classifySyncError(new HttpError('network', 'x'))).toEqual({ kind: 'network' });
    expect(classifySyncError(new Error('anything'))).toEqual({ kind: 'unknown' });
  });
});
