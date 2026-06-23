import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  Easing,
  cancelAnimation,
} from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors } from '@/lib/theme';
import { ChoreStatus, statusColor, statusTint } from '@/lib/choreStatus';

/**
 * Status indicator using hue + shape (not color alone, for colorblind safety):
 *  - done:    filled disc with a check
 *  - pending: hollow ring
 *  - overdue: filled disc with a slow pulsing halo
 */
export default function StatusPip({
  status,
  size = 14,
}: {
  status: ChoreStatus;
  size?: number;
}) {
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (status === 'overdue') {
      pulse.value = withRepeat(
        withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.ease) }),
        -1,
        true
      );
    } else {
      cancelAnimation(pulse);
      pulse.value = 0;
    }
    return () => cancelAnimation(pulse);
  }, [status, pulse]);

  const haloStyle = useAnimatedStyle(() => ({
    opacity: 0.15 + pulse.value * 0.45,
    transform: [{ scale: 1 + pulse.value * 0.5 }],
  }));

  const color = statusColor(status);

  return (
    <View style={[styles.wrap, { width: size + 12, height: size + 12 }]}>
      {status === 'overdue' && (
        <Animated.View
          style={[
            styles.halo,
            haloStyle,
            { backgroundColor: statusTint('overdue'), borderRadius: size },
          ]}
        />
      )}
      {status === 'pending' ? (
        <View
          style={[
            styles.ring,
            { width: size, height: size, borderRadius: size / 2, borderColor: color },
          ]}
        />
      ) : (
        <View
          style={[
            styles.dot,
            { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
          ]}
        >
          {status === 'done' && (
            <MaterialCommunityIcons name="check" size={size - 4} color={colors.paperRaised} />
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  ring: { borderWidth: 2.5, backgroundColor: 'transparent' },
  dot: { alignItems: 'center', justifyContent: 'center' },
});
