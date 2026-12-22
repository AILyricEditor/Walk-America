import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button, Input } from '../../components';
import { useTheme, useThemedStyles } from '../../providers/ThemeProvider';
import { spacing } from '../../theme';

const CONFIRMATION = 'GIVE UP';

export function GiveUpDialog({
  visible,
  journey,
  isPending = false,
  error = null,
  onCancel,
  onConfirm,
}) {
  const { theme } = useTheme();
  const { textStyles } = theme;
  const styles = useThemedStyles(createStyles);
  const [confirmation, setConfirmation] = useState('');

  useEffect(() => {
    if (visible) {
      setConfirmation('');
    }
  }, [visible, journey?.id]);

  const matches = confirmation === CONFIRMATION;
  const cancel = isPending ? undefined : onCancel;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={cancel ?? (() => {})}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close dialog"
          onPress={cancel}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.dialog}>
          <Text style={textStyles.subheading}>Give up this route?</Text>
          <Text style={textStyles.bodyMuted}>
            {journey
              ? `“${journey.name}” will move to Finished Routes as Given Up. The saved route stays in Saved Routes.`
              : 'This journey will move to Finished Routes as Given Up. The saved route stays in Saved Routes.'}
          </Text>

          <Input
            label="Type GIVE UP to confirm"
            hint="The confirmation must match exactly."
            value={confirmation}
            onChangeText={setConfirmation}
            placeholder="GIVE UP"
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={CONFIRMATION.length}
            editable={!isPending}
          />

          {error ? (
            <Text style={[textStyles.caption, styles.errorText]}>{error}</Text>
          ) : null}

          <View style={styles.actions}>
            <Button
              variant="secondary"
              size="sm"
              label="Cancel"
              disabled={isPending}
              onPress={onCancel}
            />
            <Button
              variant="destructive"
              size="sm"
              label="Give Up"
              loading={isPending}
              disabled={!matches || isPending}
              onPress={() => {
                if (matches) {
                  onConfirm();
                }
              }}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.md,
      backgroundColor: 'rgba(0, 0, 0, 0.45)',
    },
    dialog: {
      width: '100%',
      maxWidth: 480,
      gap: spacing.md,
      padding: spacing.md,
      borderRadius: 16,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    errorText: {
      color: colors.error,
    },
    actions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: spacing.sm,
    },
  });
