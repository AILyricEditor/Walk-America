export const AVATAR_PRESETS = [
  { id: 'walker', label: 'Walker', icon: 'walk' },
  { id: 'trail', label: 'Trail', icon: 'trail-sign' },
  { id: 'compass', label: 'Compass', icon: 'compass' },
  { id: 'map', label: 'Map', icon: 'map' },
  { id: 'sunrise', label: 'Sunrise', icon: 'sunny' },
  { id: 'nature', label: 'Nature', icon: 'leaf' },
  { id: 'bike', label: 'Bike', icon: 'bicycle' },
  { id: 'sail', label: 'Sail', icon: 'boat' },
  { id: 'fly', label: 'Fly', icon: 'airplane' },
  { id: 'world', label: 'World', icon: 'earth' },
  { id: 'launch', label: 'Launch', icon: 'rocket' },
  { id: 'heart', label: 'Heart', icon: 'heart' },
  { id: 'star', label: 'Star', icon: 'star' },
  { id: 'energy', label: 'Energy', icon: 'flash' },
  { id: 'paws', label: 'Paws', icon: 'paw' },
  { id: 'ocean', label: 'Ocean', icon: 'fish' },
  { id: 'bloom', label: 'Bloom', icon: 'flower' },
  { id: 'night', label: 'Night', icon: 'moon' },
  { id: 'photo', label: 'Photo', icon: 'camera' },
  { id: 'music', label: 'Music', icon: 'musical-notes' },
  { id: 'play', label: 'Play', icon: 'game-controller' },
  { id: 'read', label: 'Read', icon: 'book' },
  { id: 'coffee', label: 'Coffee', icon: 'cafe' },
  { id: 'slice', label: 'Slice', icon: 'pizza' },
  { id: 'gridiron', label: 'Gridiron', icon: 'football' },
  { id: 'hoops', label: 'Hoops', icon: 'basketball' },
  { id: 'fitness', label: 'Fitness', icon: 'fitness' },
  { id: 'campfire', label: 'Campfire', icon: 'bonfire' },
  { id: 'rain', label: 'Rain', icon: 'umbrella' },
  { id: 'snow', label: 'Snow', icon: 'snow' },
  { id: 'trophy', label: 'Trophy', icon: 'trophy' },
  {
    id: 'drums',
    label: 'Drums',
    icon: 'drum',
    family: 'fontawesome6',
  },
  {
    id: 'guitar',
    label: 'Guitar',
    icon: 'guitar',
    family: 'fontawesome6',
  },
  {
    id: 'mic',
    label: 'Mic',
    icon: 'microphone',
    family: 'fontawesome6',
  },
  { id: 'piano', label: 'Piano', icon: 'piano', family: 'material' },
  {
    id: 'sax',
    label: 'Sax',
    icon: 'saxophone',
    family: 'material',
  },
];

export function avatarPresetValue(id) {
  return `preset:${id}`;
}

export function getAvatarPreset(value) {
  if (typeof value !== 'string' || !value.startsWith('preset:')) {
    return null;
  }

  const id = value.slice('preset:'.length);
  return AVATAR_PRESETS.find(preset => preset.id === id) ?? null;
}

export function isAvatarUrl(value) {
  return typeof value === 'string' && /^https?:\/\//i.test(value);
}
