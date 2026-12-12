import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BorderWidth, MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  label: string;
  /** When provided the chip is a toggle; otherwise it is a static tag. */
  selected?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  /** `radio` for mutually exclusive options (e.g. trait thresholds). */
  role?: 'checkbox' | 'radio';
};

/**
 * Selectable filter chip or read-only tag. Selection is conveyed by fill,
 * border weight and accessibility state — never colour alone.
 */
export function Chip({ label, selected, onPress, accessibilityLabel, role = 'checkbox' }: Props) {
  const theme = useTheme();
  const interactive = onPress !== undefined;
  const isSelected = selected === true;

  const style = [
    styles.base,
    interactive && styles.interactive,
    {
      backgroundColor: isSelected ? theme.primaryMuted : theme.backgroundElement,
      borderColor: isSelected ? theme.primary : theme.border,
      borderWidth: isSelected ? BorderWidth.focus : BorderWidth.hairline,
    },
  ];

  const text = (
    <ThemedText type={isSelected ? 'smallBold' : 'small'} themeColor={isSelected ? 'primary' : 'text'}>
      {isSelected ? `✓ ${label}` : label}
    </ThemedText>
  );

  if (!interactive) return <View style={style}>{text}</View>;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={role}
      accessibilityState={{ checked: isSelected }}
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={Spacing.one}
      style={({ pressed }) => [...style, pressed && styles.pressed]}>
      {text}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    justifyContent: 'center',
  },
  interactive: {
    minHeight: MinTouchTarget - Spacing.two,
  },
  pressed: {
    opacity: 0.75,
  },
});
