import type {
  ContentPreference,
  MediaItem,
  MediaProvider,
  ProviderSearchParams,
  ProviderSearchResult,
  ProviderWebViewPolicy,
  SortOption,
} from './types';

const EPORNER_BASE_URL = 'https://www.eporner.com/api/v2';
const EPORNER_DEFAULT_PER_PAGE = 30;
const REQUEST_TIMEOUT_MS = 15000;

export const EPORNER_WEBVIEW_POLICY: ProviderWebViewPolicy = {
  allowedHosts: ['www.eporner.com', 'eporner.com'],
  allowedHostSuffixes: ['.eporner.com'],
  customCssHideSelectors: [
    '#adv',
    '.adv',
    '.ad-box',
    '.player-ad',
    '.overlay-ad',
    '.ad-overlay',
    '.ads-overlay',
    '.video-ad',
    '.vast-blocker',
    '.exo-ipp',
    '.popunder',
    'a[target="_blank"]',
  ],
};

export interface RawEpornerThumb {
  size?: string;
  width?: number;
  height?: number;
  src?: string;
}

export interface RawEpornerVideo {
  id?: string;
  title?: string;
  keywords?: string;
  views?: number | string;
  rate?: number | string;
  rating?: number | string;
  url?: string;
  added?: string;
  length_sec?: number | string;
  length_min?: string;
  length?: string;
  embed?: string;
  default_thumb?: RawEpornerThumb;
  thumbs?: RawEpornerThumb[];
}

interface RawEpornerSearchResponse {
  count?: number;
  start?: number;
  per_page?: number;
  page?: number;
  total_count?: number;
  total_pages?: number;
  videos?: RawEpornerVideo[];
}

const SORT_MAP: Record<SortOption, string> = {
  popular: 'most-popular',
  latest: 'latest',
  'top-rated': 'top-rated',
  longest: 'longest',
};

interface EpornerContentRule {
  gay: '0' | '1' | '2';
  keyword?: string;
}

