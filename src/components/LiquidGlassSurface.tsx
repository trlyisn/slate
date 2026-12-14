import { BlurView } from 'expo-blur';
import React from 'react';
import {
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';

import { useReduceTransparency } from '@/hooks/useReduceTransparency';
import { colors, radii } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

export interface LiquidGlassSurfaceProps {
  variant?: 'regular' | 'clear';
  interactive?: boolean;
  tinted?: boolean;
  tintColor?: string;
  borderColor?: string;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

export function LiquidGlassSurface({
  variant = 'regular',
  tinted = true,
  tintColor,
  borderColor,
  borderRadius = radii.xl,
  style,
  children,
}: LiquidGlassSurfaceProps) {
  const accent = useAccent();
  const reduceTransparency = useReduceTransparency();

  const resolvedTint = tintColor ?? (tinted ? accent.glassFallbackTint : undefined);

  if (reduceTransparency) {
    return (
      <View
        style={[
          styles.reduceTransparency,
          {
            borderRadius,
            backgroundColor: accent.surfaceElevatedTint,
            borderColor: borderColor ?? colors.glassSpecularBorder,
          },
          style,
        ]}
      >
        {children}
      </View>
    );
  }

  return (
    <View
      style={[
        styles.outer,
        {
          borderRadius,
          borderColor: borderColor ?? colors.glassSpecularBorder,
          backgroundColor:
            variant === 'clear' ? 'rgba(12, 12, 20, 0.42)' : colors.glassSurface,
        },
        style,
      ]}
    >
      <BlurView
        intensity={variant === 'clear' ? 42 : 68}
        tint="systemUltraThinMaterialDark"
        style={StyleSheet.absoluteFill}
      />
      {resolvedTint ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: resolvedTint }]}
        />
      ) : null}
      <View pointerEvents="none" style={styles.specularTop} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  reduceTransparency: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  outer: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  specularTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: colors.glassTopHighlight,
  },
});
