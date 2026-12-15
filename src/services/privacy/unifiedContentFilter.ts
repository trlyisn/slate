import type { PhotoItem } from '@/services/providers/photoTypes';
import type { ContentPreference, MediaItem } from '@/services/providers/types';
import {
  FEMBOY_LOOP_TAGS,
  GAY_LOOP_TAGS,
  type LoopContentMeta,
  TRANS_LOOP_TAGS,
} from './loopContentFilter';
import {
  ANIMATED_TAGS,
  BISEXUAL_TAGS,
  EXTREME_JUMPSCARE_TAGS,
  FEMALE_PRESENCE_TAGS,
  GAY_MALE_ONLY_TAGS,
  type PhotoContentMeta,
  SAPPHIC_EXCLUDED_MALE_TAGS,
  SAPPHIC_ONLY_MARKERS,
  SOLO_MALE_INDICATORS,
  TRANS_TAGS,
} from './photoContentFilter';
import { escapeRegExp, isMediaItemMuted, isPhotoMuted, normalizeMutedTag } from './tagBlacklist';

export type UnifiedAudienceMode =
  | 'straight-sapphic'
  | 'straight-only'
  | 'sapphic-only'
  | 'all';

export type UnifiedCategoryToggleKey =
  | 'allowTrans'
  | 'allowFemboys'
  | 'allowGay'
  | 'allowAnimated';

export interface UnifiedContentFilter {
  audience: UnifiedAudienceMode;
  allowTrans: boolean;
  allowFemboys: boolean;
  allowGay: boolean;
  allowAnimated: boolean;
  strictJumpscareShield: boolean;
}

export const DEFAULT_UNIFIED_CONTENT_FILTER: UnifiedContentFilter = {
  audience: 'straight-sapphic',
  allowTrans: false,
  allowFemboys: false,
  allowGay: false,
  allowAnimated: false,
  strictJumpscareShield: true,
};

export interface UnifiedAudienceOption {
  value: UnifiedAudienceMode;
  label: string;
  shortLabel: string;
  kittenLabel: string;
  kittenShortLabel: string;
  description: string;
  kittenDescription: string;
}

export const UNIFIED_AUDIENCE_OPTIONS: readonly UnifiedAudienceOption[] = [
  {
    value: 'straight-sapphic',
    label: 'Straight & Sapphic',
    shortLabel: 'Straight / Sapphic',
    kittenLabel: 'Cozy Classic',
    kittenShortLabel: 'Cozy Classic',
    description: 'Women, straight couples & sapphic across Videos, Photos & Loops.',
    kittenDescription: 'Sunlit kittens, naps & cozy garden moments across all tabs.',
  },
  {
    value: 'straight-only',
    label: 'Straight Only',
    shortLabel: 'Straight',
    kittenLabel: 'Sunny Classic',
    kittenShortLabel: 'Sunny',
    description: 'Straight couples & solo women only.',
    kittenDescription: 'Classic sleepy ginger & tabby clips only.',
  },
  {
    value: 'sapphic-only',
    label: 'Sapphic Only',
    shortLabel: 'Sapphic',
    kittenLabel: 'Cozy Duo',
    kittenShortLabel: 'Cozy Duo',
    description: 'Lesbian & women-only content across all tabs.',
    kittenDescription: 'Two best-friend kittens sharing warm blankets.',
  },
  {
    value: 'all',
    label: 'All Categories',
    shortLabel: 'All',
    kittenLabel: 'All Pets',
    kittenShortLabel: 'All Pets',
    description: 'Show every audience category (still respects Jumpscare Shield & Blocked Tags).',
    kittenDescription: 'Show every cozy pet gallery (still respects Safety Shield & Blocked Tags).',
  },
];

export interface UnifiedCategoryToggleOption {
  key: UnifiedCategoryToggleKey;
  label: string;
  description: string;
  kittenLabel: string;
  kittenDescription: string;
}

