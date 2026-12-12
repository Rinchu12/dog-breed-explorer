import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { FontSize, Fonts, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?:
    | 'default'
    | 'title'
    | 'heading'
    | 'small'
    | 'smallBold'
    | 'caption'
    | 'subtitle'
    | 'link'
    | 'code';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  const color = theme[themeColor ?? (type === 'link' ? 'primary' : 'text')];

  return <Text style={[{ color }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  caption: {
    fontSize: FontSize.caption,
    lineHeight: 16,
    fontWeight: 500,
  },
  small: {
    fontSize: FontSize.small,
    lineHeight: 20,
    fontWeight: 500,
  },
  smallBold: {
    fontSize: FontSize.small,
    lineHeight: 20,
    fontWeight: 700,
  },
  default: {
    fontSize: FontSize.body,
    lineHeight: 24,
    fontWeight: 500,
  },
  heading: {
    fontSize: FontSize.heading,
    lineHeight: 26,
    fontWeight: 700,
  },
  title: {
    fontSize: FontSize.title,
    fontWeight: 600,
    lineHeight: 52,
  },
  subtitle: {
    fontSize: FontSize.subtitle,
    lineHeight: 44,
    fontWeight: 600,
  },
  link: {
    fontSize: FontSize.small,
    lineHeight: 20,
    fontWeight: 600,
    textDecorationLine: 'underline',
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: FontSize.caption,
  },
});
