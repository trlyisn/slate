import type {
  MediaItem,
  MediaProvider,
  ProviderSearchParams,
  ProviderSearchResult,
} from './types';

export const ALL_SOURCES_PROVIDER_ID = 'all';

export function interleaveItems(lists: MediaItem[][]): MediaItem[] {
  const maxLen = lists.reduce((max, list) => Math.max(max, list.length), 0);
  const result: MediaItem[] = [];
  for (let i = 0; i < maxLen; i++) {
    for (const list of lists) {
      if (i < list.length) {
        result.push(list[i]);
      }
    }
  }
  return result;
}

export function createAllSourcesProvider(sources: MediaProvider[]): MediaProvider {
  const fetchBlended = async (
    params: ProviderSearchParams,
    kind: 'feed' | 'search',
  ): Promise<ProviderSearchResult> => {
    const settled = await Promise.allSettled(
      sources.map((source) =>
        kind === 'feed'
          ? source.getFeed({ ...params, perPage: 15 })
          : source.search({ ...params, perPage: 15 }),
      ),
    );

    const fulfilled = settled
      .filter((r): r is PromiseFulfilledResult<ProviderSearchResult> => r.status === 'fulfilled')
      .map((r) => r.value);

    if (fulfilled.length === 0) {
      const firstError = settled.find(
        (r): r is PromiseRejectedResult => r.status === 'rejected',
      );
      throw firstError?.reason instanceof Error
        ? firstError.reason
        : new Error('All media sources failed to respond.');
    }

    const items = interleaveItems(fulfilled.map((r) => r.items));
    const hasMore = fulfilled.some((r) => r.hasMore);
    const totalCount = fulfilled.reduce((sum, r) => sum + (r.totalCount ?? 0), 0);

    return {
      items,
      page: params.page,
      totalCount: totalCount > 0 ? totalCount : undefined,
      hasMore,
    };
  };

  return {
    id: ALL_SOURCES_PROVIDER_ID,
    name: 'All Sources',
    description: `Blended ${sources.map((s) => s.name).join(' + ')} feed`,
    baseUrl: '',
    supportedSorts: ['popular', 'latest', 'top-rated'],
    popularTags: ['4k', 'hd', 'amateur', 'pov', 'homemade', 'solo', 'compilation', 'vr'],
    webViewPolicy: {
      allowedHosts: [],
      allowedHostSuffixes: [],
    },
    getFeed: (params) => fetchBlended(params, 'feed'),
    search: (params) => fetchBlended(params, 'search'),
    async getById() {
      return null;
    },
  };
}
