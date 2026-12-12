import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/localization';

type Tone = 'info' | 'warning' | 'error';

type Props = {
  tone: Tone;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
};

const TONE_ICON: Record<Tone, string> = { info: 'ⓘ', warning: '⚠', error: '⚠' };

/** Inline status banner. Tone is conveyed by icon + text, not colour alone. */
export function Banner({ tone, message, actionLabel, onAction, onDismiss }: Props) {
  const theme = useTheme();
  const background =
    tone === 'error' ? theme.errorBackground : tone === 'warning' ? theme.warningBackground : theme.infoBackground;
  const foreground = tone === 'error' ? 'error' : tone === 'warning' ? 'warning' : 'primary';

  return (
    <View
      style={[styles.container, { backgroundColor: background }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite">
      <ThemedText themeColor={foreground} type="smallBold" importantForAccessibility="no">
        {TONE_ICON[tone]}
      </ThemedText>
      <ThemedText type="small" style={styles.message}>
        {message}
      </ThemedText>
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={Spacing.two} style={styles.action}>
          <ThemedText type="smallBold" themeColor={foreground}>
            {actionLabel}
          </ThemedText>
        </Pressable>
      ) : null}
      {onDismiss ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.dismiss')}
          onPress={onDismiss}
          hitSlop={Spacing.two}
          style={styles.action}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            ✕
          </ThemedText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.md,
  },
  message: {
    flex: 1,
  },
  action: {
    minHeight: MinTouchTarget,
    minWidth: MinTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
