import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BorderWidth, FontSize, MinTouchTarget, Radius, Sizes, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t, tp } from '@/localization';
import { useFilterStore } from '@/store/filter-store';

import { countActiveFilters } from '../utils/filter-breeds';

type Props = {
  onOpenFilters: () => void;
};

/** Search field + filter button with active-filter badge. */
export function ListToolbar({ onOpenFilters }: Props) {
  const theme = useTheme();
  const query = useFilterStore((s) => s.query);
  const setQuery = useFilterStore((s) => s.setQuery);
  const activeCount = useFilterStore((s) => countActiveFilters(s.filters));

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.searchBox,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        ]}>
        <ThemedText themeColor="textSecondary" importantForAccessibility="no">
          ⌕
        </ThemedText>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('list.searchPlaceholder')}
          placeholderTextColor={theme.textSecondary}
          accessibilityLabel={t('list.searchLabel')}
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="never"
          returnKeyType="search"
          style={[styles.input, { color: theme.text }]}
        />
        {query.length > 0 ? (
          <Pressable
            onPress={() => setQuery('')}
            accessibilityRole="button"
            accessibilityLabel={t('list.clearSearch')}
            hitSlop={Spacing.two}
            style={styles.clear}>
            <ThemedText themeColor="textSecondary">✕</ThemedText>
          </Pressable>
        ) : null}
      </View>
      <Pressable
        onPress={onOpenFilters}
        accessibilityRole="button"
        accessibilityLabel={
          activeCount > 0 ? tp('list.filtersA11y', activeCount) : t('list.filters')
        }
        style={({ pressed }) => [
          styles.filterButton,
          {
            backgroundColor: activeCount > 0 ? theme.primaryMuted : theme.backgroundElement,
            borderColor: activeCount > 0 ? theme.primary : theme.border,
            opacity: pressed ? 0.75 : 1,
          },
        ]}>
        <ThemedText type="smallBold" themeColor={activeCount > 0 ? 'primary' : 'text'}>
          {t('list.filters')}
        </ThemedText>
        {activeCount > 0 ? (
          <View style={[styles.badge, { backgroundColor: theme.primary }]}>
            <ThemedText type="caption" style={{ color: theme.onPrimary }}>
              {activeCount}
            </ThemedText>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouchTarget,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: BorderWidth.hairline,
  },
  input: {
    flex: 1,
    fontSize: FontSize.body,
    paddingVertical: Spacing.two,
  },
  clear: {
    minWidth: MinTouchTarget / 2,
    alignItems: 'center',
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: MinTouchTarget,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: BorderWidth.hairline,
  },
  badge: {
    minWidth: Sizes.badgeMinWidth,
    paddingHorizontal: Spacing.one,
    borderRadius: Radius.pill,
    alignItems: 'center',
  },
});
