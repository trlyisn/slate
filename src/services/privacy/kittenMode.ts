import kitten01 from '../../../assets/kittens/kitten-01.jpg';
import kitten02 from '../../../assets/kittens/kitten-02.jpg';
import kitten03 from '../../../assets/kittens/kitten-03.jpg';
import kitten04 from '../../../assets/kittens/kitten-04.jpg';
import kitten05 from '../../../assets/kittens/kitten-05.jpg';
import kitten06 from '../../../assets/kittens/kitten-06.jpg';
import kitten07 from '../../../assets/kittens/kitten-07.jpg';
import kitten08 from '../../../assets/kittens/kitten-08.jpg';
import kitten09 from '../../../assets/kittens/kitten-09.jpg';
import kitten10 from '../../../assets/kittens/kitten-10.jpg';
import kitten11 from '../../../assets/kittens/kitten-11.jpg';
import kitten12 from '../../../assets/kittens/kitten-12.jpg';

import {
  type ContentPreference,
  getContentPreferenceLabel,
} from '@/services/providers/types';
import {
  getThumbnailImageSource,
  type ThumbnailImageSource,
} from '@/utils/imageSource';

export const KITTEN_ASSETS: readonly number[] = [
  kitten01,
  kitten02,
  kitten03,
  kitten04,
  kitten05,
  kitten06,
  kitten07,
  kitten08,
  kitten09,
  kitten10,
  kitten11,
  kitten12,
];

export const KITTEN_TITLES: readonly string[] = [
  'Sleepy Ginger Kitten Discovers a Sunbeam',
  'Tiny Tabby Plays Hide and Seek in a Cardboard Box',
  'Two Best-Friend Kittens Sharing a Warm Blanket',
  'Curious Tuxedo Cat Inspects the Morning Coffee',
  'Cozy Rainy Afternoon Nap by the Window',
  'Golden Puppy Meets a Very Brave Smol Kitten',
  'Baby Bunny and Kitten Napping in Clover',
  'Baking Sourdough While My Cat Supervises',
  'Purring Therapy: 10 Minutes of Happy Kittens',
  'Cat Cafe Tour: Meeting Ten Rescue Kittens',
  'Fluffy Ragdoll Watching Raindrops Race on Glass',
  'Kitten vs. Pastel Yarn Ball (Slow Motion)',
  'Scottish Fold Sits Politely Beside Warm Tea',
  'Silver Tabby Chasing Butterflies in the Daisies',
  'Black Kitten Claims the Wicker Porch Basket',
  'Fireplace Stretch: Ultimate Sunday Evening Mood',
  'Autumn Leaves and One Very Excited Orange Cat',
  'Quiet Library Study Session With a Sleeping Cat',
  'Tiny Paws Making Biscuits on a Knitted Throw',
  'Backyard Garden Stroll Through Fresh Lavender',
  'Kitten Hears Soft Acoustic Guitar for the First Time',
  'Morning Stretch Routine: Feline Yoga Edition',
  'Fluffy Trio Falls Asleep Inside One Laundry Basket',
  'Little Explorer Discovers a Sunlit Bookshelf',
  'Warm Cinnamon Rolls & One Patient Supervisor',
  'Golden Hour Walk With a Curious Foster Kitten',
  'Snowy Window Watching From a Heated Blanket',
  'Rescue Kitten Graduation Day: Ready for Home',
  'Soft Lo-Fi Rain Sounds and Steady Cat Purrs',
  'Baby Lop Bunny Shares Dandelions With a Friend',
  'Polite Cat Waits Patiently for Afternoon Treats',
  'Miniature Fort Builder: Blankets and Whiskers',
  'Sunny Patio Breeze and Slow Blinking Greetings',
  'Tuxedo Kitten Learns How Mirrors Work',
  'First Time Seeing Falling Maple Leaves Outside',
  'Evening Tea Ritual With Two Cozy Companions',
  'Woven Basket Naptime: Zero Interruptions Allowed',
  'Garden Daisies and a Very Gentle Nose Boop',
];

export const KITTEN_TAGS: readonly string[] = [
  'kittens',
  'cozy',
  'naps',
  'puppies',
  'purrs',
  'sunbeam',
  'fluffy',
  'garden',
  'rain',
  'yarn',
  'tea',
  'baking',
  'whiskers',
  'blankets',
  'bunnies',
  'autumn',
  'fireplace',
  'books',
  'catcafe',
  'playful',
  'clouds',
  'flowers',
  'cuddles',
  'gentle',
];

