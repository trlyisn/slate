import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet } from 'react-native';

import { useAccent } from '@/theme/useAccent';

interface AmbientBackdropProps {
  height?: number;
}

export function AmbientBackdrop({ height = 280 }: AmbientBackdropProps) {
  const accent = useAccent();

  return (
    <LinearGradient
      pointerEvents="none"
      colors={[...accent.ambientGradient]}
      locations={[0, 0.45, 1]}
      style={[styles.gradient, { height }]}
    />
  );
}

const styles = StyleSheet.create({
  gradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
});
