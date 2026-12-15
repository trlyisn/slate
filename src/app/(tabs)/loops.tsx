import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useIsFocused } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  type AppStateStatus,
  FlatList,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuroraSearchBar } from '@/components/AuroraSearchBar';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { LoopSlide } from '@/components/LoopSlide';
import { UnifiedContentFilterSheet } from '@/components/UnifiedContentFilterSheet';
import { getDisplayTag } from '@/services/privacy/kittenMode';
import {
  countUnifiedFilterCustomizations,
  matchesUnifiedLoopFilter,
  serializeUnifiedContentFilter,
} from '@/services/privacy/unifiedContentFilter';
import {
  fetchRedgifsLoops,
  LOOP_ORDER_OPTIONS,
  type LoopItem,
} from '@/services/providers/redgifs';
import { useLoopsStore } from '@/store/useLoopsStore';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import {
  colors,
  MIN_TOUCH_TARGET,
  radii,
  spacing,
  typography,
} from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

export default function LoopsScreen() {
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const dims = useWindowDimensions();
  const isFocused = useIsFocused();

  const isLocked = useSecurityUiStore((s) => s.isLocked);
  const bossModeActive = useSecurityUiStore((s) => s.bossModeActive);
  const gameDisguiseActive = useSecurityUiStore((s) => s.gameDisguiseActive);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);

  const incognitoMode = useSettingsStore((s) => s.incognitoMode);
  const kittenMode = useSettingsStore((s) => s.kittenMode);
  const mutedTags = useSettingsStore((s) => s.mutedTags);
  const contentFilter = useSettingsStore((s) => s.contentFilter);

  const favoriteLoops = useLoopsStore((s) => s.favoriteLoops);
  const recentLoopTags = useLoopsStore((s) => s.recentLoopTags);
  const muted = useLoopsStore((s) => s.muted);
  const hdQuality = useLoopsStore((s) => s.hdQuality);
  const contentFit = useLoopsStore((s) => s.contentFit);
  const order = useLoopsStore((s) => s.order);
  const pendingSearchTag = useLoopsStore((s) => s.pendingSearchTag);

  const toggleFavoriteLoop = useLoopsStore((s) => s.toggleFavoriteLoop);
  const toggleMuted = useLoopsStore((s) => s.toggleMuted);
  const toggleHdQuality = useLoopsStore((s) => s.toggleHdQuality);
  const toggleContentFit = useLoopsStore((s) => s.toggleContentFit);
  const setOrder = useLoopsStore((s) => s.setOrder);
  const addRecentLoopTag = useLoopsStore((s) => s.addRecentLoopTag);
  const clearRecentLoopTags = useLoopsStore((s) => s.clearRecentLoopTags);
  const setPendingSearchTag = useLoopsStore((s) => s.setPendingSearchTag);

  const [viewport, setViewport] = useState({ width: dims.width, height: dims.height });
  const [appState, setAppState] = useState<AppStateStatus>(
    (AppState.currentState as AppStateStatus | null | undefined) ?? 'active',
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [filterSession, setFilterSession] = useState<number | null>(null);

  const [loops, setLoops] = useState<LoopItem[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const requestIdRef = useRef(0);
  const flatListRef = useRef<FlatList<LoopItem>>(null);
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

  const filterModalOpen =
    filterSession !== null &&
    !isLocked &&
    !bossModeActive &&
    !gameDisguiseActive &&
    filterSession === lockSessionId;

  const favoriteIds = useMemo(
    () => new Set(favoriteLoops.map((item) => item.id)),
    [favoriteLoops],
  );

  // One-time migration: fold any legacy loop-only blocked tags into global Blocked Tags.
  useEffect(() => {
    const legacyBlocked = useLoopsStore.getState().filterPrefs.blockedTags;
    if (legacyBlocked.length > 0) {
      useSettingsStore.getState().mergeMutedTags(legacyBlocked);
      useLoopsStore.getState().clearBlockedTags();
    }
  }, []);

  const mutedKey = mutedTags.join(',');
  const filterKey = useMemo(
    () => serializeUnifiedContentFilter(contentFilter),
    [contentFilter],
  );
  const overrideCount = useMemo(
    () => countUnifiedFilterCustomizations(contentFilter, mutedTags.length),
    [contentFilter, mutedTags.length],
  );

  const contentFilterRef = useRef(contentFilter);
  const mutedTagsRef = useRef(mutedTags);
  useEffect(() => {
    contentFilterRef.current = contentFilter;
  }, [contentFilter]);
  useEffect(() => {
    mutedTagsRef.current = mutedTags;
  }, [mutedTags]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', setAppState);
    return () => sub.remove();
  }, []);

  const visibleLoops = useMemo(
    () => loops.filter((item) => matchesUnifiedLoopFilter(item, contentFilter, mutedTags)),
    [loops, contentFilter, mutedTags],
  );

  const fetchFirstPage = useCallback(() => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError(null);

    fetchRedgifsLoops({
      page: 0,
      count: 20,
      query: submittedQuery,
      order,
      unifiedContentFilter: contentFilterRef.current,
      globalMutedTags: mutedTagsRef.current,
    })
      .then((res) => {
        if (reqId !== requestIdRef.current) return;
        setLoops(res.items);
        setPage(res.page);
        setHasMore(res.hasMore);
        setActiveIndex(0);
        flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
      })
      .catch((err) => {
        if (reqId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : 'Unable to load loops.');
      })
      .finally(() => {
        if (reqId === requestIdRef.current) setLoading(false);
      });
  }, [submittedQuery, order]);

  useEffect(() => {
    const reqId = ++requestIdRef.current;
    let cancelled = false;
    const activeMuted = mutedKey ? mutedKey.split(',') : [];

    fetchRedgifsLoops({
      page: 0,
      count: 20,
      query: submittedQuery,
      order,
      unifiedContentFilter: contentFilterRef.current,
      globalMutedTags: activeMuted,
    })
      .then((res) => {
        if (cancelled || reqId !== requestIdRef.current) return;
        setLoops(res.items);
        setPage(res.page);
        setHasMore(res.hasMore);
        setError(null);
        setActiveIndex(0);
        flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
      })
      .catch((err) => {
        if (cancelled || reqId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : 'Unable to load loops.');
      })
      .finally(() => {
        if (!cancelled && reqId === requestIdRef.current) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [submittedQuery, order, filterKey, mutedKey]);

  const loadNextPage = useCallback(() => {
    if (loading || loadingMore || !hasMore || loops.length === 0) return;
    const reqId = ++requestIdRef.current;
    setLoadingMore(true);

    fetchRedgifsLoops({
      page: page + 1,
      count: 20,
      query: submittedQuery,
      order,
      unifiedContentFilter: contentFilterRef.current,
      globalMutedTags: mutedTagsRef.current,
    })
      .then((res) => {
        if (reqId !== requestIdRef.current) return;
        setLoops((prev) => {
          const seen = new Set(prev.map((item) => item.id));
          return [...prev, ...res.items.filter((item) => !seen.has(item.id))];
        });
        setPage(res.page);
        setHasMore(res.hasMore);
      })
      .catch(() => {
        // Keep existing playback smooth on transient append failures
      })
      .finally(() => {
        if (reqId === requestIdRef.current) setLoadingMore(false);
      });
  }, [loading, loadingMore, hasMore, loops.length, page, submittedQuery, order]);

  useEffect(() => {
    if (!pendingSearchTag) return;
    let cancelled = false;
    const tag = pendingSearchTag.trim();
    setPendingSearchTag(null);
    if (!tag) return;

    Promise.resolve().then(() => {
      if (cancelled) return;
      setInputText(kittenMode ? getDisplayTag(tag, true) : tag);
      addRecentLoopTag(tag, incognitoMode);
      setSearchOpen(false);
      setError(null);
      setLoading(true);
      setSubmittedQuery(tag);
    });

    return () => {
      cancelled = true;
    };
  }, [pendingSearchTag, setPendingSearchTag, kittenMode, addRecentLoopTag, incognitoMode]);

  const handleSubmitSearch = (raw?: string) => {
    const query = (raw ?? inputText).trim();
    Keyboard.dismiss();
    setSearchOpen(false);
    if (query) {
      addRecentLoopTag(query, incognitoMode);
    }
    setInputText(raw !== undefined && kittenMode && query ? getDisplayTag(query, true) : query);
    if (query === submittedQuery) {
      fetchFirstPage();
    } else {
      setLoading(true);
      setError(null);
      setSubmittedQuery(query);
    }
  };

  const handleClearQuery = () => {
    setInputText('');
    setSearchOpen(false);
    if (submittedQuery !== '') {
      setLoading(true);
      setError(null);
      setSubmittedQuery('');
    }
  };

  const handleSelectTag = useCallback(
    (tag: string) => {
      const trimmed = tag.trim();
      if (!trimmed) return;
      setInputText(kittenMode ? getDisplayTag(trimmed, true) : trimmed);
      addRecentLoopTag(trimmed, incognitoMode);
      setSearchOpen(false);
      setLoading(true);
      setError(null);
      setSubmittedQuery(trimmed);
    },
    [kittenMode, addRecentLoopTag, incognitoMode],
  );

  const safeIndex = Math.max(0, Math.min(activeIndex, Math.max(0, visibleLoops.length - 1)));
  const playbackAllowed =
    isFocused &&
    appState === 'active' &&
    !isLocked &&
    !bossModeActive &&
    !gameDisguiseActive &&
    !filterModalOpen &&
    !searchOpen;

  // Keep tags cleanly above the floating bottom pill tab bar
  const bottomTagOffset = Math.max(insets.bottom, spacing.md) + 78;
  const showRecentRow = !incognitoMode && !kittenMode && recentLoopTags.length > 0;

  return (
    <View
      style={styles.container}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width > 0 && height > 0) {
          setViewport((prev) =>
            prev.width === width && prev.height === height ? prev : { width, height },
          );
        }
      }}
    >
      {loading && visibleLoops.length === 0 ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={accent.color} />
          <Text style={styles.stateSub}>
            {kittenMode ? 'Loading cozy loops…' : 'Loading loops…'}
          </Text>
        </View>
      ) : error && visibleLoops.length === 0 ? (
        <View style={styles.centerState}>
          <Ionicons name="cloud-offline-outline" size={38} color={accent.color} />
          <Text style={styles.stateTitle}>
            {kittenMode ? 'Could not reach PurrSnaps' : 'Could not load RedGIFs Loops'}
          </Text>
          <Text style={styles.stateSub}>{error}</Text>
          <Pressable
            onPress={fetchFirstPage}
            style={({ pressed }) => [
              styles.actionBtn,
              { backgroundColor: accent.color },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.actionBtnText, { color: accent.onAccent }]}>Retry</Text>
          </Pressable>
        </View>
      ) : visibleLoops.length === 0 ? (
        <View style={styles.centerState}>
          <Ionicons name="infinite-outline" size={40} color={colors.textTertiary} />
          <Text style={styles.stateTitle}>No loops matched</Text>
          <Text style={styles.stateSub}>
            {submittedQuery
              ? `No clips matched “${kittenMode ? getDisplayTag(submittedQuery, true) : submittedQuery}” under your current Content Filter.`
              : 'All loaded clips were filtered out. Adjust your Content Filter to see more.'}
          </Text>
          <View style={styles.emptyActions}>
            {submittedQuery ? (
              <Pressable
                onPress={handleClearQuery}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  { borderColor: accent.borderStrong },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.secondaryBtnText, { color: accent.color }]}>
                  Clear Tag
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => setFilterSession(lockSessionId)}
              style={({ pressed }) => [
                styles.actionBtn,
                { backgroundColor: accent.color },
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.actionBtnText, { color: accent.onAccent }]}>
                Open Filter
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={visibleLoops}
          keyExtractor={(item) => item.id}
          pagingEnabled
          snapToAlignment="start"
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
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
          onEndReachedThreshold={0.6}
          onEndReached={loadNextPage}
          renderItem={({ item, index }) => (
            <LoopSlide
              item={item}
              width={viewport.width}
              height={viewport.height}
              isActive={playbackAllowed && index === safeIndex}
              isNearActive={Math.abs(index - safeIndex) <= 1}
              activeSessionKey={`feed_${item.id}_${safeIndex}`}
              muted={muted}
              hdQuality={hdQuality}
              contentFit={contentFit}
              bookmarked={favoriteIds.has(item.id)}
              bottomOffset={bottomTagOffset}
              onToggleMute={toggleMuted}
              onToggleBookmark={toggleFavoriteLoop}
              onToggleQuality={toggleHdQuality}
              onToggleContentFit={toggleContentFit}
              onSelectTag={handleSelectTag}
            />
          )}
        />
      )}

      {/* Top Floating Glass HUD */}
      <View
        pointerEvents="box-none"
        style={[
          styles.topHud,
          {
            paddingTop: Math.max(insets.top, 10) + spacing.xs,
          },
        ]}
      >
        {searchOpen ? (
          <View style={styles.searchOverlay}>
            <View style={styles.searchRow}>
              <View style={styles.searchInputWrap}>
                <AuroraSearchBar
                  value={inputText}
                  onChangeText={setInputText}
                  onSubmit={() => handleSubmitSearch()}
                  onClear={() => setInputText('')}
                  placeholder={
                    kittenMode
                      ? 'Search cozy tags…'
                      : 'Search tags (e.g. blonde, tattoo)…'
                  }
                />
              </View>
              <Pressable
                onPress={() => {
                  Keyboard.dismiss();
                  setSearchOpen(false);
                }}
                style={styles.cancelBtn}
              >
                <Text style={[styles.cancelText, { color: accent.color }]}>Cancel</Text>
              </Pressable>
            </View>

            {showRecentRow ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.recentRow}
              >
                {recentLoopTags.map((tag) => (
                  <Pressable
                    key={tag}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      handleSubmitSearch(tag);
                    }}
                    style={({ pressed }) => [styles.recentChip, pressed && styles.pressed]}
                  >
                    <Text style={styles.recentChipText}>#{tag}</Text>
                  </Pressable>
                ))}
                <Pressable onPress={clearRecentLoopTags} style={styles.clearChip}>
                  <Text style={[styles.clearChipText, { color: accent.color }]}>Clear</Text>
                </Pressable>
              </ScrollView>
            ) : null}
          </View>
        ) : (
          <View style={styles.topRow} pointerEvents="box-none">
            <View style={styles.leftCluster}>
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  setSearchOpen(true);
                }}
                hitSlop={4}
                style={({ pressed }) => pressed && styles.pressed}
                accessibilityRole="button"
                accessibilityLabel="Search loop tags"
              >
                <LiquidGlassSurface
                  variant="clear"
                  borderRadius={radii.pill}
                  style={styles.iconPill}
                >
                  <Ionicons name="search" size={18} color={colors.textPrimary} />
                </LiquidGlassSurface>
              </Pressable>

              {submittedQuery ? (
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    handleClearQuery();
                  }}
                  style={({ pressed }) => pressed && styles.pressed}
                  accessibilityRole="button"
                  accessibilityLabel={`Clear tag filter ${submittedQuery}`}
                >
                  <LiquidGlassSurface
                    variant="clear"
                    borderRadius={radii.pill}
                    tintColor={accent.tintStrong}
                    borderColor={accent.borderStrong}
                    style={styles.activeTagPill}
                  >
                    <Text style={styles.activeTagText} numberOfLines={1}>
                      #{kittenMode ? getDisplayTag(submittedQuery, true) : submittedQuery}
                    </Text>
                    <Ionicons name="close" size={13} color={colors.textPrimary} />
                  </LiquidGlassSurface>
                </Pressable>
              ) : null}
            </View>

            {!submittedQuery ? (
              <LiquidGlassSurface
                variant="clear"
                borderRadius={radii.pill}
                style={styles.orderPill}
              >
                {LOOP_ORDER_OPTIONS.map((opt) => {
                  const active = order === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => {
                        if (opt.key === order) return;
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                        setLoading(true);
                        setError(null);
                        setOrder(opt.key);
                      }}
                      style={[
                        styles.orderBtn,
                        active && {
                          backgroundColor: accent.tintStrong,
                          borderColor: accent.borderStrong,
                          borderWidth: StyleSheet.hairlineWidth,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.orderText,
                          active && styles.orderTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </LiquidGlassSurface>
            ) : null}

            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                setFilterSession(lockSessionId);
              }}
              hitSlop={4}
              style={({ pressed }) => pressed && styles.pressed}
              accessibilityRole="button"
              accessibilityLabel="Open loop content filter"
            >
              <LiquidGlassSurface
                variant="clear"
                borderRadius={radii.pill}
                borderColor={overrideCount > 0 ? accent.borderStrong : undefined}
                style={styles.iconPill}
              >
                <Ionicons
                  name="options-outline"
                  size={18}
                  color={overrideCount > 0 ? accent.color : colors.textPrimary}
                />
                {overrideCount > 0 ? (
                  <View style={[styles.overrideDot, { backgroundColor: accent.color }]} />
                ) : null}
              </LiquidGlassSurface>
            </Pressable>
          </View>
        )}
      </View>

      <UnifiedContentFilterSheet
        visible={filterModalOpen}
        openedSession={filterSession ?? -1}
        onClose={() => setFilterSession(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  centerState: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.sm,
  },
  stateTitle: {
    color: colors.textPrimary,
    ...typography.headline,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  stateSub: {
    color: colors.textSecondary,
    ...typography.subhead,
    textAlign: 'center',
  },
  emptyActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  actionBtn: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.xl,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radii.pill,
    justifyContent: 'center',
  },
  actionBtnText: {
    ...typography.subhead,
    fontWeight: '600',
  },
  secondaryBtn: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
  secondaryBtnText: {
    ...typography.subhead,
    fontWeight: '600',
  },
  topHud: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.md,
    zIndex: 20,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  leftCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexShrink: 1,
  },
  iconPill: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overrideDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  activeTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    maxWidth: 170,
    paddingHorizontal: spacing.md,
  },
  activeTagText: {
    color: colors.textPrimary,
    ...typography.footnote,
    fontWeight: '700',
    flexShrink: 1,
  },
  orderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 3,
    gap: 2,
  },
  orderBtn: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderText: {
    color: colors.textSecondary,
    ...typography.caption1,
    fontWeight: '600',
  },
  orderTextActive: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  searchOverlay: {
    gap: spacing.xs,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchInputWrap: {
    flex: 1,
  },
  cancelBtn: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.xs,
    justifyContent: 'center',
  },
  cancelText: {
    ...typography.subhead,
    fontWeight: '600',
  },
  recentRow: {
    gap: spacing.xs,
    paddingVertical: 2,
  },
  recentChip: {
    height: 30,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.durationPillBg,
    borderWidth: 1,
    borderColor: colors.durationPillBorder,
    justifyContent: 'center',
  },
  recentChipText: {
    color: colors.textPrimary,
    ...typography.caption1,
    fontWeight: '600',
  },
  clearChip: {
    height: 30,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  clearChipText: {
    ...typography.caption1,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.72,
  },
});
