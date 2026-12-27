import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FloatingInput } from '@/components/ui/floating-input';

import { OtpInput } from '../../components';
import { StatefulButton } from '../../components/ui/stateful-button';
import {
  AuthLayout,
  AuthLink,
  AuthMessage,
} from '../../features/auth/AuthLayout';
import {
  requestRecoveryCode,
  verifyRecoveryCode,
} from '../../features/auth/authApi';
import { getAuthErrorMessage } from '../../features/auth/errors';
import { useResendCountdown } from '../../features/auth/useResendCountdown';
import {
  normalizeEmail,
  sanitizeOtp,
  validateEmail,
} from '../../features/auth/validation';
import { useTheme } from '../../providers/ThemeProvider';
import { spacing } from '../../theme';

const CODE_LENGTH = 6;
const GENERIC_MESSAGE =
  'If an account exists for that email, a six-digit recovery code is on its way.';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const [phase, setPhase] = useState('request');
  const [email, setEmail] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const { seconds, canResend, restart } = useResendCountdown(0);
  const attemptRef = useRef(0);
  const inFlightRef = useRef(false);

  const handleRequest = async () => {
    if (loading) {
      return;
    }

    setError(null);
    const emailError = validateEmail(email);

    if (emailError) {
      setError(emailError);
      return new Error(emailError);
    }

    setLoading(true);

    try {
      const normalized = normalizeEmail(email);
      await requestRecoveryCode(normalized);
      setSubmittedEmail(normalized);
      setPhase('verify');
      setCode('');
      setInfo(GENERIC_MESSAGE);
      restart();
    } catch (requestError) {
      setError(getAuthErrorMessage(requestError));
      return requestError;
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async value => {
    const token = sanitizeOtp(value, CODE_LENGTH);

    if (
      token.length !== CODE_LENGTH ||
      !submittedEmail ||
      inFlightRef.current
    ) {
      return;
    }

    inFlightRef.current = true;
    const attempt = attemptRef.current + 1;
    attemptRef.current = attempt;
    setVerifying(true);
    setError(null);

    try {
      await verifyRecoveryCode({ email: submittedEmail, token });

      if (attempt === attemptRef.current) {
        router.replace('/reset-password');
      }
    } catch (verifyError) {
      if (attempt === attemptRef.current) {
        setError(getAuthErrorMessage(verifyError));
        setCode('');
      }

      return verifyError;
    } finally {
      inFlightRef.current = false;

      if (attempt === attemptRef.current) {
        setVerifying(false);
      }
    }
  };

  const handleResend = async () => {
    if (!canResend || loading || !submittedEmail) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await requestRecoveryCode(submittedEmail);
      setInfo(GENERIC_MESSAGE);
      setCode('');
      restart();
    } catch (resendError) {
      setError(getAuthErrorMessage(resendError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle={
        phase === 'request'
          ? 'Enter the email on your account and we will send a six-digit recovery code.'
          : `Enter the code sent to ${submittedEmail}.`
      }
    >
      {phase === 'request' ? (
        <>
          <FloatingInput
            label="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="go"
            onSubmitEditing={handleRequest}
          />

          <AuthMessage>{error}</AuthMessage>

          <StatefulButton
            loadingText="Sending…"
            successText="Code sent"
            errorText="Try again"
            block
            onPress={async () => {
              const failure = await handleRequest();

              if (failure) {
                throw failure;
              }
            }}
          >
            Send Recovery Code
          </StatefulButton>

          <AuthLink
            label="Back to sign in"
            onPress={() => router.replace('/sign-in')}
            style={styles.centered}
          />
        </>
      ) : (
        <>
          <AuthMessage tone="info">{info}</AuthMessage>

          <OtpInput
            value={code}
            onChangeText={value => {
              setCode(value);
              setError(null);
            }}
            onComplete={handleVerify}
            disabled={verifying}
            autoFocus
          />

          <AuthMessage>{error}</AuthMessage>

          <StatefulButton
            loadingText="Checking code…"
            successText="Code verified"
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
            Verify Code
          </StatefulButton>

          <View style={styles.row}>
            <Text style={{ color: theme.colors.textMuted }}>
              Didn't get it?
            </Text>
            {canResend ? (
              <AuthLink
                label={loading ? 'Sending…' : 'Resend code'}
                onPress={handleResend}
                disabled={loading}
              />
            ) : (
              <Text style={{ color: theme.colors.textMuted }}>
                Resend in {seconds}s
              </Text>
            )}
          </View>

          <AuthLink
            label="Use a different email"
            onPress={() => {
              // Ignore any verification that is still in flight for the old
              // address.
              attemptRef.current += 1;
              setPhase('request');
              setCode('');
              setError(null);
              setInfo(null);
            }}
            style={styles.centered}
          />
        </>
      )}
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  centered: {
    alignSelf: 'center',
  },
});
