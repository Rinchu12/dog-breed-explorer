import { useEffect } from 'react';

import { useIsOnline } from '@/hooks/use-is-online';
import { imageCache } from '@/services/images/image-cache';

import { useCatalogQuery } from './use-catalog-query';

/**
 * Keeps the catalogue query observed for the whole app session (so reconnect and
 * foreground refetches happen on any screen) and prefetches every list
 * thumbnail into the offline image cache while online.
 */
export function useThumbnailPrefetch(): void {
  const isOnline = useIsOnline();
  const { catalog } = useCatalogQuery();

  useEffect(() => {
    if (!isOnline || catalog.breedIds.length === 0) return;
    let cancelled = false;
    const thumbs = catalog.breedIds
      .map((id) => catalog.breedsById[id]?.thumbUrl)
      .filter((url): url is string => typeof url === 'string');
    void imageCache.prefetch(thumbs, 'thumb', () => !cancelled);
    return () => {
      cancelled = true;
    };
  }, [catalog, isOnline]);
}
