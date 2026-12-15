import {
  countActiveLoopFilterOverrides,
  DEFAULT_LOOP_FILTER_PREFERENCES,
  isLoopTagAllowed,
  matchesLoopFilter,
} from '../loopContentFilter';

describe('matchesLoopFilter', () => {
  it('allows straight and sapphic loops by default and blocks excluded groups', () => {
    expect(
      matchesLoopFilter({ tags: ['Brunette', 'POV'] }, DEFAULT_LOOP_FILTER_PREFERENCES, [], {
        sexuality: ['straight'],
      }),
    ).toBe(true);
    expect(
      matchesLoopFilter({ tags: ['Lesbian', 'Kissing'] }, DEFAULT_LOOP_FILTER_PREFERENCES, [], {
        sexuality: ['lesbian'],
      }),
    ).toBe(true);

    // Trans / Shemale
    expect(
      matchesLoopFilter({ tags: ['trans', 'Selfie'] }, DEFAULT_LOOP_FILTER_PREFERENCES),
    ).toBe(false);
    expect(
      matchesLoopFilter({ tags: ['3trans', 'breasts'] }, DEFAULT_LOOP_FILTER_PREFERENCES),
    ).toBe(false);
    expect(
      matchesLoopFilter({ tags: ['shemale'] }, DEFAULT_LOOP_FILTER_PREFERENCES),
    ).toBe(false);
    expect(
      matchesLoopFilter({ tags: ['ts'] }, DEFAULT_LOOP_FILTER_PREFERENCES),
    ).toBe(false);

    // Femboys / Crossdressing
    expect(
      matchesLoopFilter({ tags: ['femboy'] }, DEFAULT_LOOP_FILTER_PREFERENCES),
    ).toBe(false);
    expect(
      matchesLoopFilter({ tags: ['Sissy'] }, DEFAULT_LOOP_FILTER_PREFERENCES),
    ).toBe(false);
    expect(
      matchesLoopFilter({ tags: ['crossdresser'] }, DEFAULT_LOOP_FILTER_PREFERENCES),
    ).toBe(false);

    // Gay / Male-only
    expect(
      matchesLoopFilter({ tags: ['gay'] }, DEFAULT_LOOP_FILTER_PREFERENCES),
    ).toBe(false);
    expect(
      matchesLoopFilter({ tags: ['Yaoi'] }, DEFAULT_LOOP_FILTER_PREFERENCES),
    ).toBe(false);
    expect(
      matchesLoopFilter({ tags: ['solo male'] }, DEFAULT_LOOP_FILTER_PREFERENCES),
    ).toBe(false);
    expect(
      matchesLoopFilter({ tags: ['Amateur'] }, DEFAULT_LOOP_FILTER_PREFERENCES, [], {
        sexuality: ['gay'],
      }),
    ).toBe(false);
    expect(
      matchesLoopFilter({ tags: ['Amateur'] }, DEFAULT_LOOP_FILTER_PREFERENCES, [], {
        sexuality: ['bisexual'],
      }),
    ).toBe(false);

    // Extreme / Niche fetishes
    for (const tag of ['scat', 'watersports', 'feet', 'furry', 'hentai', '3d']) {
      expect(
        matchesLoopFilter({ tags: [tag] }, DEFAULT_LOOP_FILTER_PREFERENCES),
      ).toBe(false);
    }
    expect(
      matchesLoopFilter({ tags: ['Cute'] }, DEFAULT_LOOP_FILTER_PREFERENCES, [], {
        sexuality: ['animated'],
      }),
    ).toBe(false);
  });

  it('selectively permits only toggled-on category groups', () => {
    const transOn = { ...DEFAULT_LOOP_FILTER_PREFERENCES, allowTrans: true };
    expect(matchesLoopFilter({ tags: ['trans'] }, transOn)).toBe(true);
    expect(matchesLoopFilter({ tags: ['femboy'] }, transOn)).toBe(false);
    expect(matchesLoopFilter({ tags: ['gay'] }, transOn)).toBe(false);

    const femboysOn = { ...DEFAULT_LOOP_FILTER_PREFERENCES, allowFemboys: true };
    expect(matchesLoopFilter({ tags: ['femboy'] }, femboysOn)).toBe(true);
    expect(matchesLoopFilter({ tags: ['trans'] }, femboysOn)).toBe(false);

    const gayOn = { ...DEFAULT_LOOP_FILTER_PREFERENCES, allowGay: true };
    expect(matchesLoopFilter({ tags: ['gay'] }, gayOn)).toBe(true);
    expect(
      matchesLoopFilter({ tags: ['Clip'] }, gayOn, [], { sexuality: ['gay'] }),
    ).toBe(true);
    expect(matchesLoopFilter({ tags: ['feet'] }, gayOn)).toBe(false);

    const extremeOn = { ...DEFAULT_LOOP_FILTER_PREFERENCES, allowExtreme: true };
    expect(matchesLoopFilter({ tags: ['hentai', '3d'] }, extremeOn)).toBe(true);
    expect(matchesLoopFilter({ tags: ['feet'] }, extremeOn)).toBe(true);
    expect(
      matchesLoopFilter({ tags: ['Clip'] }, extremeOn, [], { sexuality: ['animated'] }),
    ).toBe(true);
    expect(matchesLoopFilter({ tags: ['gay'] }, extremeOn)).toBe(false);
  });

  it('enforces custom blockedTags and global mutedTags case-insensitively', () => {
    const prefs = {
      ...DEFAULT_LOOP_FILTER_PREFERENCES,
      blockedTags: ['loud_music'],
    };
    expect(matchesLoopFilter({ tags: ['Loud Music', 'POV'] }, prefs)).toBe(false);
    expect(matchesLoopFilter({ tags: ['POV'] }, prefs, ['pov'])).toBe(false);
    expect(matchesLoopFilter({ tags: ['Brunette'] }, prefs, ['pov'])).toBe(true);
  });

  it('counts active overrides and evaluates tag allowance', () => {
    expect(countActiveLoopFilterOverrides(DEFAULT_LOOP_FILTER_PREFERENCES)).toBe(0);
    expect(
      countActiveLoopFilterOverrides({
        ...DEFAULT_LOOP_FILTER_PREFERENCES,
        allowGay: true,
        allowExtreme: true,
        blockedTags: ['spam'],
      }),
    ).toBe(3);

    expect(isLoopTagAllowed('Brunette', DEFAULT_LOOP_FILTER_PREFERENCES)).toBe(true);
    expect(isLoopTagAllowed('Femboy', DEFAULT_LOOP_FILTER_PREFERENCES)).toBe(false);
    expect(isLoopTagAllowed('spam', DEFAULT_LOOP_FILTER_PREFERENCES, ['spam'])).toBe(false);
  });
});
