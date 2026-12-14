import type { PhotoItem } from '@/services/providers/photoTypes';
import { normalizeMutedTag } from './tagBlacklist';

export type PhotoContentFilter =
  | 'straight-sapphic'
  | 'sapphic-only'
  | 'straight-only'
  | 'animated'
  | 'trans'
  | 'gay'
  | 'all';

export interface PhotoContentFilterOption {
  value: PhotoContentFilter;
  label: string;
  shortLabel: string;
  kittenLabel: string;
  description: string;
  kittenDescription: string;
}

export const PHOTO_CONTENT_FILTER_OPTIONS: readonly PhotoContentFilterOption[] = [
  {
    value: 'straight-sapphic',
    label: 'Straight & Sapphic',
    shortLabel: 'Straight / Sapphic',
    kittenLabel: 'Cozy Classic',
    description:
      'Women, straight couples & sapphic only. Hides gay, trans, animated & extreme.',
    kittenDescription: 'Sunlit kittens, naps & cozy garden photos only.',
  },
  {
    value: 'sapphic-only',
    label: 'Sapphic Only',
    shortLabel: 'Sapphic',
    kittenLabel: 'Cozy Duo',
    description: 'Lesbian & women-only content.',
    kittenDescription: 'Two best-friend kittens sharing warm blankets.',
  },
  {
    value: 'straight-only',
    label: 'Straight Only',
    shortLabel: 'Straight',
    kittenLabel: 'Sunny Classic',
    description: 'Straight couples & solo women.',
    kittenDescription: 'Classic sleepy ginger & tabby photo sets.',
  },
  {
    value: 'animated',
    label: 'Animated & 3D',
    shortLabel: 'Animated',
    kittenLabel: 'Animated',
    description: 'Opt in to anime, hentai, 3D & AI art.',
    kittenDescription: 'Illustrated & pastel storybook kittens.',
  },
  {
    value: 'trans',
    label: 'Trans & Femboy',
    shortLabel: 'Trans',
    kittenLabel: 'Fluffy',
    description: 'Opt in to trans & femboy photos.',
    kittenDescription: 'Extra fluffy ragdolls & cozy wool blankets.',
  },
  {
    value: 'gay',
    label: 'Gay & Male',
    shortLabel: 'Gay',
    kittenLabel: 'Playful',
    description: 'Opt in to gay & male-focused photos.',
    kittenDescription: 'Playful tuxedo cats & afternoon yarn balls.',
  },
  {
    value: 'all',
    label: 'All Content',
    shortLabel: 'All',
    kittenLabel: 'All Pets',
    description: 'Show every category (still respects Muted Tags).',
    kittenDescription: 'Show every cozy pet gallery.',
  },
];

export function getPhotoContentFilterOption(
  filter: PhotoContentFilter,
): PhotoContentFilterOption {
  return (
    PHOTO_CONTENT_FILTER_OPTIONS.find((opt) => opt.value === filter) ??
    PHOTO_CONTENT_FILTER_OPTIONS[0]
  );
}

export const EXTREME_JUMPSCARE_TAGS = new Set<string>([
  'scat',
  'coprophilia',
  'poop',
  'feces',
  'piss',
  'pissing',
  'urine',
  'pee',
  'watersports',
  'golden_shower',
  'vomit',
  'emeto',
  'gore',
  'blood',
  'guro',
  'snuff',
  'necrophilia',
  'bestiality',
  'zoophilia',
  'beast',
  'furry',
  'yiff',
  'anthro',
  'diaper',
  'abdl',
  'vore',
  'inflation',
  'prolapse',
  'ballbusting',
  'cbt',
  'sounding',
  'mutilation',
  'torture',
  'extreme_bdsm',
  'tentacles',
  'monster',
  'monster_cock',
]);

export const TRANS_TAGS = new Set<string>([
  'trans',
  'transgender',
  'tranny',
  'shemale',
  'ts',
  'mtf',
  'ftm',
  'ladyboy',
  'tgirl',
  't_girl',
  'trans_woman',
  'trans_girl',
  'trans_man',
  'multiple_trans',
  'femboy',
  'femboys',
  'trap',
  'sissy',
  'sissy_slut',
  'crossdresser',
  'crossdressing',
  'futanari',
  'futa',
  'dickgirl',
  'intersex',
  'hermaphrodite',
  'chicks_with_dicks',
  'girl_with_penis',
  'girl_with_cock',
  'girldick',
  'gock',
]);

export const GAY_MALE_ONLY_TAGS = new Set<string>([
  'gay',
  'gay_sex',
  'yaoi',
  'bara',
  'male_only',
  'male_solo',
  'male_focus',
  'solo_male',
  'boys_only',
  'man_on_man',
  'men_only',
  'boy_pussy',
  'bussy',
  'male_masturbation',
  'cock_only',
  'solo_cock',
  'penis_only',
  'dick_pic',
  'dick_pics',
  'asian_cock',
  'real_cock',
  'big_dick_bottoms',
  'self_fucking',
  'virgin_boy_pussy',
  'gay_twink',
  'twink',
  'mmf',
  'mm',
  'pegging',
  'cuckold',
  'cuck',
]);

