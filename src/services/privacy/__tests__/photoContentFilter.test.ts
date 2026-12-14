import {
  getRealbooruContentFilterTokens,
  getRedgifsContentFilterTag,
  isPhotoTagSafeForFilter,
  matchesPhotoContentFilter,
} from '../photoContentFilter';

describe('matchesPhotoContentFilter', () => {
  it('allows straight and sapphic items by default while blocking gay, bi, trans, animated, and extreme jumpscares', () => {
    expect(
      matchesPhotoContentFilter({ tags: ['Big Tits', 'Selfie'] }, 'straight-sapphic', true, {
        sexuality: ['straight'],
      }),
    ).toBe(true);

    expect(
      matchesPhotoContentFilter({ tags: ['Brunette', 'Tattoo'] }, 'straight-sapphic', true, {
        sexuality: ['lesbian'],
      }),
    ).toBe(true);

    // Disallowed RedGIFs sexualities
    expect(
      matchesPhotoContentFilter({ tags: ['Amateur'] }, 'straight-sapphic', true, {
        sexuality: ['gay'],
      }),
    ).toBe(false);
    expect(
      matchesPhotoContentFilter({ tags: ['Outdoor'] }, 'straight-sapphic', true, {
        sexuality: ['bisexual'],
      }),
    ).toBe(false);
    expect(
      matchesPhotoContentFilter({ tags: ['3D'] }, 'straight-sapphic', true, {
        sexuality: ['animated'],
      }),
    ).toBe(false);
    expect(
      matchesPhotoContentFilter({ tags: ['Selfie'] }, 'straight-sapphic', true, {
        sexuality: ['trans'],
      }),
    ).toBe(false);

    // Realbooru tag-based filtering (no sexuality metadata)
    expect(
      matchesPhotoContentFilter({ tags: ['3trans', 'breasts', 'selfie'] }, 'straight-sapphic', true),
    ).toBe(false);
    expect(
      matchesPhotoContentFilter({ tags: ['10trans', 'oral', 'pornstar'] }, 'straight-sapphic', true),
    ).toBe(false);
    expect(
      matchesPhotoContentFilter({ tags: ['transgender', 'nude'] }, 'straight-sapphic', true),
    ).toBe(false);
    expect(
      matchesPhotoContentFilter({ tags: ['1boy', 'femboy', 'male_only', 'solo'] }, 'straight-sapphic', true),
    ).toBe(false);
    expect(
      matchesPhotoContentFilter({ tags: ['1boy', 'solo', 'selfie'] }, 'straight-sapphic', true),
    ).toBe(false);

    // Straight couple and solo/duo female remain allowed
    expect(
      matchesPhotoContentFilter({ tags: ['1boy', '1girl', 'couple', 'bedroom'] }, 'straight-sapphic', true),
    ).toBe(true);
    expect(
      matchesPhotoContentFilter({ tags: ['1girl', 'solo', 'model'] }, 'straight-sapphic', true),
    ).toBe(true);
    expect(
      matchesPhotoContentFilter({ tags: ['2girls', 'kissing', 'female'] }, 'straight-sapphic', true),
    ).toBe(true);

    // Extreme jumpscare tags blocked even on straight sexuality
    for (const tag of ['scat', 'gore', 'watersports', 'furry', 'prolapse', 'tentacles']) {
      expect(
        matchesPhotoContentFilter({ tags: ['1girl', tag] }, 'straight-sapphic', true, {
          sexuality: ['straight'],
        }),
      ).toBe(false);
    }
  });

  it('enforces sapphic-only and straight-only filters cleanly', () => {
    expect(
      matchesPhotoContentFilter({ tags: ['2girls', 'lesbian'] }, 'sapphic-only', true, {
        sexuality: ['lesbian'],
      }),
    ).toBe(true);
    expect(
      matchesPhotoContentFilter({ tags: ['1boy', '1girl', 'penis'] }, 'sapphic-only', true),
    ).toBe(false);
    expect(
      matchesPhotoContentFilter({ tags: ['1girl', 'selfie'] }, 'sapphic-only', true, {
        sexuality: ['straight'],
      }),
    ).toBe(false);

    expect(
      matchesPhotoContentFilter({ tags: ['1boy', '1girl'] }, 'straight-only', true, {
        sexuality: ['straight'],
      }),
    ).toBe(true);
    expect(
      matchesPhotoContentFilter({ tags: ['2girls', 'lesbian'] }, 'straight-only', true),
    ).toBe(false);
    expect(
      matchesPhotoContentFilter({ tags: ['girl_on_girl'] }, 'straight-only', true),
    ).toBe(false);
  });

  it('supports opt-in categories and honors strictShield toggle', () => {
    expect(
      matchesPhotoContentFilter({ tags: ['Anime', 'Hentai'] }, 'animated', true, {
        sexuality: ['animated'],
      }),
    ).toBe(true);
    expect(
      matchesPhotoContentFilter({ tags: ['Anime', 'gore'] }, 'animated', true, {
        sexuality: ['animated'],
      }),
    ).toBe(false);
    expect(
      matchesPhotoContentFilter({ tags: ['Trans', 'Selfie'] }, 'trans', true),
    ).toBe(true);
    expect(
      matchesPhotoContentFilter({ tags: ['Gay', 'Solo'] }, 'gay', true),
    ).toBe(true);
    expect(
      matchesPhotoContentFilter({ tags: ['scat'] }, 'all', true),
    ).toBe(false);
    expect(
      matchesPhotoContentFilter({ tags: ['scat'] }, 'all', false),
    ).toBe(true);
  });
});

