                                                                                                                                                    /**
 * Runtime configuration read from public Expo environment variables.
 *
 * Only non-secret configuration belongs here: everything prefixed with
 * `EXPO_PUBLIC_` is inlined into the JS bundle and can be extracted from the app.
 * Each variable must be accessed with a static `process.env.EXPO_PUBLIC_*`
 * expression so Expo can inline it at build time.
 */

const MINUTE_MS = 60_000;
const BYTES_PER_MB = 1024 * 1024;

const DEFAULTS = {
  dogApiBaseUrl: 'https://dogapi.dog/api/v2',
  imageCacheMaxMb: 50,
  syncStaleAfterMinutes: 360,
  requestTimeoutMs: 15_000,
} as const;

export function parsePositiveNumber(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function parseHttpsUrl(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim().replace(/\/+$/, '');
  // Production traffic must use TLS; reject anything else rather than silently downgrade.
  return /^https:\/\/[^\s]+$/i.test(trimmed) ? trimmed : fallback;
}

export const env = {
  dogApiBaseUrl: parseHttpsUrl(process.env.EXPO_PUBLIC_DOG_API_BASE_URL, DEFAULTS.dogApiBaseUrl),
  imageCacheMaxBytes:
    parsePositiveNumber(process.env.EXPO_PUBLIC_IMAGE_CACHE_MAX_MB, DEFAULTS.imageCacheMaxMb) *
    BYTES_PER_MB,
  syncStaleAfterMs:
    parsePositiveNumber(
      process.env.EXPO_PUBLIC_SYNC_STALE_AFTER_MINUTES,
      DEFAULTS.syncStaleAfterMinutes,
    ) * MINUTE_MS,
  requestTimeoutMs: parsePositiveNumber(
    process.env.EXPO_PUBLIC_REQUEST_TIMEOUT_MS,
    DEFAULTS.requestTimeoutMs,
  ),
} as const;
