import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button, LoadingState } from '../../components';
import { useAuth } from '../../providers/AuthProvider';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { spacing } from '../../theme';
import {
  buildAccountExport,
  deliverExport,
  exportFileName,
  serializeExport,
} from './dataExport';

const INCLUDED = [
  { icon: 'person-outline', label: 'Profile details' },
  { icon: 'bookmark-outline', label: 'Saved routes' },
  { icon: 'flag-outline', label: 'Journey history' },
];

function formatSize(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Builds and delivers a JSON export of the account data. The export is only
 * produced on demand, and the preview makes clear what it contains before it
 * leaves the app.
 */
export function DataExportDialog({ visible, onClose }) {
  const { user, profile } = useAuth();
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const [status, setStatus] = useState('idle');
  const [json, setJson] = useState('');
  const [fileName, setFileName] = useState('');
  const [delivery, setDelivery] = useState(null);
  const [delivering, setDelivering] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (visible) {
      setStatus('idle');
      setJson('');
      setFileName('');
      setDelivery(null);
      setDelivering(false);
      setError(null);
    }
  }, [visible]);

  const busy = status === 'preparing' || delivering;
  const close = busy ? undefined : onClose;

  const prepare = async () => {
    if (status === 'preparing') {
      return;
    }

    setStatus('preparing');
    setError(null);
    setDelivery(null);

    try {
      const exportData = await buildAccountExport({ user, profile });
      setJson(serializeExport(exportData));
      setFileName(exportFileName());
      setStatus('ready');
    } catch (prepareError) {
      setError(prepareError.message ?? 'Could not prepare your export.');
      setStatus('error');
    }
  };

  const deliver = async () => {
    if (!json || delivering) {
      return;
    }

    setDelivering(true);
    setError(null);

    try {
      setDelivery(await deliverExport(json, fileName));
    } catch (deliverError) {
      setError(deliverError.message ?? 'Could not export your data.');
    } finally {
      setDelivering(false);
    }
  };

  const preview = json
    ? json.split('\n').slice(0, 12).join('\n') +
      (json.split('\n').length > 12 ? '\n…' : '')
    : '';
  const actionLabel =
    Platform.OS === 'web' ? 'Download export' : 'Share export';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={close ?? (() => {})}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close dialog"
          onPress={close}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.dialog}>
          <ScrollView
            contentContainerStyle={styles.dialogContent}
            showsVerticalScrollIndicator={false}
          >
            <Text style={textStyles.subheading}>Download my data</Text>
            <Text style={textStyles.bodyMuted}>
              Get a JSON copy of the information Walk the World stores for your
              account.
            </Text>

            <View style={styles.includedList}>
              {INCLUDED.map(item => (
                <View key={item.label} style={styles.includedRow}>
                  <Ionicons
                    name={item.icon}
                    size={16}
                    color={colors.primary}
                  />
                  <Text style={textStyles.body}>{item.label}</Text>
                </View>
              ))}
            </View>

            <View style={styles.noticeRow}>
              <Ionicons
                name="heart-outline"
                size={16}
                color={colors.textMuted}
              />
              <Text style={[textStyles.caption, styles.noticeText]}>
                Step counts and walking history stay in Health Connect on your
                device and are not included. Manage or export them from Health
                Connect.
              </Text>
            </View>

            {status === 'preparing' ? (
              <LoadingState message="Preparing your export…" inline />
            ) : null}

            {status === 'ready' ? (
              <>
                <View style={styles.fileRow}>
                  <Ionicons
                    name="document-text-outline"
                    size={16}
                    color={colors.primary}
                  />
                  <Text style={[textStyles.caption, styles.fileName]} numberOfLines={1}>
                    {fileName}
                  </Text>
                  <Text style={textStyles.caption}>
                    {formatSize(json.length)}
                  </Text>
                </View>
                <View style={styles.preview}>
                  <Text style={styles.previewText} selectable>
                    {preview}
                  </Text>
                </View>
              </>
            ) : null}

            {delivery ? (
              <Text style={[textStyles.caption, styles.successText]}>
                {delivery === 'downloaded'
                  ? 'Your export was downloaded.'
                  : delivery === 'shared'
                    ? 'Your export is ready in the share sheet.'
                    : 'Sharing was cancelled. You can try again.'}
              </Text>
            ) : null}

            {error ? (
              <Text style={[textStyles.caption, styles.errorText]}>
                {error}
              </Text>
            ) : null}

            <View style={styles.actions}>
              <Button
                variant="secondary"
                size="sm"
                label="Close"
                disabled={busy}
                onPress={onClose}
              />
              {status === 'ready' ? (
                <Button
                  size="sm"
                  label={actionLabel}
                  icon={Platform.OS === 'web' ? 'download-outline' : 'share-outline'}
                  loading={delivering}
                  disabled={delivering}
                  onPress={deliver}
                />
              ) : (
                <Button
                  size="sm"
                  label="Prepare export"
                  icon="document-text-outline"
                  loading={status === 'preparing'}
                  disabled={status === 'preparing' || !user}
                  onPress={prepare}
                />
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: responsive.gutter,
      backgroundColor: 'rgba(0, 0, 0, 0.45)',
    },
    dialog: {
      width: '100%',
      maxWidth: responsive.dialogWidth,
      maxHeight: '100%',
      borderRadius: 16,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    dialogContent: {
      gap: responsive.cardGap,
      padding: responsive.cardPadding,
    },
    includedList: {
      gap: spacing.xs,
    },
    includedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    noticeRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
    },
    noticeText: {
      flex: 1,
    },
    fileRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    fileName: {
      flex: 1,
      minWidth: 0,
    },
    preview: {
      padding: spacing.sm,
      borderRadius: 8,
      backgroundColor: colors.surfaceInset,
      borderWidth: 1,
      borderColor: colors.border,
    },
    previewText: {
      fontSize: 11,
      lineHeight: 16,
      color: colors.textMuted,
      fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    },
    successText: {
      color: colors.success,
    },
    errorText: {
      color: colors.error,
    },
    actions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
  });
