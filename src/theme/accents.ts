export type AccentThemeId =
  | 'blue'
  | 'crimson'
  | 'emerald'
  | 'violet'
  | 'mono'
  | 'phosphor';

export interface AccentTheme {
  id: AccentThemeId;
  label: string;
  color: string;
  onAccent: string;
  tint: string;
  secret?: boolean;
}

export const ACCENT_THEMES: Record<AccentThemeId, AccentTheme> = {
  blue: {
    id: 'blue',
    label: 'Blue',
    color: '#0A84FF',
    onAccent: '#FFFFFF',
    tint: 'rgba(10, 132, 255, 0.16)',
  },
  crimson: {
    id: 'crimson',
    label: 'Crimson',
    color: '#FF375F',
    onAccent: '#FFFFFF',
    tint: 'rgba(255, 55, 95, 0.16)',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    color: '#30D158',
    onAccent: '#000000',
    tint: 'rgba(48, 209, 88, 0.16)',
  },
  violet: {
    id: 'violet',
    label: 'Violet',
    color: '#BF5AF2',
    onAccent: '#FFFFFF',
    tint: 'rgba(191, 90, 242, 0.16)',
  },
  mono: {
    id: 'mono',
    label: 'Mono',
    color: '#E5E5EA',
    onAccent: '#000000',
    tint: 'rgba(229, 229, 234, 0.16)',
  },
  phosphor: {
    id: 'phosphor',
    label: 'Phosphor',
    color: '#39FF14',
    onAccent: '#000000',
    tint: 'rgba(57, 255, 20, 0.16)',
    secret: true,
  },
};

export const PUBLIC_ACCENT_OPTIONS: AccentTheme[] = [
  ACCENT_THEMES.blue,
  ACCENT_THEMES.crimson,
  ACCENT_THEMES.emerald,
  ACCENT_THEMES.violet,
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
