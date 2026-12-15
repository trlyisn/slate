import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuroraBackground } from '@/components/AuroraBackground';
import { AuroraSearchBar } from '@/components/AuroraSearchBar';
import { AuroraSkeleton } from '@/components/AuroraSkeleton';
import { FullscreenPhotoViewer } from '@/components/FullscreenPhotoViewer';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { PhotoProviderSwitcher } from '@/components/PhotoProviderSwitcher';
import { PhotoTile } from '@/components/PhotoTile';
import { ScrollToTopButton } from '@/components/ScrollToTopButton';
import { UnifiedContentFilterSheet } from '@/components/UnifiedContentFilterSheet';
import {
  getDisplayProviderName,
  getDisplayTag,
} from '@/services/privacy/kittenMode';
import {
  getUnifiedFilterPillLabel,
  isDefaultUnifiedContentFilter,
  isUnifiedTagSafe,
  matchesUnifiedPhotoFilter,
  serializeUnifiedContentFilter,
} from '@/services/privacy/unifiedContentFilter';
import {
  fetchPhotosByProvider,
  getPhotoProviderMeta,
} from '@/services/providers/photoRegistry';
import {
  getPhotoKey,
  type PhotoItem,
  type PhotoProviderId,
  type PhotoSourceId,
} from '@/services/providers/photoTypes';
import { resolveRealbooruFullImage } from '@/services/providers/realbooru';
import {
  fetchRedgifsTrendingTags,
  REDGIFS_MEDIA_FILTER_OPTIONS,
  REDGIFS_ORDER_OPTIONS,
} from '@/services/providers/redgifs';
import { usePhotosStore } from '@/store/usePhotosStore';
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
import { pickRandomIndex } from '@/utils/libraryFilters';

