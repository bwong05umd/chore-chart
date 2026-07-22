import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, radius, space, type } from '@/lib/theme';
import { supabase } from '@/lib/supabase';
import { useHousehold } from '@/lib/household';
import Button from '@/components/Button';
import PaperBackground from '@/components/PaperBackground';

/** Keep the code to the shape the input accepts: A–Z/0–9, max 6. */
function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export default function JoinHouse() {
  const router = useRouter();
  const { refresh } = useHousehold();

  // A shared invite link (choart://join?code=…) lands here with the code
  // pre-filled, so tapping an invite skips straight to a ready-to-go Join.
  const { code: codeParam } = useLocalSearchParams<{ code?: string }>();
  const [code, setCode] = useState(() => normalizeCode(codeParam ?? ''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const join = async () => {
    setError(null);
    setBusy(true);
    const { data, error: rpcError } = await supabase.rpc('join_household_by_code', {
      p_code: code.trim().toUpperCase(),
    });
    setBusy(false);
    if (rpcError || !data) {
      setError(
        rpcError?.message?.includes('invalid join code')
          ? "That code didn't match any house. Double-check it?"
          : (rpcError?.message ?? 'Could not join that house.')
      );
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await refresh();
    // RouteGuard moves us into the app.
  };

  return (
    <PaperBackground>
      <SafeAreaView style={styles.safe}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.back}>
          <MaterialCommunityIcons name="chevron-left" size={28} color={colors.ink} />
        </Pressable>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.body}>
            <Text style={styles.title}>Join a house</Text>
            <Text style={styles.subtitle}>Enter the 6-character invite code.</Text>

            <View style={styles.form}>
              <View style={styles.codeInputWrap}>
                <TextInputCode value={code} onChange={setCode} />
              </View>
              {error && <Text style={styles.error}>{error}</Text>}
              <Button
                label="Join house"
                onPress={join}
                loading={busy}
                disabled={code.trim().length < 4}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </PaperBackground>
  );
}

/** Big, centered, monospaced-feeling code entry. */
function TextInputCode({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  return (
    <TextInput
      value={value}
      onChangeText={(t) => onChange(normalizeCode(t))}
      placeholder="ABC123"
      placeholderTextColor={colors.inkFaint}
      autoCapitalize="characters"
      autoCorrect={false}
      autoComplete="off"
      maxLength={6}
      style={styles.codeInput}
    />
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: space.xl },
  back: { marginTop: space.sm, width: 40, height: 40, justifyContent: 'center' },
  body: { flex: 1, justifyContent: 'center', paddingBottom: space.xxxl },
  title: { ...type.display, fontSize: 30 },
  subtitle: { ...type.body, color: colors.inkSoft, marginTop: space.sm, marginBottom: space.xl },
  form: { gap: space.lg },
  codeInputWrap: { alignItems: 'center' },
  codeInput: {
    fontFamily: type.display.fontFamily,
    fontSize: 38,
    letterSpacing: 8,
    textAlign: 'center',
    color: colors.ink,
    backgroundColor: colors.paperSunken,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderColor: colors.line,
    borderStyle: 'dashed',
    paddingVertical: space.lg,
    alignSelf: 'stretch',
  },
  error: { ...type.caption, color: colors.clay, textAlign: 'center' },
});
