import * as WebBrowser from 'expo-web-browser';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BorderWidth, MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import type { ImageAttribution as Attribution } from '@/features/breeds/types';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/localization';
import { isSafeHttpUrl } from '@/utils/guards';

/** "wikimedia_commons" → "Wikimedia Commons". */
export function formatSourceName(source: string): string {
  return source
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function openLink(url: string | null) {
  if (!isSafeHttpUrl(url)) return;
  WebBrowser.openBrowserAsync(url).catch(() => undefined);
}

function LinkButton({ label, url }: { label: string; url: string | null }) {
  if (!isSafeHttpUrl(url)) return null;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityHint={t('detail.opensInBrowser')}
      onPress={() => openLink(url)}
      hitSlop={Spacing.two}
      style={styles.link}>
      <ThemedText type="link">{label}</ThemedText>
    </Pressable>
  );
}

/** Author / license / source credit required by the images' Creative Commons licenses. */
export function ImageAttribution({ attribution }: { attribution: Attribution }) {
  const theme = useTheme();
  return (
    <View style={[styles.container, { borderColor: theme.border }]} accessibilityLabel={t('detail.attribution')}>
      <ThemedText type="smallBold">
        {t('detail.photoBy', { author: attribution.author ?? t('detail.unknownAuthor') })}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {attribution.license ? t('detail.license', { license: attribution.license }) : t('detail.unknownLicense')}
      </ThemedText>
      {attribution.source ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t('detail.source', { source: formatSourceName(attribution.source) })}
        </ThemedText>
      ) : null}
      <View style={styles.links}>
        <LinkButton label={t('detail.viewLicense')} url={attribution.licenseUrl} />
        <LinkButton label={t('detail.viewSource')} url={attribution.sourceUrl} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.half,
    padding: Spacing.three,
    borderWidth: BorderWidth.hairline,
    borderRadius: Radius.md,
  },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: Spacing.four,
  },
  link: {
    minHeight: MinTouchTarget,
    justifyContent: 'center',
  },
});
