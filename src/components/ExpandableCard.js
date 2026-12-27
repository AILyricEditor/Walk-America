import * as React from 'react';
import {
  Animated,
  LayoutAnimation,
  Platform,
  Pressable,
  StyleSheet,
  UIManager,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../providers/ThemeProvider';
import { radii } from '../theme';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  // Enables LayoutAnimation on older Android architectures; no-op on New Arch.
  // @ts-ignore - not present in all RN type defs
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const ExpandableContext = React.createContext(null);

function useExpandable(name) {
  const ctx = React.useContext(ExpandableContext);
  if (!ctx) throw new Error(`${name} must be used inside <ExpandableCard>`);
  return ctx;
}

/** Card that expands in place to reveal details. */
export function ExpandableCard({
  open,
  defaultOpen = false,
  onOpenChange,
  children,
  style,
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const [inner, setInner] = React.useState(defaultOpen);
  const isOpen = open ?? inner;

  const toggle = React.useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const next = !isOpen;
    if (open === undefined) setInner(next);
    onOpenChange?.(next);
  }, [isOpen, onOpenChange, open]);

  return (
    <ExpandableContext.Provider value={{ open: isOpen, toggle }}>
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.lg,
          },
          style,
        ]}
      >
        {children}
      </View>
    </ExpandableContext.Provider>
  );
}

/** Always-visible header row that toggles the card. */
export function ExpandableCardTrigger({
  children,
  chevron = true,
  style,
}) {
  const { open, toggle } = useExpandable('ExpandableCardTrigger');
  const { theme } = useTheme();
  const { colors } = theme;
  const rotation = React.useRef(new Animated.Value(open ? 1 : 0)).current;

  React.useEffect(() => {
    Animated.timing(rotation, {
      toValue: open ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [open, rotation]);

  const rotate = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={toggle}
      style={({ pressed }) => [
        styles.trigger,
        pressed && { backgroundColor: colors.surfaceInset },
        style,
      ]}
    >
      <View style={styles.triggerContent}>
        {typeof children === 'function' ? children({ open }) : children}
      </View>
      {chevron ? (
        <Animated.View style={{ transform: [{ rotate }] }}>
          <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
        </Animated.View>
      ) : null}
    </Pressable>
  );
}

/** Content revealed when the card is open. */
export function ExpandableCardContent({ children, style }) {
  const { open } = useExpandable('ExpandableCardContent');
  if (!open) return null;
  return <View style={[styles.content, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  triggerContent: {
    flex: 1,
    minWidth: 0,
  },
  content: {
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
});
