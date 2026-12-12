import { pluralize } from './pluralize';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/**
 * "just now", "5 minutes ago", "2 hours ago", "3 days ago".
 * Implemented by hand rather than with `Intl.RelativeTimeFormat`, which is not
 * available in every Hermes build.
 */
export function formatRelativeTime(timestamp: number, now: number): string {
  const elapsed = Math.max(0, now - timestamp);
  if (elapsed < MINUTE_MS) return 'just now';
  if (elapsed < HOUR_MS) return ago(Math.floor(elapsed / MINUTE_MS), 'minute', 'minutes');
  if (elapsed < DAY_MS) return ago(Math.floor(elapsed / HOUR_MS), 'hour', 'hours');
  return ago(Math.floor(elapsed / DAY_MS), 'day', 'days');
}

function ago(count: number, singular: string, plural: string): string {
  return `${count} ${pluralize(count, singular, plural)} ago`;
}
