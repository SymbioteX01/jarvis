import React from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { Colors } from '@/theme';

interface JarvisLogoProps {
  size?: number;
}

/**
 * Clean geometric JARVIS emblem (no robot mascot).
 */
export function JarvisLogo({ size = 44 }: JarvisLogoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityLabel="JARVIS emblem">
      <Rect width="48" height="48" rx="14" fill={Colors.purple} stroke={Colors.purpleBorder} strokeWidth="2.5" />
      <Path
        d="M24 9l3.8 9.2L37 22l-9.2 3.8L24 35l-3.8-9.2L11 22l9.2-3.8z"
        fill={Colors.secondaryBg}
        stroke={Colors.ink}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
