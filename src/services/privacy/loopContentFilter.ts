import { normalizeMutedTag } from './tagBlacklist';

export interface LoopFilterPreferences {
  allowTrans: boolean;
  allowFemboys: boolean;
  allowGay: boolean;
  allowExtreme: boolean;
  blockedTags: string[];
}

export type LoopFilterToggleKey =
  | 'allowTrans'
  | 'allowFemboys'
  | 'allowGay'
  | 'allowExtreme';

export const DEFAULT_LOOP_FILTER_PREFERENCES: LoopFilterPreferences = {
  allowTrans: false,
  allowFemboys: false,
  allowGay: false,
  allowExtreme: false,
  blockedTags: [],
};

export interface LoopFilterGroupOption {
  key: LoopFilterToggleKey;
  label: string;
  description: string;
  kittenLabel: string;
  kittenDescription: string;
}

export const LOOP_FILTER_GROUP_OPTIONS: readonly LoopFilterGroupOption[] = [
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
    key: 'allowExtreme',
    label: 'Extreme / Niche Fetishes',
    description: 'Include scat, piss, feet, furry, hentai, cartoon & 3D tags',
    kittenLabel: 'Animated & Storybook',
    kittenDescription: 'Include illustrated, pastel & cartoon kitten clips',
  },
];

export const TRANS_LOOP_TAGS = new Set<string>([
  'trans',
  'transgender',
  'ts',
  'shemale',
  'ladyboy',
  'tgirl',
  't_girl',
  'tranny',
  'mtf',
  'ftm',
  'trans_woman',
  'trans_girl',
  'trans_man',
  'multiple_trans',
  'futanari',
  'futa',
  'dickgirl',
  'girldick',
  'gock',
]);

export const FEMBOY_LOOP_TAGS = new Set<string>([
  'femboy',
  'femboys',
  'sissy',
  'sissy_slut',
  'trap',
  'crossdresser',
  'crossdressing',
  'cd',
  'boymoder',
]);

export const GAY_LOOP_TAGS = new Set<string>([
  'gay',
  'gay_sex',
  'yaoi',
  'bara',
  'solo_male',
  'male_solo',
  'male_only',
  'male_focus',
  'dick_only',
  'cock_only',
  'solo_cock',
  'penis_only',
  'man_on_man',
  'men_only',
  'boys_only',
  'boy_pussy',
  'bussy',
  'male_masturbation',
  'asian_cock',
  'real_cock',
  'big_dick_bottoms',
  'twink',
  'gay_twink',
  'mmf',
  'mm',
  'bisexual',
  'bi',
  'bi_kinky',
]);

export const EXTREME_LOOP_TAGS = new Set<string>([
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
  'feet',
  'foot',
  'foot_fetish',
  'footjob',
  'soles',
  'toes',
  'furry',
  'yiff',
  'anthro',
  'hentai',
  'hanime',
  'western_hentai',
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
  'vomit',
  'gore',
  'guro',
  'bestiality',
  'zoophilia',
  'diaper',
  'abdl',
  'vore',
  'prolapse',
  'ballbusting',
  'cbt',
  'sounding',
  'tentacles',
  'monster',
  'monster_cock',
]);

const MULTI_TRANS_PATTERN = /^\d+trans$/;

function normalizeLoopToken(raw: string): string {
  return normalizeMutedTag(raw.replace(/-/g, '_'));
}

function isTransLoopToken(token: string): boolean {
  return (
    TRANS_LOOP_TAGS.has(token) ||
    MULTI_TRANS_PATTERN.test(token) ||
    token.startsWith('ts_')
  );
}

function buildBlockedSet(
  blockedTags: readonly string[],
  globalMutedTags?: readonly string[],
): Set<string> {
  const set = new Set<string>();
  for (const raw of blockedTags) {
    const norm = normalizeLoopToken(raw);
    if (norm) set.add(norm);
  }
  if (globalMutedTags) {
    for (const raw of globalMutedTags) {
      const norm = normalizeLoopToken(raw);
      if (norm) set.add(norm);
    }
  }
  return set;
}

export interface LoopContentMeta {
  sexuality?: readonly string[];
  niches?: readonly string[];
}

export function matchesLoopFilter(
  item: { tags: readonly string[] },
  prefs: LoopFilterPreferences,
  globalMutedTags?: readonly string[],
  meta?: LoopContentMeta,
): boolean {
  const tokens: string[] = [];
  for (const tag of item.tags) {
    const norm = normalizeLoopToken(tag);
    if (norm) tokens.push(norm);
  }
  if (meta?.niches) {
    for (const niche of meta.niches) {
      const norm = normalizeLoopToken(niche);
      if (norm) tokens.push(norm);
    }
  }

  const blockedSet = buildBlockedSet(prefs.blockedTags, globalMutedTags);
  if (blockedSet.size > 0 && tokens.some((token) => blockedSet.has(token))) {
    return false;
  }

  if (meta?.sexuality && meta.sexuality.length > 0) {
    const sexValues = meta.sexuality.map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (
      !prefs.allowGay &&
      sexValues.some((s) => s === 'gay' || s === 'bisexual')
    ) {
      return false;
    }
    if (
      !prefs.allowTrans &&
      sexValues.some((s) => s === 'trans' || s === 'shemale')
    ) {
      return false;
    }
    if (
      !prefs.allowFemboys &&
      sexValues.some((s) => s === 'femboy' || s === 'sissy')
    ) {
      return false;
    }
    if (!prefs.allowExtreme && sexValues.includes('animated')) {
      return false;
    }
  }

  if (!prefs.allowTrans && tokens.some(isTransLoopToken)) {
    return false;
  }
  if (!prefs.allowFemboys && tokens.some((token) => FEMBOY_LOOP_TAGS.has(token))) {
    return false;
  }
  if (!prefs.allowGay && tokens.some((token) => GAY_LOOP_TAGS.has(token))) {
    return false;
  }
  if (!prefs.allowExtreme && tokens.some((token) => EXTREME_LOOP_TAGS.has(token))) {
    return false;
  }

  return true;
}

export function isLoopTagAllowed(
  tag: string,
  prefs: LoopFilterPreferences,
  globalMutedTags?: readonly string[],
): boolean {
  const norm = normalizeLoopToken(tag);
  if (!norm) return false;
  return matchesLoopFilter({ tags: [norm] }, prefs, globalMutedTags);
}

export function countActiveLoopFilterOverrides(prefs: LoopFilterPreferences): number {
  let count = 0;
  if (prefs.allowTrans) count += 1;
  if (prefs.allowFemboys) count += 1;
  if (prefs.allowGay) count += 1;
  if (prefs.allowExtreme) count += 1;
  if (prefs.blockedTags.length > 0) count += 1;
  return count;
}
