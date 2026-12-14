import fs from 'node:fs';
import path from 'node:path';

import {
  getDisplayCollectionName,
  getDisplayContentPreferenceLabel,
  getDisplayProviderDescription,
  getDisplayProviderName,
  getDisplayTag,
  getDisplayThumbnailSource,
  getDisplayTitle,
  getKittenImage,
  getKittenPreviewFrames,
  KITTEN_ASSETS,
  KITTEN_COLLECTION_NAMES,
  KITTEN_TAGS,
  KITTEN_TITLES,
} from '@/services/privacy/kittenMode';
import { useSettingsStore } from '@/store/useSettingsStore';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => {}),
  removeItem: jest.fn(async () => {}),
  multiRemove: jest.fn(async () => {}),
}));

jest.mock('@/services/native/bridge', () => ({
  syncPrivacyShieldPreference: jest.fn(),
  syncContentBlockerPreference: jest.fn(),
}));

describe('kitten assets', () => {
  it('bundles 12 valid, compact JPEG files in assets/kittens', () => {
    expect(KITTEN_ASSETS).toHaveLength(12);
    const dir = path.resolve(__dirname, '../../../../assets/kittens');
    for (let i = 1; i <= 12; i++) {
      const filename = `kitten-${String(i).padStart(2, '0')}.jpg`;
      const fullPath = path.join(dir, filename);
      expect(fs.existsSync(fullPath)).toBe(true);
      const buf = fs.readFileSync(fullPath);
      expect(buf[0]).toBe(0xff);
      expect(buf[1]).toBe(0xd8);
      expect(buf.length).toBeGreaterThan(1024);
      expect(buf.length).toBeLessThan(150 * 1024);
    }
  });
});

describe('kittenMode masking helpers', () => {
  it('maps seeds deterministically with variation across items', () => {
    expect(getKittenImage('eporner:abc')).toBe(getKittenImage('eporner:abc'));
    expect(getDisplayTitle('Raw', 'eporner:abc', true)).toBe(
      getDisplayTitle('Raw', 'eporner:abc', true),
    );
    expect(getDisplayTag('amateur', true)).toBe(getDisplayTag('AMATEUR', true));

    const titles = new Set(
      Array.from({ length: 30 }, (_, i) => getDisplayTitle('Orig', `seed:${i}`, true)),
    );
    expect(titles.size).toBeGreaterThan(5);

    const images = new Set(
      Array.from({ length: 30 }, (_, i) => getKittenImage(`seed:${i}`)),
    );
    expect(images.size).toBeGreaterThan(3);
  });

  it('returns local bundled asset numbers when enabled and remote sources when disabled', () => {
    const redtubeUrl = 'https://pix-cdn77.rdtcdn.com/videos/123.jpg';
    const masked = getDisplayThumbnailSource(redtubeUrl, 'redtube', 'redtube:123', true);
    expect(masked).toBe(getKittenImage('redtube:123'));
    expect(KITTEN_ASSETS).toContain(masked);
    expect(masked).not.toHaveProperty('uri');
    expect(masked).not.toHaveProperty('headers');

    const unmasked = getDisplayThumbnailSource(
      redtubeUrl,
      'redtube',
      'redtube:123',
      false,
    );
    expect(unmasked).toEqual({
      uri: redtubeUrl,
      headers: { Referer: 'https://embed.redtube.com/' },
    });
  });

  it('produces 4 distinct preview frames from KITTEN_ASSETS', () => {
    const frames = getKittenPreviewFrames('eporner:xyz', 4);
    expect(frames).toHaveLength(4);
    expect(new Set(frames).size).toBe(4);
    for (const frame of frames) {
      expect(KITTEN_ASSETS).toContain(frame);
    }
  });

  it('masks titles, providers, descriptions, tags, filters, and collections only when enabled', () => {
    const maskedTitle = getDisplayTitle('Original Video Title', 'eporner:1', true);
    expect(KITTEN_TITLES).toContain(maskedTitle);
    expect(maskedTitle).not.toBe('Original Video Title');
    expect(getDisplayTitle('Original Video Title', 'eporner:1', false)).toBe(
      'Original Video Title',
    );

    expect(getDisplayProviderName('eporner', 'Eporner', true)).toBe('PurrStream');
    expect(getDisplayProviderName('redtube', 'RedTube', true)).toBe('WhiskerTV');
    expect(getDisplayProviderName('all', 'All Sources', true)).toBe('All Channels');
    expect(getDisplayProviderName('eporner', 'Eporner', false)).toBe('Eporner');

    expect(
      getDisplayProviderDescription('eporner', 'Raw desc', true),
    ).toBe('Cozy HD kitten & pet clips');
    expect(
      getDisplayProviderDescription('eporner', 'Raw desc', false),
    ).toBe('Raw desc');

    expect(KITTEN_TAGS).toContain(getDisplayTag('pov', true));
    expect(getDisplayTag('pov', false)).toBe('pov');

    expect(getDisplayContentPreferenceLabel('standard', true)).toBe('Classic');
    expect(getDisplayContentPreferenceLabel('include-all', true)).toBe('All Pets');
    expect(getDisplayContentPreferenceLabel('standard', false)).toBe('Straight');

    const maskedCol = getDisplayCollectionName('Private', 'col-1', true);
    expect(KITTEN_COLLECTION_NAMES).toContain(maskedCol);
    expect(getDisplayCollectionName('Private', 'col-1', false)).toBe('Private');
  });
});

describe('useSettingsStore kittenMode', () => {
  afterEach(() => {
    useSettingsStore.getState().resetAll();
  });

  it('defaults to false, toggles, sets explicitly, and resets cleanly', () => {
    expect(useSettingsStore.getState().kittenMode).toBe(false);
    useSettingsStore.getState().toggleKittenMode();
    expect(useSettingsStore.getState().kittenMode).toBe(true);
    useSettingsStore.getState().setKittenMode(false);
    expect(useSettingsStore.getState().kittenMode).toBe(false);
    useSettingsStore.getState().setKittenMode(true);
    useSettingsStore.getState().resetAll();
    expect(useSettingsStore.getState().kittenMode).toBe(false);
  });
});
