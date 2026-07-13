import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, radius, shadow, space, type } from '@/lib/theme';
import { useAuth } from '@/lib/auth';
import PaperBackground from '@/components/PaperBackground';

function ChoiceCard({
  icon,
  title,
  body,
  onPress,
}: {
  icon: string;
  title: string;
  body: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      {({ pressed }) => (
        <View style={[styles.card, pressed && styles.cardPressed]}>
          <View style={styles.cardIcon}>
            <MaterialCommunityIcons name={icon as never} size={26} color={colors.clay} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{title}</Text>
            <Text style={styles.cardBody}>{body}</Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={24} color={colors.inkFaint} />
        </View>
      )}
    </Pressable>
  );
}

export default function OnboardingChoose() {
  const router = useRouter();
  const { signOut } = useAuth();

  return (
    <PaperBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>WELCOME</Text>
          <Text style={styles.title}>Let&apos;s set up your house</Text>
          <Text style={styles.subtitle}>
            Start a new household, or join one a roommate already made.
          </Text>
        </View>

        <View style={styles.choices}>
          <ChoiceCard
            icon="home-plus-outline"
            title="Create a house"
            body="Set up a new household and get an invite code to share."
            onPress={() => router.push('/create')}
          />
          <ChoiceCard
            icon="account-multiple-plus-outline"
            title="Join a house"
            body="Enter the invite code someone sent you."
            onPress={() => router.push('/join')}
          />
        </View>

        <Pressable onPress={signOut} style={styles.signOut}>
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </SafeAreaView>
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: space.xl },
  header: { marginTop: space.xxxl, marginBottom: space.xl },
  eyebrow: { ...type.overline, marginBottom: space.sm },
  title: { ...type.display, fontSize: 30 },
  subtitle: { ...type.body, color: colors.inkSoft, marginTop: space.sm },
  choices: { gap: space.md, flex: 1 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    backgroundColor: colors.paperRaised,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    padding: space.lg,
    borderWidth: 1,
    borderColor: colors.line,
    ...shadow.card,
  },
  cardPressed: { transform: [{ scale: 0.99 }], opacity: 0.95 },
  cardIcon: {
    width: 50,
    height: 50,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.clayTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { ...type.h2 },
  cardBody: { ...type.caption, marginTop: 2, lineHeight: 17 },
  signOut: { alignItems: 'center', paddingVertical: space.lg },
  signOutText: { ...type.label, color: colors.inkFaint },
});
