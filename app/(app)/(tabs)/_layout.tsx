import { Tabs } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { colors, fonts } from '@/lib/theme';
import { useTabIndicators } from '@/hooks/useTabIndicators';
import TabBarIcon from '@/components/TabBarIcon';

/**
 * Bottom tabs for the signed-in app: the live Chart and the Finished log.
 * Styled to the warm-paper system (DESIGN.md) rather than the default chrome —
 * clay for the active tab, a faint pencil rule on top, paper-raised surface.
 * The active tab swaps to the filled icon variant so state reads at a glance.
 */
export default function TabsLayout() {
  const { choresPending, spinAvailable } = useTabIndicators();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.clay,
        tabBarInactiveTintColor: colors.inkFaint,
        tabBarStyle: {
          backgroundColor: colors.paperRaised,
          borderTopColor: colors.line,
          borderTopWidth: 1,
          // shadow.raised flipped to cast upward, since the bar sits at the bottom
          shadowColor: colors.shadow,
          shadowOffset: { width: 0, height: -4 },
          shadowRadius: 14,
          shadowOpacity: 0.08,
          elevation: 8,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.bodyMedium,
          fontSize: 11,
          letterSpacing: 0.2,
        },
      }}
      screenListeners={{
        tabPress: () => {
          Haptics.selectionAsync().catch(() => {});
        },
      }}
    >
      <Tabs.Screen
        name="chart"
        options={{
          title: 'Chart',
          tabBarIcon: ({ color, size, focused }) => (
            <TabBarIcon
              name={focused ? 'clipboard-check' : 'clipboard-check-outline'}
              size={size}
              color={color}
              showDot={choresPending}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="finished"
        options={{
          title: 'Finished',
          tabBarIcon: ({ color, size }) => (
            <TabBarIcon name="check-all" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="rewards"
        options={{
          title: 'Rewards',
          tabBarIcon: ({ color, size, focused }) => (
            <TabBarIcon
              name={focused ? 'gift' : 'gift-outline'}
              size={size}
              color={color}
              showDot={spinAvailable}
            />
          ),
        }}
      />
    </Tabs>
  );
}
