import {
  Fraunces_500Medium,
  Fraunces_600SemiBold,
  Fraunces_700Bold,
  Fraunces_900Black,
} from '@expo-google-fonts/fraunces';
import {
  HankenGrotesk_400Regular,
  HankenGrotesk_500Medium,
  HankenGrotesk_600SemiBold,
  HankenGrotesk_700Bold,
} from '@expo-google-fonts/hanken-grotesk';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors } from '@/lib/theme';
import { AuthProvider, useAuth } from '@/lib/auth';
import { HouseholdProvider, useHousehold } from '@/lib/household';
import { ConfirmCompletionProvider } from '@/lib/confirmCompletion';

SplashScreen.preventAutoHideAsync();

/**
 * Sends the user to the right place: signed-out → auth, signed-in without a
 * house → onboarding, fully set up → the app. Each flow lives in its own route
 * group so the current segment tells us where we are.
 */
function RouteGuard() {
  const { session, loading: authLoading } = useAuth();
  const { householdId, loading: houseLoading } = useHousehold();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (authLoading || houseLoading) return;

    const group = segments[0];
    const inAuth = group === '(auth)';
    const inOnboarding = group === '(onboarding)';
    const inApp = group === '(app)';

    if (!session) {
      if (!inAuth) router.replace('/welcome');
    } else if (!householdId) {
      if (!inOnboarding) router.replace('/setup');
    } else if (!inApp) {
      router.replace('/chart');
    }
  }, [session, householdId, authLoading, houseLoading, segments, router]);

  return null;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_500Medium,
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    Fraunces_900Black,
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_600SemiBold,
    HankenGrotesk_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <HouseholdProvider>
            <ConfirmCompletionProvider>
              <RouteGuard />
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.paper },
                }}
              />
              <StatusBar style="dark" />
            </ConfirmCompletionProvider>
          </HouseholdProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
