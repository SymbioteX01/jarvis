import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, FontFamilies } from '@/theme';
import { TactileButton } from './TactileButton';
import { TactileCard } from './TactileCard';

interface EmptyStateCardProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyStateCard({ title, description, actionLabel, onAction }: EmptyStateCardProps) {
  return (
    <TactileCard variant="blue">
      <View style={styles.body}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.desc}>{description}</Text>
      </View>
      {actionLabel && onAction && (
        <TactileButton label={actionLabel} onPress={onAction} variant="primary" />
      )}
    </TactileCard>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: 4,
  },
  title: {
    fontFamily: FontFamilies.black,
    fontWeight: '900',
    fontSize: 16,
    color: Colors.ink,
  },
  desc: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 13,
    color: Colors.inkMuted,
  },
});
