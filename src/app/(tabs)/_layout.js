import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Platform, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppDrawer } from '../../components/AppDrawer';
import { useTheme } from '../../providers/ThemeProvider';
import { fontSizes, fontWeights } from '../../theme';

// Content height of the tab bar; the bottom safe-area inset is added on top.
const TAB_BAR_HEIGHT = 56;
const ICON_SIZE = 22;

const TAB_ICONS = {
  index: { active: 'home', inactive: 'home-outline' },
  map: { active: 'map', inactive: 'map-outline' },
  progress: { active: 'stats-chart', inactive: 'stats-chart-outline' },
  profile: { active: 'person', inactive: 'person-outline' },
  settings: { active: 'settings', inactive: 'settings-outline' },
};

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

function tabIcon(name) {
  return ({ color, focused }) => (
    <Ionicons
      name={focused ? TAB_ICONS[name].active : TAB_ICONS[name].inactive}
      size={ICON_SIZE}
      color={color}
    />
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { colors } = theme;

  return (
    <AppDrawer>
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
          tabBarHideOnKeyboard: true,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            borderTopWidth: StyleSheet.hairlineWidth,
            height: TAB_BAR_HEIGHT + insets.bottom,
            paddingTop: 6,
            paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
          },
          tabBarLabelStyle: {
            fontSize: fontSizes.xs - 1,
            fontWeight: fontWeights.medium,
            letterSpacing: 0.2,
          },
          tabBarIconStyle: {
            marginTop: 2,
          },
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: tabIcon('index') }} />
        <Tabs.Screen name="map" options={{ title: 'Map', tabBarIcon: tabIcon('map') }} />
        <Tabs.Screen
          name="progress"
          options={{ title: 'Progress', tabBarIcon: tabIcon('progress') }}
        />
        <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: tabIcon('profile') }} />
        <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: tabIcon('settings') }} />
      </Tabs>
    </AppDrawer>
  );
}

const styles = StyleSheet.create({
  tabButton: {
    justifyContent: 'center',
  },
});
