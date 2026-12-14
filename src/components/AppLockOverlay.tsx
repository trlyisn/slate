import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as LocalAuthentication from 'expo-local-authentication';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { verifyDecoyPin, verifyPin } from '@/services/security/pin';
import { colors, radii, spacing } from '@/theme/tokens';

interface AppLockOverlayProps {
  visible: boolean;
  biometricsEnabled: boolean;
  decoyPinEnabled?: boolean;
  onUnlock: () => void;
  onDecoyUnlock?: () => void;
  onBiometricStateChange?: (active: boolean) => void;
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
  decoyPinEnabled = false,
  onUnlock,
  onDecoyUnlock,
  onBiometricStateChange,
}: AppLockOverlayProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [biometricsAvailable, setBiometricsAvailable] = useState(false);
  const [checking, setChecking] = useState(false);
  const [shakeAnim] = useState(() => new Animated.Value(0));
  const promptedRef = useRef(false);
  const inFlightRef = useRef(false);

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
    if (!biometricsEnabled || inFlightRef.current) return;
    inFlightRef.current = true;
    onBiometricStateChange?.(true);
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
    } finally {
      inFlightRef.current = false;
      onBiometricStateChange?.(false);
    }
  }, [biometricsEnabled, onUnlock, onBiometricStateChange]);

  useEffect(() => {
    if (!visible) {
      promptedRef.current = false;
      return;
    }

    let cancelled = false;
    Promise.all([
      LocalAuthentication.hasHardwareAsync().catch(() => false),
      LocalAuthentication.isEnrolledAsync().catch(() => false),
    ]).then(([hasHardware, enrolled]) => {
      if (!cancelled) {
        setBiometricsAvailable(Boolean(hasHardware && enrolled));
      }
    });

    if (!promptedRef.current) {
      promptedRef.current = true;
      tryBiometrics();
    }

    return () => {
      cancelled = true;
    };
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
      if (ok) {
        setChecking(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setPin('');
        onUnlock();
        return;
      }

      if (decoyPinEnabled && onDecoyUnlock) {
        const isDecoy = await verifyDecoyPin(nextPin);
        if (isDecoy) {
          setChecking(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          setPin('');
          onDecoyUnlock();
          return;
        }
      }

      setChecking(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setErrorMsg('Incorrect PIN');
      triggerShake();
      setTimeout(() => setPin(''), 180);
    }
  };

  const handleBackspace = () => {
    if (checking || pin.length === 0) return;
    Haptics.selectionAsync().catch(() => {});
    setErrorMsg('');
    setPin((prev) => prev.slice(0, -1));
  };

  if (!visible) return null;

  const padTop = Math.max(insets.top, isLandscape ? 8 : 16);
  const padBottom = Math.max(insets.bottom, isLandscape ? 8 : 20);
  const padLeft = Math.max(insets.left, 16);
  const padRight = Math.max(insets.right, 16);

  const usableH = Math.max(
    220,
    height - padTop - padBottom - (isLandscape ? 16 : 260),
  );
  const keySize = isLandscape
    ? Math.max(44, Math.min(58, Math.floor((usableH - 30) / 4)))
    : Math.max(56, Math.min(74, Math.floor(usableH / 4.8)));
  const rowGap = isLandscape ? 10 : 16;
  const colGap = isLandscape ? 16 : 24;
  const keyFontSize = isLandscape ? 22 : 28;
  const iconSize = isLandscape ? 22 : 26;

  return (
    <View
      pointerEvents="auto"
      collapsable={false}
      style={[
        styles.container,
        isLandscape ? styles.containerLandscape : styles.containerPortrait,
        {
          paddingTop: padTop,
          paddingBottom: padBottom,
          paddingLeft: padLeft,
          paddingRight: padRight,
        },
      ]}
    >
      <View
        style={[
          styles.topSection,
          isLandscape ? styles.topSectionLandscape : styles.topSectionPortrait,
        ]}
      >
        <View style={[styles.iconCircle, isLandscape && styles.iconCircleLandscape]}>
          <Ionicons
            name="lock-closed"
            size={isLandscape ? 22 : 28}
            color={colors.textPrimary}
          />
        </View>
        <Text style={[styles.title, isLandscape && styles.titleLandscape]}>
          Slate is Locked
        </Text>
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

        {isLandscape && biometricsEnabled && biometricsAvailable ? (
          <Pressable
            onPress={tryBiometrics}
            hitSlop={6}
            style={({ pressed }) => [styles.bioPill, pressed && styles.keyBtnPressed]}
            accessibilityRole="button"
            accessibilityLabel="Unlock with Face ID"
          >
            <Ionicons name="scan-outline" size={16} color={colors.textPrimary} />
            <Text style={styles.bioPillText}>Use Face ID</Text>
          </Pressable>
        ) : null}
      </View>

      <View
        collapsable={false}
        style={[
          styles.keypad,
          { gap: rowGap },
          !isLandscape && styles.keypadPortrait,
        ]}
      >
        {KEYPAD_ROWS.map((row, rowIdx) => (
          <View key={rowIdx} style={[styles.keypadRow, { gap: colGap }]}>
            {row.map((key) => {
              const sizeStyle = {
                width: keySize,
                height: keySize,
              };
              if (key === 'bio') {
                return (
                  <Pressable
                    key={key}
                    hitSlop={4}
                    style={({ pressed }) => [
                      styles.keySpacer,
                      sizeStyle,
                      pressed && styles.keyPressed,
                    ]}
                    onPress={tryBiometrics}
                    disabled={!biometricsEnabled || !biometricsAvailable}
                    accessibilityLabel="Unlock with biometrics"
                  >
                    {biometricsEnabled && biometricsAvailable ? (
                      <Ionicons
                        name="scan-outline"
                        size={iconSize}
                        color={colors.textSecondary}
                      />
                    ) : null}
                  </Pressable>
                );
              }
              if (key === 'del') {
                return (
                  <Pressable
                    key={key}
                    hitSlop={4}
                    style={({ pressed }) => [
                      styles.keySpacer,
                      sizeStyle,
                      pressed && styles.keyPressed,
                    ]}
                    onPress={handleBackspace}
                    accessibilityLabel="Delete digit"
                  >
                    <Ionicons
                      name="backspace-outline"
                      size={iconSize}
                      color={colors.textSecondary}
                    />
                  </Pressable>
                );
              }
              return (
                <Pressable
                  key={key}
                  hitSlop={4}
                  style={({ pressed }) => [
                    styles.keyBtn,
                    sizeStyle,
                    pressed && styles.keyBtnPressed,
                  ]}
                  onPress={() => handleDigit(key)}
                  accessibilityLabel={key}
                >
                  <Text style={[styles.keyText, { fontSize: keyFontSize }]}>{key}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.bg,
    alignItems: 'center',
    zIndex: 9999,
  },
  containerPortrait: {
    flexDirection: 'column',
    justifyContent: 'space-between',
  },
  containerLandscape: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
  },
  topSection: {
    alignItems: 'center',
  },
  topSectionPortrait: {
    marginTop: 48,
  },
  topSectionLandscape: {
    flex: 1,
    justifyContent: 'center',
    paddingRight: spacing.lg,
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
  iconCircleLandscape: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginBottom: spacing.md,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '700',
  },
  titleLandscape: {
    fontSize: 20,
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
    marginTop: spacing.lg,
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
  bioPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.md,
    height: 36,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  bioPillText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  keypad: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  keypadPortrait: {
    marginBottom: 20,
  },
  keypadRow: {
    flexDirection: 'row',
  },
  keyBtn: {
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyBtnPressed: {
    backgroundColor: colors.surfacePressed,
  },
  keySpacer: {
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyPressed: {
    backgroundColor: colors.surface,
  },
  keyText: {
    color: colors.textPrimary,
    fontWeight: '400',
  },
});
