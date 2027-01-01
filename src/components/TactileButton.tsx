import React from 'react';
import { Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import { Colors, FontFamilies, Radii, tactileSurface } from '@/theme';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'purple' | 'white';

interface TactileButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

const BUTTON_COLORS: Record<ButtonVariant, { bg: string; border: string; text: string }> = {
  primary: { bg: Colors.primaryBg, border: Colors.primaryBorder, text: Colors.ink },
  secondary: { bg: Colors.secondaryBg, border: Colors.secondaryBorder, text: Colors.ink },
  danger: { bg: Colors.pinkBg, border: Colors.pinkBorder, text: Colors.ink },
  purple: { bg: Colors.purple, border: Colors.purpleBorder, text: Colors.inkInverse },
  white: { bg: Colors.white, border: Colors.purple, text: Colors.ink },
};

export function TactileButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  style,
  accessibilityLabel,
}: TactileButtonProps) {
  const palette = BUTTON_COLORS[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.button,
        tactileSurface(palette.bg, palette.border, Radii.button),
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      <Text style={[styles.label, { color: palette.text }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    transform: [{ translateY: 2 }],
    opacity: 0.92,
  },
  disabled: {
    opacity: 0.55,
  },
  label: {
    fontFamily: FontFamilies.extraBold,
    fontWeight: '800',
    fontSize: 14,
  },
});
