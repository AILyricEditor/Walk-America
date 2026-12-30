import { Image, StyleSheet, Text, View } from 'react-native';

const BADGES_SHEET = require('../../assets/badges.png');
const SHEET_WIDTH = 1536;
const SHEET_HEIGHT = 1024;

/**
 * The 12 visual level tiers. Purely cosmetic: tiers are derived from the
 * player's current level (5 levels per tier) and never affect EXP or how
 * players level up. `color` is the tier's representative color (also used
 * for the level-page tier label/pulse); `art` selects the tier's badge
 * from /assets/badges.png (see TIER_ARTWORK).
 */
export const LEVEL_TIERS = [
  { name: 'Copper', color: '#A96742', art: 'copper' },
  { name: 'Bronze', color: '#95602F', art: 'bronze' },
  { name: 'Silver', color: '#82909D', art: 'silver' },
  { name: 'Gold', color: '#B68A27', art: 'gold' },
  { name: 'Emerald', color: '#287D57', art: 'emerald' },
  { name: 'Sapphire', color: '#2866AE', art: 'sapphire' },
  { name: 'Amethyst', color: '#7946A9', art: 'amethyst' },
  { name: 'Ruby', color: '#AC304B', art: 'ruby' },
  { name: 'Diamond', color: '#579DAF', art: 'diamond' },
  { name: 'Obsidian', color: '#41404D', art: 'obsidian' },
  { name: 'Celestial', color: '#6651B5', art: 'celestial' },
  { name: 'Ascendant', color: '#A77A32', art: 'ascendant' },
];

/**
 * Measured artwork rectangles in /assets/badges.png (1536×1024, 4 columns ×
 * 3 rows of tier badges). Each `side` is a square crop around one badge, so
 * drawing it into a square badge box keeps the artwork 1:1 with no
 * stretching or neighbour bleed. `anchorX`/`anchorY` are the visual centre
 * of that badge's inner face, relative to the crop's top-left corner, in
 * source pixels — the level number is centred on this point.
 *
 * `badgeScale` scales the whole badge (artwork and box) around its face
 * centre so the number has about the same padding on every tier. The
 * measured inner face diameters are ≈0.65 / 0.61 / 0.58 / 0.57 / 0.56 /
 * 0.51 / 0.51 / 0.51 / 0.34 / 0.34 / 0.33 / 0.34 of `side`, so the lower
 * tiers (large inner faces) scale down and the star tiers (small inner
 * faces) scale up to bring the face near ≈0.44 of `size`. The four star
 * tiers step up from Diamond to Ascendant (1.15 → 1.24 → 1.34 → 1.42) so
 * they look progressively bigger while their numbers still fit inside.
 * All badges stay 1:1, show in full with no clipping, and keep the number
 * centred on the face.
 */
const TIER_ARTWORK = {
  copper: { x: 61, y: 6, side: 306, anchorX: 152.5, anchorY: 153.5, badgeScale: 0.68 },
  bronze: { x: 429, y: 8, side: 300, anchorX: 150, anchorY: 149, badgeScale: 0.72 },
  silver: { x: 799, y: 0, side: 319, anchorX: 160, anchorY: 156, badgeScale: 0.77 },
  gold: { x: 1178, y: 0, side: 321, anchorX: 160.5, anchorY: 156, badgeScale: 0.77 },
  emerald: { x: 58, y: 328, side: 311, anchorX: 155.5, anchorY: 155.5, badgeScale: 0.79 },
  sapphire: { x: 417, y: 317, side: 326, anchorX: 163.5, anchorY: 161, badgeScale: 0.88 },
  amethyst: { x: 799, y: 319, side: 323, anchorX: 161, anchorY: 164, badgeScale: 0.98 },
  ruby: { x: 1176, y: 318, side: 323, anchorX: 161, anchorY: 163, badgeScale: 0.96 },
  diamond: { x: 28, y: 639, side: 371, anchorX: 190, anchorY: 188, badgeScale: 1.15 },
  obsidian: { x: 401, y: 644, side: 361, anchorX: 180.5, anchorY: 184, badgeScale: 1.24 },
  celestial: { x: 774, y: 639, side: 370, anchorX: 191, anchorY: 193, badgeScale: 1.34 },
  ascendant: { x: 1147, y: 638, side: 383, anchorX: 194, anchorY: 191, badgeScale: 1.42 },
};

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
 * Rendered box size of the badge: `size` multiplied by the tier's
 * `badgeScale` (below 1× on lower tiers, above 1× on the star tiers). Needed
 * where another element must align with the visible badge, such as the
 * current-level pulse halo.
 */
