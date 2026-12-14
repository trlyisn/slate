export interface ShieldRank {
  title: string;
  min: number;
  next: number | null;
}

export const SHIELD_RANKS: ShieldRank[] = [
  { title: 'Rookie', min: 0, next: 10 },
  { title: 'Popup Slayer', min: 10, next: 50 },
  { title: 'Tracker Hunter', min: 50, next: 150 },
  { title: 'Ghost Protocol', min: 150, next: 500 },
  { title: 'Void Architect', min: 500, next: null },
];

export const SHIELD_MILESTONES = [10, 25, 50, 100, 250, 500, 1000] as const;

export function getShieldRank(count: number): ShieldRank {
  const safe = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0));
  let current = SHIELD_RANKS[0];
  for (const rank of SHIELD_RANKS) {
    if (safe >= rank.min) {
      current = rank;
    }
  }
  return current;
}

export function getCrossedMilestone(prevCount: number, nextCount: number): number | null {
  for (const milestone of SHIELD_MILESTONES) {
    if (prevCount < milestone && nextCount >= milestone) {
      return milestone;
    }
  }
  return null;
}
