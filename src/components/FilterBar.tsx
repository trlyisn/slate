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
            <View style={[styles.divider, { backgroundColor: accent.borderSubtle }]} />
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
                  : {
                      backgroundColor: accent.surfaceElevatedTint,
                      borderColor: accent.borderSubtle,
                    },
                pressed && styles.pressed,
              ]}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onSortChange(option);
              }}
            >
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

        <View style={[styles.divider, { backgroundColor: accent.borderSubtle }]} />

        <Pressable
          style={({ pressed }) => [
            styles.chip,
            hdOnly
              ? { backgroundColor: accent.tintStrong, borderColor: accent.color }
              : {
                  backgroundColor: accent.surfaceElevatedTint,
                  borderColor: accent.borderSubtle,
                },
            pressed && styles.pressed,
          ]}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onToggleHd();
          }}
        >
          <Text
            style={[
              styles.chipText,
              hdOnly && { color: accent.color, fontWeight: '700' },
            ]}
          >
            HD Only
          </Text>
        </Pressable>

        {onTagChange && tags.length > 0 ? (
          <>
            <View style={[styles.divider, { backgroundColor: accent.borderSubtle }]} />
            {tags.map((tag) => {
              const selected = activeTag === tag;
              return (
                <Pressable
                  key={tag}
                  style={({ pressed }) => [
                    styles.tagChip,
                    selected
                      ? { backgroundColor: accent.tintStrong, borderColor: accent.borderStrong }
                      : {
                          backgroundColor: accent.surfaceTint,
                          borderColor: accent.borderSubtle,
                        },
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
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    color: colors.textSecondary,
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
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagText: {
    color: colors.textSecondary,
    ...typography.footnote,
    fontWeight: '500',
  },
  pressed: {
    opacity: 0.75,
  },
});
