import {
  buildRealbooruTagsQuery,
  fetchRealbooruPhotos,
  normalizeRealbooruJsonPost,
  parseRealbooruHtmlList,
  parseRealbooruViewPage,
  resetRealbooruRuntimeCache,
} from '@/services/providers/realbooru';
import { usePhotosStore } from '@/store/usePhotosStore';
import { getPhotoImageSource } from '@/utils/imageSource';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => {}),
  removeItem: jest.fn(async () => {}),
  multiRemove: jest.fn(async () => {}),
}));

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  resetRealbooruRuntimeCache();
  usePhotosStore.getState().resetAll();
});

describe('buildRealbooruTagsQuery', () => {
  it('appends video exclusions and deduplicates user tags', () => {
    expect(buildRealbooruTagsQuery('')).toBe('-video -mp4 -webm');
    expect(buildRealbooruTagsQuery('portrait  selfie -mp4')).toBe(
      'portrait selfie -mp4 -video -webm',
    );
  });

  it('appends muted tag exclusions, skips explicitly searched tags, and caps count', () => {
    expect(
      buildRealbooruTagsQuery('portrait', ['portrait', 'spam', '#noise']),
    ).toBe('portrait -spam -noise -video -mp4 -webm');

    const many = Array.from({ length: 15 }, (_, idx) => `tag_${idx}`);
    const query = buildRealbooruTagsQuery('', many);
    expect(query).toContain('-tag_0');
    expect(query).toContain('-tag_9');
    expect(query).not.toContain('-tag_10');
  });
});

describe('normalizeRealbooruJsonPost', () => {
  it('uses file_url and preview_url when present and normalizes double slashes', () => {
    const item = normalizeRealbooruJsonPost({
      id: 123,
      file_url: 'https://realbooru.com//images/aa/bb/test.jpeg',
      preview_url: 'https://realbooru.com/thumbnails/aa/bb/thumbnail_test.jpg',
      width: 1200,
      height: 1600,
      tags: 'portrait studio portrait',
    });
    expect(item).toEqual({
      id: '123',
      imageUrl: 'https://realbooru.com/images/aa/bb/test.jpeg',
      thumbnailUrl: 'https://realbooru.com/thumbnails/aa/bb/thumbnail_test.jpg',
      width: 1200,
      height: 1600,
      tags: ['portrait', 'studio'],
      source: 'realbooru',
    });
  });

  it('constructs fallback URLs from directory + image and filters mp4/webm posts', () => {
    const built = normalizeRealbooruJsonPost({
      id: 456,
      directory: '12/34',
      image: 'abc123.png',
      tags: 'outdoors',
    });
    expect(built?.imageUrl).toBe('https://realbooru.com/images/12/34/abc123.png');
    expect(built?.thumbnailUrl).toBe(
      'https://realbooru.com/thumbnails/12/34/thumbnail_abc123.jpg',
    );

    expect(
      normalizeRealbooruJsonPost({
        id: 789,
        directory: '12/34',
        image: 'clip.mp4',
        tags: 'clip',
      }),
    ).toBeNull();
    expect(
      normalizeRealbooruJsonPost({
        id: 790,
        file_url: 'https://realbooru.com/images/12/34/clip.webm',
        tags: 'clip',
      }),
    ).toBeNull();
  });
});

describe('Realbooru HTML parsers', () => {
  it('parses image posts, skips video borders/tags, and normalizes tag underscores', () => {
    const html = `
      <div class="col thumb" id="s1001"><a id="p1001" href="https://realbooru.com/index.php?page=post&amp;s=view&amp;id=1001"><img src="https://realbooru.com/thumbnails/aa/bb/thumbnail_one.jpg" title="brown hair, selfie, solo" alt="Image: 1001" style=""/></a></div>
      <div class="col thumb" id="s1002"><a id="p1002" href="https://realbooru.com/index.php?page=post&amp;s=view&amp;id=1002"><img src="https://realbooru.com/thumbnails/cc/dd/thumbnail_two.jpg" title="animated, clip" alt="Image: 1002" style="border: 2px solid rgb(0, 0, 255);"/></a></div>
      <div class="col thumb" id="s1003"><a id="p1003" href="https://realbooru.com/index.php?page=post&amp;s=view&amp;id=1003"><img src="https://realbooru.com/thumbnails/ee/ff/thumbnail_three.jpg" title="video, sound" alt="Image: 1003" style=""/></a></div>
      pid=42
    `;
    const items = parseRealbooruHtmlList(html);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: '1001',
      thumbnailUrl: 'https://realbooru.com/thumbnails/aa/bb/thumbnail_one.jpg',
      tags: ['brown_hair', 'selfie', 'solo'],
      source: 'realbooru',
    });
  });

  it('extracts and normalizes full image URL from view page HTML', () => {
    const viewHtml = `<img style="max-width: 100%;" alt="tags" src="https://realbooru.com//images/32/62/sample.jpeg" id="image" />`;
    expect(parseRealbooruViewPage(viewHtml)).toBe(
      'https://realbooru.com/images/32/62/sample.jpeg',
    );
    expect(
      parseRealbooruViewPage('<img src="https://realbooru.com/images/1/2/clip.mp4" id="image" />'),
    ).toBeNull();
  });
});

