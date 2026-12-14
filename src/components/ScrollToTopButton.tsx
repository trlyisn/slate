import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { radii, spacing, TAB_BAR_CLEARANCE } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

interface ScrollToTopButtonProps {
  visible: boolean;
  onPress: () => void;
}

export function ScrollToTopButton({ visible, onPress }: ScrollToTopButtonProps) {
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const reduceMotion = useReduceMotion();
  const progress = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      progress.value = withTiming(visible ? 1 : 0, {
        duration: 140,
        easing: Easing.out(Easing.quad),
      });
    } else {
      progress.value = withSpring(visible ? 1 : 0, {
        damping: 20,
        stiffness: 260,
      });
    }
  }, [visible, reduceMotion, progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { translateY: (1 - progress.value) * 14 },
      { scale: 0.86 + progress.value * 0.14 },
    ],
  }));

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[
        styles.wrap,
        { bottom: insets.bottom + TAB_BAR_CLEARANCE - 6, right: spacing.lg },
        animatedStyle,
      ]}
    >
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          onPress();
        }}
        hitSlop={6}
        style={({ pressed }) => pressed && styles.pressed}
        accessibilityRole="button"
        accessibilityLabel="Scroll to top"
      >
        <LiquidGlassSurface
          variant="regular"
          interactive
          borderRadius={radii.pill}
          borderColor={accent.borderStrong}
          style={styles.button}
        >
          <Ionicons name="arrow-up" size={20} color={accent.color} />
        </LiquidGlassSurface>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    zIndex: 25,
  },
  button: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
});
