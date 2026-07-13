import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors } from '@/lib/theme';
import PulseDot from '@/components/PulseDot';

/**
 * A tab bar icon with an optional attention dot in the top-right corner.
 * The dot is clay (primary accent) ringed in the bar's paper so it reads as a
 * badge; used to flag pending chores / an available spin (see useTabIndicators).
 */
type Props = {
  name: ComponentProps<typeof MaterialCommunityIcons>['name'];
  size: number;
  color: string;
  showDot?: boolean;
};

export default function TabBarIcon({ name, size, color, showDot }: Props) {
  return (
    <View>
      <MaterialCommunityIcons name={name} size={size} color={color} />
      {showDot && (
        <View style={styles.dot}>
          <PulseDot size={11} color={colors.marigold} ringColor={colors.paperRaised} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  dot: {
    position: 'absolute',
    top: -5,
    right: -7,
  },
});
