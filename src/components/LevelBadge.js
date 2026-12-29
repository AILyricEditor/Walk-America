import { Image, StyleSheet, Text, View } from 'react-native';

// Single sprite-sheet asset: 1536×1024, 4 columns × 3 rows
// (Copper…Ascendant, left-to-right, top-to-bottom). The badges are NOT
// perfectly aligned to the nominal 384×341.33 tiles (e.g. Diamond's star
// tips cross into the next tile and vertical extents vary per row), so
// each badge is cropped by its measured artwork bounding box instead of
// a fixed grid cell — that keeps the whole badge visible with no
// neighbouring frames bleeding in. The sheet has a transparent
// background (alpha ≈0 outside the artwork, ≈250+ inside).
const BADGE_SPRITE = require('../../assets/badges.png');
const SPRITE_WIDTH = 1536;
const SPRITE_HEIGHT = 1024;
const CROP_PADDING = 6; // px of transparent margin around each badge

/**
 * The 12 visual level tiers. Purely cosmetic: tiers are derived from the
 * player's current level (5 levels per tier) and never affect EXP or how
 * players level up. `color` is the tier's representative color (also used
 * for the level-page tier label/pulse); the badge artwork itself comes
 * from the sprite sheet.
 */
// `face` = the inner frame that holds the number (the solid center disc/
// polygon inside the rim), measured from the artwork: `scale` is its size
// as a fraction of the badge's largest crop dimension, `dy` its vertical
// center offset as a fraction of display size (shield faces sit slightly
// high). Spiky high tiers have small faces relative to their spikes.
export const LEVEL_TIERS = [
  { name: 'Copper', color: '#A96742', crop: { x: 81, y: 25, w: 283, h: 272 }, face: { scale: 0.78, dy: 0 } },
  { name: 'Bronze', color: '#95602F', crop: { x: 441, y: 25, w: 279, h: 271 }, face: { scale: 0.72, dy: 0 } },
  { name: 'Silver', color: '#82909D', crop: { x: 826, y: 9, w: 267, h: 302 }, face: { scale: 0.61, dy: 0 } },
  { name: 'Gold', color: '#B68A27', crop: { x: 1194, y: 8, w: 268, h: 306 }, face: { scale: 0.6, dy: 0 } },
  { name: 'Emerald', color: '#287D57', crop: { x: 85, y: 344, w: 275, h: 272 }, face: { scale: 0.71, dy: 0 } },
  { name: 'Sapphire', color: '#2866AE', crop: { x: 452, y: 334, w: 258, h: 295 }, face: { scale: 0.58, dy: -0.03 } },
  { name: 'Amethyst', color: '#7946A9', crop: { x: 808, y: 333, w: 305, h: 296 }, face: { scale: 0.61, dy: 0 } },
  { name: 'Ruby', color: '#AC304B', crop: { x: 1205, y: 335, w: 249, h: 297 }, face: { scale: 0.56, dy: -0.03 } },
  { name: 'Diamond', color: '#579DAF', crop: { x: 57, y: 651, w: 330, h: 338 }, face: { scale: 0.47, dy: 0 } },
  { name: 'Obsidian', color: '#41404D', crop: { x: 425, y: 649, w: 322, h: 340 }, face: { scale: 0.53, dy: 0 } },
  { name: 'Celestial', color: '#6651B5', crop: { x: 791, y: 647, w: 342, h: 343 }, face: { scale: 0.51, dy: 0 } },
  { name: 'Ascendant', color: '#A77A32', crop: { x: 1166, y: 643, w: 324, h: 349 }, face: { scale: 0.53, dy: 0 } },
];

// Every tier's inner frame is normalized to this fraction of the nominal
// badge size, so the level number fits the frame (not the spikes) and
// stays the same size across tiers.
const TARGET_FACE_SCALE = 0.62;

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
 * Circular-footprint level badge rendered from the sprite sheet: the
 * tier's artwork is cropped to its bounding box, scaled to fit the
 * badge's display size (preserving proportions, centered), and the
 * player's actual level number is overlaid in bold white at the center.
 * The outer windowing clips at the badge bounds, so adjacent sprite
 * frames can never bleed in. Renders nothing for missing/invalid levels.
 */
export function LevelBadge({ level, size = 32, style = undefined }) {
  const tier = getLevelTier(level);

  if (!tier) {
    return null;
  }

  const numericLevel = Math.floor(Number(level));
  const label = String(numericLevel);
  const crop = tier.crop;

  // Scale the artwork per tier so the INNER FRAME (not the outer spikes)
  // normalizes to TARGET_FACE_SCALE of the nominal size: spiky tiers are
  // scaled up, full-face tiers slightly down. The crop window grows with
  // the artwork (centered on the nominal badge box, which is what layout
  // and avatar positioning use), so spikes are never clipped, while the
  // window still clips anything outside this badge's crop.
  const cropW = crop.w + CROP_PADDING * 2;
  const cropH = crop.h + CROP_PADDING * 2;
  // Cap the upscale so spikes don't overflow into surrounding content.
  const artScale = Math.min(
    1.2,
    Math.max(0.78, TARGET_FACE_SCALE / tier.face.scale),
  );
  const windowSize = size * artScale;
  const scale = windowSize / Math.max(cropW, cropH);
  const imageWidth = SPRITE_WIDTH * scale;
  const imageHeight = SPRITE_HEIGHT * scale;
  const imageLeft = (windowSize - cropW * scale) / 2 - (crop.x - CROP_PADDING) * scale;
  const imageTop = (windowSize - cropH * scale) / 2 - (crop.y - CROP_PADDING) * scale;

  // Number sized to the normalized inner frame, shrunk slightly for
  // 3+ digit levels.
  const digitScale = label.length <= 2 ? 1 : label.length === 3 ? 0.82 : 0.68;
  const actualFaceSize = size * tier.face.scale * artScale;
  const fontSize = Math.max(
    6.5,
    Math.min(16, actualFaceSize * 0.52 * digitScale),
  );

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Level ${numericLevel}, ${tier.name}`}
      style={[styles.badge, { width: size, height: size }, style]}
    >
      <View
        style={[
          styles.cropWindow,
          {
            width: windowSize,
            height: windowSize,
            left: (size - windowSize) / 2,
            top: (size - windowSize) / 2,
          },
        ]}
      >
        <Image
          source={BADGE_SPRITE}
          resizeMode="stretch"
          style={{
            position: 'absolute',
            width: imageWidth,
            height: imageHeight,
            left: imageLeft,
            top: imageTop,
          }}
        />
      </View>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
        style={[
          styles.levelText,
          {
            fontSize,
            lineHeight: fontSize + 2,
            transform: [{ translateY: tier.face.dy * size }],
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
  cropWindow: {
    position: 'absolute',
    top: 0,
    left: 0,
    overflow: 'hidden',
  },
  levelText: {
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
});
