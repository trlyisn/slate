import { getDisplayTag, getDisplayTitle } from '@/services/privacy/kittenMode';
import type { PhotoItem } from '@/services/providers/realbooru';
import { getMediaKey, type MediaItem } from '@/services/providers/types';
import {
  filterAndSortPhotos,
  filterAndSortVideos,
  getNextSlideshowInterval,
  pickRandomIndex,
} from '../libraryFilters';

const makeVideo = (overrides: Partial<MediaItem> & { id: string }): MediaItem => ({
  providerId: 'eporner',
  title: `Video ${overrides.id}`,
  embedUrl: `https://www.eporner.com/embed/${overrides.id}/`,
  sourceUrl: `https://www.eporner.com/video-${overrides.id}/`,
  thumbnailUrl: `https://static.eporner.com/${overrides.id}.jpg`,
  durationSec: 120,
  durationFormatted: '2:00',
  tags: [],
  ...overrides,
});

const makePhoto = (overrides: Partial<PhotoItem> & { id: string }): PhotoItem => ({
  imageUrl: `https://realbooru.com/images/1/2/${overrides.id}.jpg`,
  thumbnailUrl: `https://realbooru.com/thumbnails/1/2/thumbnail_${overrides.id}.jpg`,
  width: 800,
  height: 1000,
  tags: [],
  source: 'realbooru',
  ...overrides,
});

describe('filterAndSortVideos', () => {
  const videos = [
    makeVideo({
      id: 'a',
      title: 'Zebra Clip',
      durationSec: 90,
      rating: 75,
      tags: ['alpha'],
      providerId: 'eporner',
    }),
    makeVideo({
      id: 'b',
      title: 'Alpha Clip',
      durationSec: 360,
      rating: 90,
      tags: ['beta'],
      providerId: 'redtube',
    }),
    makeVideo({
      id: 'c',
      title: 'Middle Clip',
      durationSec: 180,
      tags: ['alpha', 'studio'],
    }),
  ];

  it('sorts across newest, longest, rating, and A–Z', () => {
    expect(filterAndSortVideos(videos, '', 'newest', false).map((v) => v.id)).toEqual([
      'a',
      'b',
      'c',
    ]);
    expect(filterAndSortVideos(videos, '', 'longest', false).map((v) => v.id)).toEqual([
      'b',
      'c',
      'a',
    ]);
    expect(filterAndSortVideos(videos, '', 'rating', false).map((v) => v.id)).toEqual([
      'b',
      'a',
      'c',
    ]);
    expect(filterAndSortVideos(videos, '', 'az', false).map((v) => v.id)).toEqual([
      'b',
      'c',
      'a',
    ]);
  });

  it('filters by title/tags/provider when Kitten Mode is off and never leaks real terms when on', () => {
    expect(filterAndSortVideos(videos, 'alpha studio', 'newest', false).map((v) => v.id)).toEqual([
      'c',
    ]);
    expect(filterAndSortVideos(videos, 'redtube', 'newest', false).map((v) => v.id)).toEqual([
      'b',
    ]);

    // Real title/tag/provider should not match in Kitten Mode
    expect(filterAndSortVideos(videos, 'zebra', 'newest', true)).toEqual([]);
    expect(filterAndSortVideos(videos, 'redtube', 'newest', true)).toEqual([]);

    const displayed = getDisplayTitle(videos[0].title, getMediaKey(videos[0].providerId, videos[0].id), true);
    const word = displayed.split(/\s+/)[0];
    expect(filterAndSortVideos(videos, word, 'newest', true).some((v) => v.id === 'a')).toBe(true);
  });
});

describe('filterAndSortPhotos', () => {
  const photos = [
    makePhoto({ id: '101', tags: ['sunset', 'beach'] }),
    makePhoto({ id: '202', tags: ['portrait', 'studio', 'warm', 'grain'] }),
    makePhoto({ id: '303', tags: ['beach'] }),
  ];

  it('supports newest and most-tags sorting plus #tag queries', () => {
    expect(filterAndSortPhotos(photos, '', 'newest', false).map((p) => p.id)).toEqual([
      '101',
      '202',
      '303',
    ]);
    expect(filterAndSortPhotos(photos, '', 'most-tags', false).map((p) => p.id)).toEqual([
      '202',
      '101',
      '303',
    ]);
    expect(filterAndSortPhotos(photos, '#sunset #beach', 'newest', false).map((p) => p.id)).toEqual([
      '101',
    ]);
    expect(filterAndSortPhotos(photos, '202', 'newest', false).map((p) => p.id)).toEqual([
      '202',
    ]);
  });

  it('masks real tags and IDs in Kitten Mode', () => {
    expect(filterAndSortPhotos(photos, 'sunset', 'newest', true)).toEqual([]);
    expect(filterAndSortPhotos(photos, '202', 'newest', true)).toEqual([]);

    const displayTag = getDisplayTag('sunset', true);
    expect(
      filterAndSortPhotos(photos, displayTag, 'newest', true).some((p) => p.id === '101'),
    ).toBe(true);
  });
});

describe('slideshow and random helpers', () => {
  it('cycles slideshow intervals 3 -> 5 -> 8 -> 3', () => {
    expect(getNextSlideshowInterval(3)).toBe(5);
    expect(getNextSlideshowInterval(5)).toBe(8);
    expect(getNextSlideshowInterval(8)).toBe(3);
  });

  it('picks valid random indices and excludes the current item when possible', () => {
    expect(pickRandomIndex(0)).toBe(-1);
    expect(pickRandomIndex(1)).toBe(0);
    expect(pickRandomIndex(3, 1, () => 0)).toBe(0);
    expect(pickRandomIndex(3, 1, () => 0.99)).toBe(2);
    expect(pickRandomIndex(3, 0, () => 0)).toBe(1);
    expect(pickRandomIndex(3, undefined, () => 0.5)).toBe(1);
  });
});
