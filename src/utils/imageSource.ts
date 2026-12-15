const REDTUBE_REFERER = 'https://embed.redtube.com/';
const REALBOORU_REFERER = 'https://realbooru.com/';
export const REDGIFS_REFERER = 'https://www.redgifs.com/';
export const REDGIFS_USER_AGENT = 'Slate/1.4 (iOS)';

export interface ThumbnailImageSource {
  uri: string;
  headers?: Record<string, string>;
}

/**
 * RedTube's `pix-cdn77.rdtcdn.com`, Realbooru's image/thumbnail CDN, and
 * RedGIFs' `media.redgifs.com` CDN expect consistent Referer / User-Agent headers.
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
  if (providerId === 'redgifs') {
    return {
      uri,
      headers: { Referer: REDGIFS_REFERER, 'User-Agent': REDGIFS_USER_AGENT },
    };
  }
  try {
    const host = new URL(uri).hostname.toLowerCase();
    if (host === 'rdtcdn.com' || host.endsWith('.rdtcdn.com')) {
      return { uri, headers: { Referer: REDTUBE_REFERER } };
    }
    if (host === 'realbooru.com' || host.endsWith('.realbooru.com')) {
      return { uri, headers: { Referer: REALBOORU_REFERER } };
    }
    if (host === 'redgifs.com' || host.endsWith('.redgifs.com')) {
      return {
        uri,
        headers: { Referer: REDGIFS_REFERER, 'User-Agent': REDGIFS_USER_AGENT },
      };
    }
  } catch {
    // Non-URL or relative URI — return without extra headers
  }
  return { uri };
}

export const getPhotoImageSource = getThumbnailImageSource;
