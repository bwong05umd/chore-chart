import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, fonts, radius, shadow, space, type } from '@/lib/theme';
import Button from '@/components/Button';
import PaperBackground from '@/components/PaperBackground';
import Stamp from '@/components/Stamp';

export default function Welcome() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();

  // One-shot entrance: the stamps press onto the page one after another, then
  // the wordmark and actions settle in. Skipped entirely under reduce-motion.
  const drop = (delay: number) =>
    reduceMotion ? undefined : FadeInDown.delay(delay).springify().damping(14).stiffness(160);
  const rise = (delay: number) =>
    reduceMotion ? undefined : FadeInUp.delay(delay).springify().damping(18).stiffness(160);

  return (
    <PaperBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.hero}>
          {/* A little cluster of stamps to set the tone */}
          <View style={styles.stampCluster}>
            {/* rotation lives on an inner View: entering animations drive the
                outer transform, and would stomp a static rotate there */}
            <Animated.View entering={drop(120)} style={styles.stampHolder}>
              <View style={{ transform: [{ rotate: '-9deg' }] }}>
                <Stamp icon="broom" size={64} />
              </View>
            </Animated.View>
            <Animated.View entering={drop(240)} style={[styles.stampHolder, styles.stampMid]}>
              <Stamp icon="silverware-fork-knife" size={78} />
            </Animated.View>
            <Animated.View entering={drop(360)} style={styles.stampHolder}>
              <View style={{ transform: [{ rotate: '8deg' }] }}>
                <Stamp icon="flower-outline" size={64} />
              </View>
            </Animated.View>
          </View>

          <Animated.Text entering={rise(480)} style={styles.wordmark}>
            Choart
          </Animated.Text>
          <Animated.Text entering={rise(560)} style={styles.tagline}>
            The chore chart for your house — reimagined. Split the work, keep the
            streak, watch your home come to life.
          </Animated.Text>
        </View>

        <Animated.View
          entering={reduceMotion ? undefined : FadeIn.delay(680).duration(280)}
          style={styles.actions}
        >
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
        </Animated.View>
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
