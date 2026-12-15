import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { PhotoCollectionSheet } from '@/components/PhotoCollectionSheet';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { getDisplayTag, getKittenImage } from '@/services/privacy/kittenMode';
import {
  getPhotoKey,
  type PhotoItem,
  type PhotoSourceId,
} from '@/services/providers/photoTypes';
import { resolveRealbooruFullImage } from '@/services/providers/realbooru';
import { usePhotosStore } from '@/store/usePhotosStore';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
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
import { getPhotoImageSource } from '@/utils/imageSource';
import {
  getNextSlideshowInterval,
  pickRandomIndex,
  type SlideshowIntervalSec,
} from '@/utils/libraryFilters';

interface FullscreenPhotoViewerProps {
  photos: PhotoItem[];
  initialIndex: number;
  visible: boolean;
  openedSession: number;
  onClose: () => void;
  onSelectTag: (tag: string, source?: PhotoSourceId) => void;
}

interface ZoomablePhotoSlideProps {
  photo: PhotoItem;
  resolvedUrl?: string;
  width: number;
  height: number;
  isActive: boolean;
  kittenMode: boolean;
  dismissY: SharedValue<number>;
  onZoomChange: (zoomed: boolean) => void;
  onSingleTap: () => void;
  onLongPressFavorite: () => void;
  onDismiss: () => void;
}

