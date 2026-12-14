import { normalizeMutedTag } from '@/services/privacy/tagBlacklist';
import type { PhotoItem } from '@/services/providers/realbooru';
import type { MediaItem } from '@/services/providers/types';
import type { MediaCollection } from '@/store/useLibraryStore';
import type { PhotoCollection } from '@/store/usePhotosStore';

export interface LibraryBackupPayload {
  version: 1 | 2;
  app: 'Slate';
  exportedAt: string;
  bookmarks: MediaItem[];
  collections: MediaCollection[];
  itemsByKey: Record<string, MediaItem>;
  favoritePhotos: PhotoItem[];
  photoCollections: PhotoCollection[];
  photosById: Record<string, PhotoItem>;
  mutedTags: string[];
}

export type ParseBackupResult =
  | { ok: true; data: LibraryBackupPayload }
  | { ok: false; error: string };

function isValidMediaItem(value: unknown): value is MediaItem {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    v.id.trim().length > 0 &&
    typeof v.providerId === 'string' &&
    v.providerId.trim().length > 0 &&
    typeof v.title === 'string' &&
    typeof v.embedUrl === 'string' &&
    v.embedUrl.startsWith('https://') &&
    typeof v.sourceUrl === 'string' &&
    typeof v.thumbnailUrl === 'string' &&
    typeof v.durationSec === 'number' &&
    typeof v.durationFormatted === 'string' &&
    Array.isArray(v.tags)
  );
}

function isValidCollection(value: unknown): value is MediaCollection {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    v.id.trim().length > 0 &&
    typeof v.name === 'string' &&
    v.name.trim().length > 0 &&
    typeof v.createdAt === 'number' &&
    Array.isArray(v.itemIds) &&
    v.itemIds.every((id) => typeof id === 'string')
  );
}

function isValidPhotoItem(value: unknown): value is PhotoItem {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    v.id.trim().length > 0 &&
    typeof v.imageUrl === 'string' &&
    v.imageUrl.startsWith('https://') &&
    typeof v.thumbnailUrl === 'string' &&
    v.thumbnailUrl.startsWith('https://') &&
    typeof v.width === 'number' &&
    typeof v.height === 'number' &&
    Array.isArray(v.tags) &&
    v.tags.every((tag) => typeof tag === 'string') &&
    (v.source === 'realbooru' || v.source === 'redgifs') &&
    (v.kind === undefined || v.kind === 'photo' || v.kind === 'still')
  );
}

function isValidPhotoCollection(value: unknown): value is PhotoCollection {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    v.id.trim().length > 0 &&
    typeof v.name === 'string' &&
    v.name.trim().length > 0 &&
    typeof v.createdAt === 'number' &&
    Array.isArray(v.photoIds) &&
    v.photoIds.every((id) => typeof id === 'string')
  );
}

function normalizeMutedTagList(tags: unknown[]): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const raw of tags) {
    if (typeof raw !== 'string') continue;
    const norm = normalizeMutedTag(raw);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    normalized.push(norm);
  }
  return normalized;
}

export function serializeLibraryBackup(input: {
  bookmarks: MediaItem[];
  collections: MediaCollection[];
  itemsByKey: Record<string, MediaItem>;
  favoritePhotos?: PhotoItem[];
  photoCollections?: PhotoCollection[];
  photosById?: Record<string, PhotoItem>;
  mutedTags?: string[];
}): string {
  const payload: LibraryBackupPayload = {
    version: 2,
    app: 'Slate',
    exportedAt: new Date().toISOString(),
    bookmarks: input.bookmarks,
    collections: input.collections,
    itemsByKey: input.itemsByKey,
    favoritePhotos: input.favoritePhotos ?? [],
    photoCollections: input.photoCollections ?? [],
    photosById: input.photosById ?? {},
    mutedTags: input.mutedTags ?? [],
  };
  return JSON.stringify(payload, null, 2);
}

export function parseLibraryBackup(raw: string): ParseBackupResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste a Slate JSON backup first.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Backup must be a JSON object.' };
  }

  const obj = parsed as Record<string, unknown>;
  if ((obj.version !== 1 && obj.version !== 2) || obj.app !== 'Slate') {
    return { ok: false, error: 'Unrecognized backup format (expected Slate v1 or v2).' };
  }

  if (!Array.isArray(obj.bookmarks) || !obj.bookmarks.every(isValidMediaItem)) {
    return { ok: false, error: 'Backup contains invalid bookmark entries.' };
  }

  if (!Array.isArray(obj.collections) || !obj.collections.every(isValidCollection)) {
    return { ok: false, error: 'Backup contains invalid collection entries.' };
  }

  if (!obj.itemsByKey || typeof obj.itemsByKey !== 'object' || Array.isArray(obj.itemsByKey)) {
    return { ok: false, error: 'Backup is missing item metadata map.' };
  }

  const rawItemsMap = obj.itemsByKey as Record<string, unknown>;
  const itemsByKey: Record<string, MediaItem> = {};
  for (const [key, val] of Object.entries(rawItemsMap)) {
    if (isValidMediaItem(val)) {
      itemsByKey[key] = val;
    }
  }

  const exportedAt =
    typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString();

  if (obj.version === 1) {
    return {
      ok: true,
      data: {
        version: 1,
        app: 'Slate',
        exportedAt,
        bookmarks: obj.bookmarks,
        collections: obj.collections,
        itemsByKey,
        favoritePhotos: [],
        photoCollections: [],
        photosById: {},
        mutedTags: [],
      },
    };
  }

  let favoritePhotos: PhotoItem[] = [];
  if (obj.favoritePhotos !== undefined) {
    if (!Array.isArray(obj.favoritePhotos) || !obj.favoritePhotos.every(isValidPhotoItem)) {
      return { ok: false, error: 'Backup contains invalid saved photo entries.' };
    }
    favoritePhotos = obj.favoritePhotos;
  }

  let photoCollections: PhotoCollection[] = [];
  if (obj.photoCollections !== undefined) {
    if (
      !Array.isArray(obj.photoCollections) ||
      !obj.photoCollections.every(isValidPhotoCollection)
    ) {
      return { ok: false, error: 'Backup contains invalid photo collection entries.' };
    }
    photoCollections = obj.photoCollections;
  }

  const photosById: Record<string, PhotoItem> = {};
  if (obj.photosById !== undefined) {
    if (!obj.photosById || typeof obj.photosById !== 'object' || Array.isArray(obj.photosById)) {
      return { ok: false, error: 'Backup contains an invalid photo metadata map.' };
    }
    for (const [id, val] of Object.entries(obj.photosById as Record<string, unknown>)) {
      if (isValidPhotoItem(val)) {
        photosById[id] = val;
      }
    }
  }

  let mutedTags: string[] = [];
  if (obj.mutedTags !== undefined) {
    if (
      !Array.isArray(obj.mutedTags) ||
      !obj.mutedTags.every((tag) => typeof tag === 'string')
    ) {
      return { ok: false, error: 'Backup contains invalid muted tags.' };
    }
    mutedTags = normalizeMutedTagList(obj.mutedTags);
  }

  return {
    ok: true,
    data: {
      version: 2,
      app: 'Slate',
      exportedAt,
      bookmarks: obj.bookmarks,
      collections: obj.collections,
      itemsByKey,
      favoritePhotos,
      photoCollections,
      photosById,
      mutedTags,
    },
  };
}
