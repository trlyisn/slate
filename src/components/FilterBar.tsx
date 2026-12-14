import * as Haptics from 'expo-haptics';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { getDisplayTag } from '@/services/privacy/kittenMode';
import type { SortOption } from '@/services/providers/types';
import { useSettingsStore } from '@/store/useSettingsStore';
import { colors, radii, spacing, typography } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

const SORT_LABELS: Record<SortOption, string> = {
  popular: 'Popular',
  latest: 'Latest',
  'top-rated': 'Top Rated',
  longest: 'Longest',
};

interface FilterBarProps {
  supportedSorts: SortOption[];
  sort: SortOption;
  onSortChange: (sort: SortOption) => void;
  hdOnly: boolean;
  onToggleHd: () => void;
  tags?: string[];
  activeTag?: string | null;
  onTagChange?: (tag: string | null) => void;
  leading?: React.ReactNode;
}

export function FilterBar({
  supportedSorts,
  sort,
  onSortChange,
  hdOnly,
  onToggleHd,
  tags = [],
  activeTag = null,
  onTagChange,
  leading,
}: FilterBarProps) {
  const accent = useAccent();
  const kittenMode = useSettingsStore((s) => s.kittenMode);

  const fireHaptic = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  return (
    <View style={styles.wrapper}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {leading ? (
          <>
            {leading}
            <View style={[styles.divider, { backgroundColor: colors.glassSpecularBorder }]} />
          </>
        ) : null}

        {supportedSorts.map((option) => {
          const active = option === sort;
          return (
            <Pressable
              key={option}
              style={({ pressed }) => [
                styles.chip,
                active
                  ? { backgroundColor: accent.color, borderColor: accent.color }
                  : styles.chipGlass,
                pressed && styles.pressed,
              ]}
              onPress={() => {
                fireHaptic();
                onSortChange(option);
              }}
            >
              {!active ? <View pointerEvents="none" style={styles.chipTopHighlight} /> : null}
              <Text
                style={[
                  styles.chipText,
                  active && { color: accent.onAccent, fontWeight: '700' },
                ]}
              >
                {SORT_LABELS[option]}
              </Text>
            </Pressable>
          );
        })}

        <View style={[styles.divider, { backgroundColor: colors.glassSpecularBorder }]} />

        <Pressable
          style={({ pressed }) => [
            styles.chip,
            hdOnly
              ? { backgroundColor: accent.tintStrong, borderColor: accent.borderStrong }
              : styles.chipGlass,
            pressed && styles.pressed,
          ]}
          onPress={() => {
            fireHaptic();
            onToggleHd();
          }}
        >
          {!hdOnly ? <View pointerEvents="none" style={styles.chipTopHighlight} /> : null}
          <Text
            style={[
              styles.chipText,
              hdOnly && { color: colors.textPrimary, fontWeight: '700' },
            ]}
          >
            HD Only
          </Text>
        </Pressable>

        {onTagChange && tags.length > 0 ? (
          <>
            <View style={[styles.divider, { backgroundColor: colors.glassSpecularBorder }]} />
            {tags.map((tag) => {
              const selected = activeTag === tag;
              return (
                <Pressable
                  key={tag}
                  style={({ pressed }) => [
                    styles.tagChip,
                    selected
                      ? { backgroundColor: accent.tintStrong, borderColor: accent.borderStrong }
                      : styles.chipGlass,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => {
                    fireHaptic();
                    onTagChange(selected ? null : tag);
                  }}
                >
                  {!selected ? <View pointerEvents="none" style={styles.chipTopHighlight} /> : null}
                  <Text
                    style={[
                      styles.tagText,
                      selected && { color: accent.color, fontWeight: '600' },
                    ]}
                  >
                    #{getDisplayTag(tag, kittenMode)}
                  </Text>
                </Pressable>
              );
            })}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingVertical: spacing.sm,
  },
  row: {
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
  },
  chip: {
    height: 36,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radii.pill,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipGlass: {
    backgroundColor: colors.glassSurface,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  chipTopHighlight: {
    position: 'absolute',
    top: 0,
    left: 10,
    right: 10,
    height: 1,
    backgroundColor: colors.glassTopHighlight,
  },
  chipText: {
    color: colors.textPrimary,
    ...typography.footnote,
    fontWeight: '600',
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    height: 20,
  },
  tagChip: {
    height: 36,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radii.pill,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagText: {
    color: colors.textSecondary,
    ...typography.footnote,
    fontWeight: '500',
  },
  pressed: {
    opacity: 0.78,
  },
});
