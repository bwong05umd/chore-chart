import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, space, type } from '@/lib/theme';
import { useAuth } from '@/lib/auth';
import Button from '@/components/Button';
import PaperBackground from '@/components/PaperBackground';
import TextField from '@/components/TextField';

export default function SignIn() {
  const router = useRouter();
  const { mode: initialMode } = useLocalSearchParams<{ mode?: string }>();
  const { signIn, signUp, signInWithGoogle } = useAuth();

  const [mode, setMode] = useState<'signup' | 'signin'>(
    initialMode === 'signin' ? 'signin' : 'signup'
  );
  const isSignup = mode === 'signup';

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const canSubmit =
    email.includes('@') && password.length >= 6 && (!isSignup || displayName.trim().length > 0);

  const submit = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (isSignup) {
        const res = await signUp(email, password, displayName);
        if (res.error) {
          setError(res.error);
        } else if (res.needsConfirmation) {
          setNotice('Check your email to confirm your account, then sign in.');
          setMode('signin');
        }
        // else: session is set; the route guard moves us to onboarding.
      } else {
        const res = await signIn(email, password);
        if (res.error) setError(res.error);
      }
    } finally {
      setBusy(false);
    }
  };

  const continueWithGoogle = async () => {
    setError(null);
    setNotice(null);
    setGoogleBusy(true);
    try {
      const res = await signInWithGoogle();
      if (res.error) setError(res.error);
      // On success the route guard moves us to onboarding / the chart.
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <PaperBackground>
      <SafeAreaView style={styles.safe}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <MaterialCommunityIcons name="chevron-left" size={28} color={colors.ink} />
        </Pressable>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.title}>{isSignup ? 'Create your account' : 'Welcome back'}</Text>
            <Text style={styles.subtitle}>
              {isSignup
                ? 'One account for your whole household.'
                : 'Sign in to get back to the chart.'}
            </Text>

            <View style={styles.form}>
              {isSignup && (
                <TextField
                  label="Your name"
                  placeholder="e.g. Ben"
                  value={displayName}
                  onChangeText={setDisplayName}
                  autoCapitalize="words"
                  autoComplete="name"
                  returnKeyType="next"
                />
              )}
              <TextField
                label="Email"
                placeholder="you@example.com"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                returnKeyType="next"
              />
              <TextField
                label="Password"
                placeholder="At least 6 characters"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                returnKeyType="go"
                onSubmitEditing={() => canSubmit && submit()}
              />

              {error && <Text style={styles.error}>{error}</Text>}
              {notice && <Text style={styles.notice}>{notice}</Text>}

              <Button
                label={isSignup ? 'Create account' : 'Sign in'}
                onPress={submit}
                loading={busy}
                disabled={!canSubmit}
              />

              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or</Text>
                <View style={styles.dividerLine} />
              </View>

              <Button
                label="Continue with Google"
                variant="secondary"
                onPress={continueWithGoogle}
                loading={googleBusy}
                disabled={busy}
                icon={<MaterialCommunityIcons name="google" size={20} color={colors.ink} />}
              />

              <Pressable
                onPress={() => {
                  setError(null);
                  setNotice(null);
                  setMode(isSignup ? 'signin' : 'signup');
                }}
                style={styles.switch}
              >
                <Text style={styles.switchText}>
                  {isSignup ? 'Already have an account? ' : "Don't have an account? "}
                  <Text style={styles.switchLink}>{isSignup ? 'Sign in' : 'Sign up'}</Text>
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: space.xl },
  back: { marginTop: space.sm, width: 40, height: 40, justifyContent: 'center' },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: space.xl },
  title: { ...type.display, fontSize: 30 },
  subtitle: { ...type.body, color: colors.inkSoft, marginTop: 4, marginBottom: space.xl },
  form: { gap: space.lg },
  error: { ...type.caption, color: colors.clay },
  notice: { ...type.caption, color: colors.pine },
  divider: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.line },
  dividerText: { ...type.caption, color: colors.inkSoft },
  switch: { alignItems: 'center', marginTop: space.sm },
  switchText: { ...type.body, color: colors.inkSoft },
  switchLink: { color: colors.clay, fontFamily: type.bodyStrong.fontFamily },
});
