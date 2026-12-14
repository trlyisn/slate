export type SearchEasterEgg = 'barrel-roll' | 'matrix' | 'konami';

export function detectSearchEasterEgg(query: string): SearchEasterEgg | null {
  const normalized = query.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalized) return null;
  if (normalized === 'do a barrel roll' || normalized === 'barrel roll') {
    return 'barrel-roll';
  }
  if (normalized === 'matrix' || normalized === 'the matrix') {
    return 'matrix';
  }
  if (normalized === 'konami') {
    return 'konami';
  }
  return null;
}
