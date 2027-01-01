import React from 'react';
import { Platform, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Colors } from '@/theme';

interface GradientBackgroundProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

export function GradientBackground({ children, style }: GradientBackgroundProps) {
  if (Platform.OS === 'web') {
    return (
      <View
        style={[
          styles.container,
          { backgroundImage: `linear-gradient(${Colors.bgTop}, ${Colors.bgBottom})` } as unknown as ViewStyle,
          style,
        ]}
      >
        {children}
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id="jarvisBg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={Colors.bgTop} />
            <Stop offset="100%" stopColor={Colors.bgBottom} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill="url(#jarvisBg)" />
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bgTop,
  },
});
