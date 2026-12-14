import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme/tokens';

interface AppSwitcherShieldFallbackProps {
  visible: boolean;
}

/**
 * Lightweight JS fallback complementing the synchronous native
 * UIApplicationWillResignActiveNotification shield in SlateNativeHardening.m.
 */
export function AppSwitcherShieldFallback({ visible }: AppSwitcherShieldFallbackProps) {
  if (!visible) return null;

  return (
    <View style={styles.container} pointerEvents="none">
      <BlurView intensity={70} tint="dark" style={StyleSheet.absoluteFill} />
      <Ionicons name="shield" size={44} color={colors.textSecondary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9998,
  },
});