const CONTENT_PREF_MAP: Record<ContentPreference, EpornerContentRule> = {
  standard: { gay: '0' },
  'include-all': { gay: '1' },
  'gay-only': { gay: '2', keyword: 'gay' },
  lesbian: { gay: '1', keyword: 'lesbian' },
  trans: { gay: '1', keyword: 'shemale' },
  hentai: { gay: '1', keyword: 'hentai' },
  vr: { gay: '1', keyword: 'vr' },
  amateur: { gay: '0', keyword: 'amateur' },
};

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${mins}:${pad(secs)}`;
}

export function buildEpornerSearchUrl(params: ProviderSearchParams): string {
  const pref = CONTENT_PREF_MAP[params.contentPreference ?? 'standard'] ?? CONTENT_PREF_MAP.standard;
  const rawBase = params.tag?.trim() || params.query?.trim() || '';

  let queryText: string;
  if (pref.keyword) {
    if (!rawBase || rawBase.toLowerCase() === 'all') {
      queryText = pref.keyword;
    } else if (new RegExp(`\\b${pref.keyword}\\b`, 'i').test(rawBase)) {
      queryText = rawBase;
    } else {
      queryText = `${rawBase} ${pref.keyword}`;
    }
  } else {
    queryText = rawBase || 'all';
  }

  const perPage = Math.min(Math.max(params.perPage ?? EPORNER_DEFAULT_PER_PAGE, 1), 100);
  const page = Math.max(params.page || 1, 1);
  const order = SORT_MAP[params.sort] ?? 'most-popular';
  const lq = params.hdOnly === false ? '1' : '0';

  const qs = new URLSearchParams({
    query: queryText,
    per_page: String(perPage),
    page: String(page),
    thumbsize: 'big',
    order,
    gay: pref.gay,
    lq,
    format: 'json',
  });

  return `${EPORNER_BASE_URL}/video/search/?${qs.toString()}`;
}

export function buildEpornerDetailUrl(id: string): string {
  const qs = new URLSearchParams({
    id: id.trim(),
    thumbsize: 'big',
    format: 'json',
  });
  return `${EPORNER_BASE_URL}/video/id/?${qs.toString()}`;
}

function isSafeEpornerHttpsUrl(value?: string): value is string {
  if (!value || typeof value !== 'string') return false;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'eporner.com' || host.endsWith('.eporner.com');
  } catch {
    return false;
  }
}

function normalizeRating(raw: RawEpornerVideo): number | undefined {
  const candidate = raw.rating ?? raw.rate;
  if (candidate === undefined || candidate === null || candidate === '') return undefined;
  const num = Number(candidate);
  if (!Number.isFinite(num) || num <= 0) return undefined;
  // Eporner `rate` is typically a 0-5 string (e.g. "4.75"), while `rating` may be 0-100.
  const pct = num <= 5 ? Math.round(num * 20) : Math.round(num);
  return Math.min(100, Math.max(0, pct));
}

function parseTags(keywords?: string): string[] {
  if (!keywords || typeof keywords !== 'string') return [];
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const part of keywords.split(',')) {
    const clean = part.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(clean);
  }
  return tags;
}

function inferQualityBadge(title: string, tags: string[]): string | undefined {
  const haystack = `${title} ${tags.join(' ')}`.toLowerCase();
  if (/\b(4k|2160p|uhd)\b/.test(haystack)) return '4K';
  if (/\b(1080p|720p|60fps|hd|full\s*hd)\b/.test(haystack)) return 'HD';
  return undefined;
}

export function normalizeEpornerVideo(raw: RawEpornerVideo): MediaItem | null {
  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  if (!id) return null;

  const title = (typeof raw.title === 'string' && raw.title.trim()) || 'Untitled';
  const durationSecRaw = Number(raw.length_sec);
  const durationSec = Number.isFinite(durationSecRaw) && durationSecRaw >= 0 ? Math.floor(durationSecRaw) : 0;
  const durationFormatted =
    (typeof raw.length_min === 'string' && raw.length_min.trim()) ||
    (typeof raw.length === 'string' && raw.length.trim()) ||
    formatDuration(durationSec);

  const fallbackEmbed = `https://www.eporner.com/embed/${encodeURIComponent(id)}/`;
  const embedUrl = isSafeEpornerHttpsUrl(raw.embed) ? raw.embed : fallbackEmbed;

  const fallbackSource = `https://www.eporner.com/video-${encodeURIComponent(id)}/`;
  const sourceUrl = isSafeEpornerHttpsUrl(raw.url) ? raw.url : fallbackSource;

  const previewThumbs = (raw.thumbs ?? [])
    .map((t) => (typeof t?.src === 'string' ? t.src.trim() : ''))
    .filter((src) => src.startsWith('https://'));

  const defaultThumbSrc =
    typeof raw.default_thumb?.src === 'string' && raw.default_thumb.src.startsWith('https://')
      ? raw.default_thumb.src.trim()
      : previewThumbs[0] ?? '';

  const viewsNum = raw.views !== undefined && raw.views !== null ? Number(raw.views) : undefined;
  const views = viewsNum !== undefined && Number.isFinite(viewsNum) && viewsNum >= 0 ? Math.floor(viewsNum) : undefined;

  const tags = parseTags(raw.keywords);

  return {
    id,
    providerId: 'eporner',
    title,
    embedUrl,
    sourceUrl,
    thumbnailUrl: defaultThumbSrc,
    previewThumbs: previewThumbs.length > 0 ? previewThumbs : undefined,
    durationSec,
    durationFormatted,
    views,
    rating: normalizeRating(raw),
    qualityBadge: inferQualityBadge(title, tags),
    tags,
    publishedAt: typeof raw.added === 'string' && raw.added.trim() ? raw.added.trim() : undefined,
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
      throw new Error(`HTTP ${response.status} from Eporner API`);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchSearch(params: ProviderSearchParams): Promise<ProviderSearchResult> {
  const url = buildEpornerSearchUrl(params);
  const data = await fetchJson<RawEpornerSearchResponse>(url);
  const videos = Array.isArray(data.videos) ? data.videos : [];
  const items = videos
    .map((raw) => normalizeEpornerVideo(raw))
    .filter((item): item is MediaItem => item !== null);

  const page = Number.isFinite(Number(data.page)) ? Number(data.page) : params.page;
  const totalPages =
    data.total_pages !== undefined && Number.isFinite(Number(data.total_pages))
      ? Number(data.total_pages)
      : undefined;
  const totalCount =
    data.total_count !== undefined && Number.isFinite(Number(data.total_count))
      ? Number(data.total_count)
      : undefined;

  const hasMore =
    totalPages !== undefined
      ? page < totalPages
      : items.length >= (params.perPage ?? EPORNER_DEFAULT_PER_PAGE);

  return {
    items,
    page,
    totalPages,
    totalCount,
    hasMore,
  };
}

export const epornerProvider: MediaProvider = {
  id: 'eporner',
  name: 'Eporner',
  description: 'Public JSON API v2 · HD & 4K embeds',
  baseUrl: EPORNER_BASE_URL,
  supportedSorts: ['popular', 'latest', 'top-rated', 'longest'],
  popularTags: ['4k', 'hd', 'amateur', 'pov', 'homemade', 'solo', 'compilation', '60fps'],
  webViewPolicy: EPORNER_WEBVIEW_POLICY,
  getFeed: fetchSearch,
  search: fetchSearch,
  async getById(id: string): Promise<MediaItem | null> {
    if (!id.trim()) return null;
    const data = await fetchJson<RawEpornerVideo>(buildEpornerDetailUrl(id));
    return normalizeEpornerVideo({ ...data, id: data.id || id });
  },
};
