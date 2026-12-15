import {
  DEFAULT_LOOP_FILTER_PREFERENCES,
  type LoopFilterPreferences,
  matchesLoopFilter,
} from '@/services/privacy/loopContentFilter';
import {
  getRedgifsContentFilterTag,
  matchesPhotoContentFilter,
  type PhotoContentFilter,
} from '@/services/privacy/photoContentFilter';
import { filterMutedPhotos } from '@/services/privacy/tagBlacklist';
import {
  getRedgifsLoopUnifiedTag,
  getRedgifsUnifiedFilterTag,
  matchesUnifiedLoopFilter,
  matchesUnifiedPhotoFilter,
  type UnifiedContentFilter,
} from '@/services/privacy/unifiedContentFilter';
import { REDGIFS_REFERER, REDGIFS_USER_AGENT } from '@/utils/imageSource';
import {
  getPhotoKey,
  type PhotoItem,
  type PhotoSearchParams,
  type PhotoSearchResult,
  type RedgifsMediaFilter,
  type RedgifsOrderOption,
} from './photoTypes';
import type { ContentPreference } from './types';

export { REDGIFS_REFERER, REDGIFS_USER_AGENT };

export const REDGIFS_API_BASE = 'https://api.redgifs.com/v2';
const REQUEST_TIMEOUT_MS = 12000;
const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000;
const DEFAULT_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_TRENDING_TAGS = 16;

export const REDGIFS_ORDER_OPTIONS: readonly {
  key: RedgifsOrderOption;
  label: string;
}[] = [
  { key: 'trending', label: 'Trending' },
  { key: 'latest', label: 'Latest' },
  { key: 'top7', label: 'Top Week' },
  { key: 'top28', label: 'Top Month' },
  { key: 'top', label: 'Top All' },
];

export const REDGIFS_MEDIA_FILTER_OPTIONS: readonly {
  key: RedgifsMediaFilter;
  label: string;
}[] = [
  { key: 'all', label: 'Photos + Stills' },
  { key: 'photos', label: 'Photos' },
  { key: 'stills', label: 'Stills' },
];

const CONTENT_PREF_TAG_MAP: Partial<Record<ContentPreference, string>> = {
  'gay-only': 'gay',
  lesbian: 'lesbian',
  trans: 'trans',
  hentai: 'hentai',
  vr: 'vr',
  amateur: 'amateur',
};

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export interface RawRedgifsItem {
  id?: string | number;
  type?: number;
  width?: number | string;
  height?: number | string;
  duration?: number | string;
  hasAudio?: boolean;
  views?: number | string;
  tags?: unknown;
  sexuality?: unknown;
  niches?: unknown;
  urls?: {
    hd?: string;
    sd?: string;
    poster?: string;
    thumbnail?: string;
  };
}

export type LoopOrderOption = 'trending' | 'top' | 'latest';

export const LOOP_ORDER_OPTIONS: readonly { key: LoopOrderOption; label: string }[] = [
  { key: 'trending', label: 'Trending' },
  { key: 'top', label: 'Top' },
  { key: 'latest', label: 'Latest' },
];

export interface LoopItem {
  id: string;
  hdUrl: string;
  sdUrl: string;
  thumbnailUrl: string;
  duration: number;
  tags: string[];
  hasAudio: boolean;
  views: number;
  source: 'redgifs';
}

export interface LoopSearchParams {
  page: number;
  count?: number;
  query?: string;
  order?: LoopOrderOption;
  filterPrefs?: LoopFilterPreferences;
  globalMutedTags?: readonly string[];
  unifiedContentFilter?: UnifiedContentFilter;
}

export interface LoopSearchResult {
  items: LoopItem[];
  page: number;
  hasMore: boolean;
}

export function getRedgifsVideoSource(url: string): {
  uri: string;
  headers: Record<string, string>;
} {
  return {
    uri: url,
    headers: {
      'User-Agent': REDGIFS_USER_AGENT,
      Referer: REDGIFS_REFERER,
    },
  };
}

function parseStringArray(value: unknown): string[] {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? [trimmed] : [];
  }
  if (Array.isArray(value)) {
    const out: string[] = [];
    for (const item of value) {
      if (typeof item === 'string') {
        const trimmed = item.trim();
        if (trimmed) out.push(trimmed);
      }
    }
    return out;
  }
  return [];
}

interface RawRedgifsSearchResponse {
  gifs?: RawRedgifsItem[];
  page?: number;
  pages?: number;
}

