import { Ionicons } from '@expo/vector-icons';
import { useRouter, useSegments } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BOTTOM_NAV_SECTIONS } from '../config/navigation';
import { useKeyboardVisible } from '../hooks/useKeyboardVisible';
import { useNavigationSection } from '../providers/NavigationSectionProvider';
import { useTheme } from '../providers/ThemeProvider';
import { useResponsive } from '../responsive';

// Mirrors the tabs navigator's bar so the two never look different when a
// secondary screen swaps one for the other.
const BAR_HEIGHT = 56;
const BAR_HEIGHT_TABLET = 64;
const ICON_SIZE = 22;

/**
 * Bottom navigation rendered by the app shell on every secondary screen -
 * both root-level pages and nested pages such as Profile -> Privacy. It keeps
 * showing the section the user came from and switches to another section's
 * root page when one is pressed.
 */
export function AppBottomNav() {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const responsive = useResponsive();
  const router = useRouter();
  const segments = useSegments();
  const keyboardVisible = useKeyboardVisible();
  const { activeSection, setActiveSection } = useNavigationSection();
  const { colors } = theme;

  if (keyboardVisible) {
    return null;
  }

  const iconSize = responsive.isTabletUp ? 24 : ICON_SIZE;
  const barHeight =
    (responsive.isTabletUp ? BAR_HEIGHT_TABLET : BAR_HEIGHT) +
    Math.min(24, Math.max(0, (responsive.fontScale ?? 1) - 1) * 24);

  const insideTabs = segments[0] === '(tabs)';

  const handlePress = (section) => {
    setActiveSection(section.key);

    // Outside the tabs, pop the secondary screens first so the existing tabs
    // navigator is reused. Inside the tabs, only a press on the current
    // section pops its nested stack - switching sections keeps their state,
    // just like the tabs bar.
    if (!insideTabs || section.key === activeSection) {
      router.dismissAll();
    }

    router.navigate(section.href);
  };

  return (
    <View
      role="tablist"
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: barHeight + insets.bottom,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
        },
      ]}
    >
      {BOTTOM_NAV_SECTIONS.map((section) => {
        const active = activeSection === section.key;

        return (
          <Pressable
            key={section.key}
            accessibilityRole="tab"
            accessibilityLabel={section.title}
            accessibilityState={{ selected: active }}
            aria-selected={active}
            android_ripple={{ color: colors.surfaceInset, borderless: true }}
            onPress={() => handlePress(section)}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
          >
            <View style={styles.iconSlot}>
              <Ionicons
                name={active ? section.icon.active : section.icon.inactive}
                size={iconSize}
                color={active ? colors.primary : colors.textMuted}
              />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 5,
  },
  iconSlot: {
    width: 31,
    height: 28,
    // Matches the tabs bar's tabBarIconStyle offset so icons sit at the
    // same height when a secondary screen swaps one bar for the other.
    marginTop: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