export const KITTEN_COLLECTION_NAMES: readonly string[] = [
  'Cozy Nap Playlist',
  'Favorite Whiskers',
  'Rainy Day Purrs',
  'Sunny Window Clips',
  'Fluffy Friends',
  'Weekend Cat Cafe',
  'Warm Blanket Mix',
  'Gentle Morning Clips',
  'Garden Adventures',
  'Tiny Paws Archive',
];

const KITTEN_PROVIDER_NAMES: Record<string, string> = {
  eporner: 'PurrStream',
  redtube: 'WhiskerTV',
  all: 'All Channels',
  realbooru: 'Cozy Gallery',
  redgifs: 'PurrSnaps',
  'all-photos': 'All Galleries',
};

const KITTEN_PROVIDER_DESCRIPTIONS: Record<string, string> = {
  eporner: 'Cozy HD kitten & pet clips',
  redtube: 'Curated feline & nature shorts',
  all: 'Blended cozy feed from every channel',
  realbooru: 'Curated sunlit pet photography',
  redgifs: 'HD kitten photos & cozy stills',
  'all-photos': 'Blended cozy photos from every gallery',
};

const KITTEN_CONTENT_PREF_LABELS: Record<ContentPreference, string> = {
  standard: 'Classic',
  'include-all': 'All Pets',
  'gay-only': 'Playful',
  lesbian: 'Sleepy',
  trans: 'Fluffy',
  hentai: 'Animated',
  vr: '360° Cozy',
  amateur: 'Home Clips',
};

/**
 * Deterministic unsigned 32-bit FNV-1a hash so every item maps consistently
 * to the same kitten photo and cozy label with zero flicker across re-renders.
 */
export function hashSeed(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function getKittenImage(seed: string): number {
  return KITTEN_ASSETS[hashSeed(seed) % KITTEN_ASSETS.length];
}

export function getKittenPreviewFrames(seed: string, count = 4): number[] {
  const total = KITTEN_ASSETS.length;
  const safeCount = Math.max(1, Math.min(count, total));
  const start = hashSeed(seed) % total;
  const step = 5; // coprime with 12 so frames are distinct & visually varied
  const frames: number[] = [];
  for (let i = 0; i < safeCount; i++) {
    frames.push(KITTEN_ASSETS[(start + i * step) % total]);
  }
  return frames;
}

export function getDisplayTitle(
  title: string,
  seed: string,
  kittenMode: boolean,
): string {
  if (!kittenMode) return title;
  return KITTEN_TITLES[hashSeed(`title:${seed}`) % KITTEN_TITLES.length];
}

export function getDisplayThumbnailSource(
  uri: string,
  providerId: string | undefined,
  seed: string,
  kittenMode: boolean,
): number | ThumbnailImageSource {
  if (kittenMode) {
    return getKittenImage(seed);
  }
  return getThumbnailImageSource(uri, providerId);
}

export function getDisplayProviderName(
  providerId: string,
  fallbackName: string,
  kittenMode: boolean,
): string {
  if (!kittenMode) return fallbackName;
  return KITTEN_PROVIDER_NAMES[providerId] ?? 'CozyStream';
}

export function getDisplayProviderDescription(
  providerId: string,
  fallbackDescription: string,
  kittenMode: boolean,
): string {
  if (!kittenMode) return fallbackDescription;
  return KITTEN_PROVIDER_DESCRIPTIONS[providerId] ?? 'Family-friendly cozy clips';
}

export function getDisplayTag(tag: string, kittenMode: boolean): string {
  if (!kittenMode) return tag;
  return KITTEN_TAGS[hashSeed(`tag:${tag.toLowerCase()}`) % KITTEN_TAGS.length];
}

export function getDisplayContentPreferenceLabel(
  pref: ContentPreference,
  kittenMode: boolean,
): string {
  if (!kittenMode) return getContentPreferenceLabel(pref);
  return KITTEN_CONTENT_PREF_LABELS[pref] ?? 'Classic';
}

export function getDisplayCollectionName(
  name: string,
  collectionId: string,
  kittenMode: boolean,
): string {
  if (!kittenMode) return name;
  return KITTEN_COLLECTION_NAMES[
    hashSeed(`col:${collectionId}`) % KITTEN_COLLECTION_NAMES.length
  ];
}
