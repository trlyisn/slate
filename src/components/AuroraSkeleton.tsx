import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useReduceMotion } from '@/hooks/useReduceMotion';
import type { LayoutMode } from '@/store/useSettingsStore';
import { colors, radii, spacing } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

interface AuroraSkeletonProps {
  mode: LayoutMode;
  count?: number;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(79, 70, 229, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function AuroraSkeleton({ mode, count }: AuroraSkeletonProps) {
  const accent = useAccent();
  const reduceMotion = useReduceMotion();
  const { width } = useWindowDimensions();

  const itemCount = count ?? (mode === 'grid' ? 6 : 4);
  const sweep = useSharedValue(-1);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(sweep);
      sweep.value = 0;
      return;
    }

    sweep.value = -1;
    sweep.value = withRepeat(
      withTiming(1, {
        duration: 1850,
        easing: Easing.inOut(Easing.cubic),
      }),
      -1,
      false,
    );

    return () => {
      cancelAnimation(sweep);
    };
  }, [reduceMotion, sweep]);

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: sweep.value * width * 1.15 }],
  }));

  const [c1, c2, c3] = accent.focusGradient;
  const shimmerColors = [
    'rgba(0, 0, 0, 0)',
    hexToRgba(c1, 0.14),
    hexToRgba(c2, 0.22),
    hexToRgba(c3, 0.14),
    'rgba(0, 0, 0, 0)',
  ] as const;

  const cards = Array.from({ length: itemCount }, (_, idx) => idx);

  return (
    <View style={styles.container} pointerEvents="none">
      <View style={mode === 'grid' ? styles.gridWrap : styles.singleWrap}>
        {cards.map((idx) => (
          <View
            key={idx}
            style={[
              styles.card,
              mode === 'grid' ? styles.gridCard : styles.singleCard,
            ]}
          >
            <View style={styles.thumbPlaceholder} />
            <View style={mode === 'grid' ? styles.gridBody : styles.singleBody}>
              <View style={styles.linePrimary} />
              <View style={styles.lineSecondary} />
            </View>
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, shimmerStyle]}
            >
              <LinearGradient
                colors={[...shimmerColors]}
                locations={[0, 0.28, 0.5, 0.72, 1]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.shimmerOverlay}
              />
            </Animated.View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    overflow: 'hidden',
  },
  singleWrap: {
    gap: spacing.lg,
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 14,
  },
  card: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: 'rgba(16, 16, 26, 0.72)',
    overflow: 'hidden',
  },
  singleCard: {
    width: '100%',
  },
  gridCard: {
    width: '47.6%',
  },
  thumbPlaceholder: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  singleBody: {
    padding: spacing.md,
    gap: 10,
  },
  gridBody: {
    padding: 10,
    gap: 8,
  },
  linePrimary: {
    height: 13,
    width: '82%',
    borderRadius: radii.xs,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  lineSecondary: {
    height: 11,
    width: '48%',
    borderRadius: radii.xs,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  shimmerOverlay: {
    width: '130%',
    height: '100%',
    marginLeft: '-15%',
  },
});
