/**
 * Centralized design tokens. Every colour, spacing, radius and type size used by
 * screens and components comes from here so light/dark themes stay consistent.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#11181C',
    textSecondary: '#60646C',
    background: '#FFFFFF',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    border: '#D9D9E0',
    primary: '#1F6FEB',
    onPrimary: '#FFFFFF',
    primaryMuted: '#DCE8FD',
    success: '#1A7F37',
    warning: '#9A6700',
    warningBackground: '#FFF4D6',
    error: '#CF222E',
    errorBackground: '#FFE4E6',
    infoBackground: '#E7EEFB',
    scaleEmpty: '#E0E1E6',
    imagePlaceholder: '#E8E8EC',
    /** Dimmed layer behind modal sheets. */
    backdrop: 'rgba(0, 0, 0, 0.4)',
    /** Shadow cast by raised surfaces such as the filter sheet. */
    shadow: 'rgba(0, 0, 0, 0.18)',
  },
  dark: {
    text: '#EDEEF0',
    textSecondary: '#B0B4BA',
    background: '#000000',
    backgroundElement: '#1A1B1E',
    backgroundSelected: '#2E3135',
    border: '#363A3F',
    primary: '#4C8DF6',
    onPrimary: '#FFFFFF',
    primaryMuted: '#1B2B47',
    success: '#3FB950',
    warning: '#E3B341',
    warningBackground: '#3A2E0A',
    error: '#FF7B72',
    errorBackground: '#3D1418',
    infoBackground: '#14213A',
    scaleEmpty: '#2E3135',
    imagePlaceholder: '#212225',
    backdrop: 'rgba(0, 0, 0, 0.6)',
    // A black shadow is invisible on a dark backdrop, so dark mode uses a soft light glow.
    shadow: 'rgba(160, 168, 182, 0.22)',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;
export type ThemeColors = { readonly [K in ThemeColor]: string };

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  sm: 6,
  md: 10,
  lg: 16,
  pill: 999,
} as const;

export const FontSize = {
  caption: 12,
  small: 14,
  body: 16,
  heading: 20,
  subtitle: 32,
  title: 48,
} as const;

export const BorderWidth = {
  hairline: 1,
  focus: 2,
} as const;

/** Minimum interactive size recommended by both Apple HIG and Material. */
export const MinTouchTarget = 44;

/** Fixed-size design elements (validated on small and large phones). */
export const Sizes = {
  listThumbnail: 64,
  traitSegmentHeight: 10,
  badgeMinWidth: 20,
  heroMaxHeight: 360,
  /** Gallery height as a fraction of the window height. */
  galleryHeightRatio: 0.55,
  /** Maximum filter sheet height as a fraction of the window height. */
  sheetMaxHeightRatio: 0.92,
} as const;

/** Animation durations (ms). */
export const Motion = {
  /** Bottom sheet slide in / out. */
  sheetMs: 250,
} as const;

/** Shadow geometry; the colour comes from the theme (`shadow`). */
export const Shadows = {
  /** Upward shadow for bottom sheets. */
  sheet: { offsetX: 0, offsetY: -4, blurRadius: 16 },
} as const;

export const MaxContentWidth = 800;
