import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '../components';
import { AuthLayout, AuthMessage } from '../features/auth/AuthLayout';
import { exchangeCodeForSession } from '../features/auth/authApi';
import { getAuthErrorMessage } from '../features/auth/errors';
import { useTheme } from '../providers/ThemeProvider';
import { spacing } from '../theme';

/**
 * Fallback for an OAuth redirect that opens the app directly instead of being
 * intercepted by the in-app browser. The normal Google flow still exchanges
 * its code in googleAuth.native.js.
 */
export default function AuthCallbackScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { theme } = useTheme();
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const handledRef = useRef(false);

  const code = typeof params.code === 'string' ? params.code : '';
  const errorDescription =
    typeof params.error_description === 'string'
      ? params.error_description
      : '';
  const errorCode = typeof params.error === 'string' ? params.error : '';

  useEffect(() => {
    if (handledRef.current) {
      return;
    }

    if (errorDescription || errorCode) {
      handledRef.current = true;
      setError(errorDescription || errorCode);
      setStatus('error');
      return;
    }

    if (!code) {
      setStatus('idle');
      return;
    }

    handledRef.current = true;

    exchangeCodeForSession(code)
      .then(() => {
        setStatus('success');
        router.replace('/');
      })
      .catch(exchangeError => {
        setError(getAuthErrorMessage(exchangeError));
        setStatus('error');
      });
  }, [code, errorCode, errorDescription, router]);

  return (
    <AuthLayout
      title={status === 'error' ? 'Sign-in interrupted' : 'Finishing sign-in'}
      subtitle={
        status === 'error'
          ? 'The Google sign-in could not be completed.'
          : 'One moment while we restore your session.'
      }
    >
      {status === 'loading' ? (
        <View style={styles.loading}>
          <ActivityIndicator color={theme.colors.primary} />
          <Text style={{ color: theme.colors.textMuted }}>
            Connecting to your account…
          </Text>
        </View>
      ) : null}

      {status === 'idle' ? (
        <AuthMessage tone="info">
          No authorization code was found. If you are already signed in, you can
          continue to the app.
        </AuthMessage>
      ) : null}

      {status === 'error' ? <AuthMessage>{error}</AuthMessage> : null}

      {status !== 'loading' ? (
        <>
          <Button
            label={status === 'error' ? 'Back to sign in' : 'Continue'}
            onPress={() =>
              router.replace(status === 'error' ? '/sign-in' : '/')
            }
            fullWidth
          />
        </>
      ) : null}
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  loading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
});
