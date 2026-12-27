import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FloatingInput } from '@/components/ui/floating-input';

import {
  AppHeader,
  Button,
  Card,
  OTPInput,
  Screen,
} from '../../components';
import { StatefulButton } from '../../components/ui/stateful-button';
import { useSectionBack } from '../../hooks/useSectionBack';
import { useAuth } from '../../providers/AuthProvider';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import {
  resendEmailChange,
  updateEmail,
  verifyEmailChange,
} from '../auth/authApi';
import { getAuthErrorMessage } from '../auth/errors';
import { useResendCountdown } from '../auth/useResendCountdown';
import {
  normalizeEmail,
  sanitizeOtp,
  validateEmail,
} from '../auth/validation';
import { spacing } from '../../theme';

const CODE_LENGTH = 6;

/** Caption error with a leading (!) indicator. */
function ErrorMessage({ children }) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  return (
    <View style={styles.errorRow}>
      <Ionicons name="alert-circle" size={15} color={colors.error} />
      <Text style={[textStyles.caption, styles.errorText]}>{children}</Text>
    </View>
  );
}

function initialCooldown(sentAt) {
  const elapsed = Date.now() - Date.parse(sentAt ?? '');

  if (!Number.isFinite(elapsed)) {
    return 60;
  }

  return Math.max(0, 60 - Math.floor(elapsed / 1000));
}

/**
 * Starts and confirms a Supabase email change. Supabase emails the
 * confirmation (to the new address, and to the current one when Secure email
 * change is enabled); the pending address is verified with its six-digit code
 * or the link in the email.
 */
