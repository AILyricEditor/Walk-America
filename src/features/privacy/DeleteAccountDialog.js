import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../providers/ThemeProvider';
import { spacing } from '../../theme';
import { deleteAccount } from './accountApi';
import { ConfirmActionDialog } from './ConfirmActionDialog';

const REMOVED = [
  'Your profile, avatar reference and account settings',
  'Every saved route',
  'Every journey, finished or in progress',
];

/**
 * Two-step account deletion: the dialog explains what is removed and
 * requires the word DELETE before calling the server-side delete function.
 */
export function DeleteAccountDialog({ visible, onCancel, onDeleted }) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (visible) {
      setPending(false);
      setError(null);
    }
  }, [visible]);

  const confirm = async () => {
    if (pending) {
      return;
    }

    setPending(true);
    setError(null);

    try {
      await deleteAccount();
      onDeleted?.();
    } catch (deleteError) {
      setError(deleteError.message ?? 'Could not delete your account.');
      setPending(false);
    }
  };

  return (
    <ConfirmActionDialog
      visible={visible}
      title="Delete your account?"
      description="This permanently deletes your Walk the World account and the data stored with it. This cannot be undone."
      confirmWord="DELETE"
      confirmLabel="Delete account"
      tone="destructive"
      pending={pending}
      error={error}
      onCancel={onCancel}
      onConfirm={confirm}
    >
      <View style={styles.removedList}>
        {REMOVED.map(item => (
          <View key={item} style={styles.removedRow}>
            <Ionicons name="close-circle-outline" size={16} color={colors.destructiveText} />
            <Text style={[textStyles.caption, styles.removedText]}>{item}</Text>
          </View>
        ))}
      </View>
      <View style={styles.noteRow}>
        <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
        <Text style={[textStyles.caption, styles.noteText]}>
          Step history in Health Connect belongs to your device and is not
          deleted by this. You can manage it in Health Connect.
        </Text>
      </View>
    </ConfirmActionDialog>
  );
}

const styles = StyleSheet.create({
  removedList: {
    gap: spacing.xs,
  },
  removedRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  removedText: {
    flex: 1,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  noteText: {
    flex: 1,
  },
});