export default function PhotosScreen() {
  const insets = useSafeAreaInsets();
  const accent = useAccent();

  const incognitoMode = useSettingsStore((s) => s.incognitoMode);
  const kittenMode = useSettingsStore((s) => s.kittenMode);
  const mutedTags = useSettingsStore((s) => s.mutedTags);
  const contentFilter = useSettingsStore((s) => s.contentFilter);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);
  const mutedKey = mutedTags.join(',');
  const filterKey = useMemo(
    () => serializeUnifiedContentFilter(contentFilter),
    [contentFilter],
  );

  const favoritePhotos = usePhotosStore((s) => s.favoritePhotos);
  const recentPhotoTags = usePhotosStore((s) => s.recentPhotoTags);
  const gridColumns = usePhotosStore((s) => s.gridColumns);
  const activePhotoProvider = usePhotosStore((s) => s.activePhotoProvider);
  const redgifsOrder = usePhotosStore((s) => s.redgifsOrder);
  const redgifsMediaFilter = usePhotosStore((s) => s.redgifsMediaFilter);
  const pendingSearchTag = usePhotosStore((s) => s.pendingSearchTag);
  const pendingSearchSource = usePhotosStore((s) => s.pendingSearchSource);
  const toggleFavoritePhoto = usePhotosStore((s) => s.toggleFavoritePhoto);
  const updatePhotoImageUrl = usePhotosStore((s) => s.updatePhotoImageUrl);
  const addRecentPhotoTag = usePhotosStore((s) => s.addRecentPhotoTag);
  const clearRecentPhotoTags = usePhotosStore((s) => s.clearRecentPhotoTags);
  const toggleGridColumns = usePhotosStore((s) => s.toggleGridColumns);
  const setActivePhotoProvider = usePhotosStore((s) => s.setActivePhotoProvider);
  const setRedgifsOrder = usePhotosStore((s) => s.setRedgifsOrder);
  const setRedgifsMediaFilter = usePhotosStore((s) => s.setRedgifsMediaFilter);
  const setPendingSearchTag = usePhotosStore((s) => s.setPendingSearchTag);

  const favoriteIds = useMemo(
    () => new Set(favoritePhotos.map((p) => p.id)),
    [favoritePhotos],
  );

  const [inputText, setInputText] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [trendingTags, setTrendingTags] = useState<string[]>([]);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [quickToast, setQuickToast] = useState<{ text: string; added: boolean } | null>(null);

  const [viewerState, setViewerState] = useState<{
    index: number;
    session: number;
    token: number;
  } | null>(null);
  const [filterSession, setFilterSession] = useState<number | null>(null);

  const requestIdRef = useRef(0);
  const flatListRef = useRef<FlatList<PhotoItem>>(null);
  const mutedTagsRef = useRef(mutedTags);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    mutedTagsRef.current = mutedTags;
  }, [mutedTags]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const usesRedgifs = activePhotoProvider !== 'realbooru';
  const queryKey = `${activePhotoProvider}|${submittedQuery}|${mutedKey}|${redgifsOrder}|${redgifsMediaFilter}|${filterKey}`;
  const isRefreshingQuery = loadedKey !== null && loadedKey !== queryKey;

  const visiblePhotos = useMemo(
    () =>
      photos.filter((photo) =>
        matchesUnifiedPhotoFilter(photo, contentFilter, mutedTags),
      ),
    [photos, contentFilter, mutedTags],
  );

  const safeTrendingTags = useMemo(
    () =>
      trendingTags.filter((tag) =>
        isUnifiedTagSafe(tag, contentFilter, mutedTags),
      ),
    [trendingTags, contentFilter, mutedTags],
  );

  useEffect(() => {
    if (!usesRedgifs) return;
    let cancelled = false;
    fetchRedgifsTrendingTags().then((tags) => {
      if (!cancelled && tags.length > 0) {
        setTrendingTags(tags);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [usesRedgifs]);

  const loadPage = useCallback(
    async (
      targetPage: number,
      mode: 'initial' | 'refresh' | 'append',
      queryOverride?: string,
    ) => {
      const reqId = ++requestIdRef.current;
      const targetQuery = queryOverride !== undefined ? queryOverride : submittedQuery;
      const targetMuted = mutedTagsRef.current;
      const reqKey = `${activePhotoProvider}|${targetQuery}|${targetMuted.join(',')}|${redgifsOrder}|${redgifsMediaFilter}|${filterKey}`;

      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      if (mode === 'append') setLoadingMore(true);
      setError(null);

      try {
        const result = await fetchPhotosByProvider(activePhotoProvider, {
          page: targetPage,
          limit: 30,
          tags: targetQuery,
          mutedTags: targetMuted,
          order: redgifsOrder,
          mediaFilter: redgifsMediaFilter,
          unifiedContentFilter: contentFilter,
        });
        if (reqId !== requestIdRef.current) return;

        setPhotos((prev) => {
          if (targetPage === 0) return result.items;
          const seen = new Set(prev.map((p) => getPhotoKey(p.source, p.id)));
          return [
            ...prev,
            ...result.items.filter((p) => !seen.has(getPhotoKey(p.source, p.id))),
          ];
        });
        setPage(result.page);
        setHasMore(result.hasMore);
        setLoadedKey(reqKey);
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : 'Unable to load photos.');
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
          setLoadingMore(false);
        }
      }
    },
    [
      activePhotoProvider,
      submittedQuery,
      redgifsOrder,
      redgifsMediaFilter,
      contentFilter,
      filterKey,
    ],
  );

  // Initial, provider, tag, order, media-filter, content-preference, and muted-tag fetch
  useEffect(() => {
    const reqId = ++requestIdRef.current;
    let cancelled = false;
    const activeMuted = mutedKey ? mutedKey.split(',') : [];

    fetchPhotosByProvider(activePhotoProvider, {
      page: 0,
      limit: 30,
      tags: submittedQuery,
      mutedTags: activeMuted,
      order: redgifsOrder,
      mediaFilter: redgifsMediaFilter,
      unifiedContentFilter: contentFilter,
    })
      .then((result) => {
        if (cancelled || reqId !== requestIdRef.current) return;
        setPhotos(result.items);
        setPage(result.page);
        setHasMore(result.hasMore);
        setError(null);
        setLoadedKey(queryKey);
        setShowScrollTop(false);
        flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
      })
      .catch((err) => {
        if (cancelled || reqId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : 'Unable to load photos.');
      })
      .finally(() => {
        if (!cancelled && reqId === requestIdRef.current) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    activePhotoProvider,
    submittedQuery,
    mutedKey,
    redgifsOrder,
    redgifsMediaFilter,
    contentFilter,
    filterKey,
    queryKey,
  ]);

  // Consume tag search jumped from Library's fullscreen photo viewer
  useEffect(() => {
    if (!pendingSearchTag) return;
    let cancelled = false;
    const tag = pendingSearchTag.trim();
    const targetSource = pendingSearchSource;
    setPendingSearchTag(null, null);
    if (!tag) return;

    Promise.resolve().then(() => {
      if (cancelled) return;
      if (
        targetSource &&
        activePhotoProvider !== 'all' &&
        activePhotoProvider !== targetSource
      ) {
        setActivePhotoProvider(targetSource);
      }
      setInputText(kittenMode ? getDisplayTag(tag, true) : tag);
      addRecentPhotoTag(tag, incognitoMode);
      setError(null);
      setSubmittedQuery(tag);
    });

    return () => {
      cancelled = true;
    };
  }, [
    pendingSearchTag,
    pendingSearchSource,
    activePhotoProvider,
    setActivePhotoProvider,
    setPendingSearchTag,
    kittenMode,
    addRecentPhotoTag,
    incognitoMode,
  ]);

  const handleSubmit = (raw?: string) => {
    const query = (raw ?? inputText).trim();
    Keyboard.dismiss();
    if (query) {
      addRecentPhotoTag(query, incognitoMode);
    }
    setInputText(raw !== undefined && kittenMode && query ? getDisplayTag(query, true) : query);
    if (query === submittedQuery) {
      loadPage(0, 'refresh', query);
    } else {
      setError(null);
      setSubmittedQuery(query);
    }
  };

  const handleClear = () => {
    setInputText('');
    if (submittedQuery !== '') {
      setError(null);
      setSubmittedQuery('');
    }
  };

  const handleOpenPhoto = useCallback(
    (photo: PhotoItem) => {
      const targetKey = getPhotoKey(photo.source, photo.id);
      const idx = visiblePhotos.findIndex((p) => getPhotoKey(p.source, p.id) === targetKey);
      if (idx === -1) return;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      setViewerState({ index: idx, session: lockSessionId, token: Date.now() });
    },
    [visiblePhotos, lockSessionId],
  );

  const handleSurpriseMe = useCallback(() => {
    if (visiblePhotos.length === 0) return;
    const idx = pickRandomIndex(visiblePhotos.length);
    if (idx === -1) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setViewerState({ index: idx, session: lockSessionId, token: Date.now() });
  }, [visiblePhotos.length, lockSessionId]);

  const handleSelectViewerTag = useCallback(
    (tag: string, source?: PhotoSourceId) => {
      const trimmed = tag.trim();
      if (!trimmed) return;
      if (source && activePhotoProvider !== 'all' && activePhotoProvider !== source) {
        setActivePhotoProvider(source);
      }
      setInputText(kittenMode ? getDisplayTag(trimmed, true) : trimmed);
      addRecentPhotoTag(trimmed, incognitoMode);
      setError(null);
      setSubmittedQuery(trimmed);
    },
    [activePhotoProvider, setActivePhotoProvider, kittenMode, addRecentPhotoTag, incognitoMode],
  );

  const handleQuickFavorite = useCallback(
    (photo: PhotoItem) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      const added = toggleFavoritePhoto(photo);
      if (added && photo.source === 'realbooru' && !photo.imageUrl.includes('/images/')) {
        resolveRealbooruFullImage(photo.id).then((resolved) => {
          if (resolved) updatePhotoImageUrl(photo.id, resolved);
        });
      }
      setQuickToast({
        text: added ? 'Saved photo to Library' : 'Removed from Saved',
        added,
      });
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setQuickToast(null), 1800);
    },
    [toggleFavoritePhoto, updatePhotoImageUrl],
  );

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const next = e.nativeEvent.contentOffset.y > 480;
      setShowScrollTop((prev) => (prev === next ? prev : next));
    },
    [],
  );

  const handleScrollToTop = useCallback(() => {
    flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
    setShowScrollTop(false);
  }, []);

  const handleProviderSelect = useCallback(
    (next: PhotoProviderId) => {
      if (next === activePhotoProvider) return;
      setError(null);
      setLoading(true);
      setActivePhotoProvider(next);
    },
    [activePhotoProvider, setActivePhotoProvider],
  );

  const activeProviderMeta = getPhotoProviderMeta(activePhotoProvider);
  const activeProviderDisplayName = getDisplayProviderName(
    activePhotoProvider === 'all' ? 'all-photos' : activePhotoProvider,
    activeProviderMeta.name,
    kittenMode,
  );
  const showRecentRow = !incognitoMode && !kittenMode && recentPhotoTags.length > 0;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <AuroraBackground />

      <View style={styles.header}>
        <Text style={styles.title}>Photos</Text>
        <View style={styles.headerActions}>
          {visiblePhotos.length > 0 ? (
            <Pressable
              onPress={handleSurpriseMe}
              hitSlop={4}
              style={({ pressed }) => pressed && styles.pressed}
              accessibilityRole="button"
              accessibilityLabel="Surprise me random photo"
            >
              <LiquidGlassSurface
                variant="regular"
                interactive
                borderRadius={radii.pill}
                style={styles.headerBtn}
              >
                <Ionicons name="shuffle-outline" size={18} color={colors.textPrimary} />
              </LiquidGlassSurface>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              toggleGridColumns();
            }}
            hitSlop={4}
            style={({ pressed }) => pressed && styles.pressed}
            accessibilityRole="button"
            accessibilityLabel={
              gridColumns === 2 ? 'Switch to 3-column grid' : 'Switch to 2-column grid'
            }
          >
            <LiquidGlassSurface
              variant="regular"
              interactive
              borderRadius={radii.pill}
              style={styles.headerBtn}
            >
              <Ionicons
                name={gridColumns === 2 ? 'apps-outline' : 'grid-outline'}
                size={18}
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
          placeholder={
            kittenMode
              ? `Search ${activeProviderDisplayName}…`
              : activePhotoProvider === 'realbooru'
                ? 'Search Realbooru tags (tag1 tag2)…'
                : activePhotoProvider === 'redgifs'
                  ? 'Search RedGIFs tags (e.g. blonde, tattoo)…'
                  : 'Search All Photos tags…'
          }
        />
      </View>

      <View style={styles.filterBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterBarRow}
        >
          <PhotoProviderSwitcher
            activeProviderId={activePhotoProvider}
            onSelect={handleProviderSelect}
          />

          <Pressable
            style={({ pressed }) => pressed && styles.pressed}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setFilterSession(lockSessionId);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Content filter, currently ${getUnifiedFilterPillLabel(contentFilter, kittenMode)}`}
          >
            <LiquidGlassSurface
              variant="regular"
              interactive
              borderRadius={radii.pill}
              tintColor={
                !isDefaultUnifiedContentFilter(contentFilter)
                  ? accent.tintStrong
                  : undefined
              }
              borderColor={
                !isDefaultUnifiedContentFilter(contentFilter)
                  ? accent.borderStrong
                  : undefined
              }
              style={styles.filterTriggerPill}
            >
              <Ionicons
                name={
                  !isDefaultUnifiedContentFilter(contentFilter)
                    ? 'funnel'
                    : 'shield-checkmark-outline'
                }
                size={14}
                color={
                  !isDefaultUnifiedContentFilter(contentFilter)
                    ? accent.color
                    : colors.success
                }
              />
              <Text style={styles.filterTriggerText} numberOfLines={1}>
                {getUnifiedFilterPillLabel(contentFilter, kittenMode)}
              </Text>
              <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
            </LiquidGlassSurface>
          </Pressable>

          {usesRedgifs ? (
            <>
              <View style={styles.filterDivider} />
              {REDGIFS_MEDIA_FILTER_OPTIONS.map((opt) => {
                const active = redgifsMediaFilter === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    style={({ pressed }) => [
                      styles.filterChip,
                      active
                        ? {
                            backgroundColor: accent.tintStrong,
                            borderColor: accent.borderStrong,
                          }
                        : styles.chipGlass,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      if (opt.key !== redgifsMediaFilter) {
                        setError(null);
                        setRedgifsMediaFilter(opt.key);
                      }
                    }}
                  >
                    {!active ? <View pointerEvents="none" style={styles.chipTopHighlight} /> : null}
                    <Text
                      style={[
                        styles.tagChipText,
                        active && { color: colors.textPrimary, fontWeight: '700' },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}

              <View style={styles.filterDivider} />
              {REDGIFS_ORDER_OPTIONS.map((opt) => {
                const active = redgifsOrder === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    style={({ pressed }) => [
                      styles.filterChip,
                      active
                        ? {
                            backgroundColor: accent.color,
                            borderColor: accent.color,
                          }
                        : styles.chipGlass,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      if (opt.key !== redgifsOrder) {
                        setError(null);
                        setRedgifsOrder(opt.key);
                      }
                    }}
                  >
                    {!active ? <View pointerEvents="none" style={styles.chipTopHighlight} /> : null}
                    <Text
                      style={[
                        styles.tagChipText,
                        active && { color: accent.onAccent, fontWeight: '700' },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </>
          ) : null}

          {usesRedgifs && safeTrendingTags.length > 0 ? (
            <>
              <View style={styles.filterDivider} />
              {safeTrendingTags.map((tag) => {
                const active = submittedQuery.toLowerCase() === tag.toLowerCase();
                return (
                  <Pressable
                    key={`trend_${tag}`}
                    style={({ pressed }) => [
                      styles.filterChip,
                      active
                        ? { backgroundColor: accent.tintStrong, borderColor: accent.borderStrong }
                        : styles.chipGlass,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      handleSubmit(tag);
                    }}
                  >
                    {!active ? <View pointerEvents="none" style={styles.chipTopHighlight} /> : null}
                    <Text
                      style={[
                        styles.tagChipText,
                        active && { color: accent.color, fontWeight: '700' },
                      ]}
                    >
                      #{getDisplayTag(tag, kittenMode)}
                    </Text>
                  </Pressable>
                );
              })}
            </>
          ) : null}
        </ScrollView>
      </View>

      {showRecentRow ? (
        <View style={styles.recentWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.recentRow}
          >
            {recentPhotoTags.map((tag) => {
              const active = submittedQuery.toLowerCase() === tag.toLowerCase();
              return (
                <Pressable
                  key={tag}
                  style={({ pressed }) => [
                    styles.tagChip,
                    active
                      ? { backgroundColor: accent.tintStrong, borderColor: accent.borderStrong }
                      : styles.chipGlass,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    handleSubmit(tag);
                  }}
                >
                  {!active ? <View pointerEvents="none" style={styles.chipTopHighlight} /> : null}
                  <Text
                    style={[
                      styles.tagChipText,
                      active && { color: accent.color, fontWeight: '700' },
                    ]}
                  >
                    #{tag}
                  </Text>
                </Pressable>
              );
            })}
            <Pressable
              style={({ pressed }) => [styles.clearChip, pressed && styles.pressed]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                clearRecentPhotoTags();
              }}
              accessibilityRole="button"
              accessibilityLabel="Clear recent photo tags"
            >
              <Text style={[styles.clearChipText, { color: accent.color }]}>Clear</Text>
            </Pressable>
          </ScrollView>
        </View>
      ) : null}

      {(loading && photos.length === 0) || isRefreshingQuery ? (
        <AuroraSkeleton mode="grid" count={gridColumns === 3 ? 9 : 6} />
      ) : error && photos.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={38} color={accent.color} />
          <Text style={styles.stateTitle}>
            Could not reach {activeProviderDisplayName}
          </Text>
          <Text style={styles.stateText}>{error}</Text>
          <Pressable
            style={({ pressed }) => [
              styles.retryBtn,
              { backgroundColor: accent.color },
              pressed && styles.pressed,
            ]}
            onPress={() => loadPage(0, 'initial')}
          >
            <Text style={[styles.retryText, { color: accent.onAccent }]}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          key={`photos-cols-${gridColumns}`}
          data={visiblePhotos}
          numColumns={gridColumns}
          keyExtractor={(item) => getPhotoKey(item.source, item.id)}
          columnWrapperStyle={gridColumns === 3 ? styles.gridRowCompact : styles.gridRow}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + TAB_BAR_CLEARANCE },
          ]}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={32}
          onScroll={handleScroll}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadPage(0, 'refresh')}
              tintColor={accent.color}
            />
          }
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (!loadingMore && !loading && !refreshing && hasMore && photos.length > 0) {
              loadPage(page + 1, 'append');
            }
          }}
          renderItem={({ item }) => (
            <PhotoTile
              photo={item}
              columns={gridColumns}
              bookmarked={favoriteIds.has(item.id)}
              showSourceBadge={activePhotoProvider === 'all'}
              onPress={handleOpenPhoto}
              onLongPress={handleQuickFavorite}
            />
          )}
          ListEmptyComponent={
            <View style={styles.centerEmpty}>
              <Ionicons name="images-outline" size={36} color={colors.textTertiary} />
              <Text style={styles.stateTitle}>No photos found</Text>
              <Text style={styles.stateText}>
                {photos.length > 0 && visiblePhotos.length === 0
                  ? 'All loaded photos were hidden by your Content Filter or Blocked Tags.'
                  : 'Try another tag search or adjust your Content Filter.'}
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

      <ScrollToTopButton visible={showScrollTop} onPress={handleScrollToTop} />

      {quickToast ? (
        <View
          style={[styles.toastWrap, { bottom: insets.bottom + TAB_BAR_CLEARANCE + 8 }]}
          pointerEvents="none"
        >
          <LiquidGlassSurface
            variant="regular"
            borderRadius={radii.pill}
            borderColor={accent.borderStrong}
            style={styles.toastPill}
          >
            <Ionicons
              name={quickToast.added ? 'bookmark' : 'bookmark-outline'}
              size={15}
              color={quickToast.added ? accent.color : colors.textSecondary}
            />
            <Text style={styles.toastText}>{quickToast.text}</Text>
          </LiquidGlassSurface>
        </View>
      ) : null}

      <FullscreenPhotoViewer
        key={viewerState ? `viewer_${viewerState.token}` : 'viewer_closed'}
        photos={visiblePhotos}
        initialIndex={viewerState?.index ?? 0}
        visible={viewerState !== null}
        openedSession={viewerState?.session ?? -1}
        onClose={() => setViewerState(null)}
        onSelectTag={handleSelectViewerTag}
      />

      <UnifiedContentFilterSheet
        visible={filterSession !== null}
        openedSession={filterSession ?? -1}
        onClose={() => setFilterSession(null)}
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
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  title: {
    color: colors.textPrimary,
    ...typography.title1,
    fontWeight: '800',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBarWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
  },
  filterBarWrap: {
    paddingVertical: spacing.xs,
  },
  filterBarRow: {
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
  },
  filterTriggerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    maxWidth: 210,
    paddingHorizontal: spacing.md,
  },
  filterTriggerText: {
    color: colors.textPrimary,
    ...typography.footnote,
    fontWeight: '600',
    flexShrink: 1,
  },
  filterDivider: {
    width: StyleSheet.hairlineWidth,
    height: 20,
    backgroundColor: colors.glassSpecularBorder,
  },
  filterChip: {
    height: 36,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radii.pill,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentWrap: {
    paddingVertical: spacing.xs,
  },
  recentRow: {
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
  },
  tagChip: {
    height: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipGlass: {
    backgroundColor: colors.glassSurface,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  chipTopHighlight: {
    position: 'absolute',
    top: 0,
    left: 10,
    right: 10,
    height: 1,
    backgroundColor: colors.glassTopHighlight,
  },
  tagChipText: {
    color: colors.textSecondary,
    ...typography.caption1,
    fontWeight: '600',
  },
  clearChip: {
    height: 32,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  clearChipText: {
    ...typography.caption1,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  gridRow: {
    gap: 12,
  },
  gridRowCompact: {
    gap: 8,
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
    paddingHorizontal: spacing.xxl,
    gap: spacing.sm,
  },
  stateTitle: {
    color: colors.textPrimary,
    ...typography.headline,
    marginTop: spacing.xs,
  },
  stateText: {
    color: colors.textSecondary,
    ...typography.subhead,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: spacing.md,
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
  toastWrap: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    alignItems: 'center',
    zIndex: 30,
  },
  toastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
  },
  toastText: {
    color: colors.textPrimary,
    ...typography.footnote,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.75,
  },
});
