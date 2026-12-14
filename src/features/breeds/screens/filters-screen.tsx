import { router } from 'expo-router';
import { Animated, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/common/button';
import { Chip } from '@/components/common/chip';
import { ThemedText } from '@/components/themed-text';
import {
  BorderWidth,
  MaxContentWidth,
  MinTouchTarget,
  Radius,
  Shadows,
  Sizes,
  Spacing,
} from '@/constants/theme';
import { useSheetTransition } from '@/hooks/use-sheet-transition';
import { useTheme } from '@/hooks/use-theme';
import { pluralize } from '@/utils/pluralize';

import { FilterSection } from '../components/filter-section';
import { useFilteredBreedCount } from '../hooks/use-breed-list-model';
import { useCatalogQuery } from '../hooks/use-catalog-query';
import { useFilterDraft } from '../hooks/use-filter-draft';
import { TRAIT_LABELS } from '../labels';
import {
  COAT_FILTERS,
  FILTERABLE_TRAITS,
  SIZE_BANDS,
  TRAIT_SCORE_MAX,
  type CoatFilter,
  type FilterableTrait,
  type SizeBand,
} from '../types';
import {
  HYPOALLERGENIC_OPTIONS,
  TRAIT_THRESHOLD_OPTIONS,
  type BreedFilters,
  type HypoallergenicOption,
} from '../utils/filter-breeds';

/** Module-level so `useSheetTransition` gets a stable callback. */
const goBack = () => router.back();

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

type GroupFiltersProps = {
  readonly selected: readonly string[];
  readonly onToggle: (groupId: string) => void;
};

function GroupFilters({ selected, onToggle }: GroupFiltersProps) {
  const { groupsById } = useCatalogQuery().catalog;
  const groups = Object.values(groupsById).sort((a, b) => a.label.localeCompare(b.label));

  return (
    <FilterSection title="Breed group">
      {groups.map((group) => (
        <Chip
          key={group.id}
          label={group.label}
          selected={selected.includes(group.id)}
          onPress={() => onToggle(group.id)}
        />
      ))}
    </FilterSection>
  );
}

type TraitFiltersProps = {
  readonly minimums: BreedFilters['traitMinimums'];
  readonly onChange: (trait: FilterableTrait, minimum: number | null) => void;
};

function TraitFilters({ minimums, onChange }: TraitFiltersProps) {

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
              onPress={() => onChange(trait, null)}
            />
            {TRAIT_THRESHOLD_OPTIONS.map((score) => (
              <Chip
                key={score}
                label={`${score}+`}
                accessibilityLabel={`At least ${score} out of ${TRAIT_SCORE_MAX}`}
                role="radio"
                selected={minimums[trait] === score}
                onPress={() => onChange(trait, score)}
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
  // Edits stay local until "Show" applies them; Cancel, backdrop and Android back discard them.
  const { draft, toggleGroup, toggleSizeBand, toggleCoat, toggleHypoallergenic, setTraitMinimum, reset, apply, toggleSort } =
    useFilterDraft();
  const breedCount = useFilteredBreedCount(draft);
  const { height } = useWindowDimensions();
  // Slides up on open; every close path (Cancel, Show, backdrop, Android back) slides down first.
  const { backdropOpacity, sheetTranslateY, close } = useSheetTransition(goBack);
  const applyAndClose = () => {
    apply();
    close();
  };

  return (
    <View style={styles.overlay}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: theme.backdrop, opacity: backdropOpacity },
        ]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Close filters"
          accessibilityHint="Discards changes"
        />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.sheet,
          {
            backgroundColor: theme.background,
            // Tall, but never under the status bar / notch, and a strip of backdrop stays tappable.
            maxHeight: Math.min(
              height * Sizes.sheetMaxHeightRatio,
              height - insets.top - Spacing.three,
            ),
            boxShadow: [{ ...Shadows.sheet, color: theme.shadow }],
            transform: [{ translateY: sheetTranslateY }],
          },
        ]}
      >
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <ThemedText type="heading" accessibilityRole="header">
            Filters
          </ThemedText>
          <Pressable
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            accessibilityHint="Closes filters without applying changes"
            hitSlop={Spacing.two}
            style={styles.closeButton}
          >
            <ThemedText type="smallBold" themeColor="primary">
              Cancel
            </ThemedText>
          </Pressable>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
        >
          <GroupFilters selected={draft.groupIds} onToggle={toggleGroup} />

          <FilterSection title="Size" hint="Based on average adult weight">
            {SIZE_BANDS.map((band) => (
              <Chip
                key={band}
                label={SIZE_BAND_FILTER_LABELS[band]}
                selected={draft.sizeBands.includes(band)}
                onPress={() => toggleSizeBand(band)}
              />
            ))}
          </FilterSection>

          <FilterSection title="Coat">
            {COAT_FILTERS.map((coat) => (
              <Chip
                key={coat}
                label={COAT_FILTER_LABELS[coat]}
                selected={draft.coats.includes(coat)}
                onPress={() => toggleCoat(coat)}
              />
            ))}
          </FilterSection>

          <FilterSection title="Hypoallergenic">
            {HYPOALLERGENIC_OPTIONS.map((option) => (
              <Chip
                key={option}
                label={HYPOALLERGENIC_LABELS[option]}
                selected={draft.hypoallergenic.includes(option)}
                onPress={() => toggleHypoallergenic(option)}
              />
            ))}
          </FilterSection>

          <FilterSection title="Sort">
            {[true, false].map((option) => (
              <Chip
                key={String(option)}
                label={option ? 'a-z' : 'z-a'}
                selected={draft.sortInAsc === option}
                onPress={() => toggleSort(option)}
              />
            ))}
          </FilterSection>

          <TraitFilters
            minimums={draft.traitMinimums}
            onChange={setTraitMinimum}
          />
        </ScrollView>

        <View
          style={[
            styles.footer,
            {
              borderTopColor: theme.border,
              paddingBottom: insets.bottom + Spacing.two,
              backgroundColor: theme.background,
            },
          ]}
        >
          <Button label="Reset" variant="secondary" onPress={reset} />
          <View style={styles.primaryAction}>
            <Button
              label={`Show ${breedCount} ${pluralize(breedCount, "breed", "breeds")}`}
              onPress={applyAndClose}
            />
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: BorderWidth.hairline,
  },
  closeButton: {
    minHeight: MinTouchTarget,
    justifyContent: 'center',
  },
  // Shrinks to fit inside the sheet's max height, so only the filters scroll and the
  // header and footer stay pinned.
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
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
