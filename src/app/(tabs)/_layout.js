import { Ionicons } from '@expo/vector-icons';
import { Tabs, useSegments } from 'expo-router';
import { Platform, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BOTTOM_NAV_SECTIONS,
  getRouteKind,
  ROUTE_KIND,
} from '../../config/navigation';
import { useTheme } from '../../providers/ThemeProvider';
import { useResponsive } from '../../responsive';

// Content height of the tab bar; the bottom safe-area inset is added on top.
const TAB_BAR_HEIGHT = 56;
const TAB_BAR_HEIGHT_TABLET = 64;
const ICON_SIZE = 22;

const TAB_ICONS = Object.fromEntries(
  BOTTOM_NAV_SECTIONS.map((section) => [section.routeName, section.icon]),
);

function TabBarButton({ style, href, onPress, ...props }) {
  const { theme } = useTheme();

  // On web the button renders as an anchor. Prevent the browser's default
  // navigation for plain left clicks so the router changes the page in place
  // instead of reloading the whole document. Modified clicks (new tab, etc.)
  // still fall through to the browser.
  const handlePress = (event) => {
    if (Platform.OS === 'web' && href != null && event) {
      const hasModifierKey =
        event.metaKey || event.altKey || event.ctrlKey || event.shiftKey;
      const isLeftClick = event.button == null || event.button === 0;
      const target = event.currentTarget?.target;
      const isSelfTarget = [undefined, null, '', 'self'].includes(target);

      if (hasModifierKey || !isLeftClick || !isSelfTarget) {
        return;
      }

      event.preventDefault();
    }

    onPress?.(event);
  };

  return (
    <Pressable
      {...props}
      href={href}
      onPress={handlePress}
      android_ripple={{ color: theme.colors.surfaceInset, borderless: true }}
      style={({ pressed }) => [
        style,
        styles.tabButton,
        pressed && { opacity: 0.7 },
      ]}
    />
  );
}

function tabIcon(name, size = ICON_SIZE) {
  return ({ color, focused }) => (
    <Ionicons
      name={focused ? TAB_ICONS[name].active : TAB_ICONS[name].inactive}
      size={size}
      color={color}
    />
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const segments = useSegments();
  const { theme } = useTheme();
  const responsive = useResponsive();
  const { colors } = theme;
  // Only the four root pages use the tabs bar. Secondary pages (including
  // nested stack pages such as Profile -> Privacy) use the shell bar, so the
  // tabs bar must not stay in the accessibility tree underneath them.
  const showTabBar = getRouteKind(segments) === ROUTE_KIND.ROOT;
  const iconSize = responsive.isTabletUp ? 24 : ICON_SIZE;
  const barHeight =
    (responsive.isTabletUp ? TAB_BAR_HEIGHT_TABLET : TAB_BAR_HEIGHT) +
    Math.min(24, Math.max(0, (responsive.fontScale ?? 1) - 1) * 24);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Without this the navigator's default light scene shows through
        // while a tab mounts, which flashes white in dark mode.
        sceneStyle: {
          backgroundColor: colors.background,
        },
        tabBarButton: (props) => <TabBarButton {...props} />,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarShowLabel: false,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: barHeight + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
          ...(showTabBar ? {} : { display: 'none' }),
        },
        tabBarIconStyle: {
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: tabIcon('index', iconSize) }} />
      <Tabs.Screen name="map" options={{ title: 'Map', tabBarIcon: tabIcon('map', iconSize) }} />
      <Tabs.Screen
        name="progress"
        options={{ title: 'Progress', tabBarIcon: tabIcon('progress', iconSize) }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: tabIcon('profile', iconSize),
          // Always return to the Profile root instead of restoring a nested
          // page (edit, privacy, settings, ...) from the stack.
          popToTopOnBlur: true,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabButton: {
    justifyContent: 'center',
  },
});
