import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useAccent } from '@/theme/useAccent';

interface AmbientBackdropProps {
  height?: number;
}

function softenRgba(rgba: string, multiplier: number): string {
  const match = rgba.match(/^rgba\(\s*(\d+),\s*(\d+),\s*(\d+),\s*([0-9.]+)\s*\)$/);
  if (!match) return rgba;
  const [, r, g, b, a] = match;
  const nextAlpha = Math.max(0, Math.min(1, Number(a) * multiplier)).toFixed(3);
  return `rgba(${r}, ${g}, ${b}, ${nextAlpha})`;
}

export function AmbientBackdrop({ height }: AmbientBackdropProps) {
  const accent = useAccent();
  const reduceMotion = useReduceMotion();
  const { width, height: screenHeight } = useWindowDimensions();

  const [wave1] = useState(() => new Animated.Value(0));
  const [wave2] = useState(() => new Animated.Value(0));
  const [wave3] = useState(() => new Animated.Value(0));
  const [wave4] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) return;

    const makeLoop = (val: Animated.Value, duration: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(val, {
            toValue: 1,
            duration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      );

    const loops = [
      makeLoop(wave1, 9000),
      makeLoop(wave2, 12500),
      makeLoop(wave3, 15500),
      makeLoop(wave4, 11000),
    ];
    loops.forEach((loop) => loop.start());

    return () => {
      loops.forEach((loop) => loop.stop());
    };
  }, [reduceMotion, wave1, wave2, wave3, wave4]);

  const ribbonWidth = Math.max(width * 1.9, 680);
  const ribbonLeft = -Math.round((ribbonWidth - width) / 2);

  const [c1, c2, c3] = accent.waveColors;
  const c1Soft = softenRgba(c1, 0.36);
  const c2Soft = softenRgba(c2, 0.36);
  const c3Soft = softenRgba(c3, 0.34);

  return (
    <View
      pointerEvents="none"
      style={[
        styles.root,
        height !== undefined ? { height, bottom: undefined } : undefined,
      ]}
    >
      {/* Subtle vertical aura anchoring the top edge beneath status bar */}
      <LinearGradient
        colors={[...accent.ambientGradient]}
        locations={[0, 0.45, 1]}
        style={[styles.topWash, { height: Math.min(300, screenHeight * 0.42) }]}
      />

      {/* Wave 1 — Primary top silk ribbon */}
      <Animated.View
        style={[
          styles.ribbon,
          {
            width: ribbonWidth,
            left: ribbonLeft,
            top: -65,
            height: 270,
            transform: [
              {
                translateX: wave1.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-36, 36],
                }),
              },
              {
                translateY: wave1.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-12, 24],
                }),
              },
              {
                rotate: wave1.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['-13deg', '-6deg'],
                }),
              },
              {
                scaleY: wave1.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.92, 1.18],
                }),
              },
            ],
          },
        ]}
      >
        <LinearGradient
          colors={['rgba(0,0,0,0)', c1Soft, c1, c1Soft, 'rgba(0,0,0,0)']}
          locations={[0, 0.26, 0.5, 0.74, 1]}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {/* Wave 2 — Counter-weaving secondary ribbon */}
      <Animated.View
        style={[
          styles.ribbon,
          {
            width: ribbonWidth,
            left: ribbonLeft,
            top: 45,
            height: 250,
            transform: [
              {
                translateX: wave2.interpolate({
                  inputRange: [0, 1],
                  outputRange: [42, -32],
                }),
              },
              {
                translateY: wave2.interpolate({
                  inputRange: [0, 1],
                  outputRange: [18, -14],
                }),
              },
              {
                rotate: wave2.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['11deg', '4deg'],
                }),
              },
              {
                scaleY: wave2.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1.14, 0.9],
                }),
              },
            ],
          },
        ]}
      >
        <LinearGradient
          colors={['rgba(0,0,0,0)', c2Soft, c2, c2Soft, 'rgba(0,0,0,0)']}
          locations={[0, 0.26, 0.5, 0.74, 1]}
          start={{ x: 0.9, y: 0 }}
          end={{ x: 0.1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {/* Wave 3 — Mid-canvas gentle ambient drift */}
      <Animated.View
        style={[
          styles.ribbon,
          {
            width: ribbonWidth,
            left: ribbonLeft,
            top: Math.round(screenHeight * 0.36),
            height: 230,
            opacity: 0.65,
            transform: [
              {
                translateX: wave3.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-28, 38],
                }),
              },
              {
                translateY: wave3.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-20, 26],
                }),
              },
              {
                rotate: wave3.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['-8deg', '-2deg'],
                }),
              },
              {
                scaleY: wave3.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.95, 1.15],
                }),
              },
            ],
          },
        ]}
      >
        <LinearGradient
          colors={['rgba(0,0,0,0)', c3Soft, c3, c3Soft, 'rgba(0,0,0,0)']}
          locations={[0, 0.26, 0.5, 0.74, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {/* Wave 4 — Bottom refraction wave behind floating Liquid Glass tab bar */}
      <Animated.View
        style={[
          styles.ribbon,
          {
            width: ribbonWidth,
            left: ribbonLeft,
            bottom: -55,
            height: 230,
            transform: [
              {
                translateX: wave4.interpolate({
                  inputRange: [0, 1],
                  outputRange: [30, -34],
                }),
              },
              {
                translateY: wave4.interpolate({
                  inputRange: [0, 1],
                  outputRange: [12, -18],
                }),
              },
              {
                rotate: wave4.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['8deg', '14deg'],
                }),
              },
              {
                scaleY: wave4.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1.08, 0.92],
                }),
              },
            ],
          },
        ]}
      >
        <LinearGradient
          colors={['rgba(0,0,0,0)', c1Soft, c3, c2Soft, 'rgba(0,0,0,0)']}
          locations={[0, 0.26, 0.5, 0.74, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  topWash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  ribbon: {
    position: 'absolute',
  },
});
