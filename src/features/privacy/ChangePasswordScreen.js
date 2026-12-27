import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  Button,
  Card,
  PasswordInput,
  Screen,
} from '../../components';
import { StatefulButton } from '../../components/ui/stateful-button';
import { useSectionBack } from '../../hooks/useSectionBack';
import { useAuth } from '../../providers/AuthProvider';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { updatePassword } from '../auth/authApi';
import { getAuthErrorMessage } from '../auth/errors';
import {
  validatePassword,
  validatePasswordConfirmation,
} from '../auth/validation';
import { spacing } from '../../theme';

/**
 * Updates the signed-in user's password through Supabase Auth. The current
 * password field is optional: it is forwarded when the project requires it,
 * and left empty for accounts that only ever used Google sign-in.
 */
export function ChangePasswordScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [fieldErrors, setFieldErrors] = useState({
    password: null,
    confirmation: null,
  });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const goBack = useSectionBack();

  const handleUpdate = async () => {
    if (loading || success) {
      return;
    }

    setError(null);
    const passwordError = validatePassword(password);
    const confirmationError = validatePasswordConfirmation(
      password,
      confirmation,
    );

    setFieldErrors({
      password: passwordError,
      confirmation: confirmationError,
    });

    if (passwordError || confirmationError) {
      return new Error('Fix the highlighted fields.');
    }

    setLoading(true);

    try {
      await updatePassword(password, currentPassword || undefined);
      setCurrentPassword('');
      setPassword('');
      setConfirmation('');
      setSuccess(true);
    } catch (updateError) {
      setError(
        getAuthErrorMessage(
          updateError,
          'Could not update your password. Try again.',
        ),
      );
      return updateError;
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen
      scrollable
      contentContainerStyle={styles.screen}
      header={<AppHeader onBack={goBack} />}
    >

      <View style={styles.header}>
        <Text style={textStyles.title}>Change password</Text>
        <Text style={textStyles.bodyMuted}>
          Choose a new password for {user?.email ?? 'your account'}.
        </Text>
      </View>

      {success ? (
        <Card style={styles.successCard}>
          <View style={[styles.successIcon, { backgroundColor: colors.surfaceInset }]}>
            <Ionicons name="checkmark-circle" size={26} color={colors.success} />
          </View>
          <Text style={textStyles.subheading}>Password updated</Text>
          <Text style={textStyles.bodyMuted}>
            Use your new password the next time you sign in. Other devices that
            are already signed in stay signed in; you can end those sessions
            from Privacy &amp; Security.
          </Text>
          <Button
            variant="secondary"
            label="Back to Privacy & Security"
            icon="arrow-back"
            onPress={goBack}
            style={styles.alignStart}
          />
        </Card>
      ) : (
        <Card style={styles.formCard}>
          <PasswordInput
            label="Current password (optional)"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            showStrength={false}
            editable={!loading}
            autoComplete="current-password"
            textContentType="password"
          />
          <Text style={textStyles.caption}>
            Only needed if this account already has a password and your project
            requires it for password changes. Google-only accounts can leave it
            empty.
          </Text>

          <PasswordInput
            label="New password"
            value={password}
            onChangeText={value => {
              setPassword(value);
              setFieldErrors(current => ({
                ...current,
                password: null,
                confirmation: null,
              }));
            }}
            error={fieldErrors.password}
            requirements
            showStrength={false}
            editable={!loading}
            autoComplete="new-password"
            textContentType="newPassword"
          />

          <PasswordInput
            label="Confirm new password"
            value={confirmation}
            onChangeText={value => {
              setConfirmation(value);
              setFieldErrors(current => ({ ...current, confirmation: null }));
            }}
            error={fieldErrors.confirmation}
            confirmOf={password}
            editable={!loading}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={handleUpdate}
          />

          {error ? (
            <Text style={[textStyles.caption, styles.errorText]}>{error}</Text>
          ) : null}

          <StatefulButton
            loadingText="Updating…"
            successText="Password updated"
            errorText="Try again"
            block
            onPress={async () => {
              const failure = await handleUpdate();

              if (failure) {
                throw failure;
              }
            }}
          >
            Update password
          </StatefulButton>

          <Button
            variant="ghost"
            size="sm"
            label="Forgot your password? Send a recovery code"
            icon="help-circle-outline"
            onPress={() => router.navigate('/forgot-password')}
            disabled={loading}
          />
        </Card>
      )}
    </Screen>
  );
}

const createStyles = ({ colors }, responsive) =>
  StyleSheet.create({
    screen: {
      width: '100%',
      maxWidth: responsive.contentMaxWidth,
      alignSelf: 'center',
      paddingBottom: spacing.xxl,
    },
    header: {
      gap: spacing.xs,
      marginTop: responsive.isCompact ? spacing.md : spacing.lg,
    },
    formCard: {
      marginTop: spacing.lg,
      gap: spacing.md,
    },
    successCard: {
      marginTop: spacing.lg,
      gap: spacing.sm,
      alignItems: 'flex-start',
    },
    successIcon: {
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: 'center',
      justifyContent: 'center',
    },
    errorText: {
      color: colors.error,
    },
    alignStart: {
      alignSelf: 'flex-start',
      marginTop: spacing.xs,
    },
  });
