import * as Haptics from 'expo-haptics';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { SortOption } from '@/services/providers/types';
import { colors, radii, spacing } from '@/theme/tokens';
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
}: FilterBarProps) {
  const accent = useAccent();

  return (
    <View style={styles.wrapper}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {supportedSorts.map((option) => {
          const active = option === sort;
          return (
            <Pressable
              key={option}
              style={({ pressed }) => [
                styles.chip,
                active && styles.chipActive,
                pressed && styles.pressed,
              ]}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onSortChange(option);
              }}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {SORT_LABELS[option]}
              </Text>
            </Pressable>
          );
        })}

        <View style={styles.divider} />

        <Pressable
          style={({ pressed }) => [
            styles.chip,
            hdOnly && { backgroundColor: accent.color, borderColor: accent.color },
            pressed && styles.pressed,
          ]}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onToggleHd();
          }}
        >
          <Text style={[styles.chipText, hdOnly && { color: accent.onAccent, fontWeight: '700' }]}>
            HD Only
          </Text>
        </Pressable>

        {onTagChange && tags.length > 0 ? (
          <>
            <View style={styles.divider} />
            {tags.map((tag) => {
              const selected = activeTag === tag;
              return (
                <Pressable
                  key={tag}
                  style={({ pressed }) => [
                    styles.tagChip,
                    selected && { backgroundColor: accent.tint, borderColor: accent.color },
                    pressed && styles.pressed,
                  ]}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onTagChange(selected ? null : tag);
                  }}
                >
                  <Text
                    style={[
                      styles.tagText,
                      selected && { color: accent.color, fontWeight: '600' },
                    ]}
                  >
                    #{tag}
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
    height: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.textPrimary,
    borderColor: colors.textPrimary,
  },
  hdChipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  chipText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.bg,
    fontWeight: '700',
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    height: 20,
    backgroundColor: colors.hairline,
  },
  tagChip: {
    height: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagChipActive: {
    backgroundColor: colors.surfacePressed,
    borderColor: colors.accent,
  },
  tagText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  tagTextActive: {
    color: colors.accent,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.75,
  },
});
