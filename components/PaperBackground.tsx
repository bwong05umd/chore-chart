import { ReactNode } from 'react';
import { ImageBackground, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { colors } from '@/lib/theme';

/**
 * The app's paper surface. Layers, bottom to top:
 *  1. a near-flat warm gradient so the base is never a dead flat fill
 *  2. a tiled, very-low-opacity grain texture (assets/textures/grain.png)
 * Children render on top.
 */
export default function PaperBackground({ children }: { children: ReactNode }) {
  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[GRADIENT_TOP, colors.paper, GRADIENT_BOTTOM]}
        locations={[0, 0.55, 1]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <ImageBackground
        source={require('@/assets/textures/grain.png')}
        resizeMode="repeat"
        style={StyleSheet.absoluteFill}
        imageStyle={styles.grain}
      />
      <View style={styles.content}>{children}</View>
    </View>
  );
}

// Warm highlight at the top-left fading to a touch deeper at the bottom-right.
const GRADIENT_TOP = '#F8F2E6';
const GRADIENT_BOTTOM = '#EFE6D5';

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  grain: { opacity: 0.55 }, // per-pixel alpha is already faint; this dials it back further
  content: { flex: 1 },
});
