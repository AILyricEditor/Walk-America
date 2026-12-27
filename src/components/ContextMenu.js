import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useReduceMotion } from '../hooks/useReduceMotion';
import { useTheme } from '../providers/ThemeProvider';
import { useResponsive } from '../responsive';
import { fontSizes, fontWeights, radii } from '../theme';
import { Overlay } from './OverlayHost';

/**
 * Reusable animated context menu.
 *
 * Two ways to open it:
 * - long press anywhere on `children` (the menu opens at the press point),
 * - the optional ellipsis button (the menu anchors to the button).
 * On the web, right-clicking the children also opens it at the cursor.
 *
 * The menu is rendered in the app-level overlay layer, so it is never clipped
 * by a ScrollView, flips above the anchor when there is no room below, and is
 * clamped inside the safe area on every edge.
 *
 * Action shape:
 *   {
 *     key: string,          // required, stable
 *     label: string,        // required
 *     icon: string | ({ color, size }) => node, // optional Ionicons name
 *     destructive: boolean, // red label and icon
 *     disabled: boolean,
 *     onPress: () => void,   // runs after the menu has closed
 *   }
 *
 * Children should be non-interactive: put their tap in `onPress` instead of
 * nesting a Pressable inside, or the nested Pressable takes the touch first.
 */
