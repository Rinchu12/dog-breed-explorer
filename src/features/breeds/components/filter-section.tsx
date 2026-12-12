import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

type Props = {
  title: string;
  hint?: string;
  children: ReactNode;
};

/** Titled group of wrapping chips in the filter sheet. */
export function FilterSection({ title, hint, children }: Props) {
  return (
    <View style={styles.section}>
      <View>
        <ThemedText type="smallBold" accessibilityRole="header">
          {title}
        </ThemedText>
        {hint ? (
          <ThemedText type="caption" themeColor="textSecondary">
            {hint}
          </ThemedText>
        ) : null}
      </View>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});
