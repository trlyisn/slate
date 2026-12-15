import {
  countUnifiedFilterCustomizations,
  DEFAULT_UNIFIED_CONTENT_FILTER,
  deriveVideoContentPreference,
  filterUnifiedVideos,
  getRealbooruUnifiedFilterTokens,
  getRedgifsLoopUnifiedTag,
  getRedgifsUnifiedFilterTag,
  getUnifiedFilterPillLabel,
  getUnifiedFilterSummary,
  isDefaultUnifiedContentFilter,
  isUnifiedTagSafe,
  matchesUnifiedLoopFilter,
  matchesUnifiedPhotoFilter,
  matchesUnifiedVideoFilter,
  normalizeUnifiedContentFilter,
  serializeUnifiedContentFilter,
  type UnifiedContentFilter,
} from '../unifiedContentFilter';

function makeFilter(
  overrides: Partial<UnifiedContentFilter> = {},
): UnifiedContentFilter {
  return { ...DEFAULT_UNIFIED_CONTENT_FILTER, ...overrides };
}

describe('unifiedContentFilter', () => {
  describe('defaults & normalization', () => {
    it('defaults to straight-sapphic with opt-ins off and shield on', () => {
      expect(DEFAULT_UNIFIED_CONTENT_FILTER).toEqual({
        audience: 'straight-sapphic',
        allowTrans: false,
        allowFemboys: false,
        allowGay: false,
        allowAnimated: false,
        strictJumpscareShield: true,
      });
      expect(isDefaultUnifiedContentFilter(DEFAULT_UNIFIED_CONTENT_FILTER)).toBe(true);
      expect(countUnifiedFilterCustomizations(DEFAULT_UNIFIED_CONTENT_FILTER)).toBe(0);
    });

    it('normalizes partial or invalid inputs safely', () => {
      expect(normalizeUnifiedContentFilter(undefined)).toEqual(
        DEFAULT_UNIFIED_CONTENT_FILTER,
      );
      expect(normalizeUnifiedContentFilter(null)).toEqual(
        DEFAULT_UNIFIED_CONTENT_FILTER,
      );
      expect(
        normalizeUnifiedContentFilter({
          audience: 'bogus' as never,
          allowGay: true,
          strictJumpscareShield: false,
        }),
      ).toEqual({
        audience: 'straight-sapphic',
        allowTrans: false,
        allowFemboys: false,
        allowGay: true,
        allowAnimated: false,
        strictJumpscareShield: false,
      });
    });

    it('serializes deterministically and counts customizations accurately', () => {
      expect(serializeUnifiedContentFilter(DEFAULT_UNIFIED_CONTENT_FILTER)).toBe(
        'straight-sapphic|0|0|0|0|1',
      );
      const custom = makeFilter({
        audience: 'straight-only',
        allowTrans: true,
        allowAnimated: true,
        strictJumpscareShield: false,
      });
      expect(serializeUnifiedContentFilter(custom)).toBe('straight-only|1|0|0|1|0');
      expect(isDefaultUnifiedContentFilter(custom)).toBe(false);
      // audience (1) + allowTrans (1) + allowAnimated (1) + shield off (1) + blockedTags (1)
      expect(countUnifiedFilterCustomizations(custom, 2)).toBe(5);
      // In 'all' mode, opt-in flags don't double-count
      expect(
        countUnifiedFilterCustomizations(
          makeFilter({ audience: 'all', allowGay: true, allowTrans: true }),
        ),
      ).toBe(1);
    });

    it('formats summary and pill labels for standard and kitten mode', () => {
      expect(getUnifiedFilterSummary(DEFAULT_UNIFIED_CONTENT_FILTER, false)).toBe(
        'Straight & Sapphic · Shield On',
      );
      expect(getUnifiedFilterSummary(DEFAULT_UNIFIED_CONTENT_FILTER, true)).toBe(
        'Cozy Classic · Shield On',
      );
      expect(
        getUnifiedFilterSummary(
          makeFilter({ allowTrans: true, allowFemboys: true }),
          false,
        ),
      ).toBe('Straight & Sapphic · +2 · Shield On');
      expect(
        getUnifiedFilterSummary(
          makeFilter({ audience: 'all', strictJumpscareShield: false }),
          false,
        ),
      ).toBe('All Categories · Shield Off');

      expect(getUnifiedFilterPillLabel(DEFAULT_UNIFIED_CONTENT_FILTER, false)).toBe(
        'Straight / Sapphic',
      );
      expect(
        getUnifiedFilterPillLabel(makeFilter({ allowAnimated: true }), false),
      ).toBe('Straight / Sapphic +1');
      expect(
        getUnifiedFilterPillLabel(makeFilter({ audience: 'sapphic-only' }), true),
      ).toBe('Cozy Duo');
    });
  });

  describe('video filtering', () => {
    it('derives backward-compatible provider ContentPreference', () => {
      expect(deriveVideoContentPreference(DEFAULT_UNIFIED_CONTENT_FILTER)).toBe(
        'standard',
      );
      expect(
        deriveVideoContentPreference(makeFilter({ audience: 'sapphic-only' })),
      ).toBe('lesbian');
      expect(deriveVideoContentPreference(makeFilter({ audience: 'all' }))).toBe(
        'include-all',
      );
      expect(deriveVideoContentPreference(makeFilter({ allowGay: true }))).toBe(
        'include-all',
      );
      expect(deriveVideoContentPreference(makeFilter({ allowTrans: true }))).toBe(
        'include-all',
      );
      expect(deriveVideoContentPreference(makeFilter({ allowAnimated: true }))).toBe(
        'standard',
      );
    });

    it('enforces straight-sapphic default without false positives on benign titles', () => {
      const benign = [
        { title: 'Best cuts from our studio session in 3days', tags: ['amateur', 'hd'] },
        { title: 'Secret trapdoor studio vlog with friends', tags: ['pov'] },
        { title: 'Cozy lesbian evening indoors', tags: ['lesbian', 'hd'] },
      ];
      expect(
        filterUnifiedVideos(benign, DEFAULT_UNIFIED_CONTENT_FILTER, []),
      ).toHaveLength(3);

      // Ambiguous short tokens blocked ONLY on exact tags, not substrings in titles
      expect(
        matchesUnifiedVideoFilter(
          { title: 'Casual vlog clip', tags: ['ts'] },
          DEFAULT_UNIFIED_CONTENT_FILTER,
          [],
        ),
      ).toBe(false);
      expect(
        matchesUnifiedVideoFilter(
          { title: 'Casual vlog clip', tags: ['cd'] },
          DEFAULT_UNIFIED_CONTENT_FILTER,
          [],
        ),
      ).toBe(false);
    });

    it('toggles trans, femboys, gay, animated, and jumpscare shield independently', () => {
      const transItem = { title: 'Trans model solo', tags: ['shemale'] };
      const femboyItem = { title: 'Femboy bedroom clip', tags: ['femboy'] };
      const gayItem = { title: 'Solo male workout', tags: ['gay'] };
      const animatedItem = { title: 'Anime scene 1080p', tags: ['hentai'] };
      const extremeItem = { title: 'Scat shock video', tags: ['scat'] };

      const allowTrans = makeFilter({ allowTrans: true });
      expect(matchesUnifiedVideoFilter(transItem, allowTrans, [])).toBe(true);
      expect(matchesUnifiedVideoFilter(femboyItem, allowTrans, [])).toBe(false);

      const allowFemboys = makeFilter({ allowFemboys: true });
      expect(matchesUnifiedVideoFilter(femboyItem, allowFemboys, [])).toBe(true);
      expect(matchesUnifiedVideoFilter(transItem, allowFemboys, [])).toBe(false);

      expect(
        matchesUnifiedVideoFilter(gayItem, makeFilter({ allowGay: true }), []),
      ).toBe(true);
      expect(
        matchesUnifiedVideoFilter(
          animatedItem,
          makeFilter({ allowAnimated: true }),
          [],
        ),
      ).toBe(true);

      // Shield blocks extreme tags even when audience === 'all'
      expect(
        matchesUnifiedVideoFilter(extremeItem, makeFilter({ audience: 'all' }), []),
      ).toBe(false);
      expect(
        matchesUnifiedVideoFilter(
          extremeItem,
          makeFilter({ audience: 'all', strictJumpscareShield: false }),
          [],
        ),
      ).toBe(true);

      // Muted tags always win
      expect(
        matchesUnifiedVideoFilter(
          { title: 'Amateur studio clip', tags: ['pov'] },
          makeFilter({ audience: 'all', strictJumpscareShield: false }),
          ['pov'],
        ),
      ).toBe(false);
    });

    it('supports straight-only and sapphic-only audience modes', () => {
      const lesbianVid = { title: 'Romantic lesbian duo', tags: ['lesbian'] };
      const maleTagVid = { title: 'Couple clip', tags: ['blowjob', 'straight'] };

      expect(
        matchesUnifiedVideoFilter(
          lesbianVid,
          makeFilter({ audience: 'straight-only' }),
          [],
        ),
      ).toBe(false);
      expect(
        matchesUnifiedVideoFilter(
          maleTagVid,
          makeFilter({ audience: 'sapphic-only' }),
          [],
        ),
      ).toBe(false);
      expect(
        matchesUnifiedVideoFilter(
          lesbianVid,
          makeFilter({ audience: 'sapphic-only' }),
          [],
        ),
      ).toBe(true);
    });
  });

  describe('photo filtering & provider tokens', () => {
    it('filters by tags, sexuality metadata, solo-male heuristic, and muted tags', () => {
      expect(
        matchesUnifiedPhotoFilter(
          { tags: ['woman', 'sunlight'] },
          DEFAULT_UNIFIED_CONTENT_FILTER,
          [],
          { sexuality: ['straight'] },
        ),
      ).toBe(true);
      expect(
        matchesUnifiedPhotoFilter(
          { tags: ['portrait'] },
          DEFAULT_UNIFIED_CONTENT_FILTER,
          [],
          { sexuality: ['gay'] },
        ),
      ).toBe(false);
      expect(
        matchesUnifiedPhotoFilter(
          { tags: ['1boy', 'male'] },
          DEFAULT_UNIFIED_CONTENT_FILTER,
        ),
      ).toBe(false);
      expect(
        matchesUnifiedPhotoFilter(
          { tags: ['1boy', '1girl'] },
          DEFAULT_UNIFIED_CONTENT_FILTER,
        ),
      ).toBe(true);
      // Opt-in composability: straight-sapphic + allowAnimated
      expect(
        matchesUnifiedPhotoFilter(
          { tags: ['anime', '1girl'] },
          makeFilter({ allowAnimated: true }),
        ),
      ).toBe(true);
      // Sapphic-only rejects straight sexuality & male tags
      expect(
        matchesUnifiedPhotoFilter(
          { tags: ['couple'] },
          makeFilter({ audience: 'sapphic-only' }),
          [],
          { sexuality: ['straight'] },
        ),
      ).toBe(false);
      // Straight-only rejects lesbian-only sexuality
      expect(
        matchesUnifiedPhotoFilter(
          { tags: ['girls'] },
          makeFilter({ audience: 'straight-only' }),
          [],
          { sexuality: ['lesbian'] },
        ),
      ).toBe(false);
      // Extreme tag blocked even in all mode while shield is on
      expect(
        matchesUnifiedPhotoFilter(
          { tags: ['scat'] },
          makeFilter({ audience: 'all' }),
        ),
      ).toBe(false);
      // Muted tag always rejected
      expect(
        matchesUnifiedPhotoFilter(
          { tags: ['tattoo', 'blonde'] },
          makeFilter({ audience: 'all', strictJumpscareShield: false }),
          ['tattoo'],
        ),
      ).toBe(false);
    });

    it('checks tag safety for trending chips', () => {
      expect(isUnifiedTagSafe('blonde', DEFAULT_UNIFIED_CONTENT_FILTER)).toBe(true);
      expect(isUnifiedTagSafe('femboy', DEFAULT_UNIFIED_CONTENT_FILTER)).toBe(false);
      expect(
        isUnifiedTagSafe('femboy', makeFilter({ allowFemboys: true })),
      ).toBe(true);
      expect(
        isUnifiedTagSafe('tattoo', DEFAULT_UNIFIED_CONTENT_FILTER, ['tattoo']),
      ).toBe(false);
    });

    it('builds dynamic Realbooru and RedGIFs API filter tokens', () => {
      expect(
        getRealbooruUnifiedFilterTokens(DEFAULT_UNIFIED_CONTENT_FILTER, false),
      ).toEqual({
        include: [],
        exclude: [
          '-transgender',
          '-trans',
          '-shemale',
          '-futanari',
          '-femboy',
          '-sissy',
          '-gay',
          '-yaoi',
          '-male_only',
        ],
      });
      expect(
        getRealbooruUnifiedFilterTokens(
          makeFilter({
            audience: 'sapphic-only',
            allowTrans: true,
            allowFemboys: true,
          }),
          false,
        ),
      ).toEqual({
        include: ['lesbian'],
        exclude: ['-1boy', '-penis', '-gay', '-yaoi', '-male_only'],
      });
      expect(
        getRealbooruUnifiedFilterTokens(
          makeFilter({ audience: 'straight-only' }),
          true,
        ).exclude,
      ).toContain('-lesbian');
      expect(
        getRealbooruUnifiedFilterTokens(makeFilter({ audience: 'all' }), false),
      ).toEqual({ include: [], exclude: [] });

      expect(
        getRedgifsUnifiedFilterTag(makeFilter({ audience: 'sapphic-only' }), false),
      ).toBe('Lesbian');
      expect(
        getRedgifsUnifiedFilterTag(makeFilter({ audience: 'sapphic-only' }), true),
      ).toBeNull();
      expect(getRedgifsUnifiedFilterTag(DEFAULT_UNIFIED_CONTENT_FILTER, false)).toBeNull();
    });
  });

  describe('loop filtering', () => {
    it('matches loops consistently with unified preferences and muted tags', () => {
      expect(
        matchesUnifiedLoopFilter(
          { tags: ['cute', 'blonde'] },
          DEFAULT_UNIFIED_CONTENT_FILTER,
        ),
      ).toBe(true);
      expect(
        matchesUnifiedLoopFilter(
          { tags: ['femboy'] },
          DEFAULT_UNIFIED_CONTENT_FILTER,
        ),
      ).toBe(false);
      expect(
        matchesUnifiedLoopFilter(
          { tags: ['femboy'] },
          makeFilter({ allowFemboys: true }),
        ),
      ).toBe(true);
      expect(
        matchesUnifiedLoopFilter(
          { tags: ['trans'] },
          makeFilter({ allowFemboys: true }),
        ),
      ).toBe(false);
      expect(
        matchesUnifiedLoopFilter(
          { tags: ['cute'] },
          makeFilter({ audience: 'all' }),
          ['cute'],
        ),
      ).toBe(false);
      expect(
        getRedgifsLoopUnifiedTag(makeFilter({ audience: 'sapphic-only' }), false),
      ).toBe('Lesbian');
      expect(
        getRedgifsLoopUnifiedTag(makeFilter({ audience: 'sapphic-only' }), true),
      ).toBeNull();
    });
  });
});
