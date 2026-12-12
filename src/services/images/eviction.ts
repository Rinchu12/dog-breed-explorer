/**
 * Pure eviction planning for the size-limited image cache.
 *
 * Policy: gallery images (`medium`) are evicted before list thumbnails, and
 * within each tier the least-recently-used go first. Thumbnails are small
 * (~20 KB × 283 ≈ 6 MB) and are what makes the list usable offline, so they are
 * the last thing to go.
 */

export const IMAGE_VARIANTS = ['thumb', 'medium'] as const;
export type ImageVariant = (typeof IMAGE_VARIANTS)[number];

export type CachedImageEntry = {
  readonly url: string;
  readonly bytes: number;
  readonly variant: ImageVariant;
  readonly lastAccessAt: number;
};

const EVICTION_PRIORITY: Record<ImageVariant, number> = { medium: 0, thumb: 1 };

export function totalBytes(entries: readonly CachedImageEntry[]): number {
  return entries.reduce((sum, entry) => sum + entry.bytes, 0);
}

/** Returns the URLs to delete so that the remaining total fits in `budgetBytes`. */
export function planEviction(entries: readonly CachedImageEntry[], budgetBytes: number): string[] {
  let total = totalBytes(entries);
  if (total <= budgetBytes) return [];

  const ordered = [...entries].sort(
    (a, b) =>
      EVICTION_PRIORITY[a.variant] - EVICTION_PRIORITY[b.variant] || a.lastAccessAt - b.lastAccessAt,
  );
  const evicted: string[] = [];
  for (const entry of ordered) {
    if (total <= budgetBytes) break;
    evicted.push(entry.url);
    total -= entry.bytes;
  }
  return evicted;
}

/** Stable, filesystem-safe file name for an image URL. */
export function fileNameForUrl(url: string, variant: ImageVariant): string {
  let hash = 5381;
  for (let i = 0; i < url.length; i += 1) {
    hash = ((hash << 5) + hash + url.charCodeAt(i)) >>> 0;
  }
  const lastSegment = url.split('/').pop()?.replace(/[^a-z0-9]/gi, '').slice(0, 40) ?? '';
  return `${variant}-${lastSegment}-${hash.toString(36)}`;
}