function ZoomablePhotoSlide({
  photo,
  resolvedUrl,
  width,
  height,
  isActive,
  kittenMode,
  dismissY,
  onZoomChange,
  onSingleTap,
  onLongPressFavorite,
  onDismiss,
}: ZoomablePhotoSlideProps) {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const panX = useSharedValue(0);
  const panY = useSharedValue(0);
  const savedPanX = useSharedValue(0);
  const savedPanY = useSharedValue(0);

  useEffect(() => {
    if (!isActive) {
      scale.value = 1;
      savedScale.value = 1;
      panX.value = 0;
      panY.value = 0;
      savedPanX.value = 0;
      savedPanY.value = 0;
    }
  }, [isActive, scale, savedScale, panX, panY, savedPanX, savedPanY]);

  const pinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        .onUpdate((e) => {
          const next = Math.min(4, Math.max(0.85, savedScale.get() * e.scale));
          scale.set(next);
        })
        .onEnd(() => {
          const cur = scale.get();
          if (cur <= 1.05) {
            scale.set(withSpring(1, { damping: 18, stiffness: 260 }));
            savedScale.set(1);
            panX.set(withSpring(0, { damping: 18, stiffness: 260 }));
            panY.set(withSpring(0, { damping: 18, stiffness: 260 }));
            savedPanX.set(0);
            savedPanY.set(0);
            scheduleOnRN(onZoomChange, false);
          } else {
            const clamped = Math.min(4, cur);
            scale.set(withSpring(clamped, { damping: 20, stiffness: 280 }));
            savedScale.set(clamped);
            scheduleOnRN(onZoomChange, true);
          }
        }),
    [onZoomChange, panX, panY, savedPanX, savedPanY, savedScale, scale],
  );

  const zoomPanGesture = useMemo(
    () =>
      Gesture.Pan()
        .maxPointers(1)
        .activeOffsetY([-14, 14])
        .failOffsetX([-22, 22])
        .onUpdate((e) => {
          const curScale = scale.get();
          if (curScale > 1.05) {
            const maxOffsetX = (width * (curScale - 1)) / 2;
            const maxOffsetY = (height * (curScale - 1)) / 2;
            panX.set(
              Math.max(
                -maxOffsetX,
                Math.min(maxOffsetX, savedPanX.get() + e.translationX),
              ),
            );
            panY.set(
              Math.max(
                -maxOffsetY,
                Math.min(maxOffsetY, savedPanY.get() + e.translationY),
              ),
            );
          } else if (e.translationY > 0) {
            dismissY.set(e.translationY);
          }
        })
        .onEnd((e) => {
          if (scale.get() > 1.05) {
            savedPanX.set(panX.get());
            savedPanY.set(panY.get());
            return;
          }
          if (e.translationY > 110 || e.velocityY > 750) {
            dismissY.set(
              withTiming(height, { duration: 180 }, (finished) => {
                if (finished) {
                  scheduleOnRN(onDismiss);
                }
              }),
            );
          } else {
            dismissY.set(withSpring(0, { damping: 20, stiffness: 260 }));
          }
        }),
    [dismissY, height, onDismiss, panX, panY, savedPanX, savedPanY, scale, width],
  );

  const doubleTapGesture = useMemo(
    () =>
      Gesture.Tap()
        .numberOfTaps(2)
        .onEnd(() => {
          if (scale.get() > 1.05) {
            scale.set(withSpring(1, { damping: 18, stiffness: 260 }));
            savedScale.set(1);
            panX.set(withSpring(0, { damping: 18, stiffness: 260 }));
            panY.set(withSpring(0, { damping: 18, stiffness: 260 }));
            savedPanX.set(0);
            savedPanY.set(0);
            scheduleOnRN(onZoomChange, false);
          } else {
            scale.set(withSpring(2.5, { damping: 18, stiffness: 260 }));
            savedScale.set(2.5);
            scheduleOnRN(onZoomChange, true);
          }
        }),
    [onZoomChange, panX, panY, savedPanX, savedPanY, savedScale, scale],
  );

  const longPressGesture = useMemo(
    () =>
      Gesture.LongPress()
        .minDuration(420)
        .maxDistance(14)
        .onStart(() => {
          scheduleOnRN(onLongPressFavorite);
        }),
    [onLongPressFavorite],
  );

  const singleTapGesture = useMemo(
    () =>
      Gesture.Tap()
        .numberOfTaps(1)
        .onEnd(() => {
          scheduleOnRN(onSingleTap);
        }),
    [onSingleTap],
  );

  const composedGesture = useMemo(
    () =>
      Gesture.Simultaneous(
        pinchGesture,
        zoomPanGesture,
        Gesture.Exclusive(longPressGesture, doubleTapGesture, singleTapGesture),
      ),
    [doubleTapGesture, longPressGesture, pinchGesture, singleTapGesture, zoomPanGesture],
  );

  const imageAnimatedStyle = useAnimatedStyle(() => {
    const dismissScale =
      scale.value <= 1.05
        ? interpolate(dismissY.value, [0, 320], [1, 0.86], Extrapolation.CLAMP)
        : 1;
    return {
      transform: [
        { translateX: panX.value },
        { translateY: scale.value <= 1.05 ? dismissY.value : panY.value },
        { scale: scale.value * dismissScale },
      ],
    };
  });

  const kittenSource = kittenMode ? getKittenImage(`${photo.source}:${photo.id}`) : null;
  const effectiveUrl = resolvedUrl ?? photo.imageUrl;
  const fullSource =
    kittenSource !== null
      ? kittenSource
      : getPhotoImageSource(effectiveUrl, photo.source);
  const thumbSource =
    kittenSource !== null
      ? kittenSource
      : getPhotoImageSource(photo.thumbnailUrl, photo.source);

  return (
    <GestureDetector gesture={composedGesture}>
      <View style={[styles.slide, { width, height }]}>
        <Animated.View style={[{ width, height }, imageAnimatedStyle]}>
          <Image
            source={fullSource}
            placeholder={thumbSource}
            placeholderContentFit="contain"
            contentFit="contain"
            cachePolicy="memory-disk"
            transition={180}
            style={styles.fullImage}
          />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

export function FullscreenPhotoViewer({
  photos,
  initialIndex,
  visible,
  openedSession,
  onClose,
  onSelectTag,
}: FullscreenPhotoViewerProps) {
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const reduceMotion = useReduceMotion();
  const { width, height } = useWindowDimensions();

  const isLocked = useSecurityUiStore((s) => s.isLocked);
  const bossModeActive = useSecurityUiStore((s) => s.bossModeActive);
  const gameDisguiseActive = useSecurityUiStore((s) => s.gameDisguiseActive);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);
  const kittenMode = useSettingsStore((s) => s.kittenMode);
  const addMutedTag = useSettingsStore((s) => s.addMutedTag);

  const favoritePhotos = usePhotosStore((s) => s.favoritePhotos);
  const photoCollections = usePhotosStore((s) => s.photoCollections);
  const toggleFavoritePhoto = usePhotosStore((s) => s.toggleFavoritePhoto);
  const updatePhotoImageUrl = usePhotosStore((s) => s.updatePhotoImageUrl);

  const modalVisible =
    visible &&
    photos.length > 0 &&
    !isLocked &&
    !bossModeActive &&
    !gameDisguiseActive &&
    openedSession === lockSessionId;

  const clampedInitial = Math.max(0, Math.min(initialIndex, Math.max(0, photos.length - 1)));
  const [currentIndex, setCurrentIndex] = useState(clampedInitial);
  const [hudVisible, setHudVisible] = useState(true);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [slideshowActive, setSlideshowActive] = useState(false);
  const [slideshowSeconds, setSlideshowSeconds] = useState<SlideshowIntervalSec>(5);
  const [collectionSheetOpen, setCollectionSheetOpen] = useState(false);
  const [burstKind, setBurstKind] = useState<'added' | 'removed'>('added');
  const [resolvedUrls, setResolvedUrls] = useState<Record<string, string>>({});

  const listRef = useRef<FlatList<PhotoItem>>(null);
  const currentIndexRef = useRef(clampedInitial);
  const dismissY = useSharedValue(0);
  const hudOpacity = useSharedValue(1);
  const burstScale = useSharedValue(0.4);
  const burstOpacity = useSharedValue(0);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    hudOpacity.value = withTiming(hudVisible ? 1 : 0, { duration: 180 });
  }, [hudVisible, hudOpacity]);

  useEffect(() => {
    if (
      !modalVisible ||
      !slideshowActive ||
      photos.length <= 1 ||
      isZoomed ||
      isDragging ||
      collectionSheetOpen
    ) {
      return;
    }

    const timer = setInterval(() => {
      const nextIdx = (currentIndexRef.current + 1) % photos.length;
      currentIndexRef.current = nextIdx;
      listRef.current?.scrollToIndex({ index: nextIdx, animated: true });
      setCurrentIndex(nextIdx);
      setIsZoomed(false);
    }, slideshowSeconds * 1000);

    return () => clearInterval(timer);
  }, [
    modalVisible,
    slideshowActive,
    slideshowSeconds,
    photos.length,
    isZoomed,
    isDragging,
    collectionSheetOpen,
  ]);

  useEffect(() => {
    if (!modalVisible || kittenMode) return;
    let cancelled = false;

    const candidates = [currentIndex, currentIndex - 1, currentIndex + 1]
      .filter((idx) => idx >= 0 && idx < photos.length)
      .map((idx) => photos[idx]);

    for (const item of candidates) {
      if (
        item.source !== 'realbooru' ||
        item.imageUrl.includes('/images/') ||
        resolvedUrls[item.id]
      ) {
        continue;
      }
      resolveRealbooruFullImage(item.id).then((resolved) => {
        if (cancelled || !resolved) return;
        setResolvedUrls((prev) =>
          prev[item.id] === resolved ? prev : { ...prev, [item.id]: resolved },
        );
        updatePhotoImageUrl(item.id, resolved);
      });
    }

    return () => {
      cancelled = true;
    };
  }, [modalVisible, kittenMode, currentIndex, photos, resolvedUrls, updatePhotoImageUrl]);

  const handleToggleHud = useCallback(() => {
    setHudVisible((prev) => !prev);
  }, []);

  const handleDismiss = useCallback(() => {
    dismissY.set(0);
    onClose();
  }, [dismissY, onClose]);

  const handleMomentumScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const nextIdx = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width));
      const bounded = Math.max(0, Math.min(nextIdx, photos.length - 1));
      setCurrentIndex(bounded);
      setIsZoomed(false);
      setIsDragging(false);
    },
    [width, photos.length],
  );

  const handleScrollToIndexFailed = useCallback(
    (info: { index: number }) => {
      listRef.current?.scrollToOffset({
        offset: info.index * width,
        animated: false,
      });
    },
    [width],
  );

  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(dismissY.value, [0, 320], [1, 0.25], Extrapolation.CLAMP),
  }));

  const hudAnimatedStyle = useAnimatedStyle(() => ({
    opacity: hudOpacity.value,
  }));

  const burstAnimatedStyle = useAnimatedStyle(() => ({
    opacity: burstOpacity.value,
    transform: [{ scale: burstScale.value }],
  }));

  const safeIndex = Math.max(0, Math.min(currentIndex, Math.max(0, photos.length - 1)));
  const currentPhoto = photos[safeIndex];
  const currentPhotoWithResolvedUrl = useMemo(
    () =>
      currentPhoto
        ? {
            ...currentPhoto,
            imageUrl: resolvedUrls[currentPhoto.id] ?? currentPhoto.imageUrl,
          }
        : null,
    [currentPhoto, resolvedUrls],
  );
  const isFavorited = useMemo(
    () => (currentPhoto ? favoritePhotos.some((p) => p.id === currentPhoto.id) : false),
    [favoritePhotos, currentPhoto],
  );
  const isInCollection = useMemo(
    () =>
      currentPhoto
        ? photoCollections.some((col) => col.photoIds.includes(currentPhoto.id))
        : false,
    [photoCollections, currentPhoto],
  );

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
          withDelay(380, withTiming(0, { duration: 240 })),
        ),
      );
    },
    [burstOpacity, burstScale, reduceMotion],
  );

  const performToggleFavorite = useCallback(
    (hapticStyle: Haptics.ImpactFeedbackStyle) => {
      if (!currentPhotoWithResolvedUrl) return;
      Haptics.impactAsync(hapticStyle).catch(() => {});
      const added = toggleFavoritePhoto(currentPhotoWithResolvedUrl);
      triggerBurst(added);
    },
    [currentPhotoWithResolvedUrl, toggleFavoritePhoto, triggerBurst],
  );

  const handleToggleFavorite = useCallback(() => {
    performToggleFavorite(Haptics.ImpactFeedbackStyle.Light);
  }, [performToggleFavorite]);

  const handleLongPressFavorite = useCallback(() => {
    performToggleFavorite(Haptics.ImpactFeedbackStyle.Medium);
  }, [performToggleFavorite]);

  const handleSurpriseMe = () => {
    if (photos.length <= 1) return;
    const nextIdx = pickRandomIndex(photos.length, safeIndex);
    if (nextIdx === -1) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    currentIndexRef.current = nextIdx;
    listRef.current?.scrollToIndex({ index: nextIdx, animated: false });
    setCurrentIndex(nextIdx);
    setIsZoomed(false);
  };

  const handleToggleSlideshow = () => {
    if (photos.length <= 1) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setSlideshowActive((prev) => {
      const next = !prev;
      if (next) setHudVisible(false);
      return next;
    });
  };

  const handleCycleSpeed = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setSlideshowSeconds((prev) => getNextSlideshowInterval(prev));
  };

  const handleTagPress = (tag: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const source = currentPhoto?.source;
    onClose();
    onSelectTag(tag, source);
  };

  const handleMuteTagPrompt = (tag: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const label = getDisplayTag(tag, kittenMode);
    Alert.alert(
      'Mute Tag',
      `Hide photos and videos tagged "#${label}" across Slate?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mute',
          style: 'destructive',
          onPress: () => {
            addMutedTag(tag);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          },
        },
      ],
    );
  };

  if (!modalVisible || !currentPhoto) return null;

  return (
    <Modal
      visible={modalVisible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleDismiss}
    >
      <StatusBar hidden />
      <GestureHandlerRootView style={styles.modalRoot}>
        <Animated.View style={[styles.backdrop, backdropAnimatedStyle]} />

        <FlatList
          ref={listRef}
          data={photos}
          keyExtractor={(item) => getPhotoKey(item.source, item.id)}
          horizontal
          pagingEnabled
          scrollEnabled={!isZoomed}
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={clampedInitial}
          getItemLayout={(_, index) => ({
            length: width,
            offset: width * index,
            index,
          })}
          windowSize={3}
          maxToRenderPerBatch={3}
          onScrollBeginDrag={() => setIsDragging(true)}
          onScrollEndDrag={() => setIsDragging(false)}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          onScrollToIndexFailed={handleScrollToIndexFailed}
          renderItem={({ item, index }) => (
            <ZoomablePhotoSlide
              photo={item}
              resolvedUrl={resolvedUrls[item.id]}
              width={width}
              height={height}
              isActive={index === safeIndex}
              kittenMode={kittenMode}
              dismissY={dismissY}
              onZoomChange={setIsZoomed}
              onSingleTap={handleToggleHud}
              onLongPressFavorite={handleLongPressFavorite}
              onDismiss={handleDismiss}
            />
          )}
        />

        {/* Centered heart/bookmark burst animation */}
        <Animated.View
          pointerEvents="none"
          style={[styles.burstWrap, burstAnimatedStyle]}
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
              size={54}
              color={burstKind === 'added' ? accent.color : colors.textSecondary}
            />
          </View>
        </Animated.View>

        <Animated.View
          pointerEvents={hudVisible ? 'box-none' : 'none'}
          style={[styles.hudOverlay, hudAnimatedStyle]}
        >
          {/* Top overlay bar */}
          <View
            style={[
              styles.topBarWrap,
              {
                paddingTop: Math.max(insets.top, 12),
                paddingHorizontal: Math.max(insets.left, spacing.lg),
              },
            ]}
            pointerEvents="box-none"
          >
            <LiquidGlassSurface
              variant="clear"
              borderRadius={radii.pill}
              style={styles.topBar}
            >
              <Pressable
                onPress={handleDismiss}
                style={({ pressed }) => [styles.hudBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Close viewer"
              >
                <Ionicons name="close" size={22} color={colors.textPrimary} />
              </Pressable>

              <View style={styles.indexWrap}>
                {slideshowActive ? (
                  <View style={[styles.slideshowDot, { backgroundColor: accent.color }]} />
                ) : null}
                <Text style={styles.indexText}>
                  {safeIndex + 1} / {photos.length}
                </Text>
              </View>

              <View style={styles.topRightActions}>
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    setCollectionSheetOpen(true);
                  }}
                  style={({ pressed }) => [
                    styles.hudBtn,
                    isInCollection && { backgroundColor: accent.tint },
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Save photo to collection"
                >
                  <Ionicons
                    name={isInCollection ? 'folder' : 'folder-outline'}
                    size={20}
                    color={isInCollection ? accent.color : colors.textPrimary}
                  />
                </Pressable>

                <Pressable
                  onPress={handleToggleFavorite}
                  style={({ pressed }) => [
                    styles.hudBtn,
                    isFavorited && { backgroundColor: accent.tint },
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={isFavorited ? 'Remove favorite' : 'Favorite photo'}
                >
                  <Ionicons
                    name={isFavorited ? 'bookmark' : 'bookmark-outline'}
                    size={20}
                    color={isFavorited ? accent.color : colors.textPrimary}
                  />
                </Pressable>
              </View>
            </LiquidGlassSurface>
          </View>

          {/* Bottom controls + tappable tag chips */}
          <View
            style={[
              styles.bottomTagsWrap,
              { paddingBottom: Math.max(insets.bottom, spacing.lg) },
            ]}
            pointerEvents="box-none"
          >
            {photos.length > 1 ? (
              <View style={styles.actionCapsuleWrap} pointerEvents="box-none">
                <LiquidGlassSurface
                  variant="clear"
                  borderRadius={radii.pill}
                  style={styles.actionCapsule}
                >
                  <Pressable
                    onPress={handleSurpriseMe}
                    style={({ pressed }) => [styles.capsuleBtn, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel="Surprise me random photo"
                  >
                    <Ionicons name="shuffle-outline" size={18} color={colors.textPrimary} />
                    <Text style={styles.capsuleText}>Shuffle</Text>
                  </Pressable>

                  <View style={styles.capsuleDivider} />

                  <Pressable
                    onPress={handleToggleSlideshow}
                    style={({ pressed }) => [
                      styles.capsuleBtn,
                      slideshowActive && { backgroundColor: accent.tint },
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={slideshowActive ? 'Pause slideshow' : 'Play slideshow'}
                  >
                    <Ionicons
                      name={slideshowActive ? 'pause' : 'play'}
                      size={16}
                      color={slideshowActive ? accent.color : colors.textPrimary}
                    />
                    <Text
                      style={[
                        styles.capsuleText,
                        slideshowActive && { color: accent.color, fontWeight: '700' },
                      ]}
                    >
                      {slideshowActive ? 'Pause' : 'Play'}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={handleCycleSpeed}
                    style={({ pressed }) => [styles.speedPill, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`Slideshow interval ${slideshowSeconds} seconds`}
                  >
                    <Text style={[styles.speedText, { color: accent.color }]}>
                      {slideshowSeconds}s
                    </Text>
                  </Pressable>
                </LiquidGlassSurface>
              </View>
            ) : null}

            {currentPhoto.tags.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.tagsRow}
              >
                {currentPhoto.tags.slice(0, 20).map((tag) => (
                  <Pressable
                    key={tag}
                    onPress={() => handleTagPress(tag)}
                    onLongPress={() => handleMuteTagPrompt(tag)}
                    delayLongPress={380}
                    style={({ pressed }) => [styles.tagChip, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`Search tag ${tag}. Long press to mute`}
                  >
                    <Text style={styles.tagText}>
                      <Text style={{ color: accent.color }}>#</Text>
                      {getDisplayTag(tag, kittenMode)}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}
          </View>
        </Animated.View>

        <PhotoCollectionSheet
          asOverlay
          photo={currentPhotoWithResolvedUrl}
          visible={collectionSheetOpen}
          onClose={() => setCollectionSheetOpen(false)}
        />
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#000000',
  },
  slide: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullImage: {
    width: '100%',
    height: '100%',
  },
  hudOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'space-between',
  },
  topBarWrap: {
    alignItems: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    height: 48,
    paddingHorizontal: 4,
  },
  hudBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  slideshowDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  indexText: {
    color: colors.textPrimary,
    ...typography.subhead,
    fontWeight: '600',
    ...tabularNums,
  },
  burstWrap: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  burstCircle: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: 'rgba(12, 12, 18, 0.78)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  burstCircleRemoved: {
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  bottomTagsWrap: {
    width: '100%',
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  actionCapsuleWrap: {
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  actionCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    paddingHorizontal: 6,
    gap: 2,
  },
  capsuleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
  },
  capsuleText: {
    color: colors.textPrimary,
    ...typography.footnote,
    fontWeight: '600',
  },
  capsuleDivider: {
    width: StyleSheet.hairlineWidth,
    height: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    marginHorizontal: 2,
  },
  speedPill: {
    height: 28,
    minWidth: 34,
    paddingHorizontal: 8,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 2,
  },
  speedText: {
    ...typography.caption1,
    fontWeight: '700',
    ...tabularNums,
  },
  tagsRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  tagChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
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
