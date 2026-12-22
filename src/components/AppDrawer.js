import { Ionicons } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { resolveAvatar } from '../features/profile/ProfileAvatar';
import { KitProvider } from '../lib/kit';
import { useAuth } from '../providers/AuthProvider';
import { useTheme } from '../providers/ThemeProvider';
import { darkColors, lightColors, radii, spacing } from '../theme';
import { Brand } from './Brand';
import {
  Drawer,
  DrawerHeader,
  DrawerIcon,
  DrawerItem,
  DrawerProfile,
  DrawerSection,
  useDrawer,
} from './ui/drawer';

// Existing app destinations only. `/profile/settings` and `/analytics` render the
// same screens as `/settings` and `/progress`, so they are intentionally left out
// to avoid duplicate entries.
const DRAWER_SECTIONS = [
  {
    title: 'Explore',
    links: [
      { href: '/', label: 'Home', icon: 'home' },
      { href: '/map', label: 'Map', icon: 'layers' },
      { href: '/progress', label: 'Progress', icon: 'chart' },
    ],
  },
  {
    title: 'Plan',
    links: [
      { href: '/route-planner', label: 'Route planner', icon: 'target' },
      { href: '/saved-routes', label: 'Saved routes', icon: 'bookmark' },
    ],
  },
  {
    title: 'Account',
    links: [{ href: '/settings', label: 'Settings', icon: 'settings' }],
  },
];

function isActivePath(pathname, href) {
  const path = pathname || '/';

  if (href === '/') {
    return path === '/';
  }

  if (href === '/settings') {
    // The settings screen is also reachable as /profile/settings.
    return path === '/settings' || path === '/profile/settings';
  }

  if (href === '/profile') {
    return path === '/profile';
  }

  return path === href || path.startsWith(`${href}/`);
}

function kitColors(colors) {
  return {
    background: colors.background,
    foreground: colors.text,
    card: colors.surface,
    cardForeground: colors.text,
    popover: colors.surface,
    muted: colors.surfaceInset,
    mutedForeground: colors.textMuted,
    border: colors.border,
    input: colors.border,
    primary: colors.primary,
    primaryForeground: colors.onPrimary,
    secondary: colors.surfaceInset,
    secondaryForeground: colors.text,
    accent: colors.primary,
    accentForeground: colors.onPrimary,
    success: colors.success,
    warning: colors.warning,
    danger: colors.error,
    dangerForeground: colors.onPrimary,
    ring: colors.primary,
    overlay: 'rgba(0, 0, 0, 0.42)',
  };
}

// Feed the app's own light/dark palettes into ExpoKit so the drawer follows the
// same persisted theme mode as the rest of the app.
const KIT_COLORS = {
  light: kitColors(lightColors),
  dark: kitColors(darkColors),
};

/**
 * Stops the browser's swipe-from-the-left-edge back/forward navigation from
 * competing with the drawer's edge swipe. Vertical scrolling and pinch-zoom
 * stay available; only the browser's horizontal gesture handling is disabled.
 */
function useLockHorizontalBrowserGestures() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      return undefined;
    }

    const html = document.documentElement;
    const { body } = document;
    const previous = {
      htmlOverscroll: html.style.overscrollBehaviorX,
      bodyOverscroll: body.style.overscrollBehaviorX,
      htmlTouchAction: html.style.touchAction,
    };

    html.style.overscrollBehaviorX = 'none';
    body.style.overscrollBehaviorX = 'none';
    html.style.touchAction = 'pan-y pinch-zoom';

    return () => {
      html.style.overscrollBehaviorX = previous.htmlOverscroll;
      body.style.overscrollBehaviorX = previous.bodyOverscroll;
      html.style.touchAction = previous.htmlTouchAction;
    };
  }, []);
}

/**
 * App navigation drawer built on the ExpoKit Drawer. Rendered by the tabs
 * layout so every tab screen (and its header menu button) shares it.
 */
export function AppDrawer({ children }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { user, profile } = useAuth();

  useLockHorizontalBrowserGestures();

  const name =
    profile?.display_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email ||
    'Walker';
  const avatar = profile?.avatar_url;
  const resolvedAvatar = resolveAvatar(avatar);
  const avatarSrc =
    resolvedAvatar.kind === 'image' ? resolvedAvatar.uri : undefined;
  const avatarGlyph =
    resolvedAvatar.kind === 'preset' ? (
      <Ionicons name={resolvedAvatar.preset.icon} size={20} />
    ) : undefined;

  const navigate = (href) => {
    setOpen(false);
    router.navigate(href);
  };

  const header = (
    <DrawerHeader showClose leading={<Brand appIcon />} />
  );

  const content = (
    <View>
      <DrawerProfile
        name={name}
        email={user?.email}
        src={avatarSrc}
        glyph={avatarGlyph}
        onPress={() => navigate('/profile')}
        accessibilityHint="Open your profile"
        accessory={null}
        style={styles.profile}
      />

      {DRAWER_SECTIONS.map((section, index) => (
        <View key={section.title}>
          <DrawerSection title={section.title} divider={index > 0} />
          {section.links.map((link) => (
            <DrawerItem
              key={link.href}
              label={link.label}
              icon={link.icon}
              active={isActivePath(pathname, link.href)}
              onPress={() => navigate(link.href)}
            />
          ))}
        </View>
      ))}
    </View>
  );

  return (
    <KitProvider scheme={theme.mode} radius={radii.md} colors={KIT_COLORS}>
      <Drawer
        open={open}
        onOpenChange={setOpen}
        header={header}
        content={content}
        variant="push"
        width="60%"
        edgeSwipe
        topInset={insets.top + spacing.sm}
        bottomInset={insets.bottom + spacing.md}
        accessibilityLabel="Navigation menu"
      >
        {children}
      </Drawer>
    </KitProvider>
  );
}

/** Header button that toggles the app drawer. */
export function DrawerMenuButton({
  style,
  color,
  size = 22,
  label = 'Open navigation menu',
}) {
  const drawer = useDrawer();
  const { theme } = useTheme();
  const { colors } = theme;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded: drawer.open }}
      hitSlop={8}
      onPress={() => drawer.toggle()}
      style={({ pressed }) => [
        styles.menuButton,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.pressed,
        style,
      ]}
    >
      <DrawerIcon name="menu" size={size} color={color ?? colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  profile: {
    marginBottom: spacing.xs,
  },
  menuButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  pressed: {
    opacity: 0.8,
  },
});
