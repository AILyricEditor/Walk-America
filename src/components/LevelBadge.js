import { Image, StyleSheet, Text, View } from 'react-native';

// Single sprite-sheet asset: 1536×1024, 4 columns × 3 rows (Copper…
// Ascendant, left-to-right, top-to-bottom). Badges are cropped by their
// measured artwork bounding boxes, and each tier records the measured
// center and size of its inner face (the room left for the number inside
// the rim), so the level number is visually centered in that face and
// scaled to fit it comfortably at any display size.
const BADGE_SPRITE = require('../../assets/badges.png');
const SPRITE_WIDTH = 1536;
const SPRITE_HEIGHT = 1024;
const CROP_PADDING = 6; // px of transparent margin around each badge

/**
 * The 12 visual level tiers. Purely cosmetic: tiers are derived from the
 * player's current level (5 levels per tier) and never affect EXP or how
 * players level up. `color` is the tier's representative color (also used
 * for the level-page tier label/pulse); badge artwork comes from the
 * sprite sheet. `crop` is the badge artwork's bounding box in the sheet;
 * `face` is the inner number area's center and size in sheet pixels
 * (visually calibrated), and `fontScale` multiplies the face's smaller
 * dimension to size the level number inside it.
 */
export const LEVEL_TIERS = [
  { name: 'Copper', color: '#A96742', crop: { x: 65, y: 17, w: 299, h: 285 }, face: { cx: 213.5, cy: 150.5, w: 221, h: 211 }, fontScale: 0.55 },
  { name: 'Bronze', color: '#95602F', crop: { x: 433, y: 18, w: 292, h: 281 }, face: { cx: 579, cy: 147.5, w: 210, h: 185 }, fontScale: 0.6 },
  { name: 'Silver', color: '#82909D', crop: { x: 818, y: 4, w: 281, h: 311 }, face: { cx: 959.5, cy: 146.5, w: 185, h: 199 }, fontScale: 0.6 },
  { name: 'Gold', color: '#B68A27', crop: { x: 1197, y: 4, w: 283, h: 313 }, face: { cx: 1339, cy: 148, w: 194, h: 200 }, fontScale: 0.6 },
  { name: 'Emerald', color: '#287D57', crop: { x: 62, y: 333, w: 303, h: 300 }, face: { cx: 212, cy: 474.5, w: 182, h: 171 }, fontScale: 0.65 },
  { name: 'Sapphire', color: '#2866AE', crop: { x: 441, y: 321, w: 278, h: 318 }, face: { cx: 581, cy: 464.5, w: 200, h: 169 }, fontScale: 0.6 },
  { name: 'Amethyst', color: '#7946A9', crop: { x: 803, y: 330, w: 315, h: 307 }, face: { cx: 958, cy: 479.5, w: 168, h: 165 }, fontScale: 0.5 },
  { name: 'Ruby', color: '#AC304B', crop: { x: 1187, y: 322, w: 301, h: 315 }, face: { cx: 1335.5, cy: 467.5, w: 193, h: 151 }, fontScale: 0.65 },
  { name: 'Diamond', color: '#579DAF', crop: { x: 32, y: 643, w: 363, h: 363 }, face: { cx: 217.5, cy: 821, w: 145, h: 145 }, fontScale: 0.58 },
  { name: 'Obsidian', color: '#41404D', crop: { x: 414, y: 648, w: 335, h: 353 }, face: { cx: 580.5, cy: 821, w: 139, h: 139 }, fontScale: 0.56 },
  { name: 'Celestial', color: '#6651B5', crop: { x: 777, y: 643, w: 363, h: 362 }, face: { cx: 961.5, cy: 822.5, w: 139, h: 139 }, fontScale: 0.6 },
  { name: 'Ascendant', color: '#A77A32', crop: { x: 1152, y: 641, w: 378, h: 371 }, face: { cx: 1342.5, cy: 821.5, w: 139, h: 139 }, fontScale: 0.6 },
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
 * Level badge rendered from the sprite sheet: the tier's artwork is
 * cropped to its bounding box and scaled to fit the display size
 * (preserving proportions, centered), and the player's actual level
 * number is overlaid bold white, centered on the badge's inner face and
 * sized from that face so it always fits comfortably inside it. The
 * crop window clips at the badge bounds, so neighboring sprite frames
 * never bleed in. Renders nothing for missing/invalid levels.
 */
export function LevelBadge({ level, size = 32, style = undefined }) {
  const tier = getLevelTier(level);

  if (!tier) {
    return null;
  }

  const numericLevel = Math.floor(Number(level));
  const label = String(numericLevel);
  const { crop, face } = tier;

  // Scale the whole sheet so this badge's crop (plus padding) fits the
  // display size, then offset the sheet so the crop lands centered.
  const cropW = crop.w + CROP_PADDING * 2;
  const cropH = crop.h + CROP_PADDING * 2;
  const scale = size / Math.max(cropW, cropH);
  const imageWidth = SPRITE_WIDTH * scale;
  const imageHeight = SPRITE_HEIGHT * scale;
  const imageLeft = (size - cropW * scale) / 2 - (crop.x - CROP_PADDING) * scale;
  const imageTop = (size - cropH * scale) / 2 - (crop.y - CROP_PADDING) * scale;

  // Inner-face center in display coordinates.
  const faceCenterX =
    (size - cropW * scale) / 2 + (face.cx - (crop.x - CROP_PADDING)) * scale;
  const faceCenterY =
    (size - cropH * scale) / 2 + (face.cy - (crop.y - CROP_PADDING)) * scale;

  // Number sized to the inner face: roughly half the face's smaller
  // dimension, so 1–2 digit numbers sit comfortably inside every face
  // (wide shield faces, small spiky-tier center circles alike); shrink
  // slightly for 3+ digits.
  const faceMinSize = Math.min(face.w, face.h) * scale;
  const digitScale =
    label.length <= 1 ? 1.12 : label.length === 2 ? 1 : label.length === 3 ? 0.78 : 0.64;
  const fontSize = Math.max(
    5,
    Math.min(18, faceMinSize * (tier.fontScale ?? 0.5) * digitScale),
  );
  const lineHeight = fontSize + 2;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Level ${numericLevel}, ${tier.name}`}
      style={[styles.badge, { width: size, height: size }, style]}
    >
      <View style={[styles.cropWindow, { width: size, height: size }]}>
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
        minimumFontScale={0.5}
        style={[
          styles.levelText,
          {
            fontSize,
            lineHeight,
            width: size,
            left: faceCenterX - size / 2,
            top: faceCenterY - lineHeight / 2,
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
    position: 'absolute',
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
});
