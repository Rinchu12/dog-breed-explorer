import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { MinTouchTarget, Radius, Sizes, Spacing } from '@/constants/theme';
import type { BreedDetail, BreedImage } from '@/features/breeds/types';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/localization';

import { useProgressiveImage } from '../hooks/use-progressive-image';
import { ImageAttribution } from './image-attribution';

type PageProps = {
  image: BreedImage;
  isActive: boolean;
  width: number;
  height: number;
  label: string;
};

function GalleryPage({ image, isActive, width, height, label }: PageProps) {
  const theme = useTheme();
  // Only the visible page may upgrade to the large variant.
  const { source, placeholder, cachePolicy } = useProgressiveImage(image, isActive);
  return (
    <View style={{ width, height }}>
      <Image
        source={source}
        placeholder={placeholder}
        placeholderContentFit="contain"
        cachePolicy={cachePolicy}
        recyclingKey={image.id}
        contentFit="contain"
        transition={150}
        style={[styles.image, { backgroundColor: theme.imagePlaceholder }]}
        accessibilityLabel={label}
      />
    </View>
  );
}

function NavButton({ label, glyph, disabled, onPress }: { label: string; glyph: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.navButton, disabled && styles.disabled]}>
      <ThemedText type="heading">{glyph}</ThemedText>
    </Pressable>
  );
}

type Props = {
  detail: BreedDetail;
  /** Width available for the pager (screen width minus horizontal padding). */
  width: number;
};

export function GalleryTab({ detail, width }: Props) {
  const { height: windowHeight } = useWindowDimensions();
  const listRef = useRef<FlatList<BreedImage>>(null);
  const [index, setIndex] = useState(0);
  const images = detail.images;
  const pageHeight = Math.round(windowHeight * Sizes.galleryHeightRatio);

  if (images.length === 0) {
    return <ThemedText themeColor="textSecondary">{t('detail.noImages')}</ThemedText>;
  }

  const current = images[Math.min(index, images.length - 1)];
  const goTo = (next: number) => {
    const clamped = Math.max(0, Math.min(images.length - 1, next));
    listRef.current?.scrollToIndex({ index: clamped, animated: true });
    setIndex(clamped);
  };
  const onMomentumEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width > 0) setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
  };

  return (
    <View style={styles.container}>
      <View style={[styles.pager, { width, height: pageHeight }]}>
        <FlatList
          ref={listRef}
          data={images}
          keyExtractor={(image) => image.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onMomentumEnd}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          initialNumToRender={1}
          windowSize={3}
          renderItem={({ item, index: i }) => (
            <GalleryPage
              image={item}
              isActive={i === index}
              width={width}
              height={pageHeight}
              label={t('detail.galleryImageA11y', {
                current: i + 1,
                total: images.length,
                breed: detail.name,
              })}
            />
          )}
        />
      </View>

      <View style={styles.controls}>
        <NavButton label={t('detail.previousPhoto')} glyph="‹" disabled={index === 0} onPress={() => goTo(index - 1)} />
        <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
          {t('detail.galleryCounter', { current: index + 1, total: images.length })}
        </ThemedText>
        <NavButton
          label={t('detail.nextPhoto')}
          glyph="›"
          disabled={index >= images.length - 1}
          onPress={() => goTo(index + 1)}
        />
      </View>

      <ImageAttribution attribution={current.attribution} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  pager: {
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  image: {
    flex: 1,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navButton: {
    minWidth: MinTouchTarget,
    minHeight: MinTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.3,
  },
});
