import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { Colors, Radii, TactileVariant, tactileSurface, VariantPalette } from '@/theme';

interface TactileCardProps {
  children: React.ReactNode;
  variant?: TactileVariant;
  style?: ViewStyle;
}

export function TactileCard({ children, variant = 'white', style }: TactileCardProps) {
  const palette = VariantPalette[variant];
  return (
    <View style={[styles.card, tactileSurface(palette.bg, palette.border, Radii.card), style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 14,
    gap: 10,
  },
});
