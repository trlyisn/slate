import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Keyboard,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuroraBackground } from '@/components/AuroraBackground';
import { AuroraSearchBar } from '@/components/AuroraSearchBar';
import { AuroraSkeleton } from '@/components/AuroraSkeleton';
import { CollectionSheet } from '@/components/CollectionSheet';
import { FilterBar } from '@/components/FilterBar';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { MatrixRainOverlay } from '@/components/MatrixRainOverlay';
import { ProviderSwitcher } from '@/components/ProviderSwitcher';
import { ScrollToTopButton } from '@/components/ScrollToTopButton';
import { UnifiedContentFilterSheet } from '@/components/UnifiedContentFilterSheet';
import { VideoCard } from '@/components/VideoCard';
import { detectSearchEasterEgg } from '@/services/easterEggs/searchTricks';
import {
  getDisplayProviderName,
  getDisplayTag,
} from '@/services/privacy/kittenMode';
import {
  deriveVideoContentPreference,
  filterUnifiedVideos,
  getUnifiedFilterSummary,
  isDefaultUnifiedContentFilter,
  serializeUnifiedContentFilter,
} from '@/services/privacy/unifiedContentFilter';
import { getDefaultProvider, getProvider } from '@/services/providers/registry';
import {
  getMediaKey,
  type MediaItem,
  type SortOption,
} from '@/services/providers/types';
import { useLibraryStore } from '@/store/useLibraryStore';
import { usePlayerCacheStore } from '@/store/usePlayerCacheStore';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import {
  colors,
  MIN_TOUCH_TARGET,
  radii,
  spacing,
  TAB_BAR_CLEARANCE,
  typography,
} from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const activeProviderId = useSettingsStore((s) => s.activeProviderId);
  const setActiveProviderId = useSettingsStore((s) => s.setActiveProviderId);
  const layoutMode = useSettingsStore((s) => s.layoutMode);
  const toggleLayoutMode = useSettingsStore((s) => s.toggleLayoutMode);
  const incognitoMode = useSettingsStore((s) => s.incognitoMode);
  const kittenMode = useSettingsStore((s) => s.kittenMode);
  const mutedTags = useSettingsStore((s) => s.mutedTags);
  const hdOnlyDefault = useSettingsStore((s) => s.hdOnlyDefault);
  const contentFilter = useSettingsStore((s) => s.contentFilter);
  const resetContentFilter = useSettingsStore((s) => s.resetContentFilter);
  const contentPreference = useMemo(
    () => deriveVideoContentPreference(contentFilter),
    [contentFilter],
  );
  const contentFilterKey = useMemo(
    () => serializeUnifiedContentFilter(contentFilter),
    [contentFilter],
  );

  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);

  const bookmarks = useLibraryStore((s) => s.bookmarks);
  const history = useLibraryStore((s) => s.history);
  const recentSearches = useLibraryStore((s) => s.recentSearches);
  const toggleBookmark = useLibraryStore((s) => s.toggleBookmark);
  const addRecentSearch = useLibraryStore((s) => s.addRecentSearch);
  const removeRecentSearch = useLibraryStore((s) => s.removeRecentSearch);
  const clearRecentSearches = useLibraryStore((s) => s.clearRecentSearches);
  const putCachedItem = usePlayerCacheStore((s) => s.put);

  const provider = useMemo(
    () => getProvider(activeProviderId) ?? getDefaultProvider(),
    [activeProviderId],
  );

  const bookmarkSet = useMemo(
    () => new Set(bookmarks.map((b) => getMediaKey(b.providerId, b.id))),
    [bookmarks],
  );

  const watchedSet = useMemo(
    () => new Set(history.map((h) => getMediaKey(h.item.providerId, h.item.id))),
    [history],
  );

  const [inputText, setInputText] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [submittedDisplayQuery, setSubmittedDisplayQuery] = useState('');
  const [sort, setSort] = useState<SortOption>('popular');
  const effectiveSort = provider.supportedSorts.includes(sort) ? sort : 'popular';
  const [hdState, setHdState] = useState<{ base: boolean; value: boolean }>({
    base: hdOnlyDefault,
    value: hdOnlyDefault,
  });
  const hdOnly = hdState.base === hdOnlyDefault ? hdState.value : hdOnlyDefault;

  const [items, setItems] = useState<MediaItem[]>([]);
  const visibleItems = useMemo(
    () => filterUnifiedVideos(items, contentFilter, mutedTags),
    [items, contentFilter, mutedTags],
  );
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [collectionState, setCollectionState] = useState<{
    item: MediaItem | null;
    session: number;
  }>({ item: null, session: -1 });
  const [filterSession, setFilterSession] = useState<number | null>(null);
  const [loadedKey, setLoadedKey] = useState('');
  const [showScrollTop, setShowScrollTop] = useState(false);

  const [matrixVisible, setMatrixVisible] = useState(false);
  const [easterToast, setEasterToast] = useState<string | null>(null);
  const [spinAnim] = useState(() => new Animated.Value(0));
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const requestIdRef = useRef(0);
  const flatListRef = useRef<FlatList<MediaItem>>(null);
  const searchKey = submittedQuery
    ? `${provider.id}|${submittedQuery}|${effectiveSort}|${hdOnly}|${contentFilterKey}`
    : '';
  const isRefreshingSearch = Boolean(submittedQuery) && (loading || loadedKey !== searchKey);

  const showToast = useCallback((message: string) => {
    setEasterToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setEasterToast(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const triggerEgg = useCallback(
    (query: string) => {
      const egg = detectSearchEasterEgg(query);
      if (!egg) return;
      if (egg === 'barrel-roll') {
        spinAnim.setValue(0);
        Animated.timing(spinAnim, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
        }).start();
        showToast('Did a barrel roll.');
      } else if (egg === 'matrix') {
        setMatrixVisible(true);
        showToast('Wake up, Neo…');
      } else if (egg === 'konami') {
        const pattern = [0, 120, 240, 380, 540];
        pattern.forEach((delay, idx) => {
          setTimeout(() => {
            Haptics.impactAsync(
              idx % 2 === 0
                ? Haptics.ImpactFeedbackStyle.Heavy
                : Haptics.ImpactFeedbackStyle.Light,
            ).catch(() => {});
          }, delay);
        });
        showToast('↑ ↑ ↓ ↓ ← → ← → B A · +30 Stealth');
      }
    },
    [spinAnim, showToast],
  );

  const runSearch = useCallback(
    async (
      query: string,
      targetPage: number,
      append: boolean,
      opts?: { sort?: SortOption; hdOnly?: boolean; providerId?: string },
    ) => {
      const trimmed = query.trim();
      if (!trimmed) return;

      const reqId = ++requestIdRef.current;
      const targetProvider = opts?.providerId
        ? getProvider(opts.providerId) ?? getDefaultProvider()
        : provider;
      const targetSort = opts?.sort ?? effectiveSort;
      const targetHd = opts?.hdOnly ?? hdOnly;
      const reqKey = `${targetProvider.id}|${trimmed}|${targetSort}|${targetHd}|${contentFilterKey}`;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);

      try {
        const result = await targetProvider.search({
          query: trimmed,
          page: targetPage,
          perPage: 30,
          sort: targetSort,
          hdOnly: targetHd,
          contentPreference,
        });
        if (reqId !== requestIdRef.current) return;

        setItems((prev) => {
          if (!append) return result.items;
          const seen = new Set(prev.map((i) => getMediaKey(i.providerId, i.id)));
          return [
            ...prev,
            ...result.items.filter((i) => !seen.has(getMediaKey(i.providerId, i.id))),
          ];
        });
        setPage(result.page);
        setHasMore(result.hasMore);
        setLoadedKey(reqKey);
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : 'Search failed.');
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [provider, effectiveSort, hdOnly, contentPreference, contentFilterKey],
  );

  useEffect(() => {
    if (!submittedQuery) return;
    const reqId = ++requestIdRef.current;
    let cancelled = false;

    provider
      .search({
        query: submittedQuery,
        page: 1,
        perPage: 30,
        sort: effectiveSort,
        hdOnly,
        contentPreference,
      })
      .then((result) => {
        if (cancelled || reqId !== requestIdRef.current) return;
        setItems(result.items);
        setPage(result.page);
        setHasMore(result.hasMore);
        setError(null);
        setLoadedKey(searchKey);
      })
      .catch((err) => {
        if (cancelled || reqId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : 'Search failed.');
      })
      .finally(() => {
        if (!cancelled && reqId === requestIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [submittedQuery, provider, effectiveSort, hdOnly, contentPreference, searchKey]);

  const handleSubmit = (raw?: string, displayOverride?: string) => {
    const query = (raw ?? inputText).trim();
    if (!query) return;
    const displayLabel = (displayOverride ?? query).trim();
    Keyboard.dismiss();
    triggerEgg(query);
    setInputText(displayLabel);
    setSubmittedDisplayQuery(displayLabel);
    addRecentSearch(query, incognitoMode);
    if (query === submittedQuery) {
      runSearch(query, 1, false);
    } else {
      setError(null);
      setSubmittedQuery(query);
    }
  };

  const handleSortChange = (nextSort: SortOption) => {
    if (nextSort === sort) return;
    setError(null);
    setSort(nextSort);
  };

  const handleToggleHd = () => {
    setError(null);
    setHdState({ base: hdOnlyDefault, value: !hdOnly });
  };

  const handleProviderSelect = (providerId: string) => {
    setError(null);
    setActiveProviderId(providerId);
  };

  const handleClear = () => {
    setInputText('');
    setSubmittedQuery('');
    setSubmittedDisplayQuery('');
    setItems([]);
    setError(null);
    setLoadedKey('');
    setShowScrollTop(false);
  };

  const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = e.nativeEvent.contentOffset.y > 480;
    setShowScrollTop((prev) => (prev === next ? prev : next));
  }, []);

  const handleScrollToTop = useCallback(() => {
    flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
    setShowScrollTop(false);
  }, []);

  const handleOpenItem = useCallback(
    (item: MediaItem) => {
      putCachedItem(item);
      router.push({
        pathname: '/player/[provider]/[id]',
        params: { provider: item.providerId, id: item.id },
      });
    },
    [putCachedItem],
  );

  const rotateDeg = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Animated.View
      style={[
        styles.container,
        { paddingTop: insets.top, transform: [{ rotate: rotateDeg }] },
      ]}
    >
      <AuroraBackground />
      <View style={styles.header}>
        <Text style={styles.title}>Search</Text>
        <View style={styles.headerRight}>
          <ProviderSwitcher
            activeProviderId={provider.id}
            onSelect={handleProviderSelect}
          />
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              toggleLayoutMode();
            }}
            style={({ pressed }) => pressed && styles.pressed}
            accessibilityLabel="Toggle layout"
          >
            <LiquidGlassSurface
              variant="regular"
              interactive
              borderRadius={radii.pill}
              style={styles.layoutBtn}
            >
              <Ionicons
                name={layoutMode === 'single' ? 'grid-outline' : 'albums-outline'}
                size={20}
                color={colors.textPrimary}
              />
            </LiquidGlassSurface>
          </Pressable>
        </View>
      </View>

      <View style={styles.searchBarWrap}>
        <AuroraSearchBar
          value={inputText}
          onChangeText={setInputText}
          onSubmit={() => handleSubmit()}
          onClear={handleClear}
          placeholder={`Search ${getDisplayProviderName(provider.id, provider.name, kittenMode)}…`}
        />
      </View>

      {!isDefaultUnifiedContentFilter(contentFilter) ? (
        <View
          style={[
            styles.contentFilterBanner,
            { backgroundColor: accent.tint, borderColor: accent.borderSubtle },
          ]}
        >
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setFilterSession(lockSessionId);
            }}
            style={styles.contentFilterLeft}
            accessibilityRole="button"
            accessibilityLabel="Open content filter"
          >
            <Ionicons name="funnel" size={13} color={accent.color} />
            <Text style={[styles.contentFilterText, { color: accent.color }]}>
              {getUnifiedFilterSummary(contentFilter, kittenMode)}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setError(null);
              resetContentFilter();
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Reset content filter"
          >
            <Text style={styles.contentFilterReset}>Reset</Text>
          </Pressable>
        </View>
      ) : null}

      <FilterBar
        supportedSorts={provider.supportedSorts}
        sort={effectiveSort}
        onSortChange={handleSortChange}
        hdOnly={hdOnly}
        onToggleHd={handleToggleHd}
      />

      {!submittedQuery ? (
        <ScrollView
          contentContainerStyle={[
            styles.preSearchContent,
            { paddingBottom: insets.bottom + TAB_BAR_CLEARANCE },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {kittenMode ? (
            <View
              style={[
                styles.kittenCard,
                {
                  backgroundColor: accent.tint,
                  borderColor: accent.borderSubtle,
                },
              ]}
            >
              <Ionicons name="paw" size={16} color={accent.color} />
              <Text style={[styles.kittenCardText, { color: accent.color }]}>
                Kitten Mode is on — recent searches are hidden.
              </Text>
            </View>
          ) : incognitoMode ? (
            <View style={styles.incognitoCard}>
              <Ionicons name="eye-off" size={16} color={colors.incognito} />
              <Text style={styles.incognitoCardText}>
                Incognito is on — recent searches are hidden and new queries won’t be saved.
              </Text>
            </View>
          ) : recentSearches.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Recent Searches</Text>
                <Pressable onPress={clearRecentSearches} hitSlop={8}>
                  <Text style={[styles.clearLink, { color: accent.color }]}>Clear</Text>
                </Pressable>
              </View>
              <View
                style={[
                  styles.recentList,
                  {
                    backgroundColor: accent.surfaceTint,
                    borderColor: accent.borderSubtle,
                  },
                ]}
              >
                {recentSearches.map((term, idx) => (
                  <View
                    key={term}
                    style={[
                      styles.recentRow,
                      idx < recentSearches.length - 1 && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: accent.borderSubtle,
                      },
                    ]}
                  >
                    <Pressable
                      style={styles.recentPress}
                      onPress={() => handleSubmit(term)}
                    >
                      <Ionicons name="time-outline" size={16} color={accent.color} />
                      <Text style={styles.recentTerm}>{term}</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => removeRecentSearch(term)}
                      hitSlop={10}
                      accessibilityLabel={`Remove ${term}`}
                    >
                      <Ionicons name="close" size={16} color={colors.textTertiary} />
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Popular Tags</Text>
            <View style={styles.tagsGrid}>
              {provider.popularTags.map((tag) => {
                const displayTag = getDisplayTag(tag, kittenMode);
                return (
                  <Pressable
                    key={tag}
                    style={({ pressed }) => [
                      styles.tagPill,
                      {
                        backgroundColor: accent.surfaceElevatedTint,
                        borderColor: accent.borderSubtle,
                      },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => handleSubmit(tag, kittenMode ? displayTag : tag)}
                  >
                    <Text style={styles.tagText}>
                      <Text style={{ color: accent.color }}>#</Text>
                      {displayTag}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </ScrollView>
      ) : error ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={34} color={accent.color} />
          <Text style={styles.stateText}>{error}</Text>
          <Pressable
            style={({ pressed }) => [
              styles.retryBtn,
              { backgroundColor: accent.color },
              pressed && styles.pressed,
            ]}
            onPress={() => runSearch(submittedQuery, 1, false)}
          >
            <Text style={[styles.retryText, { color: accent.onAccent }]}>Retry</Text>
          </Pressable>
        </View>
      ) : isRefreshingSearch ? (
        <AuroraSkeleton mode={layoutMode} />
      ) : (
        <FlatList
          ref={flatListRef}
          key={layoutMode}
          data={visibleItems}
          numColumns={layoutMode === 'grid' ? 2 : 1}
          keyExtractor={(item) => getMediaKey(item.providerId, item.id)}
          columnWrapperStyle={layoutMode === 'grid' ? styles.gridRow : undefined}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + TAB_BAR_CLEARANCE },
          ]}
          keyboardDismissMode="on-drag"
          scrollEventThrottle={32}
          onScroll={handleScroll}
          onEndReachedThreshold={0.45}
          onEndReached={() => {
            if (!loadingMore && !loading && hasMore && items.length > 0) {
              runSearch(submittedQuery, page + 1, true);
            }
          }}
          renderItem={({ item }) => {
            const key = getMediaKey(item.providerId, item.id);
            return (
              <VideoCard
                item={item}
                mode={layoutMode}
                bookmarked={bookmarkSet.has(key)}
                watched={watchedSet.has(key)}
                showProviderBadge={provider.id === 'all'}
                onPress={handleOpenItem}
                onToggleBookmark={toggleBookmark}
                onOpenCollections={(selected) =>
                  setCollectionState({ item: selected, session: lockSessionId })
                }
              />
            );
          }}
          ListEmptyComponent={
            <View style={styles.centerEmpty}>
              <Ionicons name="search-outline" size={34} color={colors.textTertiary} />
              <Text style={styles.stateText}>
                {items.length > 0 && visibleItems.length === 0
                  ? 'All matching videos were hidden by your Content Filter or Blocked Tags.'
                  : `No results for “${submittedDisplayQuery || submittedQuery}”`}
              </Text>
            </View>
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={accent.color} />
              </View>
            ) : undefined
          }
        />
      )}

      <ScrollToTopButton
        visible={Boolean(submittedQuery) && !error && !isRefreshingSearch && showScrollTop}
        onPress={handleScrollToTop}
      />

      <MatrixRainOverlay
        visible={matrixVisible}
        onFinished={() => setMatrixVisible(false)}
      />

      {easterToast ? (
        <View
          style={[styles.toastWrap, { bottom: insets.bottom + TAB_BAR_CLEARANCE }]}
          pointerEvents="none"
        >
          <LiquidGlassSurface
            variant="regular"
            borderRadius={radii.pill}
            borderColor={accent.borderStrong}
            style={styles.toastPill}
          >
            <Text style={styles.toastText}>{easterToast}</Text>
          </LiquidGlassSurface>
        </View>
      ) : null}

      <CollectionSheet
        key={collectionState.session}
        item={collectionState.session === lockSessionId ? collectionState.item : null}
        visible={collectionState.item !== null && collectionState.session === lockSessionId}
        onClose={() => setCollectionState({ item: null, session: -1 })}
      />

      <UnifiedContentFilterSheet
        visible={filterSession !== null}
        openedSession={filterSession ?? -1}
        onClose={() => setFilterSession(null)}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  title: {
    color: colors.textPrimary,
    ...typography.title1,
    fontWeight: '800',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  layoutBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBarWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
  },
  preSearchContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.xl,
  },
  incognitoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.incognitoTint,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(191, 90, 242, 0.35)',
  },
  incognitoCardText: {
    flex: 1,
    color: colors.incognito,
    ...typography.footnote,
  },
  kittenCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  kittenCardText: {
    flex: 1,
    ...typography.footnote,
    fontWeight: '500',
  },
  contentFilterBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: spacing.lg,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  contentFilterLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  contentFilterText: {
    ...typography.footnote,
    fontWeight: '600',
  },
  contentFilterReset: {
    color: colors.textPrimary,
    ...typography.footnote,
    fontWeight: '600',
  },
  section: {
    gap: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: colors.textSecondary,
    ...typography.footnote,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  clearLink: {
    ...typography.subhead,
    fontWeight: '600',
  },
  recentList: {
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  recentPress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  recentTerm: {
    color: colors.textPrimary,
    ...typography.subhead,
  },
  tagsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  tagPill: {
    paddingHorizontal: spacing.md + 2,
    paddingVertical: 9,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tagText: {
    color: colors.textPrimary,
    ...typography.subhead,
    fontWeight: '500',
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  gridRow: {
    gap: spacing.md,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xxl,
  },
  centerEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: spacing.sm,
  },
  stateText: {
    color: colors.textSecondary,
    ...typography.subhead,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.xl,
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  retryText: {
    ...typography.subhead,
    fontWeight: '600',
  },
  footerLoader: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.75,
  },
  toastWrap: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 600,
  },
  toastPill: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
  },
  toastText: {
    color: colors.textPrimary,
    ...typography.footnote,
    fontWeight: '600',
  },
});
