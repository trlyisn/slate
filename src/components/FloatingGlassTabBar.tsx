import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import type { BottomTabBarProps } from 'expo-router/tabs';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { colors, MIN_TOUCH_TARGET, radii, spacing, typography } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const ROUTE_ICONS: Record<string, { active: IoniconName; inactive: IoniconName }> = {
  index: { active: 'play-circle', inactive: 'play-circle-outline' },
  search: { active: 'search', inactive: 'search-outline' },
  library: { active: 'bookmark', inactive: 'bookmark-outline' },
  settings: { active: 'settings', inactive: 'settings-outline' },
};

const ROUTE_LABELS: Record<string, string> = {
  index: 'Feed',
  search: 'Search',
  library: 'Library',
  settings: 'Settings',
};

export function FloatingGlassTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const accent = useAccent();

  const bottomOffset = Math.max(insets.bottom, spacing.md);

  return (
    <View style={styles.root} pointerEvents="box-none">
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.62)', 'rgba(0, 0, 0, 0.94)']}
        locations={[0, 0.48, 1]}
        style={[styles.bottomFade, { height: insets.bottom + 116 }]}
      />

      <View
        style={[styles.dockWrap, { marginBottom: bottomOffset }]}
        pointerEvents="box-none"
      >
        <LiquidGlassSurface
          variant="regular"
          interactive
          borderRadius={32}
          style={styles.pillBar}
        >
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const isFocused = state.index === index;

            const label =
              typeof options.tabBarLabel === 'string'
                ? options.tabBarLabel
                : options.title ?? ROUTE_LABELS[route.name] ?? route.name;

            const iconSpec = ROUTE_ICONS[route.name] ?? {
              active: 'ellipse',
              inactive: 'ellipse-outline',
            };
            const iconColor = isFocused ? accent.color : colors.textSecondary;

            const onPress = () => {
              const event = emitter.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                Haptics.selectionAsync().catch(() => {});
                navigateToTab(route.key);
              }
            };

            const onLongPress = () => {
              emitter.emit({
                type: 'tabLongPress',
                target: route.key,
              });
            };

            return (
              <Pressable
                key={route.key}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                testID={options.tabBarButtonTestID}
                onPress={onPress}
                onLongPress={onLongPress}
                style={({ pressed }) => [
                  styles.tabItem,
                  isFocused && {
                    backgroundColor: accent.tint,
                    borderColor: accent.borderStrong,
                    borderWidth: StyleSheet.hairlineWidth,
                    marginVertical: 1,
                  },
                  pressed && !isFocused && styles.tabPressed,
                ]}
              >
                <Ionicons
                  name={isFocused ? iconSpec.active : iconSpec.inactive}
                  size={21}
                  color={iconColor}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    { color: iconColor },
                    isFocused && styles.tabLabelActive,
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </LiquidGlassSurface>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  bottomFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  dockWrap: {
    marginHorizontal: spacing.lg,
    borderRadius: 32,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 12,
  },
  pillBar: {
    height: 62,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 5,
    gap: 2,
  },
  tabItem: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    height: '100%',
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: spacing.xs,
  },
  tabPressed: {
    opacity: 0.72,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: radii.xxl,
  },
  tabLabel: {
    ...typography.caption2,
  },
  tabLabelActive: {
    fontWeight: '700',
  },
});