export function ContextMenu({
  children,
  actions,
  groups: groupsProp,
  title,
  onPress,
  onOpenChange,
  ellipsis = false,
  delayLongPress = 350,
  menuWidth = 250,
  haptic = true,
  disabled = false,
  accessibilityLabel,
  accessibilityHint = 'Touch and hold for actions',
  style,
  contentStyle,
  testID,
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const responsive = useResponsive();
  const triggerRef = useRef(null);
  const buttonRef = useRef(null);

  const [present, setPresent] = useState(false);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState(null);
  const openRef = useRef(false);
  const closedAtRef = useRef(0);
  const pendingActionRef = useRef(null);

  const highlight = useSharedValue(-1);
  const rects = useSharedValue([]);
  const origin = useSharedValue({ x: 0, y: 0 });
  const tracking = useSharedValue(false);

  // Flatten groups once; `slot` is the index rows and hit testing share.
  const groups = useMemo(() => {
    let slot = 0;
    return (groupsProp ?? (actions ? [actions] : [])).map((group) =>
      group.map((action) => ({ ...action, slot: slot++ })),
    );
  }, [groupsProp, actions]);
  const items = useMemo(() => groups.flat(), [groups]);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const hapticEnabled = haptic && Platform.OS !== 'web';

  const showMenu = useCallback(
    (nextAnchor) => {
      if (openRef.current) {
        return;
      }
      openRef.current = true;
      rects.value = [];
      origin.value = { x: 0, y: 0 };
      highlight.value = -1;
      setAnchor(nextAnchor);
      setPresent(true);
      setOpen(true);
      if (hapticEnabled) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
      onOpenChange?.(true);
    },
    [hapticEnabled, highlight, onOpenChange, origin, rects],
  );

  const hideMenu = useCallback(() => {
    if (!openRef.current) {
      return;
    }
    openRef.current = false;
    closedAtRef.current = Date.now();
    setOpen(false);
    onOpenChange?.(false);
  }, [onOpenChange]);

  const handleExited = useCallback(() => {
    setPresent(false);
    setAnchor(null);
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    action?.();
  }, []);

  const choose = useCallback(
    (slot) => {
      const item = itemsRef.current[slot];
      if (!item || item.disabled) {
        return;
      }
      pendingActionRef.current = item.onPress ?? null;
      hideMenu();
    },
    [hideMenu],
  );

  const tick = useCallback(() => {
    if (hapticEnabled) {
      Haptics.selectionAsync().catch(() => {});
    }
  }, [hapticEnabled]);

  const handleTap = useCallback(() => {
    // The click that ends a long press, or one right after closing, is not a
    // tap on the trigger.
    if (Date.now() - closedAtRef.current < 300) {
      return;
    }
    onPress?.();
  }, [onPress]);

  const openFromPress = useCallback(
    (localX, localY) => {
      const node = triggerRef.current;
      if (!node) {
        return;
      }
      node.measureInWindow((x, y, width, height) => {
        showMenu({
          x,
          y,
          w: width,
          h: height,
          px: x + localX,
          py: y + localY,
          fromPoint: true,
        });
      });
    },
    [showMenu],
  );

  const openFromButton = useCallback(() => {
    const node = buttonRef.current;
    if (!node) {
      return;
    }
    node.measureInWindow((x, y, width, height) => {
      showMenu({
        x,
        y,
        w: width,
        h: height,
        px: x + width / 2,
        py: y + height,
        fromPoint: false,
      });
    });
  }, [showMenu]);

  const openFromWindowPoint = useCallback(
    (pointX, pointY) => {
      const node = triggerRef.current;
      if (!node) {
        return;
      }
      node.measureInWindow((x, y, width, height) => {
        showMenu({
          x,
          y,
          w: width,
          h: height,
          px: pointX,
          py: pointY,
          fromPoint: true,
        });
      });
    },
    [showMenu],
  );

  const gesture = useMemo(() => {
    const hold = Gesture.Pan()
      .enabled(!disabled)
      .activateAfterLongPress(delayLongPress)
      .onStart((event) => {
        tracking.value = true;
        highlight.value = -1;
        scheduleOnRN(openFromPress, event.x, event.y);
      })
      .onChange((event) => {
        const index = hitTest(
          rects.value,
          origin.value.x + event.x,
          origin.value.y + event.y,
        );
        if (index !== highlight.value) {
          highlight.value = index;
          if (index >= 0) {
            scheduleOnRN(tick);
          }
        }
      })
      .onEnd((event) => {
        const index = hitTest(
          rects.value,
          origin.value.x + event.x,
          origin.value.y + event.y,
        );
        if (index >= 0) {
          scheduleOnRN(choose, index);
        }
      })
      .onFinalize(() => {
        tracking.value = false;
        highlight.value = -1;
      });

    const tap = Gesture.Tap()
      .enabled(!disabled && typeof onPress === 'function')
      .maxDuration(delayLongPress)
      .onEnd((_event, success) => {
        if (success) {
          scheduleOnRN(handleTap);
        }
      });

    return Gesture.Race(hold, tap);
  }, [
    choose,
    delayLongPress,
    disabled,
    handleTap,
    highlight,
    onPress,
    openFromPress,
    origin,
    rects,
    tick,
    tracking,
  ]);

  const webProps =
    Platform.OS === 'web'
      ? {
          onContextMenu: (event) => {
            if (disabled) {
              return;
            }
            event.preventDefault?.();
            const native = event.nativeEvent ?? event;
            openFromWindowPoint(
              native.clientX ?? native.pageX ?? 0,
              native.clientY ?? native.pageY ?? 0,
            );
          },
          tabIndex: disabled ? -1 : 0,
          onKeyDown: (event) => {
            if (disabled) {
              return;
            }
            if (
              event.key === 'ContextMenu' ||
              (event.shiftKey && event.key === 'F10')
            ) {
              event.preventDefault?.();
              const node = triggerRef.current;
              node?.measureInWindow((x, y, width, height) => {
                openFromWindowPoint(x + width / 2, y + height / 2);
              });
            } else if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault?.();
              if (onPress) {
                onPress();
              } else {
                const node = triggerRef.current;
                node?.measureInWindow((x, y, width, height) => {
                  openFromWindowPoint(x + width / 2, y + height / 2);
                });
              }
            }
          },
        }
      : null;

  const showEllipsis = Boolean(ellipsis);
  const ellipsisOptions = ellipsis === true ? {} : ellipsis || {};
  const ellipsisSize =
    ellipsisOptions.size ?? Math.max(36, responsive.touchTarget - 4);
  const ellipsisColor = ellipsisOptions.color ?? colors.textMuted;

  const handleAccessibilityAction = (event) => {
    const { actionName } = event.nativeEvent;
    if (actionName === 'longpress') {
      const node = triggerRef.current;
      node?.measureInWindow((x, y, width, height) => {
        showMenu({
          x,
          y,
          w: width,
          h: height,
          px: x + width / 2,
          py: y + height / 2,
          fromPoint: true,
        });
      });
    } else if (actionName === 'activate') {
      onPress?.();
    }
  };

  return (
    <>
      <View
        testID={testID}
        style={[styles.root, showEllipsis && styles.rootRow, style]}
      >
        <GestureDetector gesture={gesture} touchAction="pan-y">
          {/* The outer view is measured; it is never animated itself. */}
          <View
            ref={triggerRef}
            collapsable={false}
            {...webProps}
            accessible
            accessibilityRole={onPress ? 'button' : undefined}
            accessibilityLabel={accessibilityLabel}
            accessibilityHint={accessibilityHint}
            accessibilityState={{ disabled, expanded: open }}
            accessibilityActions={[
              { name: 'longpress', label: 'Show actions' },
              ...(onPress ? [{ name: 'activate' }] : []),
            ]}
            onAccessibilityAction={handleAccessibilityAction}
            style={[showEllipsis && styles.triggerFlex, contentStyle]}
          >
            {children}
          </View>
        </GestureDetector>

        {showEllipsis ? (
          <Pressable
            ref={buttonRef}
            accessibilityRole="button"
            accessibilityLabel={
              ellipsisOptions.accessibilityLabel ?? 'More actions'
            }
            accessibilityState={{ expanded: open, disabled }}
            disabled={disabled}
            hitSlop={ellipsisOptions.hitSlop ?? 4}
            onPress={() => {
              if (openRef.current) {
                hideMenu();
              } else {
                openFromButton();
              }
            }}
            style={({ pressed }) => [
              styles.ellipsisButton,
              {
                width: ellipsisSize,
                height: ellipsisSize,
                borderRadius: ellipsisSize / 2,
                backgroundColor: 'transparent',
                opacity: disabled ? 0.45 : pressed ? 0.6 : 1,
              },
              ellipsisOptions.style,
            ]}
          >
            {ellipsisOptions.iconElement ?? (
              <Ionicons
                name={ellipsisOptions.icon ?? 'ellipsis-vertical'}
                size={ellipsisOptions.iconSize ?? 20}
                color={ellipsisColor}
              />
            )}
          </Pressable>
        ) : null}
      </View>

      {present && anchor ? (
        <Overlay>
          <MenuLayer
            open={open}
            anchor={anchor}
            groups={groups}
            title={title}
            menuWidth={menuWidth}
            highlight={highlight}
            rects={rects}
            origin={origin}
            tracking={tracking}
            onChoose={choose}
            onClose={hideMenu}
            onExited={handleExited}
          />
        </Overlay>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ helpers */

const EDGE = 12;
const GAP = 8;
const ROW_H = 46;
const SEP_H = 9;
const TITLE_H = 34;
const MENU_PAD = 6;
const ICON_SIZE = 18;

const OPEN_SPRING = { stiffness: 380, damping: 30, mass: 0.9 };
const ROW_SPRING = { stiffness: 500, damping: 32 };
const BACKDROP_TIMING = { duration: 180 };
const CLOSE_TIMING = { duration: 140 };

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/** Finds the menu row under a window-space point. Runs on the UI thread. */
function hitTest(rects, x, y) {
  'worklet';
  for (let index = 0; index < rects.length; index += 1) {
    const rect = rects[index];
    if (
      rect &&
      x >= rect.x &&
      x <= rect.x + rect.w &&
      y >= rect.y &&
      y <= rect.y + rect.h
    ) {
      return index;
    }
  }
  return -1;
}

function ActionIcon({ icon, color }) {
  if (!icon) {
    return null;
  }
  if (typeof icon === 'function') {
    return icon({ color, size: ICON_SIZE });
  }
  if (typeof icon === 'string') {
    return <Ionicons name={icon} size={ICON_SIZE} color={color} />;
  }
  return icon;
}

function MenuRow({ item, highlight, onChoose }) {
  const { theme } = useTheme();
  const { colors } = theme;
  const responsive = useResponsive();
  const reduceMotion = useReduceMotion();
  const slot = item.slot;

  const fillStyle = useAnimatedStyle(() => {
    const active = highlight.value === slot;
    return {
      opacity: withTiming(active ? 1 : 0, { duration: 120 }),
      transform: [
        { scale: withSpring(active && !reduceMotion ? 1.02 : 1, ROW_SPRING) },
      ],
    };
  });

  const contentStyle = useAnimatedStyle(() => {
    const active = highlight.value === slot;
    return {
      transform: [
        { scale: withSpring(active && !reduceMotion ? 1.015 : 1, ROW_SPRING) },
      ],
    };
  });

  const color = item.disabled
    ? colors.textDisabled
    : item.destructive
      ? colors.destructiveText
      : colors.text;

  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityLabel={item.label}
      accessibilityState={{ disabled: Boolean(item.disabled) }}
      disabled={item.disabled}
      onPress={() => onChoose(item.slot)}
      style={[styles.row, item.disabled && styles.rowDisabled]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.rowHighlight,
          {
            backgroundColor: item.destructive
              ? colors.destructiveSurface
              : colors.surfaceInset,
          },
          fillStyle,
        ]}
      />
      <Animated.View style={[styles.rowContent, contentStyle]}>
        <ActionIcon icon={item.icon} color={color} />
        <Text
          numberOfLines={1}
          style={[
            styles.rowLabel,
            { color, fontSize: responsive.font(fontSizes.md) },
          ]}
        >
          {item.label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

function MenuLayer({
  open,
  anchor,
  groups,
  title,
  menuWidth,
  highlight,
  rects,
  origin,
  tracking,
  onChoose,
  onClose,
  onExited,
}) {
  const { theme } = useTheme();
  const { colors, shadows } = theme;
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const layerRef = useRef(null);
  const [layer, setLayer] = useState(null);
  const exitedRef = useRef(false);

  const handleLayerLayout = useCallback(() => {
    const node = layerRef.current;
    if (!node) {
      return;
    }
    node.measureInWindow((x, y) => {
      setLayer((previous) => {
        if (
          previous &&
          Math.abs(previous.x - x) < 0.5 &&
          Math.abs(previous.y - y) < 0.5
        ) {
          return previous;
        }
        return { x, y };
      });
    });
  }, []);

  const rowCount = groups.reduce((count, group) => count + group.length, 0);
  const menuHeight =
    rowCount * ROW_H +
    Math.max(groups.length - 1, 0) * SEP_H +
    (title ? TITLE_H : 0) +
    MENU_PAD * 2;

  // Window coordinates first, then shifted into the overlay layer's space.
  const layout = useMemo(() => {
    if (!layer) {
      return null;
    }

    const leftLimit = insets.left + EDGE;
    const rightLimit = windowWidth - insets.right - EDGE;
    const topLimit = insets.top + EDGE;
    const bottomLimit = windowHeight - insets.bottom - EDGE;
    const width = Math.max(
      0,
      Math.min(menuWidth, rightLimit - leftLimit),
    );

    let menuX;
    let originX;
    if (anchor.fromPoint) {
      menuX = clamp(anchor.px - width / 2, leftLimit, rightLimit - width);
      originX = clamp(anchor.px - menuX, 10, Math.max(10, width - 10));
    } else {
      const leading = anchor.x + anchor.w / 2 < windowWidth / 2;
      menuX = leading ? anchor.x : anchor.x + anchor.w - width;
      menuX = clamp(menuX, leftLimit, rightLimit - width);
      originX = clamp(
        anchor.x + anchor.w / 2 - menuX,
        10,
        Math.max(10, width - 10),
      );
    }

    const anchorTop = anchor.fromPoint ? anchor.py : anchor.y;
    const anchorBottom = anchor.fromPoint ? anchor.py : anchor.y + anchor.h;
    const belowY = anchorBottom + GAP;
    const aboveY = anchorTop - GAP - menuHeight;

    let menuY;
    let originY;
    if (belowY + menuHeight <= bottomLimit) {
      menuY = belowY;
      originY = 0;
    } else if (aboveY >= topLimit) {
      menuY = aboveY;
      originY = menuHeight;
    } else if (
      bottomLimit - belowY >=
      aboveY - topLimit
    ) {
      // Neither side fits: keep it on the roomier side, clamped to the safe
      // area, so the menu is always fully on screen.
      menuY = clamp(belowY, topLimit, Math.max(topLimit, bottomLimit - menuHeight));
      originY = 0;
    } else {
      menuY = clamp(aboveY, topLimit, Math.max(topLimit, bottomLimit - menuHeight));
      originY = menuHeight;
    }

    return {
      width,
      menuX: menuX - layer.x,
      menuY: menuY - layer.y,
      hitX: menuX,
      hitY: menuY,
      originX,
      originY,
    };
  }, [
    anchor,
    insets.bottom,
    insets.left,
    insets.right,
    insets.top,
    layer,
    menuHeight,
    menuWidth,
    windowHeight,
    windowWidth,
  ]);

  // Row rectangles for slide-to-choose, in window coordinates.
  useEffect(() => {
    if (!layout) {
      return;
    }
    origin.value = { x: anchor.x, y: anchor.y };
    const list = [];
    let y = layout.hitY + MENU_PAD + (title ? TITLE_H : 0);
    groups.forEach((group, groupIndex) => {
      if (groupIndex > 0) {
        y += SEP_H;
      }
      group.forEach((item) => {
        list[item.slot] = { x: layout.hitX, y, w: layout.width, h: ROW_H };
        y += ROW_H;
      });
    });
    rects.value = list;
  }, [anchor.x, anchor.y, groups, layout, origin, rects, title]);

  const progress = useSharedValue(0);
  const backdrop = useSharedValue(0);
  const announcedRef = useRef(false);

  const notifyExited = useCallback(() => {
    if (exitedRef.current) {
      return;
    }
    exitedRef.current = true;
    onExited();
  }, [onExited]);

  useEffect(() => {
    if (open) {
      exitedRef.current = false;
    }
  }, [open]);

  useEffect(() => {
    if (!layout) {
      return;
    }

    if (open) {
      if (!announcedRef.current) {
        announcedRef.current = true;
        AccessibilityInfo.announceForAccessibility?.(
          title ? `${title}, actions` : 'Actions',
        );
      }
      backdrop.value = withTiming(1, BACKDROP_TIMING);
      progress.value = reduceMotion
        ? withTiming(1, CLOSE_TIMING)
        : withSpring(1, OPEN_SPRING);
      return;
    }

    announcedRef.current = false;
    backdrop.value = withTiming(0, BACKDROP_TIMING);
    progress.value = withTiming(0, CLOSE_TIMING, (finished) => {
      if (finished) {
        scheduleOnRN(notifyExited);
      }
    });
  }, [backdrop, layout, notifyExited, open, progress, reduceMotion, title]);

  // Closed before it was ever measured: nothing to animate.
  useEffect(() => {
    if (!open && !layout) {
      notifyExited();
    }
  }, [layout, notifyExited, open]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    if (Platform.OS === 'web') {
      if (typeof document === 'undefined') {
        return undefined;
      }
      const onKeyDown = (event) => {
        if (event.key === 'Escape') {
          onClose();
        }
      };
      document.addEventListener('keydown', onKeyDown);
      return () => document.removeEventListener('keydown', onKeyDown);
    }

    if (Platform.OS !== 'android') {
      return undefined;
    }

    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        onClose();
        return true;
      },
    );
    return () => subscription.remove();
  }, [onClose, open]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdrop.value,
  }));

  const menuStyle = useAnimatedStyle(() => ({
    opacity: Math.min(progress.value * 1.6, 1),
    transform: reduceMotion
      ? []
      : [{ scale: 0.92 + 0.08 * progress.value }],
  }));

  return (
    <View
      ref={layerRef}
      collapsable={false}
      onLayout={handleLayerLayout}
      style={StyleSheet.absoluteFill}
      pointerEvents={open ? 'auto' : 'none'}
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor:
              theme.mode === 'dark'
                ? 'rgba(0, 0, 0, 0.45)'
                : 'rgba(0, 0, 0, 0.25)',
          },
          backdropStyle,
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close menu"
          onPress={() => {
            // The pointer-up that ends a hold lands here; only a fresh tap
            // closes the menu.
            if (!tracking.value) {
              onClose();
            }
          }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {layout ? (
        <Animated.View
          accessibilityRole="menu"
          accessibilityViewIsModal
          style={[
            styles.menu,
            shadows.floating,
            {
              left: layout.menuX,
              top: layout.menuY,
              width: layout.width,
              transformOrigin: [layout.originX, layout.originY, 0],
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
            },
            menuStyle,
          ]}
        >
          {title ? (
            <View style={[styles.title, { borderBottomColor: colors.divider }]}>
              <Text
                numberOfLines={1}
                style={[styles.titleText, { color: colors.textMuted }]}
              >
                {title}
              </Text>
            </View>
          ) : null}

          {groups.map((group, groupIndex) => (
            <View key={groupIndex}>
              {groupIndex > 0 ? (
                <View
                  style={[
                    styles.separator,
                    { backgroundColor: colors.divider },
                  ]}
                />
              ) : null}
              {group.map((item) => (
                <MenuRow
                  key={item.key}
                  item={item}
                  highlight={highlight}
                  onChoose={onChoose}
                />
              ))}
            </View>
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    minWidth: 0,
  },
  rootRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  triggerFlex: {
    flex: 1,
    minWidth: 0,
  },
  ellipsisButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  menu: {
    position: 'absolute',
    overflow: 'hidden',
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: MENU_PAD,
  },
  title: {
    height: TITLE_H,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titleText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semibold,
    letterSpacing: 0.6,
  },
  separator: {
    height: 1,
    marginVertical: 4,
    marginHorizontal: 8,
  },
  row: {
    height: ROW_H,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  rowDisabled: {
    opacity: 0.5,
  },
  rowHighlight: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 4,
    right: 4,
    borderRadius: radii.sm,
  },
  rowContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
  },
  rowLabel: {
    flex: 1,
    fontWeight: fontWeights.medium,
  },
});
