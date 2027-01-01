import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, FontFamilies, Radii, TactileVariant, tactileSurface, VariantPalette } from '@/theme';

interface StatPillProps {
  value: string | number;
  label: string;
  variant?: TactileVariant;
}

export function StatPill({ value, label, variant = 'amber' }: StatPillProps) {
  const palette = VariantPalette[variant];
  return (
    <View style={[styles.pill, tactileSurface(palette.bg, palette.border, Radii.md)]}>
      <Text style={styles.value} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  value: {
    fontFamily: FontFamilies.black,
    fontWeight: '900',
    fontSize: 17,
    color: Colors.ink,
  },
  label: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 11,
    color: Colors.ink,
  },
});
