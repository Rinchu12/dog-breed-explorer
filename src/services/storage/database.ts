/**
 * SQLite connection and schema migrations (tracked with `PRAGMA user_version`).
 * See docs/ARCHITECTURE.md for the schema rationale.
 */
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

const DATABASE_NAME = 'dog-breeds.db';

type Migration = { readonly version: number; readonly sql: string };

const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    sql: `
      CREATE TABLE IF NOT EXISTS breed_groups (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        label TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS breeds (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        group_id TEXT,
        summary_json TEXT NOT NULL,
        raw_json TEXT NOT NULL,
        synced_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_breeds_group_name ON breeds (group_id, name);
      CREATE TABLE IF NOT EXISTS sync_state (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS image_cache (
        url TEXT PRIMARY KEY NOT NULL,
        file_name TEXT NOT NULL,
        variant TEXT NOT NULL,
        bytes INTEGER NOT NULL,
        last_access_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_image_cache_lru ON image_cache (variant, last_access_at);
    `,
  },
];

export const LATEST_SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

async function migrate(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = typeof row?.user_version === 'number' ? row.user_version : 0;
  for (const migration of MIGRATIONS) {
    if (migration.version <= current) continue;
    await db.withTransactionAsync(async () => {
      await db.execAsync(migration.sql);
      await db.execAsync(`PRAGMA user_version = ${migration.version}`);
    });
  }
}

let databasePromise: Promise<SQLiteDatabase> | null = null;

/** Lazily opens and migrates the shared database connection. */
export function getDatabase(): Promise<SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = (async () => {
      const db = await openDatabaseAsync(DATABASE_NAME);
      await migrate(db);
      return db;
    })();
    // Allow a later call to retry if opening failed (e.g. transient I/O error).
    databasePromise.catch(() => {
      databasePromise = null;
    });
  }
  return databasePromise;
}
