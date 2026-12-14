import type { MediaItem } from '@/services/providers/types';
import { useLibraryStore } from '@/store/useLibraryStore';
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

describe('backup service', () => {
  beforeEach(() => {
    useLibraryStore.getState().resetAll();
  });

  it('round-trips a valid Slate v1 backup', () => {
    const item = makeItem('b1');
    const json = serializeLibraryBackup({
      bookmarks: [item],
      collections: [
        { id: 'col_1', name: 'Favs', createdAt: 1000, itemIds: ['eporner:b1'] },
      ],
      itemsByKey: { 'eporner:b1': item },
    });

    const parsed = parseLibraryBackup(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.bookmarks).toHaveLength(1);
      expect(parsed.data.collections[0].name).toBe('Favs');
    }
  });

  it('rejects empty, malformed, or wrong-format backups', () => {
    expect(parseLibraryBackup('').ok).toBe(false);
    expect(parseLibraryBackup('{bad').ok).toBe(false);
    expect(parseLibraryBackup(JSON.stringify({ app: 'Other', version: 1 })).ok).toBe(false);
  });

  it('merges and replaces library state cleanly', () => {
    const existing = makeItem('old');
    useLibraryStore.getState().toggleBookmark(existing);
    const col = useLibraryStore.getState().createCollection('Old');
    expect(col).not.toBeNull();

    const incoming = makeItem('new', 'redtube');
    const parsed = parseLibraryBackup(
      serializeLibraryBackup({
        bookmarks: [incoming],
        collections: [
          { id: 'col_new', name: 'Imported', createdAt: 2000, itemIds: ['redtube:new'] },
        ],
        itemsByKey: { 'redtube:new': incoming },
      }),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    useLibraryStore.getState().importBackup(parsed.data, 'merge');
    expect(useLibraryStore.getState().bookmarks.map((b) => b.id)).toEqual(['old', 'new']);
    expect(useLibraryStore.getState().collections).toHaveLength(2);

    useLibraryStore.getState().importBackup(parsed.data, 'replace');
    expect(useLibraryStore.getState().bookmarks.map((b) => b.id)).toEqual(['new']);
    expect(useLibraryStore.getState().collections.map((c) => c.name)).toEqual(['Imported']);
  });
});
