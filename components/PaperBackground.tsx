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
        colors={[colors.paperGradientTop, colors.paper, colors.paperGradientBottom]}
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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  grain: { opacity: 0.55 }, // per-pixel alpha is already faint; this dials it back further
  content: { flex: 1 },
});
