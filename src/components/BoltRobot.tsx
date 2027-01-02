import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

interface BoltRobotProps {
  size?: number;
  variant?: 'wave' | 'speech';
  style?: ViewStyle;
}

/**
 * Animated Bolt the robot mascot from the JARVIS UI specification.
 */
export function BoltRobot({ size = 52, variant = 'wave', style }: BoltRobotProps) {
  const bob = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, {
          toValue: -4,
          duration: 1000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bob, {
          toValue: 0,
          duration: 1000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [bob]);

  return (
    <Animated.View
      style={[
        styles.wrap,
        { width: size, height: size, transform: [{ translateY: bob }] },
        style,
      ]}
      accessibilityLabel="Bolt the robot"
    >
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Path
          d="M36 96v14M64 96v14M27 72L14 86M73 72l18-6"
          stroke="#231A4A"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <Rect
          x="26"
          y="62"
          width="48"
          height="36"
          rx="16"
          fill="#2EC4B6"
          stroke="#231A4A"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <Rect
          x="18"
          y="18"
          width="64"
          height="46"
          rx="23"
          fill="#FFFFFF"
          stroke="#231A4A"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <Rect x="28" y="28" width="44" height="24" rx="12" fill="#231A4A" />
        <Circle cx="41" cy="40" r="4" fill="#7CF03D" />
        <Circle cx="59" cy="40" r="4" fill="#7CF03D" />
        <Path
          d="M50 18V8"
          stroke="#231A4A"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <Circle cx="50" cy="8" r="5" fill="#FF4F9A" />
        {variant === 'wave' ? (
          <Circle
            cx="100"
            cy="52"
            r="9"
            fill="#2EC4B6"
            stroke="#231A4A"
            strokeWidth="3"
          />
        ) : (
          <Path
            d="M84 30h30v20h-16l-8 8v-8h-6z"
            fill="#FFFFFF"
            stroke="#231A4A"
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
