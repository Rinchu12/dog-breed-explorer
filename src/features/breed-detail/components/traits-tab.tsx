import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/common/chip';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { EXERCISE_LABEL, TRAIT_LABELS } from '@/features/breeds/labels';
import { SCORED_TRAIT_KEYS, TRAIT_SCORE_MAX, type BreedDetail } from '@/features/breeds/types';

import { TraitScale } from './trait-scale';

/** Exercise is in minutes; this is the top of its bar (the API's maximum is 120). */
export const EXERCISE_SCALE_MAX_MINUTES = 120;

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

type Props = { detail: BreedDetail };

export function TraitsTab({ detail }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.section}>
        <ThemedText type="heading" accessibilityRole="header">
          Trait scores
        </ThemedText>
        {SCORED_TRAIT_KEYS.map((key) => {
          const score = detail.traits[key];
          return (
            <TraitScale
              key={key}
              label={TRAIT_LABELS[key]}
              value={score}
              max={TRAIT_SCORE_MAX}
              valueText={score === null ? null : `${score} out of ${TRAIT_SCORE_MAX}`}
            />
          );
        })}
        <TraitScale
          label={EXERCISE_LABEL}
          value={detail.exerciseMinutes}
          max={EXERCISE_SCALE_MAX_MINUTES}
          segments={1}
          valueText={
            detail.exerciseMinutes === null
              ? null
              : `${detail.exerciseMinutes} min per day`
          }
        />
      </View>

      <View style={styles.section}>
        <ThemedText type="heading" accessibilityRole="header">
          Temperament
        </ThemedText>
        {detail.temperament.length > 0 ? (
          <View style={styles.tags}>
            {detail.temperament.map((tag) => (
              <Chip key={tag} label={capitalize(tag)} />
            ))}
          </View>
        ) : (
          <ThemedText themeColor="textSecondary">{'None listed'}</ThemedText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.four,
  },
  section: {
    gap: Spacing.three,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});
