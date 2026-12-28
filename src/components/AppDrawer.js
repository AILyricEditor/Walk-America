import { usePathname, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCurrentRoutes } from '../features/active-routes/useActiveRoutes';
import { JourneyProgressBar } from '../features/active-routes/JourneyProgressBar';
import { JOURNEY_PROGRESS_STATE } from '../features/active-routes/journeyProgress';
import { useJourneyProgress } from '../features/active-routes/useJourneyProgress';
import { AvatarPresetIcon } from '../features/profile/AvatarPresetIcon';
import { resolveAvatar } from '../features/profile/ProfileAvatar';
import { useProgression } from '../features/profile/useProgression';
import { alpha, KitProvider } from '../lib/kit';
import { useAuth } from '../providers/AuthProvider';
import { useTheme } from '../providers/ThemeProvider';
import { darkColors, lightColors, fontSizes, fontWeights, radii, spacing } from '../theme';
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

// Existing app destinations only. `/analytics` renders the same screen as
// `/progress`, so it is intentionally left out to avoid duplicate entries.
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
      { href: '/route-creation', label: 'Route planner', icon: 'target' },
      { href: '/saved-routes', label: 'Saved routes', icon: 'bookmark' },
    ],
  },
];

function isActivePath(pathname, href) {
  const path = pathname || '/';

  if (href === '/') {
    return path === '/';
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

function DrawerRouteItem({ label, active, onPress, progressState }) {
  const { theme } = useTheme();
  const { colors } = theme;
  const percent = Math.round(
    Math.min(Math.max(Number(progressState?.progress) || 0, 0), 1) * 100,
  );

  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.routeItem,
        {
          backgroundColor: active
            ? alpha(colors.primary, theme.mode === 'dark' ? 0.18 : 0.12)
            : pressed
              ? alpha(colors.text, theme.mode === 'dark' ? 0.07 : 0.045)
              : 'transparent',
        },
      ]}
    >
      <View style={styles.routeIcon}>
        <DrawerIcon
          name="target"
          size={21}
          color={colors.primary}
          strokeWidth={active ? 2.1 : 1.8}
        />
      </View>
      <View style={styles.routeTextWrap}>
        <Text numberOfLines={1} style={[styles.routeLabel, { color: colors.text }]}>
          {label}
        </Text>
        <View style={styles.routeProgressRow}>
          <Text style={[styles.routePercent, { color: colors.textMuted }]}>
            {percent}%
          </Text>
          <View style={styles.routeProgress}>
            <JourneyProgressBar
              progressState={progressState}
              showLabel={false}
              height={3}
              trackColor={theme.mode === 'dark' ? 'rgba(255,255,255,0.12)' : '#E6E8EB'}
            />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

/**
 * App navigation drawer built on the ExpoKit Drawer. Rendered by the root
 * layout so every screen (and its header menu button) shares it.
 */
export function AppDrawer({ children }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { user, profile } = useAuth();
  const progression = useProgression(user?.id);
  const currentRoutes = useCurrentRoutes(user?.id);
  const routes = currentRoutes.data ?? [];
  const progress = useJourneyProgress(routes, {
    enabled: Boolean(user?.id) && routes.length > 0,
  });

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
      <AvatarPresetIcon preset={resolvedAvatar.preset} size={20} />
    ) : undefined;

  const navigate = (href) => {
    setOpen(false);
    router.navigate(href);
  };

  const header = <DrawerHeader showClose leading={<Brand appIcon />} />;

  const content = (
    <View>
      {routes.length > 0 ? (
        <View>
          <DrawerSection title="Current routes" divider={false} />
          {routes.map((route) => {
            const href = `/journey/${route.id}`;
            const progressState = progress.progressById?.[route.id];
            const showProgress =
              progressState?.state === JOURNEY_PROGRESS_STATE.READY ||
              progressState?.state === JOURNEY_PROGRESS_STATE.NO_DATA;
            const barState = showProgress
              ? progressState
              : {
                  routeMeters: Math.max(Number(route.totalDistanceMeters) || 0, 1),
                  distanceMeters: 0,
                  todayMeters: 0,
                  progress: 0,
                  distanceMiles: 0,
                };

            return (
              <DrawerRouteItem
                key={route.id}
                label={route.name}
                active={isActivePath(pathname, href)}
                onPress={() => navigate(href)}
                progressState={barState}
              />
            );
          })}
        </View>
      ) : null}

      {DRAWER_SECTIONS.map((section, index) => (
        <View key={section.title}>
          <DrawerSection
            title={section.title}
            divider={index > 0 || routes.length > 0}
          />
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

  const footer = (
    <DrawerProfile
      name={name}
      email={user?.email}
      src={avatarSrc}
      glyph={avatarGlyph}
      level={progression.data?.currentLevel}
      // Admin badge is temporarily hidden visually in favor of the level
      // badge (Phase 2). Admin authorization itself is unchanged.
      admin={false}
      onPress={() => navigate('/profile')}
      accessibilityHint="Open your profile"
      accessory={null}
      style={styles.profileFooter}
    />
  );

  return (
    <KitProvider scheme={theme.mode} radius={radii.md} colors={KIT_COLORS}>
      <Drawer
        open={open}
        onOpenChange={setOpen}
        header={header}
        content={content}
        footer={footer}
        variant="overlay"
        scaleContent={false}
        width="75%"
        edgeSwipe
        edgeWidth={50}
        topInset={insets.top + spacing.sm}
        bottomInset={insets.bottom + spacing.sm}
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
  hitSlop = 8,
  iconElement,
}) {
  const drawer = useDrawer();
  const { theme } = useTheme();
  const { colors } = theme;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded: drawer.open }}
      hitSlop={hitSlop}
      onPress={() => drawer.toggle()}
      style={({ pressed }) => [
        styles.menuButton,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.pressed,
        style,
      ]}
    >
      {iconElement ?? (
        <DrawerIcon name="menu" size={size} color={color ?? colors.primary} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  profileFooter: {
    marginHorizontal: 2,
  },
  routeItem: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 14,
    borderRadius: 23,
  },
  routeIcon: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  routeLabel: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    letterSpacing: -0.15,
  },
  routeProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingRight: 8,
  },
  routePercent: {
    minWidth: 28,
    fontSize: 11,
    fontWeight: fontWeights.medium,
    fontVariant: ['tabular-nums'],
  },
  routeProgress: {
    flex: 1,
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
