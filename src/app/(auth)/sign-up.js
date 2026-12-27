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
import { registerWithEmail } from '../../features/auth/authApi';
import { getAuthErrorMessage } from '../../features/auth/errors';
import {
  getRememberedEmail,
  rememberEmail,
  savePendingVerification,
} from '../../features/auth/storage';
import {
  normalizeEmail,
  validateEmail,
  validatePassword,
  validatePasswordConfirmation,
} from '../../features/auth/validation';
import { useTheme } from '../../providers/ThemeProvider';
import { spacing } from '../../theme';

export default function SignUpScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { theme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const paramEmail =
      typeof params.email === 'string' ? params.email : '';

    if (paramEmail) {
      setEmail(current => current || paramEmail);
      return () => {
        active = false;
      };
    }

    getRememberedEmail().then(value => {
      if (active) {
        setEmail(current => current || value);
      }
    });

    return () => {
      active = false;
    };
  }, [params.email]);

  const handleCreateAccount = async () => {
    if (loading) {
      return;
    }

    setError(null);

    const nextErrors = {
      email: validateEmail(email),
      password: validatePassword(password),
      confirmation: validatePasswordConfirmation(password, confirmation),
    };

    setFieldErrors(nextErrors);

    if (Object.values(nextErrors).some(Boolean)) {
      return new Error('Fix the highlighted fields.');
    }

    setLoading(true);

    try {
      const data = await registerWithEmail({ email, password });
      const normalizedEmail = normalizeEmail(email);
      await rememberEmail(normalizedEmail);

      if (data.session) {
        router.replace('/onboarding');
        return;
      }

      await savePendingVerification({ email: normalizedEmail });
      router.replace({
        pathname: '/verify-email',
        params: { email: normalizedEmail },
      });
    } catch (signUpError) {
      setError(getAuthErrorMessage(signUpError));
      return signUpError;
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start your walk across America. You can personalize your profile next."
      footer={
        <View style={styles.footerRow}>
          <Text style={{ color: theme.colors.textMuted }}>
            Already have an account?
          </Text>
          <AuthLink
            label="Sign in"
            onPress={() => router.replace('/sign-in')}
          />
        </View>
      }
    >
      <FloatingInput
        label="Email"
        value={email}
        onChangeText={value => {
          setEmail(value);
          setFieldErrors(current => ({ ...current, email: null }));
        }}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        error={fieldErrors.email}
      />

      <PasswordInput
        label="Password"
        value={password}
        onChangeText={value => {
          setPassword(value);
          setFieldErrors(current => ({
            ...current,
            password: null,
            confirmation: null,
          }));
        }}
        requirements
        showStrength={false}
        error={fieldErrors.password}
        autoComplete="new-password"
        textContentType="newPassword"
      />

      <PasswordInput
        label="Confirm password"
        value={confirmation}
        onChangeText={value => {
          setConfirmation(value);
          setFieldErrors(current => ({ ...current, confirmation: null }));
        }}
        confirmOf={password}
        error={fieldErrors.confirmation}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={handleCreateAccount}
      />

      <AuthMessage>{error}</AuthMessage>

      <StatefulButton
        loadingText="Creating account…"
        successText="Account created"
        errorText="Try again"
        block
        onPress={async () => {
          const failure = await handleCreateAccount();

          if (failure) {
            throw failure;
          }
        }}
      >
        Create Account
      </StatefulButton>

      <AuthDivider label="or sign up with" />

      <GoogleButton disabled={loading} onError={setError} />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
});
