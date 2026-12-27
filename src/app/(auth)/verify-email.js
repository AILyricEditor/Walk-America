import {
  useCanGoBack,
  useLocalSearchParams,
  useRouter,
} from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button, OTPInput } from '../../components';
import { StatefulButton } from '../../components/ui/stateful-button';
import {
  AuthLayout,
  AuthLink,
  AuthMessage,
} from '../../features/auth/AuthLayout';
import {
  resendSignupCode,
  verifySignupCode,
} from '../../features/auth/authApi';
import {
  getAuthErrorMessage,
  OTP_EXPIRY_MS,
} from '../../features/auth/errors';
import {
  clearPendingVerification,
  getPendingVerification,
  rememberEmail,
} from '../../features/auth/storage';
import { useResendCountdown } from '../../features/auth/useResendCountdown';
import { normalizeEmail, sanitizeOtp } from '../../features/auth/validation';
import { useTheme } from '../../providers/ThemeProvider';
import { spacing } from '../../theme';

const CODE_LENGTH = 6;

export default function VerifyEmailScreen() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const params = useLocalSearchParams();
  const { theme } = useTheme();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [ready, setReady] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const { seconds, canResend, restart } = useResendCountdown(60);
  const attemptRef = useRef(0);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);
  // Supabase gives the same error for a wrong and an expired code, so track
  // when this code was sent to pick the accurate message.
  const codeSentAtRef = useRef(Date.now());

  useEffect(
    () => () => {
      mountedRef.current = false;
    },
    [],
  );

  useEffect(() => {
    let active = true;
    const paramEmail =
      typeof params.email === 'string' ? normalizeEmail(params.email) : '';
    const paramName = typeof params.name === 'string' ? params.name : '';

    if (paramEmail) {
      setEmail(paramEmail);
      setName(paramName);
      setReady(true);
      return () => {
        active = false;
      };
    }

    getPendingVerification().then(pending => {
      if (!active) {
        return;
      }

      if (pending) {
        setEmail(pending.email);
        setName(pending.name);

        const savedAt = Date.parse(pending.savedAt);
        if (Number.isFinite(savedAt)) {
          codeSentAtRef.current = savedAt;
        }
      }

      setReady(true);
    });

    return () => {
      active = false;
    };
  }, [params.email, params.name]);

  const handleVerify = useCallback(
    async value => {
      const token = sanitizeOtp(value, CODE_LENGTH);

      if (
        token.length !== CODE_LENGTH ||
        !email ||
        inFlightRef.current
      ) {
        return;
      }

      inFlightRef.current = true;
      const attempt = attemptRef.current + 1;
      attemptRef.current = attempt;
      setVerifying(true);
      setError(null);
      setInfo(null);

      try {
        await verifySignupCode({ email, token });

        if (!mountedRef.current || attempt !== attemptRef.current) {
          return;
        }

        await clearPendingVerification();
        await rememberEmail(email);
        router.replace('/onboarding');
      } catch (verifyError) {
        if (!mountedRef.current || attempt !== attemptRef.current) {
          return;
        }

        setError(
          getAuthErrorMessage(verifyError, undefined, {
            codeExpired: Date.now() - codeSentAtRef.current >= OTP_EXPIRY_MS,
          }),
        );
        setCode('');

        return verifyError;
      } finally {
        inFlightRef.current = false;

        if (mountedRef.current && attempt === attemptRef.current) {
          setVerifying(false);
        }
      }
    },
    [email, router],
  );

  const handleResend = async () => {
    if (!canResend || resending || verifying || !email) {
      return;
    }

    setResending(true);
    setError(null);
    setInfo(null);

    try {
      await resendSignupCode(email);

      if (mountedRef.current) {
        codeSentAtRef.current = Date.now();
        restart();
        setInfo(`A new code was sent to ${email}.`);
        setCode('');
      }
    } catch (resendError) {
      if (mountedRef.current) {
        setError(getAuthErrorMessage(resendError));
      }
    } finally {
      if (mountedRef.current) {
        setResending(false);
      }
    }
  };

  const goToRegistration = () => {
    const target = {
      pathname: '/sign-up',
      params: email ? { email } : {},
    };

    if (canGoBack) {
      router.back();
    } else {
      router.replace(target);
    }
  };

  if (!ready) {
    return (
      <AuthLayout title="Check your inbox">
        <View style={styles.loading}>
          <ActivityIndicator color={theme.colors.primary} />
          <Text style={{ color: theme.colors.textMuted }}>
            Loading your verification details…
          </Text>
        </View>
      </AuthLayout>
    );
  }

  if (!email) {
    return (
      <AuthLayout
        title="Check your inbox"
        subtitle="Enter the email address you registered with to verify your account."
      >
        <AuthMessage tone="info">
          We could not find a pending verification on this device.
        </AuthMessage>
        <Button
          label="Back to registration"
          onPress={() => router.replace('/sign-up')}
          fullWidth
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Check your inbox"
      subtitle={`We sent a six-digit verification code to ${email}${name ? `, ${name}` : ''}. Enter it below to activate your account.`}
    >
      <OTPInput
        value={code}
        onChangeText={value => {
          setCode(value);
          setError(null);
        }}
        onComplete={handleVerify}
        disabled={verifying}
        // Pass the message itself so the OTP error animation also replays
        // when one error replaces another (for example mismatch → expired).
        error={error}
        autoFocus
        helperText="You can paste the entire code from your email."
      />

      <AuthMessage>{error}</AuthMessage>
      <AuthMessage tone="success">{info}</AuthMessage>

      <StatefulButton
        loadingText="Verifying…"
        successText="Verified"
        errorText="Try again"
        block
        disabled={code.length !== CODE_LENGTH}
        onPress={async () => {
          const failure = await handleVerify(code);

          if (failure) {
            throw failure;
          }
        }}
      >
        Verify Email
      </StatefulButton>

      <View style={styles.resendRow}>
        <Text style={{ color: theme.colors.textMuted }}>
          Didn't get the code?
        </Text>
        {canResend ? (
          <AuthLink
            label={resending ? 'Sending…' : 'Resend code'}
            onPress={handleResend}
            disabled={resending}
          />
        ) : (
          <Text style={{ color: theme.colors.textMuted }}>
            Resend in {seconds}s
          </Text>
        )}
      </View>

      <View style={styles.links}>
        <AuthLink
          label="Change email address"
          onPress={() =>
            router.replace({
              pathname: '/sign-up',
              params: { email },
            })
          }
        />
        <AuthLink label="Back to registration" onPress={goToRegistration} />
      </View>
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
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  links: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
});
