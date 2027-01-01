import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Colors, FontFamilies, Radii, TactileVariant, tactileSurface, VariantPalette } from '@/theme';

interface TactileRowProps {
  title: string;
  subtitle?: string;
  rightText?: string;
  variant?: TactileVariant;
  icon?: React.ReactNode;
  onPress?: () => void;
  rightAction?: React.ReactNode;
  completed?: boolean;
}

export function TactileRow({
  title,
  subtitle,
  rightText,
  variant = 'amber',
  icon,
  onPress,
  rightAction,
  completed = false,
}: TactileRowProps) {
  const palette = VariantPalette[variant];

  const content = (
    <View style={[styles.row, tactileSurface(palette.bg, palette.border, Radii.row)]}>
      <View style={styles.iconWrap}>
        {icon ?? (
          <Svg width={28} height={28} viewBox="0 0 24 24">
            <Path
              d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7-6.2-3.6-6.2 3.6 1.4-7L2 9.3l7-.8z"
              fill={completed ? palette.border : Colors.white}
              stroke={palette.border}
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </Svg>
        )}
      </View>
      <View style={styles.textWrap}>
        <Text style={[styles.title, completed && styles.completedText]} numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
      {rightAction}
      {!!rightText && !rightAction && (
        <Text style={styles.rightText} numberOfLines={1}>
          {rightText}
        </Text>
      )}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${title}${subtitle ? `, ${subtitle}` : ''}`}
        style={({ pressed }) => [pressed && styles.pressed]}
      >
        {content}
      </Pressable>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 54,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  pressed: {
    transform: [{ translateY: 2 }],
    opacity: 0.94,
  },
  iconWrap: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 14,
    color: Colors.ink,
  },
  completedText: {
    textDecorationLine: 'line-through',
    opacity: 0.7,
  },
  subtitle: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 12,
    color: Colors.inkMuted,
  },
  rightText: {
    fontFamily: FontFamilies.extraBold,
    fontWeight: '800',
    fontSize: 12,
    color: Colors.ink,
  },
});
