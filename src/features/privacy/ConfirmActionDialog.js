import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { FloatingInput } from '@/components/ui/floating-input';

import { Button } from '../../components';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { spacing } from '../../theme';

/**
 * Confirmation dialog for sensitive account actions. When `confirmWord` is
 * set the action stays disabled until the user types it exactly.
 */
export function ConfirmActionDialog({
  visible,
  title,
  description,
  children,
  confirmLabel = 'Confirm',
  confirmWord,
  tone = 'default',
  pending = false,
  error = null,
  onCancel,
  onConfirm,
}) {
  const { theme } = useTheme();
  const { textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const [confirmation, setConfirmation] = useState('');

  useEffect(() => {
    if (visible) {
      setConfirmation('');
    }
  }, [visible]);

  const matches = !confirmWord || confirmation === confirmWord;
  const cancel = pending ? undefined : onCancel;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={cancel ?? (() => {})}
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.overlay}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close dialog"
          onPress={cancel}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.dialog}>
          <ScrollView
            contentContainerStyle={styles.dialogContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={textStyles.subheading}>{title}</Text>
            {description ? (
              <Text style={textStyles.bodyMuted}>{description}</Text>
            ) : null}

            {children}

            {confirmWord ? (
              <FloatingInput
                label={`Type ${confirmWord} to confirm`}
                helper="The confirmation must match exactly."
                value={confirmation}
                onChangeText={setConfirmation}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={confirmWord.length}
                editable={!pending}
              />
            ) : null}

            {error ? (
              <Text style={[textStyles.caption, styles.errorText]}>{error}</Text>
            ) : null}

            <View style={styles.actions}>
              <Button
                variant="secondary"
                size="sm"
                label="Cancel"
                disabled={pending}
                onPress={onCancel}
                style={styles.actionButton}
              />
              <Button
                variant="primary"
                size="sm"
                label={confirmLabel}
                loading={pending}
                disabled={!matches || pending}
                style={styles.actionButton}
                backgroundColor={tone === 'destructive' ? theme.colors.error : undefined}
                textStyle={tone === 'destructive' ? { color: '#000' } : null}
                spinnerColor={tone === 'destructive' ? '#000' : undefined}
                onPress={() => {
                  if (matches && !pending) {
                    onConfirm();
                  }
                }}
              />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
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
    errorText: {
      color: colors.error,
    },
    actions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    actionButton: {
      flex: 1,
      minWidth: 120,
    },
  });
