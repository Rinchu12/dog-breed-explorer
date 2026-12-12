
import { EmptyState } from './empty-state';

type Props = { onRetry: () => void };

export function ErrorFallback({ onRetry }: Props) {
  return (
    <EmptyState
      title="Something went wrong"
      body="This section failed to display. Your saved data is safe."
      actionLabel="Try again"
      onAction={onRetry}
    />
  );
}
