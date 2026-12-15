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
import { BossModeCalculator } from '@/components/BossModeCalculator';
import { SlateSnakeOverlay } from '@/components/SlateSnakeOverlay';
import {
  syncContentBlockerPreference,
  syncPrivacyShieldPreference,
} from '@/services/native/bridge';
import {
  shouldRequireUnlock,
  shouldReturnToGameDisguise,
} from '@/services/security/lockPolicy';
import { hasPin } from '@/services/security/pin';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { colors } from '@/theme/tokens';

export default function RootLayout() {
  const hydrated = useSettingsStore((s) => s.hydrated);
  const lockEnabled = useSettingsStore((s) => s.lockEnabled);
  const gameDisguiseEnabled = useSettingsStore((s) => s.gameDisguiseEnabled);
  const biometricsEnabled = useSettingsStore((s) => s.biometricsEnabled);
  const decoyPinEnabled = useSettingsStore((s) => s.decoyPinEnabled);
  const privacyShieldEnabled = useSettingsStore((s) => s.privacyShieldEnabled);
  const contentBlockerEnabled = useSettingsStore((s) => s.contentBlockerEnabled);
  const toggleKittenMode = useSettingsStore((s) => s.toggleKittenMode);

  const isLocked = useSecurityUiStore((s) => s.isLocked);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);
  const bossModeActive = useSecurityUiStore((s) => s.bossModeActive);
  const gameDisguiseActive = useSecurityUiStore((s) => s.gameDisguiseActive);
  const unlock = useSecurityUiStore((s) => s.unlock);
  const enterBossMode = useSecurityUiStore((s) => s.enterBossMode);
  const exitBossMode = useSecurityUiStore((s) => s.exitBossMode);
  const enterGameDisguise = useSecurityUiStore((s) => s.enterGameDisguise);
  const setBiometricInFlight = useSecurityUiStore((s) => s.setBiometricInFlight);

  const [appState, setAppState] = useState<AppStateStatus>(
    (AppState.currentState as AppStateStatus | null | undefined) ?? 'active',
  );
  const bootCheckedRef = useRef(false);
  const lastBackgroundAtRef = useRef<number | null>(null);

  const handleUnlock = useCallback(() => {
    lastBackgroundAtRef.current = null;
    unlock();
  }, [unlock]);

  const handleDecoyUnlock = useCallback(() => {
    lastBackgroundAtRef.current = null;
    enterBossMode();
  }, [enterBossMode]);

  const handleGameSecretUnlock = useCallback(async () => {
    lastBackgroundAtRef.current = null;
    const state = useSettingsStore.getState();
    if (state.lockEnabled) {
      const exists = await hasPin();
      if (exists) {
        useSecurityUiStore.getState().lockNow();
      } else {
        useSettingsStore.getState().setLockEnabled(false);
        useSecurityUiStore.getState().exitGameDisguise();
      }
      return;
    }
    useSecurityUiStore.getState().exitGameDisguise();
  }, []);

  const handleBiometricActiveChange = useCallback(
    (active: boolean) => {
      setBiometricInFlight(active);
    },
    [setBiometricInFlight],
  );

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
      if (gameDisguiseEnabled) {
        // Stealth boot: open Slate Snake immediately with NO PIN / Face ID prompt on boot.
        useSecurityUiStore.getState().enterGameDisguise();
        if (lockEnabled) {
          hasPin().then((exists) => {
            if (!exists) {
              useSettingsStore.getState().setLockEnabled(false);
            }
          });
        }
      } else if (lockEnabled) {
        hasPin().then((exists) => {
          if (exists) {
            useSecurityUiStore.getState().lockNow();
          } else {
            useSettingsStore.getState().setLockEnabled(false);
          }
        });
      }
    }
  }, [hydrated, lockEnabled, gameDisguiseEnabled, privacyShieldEnabled, contentBlockerEnabled]);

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

        const sec = useSecurityUiStore.getState();
        if (
          sec.isLocked ||
          sec.bossModeActive ||
          sec.gameDisguiseActive ||
          sec.biometricInFlight ||
          bgAt === null
        ) {
          return;
        }

        const state = useSettingsStore.getState();
        if (state.gameDisguiseEnabled) {
          const shouldHide = shouldReturnToGameDisguise({
            gameDisguiseEnabled: true,
            lastBackgroundAt: bgAt,
            now: Date.now(),
            timeout: state.relockTimeout,
          });
          if (shouldHide) {
            sec.enterGameDisguise();
          }
          return;
        }

        if (state.lockEnabled) {
          const requireUnlock = shouldRequireUnlock({
            lockEnabled: state.lockEnabled,
            lastBackgroundAt: bgAt,
            now: Date.now(),
            timeout: state.relockTimeout,
          });
          if (requireUnlock) {
            hasPin().then((exists) => {
              const latestSec = useSecurityUiStore.getState();
              if (
                exists &&
                !latestSec.isLocked &&
                !latestSec.bossModeActive &&
                !latestSec.gameDisguiseActive &&
                !latestSec.biometricInFlight
              ) {
                latestSec.lockNow();
              }
            });
          }
        }
      }
    });

    return () => subscription.remove();
  }, []);

  const showJsShield =
    privacyShieldEnabled &&
    appState !== 'active' &&
    !isLocked &&
    !bossModeActive &&
    !gameDisguiseActive;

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
            <Stack.Screen
              name="photo-collection/[id]"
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
          <SlateSnakeOverlay
            key={`snake_${lockSessionId}`}
            visible={gameDisguiseActive}
            onSecretUnlock={handleGameSecretUnlock}
          />
          <AppLockOverlay
            key={lockSessionId}
            visible={isLocked}
            biometricsEnabled={biometricsEnabled}
            decoyPinEnabled={decoyPinEnabled}
            onUnlock={handleUnlock}
            onDecoyUnlock={handleDecoyUnlock}
            onReturnToGame={gameDisguiseEnabled ? enterGameDisguise : undefined}
            onBiometricStateChange={handleBiometricActiveChange}
          />
          <BossModeCalculator
            visible={bossModeActive}
            onExit={exitBossMode}
            onToggleKittenMode={toggleKittenMode}
          />
          {!hydrated ? (
            <View pointerEvents="auto" style={styles.bootCover} />
          ) : null}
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
  bootCover: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.bg,
    zIndex: 10002,
  },
});
