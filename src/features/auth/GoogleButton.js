import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';

import { Button } from '../../components';
import { useAuth } from '../../providers/AuthProvider';
import { useTheme } from '../../providers/ThemeProvider';

/**
 * Google OAuth entry point used by both sign-in and registration. Delegates to
 * the existing platform-specific googleAuth implementation through AuthProvider.
 */
export function GoogleButton({ disabled = false, onError }) {
  const { signInWithGoogle } = useAuth();
  const { theme } = useTheme();
  const [loading, setLoading] = useState(false);

  const handlePress = async () => {
    if (loading) {
      return;
    }

    setLoading(true);
    onError?.(null);

    try {
      const result = await signInWithGoogle();

      if (result?.status === 'cancelled') {
        onError?.('Google sign-in was cancelled.');
      }
    } catch (error) {
      onError?.(error?.message ?? 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      variant="secondary"
      label={loading ? 'Connecting…' : 'Continue with Google'}
      iconElement={
        <Ionicons name="logo-google" size={18} color={theme.colors.text} />
      }
      onPress={handlePress}
      loading={loading}
      disabled={disabled}
      fullWidth
    />
  );
}
