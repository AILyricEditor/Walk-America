/**
 * ExpoKit Alert, converted from alert.tsx to plain JSX (no TypeScript in new code).
 * Inline/persistent counterpart to the Toast system — see src/lib/feedback.js.
 * Variant `danger` here is Toast's `error`. Colors come from useKit(), which
 * ThemeProvider already maps onto the app theme (src/theme) — no global init here.
 */
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as Haptics from 'expo-haptics';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View, } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { cnProps, alpha, motion, readableOn, useKit } from '@/lib/kit';
// Controls stop growing at iOS's largest standard text size (xxxL ≈ 1.35×) so they keep their shape;
// content text scales all the way.
const FONT_CAP = 1.35;
const ICON = 22;
const ICON_COMPACT = 18;
/**
 * Inline banner with an icon that draws itself, a neutral surface, and optional actions.
 * An optional timer drains along the bottom edge (pausing while
 * touched), and on dismiss the alert fades and collapses its height so the content below glides up.
 */
export function Alert({ variant = 'info', appearance = 'soft', title, description, children, icon, action, actions, dismissible, visible, onDismiss, duration, haptics = false, color, dismissLabel, style, className, }) {
    const { colors, radius, dark, font, labels } = useKit();
    const ff = font.family ? { fontFamily: font.family } : null;
    const reduceMotion = useReduceMotion();
    const tones = {
        info: dark ? '#60a5fa' : '#2563eb',
        success: colors.success,
        warning: colors.warning,
        danger: colors.danger,
    };
    const tone = color ?? tones[variant];
    const look = appearance === 'accent-bar' ? 'soft' : appearance;
    const solid = look === 'solid';
    const [inner, setInner] = useState(true);
    const open = visible ?? inner;
    const [box, setBox] = useState({ w: 0, h: 0 });
    const [animating, setAnimating] = useState(false);
    const [gone, setGone] = useState(!open);
    if (open && gone)
        setGone(false);
    // Native: card life, icon glyph pop, timer drain. JS: wrapper height, icon outline draw.
    const [life] = useState(() => new Animated.Value(0));
    const [size] = useState(() => new Animated.Value(open ? 1 : 0));
    const [draw] = useState(() => new Animated.Value(0));
    const [glyph] = useState(() => new Animated.Value(0));
    const [drain] = useState(() => new Animated.Value(1));
    const first = useRef(true);
    const reduceRef = useRef(reduceMotion);
    useLayoutEffect(() => {
        reduceRef.current = reduceMotion;
    });
    const dismiss = () => {
        if (visible === undefined)
            setInner(false);
        onDismiss?.();
    };
    const dismissRef = useRef(dismiss);
    useLayoutEffect(() => {
        dismissRef.current = dismiss;
    });
    const playIcon = () => {
        if (reduceRef.current) {
            draw.setValue(1);
            glyph.setValue(1);
            return;
        }
        draw.setValue(0);
        glyph.setValue(0);
        Animated.timing(draw, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
        Animated.sequence([
            Animated.delay(280),
            Animated.spring(glyph, { toValue: 1, useNativeDriver: true, ...motion.bouncy }),
        ]).start();
    };
    const buzz = () => {
        if (!haptics)
            return;
        const type = variant === 'success'
            ? Haptics.NotificationFeedbackType.Success
            : variant === 'warning'
                ? Haptics.NotificationFeedbackType.Warning
                : variant === 'danger'
                    ? Haptics.NotificationFeedbackType.Error
                    : null;
        if (type !== null)
            Haptics.notificationAsync(type).catch(() => { });
    };
    useEffect(() => {
        if (first.current) {
            first.current = false;
            if (open) {
                Animated.spring(life, { toValue: 1, useNativeDriver: true, ...motion.gentle }).start();
                playIcon();
                buzz();
            }
            return;
        }
        setAnimating(true);
        if (open) {
            playIcon();
            buzz();
            Animated.parallel([
                Animated.timing(size, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
                Animated.spring(life, { toValue: 1, useNativeDriver: true, ...motion.gentle }),
            ]).start(() => setAnimating(false));
        }
        else {
            Animated.parallel([
                Animated.timing(life, { toValue: 0, duration: 160, useNativeDriver: true }),
                Animated.timing(size, {
                    toValue: 0,
                    duration: 280,
                    delay: 90,
                    easing: Easing.inOut(Easing.cubic),
                    useNativeDriver: false,
                }),
            ]).start(({ finished }) => {
                if (!finished)
                    return;
                setAnimating(false);
                setGone(true);
            });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);
    // Reduce motion switched on mid-animation: jump the decorative icon motion to its end.
    useEffect(() => {
        if (!reduceMotion)
            return;
        draw.stopAnimation();
        draw.setValue(1);
        glyph.setValue(1);
    }, [reduceMotion, draw, glyph]);
    // Auto-dismiss timer. Wall-clock bookkeeping so pause/resume is exact without reading native values.
    const remaining = useRef(0);
    const startedAt = useRef(0);
    const held = useRef({ press: false, hover: false });
    const running = useRef(false);
    const runTimer = () => {
        if (!duration || remaining.current <= 0)
            return;
        running.current = true;
        startedAt.current = Date.now();
        Animated.timing(drain, {
            toValue: 0,
            duration: remaining.current,
            easing: Easing.linear,
            useNativeDriver: true,
        }).start(({ finished }) => {
            if (finished) {
                running.current = false;
                dismissRef.current();
            }
        });
    };
    const hold = (key, on) => {
        held.current[key] = on;
        const paused = held.current.press || held.current.hover;
        if (paused && running.current) {
            running.current = false;
            remaining.current -= Date.now() - startedAt.current;
            drain.stopAnimation();
        }
        else if (!paused && !running.current && open) {
            runTimer();
        }
    };
    useEffect(() => {
        if (!open || !duration)
            return;
        drain.setValue(1);
        remaining.current = duration;
        held.current = { press: false, hover: false };
        runTimer();
        return () => {
            running.current = false;
            drain.stopAnimation();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, duration]);
    if (gone && !animating)
        return null;
    const compact = !title && !actions;
    const iconSize = compact ? ICON_COMPACT : ICON;
    const pad = compact ? 12 : 16;
    const ink = dark ? tone : mix(tone, colors.foreground, 0.28);
    const fg = solid ? readableOn(tone) : colors.foreground;
    const sub = solid ? alpha(fg, 0.82) : colors.mutedForeground;
    const iconColor = solid ? fg : tone;
    const surface = solid
        ? { backgroundColor: tone }
        : look === 'outline'
            ? { backgroundColor: 'transparent', borderWidth: 1, borderColor: alpha(tone, dark ? 0.45 : 0.38) }
            : { backgroundColor: colors.card, borderWidth: 1, borderColor: alpha(colors.foreground, dark ? 0.1 : 0.08) };
    const pillColors = {
        primary: solid ? { bg: fg, fg: tone } : { bg: colors.foreground, fg: colors.background },
        secondary: solid
            ? { bg: alpha(fg, 0.16), fg }
            : { bg: alpha(colors.foreground, dark ? 0.08 : 0.05), fg: colors.foreground },
        tint: solid ? { bg: alpha(fg, 0.16), fg } : { bg: alpha(tone, dark ? 0.18 : 0.12), fg: ink },
    };
    const single = isAction(action) ? action : null;
    const pair = actions ?? (single && !compact ? { primary: single } : null);
    const iconNode = icon === false ? null : (_jsx(View, { style: { minWidth: iconSize, minHeight: iconSize, alignItems: 'center', justifyContent: 'center' }, children: icon ?? _jsx(LivingIcon, { variant: variant, color: iconColor, size: iconSize, draw: draw, glyph: glyph }) }));
    const closeNode = dismissible ? (_jsx(Pressable, { accessibilityRole: "button", accessibilityLabel: dismissLabel ?? labels.dismiss, hitSlop: 8, onPress: dismiss, style: ({ pressed }) => [
            styles.close,
            {
                borderRadius: radius.capsule(28),
                backgroundColor: solid ? alpha(fg, pressed ? 0.24 : 0.14) : alpha(colors.foreground, pressed ? 0.12 : 0.06),
                marginTop: compact ? 0 : (ICON - 28) / 2,
            },
        ], children: _jsx(Svg, { width: 12, height: 12, viewBox: "0 0 24 24", children: _jsx(Path, { d: "M6 6l12 12M18 6L6 18", stroke: solid ? fg : colors.mutedForeground, strokeWidth: 2.6, strokeLinecap: "round" }) }) })) : null;
    const textTop = compact || icon === false ? 0 : (ICON - (title ? 21 : 20)) / 2;
    const row = (_jsxs(_Fragment, { children: [iconNode, _jsxs(View, { style: [styles.body, { paddingTop: textTop }], children: [title ? _jsx(Text, { style: [styles.title, ff, { color: fg }], children: title }) : null, typeof description === 'string' ? (_jsx(Text, { style: [styles.desc, ff, { color: title ? sub : fg }], children: description })) : (description), children, pair ? (_jsxs(View, { style: styles.actions, children: [_jsx(Pill, { action: pair.primary, height: 32, radius: radius.capsule(32), ...pillColors.primary }), pair.secondary ? (_jsx(Pill, { action: pair.secondary, height: 32, radius: radius.capsule(32), ...pillColors.secondary })) : null] })) : !single && action ? action : null] }), compact && single ? _jsx(Pill, { action: single, height: 28, radius: radius.capsule(28), ...pillColors.tint }) : null, closeNode] }));
    const rowStyle = [styles.row, compact ? styles.rowCompact : null, { padding: pad }];
    return (_jsx(Animated.View, { ...cnProps(className), style: [
            animating && box.h > 0
                ? { height: size.interpolate({ inputRange: [0, 1], outputRange: [0, box.h] }), overflow: 'hidden' }
                : null,
            style,
        ], children: _jsxs(Animated.View, { onLayout: (e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }), accessibilityRole: "alert", accessibilityLiveRegion: "polite", style: [
                styles.card,
                { borderRadius: radius.scale(compact ? 14 : 16) },
                surface,
                {
                    opacity: life,
                    transform: [
                        { translateY: life.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) },
                        { scale: life.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
                    ],
                },
            ], children: [duration ? (_jsx(Pressable, { accessible: false, focusable: false, onPressIn: () => hold('press', true), onPressOut: () => hold('press', false), onHoverIn: () => hold('hover', true), onHoverOut: () => hold('hover', false), style: rowStyle, children: row })) : (_jsx(View, { style: rowStyle, children: row })), duration && box.w > 0 ? (_jsx(Animated.View, { pointerEvents: "none", style: [
                        styles.timer,
                        {
                            backgroundColor: solid ? alpha(fg, 0.7) : tone,
                            transform: [
                                { translateX: drain.interpolate({ inputRange: [0, 1], outputRange: [-box.w / 2, 0] }) },
                                { scaleX: drain.interpolate({ inputRange: [0, 1], outputRange: [0.0001, 1] }) },
                            ],
                        },
                    ] })) : null] }) }));
}
function Pill({ action, height, radius, bg, fg, }) {
    const { font } = useKit();
    const ff = font.family ? { fontFamily: font.family } : null;
    return (_jsx(Pressable, { accessibilityRole: "button", accessibilityLabel: action.label, onPress: action.onPress, hitSlop: (44 - height) / 2, style: ({ pressed }) => [
            styles.pill,
            { minHeight: height, borderRadius: radius, backgroundColor: bg, paddingHorizontal: height >= 32 ? 14 : 12 },
            pressed ? { opacity: 0.75, transform: [{ scale: 0.97 }] } : null,
        ], children: _jsx(Text, { maxFontSizeMultiplier: FONT_CAP, style: [styles.pillText, ff, { color: fg }], numberOfLines: 1, children: action.label }) }));
}
const AnimatedPath = Animated.createAnimatedComponent(Path);
const OUTLINE_LEN = 64;
function iconPaths(variant) {
    const outline = variant === 'warning'
        ? 'M10.3 4.2a2 2 0 0 1 3.4 0l7.1 12.6a2 2 0 0 1-1.7 3H4.9a2 2 0 0 1-1.7-3z'
        : // Circle r=9 drawn from 12 o'clock so it sweeps in clockwise.
            'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18';
    const mark = variant === 'success'
        ? 'M8 12.4l2.7 2.7L16.2 9.4'
        : variant === 'danger'
            ? 'M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6'
            : variant === 'warning'
                ? 'M12 9.5v4'
                : 'M12 11v5';
    const dot = variant === 'warning' ? { cx: 12, cy: 16.6 } : variant === 'info' ? { cx: 12, cy: 7.9 } : null;
    return { outline, mark, dot };
}
/** Outline draws itself (JS-driven dash offset), then the glyph springs in (native scale). */
function LivingIcon({ variant, color, size, draw, glyph, }) {
    const { outline, mark, dot } = iconPaths(variant);
    const s = { stroke: color, strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' };
    return (_jsxs(View, { style: { width: size, height: size }, pointerEvents: "none", children: [_jsx(Svg, { width: size, height: size, viewBox: "0 0 24 24", style: StyleSheet.absoluteFill, children: _jsx(AnimatedPath, { d: outline, ...s, strokeDasharray: [OUTLINE_LEN, OUTLINE_LEN], strokeDashoffset: draw.interpolate({ inputRange: [0, 1], outputRange: [OUTLINE_LEN, 0] }) }) }), _jsx(Animated.View, { style: [
                    StyleSheet.absoluteFill,
                    {
                        opacity: glyph.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
                        transform: [
                            { translateY: glyph.interpolate({ inputRange: [0, 1], outputRange: [-3, 0] }) },
                            { scale: glyph.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
                        ],
                    },
                ], children: _jsxs(Svg, { width: size, height: size, viewBox: "0 0 24 24", children: [_jsx(Path, { d: mark, ...s }), dot ? _jsx(Circle, { cx: dot.cx, cy: dot.cy, r: 1.25, fill: color }) : null] }) })] }));
}
/** The four built-in icons, static, drawn with react-native-svg. */
export function AlertIcon({ variant, color, size = 20 }) {
    const { outline, mark, dot } = iconPaths(variant);
    const s = { stroke: color, strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' };
    return (_jsxs(Svg, { width: size, height: size, viewBox: "0 0 24 24", children: [_jsx(Path, { d: outline, ...s }), _jsx(Path, { d: mark, ...s }), dot ? _jsx(Circle, { cx: dot.cx, cy: dot.cy, r: 1.25, fill: color }) : null] }));
}
function isAction(a) {
    return !!a && typeof a === 'object' && 'label' in a && 'onPress' in a;
}
function useReduceMotion() {
    const [reduce, setReduce] = useState(false);
    useEffect(() => {
        let alive = true;
        AccessibilityInfo.isReduceMotionEnabled()
            .then((v) => alive && setReduce(v))
            .catch(() => { });
        const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
        return () => {
            alive = false;
            sub.remove();
        };
    }, []);
    return reduce;
}
function parseHex(hex) {
    const full = hex.length === 4 ? '#' + [...hex.slice(1)].map((c) => c + c).join('') : hex;
    if (!/^#[0-9a-fA-F]{6}/.test(full))
        return null;
    const n = parseInt(full.slice(1, 7), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function toHex(r, g, b) {
    return '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
}
/** Blend `a` toward `b` by t (0–1). Used to deepen tone text so it reads on light surfaces. */
function mix(a, b, t) {
    const x = parseHex(a);
    const y = parseHex(b);
    if (!x || !y)
        return a;
    return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
}
const styles = StyleSheet.create({
    card: { overflow: 'hidden' },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    rowCompact: { alignItems: 'center', gap: 10 },
    body: { flex: 1, gap: 3 },
    title: { fontSize: 15, fontWeight: '400', lineHeight: 21, letterSpacing: -0.1 },
    desc: { fontSize: 14, fontWeight: '400', lineHeight: 20 },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
    pill: { alignItems: 'center', justifyContent: 'center' },
    pillText: { fontSize: 14, fontWeight: '400', lineHeight: 18, includeFontPadding: false, textAlignVertical: 'center' },
    close: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
    timer: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2 },
});
