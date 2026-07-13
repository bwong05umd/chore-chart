import { StyleSheet, View } from 'react-native';
import Svg from 'react-native-svg';

import { colors } from '@/lib/theme';
import { AnimalBase } from './avatars/animals';
import { CosmeticLayer, isBackgroundCosmetic } from './avatars/cosmetics';

/**
 * A personal avatar: a base animal with worn cosmetics, drawn as layered SVG on
 * a shared 100×100 viewBox so any cosmetic lines up on any animal. Purely
 * presentational — props in, JSX out (DESIGN.md / CLAUDE.md conventions).
 *
 * Layer order (back → front): background → animal → accessory → face → hat.
 * Equipped is a slot→cosmetic-key map; missing slots render nothing.
 */
export type EquippedCosmetics = {
  background?: string | null;
  accessory?: string | null;
  face?: string | null;
  hat?: string | null;
};

export default function Avatar({
  animalKey,
  equipped = {},
  size = 120,
  framed = true,
}: {
  animalKey: string;
  equipped?: EquippedCosmetics;
  size?: number;
  /** Draw the paper well backing + rounded frame (off for chips/overlays). */
  framed?: boolean;
}) {
  const hasBg = isBackgroundCosmetic(equipped.background);

  return (
    <View
      style={[
        { width: size, height: size, borderRadius: size * 0.28 },
        framed && styles.frame,
        styles.clip,
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {/* Background: a cosmetic scene, or the default paper well. */}
        {hasBg ? (
          <CosmeticLayer cosmeticKey={equipped.background} />
        ) : null}
        <AnimalBase animalKey={animalKey} />
        <CosmeticLayer cosmeticKey={equipped.accessory} />
        <CosmeticLayer cosmeticKey={equipped.face} />
        <CosmeticLayer cosmeticKey={equipped.hat} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  frame: {
    backgroundColor: colors.paperSunken,
    borderWidth: 1,
    borderColor: colors.line,
  },
});
