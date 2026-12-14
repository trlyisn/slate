import { getThumbnailImageSource } from '@/utils/imageSource';
import { createAllSourcesProvider, interleaveItems } from '../allSources';
import {
  buildRedtubeDetailUrl,
  buildRedtubeSearchUrl,
  extractRedtubePosterFromHtml,
  isValidRedtubeThumbUrl,
  normalizeRedtubeVideo,
  parseDurationToSeconds,
} from '../redtube';
import { getConcreteProviders, getProvider, getProviders } from '../registry';
import type { MediaItem, MediaProvider } from '../types';

const makeItem = (providerId: string, id: string): MediaItem => ({
  id,
  providerId,
  title: `${providerId} ${id}`,
  embedUrl: `https://example.com/${id}`,
  sourceUrl: `https://example.com/${id}`,
  thumbnailUrl: `https://example.com/${id}.jpg`,
  durationSec: 60,
  durationFormatted: '1:00',
  tags: [],
});

describe('parseDurationToSeconds', () => {
  it('parses MM:SS and H:MM:SS cleanly', () => {
    expect(parseDurationToSeconds('5:06')).toBe(306);
    expect(parseDurationToSeconds('1:02:03')).toBe(3723);
    expect(parseDurationToSeconds('invalid')).toBe(0);
    expect(parseDurationToSeconds(undefined)).toBe(0);
  });
});

describe('buildRedtubeSearchUrl', () => {
  it('maps sorts, default search index, and HD tag cleanly', () => {
    const hdUrl = new URL(
      buildRedtubeSearchUrl({
        page: 2,
        sort: 'top-rated',
        hdOnly: true,
      }),
    );
    expect(hdUrl.searchParams.get('data')).toBe('redtube.Videos.searchVideos');
    expect(hdUrl.searchParams.get('ordering')).toBe('rating');
    expect(hdUrl.searchParams.get('page')).toBe('2');
    expect(hdUrl.searchParams.get('tags[]')).toBe('hd');
    expect(hdUrl.searchParams.get('search')).toBe('hd');

    const nonHdUrl = new URL(
      buildRedtubeSearchUrl({
        page: 1,
        sort: 'popular',
        hdOnly: false,
      }),
    );
    expect(nonHdUrl.searchParams.get('search')).toBe('hot');
    expect(nonHdUrl.searchParams.get('tags[]')).toBeNull();
  });

  it('maps content preferences across feed and combined search modes', () => {
    const lesbianFeed = new URL(
      buildRedtubeSearchUrl({
        page: 1,
        sort: 'popular',
        contentPreference: 'lesbian',
      }),
    );
    expect(lesbianFeed.searchParams.get('search')).toBe('lesbian');
    expect(lesbianFeed.searchParams.get('category')).toBeNull();

    const gaySearch = new URL(
      buildRedtubeSearchUrl({
        query: '4k',
        page: 1,
        sort: 'latest',
        contentPreference: 'gay-only',
        hdOnly: false,
      }),
    );
    expect(gaySearch.searchParams.get('search')).toBe('4k gay');
    expect(gaySearch.searchParams.get('ordering')).toBe('newest');
    expect(gaySearch.searchParams.get('tags[]')).toBeNull();

    const deduped = new URL(
      buildRedtubeSearchUrl({
        query: 'vr pov',
        page: 1,
        sort: 'popular',
        contentPreference: 'vr',
      }),
    );
    expect(deduped.searchParams.get('search')).toBe('vr pov');
  });

  it('builds detail URL cleanly', () => {
    const url = new URL(buildRedtubeDetailUrl('317681621'));
    expect(url.searchParams.get('data')).toBe('redtube.Videos.getVideoById');
    expect(url.searchParams.get('video_id')).toBe('317681621');
  });
});

describe('normalizeRedtubeVideo', () => {
  it('normalizes wrapped search results with object tags and preview frames', () => {
    const item = normalizeRedtubeVideo({
      video: {
        video_id: '12345',
        title: 'RedTube 4K Sample',
        duration: '10:30',
        views: 98000,
        rating: '96.4',
        url: 'https://www.redtube.com/12345',
        embed_url: 'https://embed.redtube.com/?id=12345',
        default_thumb: 'https://ei-ph.rdtcdn.com/thumb1.jpg',
        thumbs: [
          { src: 'https://ei-ph.rdtcdn.com/thumb1.jpg' },
          { src: 'https://ei-ph.rdtcdn.com/thumb2.jpg' },
          { src: 'https://ei-ph.rdtcdn.com/thumb2.jpg' },
        ],
        tags: [{ tag_name: '4k' }, { tag_name: 'Amateur' }, { tag_name: 'amateur' }],
      },
    });
    expect(item).not.toBeNull();
    expect(item?.providerId).toBe('redtube');
    expect(item?.durationSec).toBe(630);
    expect(item?.rating).toBe(96);
    expect(item?.qualityBadge).toBe('4K');
    expect(item?.previewThumbs).toHaveLength(2);
    expect(item?.tags).toEqual(['4k', 'Amateur']);
  });

  it('normalizes detail results with string tags and drops zero rating & untrusted embeds', () => {
    const item = normalizeRedtubeVideo({
      video_id: 99,
      title: 'Clip',
      duration: '1:00',
      rating: 0,
      embed_url: 'https://evil-ads.example/embed',
      tags: ['HD', 'Solo'],
    });
    expect(item?.id).toBe('99');
    expect(item?.rating).toBeUndefined();
    expect(item?.embedUrl).toBe('https://embed.redtube.com/?id=99');
    expect(item?.qualityBadge).toBe('HD');
    expect(item?.tags).toEqual(['HD', 'Solo']);
  });

  it('filters out broken /videos// thumbnail URLs', () => {
    expect(
      isValidRedtubeThumbUrl(
        'https://ei-ph.rdtcdn.com/videos//original/(m=e0YH8f)(mh=yXFAYustF-LlVwlH)0.jpg',
      ),
    ).toBe(false);
    expect(
      isValidRedtubeThumbUrl(
        'https://ei-ph.rdtcdn.com/videos/202207/04/411128361/original/(m=e0YH8f)(mh=8QIywgehBcBbVsfE)6.jpg',
      ),
    ).toBe(true);
    expect(
      isValidRedtubeThumbUrl(
        'https://pix-cdn77.rdtcdn.com/c6531/videos/202612/08/72087205/original_72087205.mp4/plain/rs:fit:320:180/vts:683?hash=abc=&validto=123',
      ),
    ).toBe(true);

    const item = normalizeRedtubeVideo({
      video_id: '317722761',
      title: 'Fresh Upload',
      duration: '5:00',
      default_thumb:
        'https://ei-ph.rdtcdn.com/videos//original/(m=e0YH8f)(mh=yXFAYustF-LlVwlH)0.jpg',
      thumb: 'https://ei-ph.rdtcdn.com/videos//original/(m=e0YH8f)(mh=yXFAYustF-LlVwlH)0.jpg',
      thumbs: [
        {
          src: 'https://ei-ph.rdtcdn.com/videos//original/(m=eWgr9f)(mh=oP6tkhjZlO3GhHum)1.jpg',
        },
      ],
    });
    expect(item?.thumbnailUrl).toBe('');
    expect(item?.previewThumbs).toBeUndefined();
  });
});

