import { useEffect, useState } from 'react';

import type { ImageVariant } from '@/services/images/eviction';
import { imageCache } from '@/services/images/image-cache';

/**
 * Resolves an image URL to a local file when cached, downloading it into the
 * size-limited cache when `cacheOnline` is true. Returns `null` while pending or
 * when the image is unavailable (e.g. offline and never cached).
 */
export function useCachedImage(url: string | null, variant: ImageVariant, cacheOnline: boolean) {
  const [downloaded, setDownloaded] = useState<{ url: string; uri: string } | null>(null);
  const localUri = imageCache.getLocalUri(url);

  useEffect(() => {
    if (!url) return;
    if (localUri) {
      imageCache.touch(url);
      return;
    }
    if (!cacheOnline) return;
    let active = true;
    imageCache.ensure(url, variant).then((uri) => {
      if (active && uri) setDownloaded({ url, uri });
    });
    return () => {
      active = false;
    };
  }, [url, variant, localUri, cacheOnline]);

  if (localUri) return localUri;
  return downloaded && downloaded.url === url ? downloaded.uri : null;
}
