import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BorderWidth, MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/localization';

export const DETAIL_TABS = ['overview', 'traits', 'gallery'] as const;
export type DetailTab = (typeof DETAIL_TABS)[number];

type Props = {
  value: DetailTab;
  onChange: (tab: DetailTab) => void;
};

/** Segmented control for Overview | Traits | Gallery. */
export function DetailTabs({ value, onChange }: Props) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.container, { backgroundColor: theme.backgroundElement }]}>
      {DETAIL_TABS.map((tab) => {
        const selected = tab === value;
        const label = t(`detail.tabs.${tab}`);
        return (
          <Pressable
            key={tab}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={t('detail.tabA11y', { tab: label })}
            onPress={() => onChange(tab)}
            style={[
              styles.tab,
              selected && {
                backgroundColor: theme.background,
                borderColor: theme.border,
                borderWidth: BorderWidth.hairline,
              },
            ]}>
            <ThemedText type={selected ? 'smallBold' : 'small'} themeColor={selected ? 'text' : 'textSecondary'}>
              {label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    padding: Spacing.half,
    borderRadius: Radius.md,
  },
  tab: {
    flex: 1,
    minHeight: MinTouchTarget - Spacing.one,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
  },
});
