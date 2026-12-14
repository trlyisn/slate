import type { PhotoItem } from '@/services/providers/realbooru';
import type { MediaItem } from '@/services/providers/types';

/**
 * Cap server-side `-tag` tokens sent to Realbooru so large mute lists
 * never exceed booru query-tag limits. Full client-side filtering always runs.
 */
export const MAX_QUERY_MUTED_TAGS = 10;

export function normalizeMutedTag(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^[#-]+/, '')
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[.,;:!?]+$/, '')
    .trim();
  return cleaned;
}

export function parseMutedTagInput(raw: string): string[] {
  const tokens = raw.split(/[,\s]+/);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const token of tokens) {
    const normalized = normalizeMutedTag(token);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }

  return result;
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildMutedVariants(mutedTags: readonly string[]): Set<string> {
  const set = new Set<string>();
  for (const raw of mutedTags) {
    const norm = normalizeMutedTag(raw);
    if (!norm) continue;
    set.add(norm);
    const spaced = norm.replace(/_/g, ' ');
    if (spaced !== norm) {
      set.add(spaced);
    }
  }
  return set;
}

function matchesTagSet(tag: string, mutedSet: Set<string>): boolean {
  const norm = normalizeMutedTag(tag);
  if (!norm) return false;
  if (mutedSet.has(norm)) return true;
  const spaced = norm.replace(/_/g, ' ');
  return spaced !== norm && mutedSet.has(spaced);
}

export function isPhotoMuted(
  photo: Pick<PhotoItem, 'tags'>,
  mutedTags: readonly string[],
): boolean {
  if (mutedTags.length === 0) return false;
  const mutedSet = buildMutedVariants(mutedTags);
  if (mutedSet.size === 0) return false;
  return photo.tags.some((tag) => matchesTagSet(tag, mutedSet));
}

export function isMediaItemMuted(
  item: Pick<MediaItem, 'title' | 'tags'>,
  mutedTags: readonly string[],
): boolean {
  if (mutedTags.length === 0) return false;
  const mutedSet = buildMutedVariants(mutedTags);
  if (mutedSet.size === 0) return false;

  if (item.tags.some((tag) => matchesTagSet(tag, mutedSet))) {
    return true;
  }

  const title = item.title;
  if (!title) return false;

  for (const variant of mutedSet) {
    const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(variant)}(?:$|[^a-z0-9])`, 'i');
    if (pattern.test(title)) {
      return true;
    }
  }

  return false;
}

export function filterMutedMediaItems<T extends Pick<MediaItem, 'title' | 'tags'>>(
  items: readonly T[],
  mutedTags: readonly string[],
): T[] {
  if (mutedTags.length === 0) return [...items];
  return items.filter((item) => !isMediaItemMuted(item, mutedTags));
}

export function filterMutedPhotos<T extends Pick<PhotoItem, 'tags'>>(
  photos: readonly T[],
  mutedTags: readonly string[],
): T[] {
  if (mutedTags.length === 0) return [...photos];
  return photos.filter((photo) => !isPhotoMuted(photo, mutedTags));
}