interface RawRedgifsTrendingTagsResponse {
  tags?: { name?: unknown }[];
}

interface CachedToken {
  token: string;
  expiresAtMs: number;
}

let cachedToken: CachedToken | null = null;
let tokenInFlight: Promise<string> | null = null;
let trendingTagsCache: string[] | null = null;
let trendingTagsInFlight: Promise<string[]> | null = null;

export function resetRedgifsRuntimeCache(): void {
  cachedToken = null;
  tokenInFlight = null;
  trendingTagsCache = null;
  trendingTagsInFlight = null;
}

function decodeBase64UrlToUtf8(segment: string): string | null {
  let base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4 !== 0) {
    base64 += '=';
  }

  const bytes: number[] = [];
  for (let i = 0; i < base64.length; i += 4) {
    const c1 = BASE64_CHARS.indexOf(base64[i]);
    const c2 = BASE64_CHARS.indexOf(base64[i + 1]);
    const c3 = base64[i + 2] === '=' ? -1 : BASE64_CHARS.indexOf(base64[i + 2]);
    const c4 = base64[i + 3] === '=' ? -1 : BASE64_CHARS.indexOf(base64[i + 3]);
    if (c1 === -1 || c2 === -1 || (base64[i + 2] !== '=' && c3 === -1) || (base64[i + 3] !== '=' && c4 === -1)) {
      return null;
    }

    const triple = (c1 << 18) | (c2 << 12) | ((c3 === -1 ? 0 : c3) << 6) | (c4 === -1 ? 0 : c4);
    bytes.push((triple >> 16) & 0xff);
    if (c3 !== -1) bytes.push((triple >> 8) & 0xff);
    if (c4 !== -1) bytes.push(triple & 0xff);
  }

  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder().decode(new Uint8Array(bytes));
  }

  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  try {
    return decodeURIComponent(escape(out));
  } catch {
    return out;
  }
}

export function decodeJwtExpMs(token: string): number | null {
  const parts = token.split('.');
  if (parts.length < 2 || !parts[1]) return null;
  const decoded = decodeBase64UrlToUtf8(parts[1]);
  if (!decoded) return null;
  try {
    const payload = JSON.parse(decoded) as { exp?: unknown };
    if (typeof payload.exp === 'number' && Number.isFinite(payload.exp)) {
      return payload.exp * 1000;
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url: string, headers: Record<string, string>): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function getRedgifsAnonToken(forceRefresh = false): Promise<string> {
  if (
    !forceRefresh &&
    cachedToken &&
    Date.now() < cachedToken.expiresAtMs - TOKEN_REFRESH_BUFFER_MS
  ) {
    return cachedToken.token;
  }

  if (!forceRefresh && tokenInFlight) {
    return tokenInFlight;
  }

  const task = (async (): Promise<string> => {
    const res = await fetchWithTimeout(`${REDGIFS_API_BASE}/auth/temporary`, {
      'User-Agent': REDGIFS_USER_AGENT,
      Accept: 'application/json',
    });
    if (!res.ok) {
      throw new Error(`RedGIFs auth returned HTTP ${res.status}.`);
    }
    const data = (await res.json()) as { token?: unknown };
    const token = typeof data?.token === 'string' ? data.token.trim() : '';
    if (!token) {
      throw new Error('RedGIFs auth did not return a valid token.');
    }
    const expiresAtMs = decodeJwtExpMs(token) ?? Date.now() + DEFAULT_TOKEN_TTL_MS;
    cachedToken = { token, expiresAtMs };
    return token;
  })();

  tokenInFlight = task;
  try {
    return await task;
  } finally {
    if (tokenInFlight === task) {
      tokenInFlight = null;
    }
  }
}

async function fetchRedgifsJson<T>(pathWithQuery: string): Promise<T> {
  const attempt = async (forceRefresh: boolean): Promise<Response> => {
    const token = await getRedgifsAnonToken(forceRefresh);
    return fetchWithTimeout(`${REDGIFS_API_BASE}${pathWithQuery}`, {
      Authorization: `Bearer ${token}`,
      'User-Agent': REDGIFS_USER_AGENT,
      Accept: 'application/json',
    });
  };

  let res = await attempt(false);
  if (res.status === 401 || res.status === 403) {
    // Invalidate and retry once when IP or token state changes (e.g. Wi-Fi <-> 5G)
    cachedToken = null;
    res = await attempt(true);
  }

  if (!res.ok) {
    throw new Error(`RedGIFs returned HTTP ${res.status}.`);
  }

  return (await res.json()) as T;
}

function isVideoMediaUrl(url: string): boolean {
  const clean = url.split('?')[0].split('#')[0].toLowerCase();
  return (
    clean.endsWith('.mp4') ||
    clean.endsWith('.webm') ||
    clean.endsWith('.mov') ||
    clean.endsWith('.m4v') ||
    clean.endsWith('.m3u8')
  );
}

function isValidImageUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return trimmed.startsWith('https://') && !isVideoMediaUrl(trimmed);
}

function pickFirstImageUrl(candidates: (string | undefined)[]): string {
  for (const candidate of candidates) {
    if (isValidImageUrl(candidate)) {
      return candidate.trim();
    }
  }
  return '';
}

function parseDim(val: number | string | undefined, fallback: number): number {
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : fallback;
}

export function buildRedgifsTagsParam(
  rawTags?: string,
  contentPreference?: ContentPreference,
  photoContentFilter?: PhotoContentFilter,
  unifiedContentFilter?: UnifiedContentFilter,
): string {
  const seen = new Set<string>();
  const combined: string[] = [];

  if (rawTags) {
    for (const part of rawTags.split(',')) {
      const cleaned = part
        .trim()
        .replace(/^#+/, '')
        .trim();
      if (!cleaned || cleaned.startsWith('-')) continue;
      const spaced = cleaned.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
      if (!spaced) continue;
      const key = spaced.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(spaced);
      }
    }
  }

  const prefTag =
    unifiedContentFilter !== undefined
      ? getRedgifsUnifiedFilterTag(unifiedContentFilter, combined.length > 0)
      : photoContentFilter !== undefined
        ? getRedgifsContentFilterTag(photoContentFilter, combined.length > 0)
        : contentPreference
          ? CONTENT_PREF_TAG_MAP[contentPreference]
          : undefined;

  if (prefTag) {
    const key = prefTag.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(prefTag);
    }
  }

  return combined.join(',');
}