export const UNIFIED_CATEGORY_TOGGLE_OPTIONS: readonly UnifiedCategoryToggleOption[] = [
  {
    key: 'allowTrans',
    label: 'Trans / Shemale',
    description: 'Include trans, ts, shemale, futanari & related tags',
    kittenLabel: 'Fluffy Friends',
    kittenDescription: 'Include extra fluffy ragdoll & wool blanket clips',
  },
  {
    key: 'allowFemboys',
    label: 'Femboys / Crossdressing',
    description: 'Include femboy, sissy, trap, crossdresser & cd tags',
    kittenLabel: 'Dress-Up Paws',
    kittenDescription: 'Include cozy bow tie & costume kitten clips',
  },
  {
    key: 'allowGay',
    label: 'Gay / Male-Only',
    description: 'Include gay, bisexual, yaoi, bara & solo male tags',
    kittenLabel: 'Playful Crew',
    kittenDescription: 'Include energetic yarn & cardboard box clips',
  },
  {
    key: 'allowAnimated',
    label: 'Animated / 3D / Hentai',
    description: 'Include hentai, anime, cartoon, 3D & AI art tags',
    kittenLabel: 'Animated & Storybook',
    kittenDescription: 'Include illustrated, pastel & cartoon kitten clips',
  },
];

export const UNIFIED_FEMBOY_TAGS = new Set<string>([
  ...FEMBOY_LOOP_TAGS,
  'femboy',
  'femboys',
  'trap',
  'sissy',
  'sissy_slut',
  'crossdresser',
  'crossdressing',
  'cd',
  'boymoder',
]);

export const UNIFIED_TRANS_TAGS = new Set<string>(
  [...TRANS_LOOP_TAGS, ...TRANS_TAGS].filter((tag) => !UNIFIED_FEMBOY_TAGS.has(tag)),
);

export const UNIFIED_GAY_TAGS = new Set<string>([
  ...GAY_MALE_ONLY_TAGS,
  ...GAY_LOOP_TAGS,
  ...BISEXUAL_TAGS,
]);

export const UNIFIED_ANIMATED_TAGS = new Set<string>([
  ...ANIMATED_TAGS,
  'hentai',
  'anime',
  'cartoon',
  '3d',
  '3d_render',
  'cgi',
  'sfm',
  'blender',
  'rule_34',
  'rule34',
  'ai_generated',
  'ai_art',
  'drawn',
  'comic',
  'manga',
]);

// Reuse EXTREME_JUMPSCARE_TAGS (intentionally excludes benign terms like `feet`)
export const UNIFIED_EXTREME_TAGS = new Set<string>(EXTREME_JUMPSCARE_TAGS);

const MULTI_TRANS_PATTERN = /^\d+trans$/;

// Unambiguous multi-char keywords safe for word-boundary checks in free-form video titles.
// Ambiguous short tokens (`ts`, `cd`, `bi`, `mm`, `3d`, `trap`, etc.) are tag-only.
const TITLE_TRANS_KEYWORDS = [
  'transgender',
  'tranny',
  'shemale',
  'ladyboy',
  'tgirl',
  't-girl',
  'transwoman',
  'trans woman',
  'trans girl',
  'trans man',
  'futanari',
  'dickgirl',
  'girldick',
  'gock',
];

const TITLE_FEMBOY_KEYWORDS = [
  'femboy',
  'femboys',
  'sissy',
  'crossdresser',
  'crossdressing',
  'boymoder',
];

const TITLE_GAY_KEYWORDS = [
  'gay',
  'yaoi',
  'bara',
  'twink',
  'bussy',
  'boy pussy',
  'solo male',
  'male only',
  'man on man',
  'men only',
  'gay sex',
];

const TITLE_ANIMATED_KEYWORDS = [
  'hentai',
  'hanime',
  'anime',
  'cartoon',
  'rule34',
  'rule 34',
  '3d render',
  'ai generated',
  'ai art',
];

const TITLE_EXTREME_KEYWORDS = [
  'scat',
  'coprophilia',
  'watersports',
  'golden shower',
  'emeto',
  'guro',
  'necrophilia',
  'bestiality',
  'zoophilia',
  'abdl',
  'prolapse',
  'ballbusting',
  'mutilation',
];

const TITLE_SAPPHIC_ONLY_KEYWORDS = [
  'lesbian',
  'sapphic',
  'girl on girl',
];

function buildTitleRegex(keywords: readonly string[]): RegExp {
  const joined = keywords.map(escapeRegExp).join('|');
  return new RegExp(`(?:^|[^a-z0-9])(?:${joined})(?:$|[^a-z0-9])`, 'i');
}

const TITLE_TRANS_RE = buildTitleRegex(TITLE_TRANS_KEYWORDS);
const TITLE_FEMBOY_RE = buildTitleRegex(TITLE_FEMBOY_KEYWORDS);
const TITLE_GAY_RE = buildTitleRegex(TITLE_GAY_KEYWORDS);
const TITLE_ANIMATED_RE = buildTitleRegex(TITLE_ANIMATED_KEYWORDS);
const TITLE_EXTREME_RE = buildTitleRegex(TITLE_EXTREME_KEYWORDS);
const TITLE_SAPPHIC_ONLY_RE = buildTitleRegex(TITLE_SAPPHIC_ONLY_KEYWORDS);

