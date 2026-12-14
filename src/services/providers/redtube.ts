import { formatDuration } from './eporner';
import type {
  ContentPreference,
  MediaItem,
  MediaProvider,
  ProviderSearchParams,
  ProviderSearchResult,
  ProviderWebViewPolicy,
  SortOption,
} from './types';

const REDTUBE_BASE_URL = 'https://api.redtube.com/';
const REQUEST_TIMEOUT_MS = 15000;
const POSTER_TIMEOUT_MS = 5000;
const POSTER_BATCH_SIZE = 6;
const MOBILE_USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

const posterCache = new Map<string, string>();

export const REDTUBE_WEBVIEW_POLICY: ProviderWebViewPolicy = {
  allowedHosts: ['embed.redtube.com', 'www.redtube.com', 'redtube.com'],
  allowedHostSuffixes: ['.redtube.com'],
  customCssHideSelectors: [
    '#adv',
    '.adv',
    '.ad-overlay',
    '.video-ad',
    '.popunder',
    '#ad_box',
    '.mgp_outlink',
    '.mgp_adOverlay',
    '.mgp_cta',
    '.rt-ad',
    'a[target="_blank"]',
  ],
};

export interface RawRedtubeThumb {
  size?: string;
  width?: number;
  height?: number;
  src?: string;
}

export type RawRedtubeTag = string | { tag_name?: string };

export interface RawRedtubeVideoInner {
  video_id?: string | number;
  title?: string;
  duration?: string;
  views?: number | string;
  rating?: number | string;
  ratings?: number | string;
  url?: string;
  embed_url?: string;
  default_thumb?: string;
  thumb?: string;
  publish_date?: string;
  thumbs?: RawRedtubeThumb[];
  tags?: RawRedtubeTag[];
}

export type RawRedtubeVideo = RawRedtubeVideoInner | { video?: RawRedtubeVideoInner };

interface RawRedtubeSearchResponse {
  count?: number | string;
  videos?: RawRedtubeVideo[];
}

interface RawRedtubeDetailResponse {
  video?: RawRedtubeVideoInner;
}

const SORT_MAP: Partial<Record<SortOption, string>> = {
  popular: 'mostviewed',
  latest: 'newest',
  'top-rated': 'rating',
};

interface RedtubeContentRule {
  keyword?: string;
}

const CONTENT_PREF_MAP: Record<ContentPreference, RedtubeContentRule> = {
  standard: {},
  'include-all': {},
  'gay-only': { keyword: 'gay' },
  lesbian: { keyword: 'lesbian' },
  trans: { keyword: 'trans' },
  hentai: { keyword: 'hentai' },
  vr: { keyword: 'vr' },
  amateur: { keyword: 'amateur' },
};

export function parseDurationToSeconds(duration?: string): number {
  if (!duration || typeof duration !== 'string') return 0;
  const parts = duration
    .trim()
    .split(':')
    .map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 3) {
    return Math.floor(parts[0] * 3600 + parts[1] * 60 + parts[2]);
  }
  if (parts.length === 2) {
    return Math.floor(parts[0] * 60 + parts[1]);
  }
  if (parts.length === 1) {
    return Math.floor(parts[0]);
  }
  return 0;
}

function appendUniqueKeyword(base: string, keyword: string): string {
  if (!base) return keyword;
  if (new RegExp(`\\b${keyword}\\b`, 'i').test(base)) return base;
  return `${base} ${keyword}`;
}

export function buildRedtubeSearchUrl(params: ProviderSearchParams): string {
  const pref = CONTENT_PREF_MAP[params.contentPreference ?? 'standard'] ?? {};
  const rawInput = params.tag?.trim() || params.query?.trim() || '';
  const hasUserSearch = Boolean(rawInput) && rawInput.toLowerCase() !== 'all';

  const ordering = SORT_MAP[params.sort] ?? 'mostviewed';
  const page = Math.max(params.page || 1, 1);

  const qs = new URLSearchParams({
    data: 'redtube.Videos.searchVideos',
    output: 'json',
    thumbsize: 'big',
    ordering,
    page: String(page),
  });

  if (params.hdOnly !== false) {
    qs.append('tags[]', 'hd');
  }

  if (hasUserSearch) {
    const composed = pref.keyword ? appendUniqueKeyword(rawInput, pref.keyword) : rawInput;
    qs.set('search', composed);
  } else if (pref.keyword) {
    qs.set('search', pref.keyword);
  } else {
    // Empty `search` / `category`-only queries hit RedTube's recent-uploads index
    // where thumbnails are emitted as broken `/videos//original/...` URLs.
    qs.set('search', params.hdOnly === false ? 'hot' : 'hd');
  }

  return `${REDTUBE_BASE_URL}?${qs.toString()}`;
}

