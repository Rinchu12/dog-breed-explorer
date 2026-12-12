import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/common/button';
import { Chip } from '@/components/common/chip';
import { ThemedText } from '@/components/themed-text';
import { BorderWidth, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { pluralize } from '@/utils/pluralize';
import { useFilterStore } from '@/store/filter-store';

import { FilterSection } from '../components/filter-section';
import { useBreedListModel } from '../hooks/use-breed-list-model';
import { useCatalogQuery } from '../hooks/use-catalog-query';
import { TRAIT_LABELS } from '../labels';
import {
  COAT_FILTERS,
  FILTERABLE_TRAITS,
  SIZE_BANDS,
  TRAIT_SCORE_MAX,
  type CoatFilter,
  type SizeBand,
} from '../types';
import {
  HYPOALLERGENIC_OPTIONS,
  TRAIT_THRESHOLD_OPTIONS,
  type HypoallergenicOption,
} from '../utils/filter-breeds';

const SIZE_BAND_FILTER_LABELS: Readonly<Record<SizeBand, string>> = {
  small: 'Small · under 10 kg',
  medium: 'Medium · 10–25 kg',
  large: 'Large · 25–45 kg',
  giant: 'Giant · 45 kg+',
};

const COAT_FILTER_LABELS: Readonly<Record<CoatFilter, string>> = {
  short: 'Short',
  medium: 'Medium',
  long: 'Long',
  wire: 'Wire',
  hairless: 'Hairless',
};

const HYPOALLERGENIC_LABELS: Readonly<Record<HypoallergenicOption, string>> = {
  yes: 'Yes',
  no: 'No',
};

function GroupFilters() {
  const { groupsById } = useCatalogQuery().catalog;
  const selected = useFilterStore((s) => s.filters.groupIds);
  const toggleGroup = useFilterStore((s) => s.toggleGroup);
  const groups = Object.values(groupsById).sort((a, b) => a.label.localeCompare(b.label));

  return (
    <FilterSection title="Breed group">
      {groups.map((group) => (
        <Chip
          key={group.id}
          label={group.label}
          selected={selected.includes(group.id)}
          onPress={() => toggleGroup(group.id)}
        />
      ))}
    </FilterSection>
  );
}

function TraitFilters() {
  const minimums = useFilterStore((s) => s.filters.traitMinimums);
  const setTraitMinimum = useFilterStore((s) => s.setTraitMinimum);

  return (
    <View style={styles.traits}>
      <View>
        <ThemedText type="smallBold" accessibilityRole="header">
          Minimum trait score
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          Only show breeds scoring at least this much (out of 5)
        </ThemedText>
      </View>
      {FILTERABLE_TRAITS.map((trait) => (
        <View key={trait} style={styles.traitRow} accessibilityRole="radiogroup">
          <ThemedText type="small">{TRAIT_LABELS[trait]}</ThemedText>
          <View style={styles.chips}>
            <Chip
              label="Any"
              role="radio"
              selected={minimums[trait] === null}
              onPress={() => setTraitMinimum(trait, null)}
            />
            {TRAIT_THRESHOLD_OPTIONS.map((score) => (
              <Chip
                key={score}
                label={`${score}+`}
                accessibilityLabel={`At least ${score} out of ${TRAIT_SCORE_MAX}`}
                role="radio"
                selected={minimums[trait] === score}
                onPress={() => setTraitMinimum(trait, score)}
              />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

export function FiltersScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const filters = useFilterStore((s) => s.filters);
  const toggleSizeBand = useFilterStore((s) => s.toggleSizeBand);
  const toggleCoat = useFilterStore((s) => s.toggleCoat);
  const toggleHypoallergenic = useFilterStore((s) => s.toggleHypoallergenic);
  const resetFilters = useFilterStore((s) => s.resetFilters);
  const { breedCount } = useBreedListModel();

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <GroupFilters />

        <FilterSection title="Size" hint="Based on average adult weight">
          {SIZE_BANDS.map((band) => (
            <Chip
              key={band}
              label={SIZE_BAND_FILTER_LABELS[band]}
              selected={filters.sizeBands.includes(band)}
              onPress={() => toggleSizeBand(band)}
            />
          ))}
        </FilterSection>

        <FilterSection title="Coat">
          {COAT_FILTERS.map((coat) => (
            <Chip
              key={coat}
              label={COAT_FILTER_LABELS[coat]}
              selected={filters.coats.includes(coat)}
              onPress={() => toggleCoat(coat)}
            />
          ))}
        </FilterSection>

        <FilterSection title="Hypoallergenic">
          {HYPOALLERGENIC_OPTIONS.map((option) => (
            <Chip
              key={option}
              label={HYPOALLERGENIC_LABELS[option]}
              selected={filters.hypoallergenic.includes(option)}
              onPress={() => toggleHypoallergenic(option)}
            />
          ))}
        </FilterSection>

        <TraitFilters />
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            borderTopColor: theme.border,
            paddingBottom: insets.bottom + Spacing.two,
            backgroundColor: theme.background,
          },
        ]}>
        <Button label="Reset" variant="secondary" onPress={resetFilters} />
        <View style={styles.primaryAction}>
          <Button label={`Show ${breedCount} ${pluralize(breedCount, 'breed', 'breeds')}`} onPress={() => router.back()} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  traits: {
    gap: Spacing.three,
  },
  traitRow: {
    gap: Spacing.one,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  footer: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    borderTopWidth: BorderWidth.hairline,
  },
  primaryAction: {
    flex: 1,
  },
});