function normalizeFilterToken(raw: string): string {
  return normalizeMutedTag(raw.replace(/-/g, '_'));
}

function isTransToken(token: string): boolean {
  if (UNIFIED_FEMBOY_TAGS.has(token)) return false;
  return (
    UNIFIED_TRANS_TAGS.has(token) ||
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

function isValidAudienceMode(value: unknown): value is UnifiedAudienceMode {
  return (
    value === 'straight-sapphic' ||
    value === 'straight-only' ||
    value === 'sapphic-only' ||
    value === 'all'
  );
}

export function normalizeUnifiedContentFilter(
  raw?: Partial<UnifiedContentFilter> | null,
): UnifiedContentFilter {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_UNIFIED_CONTENT_FILTER };
  }
  return {
    audience: isValidAudienceMode(raw.audience)
      ? raw.audience
      : DEFAULT_UNIFIED_CONTENT_FILTER.audience,
    allowTrans:
      typeof raw.allowTrans === 'boolean'
        ? raw.allowTrans
        : DEFAULT_UNIFIED_CONTENT_FILTER.allowTrans,
    allowFemboys:
      typeof raw.allowFemboys === 'boolean'
        ? raw.allowFemboys
        : DEFAULT_UNIFIED_CONTENT_FILTER.allowFemboys,
    allowGay:
      typeof raw.allowGay === 'boolean'
        ? raw.allowGay
        : DEFAULT_UNIFIED_CONTENT_FILTER.allowGay,
    allowAnimated:
      typeof raw.allowAnimated === 'boolean'
        ? raw.allowAnimated
        : DEFAULT_UNIFIED_CONTENT_FILTER.allowAnimated,
    strictJumpscareShield:
      typeof raw.strictJumpscareShield === 'boolean'
        ? raw.strictJumpscareShield
        : DEFAULT_UNIFIED_CONTENT_FILTER.strictJumpscareShield,
  };
}

export function isDefaultUnifiedContentFilter(filter: UnifiedContentFilter): boolean {
  return (
    filter.audience === DEFAULT_UNIFIED_CONTENT_FILTER.audience &&
    filter.allowTrans === DEFAULT_UNIFIED_CONTENT_FILTER.allowTrans &&
    filter.allowFemboys === DEFAULT_UNIFIED_CONTENT_FILTER.allowFemboys &&
    filter.allowGay === DEFAULT_UNIFIED_CONTENT_FILTER.allowGay &&
    filter.allowAnimated === DEFAULT_UNIFIED_CONTENT_FILTER.allowAnimated &&
    filter.strictJumpscareShield === DEFAULT_UNIFIED_CONTENT_FILTER.strictJumpscareShield
  );
}

export function countUnifiedFilterCustomizations(
  filter: UnifiedContentFilter,
  blockedTagsCount = 0,
): number {
  let count = 0;
  if (filter.audience !== DEFAULT_UNIFIED_CONTENT_FILTER.audience) count += 1;
  if (filter.audience !== 'all') {
    if (filter.allowTrans) count += 1;
    if (filter.allowFemboys) count += 1;
    if (filter.allowGay) count += 1;
    if (filter.allowAnimated) count += 1;
  }
  if (!filter.strictJumpscareShield) count += 1;
  if (blockedTagsCount > 0) count += 1;
  return count;
}

export function serializeUnifiedContentFilter(filter: UnifiedContentFilter): string {
  return [
    filter.audience,
    filter.allowTrans ? '1' : '0',
    filter.allowFemboys ? '1' : '0',
    filter.allowGay ? '1' : '0',
    filter.allowAnimated ? '1' : '0',
    filter.strictJumpscareShield ? '1' : '0',
  ].join('|');
}

function getAudienceOption(audience: UnifiedAudienceMode): UnifiedAudienceOption {
  return (
    UNIFIED_AUDIENCE_OPTIONS.find((opt) => opt.value === audience) ??
    UNIFIED_AUDIENCE_OPTIONS[0]
  );
}

function countEnabledOptIns(filter: UnifiedContentFilter): number {
  if (filter.audience === 'all') return 0;
  return (
    (filter.allowTrans ? 1 : 0) +
    (filter.allowFemboys ? 1 : 0) +
    (filter.allowGay ? 1 : 0) +
    (filter.allowAnimated ? 1 : 0)
  );
}

