const REDTUBE_REFERER = 'https://embed.redtube.com/';
const REALBOORU_REFERER = 'https://realbooru.com/';

export interface ThumbnailImageSource {
  uri: string;
  headers?: Record<string, string>;
}

/**
 * RedTube's `pix-cdn77.rdtcdn.com` poster CDN and Realbooru's image/thumbnail CDN
 * require matching Referer headers to avoid hotlink rejections.
 */
export function getThumbnailImageSource(
  uri: string,
  providerId?: string,
): ThumbnailImageSource {
  if (providerId === 'redtube') {
    return { uri, headers: { Referer: REDTUBE_REFERER } };
  }
  if (providerId === 'realbooru') {
    return { uri, headers: { Referer: REALBOORU_REFERER } };
  }
  try {
    const host = new URL(uri).hostname.toLowerCase();
    if (host === 'rdtcdn.com' || host.endsWith('.rdtcdn.com')) {
      return { uri, headers: { Referer: REDTUBE_REFERER } };
    }
    if (host === 'realbooru.com' || host.endsWith('.realbooru.com')) {
      return { uri, headers: { Referer: REALBOORU_REFERER } };
    }
  } catch {
    // Non-URL or relative URI — return without extra headers
  }
  return { uri };
}

export const getPhotoImageSource = getThumbnailImageSource;
