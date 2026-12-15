import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import type { BottomTabBarProps } from 'expo-router/tabs';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useReduceTransparency } from '@/hooks/useReduceTransparency';
import { colors, MIN_TOUCH_TARGET, radii, spacing, typography } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const ROUTE_ICONS: Record<string, { active: IoniconName; inactive: IoniconName }> = {
  index: { active: 'play-circle', inactive: 'play-circle-outline' },
  photos: { active: 'images', inactive: 'images-outline' },
  loops: { active: 'infinite', inactive: 'infinite-outline' },
  search: { active: 'search', inactive: 'search-outline' },
  library: { active: 'bookmark', inactive: 'bookmark-outline' },
  settings: { active: 'settings', inactive: 'settings-outline' },
};

const ROUTE_LABELS: Record<string, string> = {
  index: 'Feed',
  photos: 'Photos',
  loops: 'Loops',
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
  const reduceTransparency = useReduceTransparency();

  const bottomOffset = Math.max(insets.bottom, spacing.md);

  return (
    <View style={styles.root} pointerEvents="box-none">
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.58)', 'rgba(0, 0, 0, 0.92)']}
        locations={[0, 0.48, 1]}
        style={[styles.bottomFade, { height: insets.bottom + 112 }]}
      />

      <View
        style={[styles.dockWrap, { marginBottom: bottomOffset }]}
        pointerEvents="box-none"
      >
        <View
          style={[
            styles.capsule,
            reduceTransparency
              ? { backgroundColor: accent.surfaceElevatedTint }
              : styles.capsuleGlass,
          ]}
        >
          {!reduceTransparency ? (
            <BlurView
              intensity={68}
              tint="systemUltraThinMaterialDark"
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          <View pointerEvents="none" style={styles.specularTop} />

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
            const iconColor = isFocused ? colors.textPrimary : colors.textSecondary;

            const onPress = () => {
              const event = emitter.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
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
                  isFocused && [
                    styles.tabItemActive,
                    {
                      backgroundColor: accent.tint,
                      borderColor: accent.borderSubtle,
                      shadowColor: accent.color,
                    },
                  ],
                  pressed && !isFocused && styles.tabPressed,
                ]}
              >
                <Ionicons
                  name={isFocused ? iconSpec.active : iconSpec.inactive}
                  size={20}
                  color={isFocused ? accent.color : iconColor}
                />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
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
        </View>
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
    marginHorizontal: 12,
    borderRadius: 31,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 14,
  },
  capsule: {
    height: 62,
    borderRadius: 31,
    borderWidth: 1,
    borderColor: colors.glassSpecularBorder,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 5,
    gap: 2,
  },
  capsuleGlass: {
    backgroundColor: 'rgba(18, 18, 28, 0.56)',
  },
  specularTop: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: 1,
    backgroundColor: colors.glassTopHighlight,
  },
  tabItem: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    height: '100%',
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 2,
  },
  tabItemActive: {
    borderWidth: 1,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 12,
  },
  tabPressed: {
    opacity: 0.72,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: radii.xxl,
  },
  tabLabel: {
    ...typography.caption2,
    fontSize: 10,
  },
  tabLabelActive: {
    fontWeight: '700',
  },
});
