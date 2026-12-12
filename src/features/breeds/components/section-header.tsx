import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BorderWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { pluralize } from '@/utils/pluralize';

type Props = {
  label: string | null;
  count: number;
};

export function SectionHeader({ label, count }: Props) {
  const theme = useTheme();
  const title = label ?? 'Other';
  return (
    <View
      accessibilityRole="header"
      accessibilityLabel={`${title}, ${count} ${pluralize(count, 'breed', 'breeds')}`}
      style={[
        styles.container,
        { backgroundColor: theme.backgroundElement, borderBottomColor: theme.border },
      ]}>
      <ThemedText type="smallBold" style={styles.title}>
        {title}
      </ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        {`${count} ${pluralize(count, 'breed', 'breeds')}`}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: BorderWidth.hairline,
  },
  title: {
    flexShrink: 1,
  },
});
