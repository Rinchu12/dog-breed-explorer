import type { SyncErrorInfo } from '@/services/sync/types';

/** User-facing text for a sync error. Never exposes raw server messages. */
export function syncErrorMessage(error: SyncErrorInfo): string {
  switch (error.kind) {
    case 'partial':
      return `Some breeds couldn't be refreshed (${error.failedPages ?? 0} of ${error.totalPages ?? 0} pages). Showing saved data.`;
    case 'offline':
      return "You're offline. Showing saved data.";
    case 'timeout':
      return 'The breed service took too long to respond. Showing saved data.';
    case 'server':
      return 'The breed service is having trouble. Showing saved data.';
    case 'network':
      return "Couldn't reach the breed service. Showing saved data.";
    case 'invalid':
      return 'The breed service sent data we could not read. Showing saved data.';
    case 'unknown':
      return 'Sync failed. Showing saved data.';
  }
}
