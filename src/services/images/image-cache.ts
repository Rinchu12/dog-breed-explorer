/**
 * Size-limited, offline image cache backed by the file system + SQLite index.
 *
 * Why not rely on expo-image's own disk cache? Its native caches are not size
 * configurable from JS and expire entries by age (SDWebImage defaults to one
 * week), so thumbnails could silently disappear for a user who stays offline.
 * Owning the cache lets us enforce a byte budget and guarantee offline thumbnails.
 *
 * Tiers (see docs/DECISIONS.md):
 * - thumb  (200×200, ~20 KB): prefetched for every breed after a sync.
 * - medium (450×600, ~60 KB): cached when a breed's gallery is opened.
 * - large  (900×1200, ~200 KB): never persisted; loaded on demand when online.
 */
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { env } from '@/config/env';
import { getDatabase } from '@/services/storage/database';
import { isOneOf, readNumber, readString } from '@/utils/guards';

import {
  IMAGE_VARIANTS,
  fileNameForUrl,
  planEviction,
  totalBytes,
  type CachedImageEntry,
  type ImageVariant,
} from './eviction';

type IndexEntry = CachedImageEntry & { readonly fileName: string };

const ACCESS_FLUSH_DELAY_MS = 3_000;
const DEFAULT_PREFETCH_CONCURRENCY = 3;

class ImageCache {
  /** The file-system cache is native-only; on web, images load from the network. */
  readonly enabled = Platform.OS !== 'web';
  private readonly index = new Map<string, IndexEntry>();
  private readonly inFlight = new Map<string, Promise<string | null>>();
  private readonly touched = new Set<string>();
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private initPromise: Promise<void> | null = null;
  private directory: Directory | null = null;

  constructor(private readonly budgetBytes: number) {}

  /** Loads the index once; drops rows whose file the OS has purged. */
  init(): Promise<void> {
    if (!this.enabled) return Promise.resolve();
    this.initPromise ??= this.loadIndex().catch(() => {
      this.initPromise = null;
    });
    return this.initPromise;
  }

  private async loadIndex(): Promise<void> {
    this.directory = new Directory(Paths.cache, 'breed-images');
    this.directory.create({ intermediates: true, idempotent: true });

    const db = await getDatabase();
    const rows = await db.getAllAsync<unknown>(
      'SELECT url, file_name, variant, bytes, last_access_at FROM image_cache',
    );
    const missing: string[] = [];
    for (const row of rows) {
      const url = readString(row, 'url');
      const fileName = readString(row, 'file_name');
      const variant = readString(row, 'variant');
      if (!url || !fileName || !isOneOf(IMAGE_VARIANTS, variant)) continue;
      if (!new File(this.directory, fileName).exists) {
        missing.push(url);
        continue;
      }
      this.index.set(url, {
        url,
        fileName,
        variant,
        bytes: readNumber(row, 'bytes') ?? 0,
        lastAccessAt: readNumber(row, 'last_access_at') ?? 0,
      });
    }
    for (const url of missing) await db.runAsync('DELETE FROM image_cache WHERE url = ?', url);
  }

  /**
   * Synchronous, side-effect-free lookup that is safe to call during render.
   * Returns a `file://` URI or `null`. Call `touch()` from an effect to record use.
   */
  getLocalUri(url: string | null): string | null {
    if (!url || !this.directory) return null;
    const entry = this.index.get(url);
    return entry ? new File(this.directory, entry.fileName).uri : null;
  }

  /** Downloads `url` into the cache if needed. Resolves to the local URI or `null` on failure. */
  ensure(url: string, variant: ImageVariant): Promise<string | null> {
    if (!this.enabled) return Promise.resolve(null);
    const cached = this.getLocalUri(url);
    if (cached) {
      this.touch(url);
      return Promise.resolve(cached);
    }
    const pending = this.inFlight.get(url);
    if (pending) return pending;

    const task = this.download(url, variant).finally(() => this.inFlight.delete(url));
    this.inFlight.set(url, task);
    return task;
  }

  private async download(url: string, variant: ImageVariant): Promise<string | null> {
    await this.init();
    if (!this.directory) return null;
    const fileName = fileNameForUrl(url, variant);
    const target = new File(this.directory, fileName);
    try {
      const file = await File.downloadFileAsync(url, target, { idempotent: true });
      const entry: IndexEntry = {
        url,
        fileName,
        variant,
        bytes: file.size,
        lastAccessAt: Date.now(),
      };
      const db = await getDatabase();
      await db.runAsync(
        `INSERT OR REPLACE INTO image_cache (url, file_name, variant, bytes, last_access_at)
         VALUES (?, ?, ?, ?, ?)`,
        url,
        fileName,
        variant,
        entry.bytes,
        entry.lastAccessAt,
      );
      this.index.set(url, entry);
      await this.enforceBudget(url);
      return this.index.has(url) ? file.uri : null;
    } catch {
      if (target.exists) target.delete();
      return null;
    }
  }

  /**
   * Prefetches URLs with bounded concurrency. `shouldContinue` lets callers stop
   * early (e.g. the device went offline or the app was backgrounded).
   */
  async prefetch(
    urls: readonly string[],
    variant: ImageVariant,
    shouldContinue: () => boolean = () => true,
  ): Promise<void> {
    if (!this.enabled) return;
    await this.init();
    const queue = urls.filter((url) => !this.index.has(url));
    let cursor = 0;
    const worker = async () => {
      while (cursor < queue.length && shouldContinue()) {
        const url = queue[cursor];
        cursor += 1;
        await this.ensure(url, variant);
      }
    };
    await Promise.all(Array.from({ length: DEFAULT_PREFETCH_CONCURRENCY }, worker));
  }

  get usageBytes(): number {
    return totalBytes([...this.index.values()]);
  }

  private async enforceBudget(protectedUrl: string): Promise<void> {
    const candidates = [...this.index.values()].filter((entry) => entry.url !== protectedUrl);
    const protectedBytes = this.index.get(protectedUrl)?.bytes ?? 0;
    const toEvict = planEviction(candidates, Math.max(0, this.budgetBytes - protectedBytes));
    if (toEvict.length === 0) return;
    const db = await getDatabase();
    for (const url of toEvict) {
      const entry = this.index.get(url);
      if (!entry || !this.directory) continue;
      const file = new File(this.directory, entry.fileName);
      if (file.exists) file.delete();
      this.index.delete(url);
      await db.runAsync('DELETE FROM image_cache WHERE url = ?', url);
    }
  }

  /** Records use for LRU ordering. Writes are batched to avoid a DB write per image. */
  touch(url: string): void {
    const entry = this.index.get(url);
    if (!entry) return;
    this.index.set(url, { ...entry, lastAccessAt: Date.now() });
    this.touched.add(url);
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      void this.flushAccessTimes();
    }, ACCESS_FLUSH_DELAY_MS);
  }

  private async flushAccessTimes(): Promise<void> {
    const urls = [...this.touched];
    this.touched.clear();
    if (urls.length === 0) return;
    try {
      const db = await getDatabase();
      await db.withTransactionAsync(async () => {
        for (const url of urls) {
          const entry = this.index.get(url);
          if (entry) {
            await db.runAsync(
              'UPDATE image_cache SET last_access_at = ? WHERE url = ?',
              entry.lastAccessAt,
              url,
            );
          }
        }
      });
    } catch {
      // Access times are an optimisation for eviction order; losing them is harmless.
    }
  }
}

export const imageCache = new ImageCache(env.imageCacheMaxBytes);
