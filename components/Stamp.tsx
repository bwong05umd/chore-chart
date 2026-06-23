import { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors } from '@/lib/theme';

type MCIName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/**
 * The placed "stamp" / wax-seal: a filled clay disc with a double seal ring and
 * the chore's icon stamped out in cream. Purely presentational — StampButton
 * animates it into place.
 */
export default function Stamp({
  icon,
  size = 48,
}: {
  icon: MCIName;
  size?: number;
}) {
  return (
    <View
      style={[
        styles.disc,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      <View
        style={[
          styles.ring,
          {
            width: size - 8,
            height: size - 8,
            borderRadius: (size - 8) / 2,
          },
        ]}
      />
      <MaterialCommunityIcons name={icon} size={size * 0.46} color={colors.paperRaised} />
    </View>
  );
}

const styles = StyleSheet.create({
  disc: {
    backgroundColor: colors.clay,
    alignItems: 'center',
    justifyContent: 'center',
    // a touch of warmth so the seal doesn't read as a flat sticker
    shadowColor: colors.clayDeep,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.35,
    shadowRadius: 2,
  },
  ring: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: colors.clayDeep,
    opacity: 0.5,
  },
});
