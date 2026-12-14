import type { MediaItem } from '@/services/providers/types';
import {
  type CalculatorKey,
  initialCalculatorState,
  pressCalculatorKey,
} from '../calculator';
import { detectSearchEasterEgg } from '../searchTricks';
import { getCrossedMilestone, getShieldRank } from '../shieldRanks';
import { computeLibraryTelemetry } from '../telemetry';

const runCalc = (keys: CalculatorKey[]) => {
  let state = initialCalculatorState;
  let exited = false;
  let toggledKitten = false;
  for (const key of keys) {
    const res = pressCalculatorKey(state, key);
    state = res.state;
    if (res.triggeredSecretExit) exited = true;
    if (res.triggeredKittenToggle) toggledKitten = true;
  }
  return { state, exited, toggledKitten };
};

describe('calculator engine', () => {
  it('computes basic arithmetic accurately', () => {
    expect(runCalc(['7', '+', '8', '=']).state.display).toBe('15');
    expect(runCalc(['9', '*', '6', '=']).state.display).toBe('54');
    expect(runCalc(['1', '0', '/', '0', '=']).state.display).toBe('Error');
    expect(runCalc(['5', '0', '%']).state.display).toBe('0.5');
  });

  it('triggers secret exit only on 1337= without pending operator', () => {
    const secret = runCalc(['1', '3', '3', '7', '=']);
    expect(secret.exited).toBe(true);
    expect(secret.toggledKitten).toBe(false);

    const arithmetic = runCalc(['1', '3', '3', '7', '+', '1', '=']);
    expect(arithmetic.exited).toBe(false);
    expect(arithmetic.toggledKitten).toBe(false);
    expect(arithmetic.state.display).toBe('1338');
  });

  it('triggers secret Kitten Mode toggle on 738= (PET) and 228= (CAT) without breaking math', () => {
    const pet = runCalc(['7', '3', '8', '=']);
    expect(pet.exited).toBe(true);
    expect(pet.toggledKitten).toBe(true);

    const cat = runCalc(['2', '2', '8', '=']);
    expect(cat.exited).toBe(true);
    expect(cat.toggledKitten).toBe(true);

    const petMath = runCalc(['7', '3', '8', '+', '1', '=']);
    expect(petMath.exited).toBe(false);
    expect(petMath.toggledKitten).toBe(false);
    expect(petMath.state.display).toBe('739');

    const catMath = runCalc(['2', '2', '8', '*', '2', '=']);
    expect(catMath.exited).toBe(false);
    expect(catMath.toggledKitten).toBe(false);
    expect(catMath.state.display).toBe('456');
  });
});

describe('shieldRanks', () => {
  it('assigns ranks and detects crossed milestones', () => {
    expect(getShieldRank(0).title).toBe('Rookie');
    expect(getShieldRank(10).title).toBe('Popup Slayer');
    expect(getShieldRank(50).title).toBe('Tracker Hunter');
    expect(getShieldRank(150).title).toBe('Ghost Protocol');
    expect(getShieldRank(500).title).toBe('Void Architect');
    expect(getShieldRank(500).next).toBeNull();

    expect(getCrossedMilestone(9, 10)).toBe(10);
    expect(getCrossedMilestone(10, 11)).toBeNull();
    expect(getCrossedMilestone(49, 50)).toBe(50);
  });
});

describe('searchTricks', () => {
  it('detects supported easter egg queries', () => {
    expect(detectSearchEasterEgg('Do a Barrel Roll')).toBe('barrel-roll');
    expect(detectSearchEasterEgg('  matrix ')).toBe('matrix');
    expect(detectSearchEasterEgg('KONAMI')).toBe('konami');
    expect(detectSearchEasterEgg('4k amateur')).toBeNull();
  });
});

describe('computeLibraryTelemetry', () => {
  it('aggregates runtime, provider split, top tags, and rank', () => {
    const itemA: MediaItem = {
      id: 'a',
      providerId: 'eporner',
      title: 'A',
      embedUrl: 'https://www.eporner.com/embed/a/',
      sourceUrl: 'https://www.eporner.com/video-a/',
      thumbnailUrl: 'https://static.eporner.com/a.jpg',
      durationSec: 300,
      durationFormatted: '5:00',
      tags: ['4k', 'pov'],
    };
    const itemB: MediaItem = {
      id: 'b',
      providerId: 'redtube',
      title: 'B',
      embedUrl: 'https://embed.redtube.com/?id=b',
      sourceUrl: 'https://www.redtube.com/b',
      thumbnailUrl: 'https://ei-ph.rdtcdn.com/b.jpg',
      durationSec: 120,
      durationFormatted: '2:00',
      tags: ['pov', 'hd'],
    };

    const telemetry = computeLibraryTelemetry({
      bookmarks: [itemA],
      collections: [{ id: 'c1', name: 'Fav', createdAt: 1, itemIds: ['eporner:a'] }],
      history: [
        { item: itemA, watchedAt: 10 },
        { item: itemB, watchedAt: 20 },
      ],
      lifetimeBlockedCount: 55,
    });

    expect(telemetry.totalSaved).toBe(1);
    expect(telemetry.totalWatched).toBe(2);
    expect(telemetry.totalWatchDurationSec).toBe(420);
    expect(telemetry.topTags[0]).toEqual({ tag: 'pov', count: 3 });
    expect(telemetry.providerBreakdown[0]).toEqual({ providerId: 'eporner', count: 2 });
    expect(telemetry.shieldRank.title).toBe('Tracker Hunter');
  });
});
