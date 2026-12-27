import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FloatingInput } from '@/components/ui/floating-input';

import { PasswordInput } from '../../components';
import { StatefulButton } from '../../components/ui/stateful-button';
import {
  AuthDivider,
  AuthLayout,
  AuthLink,
  AuthMessage,
} from '../../features/auth/AuthLayout';
import { GoogleButton } from '../../features/auth/GoogleButton';
import { signInWithEmail } from '../../features/auth/authApi';
import { getAuthErrorMessage } from '../../features/auth/errors';
import {
  getPendingVerification,
  getRememberedEmail,
  rememberEmail,
  savePendingVerification,
} from '../../features/auth/storage';
import {
  normalizeEmail,
  validateEmail,
} from '../../features/auth/validation';
import { useTheme } from '../../providers/ThemeProvider';
import { spacing } from '../../theme';

export default function SignInScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { theme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({
    email: null,
    password: null,
  });
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(null);

  useEffect(() => {
    let active = true;
    const paramEmail =
      typeof params.email === 'string' ? params.email : '';

    if (!paramEmail) {
      getRememberedEmail().then(value => {
        if (active) {
          setEmail(current => current || value);
        }
      });
    } else {
      setEmail(current => current || paramEmail);
    }

    getPendingVerification().then(value => {
      if (active) {
        setPending(value);
      }
    });

    return () => {
      active = false;
    };
  }, [params.email]);

  const handleSignIn = async () => {
    if (loading) {
      return;
    }

    setError(null);

    const emailError = validateEmail(email);
    const passwordError = password ? null : 'Enter your password.';

    setFieldErrors({ email: emailError, password: passwordError });

    if (emailError || passwordError) {
      return new Error('Fix the highlighted fields.');
    }

    setLoading(true);

    try {
      await signInWithEmail({ email, password });
      await rememberEmail(email);
      // Do not navigate home here: the root layout waits for the profile to
      // load and sends the user to onboarding or home based on that state.
    } catch (signInError) {
      const message = getAuthErrorMessage(signInError);
      setError(message);

      if (/verify your email/i.test(message)) {
        const pendingVerification = {
          email: normalizeEmail(email),
          name: '',
        };
        await savePendingVerification(pendingVerification);
        setPending(pendingVerification);
      }

      return signInError;
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to pick up your journey where you left off."
      footer={
        <View style={styles.footerRow}>
          <Text style={{ color: theme.colors.textMuted }}>
            New to Walk the World?
          </Text>
          <AuthLink
            label="Create an account"
            onPress={() => router.push('/sign-up')}
          />
        </View>
      }
    >
      {pending ? (
        <View
          style={[
            styles.pending,
            {
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surfaceInset,
            },
          ]}
        >
          <Text style={{ color: theme.colors.text }}>
            Email verification is pending for {pending.email}.
          </Text>
          <AuthLink
            label="Enter your verification code"
            onPress={() =>
              router.push({
                pathname: '/verify-email',
                params: { email: pending.email, name: pending.name },
              })
            }
          />
        </View>
      ) : null}

      <FloatingInput
        label="Email"
        value={email}
        onChangeText={value => {
          setEmail(value);
          setFieldErrors(current => ({ ...current, email: null }));
        }}
        error={fieldErrors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
      />

      <PasswordInput
        label="Password"
        value={password}
        onChangeText={value => {
          setPassword(value);
          setFieldErrors(current => ({ ...current, password: null }));
        }}
        error={fieldErrors.password}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={handleSignIn}
      />

      <View style={styles.inlineRow}>
        <AuthLink
          label="Forgot password?"
          onPress={() => router.push('/forgot-password')}
        />
      </View>

      <AuthMessage>{error}</AuthMessage>

      <StatefulButton
        loadingText="Signing in…"
        successText="Signed in"
        errorText="Try again"
        block
        onPress={async () => {
          const failure = await handleSignIn();

          if (failure) {
            throw failure;
          }
        }}
      >
        Sign in
      </StatefulButton>

      <AuthDivider />

      <GoogleButton disabled={loading} onError={setError} />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  pending: {
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    gap: spacing.xs,
  },
  inlineRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
});
