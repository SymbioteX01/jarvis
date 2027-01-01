import React from 'react';
import { Platform, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Colors, FontFamilies, Radii, tactileSurface } from '@/theme';
import { TactileButton } from './TactileButton';

interface CurrentQuestCardProps {
  eyebrow: string;
  title: string;
  detailLine1: string;
  detailLine2?: string;
  countdownValue: string;
  countdownUnit: string;
  primaryLabel?: string;
  onPrimaryPress?: () => void;
  secondaryLabel?: string;
  onSecondaryPress?: () => void;
}

export function CurrentQuestCard({
  eyebrow,
  title,
  detailLine1,
  detailLine2,
  countdownValue,
  countdownUnit,
  primaryLabel,
  onPrimaryPress,
  secondaryLabel,
  onSecondaryPress,
}: CurrentQuestCardProps) {
  const webGradient =
    Platform.OS === 'web'
      ? ({
          backgroundImage: `linear-gradient(135deg, ${Colors.questStart}, ${Colors.questEnd})`,
        } as unknown as ViewStyle)
      : undefined;

  return (
    <View
      style={[
        styles.card,
        tactileSurface(Colors.questStart, Colors.questBorder, Radii.hero),
        webGradient,
      ]}
    >
      {Platform.OS !== 'web' && (
        <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id="questGrad" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor={Colors.questStart} />
              <Stop offset="100%" stopColor={Colors.questEnd} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" rx="12" fill="url(#questGrad)" />
        </Svg>
      )}
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.middle}>
        <View style={styles.details}>
          <Text style={styles.detailText}>{detailLine1}</Text>
          {!!detailLine2 && <Text style={styles.detailText}>{detailLine2}</Text>}
        </View>
        <View style={[styles.countdownBox, tactileSurface(Colors.white, Colors.ink, Radii.button)]}>
          <Text style={styles.countdownValue}>{countdownValue}</Text>
          <Text style={styles.countdownUnit}>{countdownUnit}</Text>
        </View>
      </View>
      {(primaryLabel || secondaryLabel) && (
        <View style={styles.actions}>
          {primaryLabel && onPrimaryPress && (
            <TactileButton label={primaryLabel} onPress={onPrimaryPress} variant="primary" style={styles.actionBtn} />
          )}
          {secondaryLabel && onSecondaryPress && (
            <TactileButton label={secondaryLabel} onPress={onSecondaryPress} variant="secondary" style={styles.actionBtn} />
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 14,
    gap: 8,
    overflow: 'hidden',
  },
  eyebrow: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 13,
    color: Colors.ink,
  },
  title: {
    fontFamily: FontFamilies.black,
    fontWeight: '900',
    fontSize: 22,
    color: Colors.ink,
  },
  middle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  details: {
    flex: 1,
    gap: 2,
  },
  detailText: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 13,
    color: Colors.ink,
  },
  countdownBox: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 72,
  },
  countdownValue: {
    fontFamily: FontFamilies.black,
    fontWeight: '900',
    fontSize: 24,
    color: Colors.ink,
  },
  countdownUnit: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 11,
    color: Colors.ink,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  actionBtn: {
    flex: 1,
  },
});
