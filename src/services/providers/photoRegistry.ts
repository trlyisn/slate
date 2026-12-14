import type {
  PhotoProviderId,
  PhotoProviderMeta,
  PhotoSearchParams,
  PhotoSearchResult,
} from './photoTypes';
import { fetchRealbooruPhotos } from './realbooru';
import { fetchRedgifsPhotos, interleavePhotos } from './redgifs';

export const CONCRETE_PHOTO_PROVIDERS: readonly PhotoProviderMeta[] = [
  {
    id: 'redgifs',
    name: 'RedGIFs',
    description: 'HD photos & stills via RedGIFs API v2',
  },
  {
    id: 'realbooru',
    name: 'Realbooru',
    description: 'Tag-searchable photo & GIF board',
  },
];

export const SELECTABLE_PHOTO_PROVIDERS: readonly PhotoProviderMeta[] = [
  {
    id: 'all',
    name: 'All Photos',
    description: 'Blended RedGIFs + Realbooru gallery',
    isBlended: true,
  },
  ...CONCRETE_PHOTO_PROVIDERS,
];

const PHOTO_PROVIDER_MAP = new Map<PhotoProviderId, PhotoProviderMeta>(
  SELECTABLE_PHOTO_PROVIDERS.map((meta) => [meta.id, meta]),
);

export function getPhotoProviders(): readonly PhotoProviderMeta[] {
  return SELECTABLE_PHOTO_PROVIDERS;
}

export function getConcretePhotoProviders(): readonly PhotoProviderMeta[] {
  return CONCRETE_PHOTO_PROVIDERS;
}

export function getPhotoProviderMeta(id: PhotoProviderId): PhotoProviderMeta {
  return PHOTO_PROVIDER_MAP.get(id) ?? SELECTABLE_PHOTO_PROVIDERS[0];
}

export async function fetchPhotosByProvider(
  providerId: PhotoProviderId,
  params: PhotoSearchParams,
): Promise<PhotoSearchResult> {
  if (providerId === 'realbooru') {
    return fetchRealbooruPhotos(params);
  }
  if (providerId === 'redgifs') {
    return fetchRedgifsPhotos(params);
  }

  const perProviderLimit = Math.ceil((params.limit ?? 30) / 2);
  const settled = await Promise.allSettled([
    fetchRedgifsPhotos({ ...params, limit: perProviderLimit }),
    fetchRealbooruPhotos({ ...params, limit: perProviderLimit }),
  ]);

  const fulfilled = settled
    .filter((r): r is PromiseFulfilledResult<PhotoSearchResult> => r.status === 'fulfilled')
    .map((r) => r.value);

  if (fulfilled.length === 0) {
    const firstRejected = settled.find(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    );
    throw firstRejected?.reason instanceof Error
      ? firstRejected.reason
      : new Error('All photo sources failed to respond.');
  }

  return {
    items: interleavePhotos(fulfilled.map((r) => r.items)),
    page: Math.max(0, Math.floor(params.page)),
    hasMore: fulfilled.some((r) => r.hasMore),
  };
}
