import { BlurView } from 'expo-blur';
import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from 'expo-glass-effect';
import React from 'react';
import {
  Platform,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';

import { useReduceTransparency } from '@/hooks/useReduceTransparency';
import { colors, radii } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

let cachedNativeSupport: boolean | null = null;

function hasNativeLiquidGlass(): boolean {
  if (cachedNativeSupport !== null) return cachedNativeSupport;
  if (Platform.OS !== 'ios') {
    cachedNativeSupport = false;
    return false;
  }
  try {
    cachedNativeSupport = Boolean(isLiquidGlassAvailable() && isGlassEffectAPIAvailable());
  } catch {
    cachedNativeSupport = false;
  }
  return cachedNativeSupport;
}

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
  interactive = false,
  tinted = true,
  tintColor,
  borderColor,
  borderRadius = radii.xl,
  style,
  children,
}: LiquidGlassSurfaceProps) {
  const accent = useAccent();
  const reduceTransparency = useReduceTransparency();

  const resolvedGlassTint = tinted ? tintColor ?? accent.glassTint : undefined;
  const resolvedFallbackTint = tinted ? tintColor ?? accent.glassFallbackTint : undefined;

  if (reduceTransparency) {
    return (
      <View
        style={[
          styles.reduceTransparency,
          {
            borderRadius,
            backgroundColor: accent.surfaceElevatedTint,
            borderColor: borderColor ?? accent.borderSubtle,
          },
          style,
        ]}
      >
        {children}
      </View>
    );
  }

  if (hasNativeLiquidGlass()) {
    return (
      <GlassView
        glassEffectStyle={variant}
        isInteractive={interactive}
        colorScheme="dark"
        tintColor={resolvedGlassTint}
        style={[{ borderRadius }, style]}
      >
        {children}
      </GlassView>
    );
  }

  return (
    <View
      style={[
        styles.fallbackOuter,
        {
          borderRadius,
          borderColor:
            borderColor ?? (variant === 'clear' ? 'rgba(255, 255, 255, 0.22)' : accent.glassRim),
          backgroundColor:
            variant === 'clear' ? 'rgba(14, 14, 18, 0.34)' : colors.glassFallbackFill,
        },
        style,
      ]}
    >
      <BlurView
        intensity={variant === 'clear' ? 48 : 74}
        tint={variant === 'clear' ? 'systemUltraThinMaterialDark' : 'systemChromeMaterialDark'}
        style={StyleSheet.absoluteFill}
      />
      {resolvedFallbackTint ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: resolvedFallbackTint }]}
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
  fallbackOuter: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  specularTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
});
