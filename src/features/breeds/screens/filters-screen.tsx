import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/common/button';
import { Chip } from '@/components/common/chip';
import { ThemedText } from '@/components/themed-text';
import { BorderWidth, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t, tp } from '@/localization';
import { useFilterStore } from '@/store/filter-store';

import { FilterSection } from '../components/filter-section';
import { useBreedListModel } from '../hooks/use-breed-list-model';
import { useCatalogQuery } from '../hooks/use-catalog-query';
import { COAT_FILTERS, FILTERABLE_TRAITS, SIZE_BANDS } from '../types';
import { HYPOALLERGENIC_OPTIONS, TRAIT_THRESHOLD_OPTIONS } from '../utils/filter-breeds';

function GroupFilters() {
  const { groupsById } = useCatalogQuery().catalog;
  const selected = useFilterStore((s) => s.filters.groupIds);
  const toggleGroup = useFilterStore((s) => s.toggleGroup);
  const groups = Object.values(groupsById).sort((a, b) => a.label.localeCompare(b.label));

  return (
    <FilterSection title={t('filters.group')}>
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
          {t('filters.traits')}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {t('filters.traitsHint')}
        </ThemedText>
      </View>
      {FILTERABLE_TRAITS.map((trait) => (
        <View key={trait} style={styles.traitRow} accessibilityRole="radiogroup">
          <ThemedText type="small">{t(`traits.${trait}`)}</ThemedText>
          <View style={styles.chips}>
            <Chip
              label={t('filters.traitAny')}
              role="radio"
              selected={minimums[trait] === null}
              onPress={() => setTraitMinimum(trait, null)}
            />
            {TRAIT_THRESHOLD_OPTIONS.map((score) => (
              <Chip
                key={score}
                label={t('filters.traitAtLeast', { score })}
                accessibilityLabel={t('filters.traitAtLeastA11y', { score })}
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

        <FilterSection title={t('filters.size')} hint={t('filters.sizeHint')}>
          {SIZE_BANDS.map((band) => (
            <Chip
              key={band}
              label={t(`filters.sizeBand.${band}`)}
              selected={filters.sizeBands.includes(band)}
              onPress={() => toggleSizeBand(band)}
            />
          ))}
        </FilterSection>

        <FilterSection title={t('filters.coat')}>
          {COAT_FILTERS.map((coat) => (
            <Chip
              key={coat}
              label={t(`filters.coatOption.${coat}`)}
              selected={filters.coats.includes(coat)}
              onPress={() => toggleCoat(coat)}
            />
          ))}
        </FilterSection>

        <FilterSection title={t('filters.hypoallergenic')}>
          {HYPOALLERGENIC_OPTIONS.map((option) => (
            <Chip
              key={option}
              label={t(`filters.${option}`)}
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
        <Button label={t('filters.reset')} variant="secondary" onPress={resetFilters} />
        <View style={styles.primaryAction}>
          <Button label={tp('filters.showResults', breedCount)} onPress={() => router.back()} />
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
