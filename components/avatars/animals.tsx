// animals.tsx — the animal base layer of an avatar.
//
// Animals are the Kenney "Animal Pack Remastered" round-outline sprites (PNG),
// drawn as an <Image> on the SHARED 100×100 viewBox used by Avatar.tsx so the
// SVG cosmetics (cosmetics.tsx) keep layering on top. Each sprite is a round
// head centered on the canvas; cosmetics anchor to it the same as before:
//   • head fills the canvas, eyes ~ y56     • hat brim ~ y32     • neck ~ y86
// Adding an animal = drop its PNG in assets/animals/, add one entry to REGISTRY
// here, and one row in the `animals` table (key must match the filename).

import { Image as SvgImage } from 'react-native-svg';
import type { ImageSourcePropType } from 'react-native';

// Static requires (Metro needs literal paths). Keyed by the animal `key` in the
// `animals` table, which matches the Kenney sprite filename.
const REGISTRY: Record<string, ImageSourcePropType> = {
  // commons
  dog: require('../../assets/animals/dog.png'),
  pig: require('../../assets/animals/pig.png'),
  chicken: require('../../assets/animals/chicken.png'),
  cow: require('../../assets/animals/cow.png'),
  chick: require('../../assets/animals/chick.png'),
  monkey: require('../../assets/animals/monkey.png'),
  rabbit: require('../../assets/animals/rabbit.png'),
  horse: require('../../assets/animals/horse.png'),
  // uncommon
  duck: require('../../assets/animals/duck.png'),
  goat: require('../../assets/animals/goat.png'),
  frog: require('../../assets/animals/frog.png'),
  owl: require('../../assets/animals/owl.png'),
  parrot: require('../../assets/animals/parrot.png'),
  penguin: require('../../assets/animals/penguin.png'),
  snake: require('../../assets/animals/snake.png'),
  zebra: require('../../assets/animals/zebra.png'),
  // rare
  bear: require('../../assets/animals/bear.png'),
  buffalo: require('../../assets/animals/buffalo.png'),
  giraffe: require('../../assets/animals/giraffe.png'),
  gorilla: require('../../assets/animals/gorilla.png'),
  hippo: require('../../assets/animals/hippo.png'),
  moose: require('../../assets/animals/moose.png'),
  // epic
  elephant: require('../../assets/animals/elephant.png'),
  panda: require('../../assets/animals/panda.png'),
  sloth: require('../../assets/animals/sloth.png'),
  walrus: require('../../assets/animals/walrus.png'),
  rhino: require('../../assets/animals/rhino.png'),
  // legendary
  narwhal: require('../../assets/animals/narwhal.png'),
  whale: require('../../assets/animals/whale.png'),
  crocodile: require('../../assets/animals/crocodile.png'),
};

export const ANIMAL_KEYS = Object.keys(REGISTRY);

// Inset the sprite from the canvas edges so it sits with breathing room inside
// the avatar frame (the portrait sprites are head + ears, so full-bleed reads
// as too big). PAD is in viewBox units; 18 ≈ an 18% margin on each side.
const PAD = 18;

/** Renders the base animal sprite for `key` (falls back to the dog). */
export function AnimalBase({ animalKey }: { animalKey: string }) {
  const src = REGISTRY[animalKey] ?? REGISTRY.dog;
  // Fit the portrait sprite into the padded box, centered, preserving aspect.
  return (
    <SvgImage
      href={src}
      x={PAD}
      y={PAD}
      width={100 - PAD * 2}
      height={100 - PAD * 2}
      preserveAspectRatio="xMidYMid meet"
    />
  );
}
