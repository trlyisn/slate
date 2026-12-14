import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuroraBackground } from '@/components/AuroraBackground';
import { AuroraSearchBar } from '@/components/AuroraSearchBar';
import { FullscreenPhotoViewer } from '@/components/FullscreenPhotoViewer';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { PhotoTile } from '@/components/PhotoTile';
import { getDisplayCollectionName } from '@/services/privacy/kittenMode';
import {
  getPhotoKey,
  type PhotoItem,
} from '@/services/providers/photoTypes';
import { usePhotosStore } from '@/store/usePhotosStore';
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
import { filterAndSortPhotos, pickRandomIndex } from '@/utils/libraryFilters';

export default function PhotoCollectionDetailScreen() {
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const kittenMode = useSettingsStore((s) => s.kittenMode);
  const isLocked = useSecurityUiStore((s) => s.isLocked);
  const bossModeActive = useSecurityUiStore((s) => s.bossModeActive);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);
  const params = useLocalSearchParams<{ id?: string }>();
  const collectionId = Array.isArray(params.id) ? params.id[0] : params.id ?? '';

  const collection = usePhotosStore((s) =>
    s.photoCollections.find((c) => c.id === collectionId),
  );
  const photosById = usePhotosStore((s) => s.photosById);
  const favoritePhotos = usePhotosStore((s) => s.favoritePhotos);
  const renamePhotoCollection = usePhotosStore((s) => s.renamePhotoCollection);
  const deletePhotoCollection = usePhotosStore((s) => s.deletePhotoCollection);
  const removePhotoFromCollection = usePhotosStore((s) => s.removePhotoFromCollection);
  const setPendingSearchTag = usePhotosStore((s) => s.setPendingSearchTag);

  const [query, setQuery] = useState('');
  const [viewerState, setViewerState] = useState<{
    index: number;
    session: number;
    token: number;
  } | null>(null);
  const [renameSession, setRenameSession] = useState<number | null>(null);
  const [nameInput, setNameInput] = useState('');
  const renameOpen =
    renameSession !== null &&
    !isLocked &&
    !bossModeActive &&
    renameSession === lockSessionId;

  const favoriteIds = useMemo(
    () => new Set(favoritePhotos.map((p) => p.id)),
    [favoritePhotos],
  );

  const resolvedPhotos = useMemo(() => {
    if (!collection) return [];
    const favMap = new Map(favoritePhotos.map((p) => [p.id, p]));
    return collection.photoIds
      .map((id) => photosById[id] ?? favMap.get(id))
      .filter((photo): photo is PhotoItem => Boolean(photo));
  }, [collection, photosById, favoritePhotos]);

  const filteredPhotos = useMemo(
    () => filterAndSortPhotos(resolvedPhotos, query, 'newest', kittenMode),
    [resolvedPhotos, query, kittenMode],
  );

  const handleRenameSubmit = () => {
    const trimmed = nameInput.trim();
    if (!trimmed || !collection) return;
    renamePhotoCollection(collection.id, trimmed);
    setRenameSession(null);
  };

  const handleDelete = () => {
    if (!collection) return;
    Alert.alert(
      'Delete Collection',
      `Delete “${collection.name}”? Saved photos won’t be removed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deletePhotoCollection(collection.id);
            router.back();
          },
        },
      ],
    );
  };

  const handleRemovePhoto = (photo: PhotoItem) => {
    if (!collection) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    Alert.alert(
      'Remove from Collection',
      'Remove this photo from the collection? It stays in Saved Photos if bookmarked.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => removePhotoFromCollection(collection.id, photo.id),
        },
      ],
    );
  };

  const handleSurpriseMe = () => {
    if (filteredPhotos.length <= 1) return;
    const idx = pickRandomIndex(filteredPhotos.length);
    if (idx === -1) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setViewerState({ index: idx, session: lockSessionId, token: Date.now() });
  };

  if (!collection) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: 'Photo Collection' }} />
        <Text style={styles.emptyTitle}>Collection not found</Text>
      </View>
    );
  }

  const displayCollectionName = getDisplayCollectionName(
    collection.name,
    collection.id,
    kittenMode,
  );

  return (
    <View style={styles.container}>
      <AuroraBackground />
      <Stack.Screen
        options={{
          title: displayCollectionName,
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: accent.color,
          headerTitleStyle: { color: colors.textPrimary, fontWeight: '600' },
          headerRight: () => (
            <View style={styles.headerActions}>
              {filteredPhotos.length > 1 ? (
                <Pressable
                  onPress={handleSurpriseMe}
                  hitSlop={8}
                  accessibilityLabel="Surprise me random photo"
                >
                  <Ionicons name="shuffle-outline" size={20} color={accent.color} />
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => {
                  setNameInput(collection.name);
                  setRenameSession(lockSessionId);
                }}
                hitSlop={8}
                accessibilityLabel="Rename collection"
              >
                <Ionicons name="pencil-outline" size={20} color={accent.color} />
              </Pressable>
              <Pressable
                onPress={handleDelete}
                hitSlop={8}
                accessibilityLabel="Delete collection"
              >
                <Ionicons name="trash-outline" size={20} color={colors.destructive} />
              </Pressable>
            </View>
          ),
        }}
      />

      {resolvedPhotos.length > 0 ? (
        <View style={styles.searchWrap}>
          <AuroraSearchBar
            value={query}
            onChangeText={setQuery}
            onSubmit={() => {}}
            onClear={() => setQuery('')}
            placeholder={
              kittenMode
                ? 'Filter cozy tags in folder…'
                : 'Filter photos in folder by tag…'
            }
          />
        </View>
      ) : null}

      <FlatList
        key="photo-collection-2col"
        data={filteredPhotos}
        numColumns={2}
        keyExtractor={(item) => getPhotoKey(item.source, item.id)}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: insets.bottom + spacing.xxl },
        ]}
        renderItem={({ item, index }) => (
          <PhotoTile
            photo={item}
            columns={2}
            bookmarked={favoriteIds.has(item.id)}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setViewerState({ index, session: lockSessionId, token: Date.now() });
            }}
            onLongPress={handleRemovePhoto}
          />
        )}
        ListEmptyComponent={
          resolvedPhotos.length > 0 && query.trim().length > 0 ? (
            <View style={styles.empty}>
              <View
                style={[
                  styles.emptyIconCircle,
                  { backgroundColor: accent.tint, borderColor: accent.borderSubtle },
                ]}
              >
                <Ionicons name="search-outline" size={28} color={accent.color} />
              </View>
              <Text style={styles.emptyTitle}>No matching photos</Text>
              <Text style={styles.emptyText}>
                No photos in this collection matched “{query.trim()}”.
              </Text>
              <Pressable
                style={[styles.emptyBtn, { backgroundColor: accent.color }]}
                onPress={() => setQuery('')}
              >
                <Text style={[styles.emptyBtnText, { color: accent.onAccent }]}>
                  Clear Filter
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.empty}>
              <View
                style={[
                  styles.emptyIconCircle,
                  { backgroundColor: accent.tint, borderColor: accent.borderSubtle },
                ]}
              >
                <Ionicons name="folder-open-outline" size={30} color={accent.color} />
              </View>
              <Text style={styles.emptyTitle}>Collection is empty</Text>
              <Text style={styles.emptyText}>
                Tap the folder icon inside the fullscreen photo viewer to add photos here.
              </Text>
            </View>
          )
        }
      />

      <FullscreenPhotoViewer
        key={viewerState ? `pcol_viewer_${viewerState.token}` : 'pcol_viewer_closed'}
        photos={filteredPhotos}
        initialIndex={viewerState?.index ?? 0}
        visible={viewerState !== null}
        openedSession={viewerState?.session ?? -1}
        onClose={() => setViewerState(null)}
        onSelectTag={(tag, source) => {
          setPendingSearchTag(tag, source);
          router.navigate('/photos');
        }}
      />

      <Modal
        visible={renameOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRenameSession(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setRenameSession(null)}>
          <Pressable style={styles.modalCardWrap} onPress={() => {}}>
            <LiquidGlassSurface
              variant="regular"
              borderRadius={radii.xl}
              borderColor={accent.borderSubtle}
              style={styles.modalCard}
            >
              <Text style={styles.modalTitle}>Rename Collection</Text>
              <TextInput
                value={nameInput}
                onChangeText={setNameInput}
                placeholder="Collection name"
                placeholderTextColor={colors.textTertiary}
                style={[
                  styles.modalInput,
                  {
                    backgroundColor: accent.surfaceTint,
                    borderColor: accent.borderSubtle,
                  },
                ]}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleRenameSubmit}
              />
              <View style={styles.modalButtons}>
                <Pressable
                  style={styles.modalCancelBtn}
                  onPress={() => setRenameSession(null)}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.modalSaveBtn,
                    { backgroundColor: accent.color },
                    !nameInput.trim() && styles.modalSaveDisabled,
                  ]}
                  onPress={handleRenameSubmit}
                  disabled={!nameInput.trim()}
                >
                  <Text style={[styles.modalSaveText, { color: accent.onAccent }]}>Save</Text>
                </Pressable>
              </View>
            </LiquidGlassSurface>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  searchWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  gridRow: {
    gap: 12,
  },
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 88,
    paddingHorizontal: spacing.xxl,
    gap: spacing.sm,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    color: colors.textPrimary,
    ...typography.headline,
  },
  emptyText: {
    color: colors.textSecondary,
    ...typography.subhead,
    textAlign: 'center',
  },
  emptyBtn: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.xl,
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  emptyBtnText: {
    ...typography.subhead,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlayDark,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  modalCardWrap: {
    width: '100%',
  },
  modalCard: {
    width: '100%',
    padding: spacing.xl,
  },
  modalTitle: {
    color: colors.textPrimary,
    ...typography.title3,
    marginBottom: spacing.md,
  },
  modalInput: {
    height: 46,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    color: colors.textPrimary,
    paddingHorizontal: spacing.md,
    ...typography.callout,
    marginBottom: spacing.lg,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  modalCancelBtn: {
    paddingHorizontal: spacing.lg,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radii.pill,
    justifyContent: 'center',
  },
  modalCancelText: {
    color: colors.textSecondary,
    ...typography.subhead,
    fontWeight: '600',
  },
  modalSaveBtn: {
    paddingHorizontal: spacing.xl,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radii.pill,
    justifyContent: 'center',
  },
  modalSaveDisabled: {
    opacity: 0.4,
  },
  modalSaveText: {
    ...typography.subhead,
    fontWeight: '600',
  },
});
