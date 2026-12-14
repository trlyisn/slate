import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as LocalAuthentication from 'expo-local-authentication';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { verifyPin } from '@/services/security/pin';
import { colors, radii, spacing } from '@/theme/tokens';

interface AppLockOverlayProps {
  visible: boolean;
  biometricsEnabled: boolean;
  onUnlock: () => void;
}

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['bio', '0', 'del'],
] as const;

export function AppLockOverlay({
  visible,
  biometricsEnabled,
  onUnlock,
}: AppLockOverlayProps) {
  const insets = useSafeAreaInsets();
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [biometricsAvailable, setBiometricsAvailable] = useState(false);
  const [checking, setChecking] = useState(false);
  const [shakeAnim] = useState(() => new Animated.Value(0));
  const promptedRef = useRef(false);

  const triggerShake = useCallback(() => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 12, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -12, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 40, useNativeDriver: true }),
    ]).start();
  }, [shakeAnim]);

  const tryBiometrics = useCallback(async () => {
    if (!biometricsEnabled) return;
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      const usable = hasHardware && enrolled;
      setBiometricsAvailable(usable);
      if (!usable) return;

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock Slate',
        cancelLabel: 'Use PIN',
        disableDeviceFallback: true,
      });
      if (result.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setPin('');
        setErrorMsg('');
        onUnlock();
      }
    } catch {
      // Fallback gracefully to in-app PIN
    }
  }, [biometricsEnabled, onUnlock]);

  useEffect(() => {
    if (!visible) {
      promptedRef.current = false;
      return;
    }

    if (!promptedRef.current) {
      promptedRef.current = true;
      tryBiometrics();
    }
  }, [visible, tryBiometrics]);

  const handleDigit = async (digit: string) => {
    if (checking || pin.length >= 4) return;
    Haptics.selectionAsync().catch(() => {});
    setErrorMsg('');
    const nextPin = `${pin}${digit}`;
    setPin(nextPin);

    if (nextPin.length === 4) {
      setChecking(true);
      const ok = await verifyPin(nextPin);
      setChecking(false);
      if (ok) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setPin('');
        onUnlock();
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        setErrorMsg('Incorrect PIN');
        triggerShake();
        setTimeout(() => setPin(''), 180);
      }
    }
  };

  const handleBackspace = () => {
    if (checking || pin.length === 0) return;
    Haptics.selectionAsync().catch(() => {});
    setErrorMsg('');
    setPin((prev) => prev.slice(0, -1));
  };

  if (!visible) return null;

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.topSection}>
        <View style={styles.iconCircle}>
          <Ionicons name="lock-closed" size={28} color={colors.textPrimary} />
        </View>
        <Text style={styles.title}>Slate is Locked</Text>
        <Text style={[styles.subtitle, errorMsg ? styles.errorText : null]}>
          {errorMsg || 'Enter your 4-digit PIN'}
        </Text>

        <Animated.View style={[styles.dotsRow, { transform: [{ translateX: shakeAnim }] }]}>
          {[0, 1, 2, 3].map((idx) => (
            <View
              key={idx}
              style={[
                styles.dot,
                idx < pin.length && styles.dotFilled,
                errorMsg ? styles.dotError : null,
              ]}
            />
          ))}
        </Animated.View>
      </View>

      <View style={styles.keypad}>
        {KEYPAD_ROWS.map((row, rowIdx) => (
          <View key={rowIdx} style={styles.keypadRow}>
            {row.map((key) => {
              if (key === 'bio') {
                return (
                  <Pressable
                    key={key}
                    style={({ pressed }) => [styles.keySpacer, pressed && styles.keyPressed]}
                    onPress={tryBiometrics}
                    disabled={!biometricsEnabled || !biometricsAvailable}
                    accessibilityLabel="Unlock with biometrics"
                  >
                    {biometricsEnabled && biometricsAvailable ? (
                      <Ionicons name="scan-outline" size={26} color={colors.textSecondary} />
                    ) : null}
                  </Pressable>
                );
              }
              if (key === 'del') {
                return (
                  <Pressable
                    key={key}
                    style={({ pressed }) => [styles.keySpacer, pressed && styles.keyPressed]}
                    onPress={handleBackspace}
                    accessibilityLabel="Delete digit"
                  >
                    <Ionicons name="backspace-outline" size={26} color={colors.textSecondary} />
                  </Pressable>
                );
              }
              return (
                <Pressable
                  key={key}
                  style={({ pressed }) => [styles.keyBtn, pressed && styles.keyBtnPressed]}
                  onPress={() => handleDigit(key)}
                  accessibilityLabel={key}
                >
                  <Text style={styles.keyText}>{key}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const KEY_SIZE = 74;

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.bg,
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 9999,
  },
  topSection: {
    alignItems: 'center',
    marginTop: 72,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    marginTop: 6,
    minHeight: 20,
  },
  errorText: {
    color: colors.destructive,
    fontWeight: '600',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 18,
    marginTop: spacing.xl,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: colors.textSecondary,
    backgroundColor: 'transparent',
  },
  dotFilled: {
    backgroundColor: colors.textPrimary,
    borderColor: colors.textPrimary,
  },
  dotError: {
    borderColor: colors.destructive,
    backgroundColor: colors.destructive,
  },
  keypad: {
    gap: 16,
    marginBottom: 40,
  },
  keypadRow: {
    flexDirection: 'row',
    gap: 24,
  },
  keyBtn: {
    width: KEY_SIZE,
    height: KEY_SIZE,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyBtnPressed: {
    backgroundColor: colors.surfacePressed,
  },
  keySpacer: {
    width: KEY_SIZE,
    height: KEY_SIZE,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyPressed: {
    backgroundColor: colors.surface,
  },
  keyText: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: '400',
  },
});