export function getUnifiedFilterSummary(
  filter: UnifiedContentFilter,
  kittenMode: boolean,
): string {
  const opt = getAudienceOption(filter.audience);
  const parts: string[] = [kittenMode ? opt.kittenLabel : opt.label];
  const optIns = countEnabledOptIns(filter);
  if (optIns > 0) {
    parts.push(`+${optIns}`);
  }
  parts.push(filter.strictJumpscareShield ? 'Shield On' : 'Shield Off');
  return parts.join(' · ');
}

export function getUnifiedFilterPillLabel(
  filter: UnifiedContentFilter,
  kittenMode: boolean,
): string {
  const opt = getAudienceOption(filter.audience);
  const base = kittenMode ? opt.kittenShortLabel : opt.shortLabel;
  const optIns = countEnabledOptIns(filter);
  return optIns > 0 ? `${base} +${optIns}` : base;
}

export function deriveVideoContentPreference(
  filter: UnifiedContentFilter,
): ContentPreference {
  if (filter.audience === 'all') return 'include-all';
  if (filter.audience === 'sapphic-only') return 'lesbian';
  if (filter.allowGay || filter.allowTrans) return 'include-all';
  return 'standard';
}

function buildTagAndNicheTokens(
  tags: readonly string[],
  niches?: readonly string[],
): string[] {
  const tokens: string[] = [];
  for (const tag of tags) {
    const norm = normalizeFilterToken(tag);
    if (norm) tokens.push(norm);
  }
  if (niches) {
    for (const niche of niches) {
      const norm = normalizeFilterToken(niche);
      if (norm) tokens.push(norm);
    }
  }
  return tokens;
}

function passesUnifiedTokenAndMetaChecks(
  tokens: readonly string[],
  filter: UnifiedContentFilter,
  sexuality?: readonly string[],
): boolean {
  if (filter.strictJumpscareShield && matchesAny(tokens, UNIFIED_EXTREME_TAGS)) {
    return false;
  }

  if (filter.audience === 'all') {
    return true;
  }

  const sexValues = (sexuality ?? [])
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);

  const isSoloMaleWithoutFemale =
    matchesAny(tokens, SOLO_MALE_INDICATORS) &&
    !matchesAny(tokens, FEMALE_PRESENCE_TAGS);

  if (
    !filter.allowTrans &&
    (hasAnyTrans(tokens) ||
      sexValues.some((s) => s === 'trans' || s === 'shemale'))
  ) {
    return false;
  }

  if (
    !filter.allowFemboys &&
    (matchesAny(tokens, UNIFIED_FEMBOY_TAGS) ||
      sexValues.some((s) => s === 'femboy' || s === 'sissy'))
  ) {
    return false;
  }

  if (
    !filter.allowGay &&
    (matchesAny(tokens, UNIFIED_GAY_TAGS) ||
      isSoloMaleWithoutFemale ||
      sexValues.some((s) => s === 'gay' || s === 'bisexual'))
  ) {
    return false;
  }

  if (
    !filter.allowAnimated &&
    (matchesAny(tokens, UNIFIED_ANIMATED_TAGS) ||
      sexValues.includes('animated'))
  ) {
    return false;
  }

  if (filter.audience === 'straight-only') {
    if (
      sexValues.length > 0 &&
      sexValues.includes('lesbian') &&
      !sexValues.includes('straight')
    ) {
      return false;
    }
    if (matchesAny(tokens, SAPPHIC_ONLY_MARKERS)) {
      return false;
    }
  }

  if (filter.audience === 'sapphic-only') {
    if (sexValues.length > 0 && !sexValues.includes('lesbian')) {
      return false;
    }
    if (matchesAny(tokens, SAPPHIC_EXCLUDED_MALE_TAGS)) {
      return false;
    }
  }

  return true;
}

