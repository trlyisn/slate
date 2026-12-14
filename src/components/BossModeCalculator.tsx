import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  type CalculatorKey,
  initialCalculatorState,
  pressCalculatorKey,
} from '@/services/easterEggs/calculator';
import { tabularNums } from '@/theme/tokens';

interface BossModeCalculatorProps {
  visible: boolean;
  onExit: () => void;
  onToggleKittenMode?: () => void;
}

const ROWS: { key: CalculatorKey; label: string; kind: 'fn' | 'op' | 'num' | 'zero' }[][] = [
  [
    { key: 'AC', label: 'AC', kind: 'fn' },
    { key: '+/-', label: '+/−', kind: 'fn' },
    { key: '%', label: '%', kind: 'fn' },
    { key: '/', label: '÷', kind: 'op' },
  ],
  [
    { key: '7', label: '7', kind: 'num' },
    { key: '8', label: '8', kind: 'num' },
    { key: '9', label: '9', kind: 'num' },
    { key: '*', label: '×', kind: 'op' },
  ],
  [
    { key: '4', label: '4', kind: 'num' },
    { key: '5', label: '5', kind: 'num' },
    { key: '6', label: '6', kind: 'num' },
    { key: '-', label: '−', kind: 'op' },
  ],
  [
    { key: '1', label: '1', kind: 'num' },
    { key: '2', label: '2', kind: 'num' },
    { key: '3', label: '3', kind: 'num' },
    { key: '+', label: '+', kind: 'op' },
  ],
  [
    { key: '0', label: '0', kind: 'zero' },
    { key: '.', label: '.', kind: 'num' },
    { key: '=', label: '=', kind: 'op' },
  ],
];

export function BossModeCalculator({
  visible,
  onExit,
  onToggleKittenMode,
}: BossModeCalculatorProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const [calc, setCalc] = useState(initialCalculatorState);

  if (!visible) return null;

  const padTop = Math.max(insets.top, 8);
  const padBottom = Math.max(insets.bottom, 12);
  const padLeft = Math.max(insets.left, 14);
  const padRight = Math.max(insets.right, 14);
  const gap = isLandscape ? 8 : 12;

  const usableW = Math.max(240, width - padLeft - padRight);
  const usableH = Math.max(220, height - padTop - padBottom - (isLandscape ? 60 : 140));
  const btnByW = Math.floor((usableW - gap * 3) / 4);
  const btnByH = Math.floor((usableH - gap * 4) / 5);
  const btnSize = Math.max(40, Math.min(82, isLandscape ? btnByH : Math.min(btnByW, btnByH)));
  const fontSize = Math.max(20, Math.round(btnSize * 0.42));

  const displayLen = calc.display.length;
  const displayFontSize = isLandscape
    ? displayLen > 9
      ? 34
      : 44
    : displayLen > 9
      ? 48
      : displayLen > 6
        ? 60
        : 76;

  const handlePress = (key: CalculatorKey) => {
    Haptics.selectionAsync().catch(() => {});
    const { state, triggeredSecretExit, triggeredKittenToggle } = pressCalculatorKey(
      calc,
      key,
    );
    setCalc(state);
    if (triggeredKittenToggle) {
      onToggleKittenMode?.();
    }
    if (triggeredSecretExit) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onExit();
    }
  };

  const handleSecretLongPressAc = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setCalc(initialCalculatorState);
    onExit();
  };

  return (
    <View
      pointerEvents="auto"
      style={[
        styles.container,
        {
          paddingTop: padTop,
          paddingBottom: padBottom,
          paddingLeft: padLeft,
          paddingRight: padRight,
        },
      ]}
    >
      <View style={styles.displayWrap}>
        <Text
          style={[styles.displayText, { fontSize: displayFontSize }]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {calc.display}
        </Text>
      </View>

      <View style={[styles.pad, { gap }]}>
        {ROWS.map((row, rowIdx) => (
          <View key={rowIdx} style={[styles.row, { gap }]}>
            {row.map((btn) => {
              const isZero = btn.kind === 'zero';
              const isActiveOp =
                btn.kind === 'op' && calc.waitingForOperand && calc.pendingOp === btn.key;
              const widthStyle = isZero ? btnSize * 2 + gap : btnSize;

              return (
                <Pressable
                  key={btn.key}
                  onPress={() => handlePress(btn.key)}
                  onLongPress={btn.key === 'AC' ? handleSecretLongPressAc : undefined}
                  delayLongPress={600}
                  style={({ pressed }) => [
                    styles.button,
                    {
                      width: widthStyle,
                      height: btnSize,
                      borderRadius: btnSize / 2,
                    },
                    btn.kind === 'fn' && styles.fnButton,
                    btn.kind === 'op' && (isActiveOp ? styles.opActiveButton : styles.opButton),
                    (btn.kind === 'num' || btn.kind === 'zero') && styles.numButton,
                    isZero && styles.zeroButton,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={btn.label}
                >
                  <Text
                    style={[
                      styles.btnText,
                      { fontSize: btn.kind === 'fn' ? fontSize * 0.85 : fontSize },
                      btn.kind === 'fn' && styles.fnText,
                      isActiveOp && styles.opActiveText,
                      isZero && { paddingLeft: btnSize * 0.36 },
                    ]}
                  >
                    {btn.label}
                  </Text>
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
    backgroundColor: '#000000',
    justifyContent: 'flex-end',
    zIndex: 10000,
  },
  displayWrap: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    paddingHorizontal: 8,
    paddingBottom: 14,
  },
  displayText: {
    color: '#FFFFFF',
    fontWeight: '300',
    ...tabularNums,
  },
  pad: {
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  zeroButton: {
    alignItems: 'flex-start',
  },
  numButton: {
    backgroundColor: '#333333',
  },
  fnButton: {
    backgroundColor: '#A5A5A5',
  },
  opButton: {
    backgroundColor: '#FF9F0A',
  },
  opActiveButton: {
    backgroundColor: '#FFFFFF',
  },
  btnText: {
    color: '#FFFFFF',
    fontWeight: '500',
  },
  fnText: {
    color: '#000000',
  },
  opActiveText: {
    color: '#FF9F0A',
  },
  pressed: {
    opacity: 0.72,
  },
});
