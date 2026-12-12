import { useQuery } from '@tanstack/react-query';

import type { BreedDetail } from '@/features/breeds/types';
import { useIsOnline } from '@/hooks/use-is-online';
import { breedQueryDeps } from '@/services/catalog-services';

import {
  localBreedDetailQueryOptions,
  refreshBreedDetailQueryOptions,
} from '../queries/breed-detail-queries';

export type BreedDetailState =
  | { readonly status: 'loading' }
  | { readonly status: 'not-found' }
  | { readonly status: 'ready'; readonly detail: BreedDetail; readonly refreshing: boolean };

/**
 * Shows the locally stored breed immediately (offline-safe) and refreshes it from
 * the API in the background when stale. A breed missing locally is looked up on
 * the API before "not found" is shown.
 */
export function useBreedDetail(id: string): BreedDetailState {
  const isOnline = useIsOnline();
  const local = useQuery(localBreedDetailQueryOptions(breedQueryDeps, id));
  const refresh = useQuery({
    ...refreshBreedDetailQueryOptions(breedQueryDeps, id),
    // Decide freshness only after the local copy is known.
    enabled: local.isSuccess,
  });

  if (local.data) {
    return { status: 'ready', detail: local.data.detail, refreshing: refresh.isFetching };
  }
  if (local.isPending || refresh.isFetching) return { status: 'loading' };
  // Not stored locally: when online, wait for the API lookup before giving up.
  if (isOnline && refresh.isPending) return { status: 'loading' };
  return { status: 'not-found' };
}
