import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, FontFamilies, Radii } from '@/theme';

export type ConnectivityStatus = 'ONLINE' | 'OFFLINE' | 'RECONNECTING' | 'SYNCING' | 'SYNC_ERROR';

interface ConnectivityBadgeProps {
  status: ConnectivityStatus;
}

const STATUS_META: Record<ConnectivityStatus, { label: string; dotColor: string }> = {
  ONLINE: { label: 'Online', dotColor: Colors.success },
  OFFLINE: { label: 'Offline', dotColor: Colors.offline },
  RECONNECTING: { label: 'Reconnecting', dotColor: Colors.warning },
  SYNCING: { label: 'Syncing', dotColor: Colors.blueBorder },
  SYNC_ERROR: { label: 'Sync error', dotColor: Colors.error },
};

export function ConnectivityBadge({ status }: ConnectivityBadgeProps) {
  const meta = STATUS_META[status];
  return (
    <View style={styles.pill} accessibilityRole="text" accessibilityLabel={`Connection status: ${meta.label}`}>
      <View style={[styles.dot, { backgroundColor: meta.dotColor }]} />
      <Text style={styles.label}>{meta.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: Radii.pill,
    backgroundColor: Colors.white,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  label: {
    fontFamily: FontFamilies.extraBold,
    fontWeight: '800',
    fontSize: 12,
    color: Colors.ink,
  },
});
