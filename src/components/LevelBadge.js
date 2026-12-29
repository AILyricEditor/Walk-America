import { SvgXml } from 'react-native-svg';
import { StyleSheet, Text, View } from 'react-native';

import { BADGE_SVGS } from './badgeArtwork';

/**
 * The 12 visual level tiers. Purely cosmetic: tiers are derived from the
 * player's current level (5 levels per tier) and never affect EXP or how
 * players level up. `color` is the tier's representative color (also used
 * for the level-page tier label/pulse); the badge artwork itself is the
 * matching SVG from /assets/badges.
 */
export const LEVEL_TIERS = [
  { name: 'Copper', color: '#A96742', svg: 'copper' },
  { name: 'Bronze', color: '#95602F', svg: 'bronze' },
  { name: 'Silver', color: '#82909D', svg: 'silver' },
  { name: 'Gold', color: '#B68A27', svg: 'gold' },
  { name: 'Emerald', color: '#287D57', svg: 'emerald' },
  { name: 'Sapphire', color: '#2866AE', svg: 'sapphire' },
  { name: 'Amethyst', color: '#7946A9', svg: 'amethyst' },
  { name: 'Ruby', color: '#AC304B', svg: 'ruby' },
  { name: 'Diamond', color: '#579DAF', svg: 'diamond' },
  { name: 'Obsidian', color: '#41404D', svg: 'obsidian' },
  { name: 'Celestial', color: '#6651B5', svg: 'celestial' },
  { name: 'Ascendant', color: '#A77A32', svg: 'ascendant' },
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

/**
 * Level badge: the tier's SVG artwork from /assets/badges (384×384, every
 * tier sharing the same centered medallion), with the player's actual
 * level number overlaid as bold white text centered over the SVG. No
 * custom positioning — the number sits at the badge's center, sized to
 * the medallion (diameter ≈ 52% of the badge). Renders nothing for
 * missing/invalid levels.
 */
export function LevelBadge({ level, size = 32, style = undefined }) {
  const tier = getLevelTier(level);

  if (!tier) {
    return null;
  }

  const numericLevel = Math.floor(Number(level));
  const label = String(numericLevel);

  // Medallion diameter is 198/384 ≈ 52% of the badge; size the number
  // to sit comfortably inside it (slightly down for 3+ digits).
  const digitScale =
    label.length <= 1 ? 1.1 : label.length === 2 ? 1 : label.length === 3 ? 0.78 : 0.64;
  const fontSize = Math.max(6, size * 0.27 * digitScale);
  const lineHeight = fontSize + 2;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Level ${numericLevel}, ${tier.name}`}
      style={[styles.badge, { width: size, height: size }, style]}
    >
      <SvgXml
        xml={BADGE_SVGS[tier.svg]}
        width={size}
        height={size}
        style={styles.artwork}
      />
      <Text
        numberOfLines={1}
        allowFontScaling={false}
        style={[
          styles.levelText,
          {
            fontSize,
            lineHeight,
            width: size,
            top: (size - lineHeight) / 2,
          },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  artwork: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  levelText: {
    position: 'absolute',
    left: 0,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
});