describe('extractRedtubePosterFromHtml and getThumbnailImageSource', () => {
  it('unescapes image_url and og:image poster URLs from embed HTML', () => {
    const fromImageUrl = extractRedtubePosterFromHtml(
      '{"image_url":"https:\\/\\/pix-cdn77.rdtcdn.com\\/c6531\\/videos\\/202612\\/08\\/72087205\\/original.mp4\\/plain\\/rs:fit:320:180?hash=abc&amp;validto=999"}',
    );
    expect(fromImageUrl).toBe(
      'https://pix-cdn77.rdtcdn.com/c6531/videos/202612/08/72087205/original.mp4/plain/rs:fit:320:180?hash=abc&validto=999',
    );

    const fromOg = extractRedtubePosterFromHtml(
      '<meta property="og:image" content="https://pix-cdn77.rdtcdn.com/poster.jpg?a=1&amp;b=2" />',
    );
    expect(fromOg).toBe('https://pix-cdn77.rdtcdn.com/poster.jpg?a=1&b=2');
  });

  it('attaches RedTube Referer header only for RedTube / rdtcdn.com URLs', () => {
    expect(
      getThumbnailImageSource('https://pix-cdn77.rdtcdn.com/test.jpg', 'redtube'),
    ).toEqual({
      uri: 'https://pix-cdn77.rdtcdn.com/test.jpg',
      headers: { Referer: 'https://embed.redtube.com/' },
    });
    expect(getThumbnailImageSource('https://ei-ph.rdtcdn.com/test.jpg')).toEqual({
      uri: 'https://ei-ph.rdtcdn.com/test.jpg',
      headers: { Referer: 'https://embed.redtube.com/' },
    });
    expect(
      getThumbnailImageSource('https://static-eu.eporner.com/thumb.jpg', 'eporner'),
    ).toEqual({
      uri: 'https://static-eu.eporner.com/thumb.jpg',
    });
  });
});

describe('allSourcesProvider and registry', () => {
  it('interleaves lists round-robin', () => {
    const out = interleaveItems([
      [makeItem('eporner', 'e1'), makeItem('eporner', 'e2')],
      [makeItem('redtube', 'r1')],
    ]);
    expect(out.map((i) => i.id)).toEqual(['e1', 'r1', 'e2']);
  });

  it('stays resilient when one provider fails', async () => {
    const okProvider: MediaProvider = {
      id: 'eporner',
      name: 'Eporner',
      description: '',
      baseUrl: '',
      supportedSorts: ['popular'],
      popularTags: [],
      webViewPolicy: { allowedHosts: [], allowedHostSuffixes: [] },
      getFeed: async () => ({ items: [makeItem('eporner', 'ok1')], page: 1, hasMore: true }),
      search: async () => ({ items: [makeItem('eporner', 'ok1')], page: 1, hasMore: true }),
      getById: async () => null,
    };
    const failingProvider: MediaProvider = {
      ...okProvider,
      id: 'redtube',
      name: 'RedTube',
      getFeed: async () => {
        throw new Error('timeout');
      },
      search: async () => {
        throw new Error('timeout');
      },
    };
    const blended = createAllSourcesProvider([okProvider, failingProvider]);
    const res = await blended.getFeed({ page: 1, sort: 'popular' });
    expect(res.items.map((i) => i.id)).toEqual(['ok1']);
    expect(res.hasMore).toBe(true);
  });

  it('registers all, eporner, and redtube cleanly', () => {
    expect(getProviders().map((p) => p.id)).toEqual(['all', 'eporner', 'redtube']);
    expect(getConcreteProviders().map((p) => p.id)).toEqual(['eporner', 'redtube']);
    expect(getProvider('redtube')?.name).toBe('RedTube');
    expect(getProvider('all')?.name).toBe('All Sources');
  });
});
