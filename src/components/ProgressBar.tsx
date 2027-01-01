import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, FontFamilies } from '@/theme';

interface ProgressBarProps {
  label: string;
  percentage: number;
  fillColor?: string;
}

export function ProgressBar({ label, percentage, fillColor = Colors.success }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
  return (
    <View style={styles.wrap} accessibilityRole="progressbar" accessibilityValue={{ now: clamped, min: 0, max: 100 }}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.label}>{clamped}%</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${clamped}%`, backgroundColor: fillColor }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 5,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 13,
    color: Colors.ink,
  },
  track: {
    height: 16,
    backgroundColor: Colors.white,
    borderWidth: 2,
    borderColor: Colors.ink,
    borderRadius: 10,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
});
