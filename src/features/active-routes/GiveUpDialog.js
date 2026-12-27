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
import { StatefulButton } from '../../components/ui/stateful-button';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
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
  const styles = useResponsiveThemedStyles(createStyles);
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
          <Text style={textStyles.subheading}>Give up this route?</Text>
          <Text style={textStyles.bodyMuted}>
            {journey
              ? `“${journey.name}” will move to Finished Routes as Given Up. The saved route stays in Saved Routes.`
              : 'This journey will move to Finished Routes as Given Up. The saved route stays in Saved Routes.'}
          </Text>

          <FloatingInput
            label="Type GIVE UP to confirm"
            helper="The confirmation must match exactly."
            value={confirmation}
            onChangeText={setConfirmation}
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
            <StatefulButton
              size="sm"
              color={theme.colors.error}
              loadingText="Giving up…"
              state={isPending ? 'loading' : 'idle'}
              disabled={!matches || isPending}
              onPress={() => {
                if (matches) {
                  onConfirm();
                }
              }}
            >
              Give Up
            </StatefulButton>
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
  });
