import { t } from '@/localization';
import type { SyncErrorInfo } from '@/services/sync/types';

/** User-facing, localized text for a sync error. Never exposes raw server messages. */
export function syncErrorMessage(error: SyncErrorInfo): string {
  switch (error.kind) {
    case 'partial':
      return t('sync.errorPartial', {
        failed: error.failedPages ?? 0,
        total: error.totalPages ?? 0,
      });
    case 'offline':
      return t('sync.errorOffline');
    case 'timeout':
      return t('sync.errorTimeout');
    case 'server':
      return t('sync.errorServer');
    case 'network':
      return t('sync.errorNetwork');
    case 'invalid':
      return t('sync.errorInvalid');
    case 'unknown':
      return t('sync.errorUnknown');
  }
}
