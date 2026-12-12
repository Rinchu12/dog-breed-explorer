import { parseHttpsUrl, parsePositiveNumber } from '@/config/env';
import { fileNameForUrl, planEviction, type CachedImageEntry } from '@/services/images/eviction';
import { RETRY_AFTER_ERROR_MS, catalogStaleTime, isCatalogStale } from '@/features/breeds/queries/catalog-query';
import { EMPTY_SYNC_META } from '@/services/sync/types';

const KB = 1024;

describe('planEviction', () => {
  const entries: CachedImageEntry[] = [
    { url: 'thumb-old', bytes: 20 * KB, variant: 'thumb', lastAccessAt: 1 },
    { url: 'medium-new', bytes: 60 * KB, variant: 'medium', lastAccessAt: 50 },
    { url: 'medium-old', bytes: 60 * KB, variant: 'medium', lastAccessAt: 10 },
    { url: 'thumb-new', bytes: 20 * KB, variant: 'thumb', lastAccessAt: 99 },
  ];

  it('evicts nothing when under budget', () => {
    expect(planEviction(entries, 1_000 * KB)).toEqual([]);
  });

  it('evicts gallery images (LRU) before thumbnails', () => {
    expect(planEviction(entries, 100 * KB)).toEqual(['medium-old']);
    expect(planEviction(entries, 40 * KB)).toEqual(['medium-old', 'medium-new']);
  });

  it('then evicts the least recently used thumbnails', () => {
    expect(planEviction(entries, 20 * KB)).toEqual(['medium-old', 'medium-new', 'thumb-old']);
  });
});

describe('fileNameForUrl', () => {
  it('is stable, safe and variant-prefixed', () => {
    const name = fileNameForUrl('https://images.dogapi.dog/zpwegcab6hzq?x=../1', 'thumb');
    expect(name).toBe(fileNameForUrl('https://images.dogapi.dog/zpwegcab6hzq?x=../1', 'thumb'));
    expect(name).toMatch(/^thumb-[a-z0-9]+-[a-z0-9]+$/);
    expect(fileNameForUrl('https://a/b', 'medium')).not.toBe(fileNameForUrl('https://a/c', 'medium'));
  });
});

describe('catalogue staleness', () => {
  const NOW = 10_000_000;
  const STALE = 60 * 60 * 1000;

  it('uses the configured stale time when never synced or after a clean sync', () => {
    expect(catalogStaleTime(undefined, STALE)).toBe(STALE);
    expect(catalogStaleTime({ lastSuccessAt: NOW, lastAttemptAt: NOW, lastError: null }, STALE)).toBe(STALE);
  });

  it('retries sooner after a failed or partial sync, but not immediately', () => {
    const failed = { lastSuccessAt: NOW - 1_000, lastAttemptAt: NOW - 1_000, lastError: { kind: 'partial' as const } };
    expect(catalogStaleTime(failed, STALE)).toBe(RETRY_AFTER_ERROR_MS);
    expect(RETRY_AFTER_ERROR_MS).toBeGreaterThan(0);
    expect(RETRY_AFTER_ERROR_MS).toBeLessThan(STALE);
  });

  it('reports staleness from the last complete sync', () => {
    expect(isCatalogStale(EMPTY_SYNC_META, NOW, STALE)).toBe(true);
    expect(isCatalogStale({ ...EMPTY_SYNC_META, lastSuccessAt: NOW }, NOW, STALE)).toBe(false);
    expect(isCatalogStale({ ...EMPTY_SYNC_META, lastSuccessAt: NOW - STALE }, NOW, STALE)).toBe(true);
  });
});

describe('env parsing', () => {
  it('falls back on invalid numbers', () => {
    expect(parsePositiveNumber('25', 50)).toBe(25);
    expect(parsePositiveNumber('-1', 50)).toBe(50);
    expect(parsePositiveNumber('abc', 50)).toBe(50);
    expect(parsePositiveNumber(undefined, 50)).toBe(50);
  });

  it('only accepts https base URLs and strips trailing slashes', () => {
    expect(parseHttpsUrl('https://dogapi.dog/api/v2/', 'x')).toBe('https://dogapi.dog/api/v2');
    expect(parseHttpsUrl('http://insecure.test', 'fallback')).toBe('fallback');
  });
});
