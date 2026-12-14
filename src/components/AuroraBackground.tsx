import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { useReduceMotion } from '@/hooks/useReduceMotion';
import { colors } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

interface AuroraBackgroundProps {
  enabled?: boolean;
}

interface OrbConfig {
  id: string;
  color: string;
  size: number;
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
  peakOpacity: number;
  driftX: [number, number];
  driftY: [number, number];
  scaleRange: [number, number];
  durX: number;
  durY: number;
  durScale: number;
}

const SMOOTH_BEZIER = Easing.bezier(0.45, 0.05, 0.55, 0.95);

function AuroraOrb({
  config,
  reduceMotion,
}: {
  config: OrbConfig;
  reduceMotion: boolean;
}) {
  const tx = useSharedValue(config.driftX[0]);
  const ty = useSharedValue(config.driftY[0]);
  const scale = useSharedValue(config.scaleRange[0]);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(tx);
      cancelAnimation(ty);
      cancelAnimation(scale);
      tx.value = 0;
      ty.value = 0;
      scale.value = 1;
      return;
    }

    tx.value = withRepeat(
      withSequence(
        withTiming(config.driftX[1], { duration: config.durX, easing: SMOOTH_BEZIER }),
        withTiming(config.driftX[0], { duration: config.durX, easing: SMOOTH_BEZIER }),
      ),
      -1,
      false,
    );
    ty.value = withRepeat(
      withSequence(
        withTiming(config.driftY[1], { duration: config.durY, easing: SMOOTH_BEZIER }),
        withTiming(config.driftY[0], { duration: config.durY, easing: SMOOTH_BEZIER }),
      ),
      -1,
      false,
    );
    scale.value = withRepeat(
      withSequence(
        withTiming(config.scaleRange[1], {
          duration: config.durScale,
          easing: SMOOTH_BEZIER,
        }),
        withTiming(config.scaleRange[0], {
          duration: config.durScale,
          easing: SMOOTH_BEZIER,
        }),
      ),
      -1,
      false,
    );

    return () => {
      cancelAnimation(tx);
      cancelAnimation(ty);
      cancelAnimation(scale);
    };
  }, [
    reduceMotion,
    config.driftX,
    config.driftY,
    config.scaleRange,
    config.durX,
    config.durY,
    config.durScale,
    tx,
    ty,
    scale,
  ]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { scale: scale.value },
    ],
  }));

  const half = config.size / 2;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.orbWrap,
        {
          width: config.size,
          height: config.size,
          top: config.top,
          bottom: config.bottom,
          left: config.left,
          right: config.right,
        },
        animatedStyle,
      ]}
    >
      <Svg width={config.size} height={config.size}>
        <Defs>
          <RadialGradient id={config.id} cx="50%" cy="50%" r="50%">
            <Stop
              offset="0%"
              stopColor={config.color}
              stopOpacity={config.peakOpacity}
            />
            <Stop
              offset="34%"
              stopColor={config.color}
              stopOpacity={Number((config.peakOpacity * 0.56).toFixed(3))}
            />
            <Stop
              offset="68%"
              stopColor={config.color}
              stopOpacity={Number((config.peakOpacity * 0.16).toFixed(3))}
            />
            <Stop offset="100%" stopColor={config.color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={half} cy={half} r={half} fill={`url(#${config.id})`} />
      </Svg>
    </Animated.View>
  );
}

export function AuroraBackground({ enabled = true }: AuroraBackgroundProps) {
  const accent = useAccent();
  const reduceMotion = useReduceMotion();
  const { width, height } = useWindowDimensions();

  if (!enabled) return null;

  const baseSize = Math.max(width * 1.15, 380);
  const [orbCobalt, orbIndigo, orbViolet, orbCyan] = accent.auroraOrbs;

  const orbs: OrbConfig[] = [
    {
      id: 'aurora-orb-1',
      color: orbCobalt,
      size: baseSize * 1.1,
      top: -baseSize * 0.42,
      left: -baseSize * 0.34,
      peakOpacity: 0.28,
      driftX: [-24, 34],
      driftY: [-14, 28],
      scaleRange: [0.94, 1.12],
      durX: 14200,
      durY: 17800,
      durScale: 15600,
    },
    {
      id: 'aurora-orb-2',
      color: orbIndigo,
      size: baseSize * 1.05,
      top: -baseSize * 0.28,
      right: -baseSize * 0.38,
      peakOpacity: 0.25,
      driftX: [22, -32],
      driftY: [10, -24],
      scaleRange: [1.08, 0.92],
      durX: 16600,
      durY: 13400,
      durScale: 18400,
    },
    {
      id: 'aurora-orb-3',
      color: orbCyan,
      size: baseSize * 0.95,
      top: Math.round(height * 0.22),
      left: -baseSize * 0.22,
      peakOpacity: 0.19,
      driftX: [-18, 42],
      driftY: [-22, 26],
      scaleRange: [0.92, 1.1],
      durX: 19200,
      durY: 15200,
      durScale: 16800,
    },
    {
      id: 'aurora-orb-4',
      color: orbViolet,
      size: baseSize * 1.08,
      bottom: -baseSize * 0.4,
      right: -baseSize * 0.26,
      peakOpacity: 0.24,
      driftX: [26, -34],
      driftY: [18, -22],
      scaleRange: [0.95, 1.14],
      durX: 17400,
      durY: 12800,
      durScale: 19600,
    },
  ];

  return (
    <View pointerEvents="none" style={styles.root}>
      <LinearGradient
        colors={[colors.obsidian, colors.bg, colors.obsidian]}
        locations={[0, 0.52, 1]}
        style={StyleSheet.absoluteFill}
      />
      {orbs.map((config) => (
        <AuroraOrb key={config.id} config={config} reduceMotion={reduceMotion} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    backgroundColor: colors.obsidian,
  },
  orbWrap: {
    position: 'absolute',
  },
});
