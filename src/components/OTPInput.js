import { Fragment, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useReduceMotion } from '../hooks/useReduceMotion';
import { useTheme } from '../providers/ThemeProvider';
import {
  fontSizes,
  fontWeights,
  inputWebReset,
  lineHeights,
  radii,
  spacing,
} from '../theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const CHECK_LEN = 16;
const GAP = spacing.sm;
const SEP = 22;
// Controls stop growing at iOS's largest standard text size (xxxL ≈ 1.35×) so
// they keep their shape. A capped digit (1.35 × 0.46w, line 1.2×) still fits
// the shortest cell (pill, 1w).
const FONT_CAP = 1.35;

// Motion presets and timings mirrored from the ExpoKit reference.
const SPRINGS = {
  snappy: { damping: 30, stiffness: 260, mass: 0.8 },
  bouncy: { damping: 26, stiffness: 220, mass: 0.7 },
  gentle: { damping: 27, stiffness: 160, mass: 1 },
};
const TIMINGS = { fast: 160, normal: 240 };
const SHAKE_OFFSETS = [10, -9, 7, -5, 3, 0];

/** Mixes a hex colour with an alpha channel, returning a safe rgba() string. */
function alpha(color, opacity) {
  if (typeof color !== 'string' || color[0] !== '#') {
    return color;
  }

  const hex =
    color.length === 4
      ? color
          .slice(1)
          .split('')
          .map(part => part + part)
          .join('')
      : color.slice(1);

  if (hex.length !== 6) {
    return color;
  }

  const red = parseInt(hex.slice(0, 2), 16);
  const green = parseInt(hex.slice(2, 4), 16);
  const blue = parseInt(hex.slice(4, 6), 16);
  const value = Math.max(0, Math.min(1, opacity));

  return `rgba(${red}, ${green}, ${blue}, ${value})`;
}

/**
 * One-time-code field with a single hidden TextInput backing the visible
 * cells. Cells size themselves to the available width, the active cell glows
 * with a focus halo and a blinking caret, digits pop in, a pasted code fills
 * every cell, errors shake the row, and success pulses across the cells.
 *
 * Variants: `box` (default), `underline`, and `pill`.
 */
