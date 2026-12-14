import * as ScreenOrientation from 'expo-screen-orientation';
import { Stack } from 'expo-router';
import * as SystemUI from 'expo-system-ui';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  const privacyShieldEnabled = useSettingsStore((s) => s.privacyShieldEnabled);
  const contentBlockerEnabled = useSettingsStore((s) => s.contentBlockerEnabled);

  const [isLocked, setIsLocked] = useState(false);
  const [lockSessionId, setLockSessionId] = useState(0);
  const [appState, setAppState] = useState<AppStateStatus>(
    (AppState.currentState as AppStateStatus | null | undefined) ?? 'active',
  );
  const bootCheckedRef = useRef(false);
  const lastBackgroundAtRef = useRef<number | null>(null);
  const isLockedRef = useRef(false);
  const biometricInFlightRef = useRef(false);

  const lockApp = useCallback(() => {
    if (isLockedRef.current) return;
    isLockedRef.current = true;
    setLockSessionId((prev) => prev + 1);
    setIsLocked(true);
  }, []);

  const handleUnlock = useCallback(() => {
    lastBackgroundAtRef.current = null;
    isLockedRef.current = false;
    setIsLocked(false);
  }, []);

  const handleBiometricActiveChange = useCallback((active: boolean) => {
    biometricInFlightRef.current = active;
  }, []);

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
            lockApp();
          } else {
            useSettingsStore.getState().setLockEnabled(false);
          }
        });
      }
    }
  }, [hydrated, lockEnabled, privacyShieldEnabled, contentBlockerEnabled, lockApp]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      setAppState(nextState);

      // Only record real backgrounding — Face ID / Control Center / system dialogs
      // transition through 'inactive' and must never trigger a re-lock loop.
      if (nextState === 'background') {
        if (lastBackgroundAtRef.current === null) {
          lastBackgroundAtRef.current = Date.now();
        }
        return;
      }

      if (nextState === 'active') {
        const bgAt = lastBackgroundAtRef.current;
        lastBackgroundAtRef.current = null;

        if (isLockedRef.current || biometricInFlightRef.current || bgAt === null) {
          return;
        }

        const state = useSettingsStore.getState();
        if (state.lockEnabled) {
          const requireUnlock = shouldRequireUnlock({
            lockEnabled: state.lockEnabled,
            lastBackgroundAt: bgAt,
            now: Date.now(),
            timeout: state.relockTimeout,
          });
          if (requireUnlock) {
            hasPin().then((exists) => {
              if (exists && !isLockedRef.current && !biometricInFlightRef.current) {
                lockApp();
              }
            });
          }
        }
      }
    });

    return () => subscription.remove();
  }, [lockApp]);

  const showJsShield = privacyShieldEnabled && appState !== 'active' && !isLocked;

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
            key={lockSessionId}
            visible={isLocked}
            biometricsEnabled={biometricsEnabled}
            onUnlock={handleUnlock}
            onBiometricStateChange={handleBiometricActiveChange}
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
