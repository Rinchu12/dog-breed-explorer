import type { ImageProps } from 'expo-image';
import { PixelRatio, useWindowDimensions } from 'react-native';

import type { BreedImage } from '@/features/breeds/types';
import { useCachedImage } from '@/hooks/use-cached-image';
import { useIsOnline } from '@/hooks/use-is-online';
import { imageCache } from '@/services/images/image-cache';

/** Pixel width of the API's `medium` variant (450×600). */
export const MEDIUM_VARIANT_WIDTH_PX = 450;
/** Upgrade to `large` only when medium would be visibly upscaled by more than this. */
const UPSCALE_TOLERANCE = 1.25;

type ProgressiveSource = {
  readonly source: string | null;
  readonly placeholder: string | null;
  readonly cachePolicy: NonNullable<ImageProps['cachePolicy']>;
};

/**
 * Picks the best image to show right now:
 * 1. cached thumbnail immediately (always available offline after first sync);
 * 2. cached medium once downloaded into the size-limited cache;
 * 3. `large` only for the visible image, when online, on screens dense enough
 *    to need it — held in memory only so it never eats the disk budget.
 */
export function useProgressiveImage(image: BreedImage, allowLarge: boolean): ProgressiveSource {
  const isOnline = useIsOnline();
  const { width } = useWindowDimensions();
  const thumbLocal = imageCache.getLocalUri(image.thumb);
  const mediumLocal = useCachedImage(image.medium, 'medium', isOnline);

  const needsLarge =
    allowLarge && isOnline && width * PixelRatio.get() > MEDIUM_VARIANT_WIDTH_PX * UPSCALE_TOLERANCE;
  const bestCached = mediumLocal ?? thumbLocal;

  if (needsLarge) {
    return { source: image.large, placeholder: bestCached ?? image.thumb, cachePolicy: 'memory' };
  }
  if (!imageCache.enabled) {
    return { source: image.medium, placeholder: image.thumb, cachePolicy: 'memory-disk' };
  }
  // Remote thumb as a last resort; expo-image may still have it in memory.
  return { source: bestCached ?? image.thumb, placeholder: null, cachePolicy: 'memory-disk' };
}
