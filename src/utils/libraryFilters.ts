import { getDisplayTag, getDisplayTitle } from '@/services/privacy/kittenMode';
import type { PhotoItem } from '@/services/providers/realbooru';
import { getMediaKey, type MediaItem } from '@/services/providers/types';

export type VideoSortOption = 'newest' | 'longest' | 'rating' | 'az';
export type PhotoSortOption = 'newest' | 'most-tags';

export const VIDEO_SORT_OPTIONS: readonly { key: VideoSortOption; label: string }[] = [
  { key: 'newest', label: 'Newest' },
  { key: 'longest', label: 'Longest' },
  { key: 'rating', label: 'Top Rated' },
  { key: 'az', label: 'A–Z' },
];

export const PHOTO_SORT_OPTIONS: readonly { key: PhotoSortOption; label: string }[] = [
  { key: 'newest', label: 'Newest' },
  { key: 'most-tags', label: 'Most Tags' },
];

export const SLIDESHOW_INTERVALS_SEC = [3, 5, 8] as const;
export type SlideshowIntervalSec = (typeof SLIDESHOW_INTERVALS_SEC)[number];

export function getNextSlideshowInterval(current: SlideshowIntervalSec): SlideshowIntervalSec {
  const idx = SLIDESHOW_INTERVALS_SEC.indexOf(current);
  if (idx === -1) return SLIDESHOW_INTERVALS_SEC[0];
  return SLIDESHOW_INTERVALS_SEC[(idx + 1) % SLIDESHOW_INTERVALS_SEC.length];
}

export function filterAndSortVideos(
  items: readonly MediaItem[],
  query: string,
  sort: VideoSortOption,
  kittenMode: boolean,
): MediaItem[] {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token.length > 0);

  const filtered =
    tokens.length === 0
      ? [...items]
      : items.filter((item) => {
          const displayTitle = getDisplayTitle(
            item.title,
            getMediaKey(item.providerId, item.id),
            kittenMode,
          ).toLowerCase();

          return tokens.every((token) => {
            if (displayTitle.includes(token)) return true;
            if (kittenMode) return false;
            if (item.providerId.toLowerCase().includes(token)) return true;
            return item.tags.some((tag) => tag.toLowerCase().includes(token));
          });
        });

  if (sort === 'newest') {
    return filtered;
  }

  if (sort === 'longest') {
    return filtered.sort((a, b) => b.durationSec - a.durationSec);
  }

  if (sort === 'rating') {
    return filtered.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
  }

  return filtered.sort((a, b) => {
    const titleA = getDisplayTitle(
      a.title,
      getMediaKey(a.providerId, a.id),
      kittenMode,
    );
    const titleB = getDisplayTitle(
      b.title,
      getMediaKey(b.providerId, b.id),
      kittenMode,
    );
    return titleA.localeCompare(titleB);
  });
}

export function filterAndSortPhotos(
  photos: readonly PhotoItem[],
  query: string,
  sort: PhotoSortOption,
  kittenMode: boolean,
): PhotoItem[] {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((token) => token.replace(/^#+/, ''))
    .filter((token) => token.length > 0);

  const filtered =
    tokens.length === 0
      ? [...photos]
      : photos.filter((photo) => {
          const displayTags = photo.tags.map((tag) =>
            getDisplayTag(tag, kittenMode).toLowerCase(),
          );
          return tokens.every((token) => {
            if (displayTags.some((tag) => tag.includes(token))) return true;
            if (!kittenMode && photo.id.toLowerCase().includes(token)) return true;
            return false;
          });
        });

  if (sort === 'most-tags') {
    return filtered.sort((a, b) => b.tags.length - a.tags.length);
  }

  return filtered;
}

export function pickRandomIndex(
  length: number,
  excludeIndex?: number,
  rng: () => number = Math.random,
): number {
  if (length <= 0) return -1;
  if (length === 1) return 0;

  const hasValidExclude =
    excludeIndex !== undefined &&
    Number.isInteger(excludeIndex) &&
    excludeIndex >= 0 &&
    excludeIndex < length;

  if (!hasValidExclude) {
    return Math.min(length - 1, Math.max(0, Math.floor(rng() * length)));
  }

  const pick = Math.min(length - 2, Math.max(0, Math.floor(rng() * (length - 1))));
  return pick >= excludeIndex ? pick + 1 : pick;
}
