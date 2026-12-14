import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { setDecoyPin, setPin } from '@/services/security/pin';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { colors, MIN_TOUCH_TARGET, radii, spacing } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

interface PinSetupModalProps {
  visible: boolean;
  mode: 'create' | 'change' | 'decoy';
  openedSession?: number;
  onCancel: () => void;
  onSuccess: () => void;
}

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['', '0', 'del'],
] as const;

export function PinSetupModal({
  visible,
  mode,
  openedSession,
  onCancel,
  onSuccess,
}: PinSetupModalProps) {
  const accent = useAccent();
  const isLocked = useSecurityUiStore((s) => s.isLocked);
  const bossModeActive = useSecurityUiStore((s) => s.bossModeActive);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);

  const [step, setStep] = useState<'enter' | 'confirm'>('enter');
  const [firstPin, setFirstPin] = useState('');
  const [current, setCurrent] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setStep('enter');
    setFirstPin('');
    setCurrent('');
    setError('');
    setSaving(false);
  };

  const handleClose = () => {
    reset();
    onCancel();
  };

  const handleDigit = async (digit: string) => {
    if (saving || current.length >= 4) return;
    Haptics.selectionAsync().catch(() => {});
    setError('');
    const next = `${current}${digit}`;
    setCurrent(next);

    if (next.length < 4) return;

    if (step === 'enter') {
      setFirstPin(next);
      setCurrent('');
      setStep('confirm');
      return;
    }

    if (next !== firstPin) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setError('PINs did not match. Try again.');
      setFirstPin('');
      setCurrent('');
      setStep('enter');
      return;
    }

    try {
      setSaving(true);
      if (mode === 'decoy') {
        await setDecoyPin(next);
      } else {
        await setPin(next);
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      reset();
      onSuccess();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not save PIN in Keychain.',
      );
      setFirstPin('');
      setCurrent('');
      setStep('enter');
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (saving || current.length === 0) return;
    Haptics.selectionAsync().catch(() => {});
    setError('');
    setCurrent((prev) => prev.slice(0, -1));
  };

  const title =
    step === 'enter'
      ? mode === 'decoy'
        ? 'Set Decoy PIN'
        : mode === 'change'
          ? 'Set New PIN'
          : 'Create 4-Digit PIN'
      : mode === 'decoy'
        ? 'Confirm Decoy PIN'
        : 'Confirm PIN';

  const helperText =
    step === 'enter'
      ? mode === 'decoy'
        ? 'Opens a working calculator instead of Slate'
        : 'Stored securely as a salted hash in iOS Keychain'
      : 'Re-enter your 4-digit PIN to confirm';

  const modalVisible =
    visible &&
    !isLocked &&
    !bossModeActive &&
    (openedSession === undefined || openedSession === lockSessionId);

  return (
    <Modal
      visible={modalVisible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable onPress={handleClose} style={styles.cancelBtn}>
            <Text style={[styles.cancelText, { color: accent.color }]}>Cancel</Text>
          </Pressable>
        </View>

        <View style={styles.top}>
          <Text style={styles.title}>{title}</Text>
          <Text style={[styles.subtitle, error ? styles.errorText : null]}>
            {error || helperText}
          </Text>

          <View style={styles.dotsRow}>
            {[0, 1, 2, 3].map((idx) => (
              <View
                key={idx}
                style={[styles.dot, idx < current.length && styles.dotFilled]}
              />
            ))}
          </View>
        </View>

        <View style={styles.keypad}>
          {KEYPAD_ROWS.map((row, rowIdx) => (
            <View key={rowIdx} style={styles.keypadRow}>
              {row.map((key, colIdx) => {
                if (!key) {
                  return <View key={colIdx} style={styles.spacer} />;
                }
                if (key === 'del') {
                  return (
                    <Pressable
                      key={key}
                      style={({ pressed }) => [styles.spacer, pressed && styles.keyPressed]}
                      onPress={handleDelete}
                    >
                      <Ionicons
                        name="backspace-outline"
                        size={26}
                        color={colors.textSecondary}
                      />
                    </Pressable>
                  );
                }
                return (
                  <Pressable
                    key={key}
                    style={({ pressed }) => [styles.keyBtn, pressed && styles.keyBtnPressed]}
                    onPress={() => handleDigit(key)}
                  >
                    <Text style={styles.keyText}>{key}</Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      </View>
    </Modal>
  );
}

const KEY_SIZE = 74;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  header: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-start',
    paddingHorizontal: spacing.lg,
  },
  cancelBtn: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  cancelText: {
    color: colors.accent,
    fontSize: 16,
    fontWeight: '500',
  },
  top: {
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    marginTop: spacing.xs,
    minHeight: 36,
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
  },
  dotFilled: {
    backgroundColor: colors.textPrimary,
    borderColor: colors.textPrimary,
  },
  keypad: {
    gap: 16,
    marginBottom: 42,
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
  spacer: {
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
