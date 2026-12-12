import { useEffect, useState } from 'react';

import { breedQueryDeps } from '@/services/catalog-services';
import { imageCache } from '@/services/images/image-cache';

import { seedCatalogFromDisk } from '../queries/catalog-query';

export type BootstrapStatus = 'loading' | 'ready';

/**
 * Seeds the catalogue query from SQLite before any screen mounts, so the first
 * render already has cached data and no screen starts a fetch the seed would
 * make unnecessary. A failed read is non-fatal: the query then fetches.
 */
export function useCatalogBootstrap(): BootstrapStatus {
  const [status, setStatus] = useState<BootstrapStatus>('loading');

  useEffect(() => {
    let active = true;
    void imageCache.init();
    seedCatalogFromDisk(breedQueryDeps)
      .catch(() => undefined)
      .finally(() => {
        if (active) setStatus('ready');
      });
    return () => {
      active = false;
    };
  }, []);

  return status;
}