export function normalizeRedgifsItem(raw: RawRedgifsItem): PhotoItem | null {
  const id = raw.id !== undefined && raw.id !== null ? String(raw.id).trim() : '';
  if (!id || !raw.urls || typeof raw.urls !== 'object') return null;

  const isNativePhoto =
    raw.type === 2 || (typeof raw.urls.hd === 'string' && isValidImageUrl(raw.urls.hd));

  const imageUrl = isNativePhoto
    ? pickFirstImageUrl([raw.urls.hd, raw.urls.sd, raw.urls.poster, raw.urls.thumbnail])
    : pickFirstImageUrl([raw.urls.poster, raw.urls.thumbnail]);

  const thumbnailUrl = isNativePhoto
    ? pickFirstImageUrl([raw.urls.thumbnail, raw.urls.sd, raw.urls.poster, imageUrl])
    : pickFirstImageUrl([raw.urls.thumbnail, raw.urls.poster, imageUrl]);

  if (!imageUrl || !thumbnailUrl) {
    return null;
  }

  const tags: string[] = [];
  const seenTags = new Set<string>();
  if (Array.isArray(raw.tags)) {
    for (const entry of raw.tags) {
      if (typeof entry !== 'string') continue;
      const trimmed = entry.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seenTags.has(key)) continue;
      seenTags.add(key);
      tags.push(trimmed);
    }
  }

  return {
    id,
    imageUrl,
    thumbnailUrl,
    width: parseDim(raw.width, 800),
    height: parseDim(raw.height, 1000),
    tags,
    source: 'redgifs',
    kind: isNativePhoto ? 'photo' : 'still',
  };
}

export function interleavePhotos(lists: PhotoItem[][]): PhotoItem[] {
  const maxLen = lists.reduce((max, list) => Math.max(max, list.length), 0);
  const seen = new Set<string>();
  const result: PhotoItem[] = [];

  for (let i = 0; i < maxLen; i++) {
    for (const list of lists) {
      if (i >= list.length) continue;
      const item = list[i];
      const key = getPhotoKey(item.source, item.id);
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(item);
    }
  }

  return result;
}

