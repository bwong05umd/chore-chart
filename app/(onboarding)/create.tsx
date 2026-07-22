import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, radius, shadow, space, type } from '@/lib/theme';
import { supabase } from '@/lib/supabase';
import { useHousehold } from '@/lib/household';
import { buildInviteLink, buildInviteMessage } from '@/lib/invite';
import Button from '@/components/Button';
import PaperBackground from '@/components/PaperBackground';
import TextField from '@/components/TextField';

export default function CreateHouse() {
  const router = useRouter();
  const { refresh } = useHousehold();

  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ name: string; code: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const create = async () => {
    setError(null);
    setBusy(true);
    const { data, error: rpcError } = await supabase.rpc('create_household', {
      p_name: name.trim(),
    });
    setBusy(false);
    if (rpcError || !data) {
      setError(rpcError?.message ?? 'Could not create the house.');
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCreated({ name: data.name, code: data.join_code });
  };

  const copyCode = async () => {
    if (!created) return;
    await Clipboard.setStringAsync(created.code);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const shareInvite = async () => {
    if (!created) return;
    try {
      await Share.share({
        message: buildInviteMessage(created.name, created.code),
        // iOS shows `url` as a rich, tappable preview; Android uses the link in
        // the message text.
        ...(Platform.OS === 'ios' ? { url: buildInviteLink(created.code) } : null),
      });
    } catch {
      // User dismissed the share sheet — nothing to do.
    }
  };

  const goToHouse = async () => {
    await refresh();
    // RouteGuard redirects to the app once membership is known.
  };

  return (
    <PaperBackground>
      <SafeAreaView style={styles.safe}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.back}
          disabled={!!created}
        >
          {!created && <MaterialCommunityIcons name="chevron-left" size={28} color={colors.ink} />}
        </Pressable>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {!created ? (
            <View style={styles.body}>
              <Text style={styles.title}>Name your house</Text>
              <Text style={styles.subtitle}>
                Apartment, dorm, family home — whatever you share.
              </Text>
              <View style={styles.form}>
                <TextField
                  label="House name"
                  placeholder="e.g. The Maple St. House"
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                  returnKeyType="go"
                  maxLength={80}
                  onSubmitEditing={() => name.trim() && create()}
                />
                {error && <Text style={styles.error}>{error}</Text>}
                <Button
                  label="Create house"
                  onPress={create}
                  loading={busy}
                  disabled={name.trim().length === 0}
                />
              </View>
            </View>
          ) : (
            <View style={styles.body}>
              <View style={styles.successIcon}>
                <MaterialCommunityIcons name="party-popper" size={30} color={colors.pine} />
              </View>
              <Text style={styles.title}>{created.name} is ready</Text>
              <Text style={styles.subtitle}>
                Share this invite code so roommates can join your house.
              </Text>

              <Pressable onPress={copyCode} style={styles.codeCard} accessibilityRole="button">
                <Text style={styles.codeLabel}>INVITE CODE</Text>
                <Text style={styles.code}>{created.code}</Text>
                <View style={styles.copyRow}>
                  <MaterialCommunityIcons
                    name={copied ? 'check' : 'content-copy'}
                    size={15}
                    color={copied ? colors.pine : colors.inkSoft}
                  />
                  <Text style={[styles.copyText, copied && { color: colors.pine }]}>
                    {copied ? 'Copied!' : 'Tap to copy'}
                  </Text>
                </View>
              </Pressable>

              <View style={styles.form}>
                <Button
                  label="Share invite"
                  variant="secondary"
                  onPress={shareInvite}
                  icon={<MaterialCommunityIcons name="share-variant" size={18} color={colors.ink} />}
                />
                <Button
                  label="Continue to my house"
                  onPress={goToHouse}
                  icon={<MaterialCommunityIcons name="arrow-right" size={20} color={colors.onClay} />}
                />
              </View>
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: space.xl },
  back: { marginTop: space.sm, width: 40, height: 40, justifyContent: 'center' },
  body: { flex: 1, justifyContent: 'center', paddingBottom: space.xxxl },
  title: { ...type.display, fontSize: 30 },
  subtitle: { ...type.body, color: colors.inkSoft, marginTop: space.sm, marginBottom: space.xl },
  form: { gap: space.md },
  error: { ...type.caption, color: colors.clay },
  successIcon: {
    width: 60,
    height: 60,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: colors.pineTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.lg,
  },
  codeCard: {
    backgroundColor: colors.paperRaised,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderColor: colors.line,
    borderStyle: 'dashed',
    paddingVertical: space.xl,
    alignItems: 'center',
    marginBottom: space.xl,
    ...shadow.card,
  },
  codeLabel: { ...type.overline, color: colors.inkFaint },
  code: {
    fontFamily: type.display.fontFamily,
    fontSize: 40,
    letterSpacing: 6,
    color: colors.clay,
    marginVertical: space.sm,
  },
  copyRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  copyText: { ...type.caption, color: colors.inkSoft },
});
