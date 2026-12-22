import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, PasswordInput } from '../../components';
import {
  AuthLayout,
  AuthLink,
  AuthMessage,
} from '../../features/auth/AuthLayout';
import {
  signOutOfSupabase,
  updatePassword,
} from '../../features/auth/authApi';
import { getAuthErrorMessage } from '../../features/auth/errors';
import { useAuthComponentColors } from '../../features/auth/useAuthComponentColors';
import {
  validatePassword,
  validatePasswordConfirmation,
} from '../../features/auth/validation';
import { spacing } from '../../theme';

export default function ResetPasswordScreen() {
  const router = useRouter();
  const componentColors = useAuthComponentColors();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({
    password: null,
    confirmation: null,
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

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
      return;
    }

    setLoading(true);

    try {
      await updatePassword(password);

      // Do not leave the recovery session active after the password changes.
      await signOutOfSupabase().catch(() => {});
      setPassword('');
      setConfirmation('');
      setSuccess(true);
    } catch (updateError) {
      setError(getAuthErrorMessage(updateError));
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <AuthLayout
        title="Password updated"
        subtitle="Your password has been changed. Sign in with your new password to continue."
      >
        <AuthMessage tone="success">
          You can now use your new password on any device.
        </AuthMessage>

        <Button
          label="Return to sign in"
          onPress={() => router.replace('/sign-in')}
          fullWidth
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Enter a strong password and confirm it below."
    >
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
        autoComplete="new-password"
        textContentType="newPassword"
        colors={componentColors}
      />

      <View style={{ marginTop: spacing.sm }}>
        <PasswordInput
          label="Confirm new password"
          value={confirmation}
          onChangeText={value => {
            setConfirmation(value);
            setFieldErrors(current => ({ ...current, confirmation: null }));
          }}
          error={fieldErrors.confirmation}
          confirmOf={password}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={handleUpdate}
          colors={componentColors}
        />
      </View>

      <AuthMessage>{error}</AuthMessage>

      <Button
        label="Update Password"
        onPress={handleUpdate}
        loading={loading}
        fullWidth
      />

      <AuthLink
        label="Request a new recovery code"
        onPress={() => router.replace('/forgot-password')}
        style={{ alignSelf: 'center' }}
      />
    </AuthLayout>
  );
}
