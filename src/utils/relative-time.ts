import { t, tp } from '@/localization';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/**
 * "just now", "5 minutes ago", "2 hours ago", "3 days ago".
 * Implemented with resources rather than `Intl.RelativeTimeFormat`, which is not
 * available in every Hermes build.
 */
export function formatRelativeTime(timestamp: number, now: number): string {
  const elapsed = Math.max(0, now - timestamp);
  if (elapsed < MINUTE_MS) return t('relativeTime.justNow');
  if (elapsed < HOUR_MS) return tp('relativeTime.minutes', Math.floor(elapsed / MINUTE_MS));
  if (elapsed < DAY_MS) return tp('relativeTime.hours', Math.floor(elapsed / HOUR_MS));
  return tp('relativeTime.days', Math.floor(elapsed / DAY_MS));
}
