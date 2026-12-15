import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, type VideoSource, VideoView } from 'expo-video';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { getDisplayTag, getKittenImage } from '@/services/privacy/kittenMode';
import { formatDuration } from '@/services/providers/eporner';
import {
  getRedgifsVideoSource,
  type LoopItem,
} from '@/services/providers/redgifs';
import { useSettingsStore } from '@/store/useSettingsStore';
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
import { getPhotoImageSource } from '@/utils/imageSource';

interface LoopSlideProps {
  item: LoopItem;
  width: number;
  height: number;
  isActive: boolean;
  isNearActive: boolean;
  activeSessionKey: string;
  muted: boolean;
  hdQuality: boolean;
  contentFit: 'cover' | 'contain';
  bookmarked: boolean;
  bottomOffset: number;
  refreshingLink?: boolean;
  onToggleMute: () => void;
  onToggleBookmark: (item: LoopItem) => boolean;
  onToggleQuality: () => void;
  onToggleContentFit: () => void;
  onSelectTag: (tag: string) => void;
  onPlaybackError?: (item: LoopItem) => void;
}

export const LoopSlide = React.memo(function LoopSlide({
  item,
  width,
  height,
  isActive,
  isNearActive,
  activeSessionKey,
  muted,
  hdQuality,
  contentFit,
  bookmarked,
  bottomOffset,
  refreshingLink = false,
  onToggleMute,
  onToggleBookmark,
  onToggleQuality,
  onToggleContentFit,
  onSelectTag,
  onPlaybackError,
}: LoopSlideProps) {
  const accent = useAccent();
  const reduceMotion = useReduceMotion();
  const kittenMode = useSettingsStore((s) => s.kittenMode);

  const sourceUri =
    !kittenMode && isNearActive
      ? hdQuality
        ? item.hdUrl || item.sdUrl
        : item.sdUrl || item.hdUrl
      : null;

  const videoSource = useMemo<VideoSource>(
    () => (sourceUri ? getRedgifsVideoSource(sourceUri) : null),
    [sourceUri],
  );

  const player = useVideoPlayer(videoSource, (p) => {
    p.loop = true;
    p.muted = muted;
  });

  const [pausedSessionKey, setPausedSessionKey] = useState<string | null>(null);
  const [renderedUri, setRenderedUri] = useState<string | null>(null);
  const [burstKind, setBurstKind] = useState<'added' | 'removed'>('added');
  const erroredUriRef = useRef<string | null>(null);

  const isUserPaused = pausedSessionKey === activeSessionKey;
  const shouldPlay = Boolean(sourceUri) && isActive && !isUserPaused;

  const burstScale = useSharedValue(0.45);
  const burstOpacity = useSharedValue(0);

  useEffect(() => {
    try {
      player.muted = muted;
    } catch {
      // Player may already be released on fast unmount
    }
  }, [player, muted]);

  useEffect(() => {
    try {
      if (shouldPlay) {
        player.play();
      } else {
        player.pause();
      }
    } catch {
      // Player may already be released on fast unmount
    }
  }, [player, shouldPlay]);

  useEffect(() => {
    if (!sourceUri || !onPlaybackError) return;
    const sub = player.addListener('statusChange', ({ status }) => {
      if (status === 'error' && erroredUriRef.current !== sourceUri) {
        erroredUriRef.current = sourceUri;
        onPlaybackError(item);
      }
    });
    return () => {
      sub.remove();
    };
  }, [player, sourceUri, item, onPlaybackError]);

  const triggerBurst = useCallback(
    (added: boolean) => {
      setBurstKind(added ? 'added' : 'removed');
      if (reduceMotion) {
        burstScale.set(1);
        burstOpacity.set(
          withSequence(
            withTiming(1, { duration: 100 }),
            withDelay(320, withTiming(0, { duration: 200 })),
          ),
        );
        return;
      }
      burstScale.set(0.45);
      burstScale.set(
        withSequence(
          withSpring(1.16, { damping: 12, stiffness: 280 }),
          withTiming(0.96, { duration: 220 }),
        ),
      );
      burstOpacity.set(0);
      burstOpacity.set(
        withSequence(
          withTiming(1, { duration: 90 }),
          withDelay(360, withTiming(0, { duration: 220 })),
        ),
      );
    },
    [burstOpacity, burstScale, reduceMotion],
  );

  const handleSingleTap = useCallback(() => {
    if (kittenMode) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setPausedSessionKey((prev) =>
      prev === activeSessionKey ? null : activeSessionKey,
    );
  }, [kittenMode, activeSessionKey]);

  const handleDoubleTap = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const added = onToggleBookmark(item);
    triggerBurst(added);
  }, [item, onToggleBookmark, triggerBurst]);

  const singleTapGesture = useMemo(
    () =>
      Gesture.Tap()
        .numberOfTaps(1)
        .onEnd(() => {
          scheduleOnRN(handleSingleTap);
        }),
    [handleSingleTap],
  );

  const doubleTapGesture = useMemo(
    () =>
      Gesture.Tap()
        .numberOfTaps(2)
        .onEnd(() => {
          scheduleOnRN(handleDoubleTap);
        }),
    [handleDoubleTap],
  );

  const composedGesture = useMemo(
    () => Gesture.Exclusive(doubleTapGesture, singleTapGesture),
    [doubleTapGesture, singleTapGesture],
  );

  const burstAnimatedStyle = useAnimatedStyle(() => ({
    opacity: burstOpacity.value,
    transform: [{ scale: burstScale.value }],
  }));

  const thumbSource = kittenMode
    ? getKittenImage(`redgifs:${item.id}`)
    : item.thumbnailUrl
      ? getPhotoImageSource(item.thumbnailUrl, 'redgifs')
      : null;

  const videoReady = Boolean(sourceUri) && renderedUri === sourceUri;
  const viewsText = formatCount(item.views);
  const durationText = item.duration > 0 ? formatDuration(item.duration) : '';

  return (
    <View style={[styles.container, { width, height }]}>
      <GestureDetector gesture={composedGesture}>
        <View style={styles.mediaLayer}>
          {thumbSource !== null ? (
            <Image
              source={thumbSource}
              style={StyleSheet.absoluteFill}
              contentFit={contentFit}
              cachePolicy="memory-disk"
            />
          ) : null}

          {sourceUri ? (
            <VideoView
              player={player}
              style={[
                StyleSheet.absoluteFill,
                !videoReady && styles.hiddenVideo,
              ]}
              contentFit={contentFit}
              nativeControls={false}
              onFirstFrameRender={() => setRenderedUri(sourceUri)}
            />
          ) : null}

          <LinearGradient
            pointerEvents="none"
            colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.42)', 'rgba(0,0,0,0.78)']}
            locations={[0, 0.55, 1]}
            style={[styles.bottomScrim, { height: bottomOffset + 190 }]}
          />

          {!kittenMode && isActive && isUserPaused ? (
            <View pointerEvents="none" style={styles.centerOverlay}>
              <View style={styles.pauseBadge}>
                <Ionicons name="play" size={34} color={colors.textPrimary} />
              </View>
            </View>
          ) : null}

          {refreshingLink ? (
            <View pointerEvents="none" style={styles.centerOverlay}>
              <View style={styles.pauseBadge}>
                <ActivityIndicator size="small" color={accent.color} />
              </View>
            </View>
          ) : null}

          <Animated.View
            pointerEvents="none"
            style={[styles.centerOverlay, burstAnimatedStyle]}
          >
            <View
              style={[
                styles.burstCircle,
                burstKind === 'added'
                  ? { borderColor: accent.borderStrong }
                  : styles.burstCircleRemoved,
              ]}
            >
              <Ionicons
                name={burstKind === 'added' ? 'heart' : 'heart-dislike-outline'}
                size={52}
                color={burstKind === 'added' ? accent.color : colors.textSecondary}
              />
            </View>
          </Animated.View>
        </View>
      </GestureDetector>

      {/* Right Floating Glass Action Rail */}
      <View
        style={[styles.rightRail, { bottom: bottomOffset + 56 }]}
        pointerEvents="box-none"
      >
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            onToggleMute();
          }}
          style={({ pressed }) => pressed && styles.pressed}
          accessibilityRole="button"
          accessibilityLabel={muted ? 'Unmute loop' : 'Mute loop'}
        >
          <LiquidGlassSurface
            variant="clear"
            borderRadius={radii.pill}
            style={[
              styles.railBtn,
              !item.hasAudio && styles.railBtnMuted,
            ]}
          >
            <Ionicons
              name={muted || !item.hasAudio ? 'volume-mute' : 'volume-high'}
              size={21}
              color={!item.hasAudio ? colors.textTertiary : colors.textPrimary}
            />
          </LiquidGlassSurface>
        </Pressable>

        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            const added = onToggleBookmark(item);
            triggerBurst(added);
          }}
          style={({ pressed }) => pressed && styles.pressed}
          accessibilityRole="button"
          accessibilityLabel={bookmarked ? 'Remove saved loop' : 'Save loop'}
        >
          <LiquidGlassSurface
            variant="clear"
            borderRadius={radii.pill}
            tintColor={bookmarked ? accent.tintStrong : undefined}
            borderColor={bookmarked ? accent.borderStrong : undefined}
            style={styles.railBtn}
          >
            <Ionicons
              name={bookmarked ? 'bookmark' : 'bookmark-outline'}
              size={20}
              color={bookmarked ? accent.color : colors.textPrimary}
            />
          </LiquidGlassSurface>
        </Pressable>

        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            onToggleQuality();
          }}
          style={({ pressed }) => pressed && styles.pressed}
          accessibilityRole="button"
          accessibilityLabel={`Quality ${hdQuality ? 'HD' : 'SD'}, tap to switch`}
        >
          <LiquidGlassSurface
            variant="clear"
            borderRadius={radii.pill}
            tintColor={hdQuality ? accent.tint : undefined}
            borderColor={hdQuality ? accent.borderStrong : undefined}
            style={styles.railBtn}
          >
            <Text
              style={[
                styles.qualityText,
                hdQuality && { color: accent.color },
              ]}
            >
              {hdQuality ? 'HD' : 'SD'}
            </Text>
          </LiquidGlassSurface>
        </Pressable>

        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            onToggleContentFit();
          }}
          style={({ pressed }) => pressed && styles.pressed}
          accessibilityRole="button"
          accessibilityLabel={
            contentFit === 'cover' ? 'Switch to fit screen' : 'Switch to fill screen'
          }
        >
          <LiquidGlassSurface
            variant="clear"
            borderRadius={radii.pill}
            style={styles.railBtn}
          >
            <Ionicons
              name={contentFit === 'cover' ? 'contract-outline' : 'expand-outline'}
              size={19}
              color={colors.textPrimary}
            />
          </LiquidGlassSurface>
        </Pressable>

        {durationText || viewsText ? (
          <View style={styles.metaStack}>
            {durationText ? (
              <Text style={styles.metaText}>{durationText}</Text>
            ) : null}
            {viewsText ? (
              <Text style={styles.metaSubText}>{viewsText}</Text>
            ) : null}
          </View>
        ) : null}
      </View>

      {/* Bottom Scrollable Tag Chips */}
      {item.tags.length > 0 ? (
        <View
          style={[styles.tagsWrap, { bottom: bottomOffset }]}
          pointerEvents="box-none"
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tagsRow}
          >
            {item.tags.slice(0, 14).map((tag) => (
              <Pressable
                key={tag}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  onSelectTag(tag);
                }}
                style={({ pressed }) => [styles.tagChip, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`Filter loops by ${tag}`}
              >
                <Text style={styles.tagText}>
                  <Text style={{ color: accent.color }}>#</Text>
                  {getDisplayTag(tag, kittenMode)}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#000000',
    overflow: 'hidden',
  },
  mediaLayer: {
    flex: 1,
    backgroundColor: '#000000',
  },
  hiddenVideo: {
    opacity: 0,
  },
  bottomScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  centerOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pauseBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(12, 12, 20, 0.70)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  burstCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(12, 12, 18, 0.78)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  burstCircleRemoved: {
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  rightRail: {
    position: 'absolute',
    right: spacing.md,
    alignItems: 'center',
    gap: spacing.sm + 2,
    zIndex: 12,
  },
  railBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railBtnMuted: {
    opacity: 0.55,
  },
  qualityText: {
    color: colors.textPrimary,
    ...typography.caption1,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  metaStack: {
    alignItems: 'center',
    gap: 1,
    marginTop: 2,
  },
  metaText: {
    color: colors.textPrimary,
    ...typography.caption2,
    fontWeight: '700',
    ...tabularNums,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  metaSubText: {
    color: colors.textSecondary,
    ...typography.caption2,
    ...tabularNums,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  tagsWrap: {
    position: 'absolute',
    left: 0,
    right: 68,
    zIndex: 10,
  },
  tagsRow: {
    paddingLeft: spacing.lg,
    paddingRight: spacing.md,
    gap: spacing.sm,
  },
  tagChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.durationPillBg,
    borderWidth: 1,
    borderColor: colors.durationPillBorder,
  },
  tagText: {
    color: colors.textPrimary,
    ...typography.footnote,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.72,
  },
});
