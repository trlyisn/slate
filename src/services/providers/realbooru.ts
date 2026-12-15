import {
  getRealbooruContentFilterTokens,
  matchesPhotoContentFilter,
  type PhotoContentFilter,
} from '@/services/privacy/photoContentFilter';
import {
  filterMutedPhotos,
  MAX_QUERY_MUTED_TAGS,
  normalizeMutedTag,
} from '@/services/privacy/tagBlacklist';
import {
  getRealbooruUnifiedFilterTokens,
  matchesUnifiedPhotoFilter,
  type UnifiedContentFilter,
} from '@/services/privacy/unifiedContentFilter';
import type {
  PhotoItem,
  PhotoSearchParams,
  PhotoSearchResult,
} from './photoTypes';

export type { PhotoItem, PhotoSearchParams, PhotoSearchResult };

export interface RawRealbooruPost {
  id?: number | string;
  file_url?: string;
  preview_url?: string;
  sample_url?: string;
  directory?: string;
  image?: string;
  width?: number | string;
  height?: number | string;
  tags?: string;
}

const REALBOORU_BASE = 'https://realbooru.com';
const HTML_PAGE_SIZE = 42;
const DEFAULT_EXCLUSIONS = ['-video', '-mp4', '-webm'] as const;
const VIDEO_TAG_SET = new Set(['video', 'mp4', 'webm', 'sound']);
const REQUEST_TIMEOUT_MS = 12000;

let dapiKnownOffline = false;
const fullImageCache = new Map<string, string>();
const fullImageInFlight = new Map<string, Promise<string | null>>();

export function resetRealbooruRuntimeCache(): void {
  dapiKnownOffline = false;
  fullImageCache.clear();
  fullImageInFlight.clear();
}

export function buildRealbooruTagsQuery(
  rawTags?: string,
  mutedTags?: readonly string[],
  photoContentFilter?: PhotoContentFilter,
  unifiedContentFilter?: UnifiedContentFilter,
): string {
  const userTokens = (rawTags ?? '')
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0);

  const seen = new Set<string>();
  const combined: string[] = [];

  for (const token of userTokens) {
    const key = token.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(token);
    }
  }

  if (unifiedContentFilter !== undefined) {
    const hasUserQuery = userTokens.some((token) => !token.startsWith('-'));
    const { include, exclude } = getRealbooruUnifiedFilterTokens(
      unifiedContentFilter,
      hasUserQuery,
    );
    for (const token of include) {
      const key = token.toLowerCase();
      if (!seen.has(key) && !seen.has(`-${key}`)) {
        seen.add(key);
        combined.push(token);
      }
    }
    for (const negToken of exclude) {
      const key = negToken.toLowerCase();
      const positive = key.slice(1);
      if (!seen.has(positive) && !seen.has(key)) {
        seen.add(key);
        combined.push(negToken);
      }
    }
  } else if (photoContentFilter !== undefined) {
    const hasUserQuery = userTokens.some((token) => !token.startsWith('-'));
    const { include, exclude } = getRealbooruContentFilterTokens(
      photoContentFilter,
      hasUserQuery,
    );
    for (const token of include) {
      const key = token.toLowerCase();
      if (!seen.has(key) && !seen.has(`-${key}`)) {
        seen.add(key);
        combined.push(token);
      }
    }
    for (const negToken of exclude) {
      const key = negToken.toLowerCase();
      const positive = key.slice(1);
      if (!seen.has(positive) && !seen.has(key)) {
        seen.add(key);
        combined.push(negToken);
      }
    }
  }

  if (mutedTags && mutedTags.length > 0) {
    let addedMuted = 0;
    for (const rawMuted of mutedTags) {
      if (addedMuted >= MAX_QUERY_MUTED_TAGS) break;
      const norm = normalizeMutedTag(rawMuted);
      if (!norm) continue;
      const negToken = `-${norm}`;
      // Skip if user explicitly searched the tag or already excluded it
      if (seen.has(norm) || seen.has(negToken)) continue;
      seen.add(negToken);
      combined.push(negToken);
      addedMuted += 1;
    }
  }

  for (const exclusion of DEFAULT_EXCLUSIONS) {
    if (!seen.has(exclusion)) {
      seen.add(exclusion);
      combined.push(exclusion);
    }
  }

  return combined.join(' ');
}

export function isVideoMediaUrl(url?: string): boolean {
  if (!url) return false;
  const clean = url.split('?')[0].split('#')[0].toLowerCase();
  return (
    clean.endsWith('.mp4') ||
    clean.endsWith('.webm') ||
    clean.endsWith('.mov') ||
    clean.endsWith('.m4v')
  );
}

