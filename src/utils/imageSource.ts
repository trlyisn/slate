const REDTUBE_REFERER = 'https://embed.redtube.com/';

export interface ThumbnailImageSource {
  uri: string;
  headers?: Record<string, string>;
}

/**
 * RedTube's modern `pix-cdn77.rdtcdn.com` poster CDN rejects hotlinks without
 * a RedTube Referer header (HTTP 403), and legacy `ei-ph.rdtcdn.com` accepts it.
 */
export function getThumbnailImageSource(
  uri: string,
  providerId?: string,
): ThumbnailImageSource {
  if (providerId === 'redtube') {
    return { uri, headers: { Referer: REDTUBE_REFERER } };
  }
  try {
    const host = new URL(uri).hostname.toLowerCase();
    if (host === 'rdtcdn.com' || host.endsWith('.rdtcdn.com')) {
      return { uri, headers: { Referer: REDTUBE_REFERER } };
    }
  } catch {
    // Non-URL or relative URI — return without extra headers
  }
  return { uri };
}
