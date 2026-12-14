import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getProvider } from '@/services/providers/registry';
import type { MediaItem } from '@/services/providers/types';
import type { LayoutMode } from '@/store/useSettingsStore';
import { colors, MIN_TOUCH_TARGET, radii, spacing, tabularNums } from '@/theme/tokens';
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
  const providerName = getProvider(item.providerId)?.name ?? item.providerId;
  const viewsText = formatCount(item.views);

  const previewFrames = useMemo(() => {
    const raw = item.previewThumbs ?? [];
    const unique = Array.from(new Set(raw.filter((src) => src.startsWith('https://'))));
    return unique.length > 1 ? unique : [];
  }, [item.previewThumbs]);

  const [previewActive, setPreviewActive] = useState(false);
  const [previewIdx, setPreviewIdx] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const didLongPressRef = useRef(false);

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
    if (previewFrames.length <= 1) return;
    didLongPressRef.current = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setPreviewActive(true);
    setPreviewIdx(0);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setPreviewIdx((prev) => (prev + 1) % previewFrames.length);
    }, PREVIEW_INTERVAL_MS);
  };

  const handlePressOut = () => {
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

  const activeThumbUri =
    previewActive && previewFrames[previewIdx]
      ? previewFrames[previewIdx]
      : item.thumbnailUrl;

  const previewProgressPct =
    previewActive && previewFrames.length > 0
      ? ((previewIdx + 1) / previewFrames.length) * 100
      : 0;

  if (mode === 'grid') {
    return (
      <Pressable
        style={({ pressed }) => [styles.gridCard, pressed && !previewActive && styles.pressed]}
        onPress={handlePress}
        onLongPress={handleLongPress}
        onPressOut={handlePressOut}
        delayLongPress={260}
        accessibilityRole="button"
        accessibilityLabel={item.title}
      >
        <View style={styles.gridThumbWrap}>
          {activeThumbUri ? (
            <Image
              source={getThumbnailImageSource(activeThumbUri, item.providerId)}
              style={styles.thumbImage}
              contentFit="cover"
              transition={previewActive ? 60 : 160}
              cachePolicy="memory-disk"
            />
          ) : (
            <View style={styles.thumbPlaceholder}>
              <Ionicons name="film-outline" size={24} color={colors.textTertiary} />
            </View>
          )}
          <View style={styles.topLeftRow}>
            {previewActive ? (
              <View style={[styles.previewPill, { backgroundColor: accent.color }]}>
                <Text style={[styles.previewText, { color: accent.onAccent }]}>PREVIEW</Text>
              </View>
            ) : (
              <>
                {item.qualityBadge ? (
                  <View style={styles.qualityPillSmall}>
                    <Text style={styles.qualityTextSmall}>{item.qualityBadge}</Text>
                  </View>
                ) : null}
                {showProviderBadge ? (
                  <View style={styles.providerPillSmall}>
                    <Text style={styles.providerPillTextSmall}>{providerName}</Text>
                  </View>
                ) : null}
              </>
            )}
          </View>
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
              color={bookmarked ? accent.color : colors.textPrimary}
            />
          </Pressable>
          {watched ? (
            <View style={styles.watchedPillSmall}>
              <Ionicons name="checkmark-circle" size={11} color={colors.success} />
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
      style={({ pressed }) => [styles.singleCard, pressed && !previewActive && styles.pressed]}
      onPress={handlePress}
      onLongPress={handleLongPress}
      onPressOut={handlePressOut}
      delayLongPress={260}
      accessibilityRole="button"
      accessibilityLabel={item.title}
    >
      <View style={styles.singleThumbWrap}>
        {activeThumbUri ? (
          <Image
            source={getThumbnailImageSource(activeThumbUri, item.providerId)}
            style={styles.thumbImage}
            contentFit="cover"
            transition={previewActive ? 60 : 180}
            cachePolicy="memory-disk"
          />
        ) : (
          <View style={styles.thumbPlaceholder}>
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
                <View style={styles.qualityPill}>
                  <Text style={styles.qualityText}>{item.qualityBadge}</Text>
                </View>
              ) : null}
              {showProviderBadge ? (
                <View style={styles.providerPill}>
                  <Text style={styles.providerPillText}>{providerName}</Text>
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
  providerPill: {
    backgroundColor: colors.badgeDark,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radii.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  providerPillText: {
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: '700',
  },
  providerPillSmall: {
    backgroundColor: colors.badgeDark,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
  },
  providerPillTextSmall: {
    color: colors.textSecondary,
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
