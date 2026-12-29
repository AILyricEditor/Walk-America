import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../providers/ThemeProvider';

/**
 * The 12 visual level tiers. Purely cosmetic: tiers are derived from the
 * player's current level (5 levels per tier) and never affect EXP or how
 * players level up.
 */
export const LEVEL_TIERS = [
  { name: 'Copper', color: '#A96742' },
  { name: 'Bronze', color: '#95602F' },
  { name: 'Silver', color: '#82909D' },
  { name: 'Gold', color: '#B68A27' },
  { name: 'Emerald', color: '#287D57' },
  { name: 'Sapphire', color: '#2866AE' },
  { name: 'Amethyst', color: '#7946A9' },
  { name: 'Ruby', color: '#AC304B' },
  { name: 'Diamond', color: '#579DAF' },
  { name: 'Obsidian', color: '#41404D' },
  { name: 'Celestial', color: '#6651B5' },
  { name: 'Ascendant', color: '#A77A32' },
];

/** Visual tier for a player level: levels 1–5 Copper, 6–10 Bronze, …, 56+ Ascendant. */
export function getLevelTier(level) {
  const numericLevel = Number(level);
  if (!Number.isFinite(numericLevel) || numericLevel < 1) {
    return null;
  }
  const index = Math.min(
    LEVEL_TIERS.length - 1,
    Math.floor((Math.floor(numericLevel) - 1) / 5),
  );
  return { ...LEVEL_TIERS[index], index };
}

/** Lightens (positive percent) or darkens (negative) a #RRGGBB color. */
function shadeColor(hex, percent) {
  const value = parseInt(hex.slice(1), 16);
  const amount = Math.round((percent / 100) * 255);
  const clamp = (channel) => Math.max(0, Math.min(255, channel + amount));
  const r = clamp((value >> 16) & 0xff);
  const g = clamp((value >> 8) & 0xff);
  const b = clamp(value & 0xff);
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Decorative accents per tier, positioned around the badge's edge. They
 * only render on larger badges so small avatars stay readable.
 */
function tierAccents(tierIndex) {
  if (tierIndex <= 2) {
    // Copper/Bronze stay clean; Silver gets one engraved dot.
    return tierIndex === 2 ? [{ icon: 'ellipse', side: 'top' }] : [];
  }
  if (tierIndex === 3) {
    return [{ icon: 'star', side: 'top' }];
  }
  if (tierIndex === 4) {
    return [
      { icon: 'star', side: 'top' },
      { icon: 'ellipse', side: 'left' },
      { icon: 'ellipse', side: 'right' },
    ];
  }
  if (tierIndex === 5) {
    return [
      { icon: 'star', side: 'top' },
      { icon: 'diamond', side: 'left' },
      { icon: 'diamond', side: 'right' },
    ];
  }
  if (tierIndex <= 7) {
    return [
      { icon: 'star', side: 'top' },
      { icon: 'diamond', side: 'left' },
      { icon: 'diamond', side: 'right' },
    ];
  }
  if (tierIndex === 8) {
    return [
      { icon: 'diamond', side: 'top' },
      { icon: 'diamond', side: 'left' },
      { icon: 'diamond', side: 'right' },
    ];
  }
  if (tierIndex === 9) {
    return [
      { icon: 'ellipse', side: 'top' },
      { icon: 'ellipse', side: 'left' },
      { icon: 'ellipse', side: 'right' },
    ];
  }
  if (tierIndex === 10) {
    return [
      { icon: 'star', side: 'top' },
      { icon: 'sparkles', side: 'left' },
      { icon: 'sparkles', side: 'right' },
    ];
  }
  // Ascendant: a small crown-like arc of stars across the top.
  return [
    { icon: 'star', side: 'topLeft' },
    { icon: 'star', side: 'top' },
    { icon: 'star', side: 'topRight' },
    { icon: 'diamond', side: 'left' },
    { icon: 'diamond', side: 'right' },
  ];
}

const ACCENT_POSITIONS = {
  top: { top: 0, left: 0, right: 0 },
  topLeft: { top: 1, left: '18%' },
  topRight: { top: 1, right: '18%' },
  left: { left: 0, top: '42%' },
  right: { right: 0, top: '42%' },
};

/**
 * Circular level badge built purely from native elements (no image
 * assets): a tier-colored center with a bold white level number, wrapped
 * in metallic-looking concentric rings that–as tiers rise–gain extra
 * layers, thicker metal, and small star/diamond accents. Every tier keeps
 * the same compact circular footprint for a given `size`.
 *
 * Renders nothing for missing/invalid levels.
 */
export function LevelBadge({ level, size = 32, style = undefined }) {
  const { theme } = useTheme();
  const tier = getLevelTier(level);

  if (!tier) {
    return null;
  }

  const numericLevel = Math.floor(Number(level));
  const isBright = tier.index === 8; // Diamond: brighter highlights.
  const isDark = tier.index === 9; // Obsidian: dark layered metal.
  const metal = shadeColor(
    tier.color,
    isBright ? 38 : isDark ? -14 : tier.index >= 7 ? 26 : 20,
  );
  const engraved = shadeColor(tier.color, isDark ? 16 : -22);

  // Ring structure grows with the tier: Copper = one clean ring, Bronze
  // thicker, Silver+ adds an inner ring; the top tiers add a third.
  const edge = Math.max(1.5, size * 0.055);
  const ring = Math.max(1.2, size * (0.075 + (tier.index >= 1 ? 0.018 : 0)));
  const innerRing = tier.index >= 2 ? Math.max(1, size * 0.045) : 0;
  const outerRing = tier.index >= 10 ? Math.max(1, size * 0.04) : 0;

  const showAccents = size >= 26;
  const accentSize = Math.max(6, size * 0.2);
  const fontSize = Math.max(8, Math.min(16, size * 0.4));

  const center = (
    <View
      style={[
        styles.center,
        {
          backgroundColor: tier.color,
          borderColor: engraved,
          borderWidth: innerRing > 0 ? innerRing : 0,
          padding: innerRing > 0 ? innerRing : 0,
        },
      ]}
    >
      <View style={styles.centerFace}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={[styles.levelText, { fontSize, lineHeight: fontSize + 2 }]}
        >
          {numericLevel}
        </Text>
      </View>
    </View>
  );

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Level ${numericLevel}, ${tier.name}`}
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          // Contrasting outer edge so the badge reads over any avatar.
          borderColor: theme.colors.background,
          backgroundColor: metal,
        },
        style,
      ]}
    >
      <View
        style={[
          styles.ring,
          {
            borderRadius: size / 2,
            padding: ring + outerRing,
            backgroundColor: metal,
          },
        ]}
      >
        {outerRing > 0 ? (
          <View
            style={[
              styles.ring,
              {
                borderRadius: size / 2,
                padding: ring,
                backgroundColor: shadeColor(tier.color, 30),
              },
            ]}
          >
            {center}
          </View>
        ) : (
          center
        )}
      </View>

      {showAccents
        ? tierAccents(tier.index).map((accent, index) => (
            <View
              key={`${accent.icon}-${accent.side}`}
              pointerEvents="none"
              style={[styles.accent, ACCENT_POSITIONS[accent.side]]}
            >
              <Ionicons
                name={accent.icon}
                size={accentSize}
                color={index === 0 ? '#FFFFFF' : metal}
              />
            </View>
          ))
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 2,
    alignItems: 'stretch',
    justifyContent: 'center',
  },
  ring: {
    flex: 1,
  },
  center: {
    flex: 1,
    borderRadius: 999,
    overflow: 'hidden',
  },
  centerFace: {
    flex: 1,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelText: {
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  accent: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
