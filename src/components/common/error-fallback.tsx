import { t } from '@/localization';

import { EmptyState } from './empty-state';

type Props = { onRetry: () => void };

export function ErrorFallback({ onRetry }: Props) {
  return (
    <EmptyState
      title={t('errors.boundaryTitle')}
      body={t('errors.boundaryBody')}
      actionLabel={t('errors.tryAgain')}
      onAction={onRetry}
    />
  );
}
