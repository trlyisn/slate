import type { MediaItem } from '@/services/providers/types';
import type { HistoryEntry, MediaCollection } from '@/store/useLibraryStore';
import { getShieldRank, type ShieldRank } from './shieldRanks';

export interface LibraryTelemetry {
  totalSaved: number;
  totalCollections: number;
  totalWatched: number;
  totalWatchDurationSec: number;
  topTags: { tag: string; count: number }[];
  providerBreakdown: { providerId: string; count: number }[];
  shieldRank: ShieldRank;
}

export function computeLibraryTelemetry(input: {
  bookmarks: MediaItem[];
  collections: MediaCollection[];
  history: HistoryEntry[];
  lifetimeBlockedCount: number;
}): LibraryTelemetry {
  const tagCounts = new Map<string, { label: string; count: number }>();
  const providerCounts = new Map<string, number>();

  let totalWatchDurationSec = 0;
  for (const entry of input.history) {
    totalWatchDurationSec += Math.max(0, entry.item.durationSec || 0);
    providerCounts.set(
      entry.item.providerId,
      (providerCounts.get(entry.item.providerId) ?? 0) + 1,
    );
    for (const tag of entry.item.tags ?? []) {
      const clean = tag.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      const prev = tagCounts.get(key);
      tagCounts.set(key, { label: prev?.label ?? clean, count: (prev?.count ?? 0) + 1 });
    }
  }

  for (const bm of input.bookmarks) {
    providerCounts.set(bm.providerId, (providerCounts.get(bm.providerId) ?? 0) + 1);
    for (const tag of bm.tags ?? []) {
      const clean = tag.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      const prev = tagCounts.get(key);
      tagCounts.set(key, { label: prev?.label ?? clean, count: (prev?.count ?? 0) + 1 });
    }
  }

  const topTags = Array.from(tagCounts.values())
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 5)
    .map((entry) => ({ tag: entry.label, count: entry.count }));

  const providerBreakdown = Array.from(providerCounts.entries())
    .map(([providerId, count]) => ({ providerId, count }))
    .sort((a, b) => b.count - a.count);

  return {
    totalSaved: input.bookmarks.length,
    totalCollections: input.collections.length,
    totalWatched: input.history.length,
    totalWatchDurationSec,
    topTags,
    providerBreakdown,
    shieldRank: getShieldRank(input.lifetimeBlockedCount),
  };
}