export function normalizeRealbooruUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  let normalized = trimmed.startsWith('//')
    ? `https:${trimmed}`
    : trimmed.startsWith('/')
      ? `${REALBOORU_BASE}${trimmed}`
      : trimmed;

  // Collapse duplicated slashes in path (e.g. realbooru.com//images/...)
  normalized = normalized.replace(/^(https?:\/\/[^/]+)\/{2,}/, '$1/');
  return normalized;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function parseDimension(val: number | string | undefined, fallback: number): number {
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : fallback;
}

export function normalizeRealbooruJsonPost(post: RawRealbooruPost): PhotoItem | null {
  const id = post.id !== undefined && post.id !== null ? String(post.id).trim() : '';
  if (!id) return null;

  const imageFile = post.image?.trim() ?? '';
  const dir = post.directory?.trim() ?? '';

  const rawFull = post.file_url?.trim()
    ? post.file_url
    : dir && imageFile
      ? `${REALBOORU_BASE}/images/${dir}/${imageFile}`
      : '';

  if (!rawFull || isVideoMediaUrl(rawFull) || isVideoMediaUrl(imageFile)) {
    return null;
  }

  const rawThumb = post.preview_url?.trim()
    ? post.preview_url
    : dir && imageFile
      ? `${REALBOORU_BASE}/thumbnails/${dir}/thumbnail_${imageFile.replace(/\.\w+$/, '.jpg')}`
      : rawFull;

  const imageUrl = normalizeRealbooruUrl(rawFull);
  const thumbnailUrl = normalizeRealbooruUrl(rawThumb);

  const tagTokens = (post.tags ?? '')
    .trim()
    .split(/\s+/)
    .filter((tag) => tag.length > 0);
  const tags = Array.from(new Set(tagTokens));

  if (tags.some((tag) => VIDEO_TAG_SET.has(tag.toLowerCase()))) {
    return null;
  }

  return {
    id,
    imageUrl,
    thumbnailUrl,
    width: parseDimension(post.width, 800),
    height: parseDimension(post.height, 1000),
    tags,
    source: 'realbooru',
  };
}

export function parseRealbooruHtmlList(html: string): PhotoItem[] {
  const results: PhotoItem[] = [];
  const blockRegex = /<div\s+class="col thumb"\s+id="s(\d+)">([\s\S]*?)<\/a>\s*<\/div>/gi;
  let match: RegExpExecArray | null;

  while ((match = blockRegex.exec(html)) !== null) {
    const id = match[1];
    const body = match[2];

    const imgMatch = body.match(/<img\b[^>]*>/i);
    if (!imgMatch) continue;
    const imgTag = imgMatch[0];

    const styleMatch = imgTag.match(/\bstyle="([^"]*)"/i);
    const styleVal = (styleMatch?.[1] ?? '').toLowerCase();
    // Realbooru highlights video post thumbnails with a blue border
    if (
      styleVal.includes('0, 0, 255') ||
      styleVal.includes('0,0,255') ||
      styleVal.includes('#0000ff') ||
      styleVal.includes('blue')
    ) {
      continue;
    }

    const srcMatch = imgTag.match(/\bsrc="([^"]+)"/i);
    if (!srcMatch) continue;
    const thumbnailUrl = normalizeRealbooruUrl(decodeHtmlEntities(srcMatch[1]));
    if (!thumbnailUrl || isVideoMediaUrl(thumbnailUrl)) continue;

    const titleMatch = imgTag.match(/\btitle="([^"]*)"/i);
    const rawTitle = decodeHtmlEntities(titleMatch?.[1] ?? '');
    const tags = Array.from(
      new Set(
        rawTitle
          .split(',')
          .map((t) => t.trim().replace(/\s+/g, '_'))
          .filter((t) => t.length > 0),
      ),
    );

    if (tags.some((tag) => VIDEO_TAG_SET.has(tag.toLowerCase()))) {
      continue;
    }

    results.push({
      id,
      imageUrl: thumbnailUrl,
      thumbnailUrl,
      width: 800,
      height: 1000,
      tags,
      source: 'realbooru',
    });
  }

  return results;
}

