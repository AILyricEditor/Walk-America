import {
  FontAwesome6,
  Ionicons,
  MaterialCommunityIcons,
} from '@expo/vector-icons';

const ICON_FAMILIES = {
  fontawesome6: FontAwesome6,
  material: MaterialCommunityIcons,
};

/**
 * Renders a preset glyph from whichever icon family it declares. Most presets
 * use Ionicons; instrument presets need FontAwesome 6 or Material Community.
 */
export function AvatarPresetIcon({ preset, size = 20, color }) {
  if (!preset?.icon) {
    return null;
  }

  const Icon = ICON_FAMILIES[preset.family] ?? Ionicons;

  return <Icon name={preset.icon} size={size} color={color} />;
}
