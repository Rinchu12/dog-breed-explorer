import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BorderWidth, MinTouchTarget, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  readonly title: string;
};

/**
 * JS-rendered stack header. Used where a screen can sit under a transparent
 * modal: Android's native header only re-applies colours to the *top* screen,
 * so a native header under the filter sheet would keep the old theme.
 */
export function ScreenHeader({ title }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top,
          backgroundColor: theme.background,
          borderBottomColor: theme.border,
        },
      ]}>
      <View style={styles.bar}>
        <ThemedText type="heading" accessibilityRole="header" numberOfLines={1} style={styles.title}>
          {title}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderBottomWidth: BorderWidth.hairline,
  },
  bar: {
    minHeight: MinTouchTarget + Spacing.three,
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
  },
  title: {
    // Match platform conventions: centred on iOS, start-aligned on Android.
    textAlign: Platform.OS === 'ios' ? 'center' : 'auto',
  },
});
