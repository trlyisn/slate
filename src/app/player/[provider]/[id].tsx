import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as ScreenOrientation from 'expo-screen-orientation';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CollectionSheet } from '@/components/CollectionSheet';
import { HardenedWebView, type HardenedWebViewRef } from '@/components/HardenedWebView';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { getCrossedMilestone, getShieldRank } from '@/services/easterEggs/shieldRanks';
import { getDisplayTitle } from '@/services/privacy/kittenMode';
import { getDefaultProvider, getProvider } from '@/services/providers/registry';
import { getMediaKey, type MediaItem } from '@/services/providers/types';
import { useLibraryStore } from '@/store/useLibraryStore';
import { usePlayerCacheStore } from '@/store/usePlayerCacheStore';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { colors, radii, spacing, tabularNums, typography } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

const HUD_AUTO_HIDE_MS = 4000;

export default function PlayerScreen() {
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);
  const params = useLocalSearchParams<{ provider?: string; id?: string }>();
  const providerId = Array.isArray(params.provider) ? params.provider[0] : params.provider ?? 'eporner';
  const videoId = Array.isArray(params.id) ? params.id[0] : params.id ?? '';

  const provider = useMemo(
    () => getProvider(providerId) ?? getDefaultProvider(),
    [providerId],
  );

  const cachedItem = usePlayerCacheStore((s) => s.get(providerId, videoId));
  const storedItem = useLibraryStore((s) => s.itemsByKey[getMediaKey(providerId, videoId)]);
  const bookmarks = useLibraryStore((s) => s.bookmarks);
  const toggleBookmark = useLibraryStore((s) => s.toggleBookmark);
  const recordWatch = useLibraryStore((s) => s.recordWatch);
  const incognitoMode = useSettingsStore((s) => s.incognitoMode);
  const kittenMode = useSettingsStore((s) => s.kittenMode);
  const incrementBlockedCount = useSettingsStore((s) => s.incrementBlockedCount);

  const [item, setItem] = useState<MediaItem | null>(cachedItem ?? storedItem ?? null);
  const [resolving, setResolving] = useState<boolean>(!cachedItem && !storedItem);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [sessionBlocked, setSessionBlocked] = useState(0);
  const [hudVisible, setHudVisible] = useState(true);
  const [collectionSession, setCollectionSession] = useState<number | null>(null);
  const [milestoneToast, setMilestoneToast] = useState<string | null>(null);
  const collectionOpen = collectionSession === lockSessionId;

  const webViewRef = useRef<HardenedWebViewRef>(null);
  const [hudOpacity] = useState(() => new Animated.Value(1));
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const milestoneTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordedRef = useRef(false);

  const isBookmarked = useMemo(() => {
    if (!item) return false;
    const key = getMediaKey(item.providerId, item.id);
    return bookmarks.some((b) => getMediaKey(b.providerId, b.id) === key);
  }, [bookmarks, item]);

  const scheduleHide = useCallback(() => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      if (!collectionOpen) {
        setHudVisible(false);
      }
    }, HUD_AUTO_HIDE_MS);
  }, [collectionOpen]);

  useEffect(() => {
    Animated.timing(hudOpacity, {
      toValue: hudVisible ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [hudVisible, hudOpacity]);

  useEffect(() => {
    if (hudVisible && !collectionOpen) {
      scheduleHide();
    }
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [hudVisible, collectionOpen, scheduleHide]);

  // Allow landscape rotation inside player, restore portrait on exit
  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.DEFAULT).catch(() => {});
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(
        () => {},
      );
    };
  }, []);

  // Resolve item metadata if cold-launched without cache
  useEffect(() => {
    if (item || !videoId) {
      return;
    }
    let cancelled = false;
    provider
      .getById(videoId)
      .then((found) => {
        if (cancelled) return;
        if (found) {
          setItem(found);
          usePlayerCacheStore.getState().put(found);
        } else {
          setResolveError('Video could not be found.');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setResolveError(err instanceof Error ? err.message : 'Failed to load video.');
      })
      .finally(() => {
        if (!cancelled) setResolving(false);
      });
    return () => {
      cancelled = true;
    };
  }, [item, provider, videoId]);

  useEffect(() => {
    if (item && !recordedRef.current) {
      recordedRef.current = true;
      recordWatch(item, incognitoMode);
    }
  }, [item, incognitoMode, recordWatch]);

  useEffect(() => {
    return () => {
      if (milestoneTimerRef.current) clearTimeout(milestoneTimerRef.current);
    };
  }, []);

  const handleBlocked = useCallback(() => {
    const prevCount = useSettingsStore.getState().lifetimeBlockedCount;
    setSessionBlocked((prev) => prev + 1);
    incrementBlockedCount(1);
    const crossed = getCrossedMilestone(prevCount, prevCount + 1);
    if (crossed !== null) {
      const rank = getShieldRank(prevCount + 1);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setMilestoneToast(`${crossed} popups blocked · ${rank.title}`);
      if (milestoneTimerRef.current) clearTimeout(milestoneTimerRef.current);
      milestoneTimerRef.current = setTimeout(() => setMilestoneToast(null), 2600);
    }
  }, [incrementBlockedCount]);

  const handleRevealHud = () => {
    Haptics.selectionAsync().catch(() => {});
    setHudVisible(true);
  };

  return (
    <View style={styles.container}>
      <StatusBar hidden />

      {resolving ? (
        <View style={styles.center}>
          <ActivityIndicator size="small" color={accent.color} />
          <Text style={styles.stateText}>Preparing secure player…</Text>
        </View>
      ) : resolveError || !item ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={38} color={accent.color} />
          <Text style={styles.stateText}>{resolveError ?? 'Missing media item.'}</Text>
          <Pressable
            style={[styles.backFallbackBtn, { backgroundColor: accent.color }]}
            onPress={() => router.back()}
          >
            <Text style={[styles.backFallbackText, { color: accent.onAccent }]}>Go Back</Text>
          </Pressable>
        </View>
      ) : (
        <HardenedWebView
          ref={webViewRef}
          url={item.embedUrl}
          policy={provider.webViewPolicy}
          onBlocked={handleBlocked}
        />
      )}

      {/* Floating safe-area HUD */}
      <View
        style={[
          styles.hudOverlay,
          {
            paddingTop: Math.max(insets.top, 8),
            paddingLeft: Math.max(insets.left, 12),
            paddingRight: Math.max(insets.right, 12),
          },
        ]}
        pointerEvents="box-none"
      >
        {hudVisible ? (
          <Animated.View style={[styles.hudBarWrap, { opacity: hudOpacity }]}>
            <LiquidGlassSurface
              variant="clear"
              interactive
              borderRadius={radii.pill}
              borderColor={accent.glassRim}
              style={styles.hudBar}
            >
              <Pressable
                onPress={() => router.back()}
                style={({ pressed }) => [styles.hudBtn, pressed && styles.hudBtnPressed]}
                accessibilityRole="button"
                accessibilityLabel="Close player"
              >
                <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
              </Pressable>

              <Text style={styles.hudTitle} numberOfLines={1}>
                {item
                  ? getDisplayTitle(
                      item.title,
                      getMediaKey(item.providerId, item.id),
                      kittenMode,
                    )
                  : 'Player'}
              </Text>

              <View
                style={styles.shieldPill}
                accessibilityLabel={`${sessionBlocked} blocked requests`}
              >
                <Ionicons name="shield-checkmark" size={13} color={colors.success} />
                <Text style={styles.shieldCount}>{sessionBlocked}</Text>
              </View>

              {item ? (
                <>
                  <Pressable
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      toggleBookmark(item);
                      scheduleHide();
                    }}
                    style={({ pressed }) => [
                      styles.hudBtn,
                      isBookmarked && { backgroundColor: accent.tint },
                      pressed && styles.hudBtnPressed,
                    ]}
                    accessibilityLabel={isBookmarked ? 'Remove bookmark' : 'Bookmark video'}
                  >
                    <Ionicons
                      name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                      size={19}
                      color={isBookmarked ? accent.color : colors.textPrimary}
                    />
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setCollectionSession(lockSessionId);
                    }}
                    style={({ pressed }) => [styles.hudBtn, pressed && styles.hudBtnPressed]}
                    accessibilityLabel="Add to collection"
                  >
                    <Ionicons name="folder-outline" size={19} color={colors.textPrimary} />
                  </Pressable>
                </>
              ) : null}

              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  webViewRef.current?.reload();
                  scheduleHide();
                }}
                style={({ pressed }) => [styles.hudBtn, pressed && styles.hudBtnPressed]}
                accessibilityLabel="Reload player"
              >
                <Ionicons name="refresh" size={18} color={colors.textPrimary} />
              </Pressable>
            </LiquidGlassSurface>
          </Animated.View>
        ) : (
          <Pressable
            onPress={handleRevealHud}
            style={({ pressed }) => pressed && styles.hudBtnPressed}
            accessibilityRole="button"
            accessibilityLabel="Show player controls"
          >
            <LiquidGlassSurface
              variant="clear"
              interactive
              borderRadius={radii.pill}
              borderColor={accent.glassRim}
              style={styles.recallBlur}
            >
              <Ionicons name="shield-checkmark" size={12} color={colors.success} />
              <Text style={styles.recallText}>Controls</Text>
            </LiquidGlassSurface>
          </Pressable>
        )}
      </View>

      {milestoneToast ? (
        <View
          style={[styles.milestoneWrap, { bottom: Math.max(insets.bottom, 16) + 18 }]}
          pointerEvents="none"
        >
          <LiquidGlassSurface
            variant="regular"
            borderRadius={radii.pill}
            borderColor={colors.success}
            tintColor={colors.successTint}
            style={styles.milestonePill}
          >
            <Ionicons name="shield-checkmark" size={14} color={colors.success} />
            <Text style={styles.milestoneText}>{milestoneToast}</Text>
          </LiquidGlassSurface>
        </View>
      ) : null}

      <CollectionSheet
        key={lockSessionId}
        item={item}
        visible={collectionOpen}
        onClose={() => {
          setCollectionSession(null);
          scheduleHide();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xxl,
  },
  stateText: {
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  backFallbackBtn: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceElevated,
  },
  backFallbackText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  hudOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  hudBarWrap: {
    width: '100%',
  },
  hudBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    height: 48,
    gap: 4,
  },
  hudBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hudBtnPressed: {
    opacity: 0.65,
  },
  hudTitle: {
    flex: 1,
    color: colors.textPrimary,
    ...typography.subhead,
    fontWeight: '600',
    paddingHorizontal: 4,
  },
  shieldPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    height: 26,
    borderRadius: radii.pill,
    backgroundColor: colors.successTint,
  },
  shieldCount: {
    color: colors.success,
    ...typography.caption1,
    fontWeight: '700',
    ...tabularNums,
  },
  recallBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    height: 32,
  },
  recallText: {
    color: colors.textPrimary,
    ...typography.caption1,
    fontWeight: '600',
  },
  milestoneWrap: {
    position: 'absolute',
    alignSelf: 'center',
  },
  milestonePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.lg,
    height: 38,
  },
  milestoneText: {
    color: colors.textPrimary,
    ...typography.footnote,
    fontWeight: '600',
  },
});
