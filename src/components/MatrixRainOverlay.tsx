import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

interface MatrixRainOverlayProps {
  visible: boolean;
  onFinished?: () => void;
}

const COLUMNS = [
  '0\n1\nS\nL\nA\nT\nE\n1\n0\n1\n0',
  '1\n0\n0\n1\n1\n0\n1\n0\n0\n1\n0',
  'A\n7\nF\n0\n3\n9\nE\n1\nC\n2\nB',
  '0\n1\n1\n0\n0\n1\n0\n1\n1\n0\n1',
  'X\n9\nK\n2\nM\n5\nZ\n4\nQ\n8\nV',
  '1\n1\n0\n1\n0\n0\n1\n1\n0\n1\n0',
  'F\n0\n9\nC\n2\nA\n7\nD\n1\nE\n3',
  '0\n0\n1\n1\n0\n1\n0\n0\n1\n0\n1',
];

export function MatrixRainOverlay({ visible, onFinished }: MatrixRainOverlayProps) {
  const { height } = useWindowDimensions();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!visible) return;
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 2400,
      useNativeDriver: true,
    });
    anim.start(({ finished }) => {
      if (finished) onFinished?.();
    });
    return () => anim.stop();
  }, [visible, progress, onFinished]);

  if (!visible) return null;

  const opacity = progress.interpolate({
    inputRange: [0, 0.1, 0.8, 1],
    outputRange: [0, 0.85, 0.85, 0],
  });

  return (
    <Animated.View style={[styles.overlay, { opacity }]} pointerEvents="none">
      <View style={styles.columnsRow}>
        {COLUMNS.map((text, idx) => {
          const translateY = progress.interpolate({
            inputRange: [0, 1],
            outputRange: [-220 - (idx % 3) * 90, height * 0.75 + (idx % 2) * 100],
          });
          return (
            <Animated.View key={idx} style={{ transform: [{ translateY }] }}>
              <Text style={styles.glyphs}>{text}</Text>
            </Animated.View>
          );
        })}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 12, 4, 0.55)',
    overflow: 'hidden',
    zIndex: 500,
  },
  columnsRow: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  glyphs: {
    color: '#39FF14',
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 24,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    textShadowColor: 'rgba(57, 255, 20, 0.75)',
    textShadowRadius: 8,
  },
});
