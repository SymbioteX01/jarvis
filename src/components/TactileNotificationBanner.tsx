import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Colors, FontFamilies, Radii, TactileVariant, tactileSurface, VariantPalette } from '@/theme';

interface TactileNotificationBannerProps {
  title: string;
  detail: string;
  actionLabel?: string;
  variant?: TactileVariant;
  onAction?: () => void;
  onDismiss?: () => void;
}

/**
 * Tactile notification card matching the System.html notification design.
 */
export function TactileNotificationBanner({
  title,
  detail,
  actionLabel = 'Open',
  variant = 'amber',
  onAction,
  onDismiss,
}: TactileNotificationBannerProps) {
  const palette = VariantPalette[variant];

  return (
    <View
      style={[styles.banner, tactileSurface(palette.bg, palette.border, Radii.row)]}
      accessibilityRole="alert"
    >
      <Svg width={28} height={28} viewBox="0 0 24 24">
        <Path
          d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7-6.2-3.6-6.2 3.6 1.4-7L2 9.3l7-.8z"
          fill={Colors.white}
          stroke={palette.border}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </Svg>
      <View style={styles.textWrap}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.detail} numberOfLines={2}>
          {detail}
        </Text>
      </View>
      {onAction && (
        <Pressable onPress={onAction} style={styles.actionPill}>
          <Text style={styles.actionText}>{actionLabel}</Text>
        </Pressable>
      )}
      {onDismiss && (
        <Pressable onPress={onDismiss} style={styles.closeBtn} accessibilityLabel="Dismiss notification">
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 54,
    paddingVertical: 6,
    paddingHorizontal: 12,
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
  detail: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 12,
    color: Colors.inkMuted,
  },
  actionPill: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: Colors.white,
  },
  actionText: {
    fontFamily: FontFamilies.extraBold,
    fontWeight: '800',
    fontSize: 12,
    color: Colors.ink,
  },
  closeBtn: {
    padding: 4,
  },
  closeText: {
    fontFamily: FontFamilies.black,
    fontWeight: '900',
    fontSize: 13,
    color: Colors.ink,
  },
});
