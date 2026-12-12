import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Sizes, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/localization';

type Props = {
  label: string;
  /** Filled segments; `null` renders "Not available". */
  value: number | null;
  max: number;
  /** Visible + spoken value text, e.g. "4 out of 5" or "60 min per day". */
  valueText: string | null;
  /** Number of segments drawn (defaults to `max`). Use 1 for a continuous bar. */
  segments?: number;
};

/**
 * Visual scale for one trait. The value is always written out as text as well,
 * so the meaning does not depend on colour or shape alone.
 */
export function TraitScale({ label, value, max, valueText, segments = max }: Props) {
  const theme = useTheme();
  const fraction = value === null ? 0 : Math.min(1, Math.max(0, value / max));
  const spoken = valueText ?? t('common.notAvailable');

  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${label}, ${spoken}`}
      accessibilityValue={value === null ? undefined : { min: 0, max, now: value }}>
      <View style={styles.header}>
        <ThemedText type="small" style={styles.label}>
          {label}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {spoken}
        </ThemedText>
      </View>
      <View style={styles.track}>
        {Array.from({ length: segments }, (_, index) => {
          // Fraction of this segment that is filled (supports continuous bars).
          const fill = Math.min(1, Math.max(0, fraction * segments - index));
          return (
            <View key={index} style={[styles.segment, { backgroundColor: theme.scaleEmpty }]}>
              <View
                style={[
                  styles.fill,
                  { width: `${fill * 100}%`, backgroundColor: theme.primary },
                ]}
              />
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
  label: {
    flexShrink: 1,
  },
  track: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  segment: {
    flex: 1,
    height: Sizes.traitSegmentHeight,
    borderRadius: Radius.sm,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
});
