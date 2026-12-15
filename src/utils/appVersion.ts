export const APP_RELEASE_LINE = '1.4';
export const DEFAULT_APP_VERSION = `${APP_RELEASE_LINE}.0`;
export const APP_MILESTONE_NAME = 'Slate Snake Update';

export interface ResolveAppVersionOptions {
  appVersionEnv?: string | null;
  milestonePatchEnv?: string | null;
  buildNumberEnv?: string | null;
  releaseLine?: string;
  fallbackVersion?: string;
}

function parsePatchForLine(version: string | undefined, releaseLine: string): number {
  if (!version) return 0;
  const parts = version.trim().split('.');
  const line = parts.slice(0, 2).join('.');
  if (line !== releaseLine) return 0;
  const patchRaw = parts[2] ?? '';
  return /^\d+$/.test(patchRaw) ? Number(patchRaw) : 0;
}

/**
 * Resolves the app marketing version (CFBundleShortVersionString):
 * 1. Explicit `APP_VERSION` override when provided
 * 2. Automatic `<releaseLine>.<patch>` using `MILESTONE_PATCH` (never global CI `BUILD_NUMBER`)
 * 3. Local fallback `DEFAULT_APP_VERSION`
 */
export function resolveAppVersion(options: ResolveAppVersionOptions): string {
  const explicit = options.appVersionEnv?.trim();
  if (explicit) return explicit;

  const fallback = options.fallbackVersion ?? DEFAULT_APP_VERSION;
  const releaseLine = options.releaseLine ?? APP_RELEASE_LINE;
  const milestonePatch = options.milestonePatchEnv?.trim();

  if (milestonePatch && /^\d+$/.test(milestonePatch)) {
    const basePatch = parsePatchForLine(fallback, releaseLine);
    return `${releaseLine}.${Math.max(basePatch, Number(milestonePatch))}`;
  }

  return fallback;
}

export function formatAppVersionDisplay(
  version?: string | null,
  buildNumber?: string | null,
): string {
  const cleanVersion = version?.trim() || DEFAULT_APP_VERSION;
  const cleanBuild = buildNumber?.trim();
  return cleanBuild ? `${cleanVersion} (${cleanBuild})` : cleanVersion;
}