export async function fetchRedgifsPhotos(
  params: PhotoSearchParams,
): Promise<PhotoSearchResult> {
  const page = Math.max(0, Math.floor(params.page));
  const apiPage = page + 1;
  const limit = Math.min(80, Math.max(6, params.limit ?? 30));
  const order: RedgifsOrderOption = params.order ?? 'trending';
  const mediaFilter: RedgifsMediaFilter = params.mediaFilter ?? 'all';
  const mutedTags = params.mutedTags ?? [];
  const contentFilter: PhotoContentFilter = params.photoContentFilter ?? 'straight-sapphic';
  const strictShield = params.strictPhotoShield ?? true;
  const unifiedFilter = params.unifiedContentFilter;
  const tagsParam = buildRedgifsTagsParam(
    params.tags,
    params.contentPreference,
    unifiedFilter ? undefined : contentFilter,
    unifiedFilter,
  );

  const fetchSingleType = async (
    typeCode: 'i' | 'g',
    count: number,
  ): Promise<{ items: PhotoItem[]; hasMore: boolean }> => {
    // Over-fetch when filtering so Straight / Sapphic grids still stay full
    const isAllMode = unifiedFilter
      ? unifiedFilter.audience === 'all'
      : contentFilter === 'all';
    const fetchCount = isAllMode ? count : Math.min(60, Math.max(count * 2, 36));
    const query =
      `/gifs/search?order=${encodeURIComponent(order)}` +
      `&count=${fetchCount}&page=${apiPage}&type=${typeCode}` +
      (tagsParam ? `&tags=${encodeURIComponent(tagsParam)}` : '');

    const res = await fetchRedgifsJson<RawRedgifsSearchResponse>(query);
    const rawList = Array.isArray(res.gifs) ? res.gifs : [];
    const items: PhotoItem[] = [];
    for (const raw of rawList) {
      const normalized = normalizeRedgifsItem(raw);
      if (!normalized) continue;
      const meta = {
        sexuality: parseStringArray(raw.sexuality),
        niches: parseStringArray(raw.niches),
      };
      const matches = unifiedFilter
        ? matchesUnifiedPhotoFilter(normalized, unifiedFilter, undefined, meta)
        : matchesPhotoContentFilter(normalized, contentFilter, strictShield, meta);
      if (!matches) {
        continue;
      }
      items.push(normalized);
    }
    const hasMore =
      typeof res.pages === 'number' && typeof res.page === 'number'
        ? res.page < res.pages
        : rawList.length > 0;

    return { items, hasMore };
  };

  if (mediaFilter === 'photos') {
    const res = await fetchSingleType('i', limit);
    return {
      items: filterMutedPhotos(res.items, mutedTags),
      page,
      hasMore: res.hasMore,
    };
  }

  if (mediaFilter === 'stills') {
    const res = await fetchSingleType('g', limit);
    return {
      items: filterMutedPhotos(res.items, mutedTags),
      page,
      hasMore: res.hasMore,
    };
  }

  const perTypeCount = Math.ceil(limit / 2);
  const settled = await Promise.allSettled([
    fetchSingleType('i', perTypeCount),
    fetchSingleType('g', perTypeCount),
  ]);

  const fulfilled = settled
    .filter(
      (r): r is PromiseFulfilledResult<{ items: PhotoItem[]; hasMore: boolean }> =>
        r.status === 'fulfilled',
    )
    .map((r) => r.value);

  if (fulfilled.length === 0) {
    const firstRejected = settled.find(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    );
    throw firstRejected?.reason instanceof Error
      ? firstRejected.reason
      : new Error('Unable to load RedGIFs gallery.');
  }

  const merged = interleavePhotos(fulfilled.map((r) => r.items));
  return {
    items: filterMutedPhotos(merged, mutedTags),
    page,
    hasMore: fulfilled.some((r) => r.hasMore),
  };
}

export async function fetchRedgifsTrendingTags(): Promise<string[]> {
  if (trendingTagsCache) {
    return trendingTagsCache;
  }
  if (trendingTagsInFlight) {
    return trendingTagsInFlight;
  }

  const task = (async (): Promise<string[]> => {
    try {
      const res = await fetchRedgifsJson<RawRedgifsTrendingTagsResponse>('/tags/trending');
      const seen = new Set<string>();
      const tags: string[] = [];
      for (const entry of res.tags ?? []) {
        if (typeof entry?.name !== 'string') continue;
        const name = entry.name.trim();
        if (!name) continue;
        const key = name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        tags.push(name);
        if (tags.length >= MAX_TRENDING_TAGS) break;
      }
      trendingTagsCache = tags;
      return tags;
    } catch {
      return [];
    }
  })();

  trendingTagsInFlight = task;
  try {
    return await task;
  } finally {
    if (trendingTagsInFlight === task) {
      trendingTagsInFlight = null;
    }
  }
}

