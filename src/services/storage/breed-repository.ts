/**
 * SQLite-backed implementation of `BreedRepository`.
 *
 * Each breed row stores:
 * - `raw_json`: the untouched API resource, re-parsed on read so persisted data
 *   goes through the same validation as network data (and parser fixes apply
 *   retroactively without a migration);
 * - `summary_json`: the slim list projection, so app start-up never has to parse
 *   ~1.8 MB of nested detail data. If it fails validation it is rebuilt from raw.
 */
import {
  COAT_LENGTHS,
  SIZE_BANDS,
  type BreedGroup,
  type BreedSummary,
  type Range,
} from '@/features/breeds/types';
import { toBreedSummary } from '@/features/breeds/utils/summary';
import { parseBreedResource } from '@/services/api/parsers';
import type {
  BreedRepository,
  CatalogSnapshot,
  StoredDetail,
  SyncErrorInfo,
  SyncMeta,
} from '@/services/sync/types';
import {
  isOneOf,
  isRecord,
  readBoolean,
  readNumber,
  readRecord,
  readString,
  readStringArray,
  safeJsonParse,
} from '@/utils/guards';

import { getDatabase } from './database';

const SYNC_META_KEY = 'catalog_sync_meta';
const SYNC_ERROR_KINDS = [
  'offline',
  'timeout',
  'server',
  'network',
  'invalid',
  'partial',
  'unknown',
] as const;

function readRange(source: unknown, key: string): Range | null {
  const range = readRecord(source, key);
  const min = readNumber(range, 'min');
  const max = readNumber(range, 'max');
  return min !== null && max !== null ? { min, max } : null;
}

function readNullableEnum<T extends string>(source: unknown, key: string, options: readonly T[]) {
  const value = readString(source, key);
  return isOneOf(options, value) ? value : null;
}

/** Validates a persisted summary; returns `null` when it must be rebuilt. */
export function parseStoredSummary(value: unknown): BreedSummary | null {
  const id = readString(value, 'id');
  const name = readString(value, 'name');
  const searchText = readString(value, 'searchText');
  const traits = readRecord(value, 'filterTraits');
  if (!id || !name || !searchText || !traits || !isRecord(value)) return null;
  return {
    id,
    name,
    groupId: readString(value, 'groupId'),
    otherNames: readStringArray(value, 'otherNames'),
    searchText,
    sizeBand: readNullableEnum(value, 'sizeBand', SIZE_BANDS),
    coatLength: readNullableEnum(value, 'coatLength', COAT_LENGTHS),
    isWireCoat: readBoolean(value, 'isWireCoat') ?? false,
    hypoallergenic: readBoolean(value, 'hypoallergenic'),
    lifeSpan: readRange(value, 'lifeSpan'),
    filterTraits: {
      good_with_children: readNumber(traits, 'good_with_children'),
      good_with_dogs: readNumber(traits, 'good_with_dogs'),
      good_with_strangers: readNumber(traits, 'good_with_strangers'),
    },
    thumbUrl: readString(value, 'thumbUrl'),
  };
}

function parseSyncMeta(value: unknown): SyncMeta {
  const error = readRecord(value, 'lastError');
  const kind = readString(error, 'kind');
  const lastError: SyncErrorInfo | null = isOneOf(SYNC_ERROR_KINDS, kind)
    ? {
        kind,
        failedPages: readNumber(error, 'failedPages') ?? undefined,
        totalPages: readNumber(error, 'totalPages') ?? undefined,
      }
    : null;
  return {
    lastSuccessAt: readNumber(value, 'lastSuccessAt'),
    lastAttemptAt: readNumber(value, 'lastAttemptAt'),
    lastError,
  };
}

async function loadDetail(id: string): Promise<StoredDetail | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<unknown>('SELECT raw_json, synced_at FROM breeds WHERE id = ?', id);
  const rawJson = readString(row, 'raw_json');
  const detail = rawJson ? parseBreedResource(safeJsonParse(rawJson)) : null;
  if (!detail) return null;
  return { detail, refreshedAt: readNumber(row, 'synced_at') ?? 0 };
}

export function createSqliteBreedRepository(): BreedRepository {
  return {
    async loadSnapshot(): Promise<CatalogSnapshot> {
      const db = await getDatabase();
      const [groupRows, breedRows, metaRow] = await Promise.all([
        db.getAllAsync<unknown>('SELECT id, name, label FROM breed_groups'),
        db.getAllAsync<unknown>('SELECT id, summary_json FROM breeds ORDER BY name COLLATE NOCASE'),
        db.getFirstAsync<unknown>('SELECT value FROM sync_state WHERE key = ?', SYNC_META_KEY),
      ]);

      const groups: BreedGroup[] = [];
      for (const row of groupRows) {
        const id = readString(row, 'id');
        const name = readString(row, 'name');
        const label = readString(row, 'label');
        if (id && name && label) groups.push({ id, name, label });
      }

      const summaries: BreedSummary[] = [];
      for (const row of breedRows) {
        const summary = parseStoredSummary(safeJsonParse(readString(row, 'summary_json') ?? ''));
        if (summary) {
          summaries.push(summary);
          continue;
        }
        // Self-heal a corrupt or outdated summary from the raw resource.
        const id = readString(row, 'id');
        const stored = id ? await loadDetail(id) : null;
        if (stored) summaries.push(toBreedSummary(stored.detail));
      }

      const metaJson = readString(metaRow, 'value');
      return {
        groups,
        summaries,
        meta: parseSyncMeta(metaJson ? safeJsonParse(metaJson) : null),
      };
    },

    loadDetail,

    async replaceGroups(groups) {
      const db = await getDatabase();
      await db.withTransactionAsync(async () => {
        await db.runAsync('DELETE FROM breed_groups');
        for (const group of groups) {
          await db.runAsync(
            'INSERT INTO breed_groups (id, name, label) VALUES (?, ?, ?)',
            group.id,
            group.name,
            group.label,
          );
        }
      });
    },

    async saveBreeds(records, syncedAt, pruneOthers) {
      const db = await getDatabase();
      await db.withTransactionAsync(async () => {
        const statement = await db.prepareAsync(
          `INSERT INTO breeds (id, name, group_id, summary_json, raw_json, synced_at)
           VALUES ($id, $name, $groupId, $summary, $raw, $syncedAt)
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             group_id = excluded.group_id,
             summary_json = excluded.summary_json,
             raw_json = excluded.raw_json,
             synced_at = excluded.synced_at`,
        );
        try {
          for (const { detail, raw } of records) {
            await statement.executeAsync({
              $id: detail.id,
              $name: detail.name,
              $groupId: detail.groupId,
              $summary: JSON.stringify(toBreedSummary(detail)),
              $raw: JSON.stringify(raw),
              $syncedAt: syncedAt,
            });
          }
        } finally {
          await statement.finalizeAsync();
        }
        if (pruneOthers && records.length > 0) {
          // Only a complete sync may delete: a partial one must never drop cached breeds.
          await db.runAsync('DELETE FROM breeds WHERE synced_at < ?', syncedAt);
        }
      });
    },

    async saveSyncMeta(meta) {
      const db = await getDatabase();
      await db.runAsync(
        'INSERT OR REPLACE INTO sync_state (key, value) VALUES (?, ?)',
        SYNC_META_KEY,
        JSON.stringify(meta),
      );
    },
  };
}
