import type { PhotoContentFilter } from '@/services/privacy/photoContentFilter';
import type { UnifiedContentFilter } from '@/services/privacy/unifiedContentFilter';
import type { ContentPreference } from './types';

export type { PhotoContentFilter };

export type PhotoSourceId = 'realbooru' | 'redgifs';
export type PhotoProviderId = 'all' | PhotoSourceId;
export type PhotoKind = 'photo' | 'still';
export type RedgifsOrderOption = 'trending' | 'latest' | 'top7' | 'top28' | 'top';
export type RedgifsMediaFilter = 'all' | 'photos' | 'stills';

export interface PhotoItem {
  id: string;
  imageUrl: string;
  thumbnailUrl: string;
  width: number;
  height: number;
  tags: string[];
  source: PhotoSourceId;
  kind?: PhotoKind;
}

export interface PhotoSearchParams {
  page: number;
  limit?: number;
  tags?: string;
  mutedTags?: readonly string[];
  order?: RedgifsOrderOption;
  mediaFilter?: RedgifsMediaFilter;
  contentPreference?: ContentPreference;
  photoContentFilter?: PhotoContentFilter;
  strictPhotoShield?: boolean;
  unifiedContentFilter?: UnifiedContentFilter;
}

export interface PhotoSearchResult {
  items: PhotoItem[];
  page: number;
  hasMore: boolean;
}

export interface PhotoProviderMeta {
  id: PhotoProviderId;
  name: string;
  description: string;
  isBlended?: boolean;
}

export function getPhotoKey(source: PhotoSourceId, id: string): string {
  return `${source}:${id}`;
}
