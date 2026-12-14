import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const appName = process.env.APP_NAME?.trim() || 'Slate';
  const bundleId = process.env.BUNDLE_ID?.trim() || 'com.personal.slate';

  return {
    ...config,
    name: appName,
    slug: 'slate',
    version: '1.0.0',
    scheme: 'slate',
    orientation: 'portrait',
    userInterfaceStyle: 'dark',
    backgroundColor: '#000000',
    icon: './assets/icon.png',
    ios: {
      bundleIdentifier: bundleId,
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
