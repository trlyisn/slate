export type AccentThemeId =
  | 'blue'
  | 'crimson'
  | 'emerald'
  | 'violet'
  | 'amber'
  | 'cyan'
  | 'mono'
  | 'phosphor';

export interface AccentTheme {
  id: AccentThemeId;
  label: string;
  color: string;
  onAccent: string;
  tint: string;
  tintStrong: string;
  borderSubtle: string;
  borderStrong: string;
  surfaceTint: string;
  surfaceElevatedTint: string;
  ambientGradient: readonly [string, string, string];
  waveColors: readonly [string, string, string];
  auroraOrbs: readonly [string, string, string, string];
  focusGradient: readonly [string, string, string];
  glassTint: string;
  glassFallbackTint: string;
  glassRim: string;
  glow: string;
  secret?: boolean;
}

export const ACCENT_THEMES: Record<AccentThemeId, AccentTheme> = {
  blue: {
    id: 'blue',
    label: 'Aurora',
    color: '#60A5FA',
    onAccent: '#000000',
    tint: 'rgba(79, 70, 229, 0.22)',
    tintStrong: 'rgba(79, 70, 229, 0.34)',
    borderSubtle: 'rgba(124, 58, 237, 0.24)',
    borderStrong: 'rgba(6, 182, 212, 0.56)',
    surfaceTint: '#090B14',
    surfaceElevatedTint: '#111424',
    ambientGradient: [
      'rgba(79, 70, 229, 0.26)',
      'rgba(6, 182, 212, 0.08)',
      'rgba(0, 0, 0, 0)',
    ],
    waveColors: [
      'rgba(29, 78, 216, 0.30)',
      'rgba(124, 58, 237, 0.26)',
      'rgba(6, 182, 212, 0.22)',
    ],
    auroraOrbs: ['#1D4ED8', '#4F46E5', '#7C3AED', '#06B6D4'],
    focusGradient: ['#4F46E5', '#06B6D4', '#D946EF'],
    glassTint: 'rgba(79, 70, 229, 0.14)',
    glassFallbackTint: 'rgba(79, 70, 229, 0.10)',
    glassRim: 'rgba(255, 255, 255, 0.14)',
    glow: 'rgba(6, 182, 212, 0.42)',
  },
  crimson: {
    id: 'crimson',
    label: 'Crimson',
    color: '#FF375F',
    onAccent: '#FFFFFF',
    tint: 'rgba(255, 55, 95, 0.16)',
    tintStrong: 'rgba(255, 55, 95, 0.28)',
    borderSubtle: 'rgba(255, 55, 95, 0.22)',
    borderStrong: 'rgba(255, 55, 95, 0.55)',
    surfaceTint: '#14090E',
    surfaceElevatedTint: '#221018',
    ambientGradient: [
      'rgba(255, 55, 95, 0.28)',
      'rgba(217, 70, 239, 0.08)',
      'rgba(0, 0, 0, 0)',
    ],
    waveColors: [
      'rgba(255, 55, 95, 0.30)',
      'rgba(191, 90, 242, 0.26)',
      'rgba(255, 138, 76, 0.22)',
    ],
    auroraOrbs: ['#E11D48', '#D946EF', '#7C3AED', '#FB7185'],
    focusGradient: ['#FF375F', '#D946EF', '#FF9F0A'],
    glassTint: 'rgba(255, 55, 95, 0.14)',
    glassFallbackTint: 'rgba(255, 55, 95, 0.10)',
    glassRim: 'rgba(255, 255, 255, 0.14)',
    glow: 'rgba(255, 55, 95, 0.40)',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    color: '#30D158',
    onAccent: '#000000',
    tint: 'rgba(48, 209, 88, 0.16)',
    tintStrong: 'rgba(48, 209, 88, 0.26)',
    borderSubtle: 'rgba(48, 209, 88, 0.22)',
    borderStrong: 'rgba(48, 209, 88, 0.55)',
    surfaceTint: '#07120C',
    surfaceElevatedTint: '#0E2016',
    ambientGradient: [
      'rgba(48, 209, 88, 0.24)',
      'rgba(6, 182, 212, 0.08)',
      'rgba(0, 0, 0, 0)',
    ],
    waveColors: [
      'rgba(48, 209, 88, 0.28)',
      'rgba(0, 212, 180, 0.24)',
      'rgba(10, 132, 255, 0.20)',
    ],
    auroraOrbs: ['#059669', '#06B6D4', '#1D4ED8', '#30D158'],
    focusGradient: ['#30D158', '#06B6D4', '#4F46E5'],
    glassTint: 'rgba(48, 209, 88, 0.12)',
    glassFallbackTint: 'rgba(48, 209, 88, 0.09)',
    glassRim: 'rgba(255, 255, 255, 0.14)',
    glow: 'rgba(48, 209, 88, 0.38)',
  },
  violet: {
    id: 'violet',
    label: 'Violet',
    color: '#BF5AF2',
    onAccent: '#FFFFFF',
    tint: 'rgba(124, 58, 237, 0.20)',
    tintStrong: 'rgba(124, 58, 237, 0.32)',
    borderSubtle: 'rgba(191, 90, 242, 0.24)',
    borderStrong: 'rgba(217, 70, 239, 0.56)',
    surfaceTint: '#0F0918',
    surfaceElevatedTint: '#1B1129',
    ambientGradient: [
      'rgba(124, 58, 237, 0.28)',
      'rgba(217, 70, 239, 0.08)',
      'rgba(0, 0, 0, 0)',
    ],
    waveColors: [
      'rgba(191, 90, 242, 0.30)',
      'rgba(79, 70, 229, 0.26)',
      'rgba(217, 70, 239, 0.22)',
    ],
    auroraOrbs: ['#7C3AED', '#4F46E5', '#D946EF', '#1D4ED8'],
    focusGradient: ['#7C3AED', '#D946EF', '#06B6D4'],
    glassTint: 'rgba(124, 58, 237, 0.14)',
    glassFallbackTint: 'rgba(124, 58, 237, 0.10)',
    glassRim: 'rgba(255, 255, 255, 0.14)',
    glow: 'rgba(191, 90, 242, 0.40)',
  },
  amber: {
    id: 'amber',
    label: 'Amber',
    color: '#FF9F0A',
    onAccent: '#000000',
    tint: 'rgba(255, 159, 10, 0.16)',
    tintStrong: 'rgba(255, 159, 10, 0.26)',
    borderSubtle: 'rgba(255, 159, 10, 0.24)',
    borderStrong: 'rgba(255, 159, 10, 0.55)',
    surfaceTint: '#140E07',
    surfaceElevatedTint: '#22180C',
    ambientGradient: [
      'rgba(255, 159, 10, 0.26)',
      'rgba(217, 70, 239, 0.06)',
      'rgba(0, 0, 0, 0)',
    ],
    waveColors: [
      'rgba(255, 159, 10, 0.28)',
      'rgba(255, 92, 58, 0.24)',
      'rgba(255, 214, 10, 0.20)',
    ],
    auroraOrbs: ['#D97706', '#EA580C', '#D946EF', '#FBBF24'],
    focusGradient: ['#FF9F0A', '#FF375F', '#7C3AED'],
    glassTint: 'rgba(255, 159, 10, 0.12)',
    glassFallbackTint: 'rgba(255, 159, 10, 0.09)',
    glassRim: 'rgba(255, 255, 255, 0.14)',
    glow: 'rgba(255, 159, 10, 0.38)',
  },
  cyan: {
    id: 'cyan',
    label: 'Cyan',
    color: '#22D3EE',
    onAccent: '#000000',
    tint: 'rgba(6, 182, 212, 0.18)',
    tintStrong: 'rgba(6, 182, 212, 0.28)',
    borderSubtle: 'rgba(6, 182, 212, 0.24)',
    borderStrong: 'rgba(34, 211, 238, 0.56)',
    surfaceTint: '#061117',
    surfaceElevatedTint: '#0D1E28',
    ambientGradient: [
      'rgba(6, 182, 212, 0.26)',
      'rgba(79, 70, 229, 0.08)',
      'rgba(0, 0, 0, 0)',
    ],
    waveColors: [
      'rgba(6, 182, 212, 0.30)',
      'rgba(29, 78, 216, 0.26)',
      'rgba(124, 58, 237, 0.20)',
    ],
    auroraOrbs: ['#06B6D4', '#1D4ED8', '#4F46E5', '#7C3AED'],
    focusGradient: ['#06B6D4', '#4F46E5', '#D946EF'],
    glassTint: 'rgba(6, 182, 212, 0.13)',
    glassFallbackTint: 'rgba(6, 182, 212, 0.09)',
    glassRim: 'rgba(255, 255, 255, 0.14)',
    glow: 'rgba(6, 182, 212, 0.40)',
  },
  mono: {
    id: 'mono',
    label: 'Mono',
    color: '#E5E5EA',
    onAccent: '#000000',
    tint: 'rgba(229, 229, 234, 0.14)',
    tintStrong: 'rgba(229, 229, 234, 0.22)',
    borderSubtle: 'rgba(255, 255, 255, 0.14)',
    borderStrong: 'rgba(255, 255, 255, 0.42)',
    surfaceTint: '#0C0C10',
    surfaceElevatedTint: '#16161D',
    ambientGradient: [
      'rgba(229, 229, 234, 0.14)',
      'rgba(79, 70, 229, 0.04)',
      'rgba(0, 0, 0, 0)',
    ],
    waveColors: [
      'rgba(229, 229, 234, 0.18)',
      'rgba(142, 162, 196, 0.14)',
      'rgba(255, 255, 255, 0.10)',
    ],
    auroraOrbs: ['#94A3B8', '#64748B', '#475569', '#CBD5E1'],
    focusGradient: ['#94A3B8', '#FFFFFF', '#64748B'],
    glassTint: 'rgba(255, 255, 255, 0.08)',
    glassFallbackTint: 'rgba(255, 255, 255, 0.05)',
    glassRim: 'rgba(255, 255, 255, 0.14)',
    glow: 'rgba(255, 255, 255, 0.24)',
  },
  phosphor: {
    id: 'phosphor',
    label: 'Phosphor',
    color: '#39FF14',
    onAccent: '#000000',
    tint: 'rgba(57, 255, 20, 0.15)',
    tintStrong: 'rgba(57, 255, 20, 0.26)',
    borderSubtle: 'rgba(57, 255, 20, 0.24)',
    borderStrong: 'rgba(57, 255, 20, 0.56)',
    surfaceTint: '#071208',
    surfaceElevatedTint: '#0D200F',
    ambientGradient: [
      'rgba(57, 255, 20, 0.24)',
      'rgba(6, 182, 212, 0.07)',
      'rgba(0, 0, 0, 0)',
    ],
    waveColors: [
      'rgba(57, 255, 20, 0.28)',
      'rgba(0, 230, 160, 0.24)',
      'rgba(6, 182, 212, 0.20)',
    ],
    auroraOrbs: ['#22C55E', '#06B6D4', '#4F46E5', '#39FF14'],
    focusGradient: ['#39FF14', '#06B6D4', '#7C3AED'],
    glassTint: 'rgba(57, 255, 20, 0.12)',
    glassFallbackTint: 'rgba(57, 255, 20, 0.08)',
    glassRim: 'rgba(255, 255, 255, 0.14)',
    glow: 'rgba(57, 255, 20, 0.42)',
    secret: true,
  },
};

export const PUBLIC_ACCENT_OPTIONS: AccentTheme[] = [
  ACCENT_THEMES.blue,
  ACCENT_THEMES.crimson,
  ACCENT_THEMES.emerald,
  ACCENT_THEMES.violet,
  ACCENT_THEMES.amber,
  ACCENT_THEMES.cyan,
  ACCENT_THEMES.mono,
];

export function getAvailableAccentThemes(phosphorUnlocked: boolean): AccentTheme[] {
  return phosphorUnlocked
    ? [...PUBLIC_ACCENT_OPTIONS, ACCENT_THEMES.phosphor]
    : PUBLIC_ACCENT_OPTIONS;
}

export function getAccentTheme(id: AccentThemeId): AccentTheme {
  return ACCENT_THEMES[id] ?? ACCENT_THEMES.blue;
}
