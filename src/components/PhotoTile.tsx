import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import {
  getDisplayProviderName,
  getKittenImage,
} from '@/services/privacy/kittenMode';
import type { PhotoItem } from '@/services/providers/photoTypes';
import { useSettingsStore } from '@/store/useSettingsStore';
import { colors, radii, typography } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';
import { getPhotoImageSource } from '@/utils/imageSource';

interface PhotoTileProps {
  photo: PhotoItem;
  columns: 2 | 3;
  bookmarked: boolean;
  showSourceBadge?: boolean;
  onPress: (photo: PhotoItem) => void;
  onLongPress?: (photo: PhotoItem) => void;
}

function isGifPhoto(photo: PhotoItem): boolean {
  const url = photo.imageUrl.split('?')[0].toLowerCase();
  return (
    url.endsWith('.gif') ||
    photo.tags.some((tag) => {
      const lower = tag.toLowerCase();
      return lower === 'animated_gif' || lower === 'gif';
    })
  );
}

export const PhotoTile = React.memo(function PhotoTile({
  photo,
  columns,
  bookmarked,
  showSourceBadge = false,
  onPress,
  onLongPress,
}: PhotoTileProps) {
  const accent = useAccent();
  const kittenMode = useSettingsStore((s) => s.kittenMode);
  const pressScale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const imageSource = kittenMode
    ? getKittenImage(`${photo.source}:${photo.id}`)
    : getPhotoImageSource(photo.thumbnailUrl, photo.source);

  const showGif = !kittenMode && isGifPhoto(photo);
  const showStill = !kittenMode && !showGif && photo.kind === 'still';
  const sourceLabel = showSourceBadge
    ? getDisplayProviderName(
        photo.source,
        photo.source === 'redgifs' ? 'RedGIFs' : 'Realbooru',
        kittenMode,
      )
    : null;

  return (
    <Animated.View
      style={[
        styles.wrap,
        columns === 3 ? styles.wrapCompact : styles.wrapRegular,
        animatedStyle,
      ]}
    >
      <Pressable
        onPress={() => onPress(photo)}
        onLongPress={onLongPress ? () => onLongPress(photo) : undefined}
        delayLongPress={360}
        onPressIn={() => {
          pressScale.value = withSpring(0.97, { damping: 18, stiffness: 320 });
        }}
        onPressOut={() => {
          pressScale.value = withSpring(1, { damping: 16, stiffness: 280 });
        }}
        style={styles.card}
        accessibilityRole="button"
        accessibilityLabel={kittenMode ? 'Cozy kitten photo' : `Photo ${photo.id}`}
      >
        <Image
          source={imageSource}
          style={styles.image}
          contentFit="cover"
          transition={180}
          cachePolicy="memory-disk"
        />

        {showGif ? (
          <View style={styles.gifPill}>
            <Text style={styles.gifText}>GIF</Text>
          </View>
        ) : showStill ? (
          <View style={styles.gifPill}>
            <Text style={styles.gifText}>STILL</Text>
          </View>
        ) : null}

        {sourceLabel ? (
          <View style={styles.sourcePill}>
            <Text style={styles.sourceText} numberOfLines={1}>
              {sourceLabel}
            </Text>
          </View>
        ) : null}

        {bookmarked ? (
          <View
            style={[
              styles.bookmarkBadge,
              {
                backgroundColor: accent.tintStrong,
                borderColor: accent.borderStrong,
              },
            ]}
          >
            <Ionicons name="bookmark" size={columns === 3 ? 11 : 13} color={accent.color} />
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
  },
  wrapRegular: {
    marginBottom: 12,
  },
  wrapCompact: {
    marginBottom: 8,
  },
  card: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.cardSurface,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  gifPill: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.durationPillBg,
    borderWidth: 1,
    borderColor: colors.durationPillBorder,
  },
  gifText: {
    color: colors.textPrimary,
    ...typography.caption2,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  sourcePill: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    maxWidth: '72%',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.durationPillBg,
    borderWidth: 1,
    borderColor: colors.durationPillBorder,
  },
  sourceText: {
    color: colors.textPrimary,
    ...typography.caption2,
    fontWeight: '600',
  },
  bookmarkBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