function isMp4Url(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed.startsWith('https://')) return false;
  const clean = trimmed.split('?')[0].split('#')[0].toLowerCase();
  return clean.endsWith('.mp4');
}

function extractUniqueTags(rawTags: unknown): string[] {
  const tags: string[] = [];
  const seen = new Set<string>();
  if (!Array.isArray(rawTags)) return tags;
  for (const entry of rawTags) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(trimmed);
  }
  return tags;
}

export function normalizeRedgifsLoop(raw: RawRedgifsItem): LoopItem | null {
  const id = raw.id !== undefined && raw.id !== null ? String(raw.id).trim() : '';
  if (!id || !raw.urls || typeof raw.urls !== 'object') return null;

  const rawHd = isMp4Url(raw.urls.hd) ? raw.urls.hd.trim() : '';
  const rawSd = isMp4Url(raw.urls.sd) ? raw.urls.sd.trim() : '';
  if (!rawHd && !rawSd) return null;

  const hdUrl = rawHd || rawSd;
  const sdUrl = rawSd || rawHd;
  const thumbnailUrl = pickFirstImageUrl([raw.urls.poster, raw.urls.thumbnail]);
  const rawDuration = Number(raw.duration);
  const rawViews = Number(raw.views);

  return {
    id,
    hdUrl,
    sdUrl,
    thumbnailUrl,
    duration: Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : 0,
    tags: extractUniqueTags(raw.tags),
    hasAudio: Boolean(raw.hasAudio),
    views: Number.isFinite(rawViews) && rawViews > 0 ? Math.round(rawViews) : 0,
    source: 'redgifs',
  };
}

export async function fetchRedgifsLoops(
  params: LoopSearchParams,
): Promise<LoopSearchResult> {
  const page = Math.max(0, Math.floor(params.page));
  const apiPage = page + 1;
  const requestedCount = Math.min(40, Math.max(10, params.count ?? 20));
  const fetchCount = Math.min(60, Math.max(requestedCount * 2, 36));
  const order: LoopOrderOption = params.order ?? 'trending';
  const filterPrefs = params.filterPrefs ?? DEFAULT_LOOP_FILTER_PREFERENCES;
  const unifiedFilter = params.unifiedContentFilter;
  let tagsParam = buildRedgifsTagsParam(params.query);
  if (unifiedFilter && !tagsParam) {
    const unifiedTag = getRedgifsLoopUnifiedTag(unifiedFilter, Boolean(params.query?.trim()));
    if (unifiedTag) {
      tagsParam = unifiedTag;
    }
  }

  // Always pass `type=g` (RedGIFs v2 returns HTTP 500 for `order=trending` without `type=`)
  // and `tags=` (RedGIFs v2 ignores `search_text=`).
  const query =
    `/gifs/search?order=${encodeURIComponent(order)}` +
    `&count=${fetchCount}&page=${apiPage}&type=g` +
    (tagsParam ? `&tags=${encodeURIComponent(tagsParam)}` : '');

  const res = await fetchRedgifsJson<RawRedgifsSearchResponse>(query);
  const rawList = Array.isArray(res.gifs) ? res.gifs : [];
  const items: LoopItem[] = [];

  for (const raw of rawList) {
    const normalized = normalizeRedgifsLoop(raw);
    if (!normalized) continue;
    const meta = {
      sexuality: parseStringArray(raw.sexuality),
      niches: parseStringArray(raw.niches),
    };
    const matches = unifiedFilter
      ? matchesUnifiedLoopFilter(normalized, unifiedFilter, params.globalMutedTags, meta)
      : matchesLoopFilter(normalized, filterPrefs, params.globalMutedTags, meta);
    if (!matches) {
      continue;
    }
    items.push(normalized);
  }

  const hasMore =
    typeof res.pages === 'number' && typeof res.page === 'number'
      ? res.page < res.pages
      : rawList.length > 0;

  return { items, page, hasMore };
}

export async function fetchRedgifsLoopById(id: string): Promise<LoopItem | null> {
  const cleanId = id.trim();
  if (!cleanId) return null;
  try {
    const res = await fetchRedgifsJson<{ gif?: RawRedgifsItem }>(
      `/gifs/${encodeURIComponent(cleanId)}`,
    );
    return res.gif ? normalizeRedgifsLoop(res.gif) : null;
  } catch {
    return null;
  }
}