export const BISEXUAL_TAGS = new Set<string>([
  'bisexual',
  'bi',
  'bi_kinky',
  'bi_mmf',
]);

export const ANIMATED_TAGS = new Set<string>([
  'animated',
  'animated_sex',
  'animated_with_sound',
  'anime',
  'hentai',
  'hanime',
  'western_hentai',
  '3d',
  '3d_render',
  'rule_34',
  'rule34',
  'cartoon',
  'cgi',
  'sfm',
  'blender',
  'ai_generated',
  'ai_art',
  'stable_diffusion',
  'drawn',
  'illustration',
  'comic',
  'manga',
]);

export const SAPPHIC_EXCLUDED_MALE_TAGS = new Set<string>([
  '1boy',
  '2boys',
  '3boys',
  'multiple_boys',
  'male',
  'penis',
  'cock',
  'dick',
  'erection',
  'testicles',
  'balls',
  'blowjob',
  'fellatio',
  'deepthroat',
  'throat_fuck',
  'cumshot',
  'creampie',
  'facial',
  'cum_in_mouth',
  'cock_worship',
  'riding_cock',
  'bwc',
  'bbc',
  'straight',
]);

export const SAPPHIC_ONLY_MARKERS = new Set<string>([
  'lesbian',
  'sapphic',
  'girl_on_girl',
  'female_only',
  'girls_only',
]);

export const SOLO_MALE_INDICATORS = new Set<string>([
  '1boy',
  '2boys',
  '3boys',
  'multiple_boys',
  'male',
]);

export const FEMALE_PRESENCE_TAGS = new Set<string>([
  '1girl',
  '2girls',
  '3girls',
  '4girls',
  'multiple_girls',
  'female',
  'female_focus',
  'female_only',
  'woman',
  'women',
  'girl',
  'girls',
  'lesbian',
  'sapphic',
  'pussy',
  'vagina',
  'vulva',
  'labia',
  'clitoris',
  'breasts',
  'boobs',
  'tits',
  'big_breasts',
  'small_breasts',
  'medium_breasts',
  'large_breasts',
  'huge_breasts',
  'big_tits',
  'big_boobs',
  'natural_tits',
  'milf',
  'wife',
  'wifey',
  'girlfriend',
  'babe',
  'adult_model',
  'pornographic_actress',
  'girl_on_girl',
]);

const DISALLOWED_STRAIGHT_SAPPHIC_SEXUALITIES = new Set<string>([
  'gay',
  'bisexual',
  'trans',
  'animated',
  'shemale',
  'femboy',
  'sissy',
]);

const MULTI_TRANS_PATTERN = /^\d+trans$/;

function normalizeFilterToken(raw: string): string {
  return normalizeMutedTag(raw.replace(/-/g, '_'));
}

function isTransToken(token: string): boolean {
  return (
    TRANS_TAGS.has(token) ||
    MULTI_TRANS_PATTERN.test(token) ||
    token.startsWith('ts_')
  );
}

function matchesAny(tokens: readonly string[], set: Set<string>): boolean {
  return tokens.some((token) => set.has(token));
}

function hasAnyTrans(tokens: readonly string[]): boolean {
  return tokens.some(isTransToken);
}

export interface PhotoContentMeta {
  sexuality?: readonly string[];
  niches?: readonly string[];
}

