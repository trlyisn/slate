import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import {
  parseLibraryBackup,
  serializeLibraryBackup,
} from '@/services/storage/backup';
import { useLibraryStore } from '@/store/useLibraryStore';
import { usePhotosStore } from '@/store/usePhotosStore';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { colors, MIN_TOUCH_TARGET, radii, spacing, typography } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

interface BackupModalProps {
  visible: boolean;
  openedSession: number;
  onClose: () => void;
}

export function BackupModal({ visible, openedSession, onClose }: BackupModalProps) {
  const accent = useAccent();
  const isLocked = useSecurityUiStore((s) => s.isLocked);
  const bossModeActive = useSecurityUiStore((s) => s.bossModeActive);
  const gameDisguiseActive = useSecurityUiStore((s) => s.gameDisguiseActive);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);

  const bookmarks = useLibraryStore((s) => s.bookmarks);
  const collections = useLibraryStore((s) => s.collections);
  const itemsByKey = useLibraryStore((s) => s.itemsByKey);
  const importBackup = useLibraryStore((s) => s.importBackup);

  const favoritePhotos = usePhotosStore((s) => s.favoritePhotos);
  const photoCollections = usePhotosStore((s) => s.photoCollections);
  const photosById = usePhotosStore((s) => s.photosById);
  const importPhotosBackup = usePhotosStore((s) => s.importPhotosBackup);

  const mutedTags = useSettingsStore((s) => s.mutedTags);
  const setMutedTags = useSettingsStore((s) => s.setMutedTags);
  const mergeMutedTags = useSettingsStore((s) => s.mergeMutedTags);

  const [importText, setImportText] = useState('');
  const [status, setStatus] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);

  const exportedJson = useMemo(
    () =>
      serializeLibraryBackup({
        bookmarks,
        collections,
        itemsByKey,
        favoritePhotos,
        photoCollections,
        photosById,
        mutedTags,
      }),
    [
      bookmarks,
      collections,
      itemsByKey,
      favoritePhotos,
      photoCollections,
      photosById,
      mutedTags,
    ],
  );

  const modalVisible =
    visible &&
    !isLocked &&
    !bossModeActive &&
    !gameDisguiseActive &&
    openedSession === lockSessionId;

  const handleShareExport = async () => {
    try {
      await Share.share({
        title: 'Slate Library Backup',
        message: exportedJson,
      });
      setStatus({ kind: 'ok', text: 'Opened iOS Share Sheet for backup JSON.' });
    } catch {
      setStatus({ kind: 'error', text: 'Could not open Share Sheet.' });
    }
  };

  const handleImport = (mode: 'merge' | 'replace') => {
    const parsed = parseLibraryBackup(importText);
    if (!parsed.ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setStatus({ kind: 'error', text: parsed.error });
      return;
    }

    importBackup(parsed.data, mode);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setImportText('');
    const actionLabel = mode === 'merge' ? 'Merged' : 'Restored';

    if (parsed.data.version === 2) {
      importPhotosBackup(parsed.data, mode);
      if (mode === 'replace') {
        setMutedTags(parsed.data.mutedTags);
      } else {
        mergeMutedTags(parsed.data.mutedTags);
      }
      const totalCols =
        parsed.data.collections.length + parsed.data.photoCollections.length;
      setStatus({
        kind: 'ok',
        text: `${actionLabel} ${parsed.data.bookmarks.length} videos, ${parsed.data.favoritePhotos.length} photos, ${totalCols} collections, and ${parsed.data.mutedTags.length} muted tags.`,
      });
    } else {
      setStatus({
        kind: 'ok',
        text: `${actionLabel} v1 backup: ${parsed.data.bookmarks.length} video bookmarks and ${parsed.data.collections.length} collections (saved photos kept).`,
      });
    }
  };

  return (
    <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <LiquidGlassSurface
          variant="regular"
          borderRadius={radii.xl}
          borderColor={accent.borderSubtle}
          style={styles.sheet}
        >
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>Library Backup (JSON)</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={[styles.doneText, { color: accent.color }]}>Done</Text>
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            <Text style={styles.sectionLabel}>Export</Text>
            <Text style={styles.desc}>
              Save your {bookmarks.length} videos, {favoritePhotos.length} photos,{' '}
              {collections.length + photoCollections.length} collections, and {mutedTags.length}{' '}
              muted tags before re-signing or updating the IPA.
            </Text>
            <Pressable
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: accent.color },
                pressed && styles.pressed,
              ]}
              onPress={handleShareExport}
            >
              <Ionicons name="share-outline" size={18} color={accent.onAccent} />
              <Text style={[styles.primaryBtnText, { color: accent.onAccent }]}>
                Share / Copy Backup JSON
              </Text>
            </Pressable>

            <View
              style={[
                styles.previewBox,
                {
                  backgroundColor: accent.surfaceTint,
                  borderColor: accent.borderSubtle,
                },
              ]}
            >
              <Text style={styles.previewText} numberOfLines={5} selectable>
                {exportedJson}
              </Text>
            </View>

            <Text style={[styles.sectionLabel, { marginTop: spacing.md }]}>Import</Text>
            <TextInput
              value={importText}
              onChangeText={(text) => {
                setImportText(text);
                if (status) setStatus(null);
              }}
              placeholder="Paste Slate backup JSON here…"
              placeholderTextColor={colors.textTertiary}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              style={[
                styles.textArea,
                {
                  backgroundColor: accent.surfaceTint,
                  borderColor: accent.borderSubtle,
                },
              ]}
            />

            <View style={styles.importRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  {
                    backgroundColor: accent.surfaceTint,
                    borderColor: accent.borderStrong,
                  },
                  pressed && styles.pressed,
                ]}
                onPress={() => handleImport('merge')}
              >
                <Text style={[styles.secondaryBtnText, { color: accent.color }]}>Merge</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.dangerBtn, pressed && styles.pressed]}
                onPress={() => handleImport('replace')}
              >
                <Text style={styles.dangerBtnText}>Replace</Text>
              </Pressable>
            </View>

            {status ? (
              <Text
                style={[
                  styles.statusText,
                  status.kind === 'error' ? styles.statusError : styles.statusOk,
                ]}
              >
                {status.text}
              </Text>
            ) : null}
          </ScrollView>
        </LiquidGlassSurface>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlayDark,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.lg,
  },
  sheet: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    maxHeight: '86%',
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.30)',
    marginBottom: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  title: {
    color: colors.textPrimary,
    ...typography.title3,
  },
  closeBtn: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  doneText: {
    ...typography.callout,
    fontWeight: '600',
  },
  body: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  sectionLabel: {
    color: colors.textSecondary,
    ...typography.caption1,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  desc: {
    color: colors.textSecondary,
    ...typography.footnote,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET + 2,
    borderRadius: radii.md,
    marginTop: spacing.xs,
  },
  primaryBtnText: {
    ...typography.subhead,
    fontWeight: '600',
  },
  previewBox: {
    padding: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  previewText: {
    color: colors.textTertiary,
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  textArea: {
    minHeight: 108,
    maxHeight: 180,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    color: colors.textPrimary,
    padding: spacing.md,
    ...typography.footnote,
    textAlignVertical: 'top',
  },
  importRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    ...typography.subhead,
    fontWeight: '600',
  },
  dangerBtn: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.destructive,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 69, 58, 0.12)',
  },
  dangerBtnText: {
    color: colors.destructive,
    ...typography.subhead,
    fontWeight: '600',
  },
  statusText: {
    ...typography.footnote,
    marginTop: spacing.xs,
  },
  statusError: {
    color: colors.destructive,
  },
  statusOk: {
    color: colors.success,
  },
  pressed: {
    opacity: 0.78,
  },
});
