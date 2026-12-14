import * as ScreenOrientation from 'expo-screen-orientation';
import { Stack } from 'expo-router';
import * as SystemUI from 'expo-system-ui';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppLockOverlay } from '@/components/AppLockOverlay';
import { AppSwitcherShieldFallback } from '@/components/AppSwitcherShieldFallback';
import {
  syncContentBlockerPreference,
  syncPrivacyShieldPreference,
} from '@/services/native/bridge';
import { shouldRequireUnlock } from '@/services/security/lockPolicy';
import { hasPin } from '@/services/security/pin';
import { useSettingsStore } from '@/store/useSettingsStore';
import { colors } from '@/theme/tokens';

export default function RootLayout() {
  const hydrated = useSettingsStore((s) => s.hydrated);
  const lockEnabled = useSettingsStore((s) => s.lockEnabled);
  const biometricsEnabled = useSettingsStore((s) => s.biometricsEnabled);
  const relockTimeout = useSettingsStore((s) => s.relockTimeout);
  const privacyShieldEnabled = useSettingsStore((s) => s.privacyShieldEnabled);
  const contentBlockerEnabled = useSettingsStore((s) => s.contentBlockerEnabled);

  const [isLocked, setIsLocked] = useState(false);
  const [appState, setAppState] = useState<AppStateStatus>(
    (AppState.currentState as AppStateStatus | null | undefined) ?? 'active',
  );
  const bootCheckedRef = useRef(false);
  const lastBackgroundAtRef = useRef<number | null>(null);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    syncPrivacyShieldPreference(privacyShieldEnabled);
    syncContentBlockerPreference(contentBlockerEnabled);

    if (!bootCheckedRef.current) {
      bootCheckedRef.current = true;
      if (lockEnabled) {
        hasPin().then((exists) => {
          if (exists) {
            setIsLocked(true);
          } else {
            useSettingsStore.getState().setLockEnabled(false);
          }
        });
      }
    }
  }, [hydrated, lockEnabled, privacyShieldEnabled, contentBlockerEnabled]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      setAppState(nextState);

      if (nextState === 'background' || nextState === 'inactive') {
        if (lastBackgroundAtRef.current === null) {
          lastBackgroundAtRef.current = Date.now();
        }
        return;
      }

      if (nextState === 'active') {
        const state = useSettingsStore.getState();
        if (state.lockEnabled) {
          const requireUnlock = shouldRequireUnlock({
            lockEnabled: state.lockEnabled,
            lastBackgroundAt: lastBackgroundAtRef.current,
            now: Date.now(),
            timeout: state.relockTimeout,
          });
          if (requireUnlock) {
            hasPin().then((exists) => {
              if (exists) setIsLocked(true);
            });
          }
        }
        lastBackgroundAtRef.current = null;
      }
    });

    return () => subscription.remove();
  }, [relockTimeout]);

  const showJsShield = privacyShieldEnabled && appState !== 'active';

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <View style={styles.root}>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.bg },
              animation: 'default',
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="player/[provider]/[id]"
              options={{
                headerShown: false,
                animation: 'fade',
                gestureEnabled: false,
              }}
            />
            <Stack.Screen
              name="collection/[id]"
              options={{
                headerShown: true,
                headerStyle: { backgroundColor: colors.bg },
                headerTintColor: colors.textPrimary,
                headerTitleStyle: { color: colors.textPrimary, fontWeight: '600' },
                headerShadowVisible: false,
                headerBackTitle: 'Library',
                contentStyle: { backgroundColor: colors.bg },
              }}
            />
          </Stack>

          <AppSwitcherShieldFallback visible={showJsShield} />
          <AppLockOverlay
            visible={isLocked}
            biometricsEnabled={biometricsEnabled}
            onUnlock={() => setIsLocked(false)}
          />
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
});
