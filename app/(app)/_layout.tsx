import { Fragment } from 'react';
import { Stack } from 'expo-router';

import { colors } from '@/lib/theme';
import StreakRestoreGate from '@/components/StreakRestoreGate';

/**
 * The signed-in app shell. A Stack so `new-chore` can present as a modal *over*
 * the tab bar; the day-to-day screens (Chart, Finished) live in the nested
 * `(tabs)` group. StreakRestoreGate rides alongside to prompt a returning
 * player to buy back a lost streak.
 */
export default function AppLayout() {
  return (
    <Fragment>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.paper },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="new-chore"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        {/* Pushed, not modal: the rota is a place you go to read, and the back
            swipe should feel like stepping out of the chart, not dismissing it. */}
        <Stack.Screen name="rota" />
      </Stack>
      <StreakRestoreGate />
    </Fragment>
  );
}