export function parseRealbooruViewPage(html: string): string | null {
  const imgById = html.match(/<img\b[^>]*\bid="image"[^>]*\bsrc="([^"]+)"/i);
  const srcFirst = html.match(/<img\b[^>]*\bsrc="([^"]+)"[^>]*\bid="image"/i);
  const anchorLink = html.match(
    /<a\b[^>]*\bhref="(https?:\/\/realbooru\.com\/{1,2}images\/[^"]+)"/i,
  );

  const raw = imgById?.[1] ?? srcFirst?.[1] ?? anchorLink?.[1] ?? '';
  if (!raw) return null;

  const normalized = normalizeRealbooruUrl(decodeHtmlEntities(raw));
  if (!normalized || isVideoMediaUrl(normalized)) {
    return null;
  }
  return normalized;
}

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        Referer: `${REALBOORU_BASE}/`,
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFromHtmlList(
  page: number,
  effectiveTags: string,
): Promise<PhotoSearchResult> {
  const offset = Math.max(0, page) * HTML_PAGE_SIZE;
  const url =
    `${REALBOORU_BASE}/index.php?page=post&s=list&pid=${offset}` +
    `&tags=${encodeURIComponent(effectiveTags)}`;

  const res = await fetchWithTimeout(url);
  if (!res.ok) {
    throw new Error(`Realbooru returned HTTP ${res.status}.`);
  }
  const html = await res.text();
  const items = parseRealbooruHtmlList(html);
  const hasMore = html.includes(`pid=${offset + HTML_PAGE_SIZE}`);

  return {
    items,
    page,
    hasMore,
  };
}

export async function fetchRealbooruPhotos(
  params: PhotoSearchParams,
): Promise<PhotoSearchResult> {
  const page = Math.max(0, Math.floor(params.page));
  const limit = params.limit ?? 30;
  const mutedTags = params.mutedTags ?? [];
  const contentFilter: PhotoContentFilter = params.photoContentFilter ?? 'straight-sapphic';
  const strictShield = params.strictPhotoShield ?? true;
  const unifiedFilter = params.unifiedContentFilter;
  const effectiveTags = buildRealbooruTagsQuery(
    params.tags,
    mutedTags,
    unifiedFilter ? undefined : contentFilter,
    unifiedFilter,
  );

  const applyFilters = (list: PhotoItem[]): PhotoItem[] =>
    unifiedFilter
      ? list.filter((item) => matchesUnifiedPhotoFilter(item, unifiedFilter, mutedTags))
      : filterMutedPhotos(
          list.filter((item) => matchesPhotoContentFilter(item, contentFilter, strictShield)),
          mutedTags,
        );

  if (!dapiKnownOffline) {
    const apiUrl =
      `${REALBOORU_BASE}/index.php?page=dapi&s=post&q=index&json=1` +
      `&limit=${limit}&pid=${page}&tags=${encodeURIComponent(effectiveTags)}`;

    try {
      const res = await fetchWithTimeout(apiUrl);
      if (res.ok) {
        const rawText = (await res.text()).trim();
        if (rawText.startsWith('[') || rawText.startsWith('{')) {
          const parsed: unknown = JSON.parse(rawText);
          const list: RawRealbooruPost[] = Array.isArray(parsed)
            ? parsed
            : typeof parsed === 'object' &&
                parsed !== null &&
                Array.isArray((parsed as { post?: unknown }).post)
              ? ((parsed as { post: RawRealbooruPost[] }).post)
              : [];

          const items = applyFilters(
            list
              .map(normalizeRealbooruJsonPost)
              .filter((item): item is PhotoItem => item !== null),
          );

          return {
            items,
            page,
            hasMore: list.length >= limit,
          };
        }

        if (rawText.includes('success="false"') || rawText.startsWith('<?xml')) {
          dapiKnownOffline = true;
        }
      } else {
        dapiKnownOffline = true;
      }
    } catch {
      dapiKnownOffline = true;
    }
  }

  const htmlResult = await fetchFromHtmlList(page, effectiveTags);
  return {
    ...htmlResult,
    items: applyFilters(htmlResult.items),
  };
}

export async function resolveRealbooruFullImage(postId: string): Promise<string | null> {
  const id = postId.trim();
  if (!id) return null;

  const cached = fullImageCache.get(id);
  if (cached) return cached;

  const pending = fullImageInFlight.get(id);
  if (pending) return pending;

  const task = (async (): Promise<string | null> => {
    try {
      const url = `${REALBOORU_BASE}/index.php?page=post&s=view&id=${encodeURIComponent(id)}`;
      const res = await fetchWithTimeout(url);
      if (!res.ok) return null;
      const html = await res.text();
      const resolved = parseRealbooruViewPage(html);
      if (resolved) {
        fullImageCache.set(id, resolved);
      }
      return resolved;
    } catch {
      return null;
    } finally {
      fullImageInFlight.delete(id);
    }
  })();

  fullImageInFlight.set(id, task);
  return task;
}
