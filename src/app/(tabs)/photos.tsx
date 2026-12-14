import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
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
import { PhotoTile } from '@/components/PhotoTile';
import { getDisplayTag } from '@/services/privacy/kittenMode';
import { filterMutedPhotos } from '@/services/privacy/tagBlacklist';
import {
  fetchRealbooruPhotos,
  type PhotoItem,
} from '@/services/providers/realbooru';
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
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);
  const mutedKey = mutedTags.join(',');

  const favoritePhotos = usePhotosStore((s) => s.favoritePhotos);
  const recentPhotoTags = usePhotosStore((s) => s.recentPhotoTags);
  const gridColumns = usePhotosStore((s) => s.gridColumns);
  const pendingSearchTag = usePhotosStore((s) => s.pendingSearchTag);
  const addRecentPhotoTag = usePhotosStore((s) => s.addRecentPhotoTag);
  const clearRecentPhotoTags = usePhotosStore((s) => s.clearRecentPhotoTags);
  const toggleGridColumns = usePhotosStore((s) => s.toggleGridColumns);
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

  const [viewerState, setViewerState] = useState<{
    index: number;
    session: number;
    token: number;
  } | null>(null);

  const requestIdRef = useRef(0);
  const flatListRef = useRef<FlatList<PhotoItem>>(null);
  const mutedTagsRef = useRef(mutedTags);

  useEffect(() => {
    mutedTagsRef.current = mutedTags;
  }, [mutedTags]);

  const queryKey = `${submittedQuery}|${mutedKey}`;
  const isRefreshingQuery = loadedKey !== null && loadedKey !== queryKey;

  const visiblePhotos = useMemo(
    () => filterMutedPhotos(photos, mutedTags),
    [photos, mutedTags],
  );

  const loadPage = useCallback(
    async (
      targetPage: number,
      mode: 'initial' | 'refresh' | 'append',
      queryOverride?: string,
    ) => {
      const reqId = ++requestIdRef.current;
      const targetQuery = queryOverride !== undefined ? queryOverride : submittedQuery;
      const targetMuted = mutedTagsRef.current;
      const reqKey = `${targetQuery}|${targetMuted.join(',')}`;

      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      if (mode === 'append') setLoadingMore(true);
      setError(null);

      try {
        const result = await fetchRealbooruPhotos({
          page: targetPage,
          limit: 30,
          tags: targetQuery,
          mutedTags: targetMuted,
        });
        if (reqId !== requestIdRef.current) return;

        setPhotos((prev) => {
          if (targetPage === 0) return result.items;
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...result.items.filter((p) => !seen.has(p.id))];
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
    [submittedQuery],
  );

  // Initial, tag-change, and muted-tag-change fetch
  useEffect(() => {
    const reqId = ++requestIdRef.current;
    let cancelled = false;
    const activeMuted = mutedKey ? mutedKey.split(',') : [];

    fetchRealbooruPhotos({
      page: 0,
      limit: 30,
      tags: submittedQuery,
      mutedTags: activeMuted,
    })
      .then((result) => {
        if (cancelled || reqId !== requestIdRef.current) return;
        setPhotos(result.items);
        setPage(result.page);
        setHasMore(result.hasMore);
        setError(null);
        setLoadedKey(queryKey);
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
  }, [submittedQuery, mutedKey, queryKey]);

  // Consume tag search jumped from Library's fullscreen photo viewer
  useEffect(() => {
    if (!pendingSearchTag) return;
    let cancelled = false;
    const tag = pendingSearchTag.trim();
    setPendingSearchTag(null);
    if (!tag) return;

    Promise.resolve().then(() => {
      if (cancelled) return;
      setInputText(kittenMode ? getDisplayTag(tag, true) : tag);
      addRecentPhotoTag(tag, incognitoMode);
      setError(null);
      setSubmittedQuery(tag);
    });

    return () => {
      cancelled = true;
    };
  }, [pendingSearchTag, setPendingSearchTag, kittenMode, addRecentPhotoTag, incognitoMode]);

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
      const idx = visiblePhotos.findIndex((p) => p.id === photo.id);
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
    (tag: string) => {
      const trimmed = tag.trim();
      if (!trimmed) return;
      setInputText(kittenMode ? getDisplayTag(trimmed, true) : trimmed);
      addRecentPhotoTag(trimmed, incognitoMode);
      setError(null);
      setSubmittedQuery(trimmed);
    },
    [kittenMode, addRecentPhotoTag, incognitoMode],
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
              ? 'Search cozy tags (e.g. sunbeam naps)…'
              : 'Search tags (e.g. tag1 tag2)…'
          }
        />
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
            {kittenMode ? 'Could not reach Cozy Gallery' : 'Could not reach Realbooru'}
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
          keyExtractor={(item) => item.id}
          columnWrapperStyle={gridColumns === 3 ? styles.gridRowCompact : styles.gridRow}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + TAB_BAR_CLEARANCE },
          ]}
          showsVerticalScrollIndicator={false}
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
              onPress={handleOpenPhoto}
            />
          )}
          ListEmptyComponent={
            <View style={styles.centerEmpty}>
              <Ionicons name="images-outline" size={36} color={colors.textTertiary} />
              <Text style={styles.stateTitle}>No photos found</Text>
              <Text style={styles.stateText}>
                {photos.length > 0 && visiblePhotos.length === 0
                  ? 'All loaded photos matched your Muted Tags.'
                  : 'Try another space-separated tag search or clear the filter.'}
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

      <FullscreenPhotoViewer
        key={viewerState ? `viewer_${viewerState.token}` : 'viewer_closed'}
        photos={visiblePhotos}
        initialIndex={viewerState?.index ?? 0}
        visible={viewerState !== null}
        openedSession={viewerState?.session ?? -1}
        onClose={() => setViewerState(null)}
        onSelectTag={handleSelectViewerTag}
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
  pressed: {
    opacity: 0.75,
  },
});
