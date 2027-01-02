import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, FontFamilies, Radii, tactileSurface } from '@/theme';
import { BoltRobot } from './BoltRobot';
import { ConnectivityBadge, ConnectivityStatus } from './ConnectivityBadge';

interface AppHeaderProps {
  title: string;
  subtitle: string;
  connectivity: ConnectivityStatus;
  showLogo?: boolean;
  robotVariant?: 'wave' | 'speech';
}

export function AppHeader({
  title,
  subtitle,
  connectivity,
  showLogo = true,
  robotVariant = 'wave',
}: AppHeaderProps) {
  return (
    <View style={[styles.header, tactileSurface(Colors.purpleHeader, Colors.purpleBorder, Radii.card)]}>
      {showLogo && <BoltRobot size={52} variant={robotVariant} />}
      <View style={styles.textWrap}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <ConnectivityBadge status={connectivity} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  textWrap: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontFamily: FontFamilies.black,
    fontWeight: '900',
    fontSize: 20,
    color: Colors.inkInverse,
  },
  subtitle: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 12,
    color: Colors.inkInverse,
    opacity: 0.92,
  },
});
