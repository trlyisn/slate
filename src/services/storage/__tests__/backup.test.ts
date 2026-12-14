import type { PhotoItem } from '@/services/providers/realbooru';
import type { MediaItem } from '@/services/providers/types';
import { useLibraryStore } from '@/store/useLibraryStore';
import { usePhotosStore } from '@/store/usePhotosStore';
import { parseLibraryBackup, serializeLibraryBackup } from '../backup';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => {}),
  removeItem: jest.fn(async () => {}),
  multiRemove: jest.fn(async () => {}),
}));

const makeItem = (id: string, providerId = 'eporner'): MediaItem => ({
  id,
  providerId,
  title: `Video ${id}`,
  embedUrl: `https://www.eporner.com/embed/${id}/`,
  sourceUrl: `https://www.eporner.com/video-${id}/`,
  thumbnailUrl: `https://static.eporner.com/${id}.jpg`,
  durationSec: 120,
  durationFormatted: '2:00',
  tags: ['hd'],
});

const makePhoto = (id: string): PhotoItem => ({
  id,
  imageUrl: `https://realbooru.com/images/1/2/${id}.jpeg`,
  thumbnailUrl: `https://realbooru.com/thumbnails/1/2/thumbnail_${id}.jpg`,
  width: 800,
  height: 1000,
  tags: ['portrait'],
  source: 'realbooru',
});

