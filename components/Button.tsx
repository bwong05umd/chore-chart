import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, motion, radius, shadow, space, type } from '@/lib/theme';

type Variant = 'primary' | 'secondary' | 'ghost';

export default function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  full = true,
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  full?: boolean;
}) {
  const scale = useSharedValue(1);
  const aStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const isDisabled = disabled || loading;

  const v = VARIANTS[variant];

  const handlePress = () => {
    if (isDisabled) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={() => (scale.value = withTiming(0.97, { duration: 80 }))}
      onPressOut={() => (scale.value = withSpring(1, motion.spring.gentle))}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={full && { alignSelf: 'stretch' }}
    >
      <Animated.View
        style={[
          styles.base,
          { backgroundColor: v.bg, borderColor: v.border },
          variant === 'primary' && shadow.card,
          isDisabled && styles.disabled,
          aStyle,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={v.fg} />
        ) : (
          <View style={styles.row}>
            {icon}
            <Text style={[styles.label, { color: v.fg }]}>{label}</Text>
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

const VARIANTS: Record<Variant, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.clay, fg: colors.onClay, border: colors.clay },
  secondary: { bg: colors.paperRaised, fg: colors.ink, border: colors.line },
  ghost: { bg: 'transparent', fg: colors.inkSoft, border: 'transparent' },
};

const styles = StyleSheet.create({
  base: {
    minHeight: 54,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  label: { ...type.body, fontFamily: type.bodyStrong.fontFamily, fontSize: 16 },
  disabled: { opacity: 0.5 },
});

export { MaterialCommunityIcons as ButtonIcon };
