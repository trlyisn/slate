import type { ConfigContext, ExpoConfig } from 'expo/config';

import pkg from './package.json';

export default ({ config }: ConfigContext): ExpoConfig => {
  const appName = process.env.APP_NAME?.trim() || 'Slate';
  const bundleId = process.env.BUNDLE_ID?.trim() || 'com.personal.slate';
  const fallbackVersion = pkg.version || '1.4.0';
  const versionParts = fallbackVersion.split('.');
  const releaseLine = versionParts.slice(0, 2).join('.');
  const basePatch = /^\d+$/.test(versionParts[2] ?? '') ? Number(versionParts[2]) : 0;
  const rawBuildNumber = process.env.BUILD_NUMBER?.trim();
  const buildNumber = rawBuildNumber || '1';
  const explicitVersion = process.env.APP_VERSION?.trim();
  const rawMilestonePatch = process.env.MILESTONE_PATCH?.trim();
  const appVersion = explicitVersion
    ? explicitVersion
    : rawMilestonePatch && /^\d+$/.test(rawMilestonePatch)
      ? `${releaseLine}.${Math.max(basePatch, Number(rawMilestonePatch))}`
      : fallbackVersion;

  return {
    ...config,
    name: appName,
    slug: 'slate',
    version: appVersion,
    scheme: 'slate',
    orientation: 'portrait',
    userInterfaceStyle: 'dark',
    backgroundColor: '#000000',
    icon: './assets/icon.png',
    ios: {
      bundleIdentifier: bundleId,
      buildNumber,
      supportsTablet: false,
      backgroundColor: '#000000',
      infoPlist: {
        NSFaceIDUsageDescription:
          'Unlock Slate and protect your private library with Face ID.',
        ITSAppUsesNonExemptEncryption: false,
      },
      config: {
        usesNonExemptEncryption: false,
      },
    },
    plugins: [
      'expo-router',
      'expo-font',
      'expo-image',
      'expo-video',
      [
        'expo-splash-screen',
        {
          image: './assets/splash-icon.png',
          imageWidth: 160,
          resizeMode: 'contain',
          backgroundColor: '#000000',
        },
      ],
      'expo-secure-store',
      [
        'expo-local-authentication',
        {
          faceIDPermission: 'Allow Slate to unlock with Face ID.',
        },
      ],
      './plugins/withSlateNative',
    ],
    experiments: {
      typedRoutes: true,
    },
  };
};
