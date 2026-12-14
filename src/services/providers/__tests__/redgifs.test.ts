import {
  getPhotoImageSource,
  REDGIFS_REFERER,
  REDGIFS_USER_AGENT,
} from '@/utils/imageSource';
import { fetchPhotosByProvider } from '../photoRegistry';
import {
  buildRedgifsTagsParam,
  decodeJwtExpMs,
  fetchRedgifsPhotos,
  fetchRedgifsTrendingTags,
  getRedgifsAnonToken,
  normalizeRedgifsItem,
  resetRedgifsRuntimeCache,
} from '../redgifs';
import { resetRealbooruRuntimeCache } from '../realbooru';

const originalFetch = global.fetch;

function makeFakeJwt(payload: Record<string, unknown>): string {
  const toBase64Url = (obj: Record<string, unknown>): string =>
    Buffer.from(JSON.stringify(obj), 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');

  return `${toBase64Url({ alg: 'HS256', typ: 'JWT' })}.${toBase64Url(payload)}.sig`;
}

function getHeader(headers: HeadersInit | undefined, name: string): string | undefined {
  if (!headers) return undefined;
  if (headers instanceof Headers) return headers.get(name) ?? undefined;
  if (Array.isArray(headers)) {
    const pair = headers.find(([k]) => k.toLowerCase() === name.toLowerCase());
    return pair?.[1];
  }
  const key = Object.keys(headers).find((k) => k.toLowerCase() === name.toLowerCase());
  return key ? headers[key] : undefined;
}

afterEach(() => {
  global.fetch = originalFetch;
  resetRedgifsRuntimeCache();
  resetRealbooruRuntimeCache();
});

describe('decodeJwtExpMs', () => {
  it('decodes JWT exp in milliseconds and rejects malformed tokens', () => {
    const expSec = Math.floor(Date.now() / 1000) + 3600;
    const jwt = makeFakeJwt({ exp: expSec, sub: 'client/test' });
    expect(decodeJwtExpMs(jwt)).toBe(expSec * 1000);
    expect(decodeJwtExpMs(makeFakeJwt({ sub: 'no-exp' }))).toBeNull();
    expect(decodeJwtExpMs('not-a-jwt')).toBeNull();
    expect(decodeJwtExpMs('a.!!!.c')).toBeNull();
  });
});

describe('getRedgifsAnonToken', () => {
  it('caches valid token, deduplicates concurrent calls, supports force refresh, and sends User-Agent', async () => {
    const expSec = Math.floor(Date.now() / 1000) + 3600;
    let authCalls = 0;

    global.fetch = jest.fn(async (_url, init) => {
      authCalls += 1;
      expect(getHeader(init?.headers, 'User-Agent')).toBe(REDGIFS_USER_AGENT);
      return new Response(
        JSON.stringify({ token: makeFakeJwt({ exp: expSec, seq: authCalls }) }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const [t1, t2] = await Promise.all([getRedgifsAnonToken(), getRedgifsAnonToken()]);
    expect(t1).toBe(t2);
    expect(authCalls).toBe(1);

    const t3 = await getRedgifsAnonToken();
    expect(t3).toBe(t1);
    expect(authCalls).toBe(1);

    const t4 = await getRedgifsAnonToken(true);
    expect(t4).not.toBe(t1);
    expect(authCalls).toBe(2);
  });
});

describe('buildRedgifsTagsParam', () => {
  it('converts underscores to spaces, strips # and negation tags, deduplicates, and appends contentPreference', () => {
    expect(
      buildRedgifsTagsParam(' #Big_Tits , -video, tattoo, big tits ', 'amateur'),
    ).toBe('Big Tits,tattoo,amateur');
    expect(buildRedgifsTagsParam('', 'standard')).toBe('');
    expect(buildRedgifsTagsParam('', 'include-all')).toBe('');
    expect(buildRedgifsTagsParam('gay', 'gay-only')).toBe('gay');
  });
});

describe('normalizeRedgifsItem', () => {
  it('maps type=2 native photos to hd + thumbnail with kind=photo', () => {
    const item = normalizeRedgifsItem({
      id: 'virtuousmenacingpika',
      type: 2,
      width: 1276,
      height: 722,
      tags: ['Brunette', 'Redhead', 'brunette'],
      urls: {
        hd: 'https://media.redgifs.com/VirtuousMenacingPika-large.jpg',
        sd: 'https://media.redgifs.com/VirtuousMenacingPika-medium.jpg',
        poster: 'https://media.redgifs.com/VirtuousMenacingPika-medium.jpg',
        thumbnail: 'https://media.redgifs.com/VirtuousMenacingPika-small.jpg',
      },
    });
    expect(item).toEqual({
      id: 'virtuousmenacingpika',
      imageUrl: 'https://media.redgifs.com/VirtuousMenacingPika-large.jpg',
      thumbnailUrl: 'https://media.redgifs.com/VirtuousMenacingPika-small.jpg',
      width: 1276,
      height: 722,
      tags: ['Brunette', 'Redhead'],
      source: 'redgifs',
      kind: 'photo',
    });
  });

  it('maps type=1 video items to poster + thumbnail with kind=still and never uses mp4 URLs', () => {
    const item = normalizeRedgifsItem({
      id: 'crispmedicallimpkin',
      type: 1,
      width: 1080,
      height: 1920,
      tags: ['Alt', 'Goth'],
      urls: {
        hd: 'https://media.redgifs.com/CrispMedicalLimpkin.mp4',
        sd: 'https://media.redgifs.com/CrispMedicalLimpkin-mobile.mp4',
        poster: 'https://media.redgifs.com/CrispMedicalLimpkin-poster.jpg',
        thumbnail: 'https://media.redgifs.com/CrispMedicalLimpkin-mobile.jpg',
      },
    });
    expect(item).toEqual({
      id: 'crispmedicallimpkin',
      imageUrl: 'https://media.redgifs.com/CrispMedicalLimpkin-poster.jpg',
      thumbnailUrl: 'https://media.redgifs.com/CrispMedicalLimpkin-mobile.jpg',
      width: 1080,
      height: 1920,
      tags: ['Alt', 'Goth'],
      source: 'redgifs',
      kind: 'still',
    });
  });

  it('drops items that only expose video URLs', () => {
    expect(
      normalizeRedgifsItem({
        id: 'onlymp4',
        type: 1,
        urls: {
          hd: 'https://media.redgifs.com/Only.mp4',
          sd: 'https://media.redgifs.com/Only-mobile.mp4',
        },
      }),
    ).toBeNull();
  });
});

describe('fetchRedgifsPhotos', () => {
  it('refreshes token once and retries automatically on HTTP 401', async () => {
    const expSec = Math.floor(Date.now() / 1000) + 3600;
    const staleToken = makeFakeJwt({ exp: expSec, v: 1 });
    const freshToken = makeFakeJwt({ exp: expSec, v: 2 });
    let authCount = 0;
    let searchCount = 0;

    global.fetch = jest.fn(async (input, init) => {
      const url = String(input);
      if (url.includes('/auth/temporary')) {
        authCount += 1;
        return new Response(
          JSON.stringify({ token: authCount === 1 ? staleToken : freshToken }),
          { status: 200 },
        );
      }
      searchCount += 1;
      expect(getHeader(init?.headers, 'User-Agent')).toBe(REDGIFS_USER_AGENT);
      if (searchCount === 1) {
        return new Response('Unauthorized', { status: 401 });
      }
      expect(getHeader(init?.headers, 'Authorization')).toBe(`Bearer ${freshToken}`);
      return new Response(
        JSON.stringify({
          page: 1,
          pages: 10,
          gifs: [
            {
              id: 'retried1',
              type: 2,
              urls: {
                hd: 'https://media.redgifs.com/Retried1-large.jpg',
                thumbnail: 'https://media.redgifs.com/Retried1-small.jpg',
              },
              tags: ['Studio'],
            },
          ],
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const result = await fetchRedgifsPhotos({
      page: 0,
      limit: 20,
      mediaFilter: 'photos',
    });
    expect(authCount).toBe(2);
    expect(searchCount).toBe(2);
    expect(result.items.map((i) => i.id)).toEqual(['retried1']);
    expect(result.hasMore).toBe(true);
  });

  it('interleaves type=i and type=g in all mode, uses page < pages for hasMore, and filters muted tags', async () => {
    const expSec = Math.floor(Date.now() / 1000) + 3600;

    global.fetch = jest.fn(async (input) => {
      const url = String(input);
      if (url.includes('/auth/temporary')) {
        return new Response(JSON.stringify({ token: makeFakeJwt({ exp: expSec }) }), {
          status: 200,
        });
      }
      expect(url).toContain('page=2'); // internal page=1 -> API page=2
      if (url.includes('type=i')) {
        return new Response(
          JSON.stringify({
            page: 2,
            pages: 50,
            gifs: [
              {
                id: 'img1',
                type: 2,
                tags: ['Sunny'],
                urls: {
                  hd: 'https://media.redgifs.com/Img1-large.jpg',
                  thumbnail: 'https://media.redgifs.com/Img1-small.jpg',
                },
              },
              {
                id: 'img_muted',
                type: 2,
                tags: ['Spam'],
                urls: {
                  hd: 'https://media.redgifs.com/ImgMuted-large.jpg',
                  thumbnail: 'https://media.redgifs.com/ImgMuted-small.jpg',
                },
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          page: 2,
          pages: 2,
          gifs: [
            {
              id: 'still1',
              type: 1,
              tags: ['Warm'],
              urls: {
                hd: 'https://media.redgifs.com/Still1.mp4',
                poster: 'https://media.redgifs.com/Still1-poster.jpg',
                thumbnail: 'https://media.redgifs.com/Still1-mobile.jpg',
              },
            },
          ],
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const result = await fetchRedgifsPhotos({
      page: 1,
      limit: 30,
      mediaFilter: 'all',
      mutedTags: ['spam'],
    });
    expect(result.page).toBe(1);
    expect(result.items.map((i) => i.id)).toEqual(['img1', 'still1']);
    expect(result.items[0].kind).toBe('photo');
    expect(result.items[1].kind).toBe('still');
    expect(result.hasMore).toBe(true); // 2 < 50 even though fewer than limit items returned
  });

  it('filters gay, animated, and extreme items under default straight-sapphic filter and allows opt-in all', async () => {
    const expSec = Math.floor(Date.now() / 1000) + 3600;
    const payload = {
      page: 1,
      pages: 3,
      gifs: [
        {
          id: 'keep_straight',
          type: 2,
          sexuality: ['straight'],
          tags: ['Brunette', 'Selfie'],
          urls: {
            hd: 'https://media.redgifs.com/KeepStraight-large.jpg',
            thumbnail: 'https://media.redgifs.com/KeepStraight-small.jpg',
          },
        },
        {
          id: 'keep_sapphic',
          type: 2,
          sexuality: ['lesbian'],
          tags: ['Redhead'],
          urls: {
            hd: 'https://media.redgifs.com/KeepSapphic-large.jpg',
            thumbnail: 'https://media.redgifs.com/KeepSapphic-small.jpg',
          },
        },
        {
          id: 'drop_gay',
          type: 2,
          sexuality: ['gay'],
          tags: ['Amateur'],
          urls: {
            hd: 'https://media.redgifs.com/DropGay-large.jpg',
            thumbnail: 'https://media.redgifs.com/DropGay-small.jpg',
          },
        },
        {
          id: 'drop_animated',
          type: 2,
          sexuality: ['animated'],
          tags: ['3D'],
          urls: {
            hd: 'https://media.redgifs.com/DropAnim-large.jpg',
            thumbnail: 'https://media.redgifs.com/DropAnim-small.jpg',
          },
        },
        {
          id: 'drop_extreme',
          type: 2,
          sexuality: ['straight'],
          tags: ['Selfie', 'scat'],
          urls: {
            hd: 'https://media.redgifs.com/DropExtreme-large.jpg',
            thumbnail: 'https://media.redgifs.com/DropExtreme-small.jpg',
          },
        },
      ],
    };

    global.fetch = jest.fn(async (input) => {
      const url = String(input);
      if (url.includes('/auth/temporary')) {
        return new Response(JSON.stringify({ token: makeFakeJwt({ exp: expSec }) }), {
          status: 200,
        });
      }
      return new Response(JSON.stringify(payload), { status: 200 });
    }) as unknown as typeof fetch;

    const defaultRes = await fetchRedgifsPhotos({
      page: 0,
      limit: 20,
      mediaFilter: 'photos',
    });
    expect(defaultRes.items.map((i) => i.id)).toEqual(['keep_straight', 'keep_sapphic']);

    const allUnshieldedRes = await fetchRedgifsPhotos({
      page: 0,
      limit: 20,
      mediaFilter: 'photos',
      photoContentFilter: 'all',
      strictPhotoShield: false,
    });
    expect(allUnshieldedRes.items).toHaveLength(5);
  });
});

describe('fetchRedgifsTrendingTags', () => {
  it('fetches and caches unique trending tag names', async () => {
    const expSec = Math.floor(Date.now() / 1000) + 3600;
    let tagCalls = 0;

    global.fetch = jest.fn(async (input) => {
      const url = String(input);
      if (url.includes('/auth/temporary')) {
        return new Response(JSON.stringify({ token: makeFakeJwt({ exp: expSec }) }), {
          status: 200,
        });
      }
      tagCalls += 1;
      return new Response(
        JSON.stringify({
          tags: [{ name: 'Redhead' }, { name: 'redhead' }, { name: 'Studio' }, { name: '' }],
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    expect(await fetchRedgifsTrendingTags()).toEqual(['Redhead', 'Studio']);
    expect(await fetchRedgifsTrendingTags()).toEqual(['Redhead', 'Studio']);
    expect(tagCalls).toBe(1);
  });
});

describe('fetchPhotosByProvider', () => {
  it('interleaves RedGIFs and Realbooru in all mode and succeeds when one provider fails', async () => {
    const expSec = Math.floor(Date.now() / 1000) + 3600;

    global.fetch = jest.fn(async (input) => {
      const url = String(input);
      if (url.includes('api.redgifs.com/v2/auth/temporary')) {
        return new Response(JSON.stringify({ token: makeFakeJwt({ exp: expSec }) }), {
          status: 200,
        });
      }
      if (url.includes('api.redgifs.com/v2/gifs/search')) {
        return new Response(
          JSON.stringify({
            page: 1,
            pages: 5,
            gifs: [
              {
                id: 'rg1',
                type: 2,
                tags: ['Glow'],
                urls: {
                  hd: 'https://media.redgifs.com/Rg1-large.jpg',
                  thumbnail: 'https://media.redgifs.com/Rg1-small.jpg',
                },
              },
            ],
          }),
          { status: 200 },
        );
      }
      throw new Error('Realbooru down');
    }) as unknown as typeof fetch;

    const result = await fetchPhotosByProvider('all', {
      page: 0,
      limit: 20,
      mediaFilter: 'photos',
    });
    expect(result.items.map((i) => `${i.source}:${i.id}`)).toEqual(['redgifs:rg1']);
    expect(result.hasMore).toBe(true);
  });
});

describe('getPhotoImageSource for RedGIFs', () => {
  it('attaches RedGIFs Referer and User-Agent headers', () => {
    expect(
      getPhotoImageSource('https://media.redgifs.com/Test-large.jpg'),
    ).toEqual({
      uri: 'https://media.redgifs.com/Test-large.jpg',
      headers: { Referer: REDGIFS_REFERER, 'User-Agent': REDGIFS_USER_AGENT },
    });
    expect(
      getPhotoImageSource('https://example.com/pic.jpg', 'redgifs'),
    ).toEqual({
      uri: 'https://example.com/pic.jpg',
      headers: { Referer: REDGIFS_REFERER, 'User-Agent': REDGIFS_USER_AGENT },
    });
  });
});