export function ChangeEmailScreen() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);
  const pendingOnMount = user?.new_email ?? '';
  const [newEmail, setNewEmail] = useState('');
  const [pendingEmail, setPendingEmail] = useState(pendingOnMount);
  const [phase, setPhase] = useState(pendingOnMount ? 'verify' : 'request');
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);
  const [requesting, setRequesting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [success, setSuccess] = useState(false);
  const { seconds, canResend, restart } = useResendCountdown(
    pendingOnMount ? initialCooldown(user?.email_change_sent_at) : 60,
  );
  const inFlightRef = useRef(false);

  // The confirmation link changes the session's email in the background, so
  // reflect that here instead of leaving a stale "pending" panel.
  useEffect(() => {
    if (
      phase === 'verify' &&
      pendingEmail &&
      normalizeEmail(user?.email ?? '') === pendingEmail
    ) {
      setSuccess(true);
    }
  }, [pendingEmail, phase, user?.email]);

  const goBack = useSectionBack();

  const handleRequest = async () => {
    if (requesting) {
      return;
    }

    setError(null);
    setInfo(null);
    const emailError = validateEmail(newEmail);

    if (emailError) {
      setError(emailError);
      return new Error(emailError);
    }

    const normalized = normalizeEmail(newEmail);

    if (normalized === normalizeEmail(user?.email ?? '')) {
      setError('That is already your email address.');
      return new Error('That is already your email address.');
    }

    setRequesting(true);

    try {
      await updateEmail(normalized);
      setPendingEmail(normalized);
      setNewEmail('');
      setCode('');
      setPhase('verify');
      setInfo(
        `Confirmation sent to ${normalized}. Open the link in the email or enter its six-digit code below.`,
      );
      restart(60);
    } catch (requestError) {
      setError(
        getAuthErrorMessage(
          requestError,
          'Could not start the email change. Try again.',
        ),
      );
      return requestError;
    } finally {
      setRequesting(false);
    }
  };

  const handleVerify = async value => {
    const token = sanitizeOtp(value, CODE_LENGTH);

    if (
      token.length !== CODE_LENGTH ||
      !pendingEmail ||
      inFlightRef.current
    ) {
      return;
    }

    inFlightRef.current = true;
    setVerifying(true);
    setError(null);

    try {
      await verifyEmailChange({ email: pendingEmail, token });
      setSuccess(true);
    } catch (verifyError) {
      setError(
        getAuthErrorMessage(
          verifyError,
          'Could not confirm the email change. Check the code and try again.',
        ),
      );
      setCode('');
      return verifyError;
    } finally {
      inFlightRef.current = false;
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (!canResend || resending || !pendingEmail) {
      return;
    }

    setResending(true);
    setError(null);
    setInfo(null);

    try {
      await resendEmailChange(pendingEmail);
      restart(60);
      setInfo(`A new confirmation was sent to ${pendingEmail}.`);
      setCode('');
    } catch (resendError) {
      setError(
        getAuthErrorMessage(
          resendError,
          'Could not resend the confirmation. Try again shortly.',
        ),
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <Screen
      scrollable
      contentContainerStyle={styles.screen}
      header={<AppHeader onBack={goBack} />}
    >

      <View style={styles.header}>
        <Text style={textStyles.title}>Change email address</Text>
        <Text style={textStyles.bodyMuted}>
          Currently signed in as {user?.email ?? 'your account'}.
        </Text>
      </View>

      {success ? (
        <Card style={styles.successCard}>
          <View style={[styles.successIcon, { backgroundColor: colors.surfaceInset }]}>
            <Ionicons name="checkmark-circle" size={26} color={colors.success} />
          </View>
          <Text style={textStyles.subheading}>Email updated</Text>
          <Text style={textStyles.bodyMuted}>
            {pendingEmail} is now the email for your account. Use it the next
            time you sign in.
          </Text>
          <Button
            variant="secondary"
            label="Back to Privacy & Security"
            icon="arrow-back"
            onPress={goBack}
            style={styles.alignStart}
          />
        </Card>
      ) : phase === 'verify' ? (
        <Card style={styles.formCard}>
          <View style={styles.pendingRow}>
            <View style={[styles.iconBadge, { backgroundColor: colors.surfaceInset }]}>
              <Ionicons name="mail-unread-outline" size={18} color={colors.primary} />
            </View>
            <View style={styles.pendingText}>
              <Text style={textStyles.body}>Confirm {pendingEmail}</Text>
              <Text style={textStyles.caption}>
                The address changes only after it is confirmed.
              </Text>
            </View>
          </View>

          <OTPInput
            value={code}
            onChangeText={value => {
              setCode(value);
              setError(null);
            }}
            onComplete={handleVerify}
            disabled={verifying}
            error={error}
            accent={colors.primary}
            autoFocus
            helperText="You can paste the entire code from your email."
          />

          <View style={styles.resendRow}>
            <Text style={textStyles.caption}>Didn't get it?</Text>
            {canResend ? (
              <Button
                variant="ghost"
                size="sm"
                label={resending ? 'Sending…' : 'Resend code'}
                disabled={resending}
                onPress={handleResend}
              />
            ) : (
              <Text style={textStyles.caption}>Resend in {seconds}s</Text>
            )}
          </View>

          <StatefulButton
            loadingText="Confirming…"
            successText="Email confirmed"
            errorText="Try again"
            block
            disabled={verifying || code.length !== CODE_LENGTH}
            onPress={async () => {
              const failure = await handleVerify(code);

              if (failure) {
                throw failure;
              }
            }}
          >
            Confirm email change
          </StatefulButton>

          <Text style={textStyles.caption}>
            If Secure email change is enabled for this project, both the new
            and current addresses must confirm. Follow the instructions in each
            email.
          </Text>
        </Card>
      ) : (
        <Card style={styles.formCard}>
          <FloatingInput
            label="New email address"
            value={newEmail}
            onChangeText={setNewEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="go"
            onSubmitEditing={handleRequest}
            editable={!requesting}
          />

          <Text style={textStyles.caption}>
            Supabase sends a confirmation before changing your address. With
            Secure email change enabled, your current address also has to
            confirm.
          </Text>

          <StatefulButton
            loadingText="Sending…"
            successText="Confirmation sent"
            errorText="Try again"
            block
            disabled={requesting}
            onPress={async () => {
              const failure = await handleRequest();

              if (failure) {
                throw failure;
              }
            }}
          >
            Send confirmation
          </StatefulButton>
        </Card>
      )}

      {!success ? (
        <>
          {info ? (
            <Text style={[textStyles.caption, styles.infoText]}>{info}</Text>
          ) : null}
          {phase === 'request' && error ? (
            <ErrorMessage>{error}</ErrorMessage>
          ) : null}
          {phase === 'verify' && error ? (
            <ErrorMessage>{error}</ErrorMessage>
          ) : null}
        </>
      ) : null}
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
    pendingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    iconBadge: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pendingText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    resendRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    infoText: {
      marginTop: spacing.sm,
      color: colors.success,
    },
    errorRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.xs,
      marginTop: spacing.sm,
    },
    errorText: {
      flex: 1,
      color: colors.error,
    },
    alignStart: {
      alignSelf: 'flex-start',
      marginTop: spacing.xs,
    },
  });
