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
  glassTint: string;
  glassFallbackTint: string;
  glassRim: string;
  glow: string;
  secret?: boolean;
}

export const ACCENT_THEMES: Record<AccentThemeId, AccentTheme> = {
  blue: {
    id: 'blue',
    label: 'Blue',
    color: '#0A84FF',
    onAccent: '#FFFFFF',
    tint: 'rgba(10, 132, 255, 0.16)',
    tintStrong: 'rgba(10, 132, 255, 0.28)',
    borderSubtle: 'rgba(10, 132, 255, 0.22)',
    borderStrong: 'rgba(10, 132, 255, 0.55)',
    surfaceTint: '#0B111A',
    surfaceElevatedTint: '#131D2B',
    ambientGradient: [
      'rgba(10, 132, 255, 0.30)',
      'rgba(10, 132, 255, 0.08)',
      'rgba(0, 0, 0, 0)',
    ],
    waveColors: [
      'rgba(10, 132, 255, 0.36)',
      'rgba(94, 92, 230, 0.30)',
      'rgba(50, 215, 255, 0.24)',
    ],
    glassTint: 'rgba(10, 132, 255, 0.16)',
    glassFallbackTint: 'rgba(10, 132, 255, 0.14)',
    glassRim: 'rgba(10, 132, 255, 0.36)',
    glow: 'rgba(10, 132, 255, 0.40)',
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
    surfaceTint: '#180C10',
    surfaceElevatedTint: '#251319',
    ambientGradient: [
      'rgba(255, 55, 95, 0.30)',
      'rgba(255, 55, 95, 0.08)',
      'rgba(0, 0, 0, 0)',
    ],
    waveColors: [
      'rgba(255, 55, 95, 0.36)',
      'rgba(191, 90, 242, 0.28)',
      'rgba(255, 138, 76, 0.24)',
    ],
    glassTint: 'rgba(255, 55, 95, 0.16)',
    glassFallbackTint: 'rgba(255, 55, 95, 0.14)',
    glassRim: 'rgba(255, 55, 95, 0.36)',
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
    surfaceTint: '#0A160E',
    surfaceElevatedTint: '#112417',
    ambientGradient: [
      'rgba(48, 209, 88, 0.26)',
      'rgba(48, 209, 88, 0.07)',
      'rgba(0, 0, 0, 0)',
    ],
    waveColors: [
      'rgba(48, 209, 88, 0.32)',
      'rgba(0, 212, 180, 0.28)',
      'rgba(10, 132, 255, 0.22)',
    ],
    glassTint: 'rgba(48, 209, 88, 0.15)',
    glassFallbackTint: 'rgba(48, 209, 88, 0.12)',
    glassRim: 'rgba(48, 209, 88, 0.34)',
    glow: 'rgba(48, 209, 88, 0.38)',
  },
  violet: {
    id: 'violet',
    label: 'Violet',
    color: '#BF5AF2',
    onAccent: '#FFFFFF',
    tint: 'rgba(191, 90, 242, 0.16)',
    tintStrong: 'rgba(191, 90, 242, 0.28)',
    borderSubtle: 'rgba(191, 90, 242, 0.24)',
    borderStrong: 'rgba(191, 90, 242, 0.55)',
    surfaceTint: '#150D1C',
    surfaceElevatedTint: '#21152C',
    ambientGradient: [
      'rgba(191, 90, 242, 0.30)',
      'rgba(191, 90, 242, 0.08)',
      'rgba(0, 0, 0, 0)',
    ],
    waveColors: [
      'rgba(191, 90, 242, 0.36)',
      'rgba(94, 92, 230, 0.30)',
      'rgba(255, 55, 155, 0.24)',
    ],
    glassTint: 'rgba(191, 90, 242, 0.16)',
    glassFallbackTint: 'rgba(191, 90, 242, 0.14)',
    glassRim: 'rgba(191, 90, 242, 0.36)',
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
    surfaceTint: '#181209',
    surfaceElevatedTint: '#261C0E',
    ambientGradient: [
      'rgba(255, 159, 10, 0.28)',
      'rgba(255, 159, 10, 0.08)',
      'rgba(0, 0, 0, 0)',
    ],
    waveColors: [
      'rgba(255, 159, 10, 0.34)',
      'rgba(255, 92, 58, 0.26)',
      'rgba(255, 214, 10, 0.22)',
    ],
    glassTint: 'rgba(255, 159, 10, 0.15)',
    glassFallbackTint: 'rgba(255, 159, 10, 0.13)',
    glassRim: 'rgba(255, 159, 10, 0.35)',
    glow: 'rgba(255, 159, 10, 0.38)',
  },
  cyan: {
    id: 'cyan',
    label: 'Cyan',
    color: '#5AC8FA',
    onAccent: '#000000',
    tint: 'rgba(90, 200, 250, 0.16)',
    tintStrong: 'rgba(90, 200, 250, 0.26)',
    borderSubtle: 'rgba(90, 200, 250, 0.24)',
    borderStrong: 'rgba(90, 200, 250, 0.55)',
    surfaceTint: '#0A151B',
    surfaceElevatedTint: '#11222B',
    ambientGradient: [
      'rgba(90, 200, 250, 0.28)',
      'rgba(90, 200, 250, 0.08)',
      'rgba(0, 0, 0, 0)',
    ],
    waveColors: [
      'rgba(90, 200, 250, 0.34)',
      'rgba(10, 132, 255, 0.28)',
      'rgba(64, 224, 208, 0.24)',
    ],
    glassTint: 'rgba(90, 200, 250, 0.15)',
    glassFallbackTint: 'rgba(90, 200, 250, 0.12)',
    glassRim: 'rgba(90, 200, 250, 0.35)',
    glow: 'rgba(90, 200, 250, 0.38)',
  },
  mono: {
    id: 'mono',
    label: 'Mono',
    color: '#E5E5EA',
    onAccent: '#000000',
    tint: 'rgba(229, 229, 234, 0.14)',
    tintStrong: 'rgba(229, 229, 234, 0.22)',
    borderSubtle: 'rgba(229, 229, 234, 0.18)',
    borderStrong: 'rgba(229, 229, 234, 0.44)',
    surfaceTint: '#121215',
    surfaceElevatedTint: '#1C1C20',
    ambientGradient: [
      'rgba(229, 229, 234, 0.16)',
      'rgba(229, 229, 234, 0.05)',
      'rgba(0, 0, 0, 0)',
    ],
    waveColors: [
      'rgba(229, 229, 234, 0.20)',
      'rgba(142, 162, 196, 0.16)',
      'rgba(255, 255, 255, 0.12)',
    ],
    glassTint: 'rgba(229, 229, 234, 0.10)',
    glassFallbackTint: 'rgba(229, 229, 234, 0.08)',
    glassRim: 'rgba(229, 229, 234, 0.26)',
    glow: 'rgba(229, 229, 234, 0.24)',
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
    surfaceTint: '#09150A',
    surfaceElevatedTint: '#102411',
    ambientGradient: [
      'rgba(57, 255, 20, 0.26)',
      'rgba(57, 255, 20, 0.07)',
      'rgba(0, 0, 0, 0)',
    ],
    waveColors: [
      'rgba(57, 255, 20, 0.32)',
      'rgba(0, 230, 160, 0.26)',
      'rgba(10, 190, 255, 0.20)',
    ],
    glassTint: 'rgba(57, 255, 20, 0.14)',
    glassFallbackTint: 'rgba(57, 255, 20, 0.12)',
    glassRim: 'rgba(57, 255, 20, 0.36)',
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