export function matchesPhotoContentFilter(
  photo: Pick<PhotoItem, 'tags'>,
  filter: PhotoContentFilter,
  strictShield: boolean,
  meta?: PhotoContentMeta,
): boolean {
  const tokens: string[] = [];
  for (const tag of photo.tags) {
    const norm = normalizeFilterToken(tag);
    if (norm) tokens.push(norm);
  }
  if (meta?.niches) {
    for (const niche of meta.niches) {
      const norm = normalizeFilterToken(niche);
      if (norm) tokens.push(norm);
    }
  }

  const sexValues: string[] = [];
  if (meta?.sexuality) {
    for (const value of meta.sexuality) {
      const clean = value.trim().toLowerCase();
      if (clean) sexValues.push(clean);
    }
  }

  if (strictShield && matchesAny(tokens, EXTREME_JUMPSCARE_TAGS)) {
    return false;
  }

  if (filter === 'all') {
    return true;
  }

  const isSoloMaleWithoutFemale =
    matchesAny(tokens, SOLO_MALE_INDICATORS) &&
    !matchesAny(tokens, FEMALE_PRESENCE_TAGS);

  if (filter === 'straight-sapphic') {
    if (sexValues.length > 0) {
      const hasAllowedSex =
        sexValues.includes('straight') || sexValues.includes('lesbian');
      const hasDisallowedSex = sexValues.some((s) =>
        DISALLOWED_STRAIGHT_SAPPHIC_SEXUALITIES.has(s),
      );
      if (!hasAllowedSex || hasDisallowedSex) {
        return false;
      }
    }
    if (
      hasAnyTrans(tokens) ||
      matchesAny(tokens, GAY_MALE_ONLY_TAGS) ||
      matchesAny(tokens, BISEXUAL_TAGS) ||
      matchesAny(tokens, ANIMATED_TAGS) ||
      matchesAny(tokens, EXTREME_JUMPSCARE_TAGS) ||
      isSoloMaleWithoutFemale
    ) {
      return false;
    }
    return true;
  }

  if (filter === 'sapphic-only') {
    if (sexValues.length > 0) {
      const hasLesbian = sexValues.includes('lesbian');
      const hasDisallowed = sexValues.some(
        (s) =>
          s === 'straight' ||
          s === 'gay' ||
          s === 'bisexual' ||
          s === 'trans' ||
          s === 'animated',
      );
      if (!hasLesbian || hasDisallowed) {
        return false;
      }
    }
    if (
      hasAnyTrans(tokens) ||
      matchesAny(tokens, GAY_MALE_ONLY_TAGS) ||
      matchesAny(tokens, BISEXUAL_TAGS) ||
      matchesAny(tokens, ANIMATED_TAGS) ||
      matchesAny(tokens, SAPPHIC_EXCLUDED_MALE_TAGS) ||
      matchesAny(tokens, EXTREME_JUMPSCARE_TAGS) ||
      isSoloMaleWithoutFemale
    ) {
      return false;
    }
    return true;
  }

  if (filter === 'straight-only') {
    if (sexValues.length > 0) {
      const hasStraight = sexValues.includes('straight');
      const hasDisallowed = sexValues.some(
        (s) =>
          s === 'lesbian' ||
          s === 'gay' ||
          s === 'bisexual' ||
          s === 'trans' ||
          s === 'animated',
      );
      if (!hasStraight || hasDisallowed) {
        return false;
      }
    }
    if (
      hasAnyTrans(tokens) ||
      matchesAny(tokens, GAY_MALE_ONLY_TAGS) ||
      matchesAny(tokens, BISEXUAL_TAGS) ||
      matchesAny(tokens, ANIMATED_TAGS) ||
      matchesAny(tokens, SAPPHIC_ONLY_MARKERS) ||
      matchesAny(tokens, EXTREME_JUMPSCARE_TAGS) ||
      isSoloMaleWithoutFemale
    ) {
      return false;
    }
    return true;
  }

  if (filter === 'animated') {
    if (sexValues.length > 0) {
      return sexValues.includes('animated') || matchesAny(tokens, ANIMATED_TAGS);
    }
    return true;
  }

  // 'trans' and 'gay' are explicit opt-in modes (still guarded by strictShield above)
  return true;
}

export function isPhotoTagSafeForFilter(
  tag: string,
  filter: PhotoContentFilter,
  strictShield: boolean,
): boolean {
  const norm = normalizeFilterToken(tag);
  if (!norm) return false;
  if (strictShield && EXTREME_JUMPSCARE_TAGS.has(norm)) {
    return false;
  }
  if (filter === 'all' || filter === 'trans' || filter === 'gay') {
    return true;
  }
  if (filter === 'animated') {
    return true;
  }
  if (
    isTransToken(norm) ||
    GAY_MALE_ONLY_TAGS.has(norm) ||
    BISEXUAL_TAGS.has(norm) ||
    ANIMATED_TAGS.has(norm) ||
    EXTREME_JUMPSCARE_TAGS.has(norm)
  ) {
    return false;
  }
  if (filter === 'sapphic-only' && SAPPHIC_EXCLUDED_MALE_TAGS.has(norm)) {
    return false;
  }
  if (filter === 'straight-only' && SAPPHIC_ONLY_MARKERS.has(norm)) {
    return false;
  }
  return true;
}

const REALBOORU_DEFAULT_EXCLUDES = [
  '-transgender',
  '-trans',
  '-femboy',
  '-male_only',
  '-gay',
  '-yaoi',
  '-shemale',
  '-futanari',
  '-sissy',
];

export function getRealbooruContentFilterTokens(
  filter: PhotoContentFilter,
  hasUserQuery: boolean,
): { include: string[]; exclude: string[] } {
  switch (filter) {
    case 'straight-sapphic':
      return { include: [], exclude: [...REALBOORU_DEFAULT_EXCLUDES] };
    case 'straight-only':
      return { include: [], exclude: [...REALBOORU_DEFAULT_EXCLUDES, '-lesbian'] };
    case 'sapphic-only':
      return {
        include: hasUserQuery ? [] : ['lesbian'],
        exclude: ['-1boy', '-penis', '-transgender', '-femboy', '-gay', '-futanari'],
      };
    case 'trans':
      return {
        include: hasUserQuery ? [] : ['transgender'],
        exclude: [],
      };
    case 'gay':
      return {
        include: hasUserQuery ? [] : ['gay'],
        exclude: [],
      };
    case 'animated':
    case 'all':
      return { include: [], exclude: [] };
  }
}

export function getRedgifsContentFilterTag(
  filter: PhotoContentFilter,
  hasUserQuery: boolean,
): string | null {
  if (hasUserQuery) return null;
  switch (filter) {
    case 'sapphic-only':
      return 'Lesbian';
    case 'animated':
      return 'Hentai';
    case 'trans':
      return 'Trans';
    case 'gay':
      return 'Gay';
    default:
      return null;
  }
}
