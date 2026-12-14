export type SortOption = 'popular' | 'latest' | 'top-rated' | 'longest';

export type ContentPreference =
  | 'standard'
  | 'include-all'
  | 'gay-only'
  | 'lesbian'
  | 'trans'
  | 'hentai'
  | 'vr'
  | 'amateur';

export const CONTENT_PREFERENCE_OPTIONS: {
  value: ContentPreference;
  label: string;
}[] = [
  { value: 'standard', label: 'Straight' },
  { value: 'include-all', label: 'All' },
  { value: 'gay-only', label: 'Gay' },
  { value: 'lesbian', label: 'Lesbian' },
  { value: 'trans', label: 'Trans' },
  { value: 'hentai', label: 'Hentai' },
  { value: 'vr', label: 'VR' },
  { value: 'amateur', label: 'Amateur' },
];

export function getContentPreferenceLabel(pref: ContentPreference): string {
  return (
    CONTENT_PREFERENCE_OPTIONS.find((opt) => opt.value === pref)?.label ?? 'Straight'
  );
}

export interface ProviderWebViewPolicy {
  allowedHosts: string[];
  allowedHostSuffixes: string[];
  customCssHideSelectors?: string[];
}

export interface MediaItem {
  id: string;
  providerId: string;
  title: string;
  embedUrl: string;
  sourceUrl: string;
  thumbnailUrl: string;
  previewThumbs?: string[];
  durationSec: number;
  durationFormatted: string;
  views?: number;
  rating?: number;
  qualityBadge?: string;
  tags: string[];
  publishedAt?: string;
}

export interface ProviderSearchParams {
  query?: string;
  page: number;
  perPage?: number;
  sort: SortOption;
  hdOnly?: boolean;
  contentPreference?: ContentPreference;
  tag?: string;
}

export interface ProviderSearchResult {
  items: MediaItem[];
  page: number;
  totalPages?: number;
  totalCount?: number;
  hasMore: boolean;
}

export interface MediaProvider {
  id: string;
  name: string;
  description: string;
  baseUrl: string;
  supportedSorts: SortOption[];
  popularTags: string[];
  webViewPolicy: ProviderWebViewPolicy;
  getFeed(params: ProviderSearchParams): Promise<ProviderSearchResult>;
  search(params: ProviderSearchParams): Promise<ProviderSearchResult>;
  getById(id: string): Promise<MediaItem | null>;
}

export function getMediaKey(providerId: string, id: string): string {
  return `${providerId}:${id}`;
}
