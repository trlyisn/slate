import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const appName = process.env.APP_NAME?.trim() || 'Slate';
  const bundleId = process.env.BUNDLE_ID?.trim() || 'com.personal.slate';
  const appVersion = process.env.APP_VERSION?.trim() || '1.2.1';
  const buildNumber = process.env.BUILD_NUMBER?.trim() || '1';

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
