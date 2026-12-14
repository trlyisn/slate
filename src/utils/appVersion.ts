export const DEFAULT_APP_VERSION = '1.2.1';

export function formatAppVersionDisplay(
  version?: string | null,
  buildNumber?: string | null,
): string {
  const cleanVersion = version?.trim() || DEFAULT_APP_VERSION;
  const cleanBuild = buildNumber?.trim();
  return cleanBuild ? `${cleanVersion} (${cleanBuild})` : cleanVersion;
}
