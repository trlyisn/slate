import { Ionicons } from '@expo/vector-icons';
import React, { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';

import type { ProviderWebViewPolicy } from '@/services/providers/types';
import { buildHardeningScript } from '@/services/webview/hardeningScript';
import { isAllowedNavigationUrl } from '@/services/webview/policy';
import { colors, radii, spacing } from '@/theme/tokens';

// Work around react-native-webview@14's default generic `P = undefined` collapsing
// `WebViewProps & undefined` to `never` under TypeScript 6.0.
const TypedWebView = WebView as unknown as React.ForwardRefExoticComponent<
  WebViewProps & React.RefAttributes<WebView<Record<string, unknown>>>
>;

export interface HardenedWebViewRef {
  reload: () => void;
}

interface HardenedWebViewProps {
  url: string;
  policy: ProviderWebViewPolicy;
  onBlocked?: (reason: string, detail?: string) => void;
}

export const HardenedWebView = forwardRef<HardenedWebViewRef, HardenedWebViewProps>(
  function HardenedWebView({ url, policy, onBlocked }, ref) {
    const webViewRef = useRef<WebView<Record<string, unknown>>>(null);
    const [loading, setLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const injectedScript = useMemo(() => buildHardeningScript(policy), [policy]);

    useImperativeHandle(ref, () => ({
      reload: () => {
        setErrorMessage(null);
        setLoading(true);
        webViewRef.current?.reload();
      },
    }));

    const handleShouldStartLoad = (request: ShouldStartLoadRequest): boolean => {
      const allowed = isAllowedNavigationUrl(request.url, policy);
      if (!allowed) {
        onBlocked?.('redirect', request.url);
        return false;
      }
      return true;
    };

    const handleMessage = (event: WebViewMessageEvent) => {
      try {
        const parsed = JSON.parse(event.nativeEvent.data) as {
          type?: string;
          reason?: string;
          detail?: string;
        };
        if (parsed.type === 'blocked') {
          onBlocked?.(parsed.reason ?? 'script', parsed.detail);
        }
      } catch {
        // Ignore non-JSON messages from page
      }
    };

    return (
      <View style={styles.container}>
        <TypedWebView
          ref={webViewRef}
          source={{ uri: url }}
          style={styles.webview}
          containerStyle={styles.webview}
          incognito
          setSupportMultipleWindows={false}
          allowsInlineMediaPlayback
          allowsFullscreenVideo
          mediaPlaybackRequiresUserAction={false}
          contentMode="mobile"
          javaScriptEnabled
          domStorageEnabled
          allowsLinkPreview={false}
          allowsBackForwardNavigationGestures={false}
          bounces={false}
          scrollEnabled={false}
          originWhitelist={['https://*', 'about:blank', 'blob:*']}
          injectedJavaScriptBeforeContentLoaded={injectedScript}
          injectedJavaScriptBeforeContentLoadedForMainFrameOnly={false}
          onShouldStartLoadWithRequest={handleShouldStartLoad}
          onMessage={handleMessage}
          onLoadStart={() => {
            setErrorMessage(null);
            setLoading(true);
          }}
          onLoadEnd={() => setLoading(false)}
          onError={(event) => {
            setLoading(false);
            setErrorMessage(event.nativeEvent.description || 'Failed to load video player.');
          }}
          onHttpError={(event) => {
            if (event.nativeEvent.statusCode >= 400) {
              setLoading(false);
              setErrorMessage(`Embed returned HTTP ${event.nativeEvent.statusCode}.`);
            }
          }}
        />

        {loading && !errorMessage ? (
          <View style={styles.loadingOverlay} pointerEvents="none">
            <ActivityIndicator size="small" color={colors.textSecondary} />
          </View>
        ) : null}

        {errorMessage ? (
          <View style={styles.errorOverlay}>
            <Ionicons name="alert-circle-outline" size={34} color={colors.textSecondary} />
            <Text style={styles.errorTitle}>Playback unavailable</Text>
            <Text style={styles.errorDesc}>{errorMessage}</Text>
            <Pressable
              style={({ pressed }) => [styles.retryBtn, pressed && styles.retryPressed]}
              onPress={() => {
                setErrorMessage(null);
                setLoading(true);
                webViewRef.current?.reload();
              }}
            >
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  webview: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
  errorOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
    paddingHorizontal: spacing.xxl,
    gap: spacing.sm,
  },
  errorTitle: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '600',
    marginTop: spacing.xs,
  },
  errorDesc: {
    color: colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  retryPressed: {
    backgroundColor: colors.surfacePressed,
  },
  retryText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
});
