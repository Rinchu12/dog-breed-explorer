import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BorderWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t, tp } from '@/localization';

type Props = {
  label: string | null;
  count: number;
};

export function SectionHeader({ label, count }: Props) {
  const theme = useTheme();
  const title = label ?? t('list.otherGroup');
  return (
    <View
      accessibilityRole="header"
      accessibilityLabel={tp('list.sectionA11y', count, { group: title })}
      style={[
        styles.container,
        { backgroundColor: theme.backgroundElement, borderBottomColor: theme.border },
      ]}>
      <ThemedText type="smallBold" style={styles.title}>
        {title}
      </ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        {tp('list.resultCount', count)}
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