export function getLevelBadgeDisplaySize(level, size = 32) {
  const tier = getLevelTier(level);
  const badgeScale = tier ? TIER_ARTWORK[tier.art].badgeScale ?? 1 : 1;
  return size * badgeScale;
}

/**
 * Level badge: the tier's artwork from /assets/badges.png, cropped to a
 * square around that badge and scaled uniformly into a square box (always
 * 1:1, never stretched), with the player's actual level number overlaid as
 * bold white text centred on the badge's inner face. Each tier draws the
 * whole badge at `size` × its `badgeScale` (box included), so every inner
 * face is about the same size around the number and the padding looks the
 * same on all tiers, with nothing clipped. The text box is shifted up
 * slightly to compensate for the space the font leaves below the digits, so
 * the digits themselves look vertically centred.
 * Renders nothing for missing/invalid levels.
 */
export function LevelBadge({ level, size = 32, style = undefined }) {
  const tier = getLevelTier(level);

  if (!tier) {
    return null;
  }

  const art = TIER_ARTWORK[tier.art];
  const numericLevel = Math.floor(Number(level));
  const label = String(numericLevel);

  // Size the number to sit comfortably inside the badge's inner face
  // (slightly down for 3+ digits). Every tier keeps this number size and
  // adjusts the badge around it instead (see badgeScale in TIER_ARTWORK).
  const digitScale =
    label.length <= 1 ? 1.1 : label.length === 2 ? 1 : label.length === 3 ? 0.78 : 0.64;
  const fontSize = Math.max(6, size * 0.27 * digitScale);
  const lineHeight = fontSize + 2;

  // The whole badge scales by `badgeScale` around its face centre (box
  // included), so the full artwork shows and the anchor stays on the face.
  // Uniform scale: one source pixel maps to the same length on both axes.
  const displaySize = getLevelBadgeDisplaySize(numericLevel, size);
  const scale = displaySize / art.side;
  const anchorX = (art.anchorX / art.side) * displaySize;
  const anchorY = (art.anchorY / art.side) * displaySize;
  // Digits sit about 0.055em below the centre of their line box in the
  // system font; lift the box by that amount so the glyphs are centred.
  const glyphLift = fontSize * 0.055;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Level ${numericLevel}, ${tier.name}`}
      style={[styles.badge, { width: displaySize, height: displaySize }, style]}
    >
      <View style={[styles.crop, { width: displaySize, height: displaySize }]}>
        <Image
          source={BADGES_SHEET}
          resizeMode="stretch"
          style={{
            position: 'absolute',
            left: -art.x * scale,
            top: -art.y * scale,
            width: SHEET_WIDTH * scale,
            height: SHEET_HEIGHT * scale,
          }}
        />
      </View>
      <Text
        numberOfLines={1}
        allowFontScaling={false}
        style={[
          styles.levelText,
          {
            fontSize,
            lineHeight,
            width: size,
            left: anchorX - size / 2,
            top: anchorY - lineHeight / 2 - glyphLift,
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
  crop: {
    position: 'absolute',
    top: 0,
    left: 0,
    overflow: 'hidden',
  },
  levelText: {
    position: 'absolute',
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    includeFontPadding: false,
  },
});