export function matchesUnifiedVideoFilter(
  item: Pick<MediaItem, 'title' | 'tags'>,
  filter: UnifiedContentFilter,
  mutedTags: readonly string[],
): boolean {
  if (mutedTags.length > 0 && isMediaItemMuted(item, mutedTags)) {
    return false;
  }

  const tokens = buildTagAndNicheTokens(item.tags);
  const title = item.title ?? '';

  if (
    filter.strictJumpscareShield &&
    (matchesAny(tokens, UNIFIED_EXTREME_TAGS) || TITLE_EXTREME_RE.test(title))
  ) {
    return false;
  }

  if (filter.audience === 'all') {
    return true;
  }

  if (!filter.allowTrans && (hasAnyTrans(tokens) || TITLE_TRANS_RE.test(title))) {
    return false;
  }

  if (
    !filter.allowFemboys &&
    (matchesAny(tokens, UNIFIED_FEMBOY_TAGS) || TITLE_FEMBOY_RE.test(title))
  ) {
    return false;
  }

  if (
    !filter.allowGay &&
    (matchesAny(tokens, UNIFIED_GAY_TAGS) || TITLE_GAY_RE.test(title))
  ) {
    return false;
  }

  if (
    !filter.allowAnimated &&
    (matchesAny(tokens, UNIFIED_ANIMATED_TAGS) || TITLE_ANIMATED_RE.test(title))
  ) {
    return false;
  }

  if (
    filter.audience === 'straight-only' &&
    (matchesAny(tokens, SAPPHIC_ONLY_MARKERS) || TITLE_SAPPHIC_ONLY_RE.test(title))
  ) {
    return false;
  }

  if (
    filter.audience === 'sapphic-only' &&
    matchesAny(tokens, SAPPHIC_EXCLUDED_MALE_TAGS)
  ) {
    return false;
  }

  return true;
}

export function filterUnifiedVideos<T extends Pick<MediaItem, 'title' | 'tags'>>(
  items: readonly T[],
  filter: UnifiedContentFilter,
  mutedTags: readonly string[],
): T[] {
  return items.filter((item) => matchesUnifiedVideoFilter(item, filter, mutedTags));
}

export function matchesUnifiedPhotoFilter(
  photo: Pick<PhotoItem, 'tags'>,
  filter: UnifiedContentFilter,
  mutedTags?: readonly string[],
  meta?: PhotoContentMeta,
): boolean {
  if (mutedTags && mutedTags.length > 0 && isPhotoMuted(photo, mutedTags)) {
    return false;
  }
  const tokens = buildTagAndNicheTokens(photo.tags, meta?.niches);
  return passesUnifiedTokenAndMetaChecks(tokens, filter, meta?.sexuality);
}

export function matchesUnifiedLoopFilter(
  item: { tags: readonly string[] },
  filter: UnifiedContentFilter,
  mutedTags?: readonly string[],
  meta?: LoopContentMeta,
): boolean {
  if (mutedTags && mutedTags.length > 0 && isPhotoMuted({ tags: [...item.tags] }, mutedTags)) {
    return false;
  }
  const tokens = buildTagAndNicheTokens(item.tags, meta?.niches);
  return passesUnifiedTokenAndMetaChecks(tokens, filter, meta?.sexuality);
}

export function isUnifiedTagSafe(
  tag: string,
  filter: UnifiedContentFilter,
  mutedTags?: readonly string[],
): boolean {
  const norm = normalizeFilterToken(tag);
  if (!norm) return false;
  return matchesUnifiedPhotoFilter({ tags: [norm] }, filter, mutedTags);
}

export function getRealbooruUnifiedFilterTokens(
  filter: UnifiedContentFilter,
  hasUserQuery: boolean,
): { include: string[]; exclude: string[] } {
  if (filter.audience === 'all') {
    return { include: [], exclude: [] };
  }

  const include: string[] = [];
  const exclude: string[] = [];

  if (filter.audience === 'sapphic-only') {
    if (!hasUserQuery) {
      include.push('lesbian');
    }
    exclude.push('-1boy', '-penis');
  }

  if (!filter.allowTrans) {
    exclude.push('-transgender', '-trans', '-shemale', '-futanari');
  }

  if (!filter.allowFemboys) {
    exclude.push('-femboy', '-sissy');
  }

  if (!filter.allowGay) {
    exclude.push('-gay', '-yaoi', '-male_only');
  }

  if (filter.audience === 'straight-only') {
    exclude.push('-lesbian');
  }

  return { include, exclude };
}

export function getRedgifsUnifiedFilterTag(
  filter: UnifiedContentFilter,
  hasUserQuery: boolean,
): string | null {
  if (hasUserQuery) return null;
  if (filter.audience === 'sapphic-only') return 'Lesbian';
  return null;
}

export function getRedgifsLoopUnifiedTag(
  filter: UnifiedContentFilter,
  hasUserQuery: boolean,
): string | null {
  return getRedgifsUnifiedFilterTag(filter, hasUserQuery);
}
