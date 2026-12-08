import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fontSizes, fontWeights, spacing, surfaces, textStyles } from '../theme';

export function StatCard({ icon, label, value, accent = 'primary' }) {
  const isSecondary = accent === 'secondary';

  return (
    <View style={[surfaces.card, styles.card]}>
      <View
        style={[
          styles.iconBadge,
          { backgroundColor: isSecondary ? colors.secondaryLight : colors.primaryLight },
        ]}
      >
        <Ionicons
          name={icon}
          size={18}
          color={isSecondary ? colors.secondary : colors.primary}
        />
      </View>
      <Text style={styles.value}>{value}</Text>
      <Text style={textStyles.caption}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexBasis: '45%',
    flexGrow: 1,
    gap: spacing.xs,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  value: {
    fontSize: fontSizes.xl,
    fontWeight: fontWeights.bold,
    color: colors.text,
  },
});