export default function OTPInput({
  length = 6,
  value,
  onChangeText,
  onComplete,
  error = false,
  errorText,
  success = false,
  successText,
  helperText,
  secure = false,
  autoFocus = false,
  disabled = false,
  accent,
  variant = 'box',
  separatorAfter,
  maxCellSize = 52,
  style,
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const reduce = useReduceMotion();
  const input = useRef(null);
  const [inner, setInner] = useState('');
  const [focused, setFocused] = useState(false);
  const [width, setWidth] = useState(0);
  const [shake] = useState(() => new Animated.Value(0));
  const code = (value ?? inner).slice(0, length);
  const previousCodeRef = useRef(code);
  const pendingFocusRef = useRef(false);

  const state = error ? 'error' : success ? 'success' : 'idle';
  const tone = error
    ? colors.error
    : success
      ? colors.success
      : accent ?? colors.primary;
  const activeIndex = Math.min(code.length, length - 1);

  // Error: [10, -9, 7, -5, 3, 0], 45ms per movement.
  useEffect(() => {
    if (!error || reduce) {
      return undefined;
    }

    shake.setValue(0);
    const animation = Animated.sequence(
      SHAKE_OFFSETS.map(toValue =>
        Animated.timing(shake, {
          toValue,
          duration: 45,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ),
    );

    animation.start();
    return () => animation.stop();
    // `error` may be the message itself, so a new error re-runs the shake even
    // when the previous one was still showing.
  }, [error, errorText, shake, reduce]);

  // Keep the keyboard available after a failed attempt clears the code while
  // the field was disabled during the request.
  useEffect(() => {
    if (previousCodeRef.current && !code) {
      pendingFocusRef.current = true;
    }

    previousCodeRef.current = code;

    if (!disabled && pendingFocusRef.current) {
      pendingFocusRef.current = false;
      input.current?.focus();
    }
  }, [code, disabled]);

  // When the system back button (Android) dismisses the keyboard, the hidden
  // TextInput can lose native focus without firing onBlur, leaving the field
  // "locked" in a focused state so tapping it won't reopen the keyboard.
  // Reset the focus state whenever the keyboard hides so the next tap refocuses.
  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidHide', () => {
      setFocused(false);
    });
    return () => subscription.remove();
  }, []);

  // Focus the hidden input once the screen settles so the keyboard opens
  // right away. autoFocus alone can fire before the Android screen transition
  // finishes, and the keyboard is then dismissed again; focusing after the
  // transition keeps it open.
  useEffect(() => {
    if (!autoFocus) {
      return undefined;
    }

    const timer = setTimeout(() => {
      input.current?.focus();
    }, 250);

    return () => clearTimeout(timer);
    // Run once on mount; autoFocus is not meant to toggle later.
  }, []);

  const change = raw => {
    // No maxLength on the input, so pasting "123-456" or a longer SMS snippet
    // still fills every cell.
    const next = raw.replace(/\D/g, '').slice(0, length);

    if (next === code) {
      return;
    }

    if (value === undefined) {
      setInner(next);
    }

    onChangeText?.(next);

    if (next.length === length && code.length !== length) {
      onComplete?.(next);
    }
  };

  const sep =
    separatorAfter && separatorAfter > 0 && separatorAfter < length
      ? separatorAfter
      : 0;
  // 4pt each side leaves room for the focus halo.
  const free = width - 8 - GAP * (length - 1) - (sep ? SEP : 0);
  const cell = width
    ? Math.max(24, Math.min(maxCellSize, Math.floor(free / length)))
    : maxCellSize;
  const cellH =
    variant === 'pill'
      ? cell
      : variant === 'underline'
        ? Math.round(cell * 1.04)
        : Math.round(cell * 1.16);
  const message = error ? errorText : success ? successText : helperText;
  const a11yLabel = `One-time code, ${length} digits`;

  return (
    <View
      onLayout={event =>
        setWidth(Math.floor(event.nativeEvent.layout.width))
      }
      style={[styles.root, disabled && styles.disabled, style]}
    >
      <Animated.View style={{ transform: [{ translateX: shake }] }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={a11yLabel}
          accessibilityHint="Enter the code sent to your email"
          accessibilityState={{ disabled: Boolean(disabled) }}
          disabled={disabled}
          onPress={() => {
            // Blur first so the focus change isn't lost when the input
            // still holds native focus but the keyboard is hidden.
            input.current?.blur();
            setFocused(true);
            input.current?.focus();
          }}
          style={styles.row}
        >
          {Array.from({ length }, (_, index) => (
            <Fragment key={index}>
              {sep && index === sep ? (
                <View
                  style={[styles.sep, { width: SEP - GAP, height: cellH }]}
                >
                  <View
                    style={[
                      styles.dash,
                      { backgroundColor: colors.textMuted },
                    ]}
                  />
                </View>
              ) : null}
              <Cell
                index={index}
                char={code[index]}
                secure={secure}
                active={focused && index === activeIndex}
                tone={tone}
                state={state}
                variant={variant}
                w={cell}
                h={cellH}
                reduce={reduce}
              />
            </Fragment>
          ))}
        </Pressable>
      </Animated.View>

      <TextInput
        ref={input}
        value={code}
        onChangeText={change}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        editable={!disabled}
        keyboardType="number-pad"
        inputMode="numeric"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        importantForAutofill="yes"
        caretHidden={!focused}
        accessibilityLabel={a11yLabel}
        accessibilityHint={
          error
            ? `Invalid code. Enter your ${length}-digit verification code`
            : `Enter your ${length}-digit verification code`
        }
        importantForAccessibility="yes"
        style={[styles.hidden, inputWebReset]}
      />

      {message ? (
        <Message text={message} kind={state} reduce={reduce} />
      ) : null}
    </View>
  );
}