describe('isPhotoTagSafeForFilter', () => {
  it('hides disallowed and extreme tags in default mode and permits them when opted in', () => {
    expect(isPhotoTagSafeForFilter('Brunette', 'straight-sapphic', true)).toBe(true);
    expect(isPhotoTagSafeForFilter('Femboy', 'straight-sapphic', true)).toBe(false);
    expect(isPhotoTagSafeForFilter('Hentai', 'straight-sapphic', true)).toBe(false);
    expect(isPhotoTagSafeForFilter('scat', 'straight-sapphic', true)).toBe(false);
    expect(isPhotoTagSafeForFilter('scat', 'all', true)).toBe(false);
    expect(isPhotoTagSafeForFilter('scat', 'all', false)).toBe(true);
    expect(isPhotoTagSafeForFilter('Femboy', 'trans', true)).toBe(true);
    expect(isPhotoTagSafeForFilter('Lesbian', 'straight-only', true)).toBe(false);
    expect(isPhotoTagSafeForFilter('Blowjob', 'sapphic-only', true)).toBe(false);
  });
});

describe('provider content filter token helpers', () => {
  it('builds expected Realbooru include/exclude tokens', () => {
    const def = getRealbooruContentFilterTokens('straight-sapphic', false);
    expect(def.include).toEqual([]);
    expect(def.exclude).toContain('-transgender');
    expect(def.exclude).toContain('-gay');
    expect(def.exclude).not.toContain('-lesbian');

    expect(getRealbooruContentFilterTokens('straight-only', false).exclude).toContain('-lesbian');
    expect(getRealbooruContentFilterTokens('sapphic-only', false).include).toEqual(['lesbian']);
    expect(getRealbooruContentFilterTokens('sapphic-only', true).include).toEqual([]);
    expect(getRealbooruContentFilterTokens('all', false)).toEqual({ include: [], exclude: [] });
  });

  it('builds expected RedGIFs default tag when no user query is entered', () => {
    expect(getRedgifsContentFilterTag('straight-sapphic', false)).toBeNull();
    expect(getRedgifsContentFilterTag('sapphic-only', false)).toBe('Lesbian');
    expect(getRedgifsContentFilterTag('sapphic-only', true)).toBeNull();
    expect(getRedgifsContentFilterTag('animated', false)).toBe('Hentai');
    expect(getRedgifsContentFilterTag('trans', false)).toBe('Trans');
    expect(getRedgifsContentFilterTag('gay', false)).toBe('Gay');
  });
});
