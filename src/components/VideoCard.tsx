import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { getProvider } from '@/services/providers/registry';
import { getMediaKey, type MediaItem } from '@/services/providers/types';
import {
  getDisplayProviderName,
  getDisplayTitle,
  getKittenImage,
  getKittenPreviewFrames,
} from '@/services/privacy/kittenMode';
import { type LayoutMode, useSettingsStore } from '@/store/useSettingsStore';
import {
  colors,
  MIN_TOUCH_TARGET,
  radii,
  spacing,
  tabularNums,
  typography,
} from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';
import { formatCount } from '@/utils/format';
import { getThumbnailImageSource } from '@/utils/imageSource';

interface VideoCardProps {
  item: MediaItem;
  mode: LayoutMode;
  bookmarked: boolean;
  watched?: boolean;
  showProviderBadge?: boolean;
  onPress: (item: MediaItem) => void;
  onToggleBookmark: (item: MediaItem) => void;
  onOpenCollections: (item: MediaItem) => void;
}

const PREVIEW_INTERVAL_MS = 450;

export const VideoCard = React.memo(function VideoCard({
  item,
  mode,
  bookmarked,
  watched = false,
  showProviderBadge = false,
  onPress,
  onToggleBookmark,
  onOpenCollections,
}: VideoCardProps) {
  const accent = useAccent();
  const kittenMode = useSettingsStore((s) => s.kittenMode);
  const mediaKey = getMediaKey(item.providerId, item.id);
  const rawProviderName = getProvider(item.providerId)?.name ?? item.providerId;
  const providerName = getDisplayProviderName(
    item.providerId,
    rawProviderName,
    kittenMode,
  );
  const displayTitle = getDisplayTitle(item.title, mediaKey, kittenMode);
  const viewsText = formatCount(item.views);

  const remotePreviewFrames = useMemo(() => {
    if (kittenMode) return [];
    const raw = item.previewThumbs ?? [];
    const unique = Array.from(new Set(raw.filter((src) => src.startsWith('https://'))));
    return unique.length > 1 ? unique : [];
  }, [item.previewThumbs, kittenMode]);

  const kittenPreviewFrames = useMemo(
    () => (kittenMode ? getKittenPreviewFrames(mediaKey, 4) : []),
    [kittenMode, mediaKey],
  );

  const previewCount = kittenMode
    ? kittenPreviewFrames.length
    : remotePreviewFrames.length;

  const [previewActive, setPreviewActive] = useState(false);
  const [previewIdx, setPreviewIdx] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const didLongPressRef = useRef(false);
  const pressScale = useSharedValue(1);

  const animatedCardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const handlePressIn = () => {
    pressScale.value = withSpring(0.97, { damping: 18, stiffness: 320 });
  };

  const stopPreview = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPreviewActive(false);
    setPreviewIdx(0);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  const handleLongPress = () => {
    if (previewCount <= 1) return;
    didLongPressRef.current = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setPreviewActive(true);
    setPreviewIdx(0);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setPreviewIdx((prev) => (prev + 1) % previewCount);
    }, PREVIEW_INTERVAL_MS);
  };

  const handlePressOut = () => {
    pressScale.value = withSpring(1, { damping: 16, stiffness: 280 });
    if (previewActive || timerRef.current) {
      stopPreview();
    }
  };

  const handlePress = () => {
    if (didLongPressRef.current) {
      didLongPressRef.current = false;
      return;
    }
    onPress(item);
  };

  const handleBookmark = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onToggleBookmark(item);
  };

  const handleCollections = () => {
    Haptics.selectionAsync().catch(() => {});
    onOpenCollections(item);
  };

  const imageSource = kittenMode
    ? previewActive && kittenPreviewFrames[previewIdx] !== undefined
      ? kittenPreviewFrames[previewIdx]
      : getKittenImage(mediaKey)
    : (() => {
        const activeThumbUri =
          previewActive && remotePreviewFrames[previewIdx]
            ? remotePreviewFrames[previewIdx]
            : item.thumbnailUrl;
        return activeThumbUri
          ? getThumbnailImageSource(activeThumbUri, item.providerId)
          : null;
      })();

  const previewProgressPct =
    previewActive && previewCount > 0
      ? ((previewIdx + 1) / previewCount) * 100
      : 0;

  if (mode === 'grid') {
    return (
      <Animated.View style={[styles.gridCardWrap, animatedCardStyle]}>
        <Pressable
          style={[
            styles.gridCard,
            {
              backgroundColor: colors.cardSurface,
              borderColor: colors.cardBorder,
            },
          ]}
          onPress={handlePress}
          onPressIn={handlePressIn}
          onLongPress={handleLongPress}
          onPressOut={handlePressOut}
          delayLongPress={260}
          accessibilityRole="button"
          accessibilityLabel={displayTitle}
        >
        <View
          style={[
            styles.gridThumbWrap,
            { backgroundColor: accent.surfaceElevatedTint },
          ]}
        >
          {imageSource !== null ? (
            <Image
              source={imageSource}
              style={styles.thumbImage}
              contentFit="cover"
              transition={previewActive ? 60 : 160}
              cachePolicy="memory-disk"
            />
          ) : (
            <View
              style={[
                styles.thumbPlaceholder,
                { backgroundColor: accent.surfaceElevatedTint },
              ]}
            >
              <Ionicons name="film-outline" size={24} color={colors.textTertiary} />
            </View>
          )}
          <View style={styles.topLeftRow}>
            {previewActive ? (
              <View style={[styles.previewPill, { backgroundColor: accent.color }]}>
                <Text style={[styles.previewText, { color: accent.onAccent }]}>PREVIEW</Text>
              </View>
            ) : item.qualityBadge ? (
              <View
                style={[
                  styles.qualityPillSmall,
                  { borderColor: accent.borderSubtle },
                ]}
              >
                <Text style={styles.qualityTextSmall}>{item.qualityBadge}</Text>
              </View>
            ) : null}
          </View>
          <Pressable
            onPress={handleBookmark}
            hitSlop={6}
            style={[
              styles.gridBookmarkBtn,
              bookmarked && {
                backgroundColor: accent.tintStrong,
                borderColor: accent.borderStrong,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={bookmarked ? 'Remove bookmark' : 'Save bookmark'}
          >
            <Ionicons
              name={bookmarked ? 'bookmark' : 'bookmark-outline'}
              size={15}
              color={bookmarked ? accent.color : colors.textPrimary}
            />
          </Pressable>
          <View style={styles.durationPill}>
            <Text style={styles.durationText}>{item.durationFormatted}</Text>
          </View>
          {previewActive ? (
            <View style={styles.previewProgressTrack}>
              <View
                style={[
                  styles.previewProgressFill,
                  { width: `${previewProgressPct}%`, backgroundColor: accent.color },
                ]}
              />
            </View>
          ) : null}
        </View>
        <View style={styles.gridBody}>
          <Text style={styles.gridTitle} numberOfLines={2}>
            {displayTitle}
          </Text>
          <View style={styles.metaRowCompact}>
            {watched ? (
              <Ionicons name="checkmark-circle" size={11} color={colors.success} />
            ) : null}
            {showProviderBadge ? (
              <Text
                style={[styles.metaProviderSmall, { color: accent.color }]}
                numberOfLines={1}
              >
                {providerName}
              </Text>
            ) : null}
            {!showProviderBadge && item.rating !== undefined ? (
              <Text style={styles.metaTextSmall}>{item.rating}%</Text>
            ) : null}
            {viewsText ? (
              <Text style={styles.metaTextSmall} numberOfLines={1}>
                {viewsText} views
              </Text>
            ) : null}
          </View>
        </View>
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.singleCardWrap, animatedCardStyle]}>
      <Pressable
        style={[
          styles.singleCard,
          {
            backgroundColor: colors.cardSurface,
            borderColor: colors.cardBorder,
          },
        ]}
        onPress={handlePress}
        onPressIn={handlePressIn}
        onLongPress={handleLongPress}
        onPressOut={handlePressOut}
        delayLongPress={260}
        accessibilityRole="button"
        accessibilityLabel={displayTitle}
      >
      <View
        style={[
          styles.singleThumbWrap,
          { backgroundColor: accent.surfaceElevatedTint },
        ]}
      >
        {imageSource !== null ? (
          <Image
            source={imageSource}
            style={styles.thumbImage}
            contentFit="cover"
            transition={previewActive ? 60 : 180}
            cachePolicy="memory-disk"
          />
        ) : (
          <View
            style={[
              styles.thumbPlaceholder,
              { backgroundColor: accent.surfaceElevatedTint },
            ]}
          >
            <Ionicons name="film-outline" size={32} color={colors.textTertiary} />
          </View>
        )}
        <View style={styles.topLeftRowSingle}>
          {previewActive ? (
            <View style={[styles.previewPill, { backgroundColor: accent.color }]}>
              <Text style={[styles.previewText, { color: accent.onAccent }]}>PREVIEW</Text>
            </View>
          ) : (
            <>
              {item.qualityBadge ? (
                <View style={[styles.qualityPill, { borderColor: accent.borderSubtle }]}>
                  <Text style={styles.qualityText}>{item.qualityBadge}</Text>
                </View>
              ) : null}
              {showProviderBadge ? (
                <View style={[styles.providerPill, { borderColor: accent.borderSubtle }]}>
                  <Text style={[styles.providerPillText, { color: accent.color }]}>
                    {providerName}
                  </Text>
                </View>
              ) : null}
            </>
          )}
        </View>
        {watched ? (
          <View style={styles.watchedPill}>
            <Ionicons name="checkmark-circle" size={12} color={colors.success} />
            <Text style={styles.watchedText}>Watched</Text>
          </View>
        ) : null}
        <View style={styles.durationPill}>
          <Text style={styles.durationText}>{item.durationFormatted}</Text>
        </View>
        {previewActive ? (
          <View style={styles.previewProgressTrack}>
            <View
              style={[
                styles.previewProgressFill,
                { width: `${previewProgressPct}%`, backgroundColor: accent.color },
              ]}
            />
          </View>
        ) : null}
      </View>

      <View style={styles.singleFooter}>
        <View style={styles.singleTextCol}>
          <Text style={styles.singleTitle} numberOfLines={2}>
            {displayTitle}
          </Text>
          <View style={styles.metaRow}>
            <Text style={[styles.metaProvider, { color: accent.color }]}>{providerName}</Text>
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
            style={({ pressed }) => [
              styles.iconBtn,
              bookmarked && { backgroundColor: accent.tint },
              pressed && styles.iconBtnPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={bookmarked ? 'Remove bookmark' : 'Save bookmark'}
          >
            <Ionicons
              name={bookmarked ? 'bookmark' : 'bookmark-outline'}
              size={20}
              color={bookmarked ? accent.color : colors.textSecondary}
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
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  singleCardWrap: {
    marginBottom: spacing.lg,
  },
  gridCardWrap: {
    flex: 1,
    marginBottom: 14,
  },
  singleCard: {
    borderRadius: radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
  },
  singleThumbWrap: {
    width: '100%',
    aspectRatio: 16 / 9,
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  thumbPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topLeftRowSingle: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  topLeftRow: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  qualityPill: {
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radii.xs,
    borderWidth: StyleSheet.hairlineWidth,
  },
  qualityText: {
    color: colors.textPrimary,
    ...typography.caption2,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  qualityPillSmall: {
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: StyleSheet.hairlineWidth,
  },
  qualityTextSmall: {
    color: colors.textPrimary,
    fontSize: 10,
    fontWeight: '700',
  },
  providerPill: {
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radii.xs,
    borderWidth: StyleSheet.hairlineWidth,
  },
  providerPillText: {
    ...typography.caption2,
    fontWeight: '700',
  },
  providerPillSmall: {
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: StyleSheet.hairlineWidth,
  },
  providerPillTextSmall: {
    fontSize: 9,
    fontWeight: '700',
  },
  previewPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  previewText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  watchedPill: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.badgeDark,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.xs,
  },
  watchedText: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '600',
  },
  watchedPillSmall: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    backgroundColor: colors.badgeDark,
    padding: 3,
    borderRadius: radii.pill,
  },
  durationPill: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    backgroundColor: colors.durationPillBg,
    borderWidth: 1,
    borderColor: colors.durationPillBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  durationText: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '600',
    ...tabularNums,
  },
  previewProgressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  previewProgressFill: {
    height: '100%',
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
    ...typography.subhead,
    fontWeight: '600',
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  metaProvider: {
    ...typography.caption1,
    fontWeight: '700',
  },
  metaDot: {
    color: colors.textTertiary,
    ...typography.caption1,
  },
  metaText: {
    color: colors.textSecondary,
    ...typography.caption1,
    ...tabularNums,
  },
  actionsCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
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
    borderRadius: radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
  },
  gridThumbWrap: {
    width: '100%',
    aspectRatio: 16 / 9,
  },
  gridBookmarkBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0, 0, 0, 0.52)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridBody: {
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  gridTitle: {
    color: colors.textPrimary,
    ...typography.footnote,
    fontWeight: '600',
    marginBottom: 4,
    minHeight: 36,
  },
  metaRowCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'nowrap',
  },
  metaProviderSmall: {
    ...typography.caption2,
    fontWeight: '700',
    flexShrink: 1,
  },
  metaTextSmall: {
    color: colors.textSecondary,
    ...typography.caption2,
    ...tabularNums,
    flexShrink: 0,
  },
});
