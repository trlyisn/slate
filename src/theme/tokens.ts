import type { TextStyle } from 'react-native';

export const colors = {
  bg: '#000000',
  surface: '#111114',
  surfaceElevated: '#1C1C1E',
  surfacePressed: '#2C2C2E',
  hairline: 'rgba(255, 255, 255, 0.12)',
  glassBorder: 'rgba(255, 255, 255, 0.20)',
  glassHighlight: 'rgba(255, 255, 255, 0.28)',
  glassFallbackFill: 'rgba(22, 22, 26, 0.72)',
  textPrimary: '#FFFFFF',
  textSecondary: 'rgba(235, 235, 245, 0.68)',
  textTertiary: 'rgba(235, 235, 245, 0.42)',
  accent: '#0A84FF',
  incognito: '#BF5AF2',
  incognitoTint: 'rgba(191, 90, 242, 0.16)',
  destructive: '#FF453A',
  success: '#30D158',
  successTint: 'rgba(48, 209, 88, 0.16)',
  overlayDark: 'rgba(0, 0, 0, 0.72)',
  overlayPill: 'rgba(20, 20, 22, 0.82)',
  badgeDark: 'rgba(0, 0, 0, 0.78)',
} as const;

/**
 * Apple iOS Dynamic Type scale (points, matching HIG line heights & tracking).
 */
export const typography = {
  largeTitle: {
    fontSize: 34,
    lineHeight: 41,
    fontWeight: '700',
    letterSpacing: 0.37,
  },
  title1: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: 0.36,
  },
  title2: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    letterSpacing: -0.26,
  },
  title3: {
    fontSize: 20,
    lineHeight: 25,
    fontWeight: '600',
    letterSpacing: -0.45,
  },
  headline: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '600',
    letterSpacing: -0.43,
  },
  body: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '400',
    letterSpacing: -0.43,
  },
  callout: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '400',
    letterSpacing: -0.31,
  },
  subhead: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '400',
    letterSpacing: -0.23,
  },
  footnote: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400',
    letterSpacing: -0.08,
  },
  caption1: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '400',
    letterSpacing: 0,
  },
  caption2: {
    fontSize: 11,
    lineHeight: 13,
    fontWeight: '500',
    letterSpacing: 0.06,
  },
} as const satisfies Record<string, TextStyle>;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

/**
 * Apple concentric radii scale.
 */
export const radii = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  xxl: 28,
  pill: 999,
} as const;

export const MIN_TOUCH_TARGET = 44;
export const TAB_BAR_CLEARANCE = 104;

export const tabularNums = {
  fontVariant: ['tabular-nums' as const],
};
