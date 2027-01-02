import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

interface IronManJarvisProps {
  size?: number;
  style?: ViewStyle;
}

/**
 * Animated Iron Man JARVIS mascot (crimson & gold armor with glowing cyan arc reactor).
 */
export function IronManJarvis({ size = 54, style }: IronManJarvisProps) {
  const floatAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0.85)).current;

  useEffect(() => {
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -4,
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.85,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    floatLoop.start();
    pulseLoop.start();
    return () => {
      floatLoop.stop();
      pulseLoop.stop();
    };
  }, [floatAnim, pulseAnim]);

  return (
    <Animated.View
      style={[
        styles.wrap,
        { width: size, height: size, transform: [{ translateY: floatAnim }] },
        style,
      ]}
      accessibilityLabel="JARVIS Iron Man"
    >
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Defs>
          <LinearGradient id="ironRed" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#EF4444" />
            <Stop offset="100%" stopColor="#B91C1C" />
          </LinearGradient>
          <LinearGradient id="ironGold" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#FDE047" />
            <Stop offset="100%" stopColor="#F59E0B" />
          </LinearGradient>
        </Defs>

        {/* Shoulders / Armor Torso */}
        <Path
          d="M22 110 C22 86, 36 78, 60 78 C84 78, 98 86, 98 110 Z"
          fill="url(#ironRed)"
          stroke="#231A4A"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        {/* Arc Reactor Core */}
        <Circle cx="60" cy="96" r="10" fill="#0F172A" stroke="#F59E0B" strokeWidth="2.5" />
        <Circle cx="60" cy="96" r="5.5" fill="#38BDF8" />

        {/* Helmet Base (Crimson) */}
        <Rect
          x="26"
          y="14"
          width="68"
          height="66"
          rx="26"
          fill="url(#ironRed)"
          stroke="#231A4A"
          strokeWidth="3.5"
        />
        {/* Ear Pods (Gold) */}
        <Rect x="20" y="36" width="8" height="22" rx="4" fill="url(#ironGold)" stroke="#231A4A" strokeWidth="3" />
        <Rect x="92" y="36" width="8" height="22" rx="4" fill="url(#ironGold)" stroke="#231A4A" strokeWidth="3" />

        {/* Gold Faceplate */}
        <Path
          d="M36 30 L50 22 L70 22 L84 30 L82 62 L70 74 L50 74 L38 62 Z"
          fill="url(#ironGold)"
          stroke="#231A4A"
          strokeWidth="3"
          strokeLinejoin="round"
        />

        {/* Forehead Crest */}
        <Path d="M52 14 L68 14 L64 26 L56 26 Z" fill="#B91C1C" stroke="#231A4A" strokeWidth="2.5" />

        {/* Glowing Cyan Eyes */}
        <Path d="M40 44 L54 46 L52 52 L40 50 Z" fill="#38BDF8" stroke="#231A4A" strokeWidth="2.2" />
        <Path d="M80 44 L66 46 L68 52 L80 50 Z" fill="#38BDF8" stroke="#231A4A" strokeWidth="2.2" />

        {/* Chin / Mouth Slit */}
        <Path d="M50 65 L70 65" stroke="#231A4A" strokeWidth="3" strokeLinecap="round" />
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