describe('fetchRealbooruPhotos', () => {
  it('returns normalized items from dapi JSON when online', async () => {
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify([
          {
            id: 11,
            directory: '01/02',
            image: 'photo.jpg',
            width: 900,
            height: 1200,
            tags: 'test photo',
          },
        ]),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const result = await fetchRealbooruPhotos({ page: 0, limit: 30, tags: 'test' });
    expect(result.items).toHaveLength(1);
    expect(result.items[0].id).toBe('11');
    expect(result.hasMore).toBe(false);
  });

  it('falls back to HTML list when dapi returns XML offline response', async () => {
    const xmlOffline = `<?xml version="1.0" encoding="UTF-8"?><response success="false" reason="API offline"/>`;
    const htmlPage = `
      <div class="col thumb" id="s2001"><a id="p2001" href="https://realbooru.com/index.php?page=post&amp;s=view&amp;id=2001"><img src="https://realbooru.com/thumbnails/11/22/thumbnail_hi.jpg" title="sunny day, beach" alt="Image: 2001" style=""/></a></div>
      <a href="?page=post&amp;s=list&amp;pid=42">next</a>
    `;

    global.fetch = jest.fn(async (input) => {
      const url = String(input);
      if (url.includes('page=dapi')) {
        return new Response(xmlOffline, { status: 200 });
      }
      return new Response(htmlPage, { status: 200 });
    }) as unknown as typeof fetch;

    const result = await fetchRealbooruPhotos({ page: 0, limit: 30, tags: 'beach' });
    expect(result.items).toHaveLength(1);
    expect(result.items[0].id).toBe('2001');
    expect(result.hasMore).toBe(true);
  });

  it('filters muted tags client-side from API responses', async () => {
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify([
          {
            id: 1,
            directory: '01/02',
            image: 'keep.jpg',
            tags: 'sunny beach',
          },
          {
            id: 2,
            directory: '01/02',
            image: 'drop.jpg',
            tags: 'sunny spam',
          },
        ]),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const result = await fetchRealbooruPhotos({
      page: 0,
      limit: 30,
      tags: 'sunny',
      mutedTags: ['spam'],
    });
    expect(result.items.map((item) => item.id)).toEqual(['1']);
  });

  it('sends straight-sapphic exclusions and filters trans/femboy posts by default, while allowing opt-in all', async () => {
    const requestedUrls: string[] = [];
    global.fetch = jest.fn(async (input) => {
      requestedUrls.push(String(input));
      return new Response(
        JSON.stringify([
          {
            id: 1,
            directory: '01/02',
            image: 'woman.jpg',
            tags: '1girl solo model',
          },
          {
            id: 2,
            directory: '01/02',
            image: 'trans.jpg',
            tags: '3trans transgender selfie',
          },
          {
            id: 3,
            directory: '01/02',
            image: 'femboy.jpg',
            tags: '1boy femboy male_only',
          },
        ]),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const filtered = await fetchRealbooruPhotos({ page: 0, limit: 30 });
    expect(filtered.items.map((item) => item.id)).toEqual(['1']);
    expect(decodeURIComponent(requestedUrls[0])).toContain('-transgender');
    expect(decodeURIComponent(requestedUrls[0])).toContain('-femboy');

    const optInAll = await fetchRealbooruPhotos({
      page: 0,
      limit: 30,
      photoContentFilter: 'all',
    });
    expect(optInAll.items.map((item) => item.id)).toEqual(['1', '2', '3']);
  });
});

describe('getPhotoImageSource', () => {
  it('attaches Realbooru Referer without affecting other providers', () => {
    expect(
      getPhotoImageSource('https://realbooru.com/thumbnails/1/2/thumbnail_a.jpg'),
    ).toEqual({
      uri: 'https://realbooru.com/thumbnails/1/2/thumbnail_a.jpg',
      headers: { Referer: 'https://realbooru.com/' },
    });
    expect(getPhotoImageSource('https://static.eporner.com/a.jpg')).toEqual({
      uri: 'https://static.eporner.com/a.jpg',
    });
  });
});

describe('usePhotosStore', () => {
  it('toggles favorite photos, updates resolved URL, respects incognito tags, and resets', () => {
    const sample = {
      id: '99',
      imageUrl: 'https://realbooru.com/thumbnails/1/2/thumbnail_x.jpg',
      thumbnailUrl: 'https://realbooru.com/thumbnails/1/2/thumbnail_x.jpg',
      width: 800,
      height: 1000,
      tags: ['demo'],
      source: 'realbooru' as const,
    };

    expect(usePhotosStore.getState().toggleFavoritePhoto(sample)).toBe(true);
    expect(usePhotosStore.getState().favoritePhotos).toHaveLength(1);

    usePhotosStore.getState().updatePhotoImageUrl('99', 'https://realbooru.com/images/1/2/x.jpeg');
    expect(usePhotosStore.getState().favoritePhotos[0].imageUrl).toBe(
      'https://realbooru.com/images/1/2/x.jpeg',
    );

    usePhotosStore.getState().addRecentPhotoTag('sunset', true);
    expect(usePhotosStore.getState().recentPhotoTags).toHaveLength(0);

    usePhotosStore.getState().addRecentPhotoTag('sunset', false);
    expect(usePhotosStore.getState().recentPhotoTags).toEqual(['sunset']);

    usePhotosStore.getState().toggleGridColumns();
    expect(usePhotosStore.getState().gridColumns).toBe(3);

    expect(usePhotosStore.getState().toggleFavoritePhoto(sample)).toBe(false);
    expect(usePhotosStore.getState().favoritePhotos).toHaveLength(0);
    expect(usePhotosStore.getState().photosById['99']).toBeUndefined();
  });

  it('manages photo collections, keeps photosById synced, and prunes unreferenced photos', () => {
    const photo = {
      id: '55',
      imageUrl: 'https://realbooru.com/thumbnails/1/2/thumbnail_c.jpg',
      thumbnailUrl: 'https://realbooru.com/thumbnails/1/2/thumbnail_c.jpg',
      width: 800,
      height: 1000,
      tags: ['studio'],
      source: 'realbooru' as const,
    };

    const col = usePhotosStore.getState().createPhotoCollection('Moodboard');
    expect(col).not.toBeNull();
    if (!col) return;

    expect(usePhotosStore.getState().togglePhotoInCollection(col.id, photo)).toBe(true);
    expect(usePhotosStore.getState().photoCollections[0].photoIds).toEqual(['55']);
    expect(usePhotosStore.getState().photosById['55'].id).toBe('55');

    usePhotosStore
      .getState()
      .updatePhotoImageUrl('55', 'https://realbooru.com/images/1/2/c.jpeg');
    expect(usePhotosStore.getState().photosById['55'].imageUrl).toBe(
      'https://realbooru.com/images/1/2/c.jpeg',
    );

    usePhotosStore.getState().renamePhotoCollection(col.id, 'Favorites');
    expect(usePhotosStore.getState().photoCollections[0].name).toBe('Favorites');

    usePhotosStore.getState().removePhotoFromCollection(col.id, '55');
    expect(usePhotosStore.getState().photoCollections[0].photoIds).toEqual([]);
    expect(usePhotosStore.getState().photosById['55']).toBeUndefined();

    usePhotosStore.getState().togglePhotoInCollection(col.id, photo);
    expect(usePhotosStore.getState().photosById['55']).toBeDefined();
    usePhotosStore.getState().deletePhotoCollection(col.id);
    expect(usePhotosStore.getState().photoCollections).toEqual([]);
    expect(usePhotosStore.getState().photosById['55']).toBeUndefined();
  });
});
