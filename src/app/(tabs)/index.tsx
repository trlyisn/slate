import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CollectionSheet } from '@/components/CollectionSheet';
import { FilterBar } from '@/components/FilterBar';
import { ProviderSwitcher } from '@/components/ProviderSwitcher';
import { VideoCard } from '@/components/VideoCard';
import { getDefaultProvider, getProvider } from '@/services/providers/registry';
import {
  getContentPreferenceLabel,
  getMediaKey,
  type MediaItem,
  type SortOption,
} from '@/services/providers/types';
import { useLibraryStore } from '@/store/useLibraryStore';
import { usePlayerCacheStore } from '@/store/usePlayerCacheStore';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { colors, MIN_TOUCH_TARGET, radii, spacing } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

export default function FeedScreen() {
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const activeProviderId = useSettingsStore((s) => s.activeProviderId);
  const setActiveProviderId = useSettingsStore((s) => s.setActiveProviderId);
  const layoutMode = useSettingsStore((s) => s.layoutMode);
  const toggleLayoutMode = useSettingsStore((s) => s.toggleLayoutMode);
  const incognitoMode = useSettingsStore((s) => s.incognitoMode);
  const toggleIncognitoMode = useSettingsStore((s) => s.toggleIncognitoMode);
  const lockEnabled = useSettingsStore((s) => s.lockEnabled);
  const hdOnlyDefault = useSettingsStore((s) => s.hdOnlyDefault);
  const contentPreference = useSettingsStore((s) => s.contentPreference);
  const setContentPreference = useSettingsStore((s) => s.setContentPreference);

  const lockNow = useSecurityUiStore((s) => s.lockNow);
  const enterBossMode = useSecurityUiStore((s) => s.enterBossMode);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);

  const bookmarks = useLibraryStore((s) => s.bookmarks);
  const history = useLibraryStore((s) => s.history);
  const toggleBookmark = useLibraryStore((s) => s.toggleBookmark);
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

  const [sort, setSort] = useState<SortOption>('popular');
  const effectiveSort = provider.supportedSorts.includes(sort) ? sort : 'popular';
  const [hdState, setHdState] = useState<{ base: boolean; value: boolean }>({
    base: hdOnlyDefault,
    value: hdOnlyDefault,
  });
  const hdOnly = hdState.base === hdOnlyDefault ? hdState.value : hdOnlyDefault;
  const [activeTag, setActiveTag] = useState<string | null>(null);

  const [items, setItems] = useState<MediaItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [collectionState, setCollectionState] = useState<{
    item: MediaItem | null;
    session: number;
  }>({ item: null, session: -1 });
  const [loadedKey, setLoadedKey] = useState('');
  const requestIdRef = useRef(0);
  const flatListRef = useRef<FlatList<MediaItem>>(null);
  const brandTapRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });

  const fetchKey = `${provider.id}|${effectiveSort}|${hdOnly}|${contentPreference}|${activeTag ?? ''}`;
  const isRefreshingFilter = loadedKey !== '' && loadedKey !== fetchKey;

  const loadPage = useCallback(
    async (
      targetPage: number,
      mode: 'initial' | 'refresh' | 'append',
      opts?: {
        providerId?: string;
        sort?: SortOption;
        hdOnly?: boolean;
        tag?: string | null;
      },
    ) => {
      const reqId = ++requestIdRef.current;
      const targetProvider = opts?.providerId
        ? getProvider(opts.providerId) ?? getDefaultProvider()
        : provider;
      const targetSort = opts?.sort ?? effectiveSort;
      const targetHd = opts?.hdOnly ?? hdOnly;
      const targetTag = opts?.tag !== undefined ? opts.tag : activeTag;

      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      if (mode === 'append') setLoadingMore(true);
      setError(null);

      try {
        const result = await targetProvider.getFeed({
          page: targetPage,
          perPage: 30,
          sort: targetSort,
          hdOnly: targetHd,
          contentPreference,
          tag: targetTag ?? undefined,
        });
        if (reqId !== requestIdRef.current) return;

        setItems((prev) => {
          if (targetPage === 1) return result.items;
          const seen = new Set(prev.map((i) => getMediaKey(i.providerId, i.id)));
          const additions = result.items.filter(
            (i) => !seen.has(getMediaKey(i.providerId, i.id)),
          );
          return [...prev, ...additions];
        });
        setPage(result.page);
        setHasMore(result.hasMore);
        setLoadedKey(fetchKey);
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : 'Unable to load feed.');
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
          setLoadingMore(false);
        }
      }
    },
    [provider, effectiveSort, hdOnly, contentPreference, activeTag, fetchKey],
  );

  useEffect(() => {
    const reqId = ++requestIdRef.current;
    let cancelled = false;
    provider
      .getFeed({
        page: 1,
        perPage: 30,
        sort: effectiveSort,
        hdOnly,
        contentPreference,
        tag: activeTag ?? undefined,
      })
      .then((result) => {
        if (cancelled || reqId !== requestIdRef.current) return;
        setItems(result.items);
        setPage(result.page);
        setHasMore(result.hasMore);
        setError(null);
        setLoadedKey(fetchKey);
        flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
      })
      .catch((err) => {
        if (cancelled || reqId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : 'Unable to load feed.');
      })
      .finally(() => {
        if (!cancelled && reqId === requestIdRef.current) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [provider, effectiveSort, hdOnly, contentPreference, activeTag, fetchKey]);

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

  const handleProviderSelect = (providerId: string) => {
    setLoading(true);
    setError(null);
    setActiveTag(null);
    setActiveProviderId(providerId);
  };

  const handleSortChange = (nextSort: SortOption) => {
    if (nextSort === sort) return;
    setLoading(true);
    setError(null);
    setSort(nextSort);
  };

  const handleToggleHd = () => {
    setLoading(true);
    setError(null);
    setHdState({ base: hdOnlyDefault, value: !hdOnly });
  };

  const handleTagChange = (nextTag: string | null) => {
    setLoading(true);
    setError(null);
    setActiveTag(nextTag);
  };

  const handleBrandTap = () => {
    const now = Date.now();
    if (now - brandTapRef.current.lastAt > 900) {
      brandTapRef.current = { count: 1, lastAt: now };
      return;
    }
    const nextCount = brandTapRef.current.count + 1;
    if (nextCount >= 3) {
      brandTapRef.current = { count: 0, lastAt: 0 };
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      enterBossMode();
    } else {
      brandTapRef.current = { count: nextCount, lastAt: now };
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable onPress={handleBrandTap} accessibilityLabel="Slate">
            <Text style={styles.brand}>Slate</Text>
          </Pressable>
          <ProviderSwitcher
            activeProviderId={provider.id}
            onSelect={handleProviderSelect}
          />
        </View>
        <View style={styles.headerRight}>
          {lockEnabled ? (
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                lockNow();
              }}
              style={({ pressed }) => [styles.headerBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Lock app now"
            >
              <Ionicons name="lock-closed-outline" size={19} color={colors.textSecondary} />
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              toggleIncognitoMode();
            }}
            style={({ pressed }) => [
              styles.headerBtn,
              incognitoMode && styles.incognitoBtnActive,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={incognitoMode ? 'Disable incognito mode' : 'Enable incognito mode'}
          >
            <Ionicons
              name={incognitoMode ? 'eye-off' : 'eye-off-outline'}
              size={20}
              color={incognitoMode ? colors.incognito : colors.textSecondary}
            />
          </Pressable>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              toggleLayoutMode();
            }}
            style={({ pressed }) => [styles.headerBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={
              layoutMode === 'single' ? 'Switch to grid layout' : 'Switch to single column layout'
            }
          >
            <Ionicons
              name={layoutMode === 'single' ? 'grid-outline' : 'albums-outline'}
              size={20}
              color={colors.textSecondary}
            />
          </Pressable>
        </View>
      </View>

      {incognitoMode ? (
        <View style={styles.incognitoBanner}>
          <Ionicons name="eye-off" size={14} color={colors.incognito} />
          <Text style={styles.incognitoText}>Incognito active · history paused</Text>
        </View>
      ) : null}

      {contentPreference !== 'standard' ? (
        <View style={[styles.contentFilterBanner, { backgroundColor: accent.tint }]}>
          <View style={styles.contentFilterLeft}>
            <Ionicons name="funnel" size={13} color={accent.color} />
            <Text style={[styles.contentFilterText, { color: accent.color }]}>
              Filter: {getContentPreferenceLabel(contentPreference)}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setLoading(true);
              setError(null);
              setContentPreference('standard');
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Reset content filter to Straight"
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
        tags={provider.popularTags}
        activeTag={activeTag}
        onTagChange={handleTagChange}
      />

      {(loading && items.length === 0) || isRefreshingFilter ? (
        <View style={styles.center}>
          <ActivityIndicator size="small" color={colors.textSecondary} />
          <Text style={styles.stateText}>Loading feed…</Text>
        </View>
      ) : error && items.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={38} color={colors.textTertiary} />
          <Text style={styles.stateTitle}>Could not reach {provider.name}</Text>
          <Text style={styles.stateText}>{error}</Text>
          <Pressable
            style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}
            onPress={() => loadPage(1, 'initial')}
          >
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          key={layoutMode}
          data={items}
          numColumns={layoutMode === 'grid' ? 2 : 1}
          keyExtractor={(item) => getMediaKey(item.providerId, item.id)}
          columnWrapperStyle={layoutMode === 'grid' ? styles.gridRow : undefined}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + 84 },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadPage(1, 'refresh')}
              tintColor={colors.textSecondary}
            />
          }
          onEndReachedThreshold={0.45}
          onEndReached={() => {
            if (!loadingMore && !loading && !refreshing && hasMore && items.length > 0) {
              loadPage(page + 1, 'append');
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
              <Ionicons name="film-outline" size={36} color={colors.textTertiary} />
              <Text style={styles.stateText}>No videos found for these filters.</Text>
            </View>
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={colors.textSecondary} />
              </View>
            ) : undefined
          }
        />
      )}

      <CollectionSheet
        key={collectionState.session}
        item={collectionState.session === lockSessionId ? collectionState.item : null}
        visible={collectionState.item !== null && collectionState.session === lockSessionId}
        onClose={() => setCollectionState({ item: null, session: -1 })}
      />
    </View>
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
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  brand: {
    color: colors.textPrimary,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  headerBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  incognitoBtnActive: {
    backgroundColor: colors.incognitoTint,
    borderColor: colors.incognito,
  },
  incognitoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.xs,
    paddingVertical: 6,
    borderRadius: radii.sm,
    backgroundColor: colors.incognitoTint,
  },
  incognitoText: {
    color: colors.incognito,
    fontSize: 12,
    fontWeight: '600',
  },
  contentFilterBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: spacing.lg,
    marginBottom: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.sm,
    backgroundColor: 'rgba(10, 132, 255, 0.14)',
  },
  contentFilterLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  contentFilterText: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '600',
  },
  contentFilterReset: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '600',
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
    paddingHorizontal: spacing.xxl,
    gap: spacing.sm,
  },
  centerEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: spacing.sm,
  },
  stateTitle: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '600',
    marginTop: spacing.xs,
  },
  stateText: {
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  retryText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  footerLoader: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.75,
  },
});
