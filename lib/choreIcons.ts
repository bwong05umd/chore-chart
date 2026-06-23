// Maps a chore's `icon` key to a MaterialCommunityIcons glyph name. Keeping the
// mapping in one place means chore data stores a stable short key, not a
// vendor-specific glyph string.

import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

type MCIName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const ICONS: Record<string, MCIName> = {
  trash: 'trash-can-outline',
  dishes: 'dishwasher',
  vacuum: 'broom',
  plant: 'flower-outline',
  counter: 'spray-bottle',
  recycle: 'recycle',
  bathroom: 'shower',
  mop: 'bucket-outline',
  porch: 'home-outline',
  laundry: 'tshirt-crew-outline',
  pets: 'paw-outline',
  fridge: 'fridge-outline',
};

export const CHORE_ICON_KEYS = Object.keys(ICONS);

export function choreIcon(key: string | null | undefined): MCIName {
  if (key && ICONS[key]) return ICONS[key];
  return 'checkbox-marked-circle-outline';
}
