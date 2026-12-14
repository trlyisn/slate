import type { MediaItem } from '@/services/providers/types';
import { useLibraryStore } from '../useLibraryStore';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => {}),
  removeItem: jest.fn(async () => {}),
  multiRemove: jest.fn(async () => {}),
}));

const makeItem = (id: string, title = `Video ${id}`): MediaItem => ({
  id,
  providerId: 'eporner',
  title,
  embedUrl: `https://www.eporner.com/embed/${id}/`,
  sourceUrl: `https://www.eporner.com/video-${id}/`,
  thumbnailUrl: `https://static.eporner.com/${id}.jpg`,
  durationSec: 120,
  durationFormatted: '2:00',
  tags: ['hd'],
});

describe('useLibraryStore', () => {
  beforeEach(() => {
    useLibraryStore.getState().resetAll();
  });

  it('toggles bookmarks on and off', () => {
    const item = makeItem('a1');
    const added = useLibraryStore.getState().toggleBookmark(item);
    expect(added).toBe(true);
    expect(useLibraryStore.getState().isBookmarked('eporner', 'a1')).toBe(true);

    const removed = useLibraryStore.getState().toggleBookmark(item);
    expect(removed).toBe(false);
    expect(useLibraryStore.getState().isBookmarked('eporner', 'a1')).toBe(false);
  });

  it('records watch history deduplicated and pauses when incognito is true', () => {
    const a = makeItem('w1');
    const b = makeItem('w2');

    useLibraryStore.getState().recordWatch(a, false, 100);
    useLibraryStore.getState().recordWatch(b, false, 200);
    useLibraryStore.getState().recordWatch(a, false, 300);

    let history = useLibraryStore.getState().history;
    expect(history).toHaveLength(2);
    expect(history[0].item.id).toBe('w1');
    expect(history[0].watchedAt).toBe(300);

    useLibraryStore.getState().recordWatch(makeItem('secret'), true, 400);
    history = useLibraryStore.getState().history;
    expect(history).toHaveLength(2);
  });

  it('supports collection CRUD and preserves item metadata even if unbookmarked', () => {
    const item = makeItem('c1', 'Saved Clip');
    const col = useLibraryStore.getState().createCollection('Favorites');
    expect(col).not.toBeNull();

    const added = useLibraryStore.getState().toggleItemInCollection(col!.id, item);
    expect(added).toBe(true);
    expect(useLibraryStore.getState().isItemInCollection(col!.id, 'eporner', 'c1')).toBe(true);
    expect(useLibraryStore.getState().itemsByKey['eporner:c1'].title).toBe('Saved Clip');

    useLibraryStore.getState().renameCollection(col!.id, 'Best Clips');
    expect(useLibraryStore.getState().collections[0].name).toBe('Best Clips');

    useLibraryStore.getState().deleteCollection(col!.id);
    expect(useLibraryStore.getState().collections).toHaveLength(0);
    expect(useLibraryStore.getState().itemsByKey['eporner:c1']).toBeUndefined();
  });

  it('tracks recent searches and respects incognito mode', () => {
    useLibraryStore.getState().addRecentSearch('4k', false);
    useLibraryStore.getState().addRecentSearch('pov', false);
    useLibraryStore.getState().addRecentSearch('4K', false);
    useLibraryStore.getState().addRecentSearch('hidden', true);

    expect(useLibraryStore.getState().recentSearches).toEqual(['4K', 'pov']);
    useLibraryStore.getState().clearRecentSearches();
    expect(useLibraryStore.getState().recentSearches).toEqual([]);
  });

  it('resets all local library state cleanly', () => {
    useLibraryStore.getState().toggleBookmark(makeItem('x1'));
    useLibraryStore.getState().recordWatch(makeItem('x2'), false);
    useLibraryStore.getState().createCollection('Temp');
    useLibraryStore.getState().addRecentSearch('query', false);

    useLibraryStore.getState().resetAll();
    const s = useLibraryStore.getState();
    expect(s.bookmarks).toEqual([]);
    expect(s.history).toEqual([]);
    expect(s.collections).toEqual([]);
    expect(s.itemsByKey).toEqual({});
    expect(s.recentSearches).toEqual([]);
  });
});
