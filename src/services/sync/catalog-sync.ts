/**
 * One catalogue sync: groups + all breed pages → SQLite.
 *
 * Partial-failure policy:
 * - Pages that loaded are written (they are fresher than the cache).
 * - Breeds are only pruned after a *complete* sync, so a flaky page never
 *   deletes cached data.
 * - `lastSuccessAt` (shown as "Last synced …") only advances on full success.
 */
import type { BreedGroup } from '@/features/breeds/types';
import { InvalidResponseError } from '@/services/api/parsers';
import { HttpError } from '@/services/api/http-client';
import type { DogApi, PageProgress } from '@/services/api/dog-api';

import type { BreedRepository, SyncErrorInfo, SyncMeta } from './types';

export type SyncResult =
  | { readonly status: 'success'; readonly meta: SyncMeta }
  | { readonly status: 'partial'; readonly meta: SyncMeta; readonly error: SyncErrorInfo }
  | { readonly status: 'failed'; readonly meta: SyncMeta; readonly error: SyncErrorInfo };

export type CatalogSyncDeps = {
  readonly api: DogApi;
  readonly repository: BreedRepository;
  readonly now: () => number;
};

export type CatalogSyncOptions = {
  readonly previousMeta: SyncMeta;
  readonly onGroups?: (groups: readonly BreedGroup[]) => void;
  readonly onPage?: (progress: PageProgress) => void;
};

export function classifySyncError(error: unknown): SyncErrorInfo {
  if (error instanceof HttpError) {
    switch (error.kind) {
      case 'timeout':
        return { kind: 'timeout' };
      case 'network':
        return { kind: 'network' };
      case 'invalid':
        return { kind: 'invalid' };
      case 'server':
      case 'client':
        return { kind: 'server' };
      default:
        return { kind: 'unknown' };
    }
  }
  if (error instanceof InvalidResponseError) return { kind: 'invalid' };
  return { kind: 'unknown' };
}

export async function runCatalogSync(
  deps: CatalogSyncDeps,
  options: CatalogSyncOptions,
): Promise<SyncResult> {
  const { api, repository, now } = deps;
  const startedAt = now();

  // Groups only label the list; a failure here should not block breed data.
  let groupsFailed = false;
  try {
    const groups = await api.fetchGroups();
    if (groups.length > 0) {
      await repository.replaceGroups(groups);
      options.onGroups?.(groups);
    } else {
      groupsFailed = true;
    }
  } catch {
    groupsFailed = true;
  }

  try {
    const result = await api.fetchAllBreeds({ onPage: options.onPage });
    await repository.saveBreeds(result.records, startedAt, result.complete);

    if (result.complete && !groupsFailed) {
      const meta: SyncMeta = { lastSuccessAt: startedAt, lastAttemptAt: startedAt, lastError: null };
      await repository.saveSyncMeta(meta);
      return { status: 'success', meta };
    }

    const error: SyncErrorInfo = {
      kind: 'partial',
      failedPages: result.failedPages.length,
      totalPages: result.totalPages,
    };
    const meta: SyncMeta = { ...options.previousMeta, lastAttemptAt: startedAt, lastError: error };
    await repository.saveSyncMeta(meta);
    return { status: 'partial', meta, error };
  } catch (cause) {
    const error = classifySyncError(cause);
    const meta: SyncMeta = { ...options.previousMeta, lastAttemptAt: startedAt, lastError: error };
    await repository.saveSyncMeta(meta).catch(() => undefined);
    return { status: 'failed', meta, error };
  }
}
