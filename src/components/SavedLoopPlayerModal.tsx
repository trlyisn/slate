import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  type AppStateStatus,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { LoopSlide } from '@/components/LoopSlide';
import {
  fetchRedgifsLoopById,
  type LoopItem,
} from '@/services/providers/redgifs';
import { useLoopsStore } from '@/store/useLoopsStore';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import {
  colors,
  MIN_TOUCH_TARGET,
  radii,
  spacing,
  tabularNums,
  typography,
} from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

interface SavedLoopPlayerModalProps {
  loops: LoopItem[];
  initialIndex: number;
  visible: boolean;
  openedSession: number;
  onClose: () => void;
  onSelectTag: (tag: string) => void;
}

export function SavedLoopPlayerModal({
  loops,
  initialIndex,
  visible,
  openedSession,
  onClose,
  onSelectTag,
}: SavedLoopPlayerModalProps) {
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const dims = useWindowDimensions();

  const isLocked = useSecurityUiStore((s) => s.isLocked);
  const bossModeActive = useSecurityUiStore((s) => s.bossModeActive);
  const gameDisguiseActive = useSecurityUiStore((s) => s.gameDisguiseActive);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);

  const favoriteLoops = useLoopsStore((s) => s.favoriteLoops);
  const muted = useLoopsStore((s) => s.muted);
  const hdQuality = useLoopsStore((s) => s.hdQuality);
  const contentFit = useLoopsStore((s) => s.contentFit);
  const toggleMuted = useLoopsStore((s) => s.toggleMuted);
  const toggleHdQuality = useLoopsStore((s) => s.toggleHdQuality);
  const toggleContentFit = useLoopsStore((s) => s.toggleContentFit);
  const toggleFavoriteLoop = useLoopsStore((s) => s.toggleFavoriteLoop);
  const updateLoopUrls = useLoopsStore((s) => s.updateLoopUrls);

  const modalVisible =
    visible &&
    loops.length > 0 &&
    !isLocked &&
    !bossModeActive &&
    !gameDisguiseActive &&
    openedSession === lockSessionId;

  const clampedInitial = Math.max(0, Math.min(initialIndex, Math.max(0, loops.length - 1)));
  const [viewport, setViewport] = useState({ width: dims.width, height: dims.height });
  const [activeIndex, setActiveIndex] = useState(clampedInitial);
  const [appState, setAppState] = useState<AppStateStatus>(
    (AppState.currentState as AppStateStatus | null | undefined) ?? 'active',
  );
  const [refreshedMap, setRefreshedMap] = useState<Record<string, LoopItem>>({});
  const [refreshingId, setRefreshingId] = useState<string | null>(null);

  const attemptedRefreshRef = useRef<Set<string>>(new Set());
  const [viewabilityConfig] = useState(() => ({ itemVisiblePercentThreshold: 80 }));
  const [onViewableItemsChanged] = useState(
    () =>
      ({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
        const top = viewableItems[0];
        if (top && typeof top.index === 'number') {
          setActiveIndex(top.index);
        }
      },
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', setAppState);
    return () => sub.remove();
  }, []);

  const favoriteIds = useMemo(
    () => new Set(favoriteLoops.map((l) => l.id)),
    [favoriteLoops],
  );

  const effectiveLoops = useMemo(
    () => loops.map((item) => refreshedMap[item.id] ?? item),
    [loops, refreshedMap],
  );

  const safeIndex = Math.max(0, Math.min(activeIndex, Math.max(0, effectiveLoops.length - 1)));
  const currentLoop = effectiveLoops[safeIndex];
  const playbackAllowed = modalVisible && appState === 'active';

  const refreshLoop = useCallback(
    async (item: LoopItem, force = false) => {
      if (!force && attemptedRefreshRef.current.has(item.id)) return;
      attemptedRefreshRef.current.add(item.id);
      setRefreshingId(item.id);
      const fresh = await fetchRedgifsLoopById(item.id);
      setRefreshingId((prev) => (prev === item.id ? null : prev));
      if (fresh) {
        setRefreshedMap((prev) => ({ ...prev, [item.id]: fresh }));
        updateLoopUrls(item.id, fresh);
      }
    },
    [updateLoopUrls],
  );

  const handlePlaybackError = useCallback(
    (item: LoopItem) => {
      refreshLoop(item, false);
    },
    [refreshLoop],
  );

  const handleTagPress = useCallback(
    (tag: string) => {
      onClose();
      onSelectTag(tag);
    },
    [onClose, onSelectTag],
  );

  if (!modalVisible || !currentLoop) return null;

  return (
    <Modal
      visible={modalVisible}
      transparent={false}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <StatusBar hidden />
      <GestureHandlerRootView
        style={styles.root}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          if (width > 0 && height > 0) {
            setViewport((prev) =>
              prev.width === width && prev.height === height ? prev : { width, height },
            );
          }
        }}
      >
        <FlatList
          data={effectiveLoops}
          keyExtractor={(item) => item.id}
          pagingEnabled
          snapToAlignment="start"
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          initialScrollIndex={clampedInitial}
          getItemLayout={(_, index) => ({
            length: viewport.height,
            offset: viewport.height * index,
            index,
          })}
          windowSize={3}
          maxToRenderPerBatch={2}
          removeClippedSubviews
          viewabilityConfig={viewabilityConfig}
          onViewableItemsChanged={onViewableItemsChanged}
          renderItem={({ item, index }) => (
            <LoopSlide
              item={item}
              width={viewport.width}
              height={viewport.height}
              isActive={playbackAllowed && index === safeIndex}
              isNearActive={Math.abs(index - safeIndex) <= 1}
              activeSessionKey={`saved_${item.id}_${safeIndex}`}
              muted={muted}
              hdQuality={hdQuality}
              contentFit={contentFit}
              bookmarked={favoriteIds.has(item.id)}
              bottomOffset={Math.max(insets.bottom, spacing.lg)}
              refreshingLink={refreshingId === item.id}
              onToggleMute={toggleMuted}
              onToggleBookmark={toggleFavoriteLoop}
              onToggleQuality={toggleHdQuality}
              onToggleContentFit={toggleContentFit}
              onSelectTag={handleTagPress}
              onPlaybackError={handlePlaybackError}
            />
          )}
        />

        <View
          pointerEvents="box-none"
          style={[
            styles.topBarWrap,
            {
              paddingTop: Math.max(insets.top, 12),
              paddingHorizontal: spacing.lg,
            },
          ]}
        >
          <LiquidGlassSurface
            variant="clear"
            borderRadius={radii.pill}
            style={styles.topBar}
          >
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                onClose();
              }}
              style={({ pressed }) => [styles.hudBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Close loop player"
            >
              <Ionicons name="close" size={22} color={colors.textPrimary} />
            </Pressable>

            <Text style={styles.indexText}>
              {safeIndex + 1} / {effectiveLoops.length}
            </Text>

            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                refreshLoop(currentLoop, true);
              }}
              style={({ pressed }) => [styles.hudBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Refresh video link"
            >
              <Ionicons
                name="refresh"
                size={19}
                color={refreshingId === currentLoop.id ? accent.color : colors.textPrimary}
              />
            </Pressable>
          </LiquidGlassSurface>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  topBarWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  indexText: {
    color: colors.textPrimary,
    ...typography.subhead,
    fontWeight: '600',
    ...tabularNums,
  },
  pressed: {
    opacity: 0.72,
  },
});
