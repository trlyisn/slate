import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useReduceTransparency } from '@/hooks/useReduceTransparency';
import { colors, radii, spacing, typography } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

interface AuroraSearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  onClear: () => void;
  placeholder: string;
}

export function AuroraSearchBar({
  value,
  onChangeText,
  onSubmit,
  onClear,
  placeholder,
}: AuroraSearchBarProps) {
  const accent = useAccent();
  const reduceMotion = useReduceMotion();
  const reduceTransparency = useReduceTransparency();
  const [focused, setFocused] = useState(false);

  const focusProgress = useSharedValue(0);
  const shimmerX = useSharedValue(-1);

  useEffect(() => {
    focusProgress.value = withTiming(focused ? 1 : 0, {
      duration: 240,
      easing: Easing.out(Easing.cubic),
    });

    if (focused && !reduceMotion) {
      shimmerX.value = -1;
      shimmerX.value = withRepeat(
        withTiming(1, {
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
        }),
        -1,
        true,
      );
    } else {
      cancelAnimation(shimmerX);
      shimmerX.value = 0;
    }

    return () => {
      cancelAnimation(shimmerX);
    };
  }, [focused, reduceMotion, focusProgress, shimmerX]);

  const glowBorderStyle = useAnimatedStyle(() => ({
    opacity: focusProgress.value,
  }));

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shimmerX.value * 90 }],
    opacity: focusProgress.value * 0.65,
  }));

  const haloShadowStyle = useAnimatedStyle(() => ({
    shadowOpacity: focusProgress.value * 0.55,
  }));

  return (
    <Animated.View
      style={[
        styles.outerHalo,
        { shadowColor: accent.focusGradient[1] },
        haloShadowStyle,
      ]}
    >
      {/* Multi-color Gemini gradient border visible when focused */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.gradientBorderClip, glowBorderStyle]}
      >
        <LinearGradient
          colors={[...accent.focusGradient]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, shimmerStyle]}
        >
          <LinearGradient
            colors={[
              'rgba(255,255,255,0)',
              'rgba(255,255,255,0.45)',
              'rgba(255,255,255,0)',
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.shimmerBand}
          />
        </Animated.View>
      </Animated.View>

      {/* Inner frosted-glass prompt capsule */}
      <View
        style={[
          styles.innerCapsule,
          reduceTransparency
            ? { backgroundColor: accent.surfaceElevatedTint }
            : styles.innerGlass,
          focused && styles.innerFocused,
        ]}
      >
        {!reduceTransparency ? (
          <BlurView
            intensity={64}
            tint="systemUltraThinMaterialDark"
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <View pointerEvents="none" style={styles.topHighlight} />

        <Ionicons
          name="search"
          size={18}
          color={focused ? accent.color : colors.textSecondary}
        />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={onSubmit}
          placeholder={placeholder}
          placeholderTextColor={colors.textTertiary}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
        />
        {value.length > 0 ? (
          <Pressable
            onPress={onClear}
            hitSlop={8}
            accessibilityLabel="Clear search"
          >
            <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  outerHalo: {
    borderRadius: radii.pill,
    padding: 1.5,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 16,
  },
  gradientBorderClip: {
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  shimmerBand: {
    width: '60%',
    height: '100%',
    alignSelf: 'center',
  },
  innerCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 46,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md + 2,
    borderWidth: 1,
    borderColor: colors.glassSpecularBorder,
    overflow: 'hidden',
  },
  innerGlass: {
    backgroundColor: colors.glassSurface,
  },
  innerFocused: {
    borderColor: 'rgba(255, 255, 255, 0.04)',
    backgroundColor: 'rgba(10, 10, 18, 0.88)',
  },
  topHighlight: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    height: 1,
    backgroundColor: colors.glassTopHighlight,
  },
  input: {
    flex: 1,
    color: colors.textPrimary,
    ...typography.callout,
  },
});
