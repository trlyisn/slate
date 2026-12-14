import {
  buildEpornerDetailUrl,
  buildEpornerSearchUrl,
  formatDuration,
  normalizeEpornerVideo,
} from '../eporner';
import { getDefaultProvider, getProvider, getProviders } from '../registry';

describe('formatDuration', () => {
  it('formats minutes and seconds cleanly', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(75)).toBe('1:15');
    expect(formatDuration(605)).toBe('10:05');
  });

  it('formats hours when >= 3600 seconds', () => {
    expect(formatDuration(3661)).toBe('1:01:01');
  });
});

describe('buildEpornerSearchUrl', () => {
  it('defaults to query=all, thumbsize=big, format=json, lq=0, gay=0', () => {
    const url = new URL(
      buildEpornerSearchUrl({
        page: 1,
        sort: 'popular',
      }),
    );
    expect(url.origin + url.pathname).toBe('https://www.eporner.com/api/v2/video/search/');
    expect(url.searchParams.get('query')).toBe('all');
    expect(url.searchParams.get('order')).toBe('most-popular');
    expect(url.searchParams.get('thumbsize')).toBe('big');
    expect(url.searchParams.get('format')).toBe('json');
    expect(url.searchParams.get('lq')).toBe('0');
    expect(url.searchParams.get('gay')).toBe('0');
    expect(url.searchParams.get('per_page')).toBe('30');
  });

  it('maps sorts, HD toggle, contentPreference, and tag override', () => {
    const url = new URL(
      buildEpornerSearchUrl({
        query: 'ignored',
        tag: '4k',
        page: 3,
        perPage: 20,
        sort: 'top-rated',
        hdOnly: false,
        contentPreference: 'include-all',
      }),
    );
    expect(url.searchParams.get('query')).toBe('4k');
    expect(url.searchParams.get('page')).toBe('3');
    expect(url.searchParams.get('per_page')).toBe('20');
    expect(url.searchParams.get('order')).toBe('top-rated');
    expect(url.searchParams.get('lq')).toBe('1');
    expect(url.searchParams.get('gay')).toBe('1');
  });

  it('composes category keywords cleanly across all content preferences', () => {
    const cases: {
      pref: Parameters<typeof buildEpornerSearchUrl>[0]['contentPreference'];
      expectedQuery: string;
      expectedGay: string;
    }[] = [
      { pref: 'standard', expectedQuery: 'all', expectedGay: '0' },
      { pref: 'include-all', expectedQuery: 'all', expectedGay: '1' },
      { pref: 'gay-only', expectedQuery: 'gay', expectedGay: '2' },
      { pref: 'lesbian', expectedQuery: 'lesbian', expectedGay: '1' },
      { pref: 'trans', expectedQuery: 'shemale', expectedGay: '1' },
      { pref: 'hentai', expectedQuery: 'hentai', expectedGay: '1' },
      { pref: 'vr', expectedQuery: 'vr', expectedGay: '1' },
      { pref: 'amateur', expectedQuery: 'amateur', expectedGay: '0' },
    ];

    for (const c of cases) {
      const url = new URL(
        buildEpornerSearchUrl({
          page: 1,
          sort: 'popular',
          contentPreference: c.pref,
        }),
      );
      expect(url.searchParams.get('query')).toBe(c.expectedQuery);
      expect(url.searchParams.get('gay')).toBe(c.expectedGay);
    }
  });

  it('combines content filter keyword with search query without duplicating it', () => {
    const combined = new URL(
      buildEpornerSearchUrl({
        query: '4k',
        page: 1,
        sort: 'popular',
        contentPreference: 'gay-only',
      }),
    );
    expect(combined.searchParams.get('query')).toBe('4k gay');
    expect(combined.searchParams.get('gay')).toBe('2');

    const deduped = new URL(
      buildEpornerSearchUrl({
        query: 'gay 4k',
        page: 1,
        sort: 'popular',
        contentPreference: 'gay-only',
      }),
    );
    expect(deduped.searchParams.get('query')).toBe('gay 4k');
    expect(deduped.searchParams.get('gay')).toBe('2');
  });

  it('builds detail URL cleanly', () => {
    const url = new URL(buildEpornerDetailUrl('abc123'));
    expect(url.pathname).toBe('/api/v2/video/id/');
    expect(url.searchParams.get('id')).toBe('abc123');
    expect(url.searchParams.get('thumbsize')).toBe('big');
    expect(url.searchParams.get('format')).toBe('json');
  });
});

describe('normalizeEpornerVideo', () => {
  it('returns null when id is missing', () => {
    expect(normalizeEpornerVideo({ title: 'No ID' })).toBeNull();
  });

  it('normalizes fields, scales 0-5 rate to percentage, and parses deduplicated tags', () => {
    const item = normalizeEpornerVideo({
      id: 'xyz789',
      title: 'Sample 4K Clip',
      keywords: '4k, pov, POV,  amateur , , ',
      views: 152340,
      rate: '4.6',
      length_sec: 745,
      length_min: '12:25',
      added: '2026-10-01 10:00:00',
      url: 'https://www.eporner.com/video-xyz789/sample/',
      embed: 'https://www.eporner.com/embed/xyz789/',
      default_thumb: { src: 'https://static-eu.eporner.com/thumbs/1.jpg' },
      thumbs: [{ src: 'https://static-eu.eporner.com/thumbs/2.jpg' }],
    });

    expect(item).not.toBeNull();
    expect(item?.id).toBe('xyz789');
    expect(item?.providerId).toBe('eporner');
    expect(item?.embedUrl).toBe('https://www.eporner.com/embed/xyz789/');
    expect(item?.durationFormatted).toBe('12:25');
    expect(item?.rating).toBe(92);
    expect(item?.qualityBadge).toBe('4K');
    expect(item?.tags).toEqual(['4k', 'pov', 'amateur']);
    expect(item?.views).toBe(152340);
  });

  it('falls back to safe constructed embed URL if raw embed is missing or untrusted', () => {
    const missing = normalizeEpornerVideo({ id: 'id1', title: 'Test' });
    expect(missing?.embedUrl).toBe('https://www.eporner.com/embed/id1/');

    const evil = normalizeEpornerVideo({
      id: 'id2',
      title: 'Evil Embed',
      embed: 'https://evil-ads.example/embed/id2/',
    });
    expect(evil?.embedUrl).toBe('https://www.eporner.com/embed/id2/');
  });
});

describe('ProviderRegistry', () => {
  it('registers eporner as default provider', () => {
    expect(getDefaultProvider().id).toBe('eporner');
    expect(getProvider('eporner')?.name).toBe('Eporner');
    expect(getProvider('unknown')).toBeUndefined();
    expect(getProviders().length).toBeGreaterThanOrEqual(1);
  });
});