export function buildRedtubeDetailUrl(id: string): string {
  const qs = new URLSearchParams({
    data: 'redtube.Videos.getVideoById',
    video_id: id.trim(),
    output: 'json',
    thumbsize: 'big',
  });
  return `${REDTUBE_BASE_URL}?${qs.toString()}`;
}

function isSafeRedtubeHttpsUrl(value?: string): value is string {
  if (!value || typeof value !== 'string') return false;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'redtube.com' || host.endsWith('.redtube.com');
  } catch {
    return false;
  }
}

export function isValidRedtubeThumbUrl(value?: string): value is string {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed.startsWith('https://')) return false;
  // RedTube's API returns malformed `/videos//original/...` URLs (HTML 200 / 410 Gone)
  // for newly uploaded videos that have not been indexed into the legacy thumb path.
  if (/\/videos\/\//i.test(trimmed)) return false;
  return true;
}

export function extractRedtubePosterFromHtml(html: string): string | null {
  if (!html || typeof html !== 'string') return null;
  const imageUrlMatch = html.match(/"image_url"\s*:\s*"([^"]+)"/i);
  const ogMatch =
    html.match(/property=["']og:image["'][^>]*content=["']([^"']+)["']/i) ??
    html.match(/content=["']([^"']+)["'][^>]*property=["']og:image["']/i);
  const rawCandidate = imageUrlMatch?.[1] ?? ogMatch?.[1];
  if (!rawCandidate) return null;

  const cleaned = rawCandidate
    .replace(/\\\//g, '/')
    .replace(/&amp;/g, '&')
    .trim();

  return isValidRedtubeThumbUrl(cleaned) ? cleaned : null;
}

function normalizeRating(raw?: number | string): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return undefined;
  // RedTube returns 0-100 percentage (e.g., "99.4286"), or 0 when unrated.
  return Math.min(100, Math.max(0, Math.round(num)));
}

function parseRedtubeTags(rawTags?: RawRedtubeTag[]): string[] {
  if (!Array.isArray(rawTags)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of rawTags) {
    const label =
      typeof entry === 'string'
        ? entry.trim()
        : typeof entry?.tag_name === 'string'
          ? entry.tag_name.trim()
          : '';
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(label);
  }
  return result;
}

function inferQualityBadge(title: string, tags: string[]): string | undefined {
  const haystack = `${title} ${tags.join(' ')}`.toLowerCase();
  if (/\b(4k|2160p|uhd)\b/.test(haystack)) return '4K';
  if (/\b(1080p|720p|60fps|hd|full\s*hd)\b/.test(haystack)) return 'HD';
  return undefined;
}

export function normalizeRedtubeVideo(raw: RawRedtubeVideo): MediaItem | null {
  const inner: RawRedtubeVideoInner | undefined =
    raw && 'video' in raw && raw.video ? raw.video : (raw as RawRedtubeVideoInner);
  if (!inner) return null;

  const id =
    inner.video_id !== undefined && inner.video_id !== null
      ? String(inner.video_id).trim()
      : '';
  if (!id) return null;

  const title = (typeof inner.title === 'string' && inner.title.trim()) || 'Untitled';
  const durationSec = parseDurationToSeconds(inner.duration);
  const durationFormatted =
    typeof inner.duration === 'string' && inner.duration.trim()
      ? inner.duration.trim()
      : formatDuration(durationSec);

  const fallbackEmbed = `https://embed.redtube.com/?id=${encodeURIComponent(id)}`;
  const embedUrl = isSafeRedtubeHttpsUrl(inner.embed_url) ? inner.embed_url : fallbackEmbed;

  const fallbackSource = `https://www.redtube.com/${encodeURIComponent(id)}`;
  const sourceUrl = isSafeRedtubeHttpsUrl(inner.url) ? inner.url : fallbackSource;

  const seenThumbs = new Set<string>();
  const previewThumbs: string[] = [];
  for (const thumb of inner.thumbs ?? []) {
    const src = typeof thumb?.src === 'string' ? thumb.src.trim() : '';
    if (!isValidRedtubeThumbUrl(src) || seenThumbs.has(src)) continue;
    seenThumbs.add(src);
    previewThumbs.push(src);
  }

  const defaultCandidate = isValidRedtubeThumbUrl(inner.default_thumb)
    ? inner.default_thumb.trim()
    : isValidRedtubeThumbUrl(inner.thumb)
      ? inner.thumb.trim()
      : '';
  const thumbnailUrl = defaultCandidate || previewThumbs[0] || '';

  const viewsNum =
    inner.views !== undefined && inner.views !== null ? Number(inner.views) : undefined;
  const views =
    viewsNum !== undefined && Number.isFinite(viewsNum) && viewsNum >= 0
      ? Math.floor(viewsNum)
      : undefined;

  const tags = parseRedtubeTags(inner.tags);

  return {
    id,
    providerId: 'redtube',
    title,
    embedUrl,
    sourceUrl,
    thumbnailUrl,
    previewThumbs: previewThumbs.length > 0 ? previewThumbs : undefined,
    durationSec,
    durationFormatted,
    views,
    rating: normalizeRating(inner.rating),
    qualityBadge: inferQualityBadge(title, tags),
    tags,
    publishedAt:
      typeof inner.publish_date === 'string' && inner.publish_date.trim()
        ? inner.publish_date.trim()
        : undefined,
  };
}

async function fetchJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} from RedTube API`);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

async function resolveRedtubeEmbedPoster(videoId: string): Promise<string | null> {
  const cached = posterCache.get(videoId);
  if (cached) return cached;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), POSTER_TIMEOUT_MS);
  try {
    const response = await fetch(
      `https://embed.redtube.com/?id=${encodeURIComponent(videoId)}`,
      {
        method: 'GET',
        headers: { 'User-Agent': MOBILE_USER_AGENT },
        signal: controller.signal,
      },
    );
    if (!response.ok) return null;
    const html = await response.text();
    const poster = extractRedtubePosterFromHtml(html);
    if (poster) {
      posterCache.set(videoId, poster);
    }
    return poster;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function hydrateMissingPosters(items: MediaItem[]): Promise<MediaItem[]> {
  const missing = items.filter((item) => !item.thumbnailUrl);
  if (missing.length === 0) return items;

  const resolvedMap = new Map<string, string>();
  for (let i = 0; i < missing.length; i += POSTER_BATCH_SIZE) {
    const batch = missing.slice(i, i + POSTER_BATCH_SIZE);
    const results = await Promise.all(
      batch.map(async (item) => ({
        id: item.id,
        poster: await resolveRedtubeEmbedPoster(item.id),
      })),
    );
    for (const r of results) {
      if (r.poster) resolvedMap.set(r.id, r.poster);
    }
  }

  if (resolvedMap.size === 0) return items;
  return items.map((item) => {
    const poster = resolvedMap.get(item.id);
    return poster ? { ...item, thumbnailUrl: poster } : item;
  });
}

async function fetchSearch(params: ProviderSearchParams): Promise<ProviderSearchResult> {
  const url = buildRedtubeSearchUrl(params);
  const data = await fetchJson<RawRedtubeSearchResponse>(url);
  const rawList = Array.isArray(data.videos) ? data.videos : [];
  const normalized = rawList
    .map((entry) => normalizeRedtubeVideo(entry))
    .filter((item): item is MediaItem => item !== null);
  const items = await hydrateMissingPosters(normalized);

  const page = Math.max(params.page || 1, 1);
  const totalCount =
    data.count !== undefined && Number.isFinite(Number(data.count))
      ? Number(data.count)
      : undefined;
  const hasMore =
    totalCount !== undefined ? page * 20 < totalCount && items.length > 0 : items.length >= 15;

  return {
    items,
    page,
    totalCount,
    hasMore,
  };
}

export const redtubeProvider: MediaProvider = {
  id: 'redtube',
  name: 'RedTube',
  description: 'Public JSON API · 16-frame previews & embeds',
  baseUrl: REDTUBE_BASE_URL,
  supportedSorts: ['popular', 'latest', 'top-rated'],
  popularTags: ['4k', 'hd', 'amateur', 'pov', 'homemade', 'solo', 'compilation', 'vr'],
  webViewPolicy: REDTUBE_WEBVIEW_POLICY,
  getFeed: fetchSearch,
  search: fetchSearch,
  async getById(id: string): Promise<MediaItem | null> {
    if (!id.trim()) return null;
    const data = await fetchJson<RawRedtubeDetailResponse>(buildRedtubeDetailUrl(id));
    if (!data?.video) return null;
    const item = normalizeRedtubeVideo(data.video);
    if (!item || item.thumbnailUrl) return item;
    const poster = await resolveRedtubeEmbedPoster(item.id);
    return poster ? { ...item, thumbnailUrl: poster } : item;
  },
};
