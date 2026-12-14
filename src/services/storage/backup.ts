import type { MediaItem } from '@/services/providers/types';
import type { MediaCollection } from '@/store/useLibraryStore';

export interface LibraryBackupPayload {
  version: 1;
  app: 'Slate';
  exportedAt: string;
  bookmarks: MediaItem[];
  collections: MediaCollection[];
  itemsByKey: Record<string, MediaItem>;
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

export function serializeLibraryBackup(input: {
  bookmarks: MediaItem[];
  collections: MediaCollection[];
  itemsByKey: Record<string, MediaItem>;
}): string {
  const payload: LibraryBackupPayload = {
    version: 1,
    app: 'Slate',
    exportedAt: new Date().toISOString(),
    bookmarks: input.bookmarks,
    collections: input.collections,
    itemsByKey: input.itemsByKey,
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
  if (obj.version !== 1 || obj.app !== 'Slate') {
    return { ok: false, error: 'Unrecognized backup format (expected Slate v1).' };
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

  return {
    ok: true,
    data: {
      version: 1,
      app: 'Slate',
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      bookmarks: obj.bookmarks,
      collections: obj.collections,
      itemsByKey,
    },
  };
}
