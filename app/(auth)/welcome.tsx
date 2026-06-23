import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, fonts, radius, shadow, space, type } from '@/lib/theme';
import Button from '@/components/Button';
import PaperBackground from '@/components/PaperBackground';
import Stamp from '@/components/Stamp';

export default function Welcome() {
  const router = useRouter();

  return (
    <PaperBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.hero}>
          {/* A little cluster of stamps to set the tone */}
          <View style={styles.stampCluster}>
            <View style={[styles.stampHolder, { transform: [{ rotate: '-9deg' }] }]}>
              <Stamp icon="broom" size={64} />
            </View>
            <View style={[styles.stampHolder, styles.stampMid]}>
              <Stamp icon="silverware-fork-knife" size={78} />
            </View>
            <View style={[styles.stampHolder, { transform: [{ rotate: '8deg' }] }]}>
              <Stamp icon="flower-outline" size={64} />
            </View>
          </View>

          <Text style={styles.wordmark}>Choart</Text>
          <Text style={styles.tagline}>
            The chore chart for your house — reimagined. Split the work, keep the
            streak, watch your home come to life.
          </Text>
        </View>

        <View style={styles.actions}>
          <Button
            label="Get started"
            onPress={() => router.push('/sign-in?mode=signup')}
            icon={<MaterialCommunityIcons name="arrow-right" size={20} color={colors.onClay} />}
          />
          <Button
            label="I already have an account"
            variant="ghost"
            onPress={() => router.push('/sign-in?mode=signin')}
          />
        </View>
      </SafeAreaView>
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: space.xl },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg },
  stampCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.lg,
  },
  stampHolder: {
    ...shadow.card,
    borderRadius: radius.pill,
  },
  stampMid: { marginHorizontal: -10, zIndex: 2 },
  wordmark: {
    fontFamily: fonts.displayBlack,
    fontSize: 52,
    color: colors.ink,
    letterSpacing: -1,
  },
  tagline: {
    ...type.body,
    color: colors.inkSoft,
    textAlign: 'center',
    fontSize: 17,
    lineHeight: 25,
    paddingHorizontal: space.md,
  },
  actions: { gap: space.sm, paddingBottom: space.xl },
});
