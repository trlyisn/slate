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

import {
  parseLibraryBackup,
  serializeLibraryBackup,
} from '@/services/storage/backup';
import { useLibraryStore } from '@/store/useLibraryStore';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { colors, MIN_TOUCH_TARGET, radii, spacing } from '@/theme/tokens';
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
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);

  const bookmarks = useLibraryStore((s) => s.bookmarks);
  const collections = useLibraryStore((s) => s.collections);
  const itemsByKey = useLibraryStore((s) => s.itemsByKey);
  const importBackup = useLibraryStore((s) => s.importBackup);

  const [importText, setImportText] = useState('');
  const [status, setStatus] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);

  const exportedJson = useMemo(
    () => serializeLibraryBackup({ bookmarks, collections, itemsByKey }),
    [bookmarks, collections, itemsByKey],
  );

  const modalVisible =
    visible && !isLocked && !bossModeActive && openedSession === lockSessionId;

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
    setStatus({
      kind: 'ok',
      text: `${mode === 'merge' ? 'Merged' : 'Restored'} ${parsed.data.bookmarks.length} bookmarks and ${parsed.data.collections.length} collections.`,
    });
  };

  return (
    <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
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
              Save your {bookmarks.length} bookmarks and {collections.length} collections before
              re-signing or updating the IPA.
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

            <View style={styles.previewBox}>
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
              style={styles.textArea}
            />

            <View style={styles.importRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  { borderColor: accent.color },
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
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlayDark,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surfaceElevated,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl + 12,
    maxHeight: '86%',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.textTertiary,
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
    fontSize: 18,
    fontWeight: '700',
  },
  closeBtn: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  doneText: {
    fontSize: 16,
    fontWeight: '600',
  },
  body: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  sectionLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  desc: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 44,
    borderRadius: radii.md,
    marginTop: spacing.xs,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  previewBox: {
    padding: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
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
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    color: colors.textPrimary,
    padding: spacing.md,
    fontSize: 13,
    textAlignVertical: 'top',
  },
  importRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  secondaryBtn: {
    flex: 1,
    height: 42,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  dangerBtn: {
    flex: 1,
    height: 42,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.destructive,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 69, 58, 0.12)',
  },
  dangerBtnText: {
    color: colors.destructive,
    fontSize: 14,
    fontWeight: '600',
  },
  statusText: {
    fontSize: 13,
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
