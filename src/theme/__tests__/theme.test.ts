import fs from 'node:fs';
import path from 'node:path';

import {
  ACCENT_THEMES,
  type AccentThemeId,
  getAccentTheme,
  getAvailableAccentThemes,
  PUBLIC_ACCENT_OPTIONS,
} from '@/theme/accents';
import { aurora, colors } from '@/theme/tokens';
import {
  APP_RELEASE_LINE,
  DEFAULT_APP_VERSION,
  formatAppVersionDisplay,
  resolveAppVersion,
} from '@/utils/appVersion';

function hexToRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const linearize = (channel: number) =>
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;

  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

function contrastRatio(hexA: string, hexB: string): number {
  const lumA = hexToRelativeLuminance(hexA);
  const lumB = hexToRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('accent themes', () => {
  it('defines 8 themes with 7 public options and secret phosphor', () => {
    const allIds = Object.keys(ACCENT_THEMES);
    expect(allIds).toHaveLength(8);
    expect(PUBLIC_ACCENT_OPTIONS).toHaveLength(7);

    const publicIds = PUBLIC_ACCENT_OPTIONS.map((t) => t.id);
    expect(publicIds).toContain('amber');
    expect(publicIds).toContain('cyan');
    expect(publicIds).not.toContain('phosphor');

    expect(getAvailableAccentThemes(false)).toHaveLength(7);
    expect(getAvailableAccentThemes(true)).toHaveLength(8);
    expect(getAccentTheme('nonexistent' as AccentThemeId).id).toBe('blue');
  });

  it('meets WCAG 4.5:1 contrast on OLED black and defines full glass/surface tokens', () => {
    for (const theme of Object.values(ACCENT_THEMES)) {
      expect(contrastRatio(theme.color, '#000000')).toBeGreaterThanOrEqual(4.5);
      expect(theme.ambientGradient).toHaveLength(3);
      expect(theme.waveColors).toHaveLength(3);
      for (const wave of theme.waveColors) {
        expect(wave.length).toBeGreaterThan(0);
      }
      expect(theme.auroraOrbs).toHaveLength(4);
      for (const orb of theme.auroraOrbs) {
        expect(orb).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
      expect(theme.focusGradient).toHaveLength(3);
      for (const stop of theme.focusGradient) {
        expect(stop).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
      expect(theme.surfaceTint).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(theme.surfaceElevatedTint).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(theme.glassTint.length).toBeGreaterThan(0);
      expect(theme.glassFallbackTint.length).toBeGreaterThan(0);
      expect(theme.glassRim.length).toBeGreaterThan(0);
      expect(theme.borderSubtle.length).toBeGreaterThan(0);
      expect(theme.borderStrong.length).toBeGreaterThan(0);
      expect(theme.tint.length).toBeGreaterThan(0);
      expect(theme.tintStrong.length).toBeGreaterThan(0);
      expect(theme.glow.length).toBeGreaterThan(0);
    }
    expect(colors.obsidian).toBe('#05050A');
    expect(aurora).toEqual({
      cobalt: '#1D4ED8',
      indigo: '#4F46E5',
      violet: '#7C3AED',
      cyan: '#06B6D4',
      magenta: '#D946EF',
    });
  });
});

describe('app versioning', () => {
  it('formats version and build number cleanly', () => {
    expect(formatAppVersionDisplay('1.2.1', '42')).toBe('1.2.1 (42)');
    expect(formatAppVersionDisplay('1.2.1', undefined)).toBe('1.2.1');
    expect(formatAppVersionDisplay('1.2.1', '   ')).toBe('1.2.1');
    expect(formatAppVersionDisplay(undefined, undefined)).toBe(DEFAULT_APP_VERSION);
  });

  it('resolves automatic minor versions from build number with optional override', () => {
    expect(APP_RELEASE_LINE).toBe('1.2');
    expect(
      resolveAppVersion({ appVersionEnv: '', buildNumberEnv: '7' }),
    ).toBe('1.2.7');
    expect(
      resolveAppVersion({ appVersionEnv: undefined, buildNumberEnv: '42' }),
    ).toBe('1.2.42');
    expect(
      resolveAppVersion({ appVersionEnv: '1.3.0', buildNumberEnv: '7' }),
    ).toBe('1.3.0');
    expect(
      resolveAppVersion({ appVersionEnv: undefined, buildNumberEnv: undefined }),
    ).toBe(DEFAULT_APP_VERSION);
    expect(
      resolveAppVersion({ appVersionEnv: '', buildNumberEnv: 'abc' }),
    ).toBe(DEFAULT_APP_VERSION);
    expect(
      resolveAppVersion({
        appVersionEnv: '',
        buildNumberEnv: '12',
        releaseLine: '1.3',
      }),
    ).toBe('1.3.12');
  });

  it('matches package.json version', () => {
    const pkgPath = path.resolve(__dirname, '../../../package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { version: string };
    expect(pkg.version).toBe(DEFAULT_APP_VERSION);
    expect(DEFAULT_APP_VERSION).toBe('1.2.1');
  });
});
