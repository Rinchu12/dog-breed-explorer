import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { MinTouchTarget, Radius, Sizes, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { imageCache } from '@/services/images/image-cache';

import { COAT_LABELS, SIZE_BAND_LABELS } from '../labels';
import type { BreedSummary } from '../types';

type Props = {
  breed: BreedSummary;
  onPress: (id: string) => void;
};

function describe(breed: BreedSummary): string[] {
  const parts: string[] = [];
  if (breed.sizeBand) parts.push(SIZE_BAND_LABELS[breed.sizeBand]);
  if (breed.isWireCoat) parts.push('Wire coat');
  else if (breed.coatLength) parts.push(COAT_LABELS[breed.coatLength]);
  if (breed.lifeSpan) parts.push(`${breed.lifeSpan.min}–${breed.lifeSpan.max} yrs`);
  return parts;
}

/**
 * List row. Renders only the slim `BreedSummary` projection: nothing here
 * touches nested detail data, keeping per-row work constant while scrolling.
 */
export function BreedRow({ breed, onPress }: Props) {
  const theme = useTheme();
  const meta = describe(breed);
  // Synchronous lookup: local file when cached (offline-safe), remote otherwise.
  const source = imageCache.getLocalUri(breed.thumbUrl) ?? breed.thumbUrl;
  const a11yLabel = [breed.name, ...meta, breed.hypoallergenic ? 'Hypoallergenic' : null]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      onPress={() => onPress(breed.id)}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityHint="Opens breed details"
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? theme.backgroundSelected : theme.background },
      ]}>
      <Image
        source={source}
        recyclingKey={breed.id}
        cachePolicy="memory-disk"
        contentFit="cover"
        transition={120}
        style={[styles.thumb, { backgroundColor: theme.imagePlaceholder }]}
        accessible={false}
      />
      <View style={styles.text}>
        <ThemedText type="default" numberOfLines={2}>
          {breed.name}
        </ThemedText>
        {meta.length > 0 ? (
          <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
            {meta.join(' · ')}
          </ThemedText>
        ) : null}
        {breed.hypoallergenic ? (
          <ThemedText type="caption" themeColor="success">
            {`✓ ${'Hypoallergenic'}`}
          </ThemedText>
        ) : null}
      </View>
      <ThemedText themeColor="textSecondary" importantForAccessibility="no">
        ›
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    minHeight: MinTouchTarget,
  },
  thumb: {
    width: Sizes.listThumbnail,
    height: Sizes.listThumbnail,
    borderRadius: Radius.md,
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
});