function Cell({
  index,
  char,
  secure,
  active,
  tone,
  state,
  variant,
  w,
  h,
  reduce,
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const filled = Boolean(char);
  // Native driver: digit pop, caret blink, halo, success pulse.
  const [pop] = useState(() => new Animated.Value(filled ? 1 : 0));
  const [caret] = useState(() => new Animated.Value(0));
  const [halo] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(0));
  // JS driver: border / fill colours.
  const [ring] = useState(() => new Animated.Value(0));

  // Digit entrance (bouncy spring from 0.3) and removal (110ms fade).
  useEffect(() => {
    if (char && reduce) {
      // Reduce Motion: the digit appears without the pop.
      pop.setValue(1);
    } else if (char) {
      pop.setValue(0.3);
      Animated.spring(pop, {
        toValue: 1,
        useNativeDriver: true,
        ...SPRINGS.bouncy,
      }).start();
    } else {
      Animated.timing(pop, {
        toValue: 0,
        duration: 110,
        useNativeDriver: true,
      }).start();
    }
  }, [char, pop, reduce]);

  // Halo (snappy spring or 150ms fade), JS-driven border, and caret blink.
  useEffect(() => {
    const to = active ? 1 : 0;

    if (reduce) {
      Animated.timing(halo, {
        toValue: to,
        duration: 150,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.spring(halo, {
        toValue: to,
        useNativeDriver: true,
        ...SPRINGS.snappy,
      }).start();
    }

    Animated.timing(ring, {
      toValue: to,
      duration: TIMINGS.fast,
      useNativeDriver: false,
    }).start();

    if (!active) {
      return undefined;
    }

    caret.setValue(1);
    const blink = Animated.loop(
      Animated.sequence([
        Animated.delay(450),
        Animated.timing(caret, {
          toValue: 0,
          duration: 140,
          useNativeDriver: true,
        }),
        Animated.delay(300),
        Animated.timing(caret, {
          toValue: 1,
          duration: 140,
          useNativeDriver: true,
        }),
      ]),
    );

    blink.start();
    return () => blink.stop();
  }, [active, halo, ring, caret, reduce]);

  // Success: 55ms stagger, 140ms to the peak, bouncy spring back.
  useEffect(() => {
    if (state !== 'success' || reduce) {
      return undefined;
    }

    pulse.setValue(0);
    const animation = Animated.sequence([
      Animated.delay(index * 55),
      Animated.timing(pulse, {
        toValue: 1,
        duration: 140,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(pulse, {
        toValue: 0,
        useNativeDriver: true,
        ...SPRINGS.bouncy,
      }),
    ]);

    animation.start();
    return () => animation.stop();
  }, [state, index, pulse, reduce]);

  const underline = variant === 'underline';
  const pill = variant === 'pill';
  // Box cells follow the theme radius; pill stays round; underline has none.
  const radius = pill ? h / 2 : underline ? 0 : radii.md;
  const rest = pill
    ? 'transparent'
    : filled
      ? alpha(colors.text, 0.32)
      : colors.border;
  const borderColor =
    state !== 'idle'
      ? tone
      : ring.interpolate({
          inputRange: [0, 1],
          outputRange: [rest, tone],
        });
  const fill =
    state === 'success'
      ? alpha(colors.success, 0.12)
      : state === 'error'
        ? alpha(colors.error, 0.08)
        : underline
          ? 'transparent'
          : pill
            ? colors.surfaceInset
            : colors.surface;
  const foreground = state === 'idle' ? colors.text : tone;
  const fontSize = Math.round(w * 0.46);
  const dotSize = Math.max(8, Math.round(w * 0.22));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: w,
        height: h,
        transform: [
          {
            scale: pulse.interpolate({
              inputRange: [0, 1],
              outputRange: [1, 1.1],
            }),
          },
        ],
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.halo,
          {
            borderRadius: underline ? 10 : radius + 4,
            backgroundColor: alpha(tone, 0.18),
            opacity: halo,
            transform: [
              {
                scale: halo.interpolate({
                  inputRange: [0, 1],
                  outputRange: [reduce ? 1 : 0.86, 1],
                }),
              },
            ],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.cell,
          underline
            ? { borderBottomWidth: 2.5, borderColor, backgroundColor: fill }
            : {
                borderWidth: 1.5,
                borderRadius: radius,
                borderColor,
                backgroundColor: fill,
              },
        ]}
      >
        {filled ? (
          <Animated.View style={{ opacity: pop, transform: [{ scale: pop }] }}>
            {secure ? (
              <View
                style={{
                  width: dotSize,
                  height: dotSize,
                  borderRadius: dotSize / 2,
                  backgroundColor: foreground,
                }}
              />
            ) : (
              <Text
                maxFontSizeMultiplier={FONT_CAP}
                style={[
                  styles.char,
                  {
                    color: foreground,
                    fontSize,
                    lineHeight: Math.round(fontSize * 1.2),
                  },
                ]}
              >
                {char}
              </Text>
            )}
          </Animated.View>
        ) : active ? (
          <Animated.View
            style={[
              styles.caret,
              {
                height: Math.round(h * 0.42),
                backgroundColor: tone,
                opacity: caret,
              },
            ]}
          />
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}

/**
 * Helper / error / success line that fades and slides in whenever its text
 * changes (only fades with Reduce Motion). The success tick draws itself.
 */
function Message({ text, kind, reduce }) {
  const { theme } = useTheme();
  const { colors } = theme;
  const [enter] = useState(() => new Animated.Value(0));
  const [draw] = useState(() => new Animated.Value(0));

  useEffect(() => {
    enter.setValue(0);
    Animated.timing(enter, {
      toValue: 1,
      duration: reduce ? 150 : TIMINGS.normal,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    // Reduce Motion: the tick is drawn at once.
    draw.setValue(reduce ? 1 : 0);

    if (kind === 'success' && !reduce) {
      Animated.timing(draw, {
        toValue: 1,
        duration: 360,
        delay: 120,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    }
  }, [text, kind, enter, draw, reduce]);

  const color =
    kind === 'error'
      ? colors.error
      : kind === 'success'
        ? colors.success
        : colors.textMuted;

  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={[
        styles.message,
        {
          opacity: enter,
          transform: [
            {
              translateY: enter.interpolate({
                inputRange: [0, 1],
                outputRange: [reduce ? 0 : 4, 0],
              }),
            },
          ],
        },
      ]}
    >
      {kind === 'error' ? (
        <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
          <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={1.8} />
          <Path
            d="M12 7.6v5.2M12 16.3v.1"
            stroke={color}
            strokeWidth={1.8}
            strokeLinecap="round"
          />
        </Svg>
      ) : kind === 'success' ? (
        <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
          <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={1.8} />
          <AnimatedPath
            d="M8 12.3l2.7 2.7L16 9.6"
            stroke={color}
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={CHECK_LEN}
            strokeDashoffset={draw.interpolate({
              inputRange: [0, 1],
              outputRange: [CHECK_LEN, 0],
            })}
          />
        </Svg>
      ) : null}
      <Text style={[styles.messageText, { color }]}>{text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignSelf: 'stretch',
  },

  disabled: {
    opacity: 0.5,
  },

  row: {
    flexDirection: 'row',
    gap: GAP,
    paddingHorizontal: 4,
    paddingVertical: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },

  halo: {
    position: 'absolute',
    top: -4,
    left: -4,
    right: -4,
    bottom: -4,
  },

  cell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  char: {
    fontWeight: fontWeights.regular,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    includeFontPadding: false,
    textAlignVertical: 'center',
  },

  caret: {
    width: 2,
    borderRadius: 1,
  },

  sep: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  dash: {
    width: 10,
    height: 2,
    borderRadius: 1,
    opacity: 0.6,
  },

  message: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 6,
  },

  messageText: {
    flexShrink: 1,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    fontWeight: fontWeights.regular,
  },

  hidden: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
  },
});
