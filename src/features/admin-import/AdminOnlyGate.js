import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, LoadingState, Screen } from '../../components';
import { useSectionBack } from '../../hooks/useSectionBack';
import { useAuth } from '../../providers/AuthProvider';
import {
  useResponsiveThemedStyles,
  useTheme,
} from '../../providers/ThemeProvider';
import { spacing } from '../../theme';

/**
 * Reuses the existing administrator authorization (useAuth().isAdmin, backed
 * by the `admins` table) for every Admin Import Map route, including direct
 * navigation. Renders `children` only for authorized administrators.
 */
export function AdminOnlyGate({ children }) {
  const { isAdmin, isAdminLoading } = useAuth();
  const goBack = useSectionBack();
  const { theme } = useTheme();
  const { textStyles } = theme;
  const styles = useResponsiveThemedStyles(createStyles);

  if (isAdminLoading) {
    return (
      <Screen>
        <View style={styles.wrap}>
          <LoadingState message="Checking administrator access…" />
        </View>
      </Screen>
    );
  }

  if (!isAdmin) {
    return (
      <Screen>
        <View style={styles.wrap}>
          <Card style={styles.card}>
            <Text style={textStyles.subheading}>Administrators only</Text>
            <Text style={textStyles.bodyMuted}>
              Map importing is restricted to authorized administrators. If you
              should have access, ask for your account to be added as an
              administrator.
            </Text>
            <Button
              variant="secondary"
              label="Go back"
              icon="arrow-back"
              onPress={goBack}
              style={styles.action}
            />
          </Card>
        </View>
      </Screen>
    );
  }

  return children;
}

const createStyles = (_, responsive) =>
  StyleSheet.create({
    wrap: {
      flex: 1,
      paddingHorizontal: responsive.gutter,
      paddingTop: spacing.lg,
    },
    card: {
      gap: spacing.sm,
      alignItems: 'flex-start',
    },
    action: {
      marginTop: spacing.xs,
    },
  });
