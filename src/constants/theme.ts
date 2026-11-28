/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import { Platform } from 'react-native';

// Tabela dili: lacivert başlık bandı, çerçevesiz beyaz yüzeyler, sakin gri zemin.
// Saf siyah ve saf beyaz metin kullanılmaz; koyu modda zemin lacivertin koyusu.
export const Colors = {
  light: {
    text: '#141A2B',
    background: '#F1F2F5',
    backgroundElement: '#E8EAEF',
    surface: '#FFFFFF',
    border: '#E2E5EB',
    backgroundSelected: '#DDE1E8',
    textSecondary: '#5A6275',
    neutral: '#6B7385',
    link: '#0B5CAD',
    warnBackground: '#FFF1CC',
    warnText: '#6B4100',
    seaSoft: '#E1F1FA',
    redSoft: '#FCE6E7',
    hero: '#101C3A',
  },
  dark: {
    text: '#E8EBF2',
    background: '#0A0F1C',
    backgroundElement: '#1B2337',
    surface: '#151C2D',
    border: '#252E45',
    backgroundSelected: '#273149',
    textSecondary: '#9AA3B5',
    neutral: '#4A556E',
    link: '#7DB8F2',
    warnBackground: '#3A2F14',
    warnText: '#F2C76B',
    seaSoft: '#15354D',
    redSoft: '#3D1C24',
    hero: '#131D3B',
  },
} as const;

// Başlık, hat plakası ve dakika rakamlarında kullanılan tabela yazı tipi
export const Display = {
  bold: 'BarlowSemiCondensed_700Bold',
  semi: 'BarlowSemiCondensed_600SemiBold',
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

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

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
