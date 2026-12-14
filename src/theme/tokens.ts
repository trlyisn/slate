export const colors = {
  bg: '#000000',
  surface: '#111113',
  surfaceElevated: '#1C1C1E',
  surfacePressed: '#262629',
  hairline: '#2C2C2E',
  textPrimary: '#FFFFFF',
  textSecondary: '#98989F',
  textTertiary: '#636366',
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

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const;

export const radii = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const MIN_TOUCH_TARGET = 44;

export const tabularNums = {
  fontVariant: ['tabular-nums' as const],
};
