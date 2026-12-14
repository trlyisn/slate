export const APP_RELEASE_LINE = '1.3';
export const DEFAULT_APP_VERSION = `${APP_RELEASE_LINE}.0`;

export interface ResolveAppVersionOptions {
  appVersionEnv?: string | null;
  buildNumberEnv?: string | null;
  releaseLine?: string;
  fallbackVersion?: string;
}

/**
 * Resolves the app marketing version (CFBundleShortVersionString):
 * 1. Explicit `APP_VERSION` override when provided
 * 2. Automatic `<APP_RELEASE_LINE>.<BUILD_NUMBER>` when `BUILD_NUMBER` is numeric (e.g. GitHub Actions `run_number`)
 * 3. Local fallback `DEFAULT_APP_VERSION`
 */
export function resolveAppVersion(options: ResolveAppVersionOptions): string {
  const explicit = options.appVersionEnv?.trim();
  if (explicit) return explicit;

  const buildNum = options.buildNumberEnv?.trim();
  if (buildNum && /^\d+$/.test(buildNum)) {
    return `${options.releaseLine ?? APP_RELEASE_LINE}.${buildNum}`;
  }

  return options.fallbackVersion ?? DEFAULT_APP_VERSION;
}

export function formatAppVersionDisplay(
  version?: string | null,
  buildNumber?: string | null,
): string {
  const cleanVersion = version?.trim() || DEFAULT_APP_VERSION;
  const cleanBuild = buildNumber?.trim();
  return cleanBuild ? `${cleanVersion} (${cleanBuild})` : cleanVersion;
}
