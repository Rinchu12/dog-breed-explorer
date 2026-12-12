import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/common/chip';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { BreedDetail, Range } from '@/features/breeds/types';

import { FactList } from './fact-list';
import { HeroImage } from './hero-image';

const KENNEL_CLUBS: Readonly<Record<string, string>> = {
  AKC: 'American Kennel Club',
  FCI: 'Fédération Cynologique Internationale',
  UKC: 'United Kennel Club',
  KC: 'The Kennel Club (UK)',
  CKC: 'Canadian Kennel Club',
  ANKC: 'Australian National Kennel Council',
  NZKC: 'Dogs New Zealand',
};

function formatRange(range: Range | null, unit: string): string | null {
  if (!range) return null;
  return `${range.min}–${range.max} ${unit}`;
}

function kennelClubLabel(code: string): string {
  const fullName = Object.hasOwn(KENNEL_CLUBS, code) ? KENNEL_CLUBS[code] : null;
  return fullName ? `${code} · ${fullName}` : code;
}

type Props = { detail: BreedDetail };

export function OverviewTab({ detail }: Props) {
  const coatParts = [detail.coat.length, detail.coat.type].filter(
    (part, index, all): part is string => part !== null && all.indexOf(part) === index,
  );

  return (
    <View style={styles.container}>
      {detail.images[0] ? <HeroImage image={detail.images[0]} breedName={detail.name} /> : null}

      {detail.description ? (
        <View style={styles.section}>
          <ThemedText type="heading" accessibilityRole="header">
            About
          </ThemedText>
          <ThemedText>{detail.description}</ThemedText>
        </View>
      ) : null}

      <View style={styles.section}>
        <ThemedText type="heading" accessibilityRole="header">
          Life span
        </ThemedText>
        <ThemedText>
          {formatRange(detail.lifeSpan, 'years') ?? 'Not available'}
        </ThemedText>
      </View>

      <FactList
        title="Weight"
        facts={[
          { label: 'Male', value: formatRange(detail.weightKg.male, 'kg') },
          { label: 'Female', value: formatRange(detail.weightKg.female, 'kg') },
        ]}
      />

      <FactList
        title="Height"
        facts={[
          { label: 'Male', value: formatRange(detail.heightCm.male, 'cm') },
          { label: 'Female', value: formatRange(detail.heightCm.female, 'cm') },
        ]}
      />

      <FactList
        title="Origin"
        facts={[
          { label: 'Era', value: detail.origin.era },
          { label: 'Region', value: detail.origin.region },
          { label: 'Country', value: detail.origin.country },
        ]}
      />

      <FactList
        title="Coat"
        facts={[
          { label: 'Coat', value: coatParts.length > 0 ? coatParts.join(' · ') : null },
          {
            label: 'Colours',
            value: detail.coat.colors.length > 0 ? detail.coat.colors.join(', ') : null,
          },
        ]}
      />

      <View style={styles.section}>
        <ThemedText type="heading" accessibilityRole="header">
          Other names
        </ThemedText>
        {detail.otherNames.length > 0 ? (
          <View style={styles.tags}>
            {detail.otherNames.map((name) => (
              <Chip key={name} label={name} />
            ))}
          </View>
        ) : (
          <ThemedText themeColor="textSecondary">{'None listed'}</ThemedText>
        )}
      </View>

      <View style={styles.section}>
        <ThemedText type="heading" accessibilityRole="header">
          Recognized by
        </ThemedText>
        {detail.recognizedBy.length > 0 ? (
          detail.recognizedBy.map((code) => (
            <ThemedText key={code} type="small">
              {`• ${kennelClubLabel(code)}`}
            </ThemedText>
          ))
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
    gap: Spacing.two,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});
