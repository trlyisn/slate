import type { ProviderWebViewPolicy } from '@/services/providers/types';

export function normalizeHostname(host: string): string {
  return host.trim().toLowerCase().replace(/\.+$/, '');
}

export function isHostAllowed(hostname: string, policy: ProviderWebViewPolicy): boolean {
  const host = normalizeHostname(hostname);
  if (!host) return false;

  for (const allowed of policy.allowedHosts) {
    if (host === normalizeHostname(allowed)) {
      return true;
    }
  }

  for (const rawSuffix of policy.allowedHostSuffixes) {
    const clean = normalizeHostname(rawSuffix);
    if (!clean) continue;
    const suffix = clean.startsWith('.') ? clean : `.${clean}`;
    if (host.endsWith(suffix) && host.length > suffix.length) {
      return true;
    }
  }

  return false;
}

export function isAllowedNavigationUrl(
  rawUrl: string,
  policy: ProviderWebViewPolicy,
): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const url = rawUrl.trim();
  if (!url) return false;

  const lower = url.toLowerCase();
  if (lower === 'about:blank') return true;

  if (lower.startsWith('blob:')) {
    const inner = url.slice(5);
    if (inner.toLowerCase().startsWith('http://') || inner.toLowerCase().startsWith('https://')) {
      return isAllowedNavigationUrl(inner, policy);
    }
    return true;
  }

  // Reject dangerous or external app schemes explicitly
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('intent:') ||
    lower.startsWith('mailto:') ||
    lower.startsWith('tel:') ||
    lower.startsWith('sms:') ||
    lower.startsWith('itms-apps:')
  ) {
    return false;
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    return isHostAllowed(parsed.hostname, policy);
  } catch {
    return false;
  }
}
