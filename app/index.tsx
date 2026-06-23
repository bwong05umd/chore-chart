import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, space } from '@/lib/theme';
import PaperBackground from '@/components/PaperBackground';

/**
 * Cold-start landing route. The RouteGuard immediately redirects to the right
 * place; this is just the branded frame shown for that instant.
 */
export default function Index() {
  return (
    <PaperBackground>
      <View style={styles.center}>
        <Text style={styles.wordmark}>Choart</Text>
        <ActivityIndicator color={colors.clay} style={{ marginTop: space.xl }} />
      </View>
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  wordmark: {
    fontFamily: fonts.displayBlack,
    fontSize: 44,
    color: colors.ink,
    letterSpacing: -0.5,
  },
});
