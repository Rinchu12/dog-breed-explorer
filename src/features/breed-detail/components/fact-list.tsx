import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BorderWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/localization';

export type Fact = { readonly label: string; readonly value: string | null };

type Props = {
  title: string;
  facts: readonly Fact[];
};

/** Labelled key/value card; missing values read "Not available" instead of disappearing. */
export function FactList({ title, facts }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.container}>
      <ThemedText type="heading" accessibilityRole="header">
        {title}
      </ThemedText>
      <View style={[styles.card, { borderColor: theme.border }]}>
        {facts.map((fact, index) => (
          <View
            key={fact.label}
            accessible
            style={[
              styles.row,
              index > 0 && { borderTopColor: theme.border, borderTopWidth: BorderWidth.hairline },
            ]}>
            <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
              {fact.label}
            </ThemedText>
            <ThemedText type="small" style={styles.value}>
              {fact.value ?? t('common.notAvailable')}
            </ThemedText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  card: {
    borderWidth: BorderWidth.hairline,
    borderRadius: Radius.md,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  label: {
    flexBasis: '35%',
    flexGrow: 1,
  },
  value: {
    flexBasis: '55%',
    flexGrow: 1,
  },
});