describe('backup service', () => {
  beforeEach(() => {
    useLibraryStore.getState().resetAll();
    usePhotosStore.getState().resetAll();
  });

  it('round-trips a valid Slate v2 backup with photos, photo collections, and muted tags', () => {
    const item = makeItem('b1');
    const photo = makePhoto('p1');
    const json = serializeLibraryBackup({
      bookmarks: [item],
      collections: [
        { id: 'col_1', name: 'Favs', createdAt: 1000, itemIds: ['eporner:b1'] },
      ],
      itemsByKey: { 'eporner:b1': item },
      favoritePhotos: [photo],
      photoCollections: [
        { id: 'pcol_1', name: 'Mood', createdAt: 1500, photoIds: ['p1'] },
      ],
      photosById: { p1: photo },
      mutedTags: ['#VR', 'spam'],
    });

    const parsed = parseLibraryBackup(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.version).toBe(2);
      expect(parsed.data.bookmarks).toHaveLength(1);
      expect(parsed.data.collections[0].name).toBe('Favs');
      expect(parsed.data.favoritePhotos).toHaveLength(1);
      expect(parsed.data.photoCollections[0].name).toBe('Mood');
      expect(parsed.data.photosById.p1.id).toBe('p1');
      expect(parsed.data.mutedTags).toEqual(['vr', 'spam']);
    }
  });

  it('round-trips redgifs photo and still entries and rejects unknown photo sources', () => {
    const rgPhoto: PhotoItem = {
      id: 'rgphoto',
      imageUrl: 'https://media.redgifs.com/RgPhoto-large.jpg',
      thumbnailUrl: 'https://media.redgifs.com/RgPhoto-small.jpg',
      width: 1000,
      height: 1500,
      tags: ['Studio'],
      source: 'redgifs',
      kind: 'photo',
    };
    const rgStill: PhotoItem = {
      id: 'rgstill',
      imageUrl: 'https://media.redgifs.com/RgStill-poster.jpg',
      thumbnailUrl: 'https://media.redgifs.com/RgStill-mobile.jpg',
      width: 720,
      height: 1280,
      tags: ['Warm'],
      source: 'redgifs',
      kind: 'still',
    };

    const json = serializeLibraryBackup({
      bookmarks: [],
      collections: [],
      itemsByKey: {},
      favoritePhotos: [rgPhoto, rgStill, makePhoto('rb1')],
      photoCollections: [],
      photosById: { rgphoto: rgPhoto, rgstill: rgStill },
      mutedTags: [],
    });

    const parsed = parseLibraryBackup(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.favoritePhotos.map((p) => `${p.source}:${p.id}:${p.kind ?? ''}`)).toEqual([
        'redgifs:rgphoto:photo',
        'redgifs:rgstill:still',
        'realbooru:rb1:',
      ]);
    }

    expect(
      parseLibraryBackup(
        JSON.stringify({
          version: 2,
          app: 'Slate',
          bookmarks: [],
          collections: [],
          itemsByKey: {},
          favoritePhotos: [{ ...rgPhoto, source: 'unknown' }],
        }),
      ).ok,
    ).toBe(false);
  });

  it('parses legacy Slate v1 backups cleanly with empty v2 fields', () => {
    const item = makeItem('legacy1');
    const v1Json = JSON.stringify({
      version: 1,
      app: 'Slate',
      exportedAt: '2026-01-01T00:00:00.000Z',
      bookmarks: [item],
      collections: [],
      itemsByKey: { 'eporner:legacy1': item },
    });

    const parsed = parseLibraryBackup(v1Json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.version).toBe(1);
      expect(parsed.data.bookmarks).toHaveLength(1);
      expect(parsed.data.favoritePhotos).toEqual([]);
      expect(parsed.data.photoCollections).toEqual([]);
      expect(parsed.data.photosById).toEqual({});
      expect(parsed.data.mutedTags).toEqual([]);
    }
  });

  it('rejects empty, malformed, wrong-format, and invalid v2 photo payloads', () => {
    expect(parseLibraryBackup('').ok).toBe(false);
    expect(parseLibraryBackup('{bad').ok).toBe(false);
    expect(parseLibraryBackup(JSON.stringify({ app: 'Other', version: 2 })).ok).toBe(false);
    expect(
      parseLibraryBackup(
        JSON.stringify({
          version: 2,
          app: 'Slate',
          bookmarks: [],
          collections: [],
          itemsByKey: {},
          favoritePhotos: [{ id: 'bad' }],
        }),
      ).ok,
    ).toBe(false);
    expect(
      parseLibraryBackup(
        JSON.stringify({
          version: 2,
          app: 'Slate',
          bookmarks: [],
          collections: [],
          itemsByKey: {},
          photoCollections: [{ id: '', name: 'Bad', createdAt: 1, photoIds: [] }],
        }),
      ).ok,
    ).toBe(false);
  });

  it('merges and replaces video and photo library state cleanly', () => {
    const existing = makeItem('old');
    useLibraryStore.getState().toggleBookmark(existing);
    const col = useLibraryStore.getState().createCollection('Old');
    expect(col).not.toBeNull();

    const oldPhoto = makePhoto('p_old');
    usePhotosStore.getState().toggleFavoritePhoto(oldPhoto);
    const oldPcol = usePhotosStore.getState().createPhotoCollection('OldPhotos');
    expect(oldPcol).not.toBeNull();
    if (oldPcol) {
      usePhotosStore.getState().togglePhotoInCollection(oldPcol.id, oldPhoto);
    }

    const incoming = makeItem('new', 'redtube');
    const incomingPhoto = makePhoto('p_new');
    const unreferencedPhoto = makePhoto('p_unused');
    const parsed = parseLibraryBackup(
      serializeLibraryBackup({
        bookmarks: [incoming],
        collections: [
          { id: 'col_new', name: 'Imported', createdAt: 2000, itemIds: ['redtube:new'] },
        ],
        itemsByKey: { 'redtube:new': incoming },
        favoritePhotos: [incomingPhoto],
        photoCollections: [
          { id: 'pcol_new', name: 'ImportedPhotos', createdAt: 2000, photoIds: ['p_new'] },
        ],
        photosById: { p_new: incomingPhoto, p_unused: unreferencedPhoto },
        mutedTags: ['mute_me'],
      }),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    useLibraryStore.getState().importBackup(parsed.data, 'merge');
    usePhotosStore.getState().importPhotosBackup(parsed.data, 'merge');
    expect(useLibraryStore.getState().bookmarks.map((b) => b.id)).toEqual(['old', 'new']);
    expect(useLibraryStore.getState().collections).toHaveLength(2);
    expect(usePhotosStore.getState().favoritePhotos.map((p) => p.id)).toEqual([
      'p_old',
      'p_new',
    ]);
    expect(usePhotosStore.getState().photoCollections).toHaveLength(2);
    expect(usePhotosStore.getState().photosById.p_unused).toBeUndefined();

    useLibraryStore.getState().importBackup(parsed.data, 'replace');
    usePhotosStore.getState().importPhotosBackup(parsed.data, 'replace');
    expect(useLibraryStore.getState().bookmarks.map((b) => b.id)).toEqual(['new']);
    expect(useLibraryStore.getState().collections.map((c) => c.name)).toEqual(['Imported']);
    expect(usePhotosStore.getState().favoritePhotos.map((p) => p.id)).toEqual(['p_new']);
    expect(usePhotosStore.getState().photoCollections.map((c) => c.name)).toEqual([
      'ImportedPhotos',
    ]);
    expect(Object.keys(usePhotosStore.getState().photosById)).toEqual(['p_new']);
  });
});
