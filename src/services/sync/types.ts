import type { BreedDetail, BreedGroup, BreedSummary } from '@/features/breeds/types';
import type { BreedRecord } from '@/services/api/parsers';

export type SyncErrorKind =
  | 'offline'
  | 'timeout'
  | 'server'
  | 'network'
  | 'invalid'
  | 'partial'
  | 'unknown';

export type SyncErrorInfo = {
  readonly kind: SyncErrorKind;
  readonly failedPages?: number;
  readonly totalPages?: number;
};

export type SyncMeta = {
  /** Last time the *whole* catalogue was refreshed successfully. */
  readonly lastSuccessAt: number | null;
  readonly lastAttemptAt: number | null;
  readonly lastError: SyncErrorInfo | null;
};

export const EMPTY_SYNC_META: SyncMeta = {
  lastSuccessAt: null,
  lastAttemptAt: null,
  lastError: null,
};

export type CatalogSnapshot = {
  readonly summaries: BreedSummary[];
  readonly groups: BreedGroup[];
  readonly meta: SyncMeta;
};

export type StoredDetail = {
  readonly detail: BreedDetail;
  readonly refreshedAt: number;
};

/**
 * Persistence contract used by the sync engine and stores. The SQLite
 * implementation lives in `services/storage`; tests use an in-memory fake.
 */
export type BreedRepository = {
  loadSnapshot(): Promise<CatalogSnapshot>;
  loadDetail(id: string): Promise<StoredDetail | null>;
  replaceGroups(groups: readonly BreedGroup[]): Promise<void>;
  /** Inserts or updates breeds; when `pruneOthers` is true, deletes breeds not in `records`. */
  saveBreeds(records: readonly BreedRecord[], syncedAt: number, pruneOthers: boolean): Promise<void>;
  saveSyncMeta(meta: SyncMeta): Promise<void>;
};
