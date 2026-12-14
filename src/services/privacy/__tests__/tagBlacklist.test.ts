import { useSettingsStore } from '@/store/useSettingsStore';
import {
  filterMutedMediaItems,
  filterMutedPhotos,
  isMediaItemMuted,
  isPhotoMuted,
  normalizeMutedTag,
  parseMutedTagInput,
} from '../tagBlacklist';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => {}),
  removeItem: jest.fn(async () => {}),
  multiRemove: jest.fn(async () => {}),
}));

jest.mock('@/services/native/bridge', () => ({
  syncContentBlockerPreference: jest.fn(),
  syncPrivacyShieldPreference: jest.fn(),
}));

describe('tagBlacklist helpers', () => {
  it('normalizes and parses raw muted tag inputs', () => {
    expect(normalizeMutedTag('  #Brown Hair! ')).toBe('brown_hair');
    expect(normalizeMutedTag('--VR')).toBe('vr');
    expect(normalizeMutedTag('  #  ')).toBe('');

    expect(parseMutedTagInput(' #VR, -spam  Test_Tag, vr; test_tag ')).toEqual([
      'vr',
      'spam',
      'test_tag',
    ]);
    expect(parseMutedTagInput('one two')).toEqual(['one', 'two']);
  });

  it('matches photo tags across underscore and space variants', () => {
    const photos = [
      { id: '1', tags: ['brown_hair', 'portrait'] },
      { id: '2', tags: ['studio', 'sunset'] },
      { id: '3', tags: ['Brown Hair', 'selfie'] },
    ];

    expect(isPhotoMuted(photos[0], ['brown hair'])).toBe(true);
    expect(isPhotoMuted(photos[1], ['brown_hair'])).toBe(false);
    expect(filterMutedPhotos(photos, ['brown_hair']).map((p) => p.id)).toEqual(['2']);
  });

  it('matches video tags and whole-word title matches without false positives', () => {
    const vrTitle = { title: 'VR 180° Studio Tour', tags: ['hd'] };
    const everyTitle = { title: 'Every Single Detail', tags: ['hd'] };
    const tagMatch = { title: 'Relaxing Clip', tags: ['long_form'] };

    expect(isMediaItemMuted(vrTitle, ['vr'])).toBe(true);
    expect(isMediaItemMuted(everyTitle, ['vr'])).toBe(false);
    expect(isMediaItemMuted(tagMatch, ['long form'])).toBe(true);

    expect(
      filterMutedMediaItems([vrTitle, everyTitle, tagMatch], ['vr', 'long_form']),
    ).toEqual([everyTitle]);
  });
});

describe('useSettingsStore mutedTags actions', () => {
  beforeEach(() => {
    useSettingsStore.getState().resetAll();
  });

  it('adds, deduplicates, merges, sets, removes, clears, and resets muted tags', () => {
    expect(useSettingsStore.getState().addMutedTag('#VR, spam vr')).toEqual(['vr', 'spam']);
    expect(useSettingsStore.getState().mutedTags).toEqual(['vr', 'spam']);

    useSettingsStore.getState().mergeMutedTags(['SPAM', 'long hair']);
    expect(useSettingsStore.getState().mutedTags).toEqual(['vr', 'spam', 'long_hair']);

    useSettingsStore.getState().removeMutedTag('long hair');
    expect(useSettingsStore.getState().mutedTags).toEqual(['vr', 'spam']);

    useSettingsStore.getState().setMutedTags(['#Alpha', 'alpha', 'Beta']);
    expect(useSettingsStore.getState().mutedTags).toEqual(['alpha', 'beta']);

    useSettingsStore.getState().clearMutedTags();
    expect(useSettingsStore.getState().mutedTags).toEqual([]);

    useSettingsStore.getState().addMutedTag('temp');
    useSettingsStore.getState().resetAll();
    expect(useSettingsStore.getState().mutedTags).toEqual([]);
  });
});
