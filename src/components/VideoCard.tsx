import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getProvider } from '@/services/providers/registry';
import type { MediaItem } from '@/services/providers/types';
import type { LayoutMode } from '@/store/useSettingsStore';
import { colors, MIN_TOUCH_TARGET, radii, spacing, tabularNums } from '@/theme/tokens';
import { formatCount } from '@/utils/format';

interface VideoCardProps {
  item: MediaItem;
  mode: LayoutMode;
  bookmarked: boolean;
  onPress: (item: MediaItem) => void;
  onToggleBookmark: (item: MediaItem) => void;
  onOpenCollections: (item: MediaItem) => void;
}

export const VideoCard = React.memo(function VideoCard({
  item,
  mode,
  bookmarked,
  onPress,
  onToggleBookmark,
  onOpenCollections,
}: VideoCardProps) {
  const providerName = getProvider(item.providerId)?.name ?? item.providerId;
  const viewsText = formatCount(item.views);

  const handleBookmark = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onToggleBookmark(item);
  };

  const handleCollections = () => {
    Haptics.selectionAsync().catch(() => {});
    onOpenCollections(item);
  };

  if (mode === 'grid') {
    return (
      <Pressable
        style={({ pressed }) => [styles.gridCard, pressed && styles.pressed]}
        onPress={() => onPress(item)}
        accessibilityRole="button"
        accessibilityLabel={item.title}
      >
        <View style={styles.gridThumbWrap}>
          {item.thumbnailUrl ? (
            <Image
              source={{ uri: item.thumbnailUrl }}
              style={styles.thumbImage}
              contentFit="cover"
              transition={160}
              cachePolicy="memory-disk"
            />
          ) : (
            <View style={styles.thumbPlaceholder}>
              <Ionicons name="film-outline" size={24} color={colors.textTertiary} />
            </View>
          )}
          {item.qualityBadge ? (
            <View style={styles.qualityPillSmall}>
              <Text style={styles.qualityTextSmall}>{item.qualityBadge}</Text>
            </View>
          ) : null}
          <Pressable
            onPress={handleBookmark}
            hitSlop={6}
            style={styles.gridBookmarkBtn}
            accessibilityRole="button"
            accessibilityLabel={bookmarked ? 'Remove bookmark' : 'Save bookmark'}
          >
            <Ionicons
              name={bookmarked ? 'bookmark' : 'bookmark-outline'}
              size={15}
              color={bookmarked ? colors.accent : colors.textPrimary}
            />
          </Pressable>
          <View style={styles.durationPill}>
            <Text style={styles.durationText}>{item.durationFormatted}</Text>
          </View>
        </View>
        <View style={styles.gridBody}>
          <Text style={styles.gridTitle} numberOfLines={2}>
            {item.title}
          </Text>
          <View style={styles.metaRowCompact}>
            {item.rating !== undefined ? (
              <Text style={styles.metaTextSmall}>{item.rating}%</Text>
            ) : null}
            {viewsText ? <Text style={styles.metaTextSmall}>{viewsText} views</Text> : null}
          </View>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      style={({ pressed }) => [styles.singleCard, pressed && styles.pressed]}
      onPress={() => onPress(item)}
      accessibilityRole="button"
      accessibilityLabel={item.title}
    >
      <View style={styles.singleThumbWrap}>
        {item.thumbnailUrl ? (
          <Image
            source={{ uri: item.thumbnailUrl }}
            style={styles.thumbImage}
            contentFit="cover"
            transition={180}
            cachePolicy="memory-disk"
          />
        ) : (
          <View style={styles.thumbPlaceholder}>
            <Ionicons name="film-outline" size={32} color={colors.textTertiary} />
          </View>
        )}
        {item.qualityBadge ? (
          <View style={styles.qualityPill}>
            <Text style={styles.qualityText}>{item.qualityBadge}</Text>
          </View>
        ) : null}
        <View style={styles.durationPill}>
          <Text style={styles.durationText}>{item.durationFormatted}</Text>
        </View>
      </View>

      <View style={styles.singleFooter}>
        <View style={styles.singleTextCol}>
          <Text style={styles.singleTitle} numberOfLines={2}>
            {item.title}
          </Text>
          <View style={styles.metaRow}>
            <Text style={styles.metaProvider}>{providerName}</Text>
            {item.rating !== undefined ? (
              <>
                <Text style={styles.metaDot}>·</Text>
                <Ionicons name="thumbs-up" size={11} color={colors.textSecondary} />
                <Text style={styles.metaText}>{item.rating}%</Text>
              </>
            ) : null}
            {viewsText ? (
              <>
                <Text style={styles.metaDot}>·</Text>
                <Text style={styles.metaText}>{viewsText} views</Text>
              </>
            ) : null}
          </View>
        </View>

        <View style={styles.actionsCol}>
          <Pressable
            onPress={handleBookmark}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
            accessibilityRole="button"
            accessibilityLabel={bookmarked ? 'Remove bookmark' : 'Save bookmark'}
          >
            <Ionicons
              name={bookmarked ? 'bookmark' : 'bookmark-outline'}
              size={20}
              color={bookmarked ? colors.accent : colors.textSecondary}
            />
          </Pressable>
          <Pressable
            onPress={handleCollections}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
            accessibilityRole="button"
            accessibilityLabel="Add to collection"
          >
            <Ionicons name="folder-outline" size={20} color={colors.textSecondary} />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.85,
  },
  singleCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    overflow: 'hidden',
    marginBottom: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  singleThumbWrap: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: colors.surfaceElevated,
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  thumbPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceElevated,
  },
  qualityPill: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    backgroundColor: colors.badgeDark,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radii.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  qualityText: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  qualityPillSmall: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: colors.badgeDark,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
  },
  qualityTextSmall: {
    color: colors.textPrimary,
    fontSize: 10,
    fontWeight: '700',
  },
  durationPill: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    backgroundColor: colors.badgeDark,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.xs,
  },
  durationText: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '600',
    ...tabularNums,
  },
  singleFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    paddingVertical: spacing.sm,
  },
  singleTextCol: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  singleTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  metaProvider: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  metaDot: {
    color: colors.textTertiary,
    fontSize: 12,
  },
  metaText: {
    color: colors.textSecondary,
    fontSize: 12,
    ...tabularNums,
  },
  actionsCol: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnPressed: {
    backgroundColor: colors.surfacePressed,
  },
  gridCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    overflow: 'hidden',
    marginBottom: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  gridThumbWrap: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: colors.surfaceElevated,
  },
  gridBookmarkBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.badgeDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridBody: {
    padding: spacing.sm,
  },
  gridTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 17,
    marginBottom: 4,
    minHeight: 34,
  },
  metaRowCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  metaTextSmall: {
    color: colors.textSecondary,
    fontSize: 11,
    ...tabularNums,
  },
});
