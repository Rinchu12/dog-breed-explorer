import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { Radius, Sizes } from '@/constants/theme';
import type { BreedImage } from '@/features/breeds/types';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/localization';

import { useProgressiveImage } from '../hooks/use-progressive-image';

/** Landscape crop (width / height) so the hero does not push content off-screen. */
const HERO_ASPECT_RATIO = 4 / 3;

type Props = {
  image: BreedImage;
  breedName: string;
};

export function HeroImage({ image, breedName }: Props) {
  const theme = useTheme();
  const { source, placeholder, cachePolicy } = useProgressiveImage(image, false);
  return (
    <View style={[styles.frame, { backgroundColor: theme.imagePlaceholder }]}>
      <Image
        source={source}
        placeholder={placeholder}
        placeholderContentFit="cover"
        cachePolicy={cachePolicy}
        recyclingKey={image.id}
        contentFit="cover"
        transition={150}
        style={styles.image}
        accessibilityLabel={t('detail.heroImageA11y', { breed: breedName })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    aspectRatio: HERO_ASPECT_RATIO,
    maxHeight: Sizes.heroMaxHeight,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  image: {
    flex: 1,
  },
});
