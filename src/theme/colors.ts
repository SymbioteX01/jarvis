/**
 * JARVIS Design System Color Tokens
 * Derived from the tactile, high-contrast Nunito UI specification.
 */
export const Colors = {
  // Background gradient
  bgTop: '#BFEAFF',
  bgBottom: '#FFE6F5',
  white: '#FFFFFF',

  // Typography
  ink: '#231A4A',
  inkMuted: '#453F66',
  inkInverse: '#FFFFFF',

  // Brand & Header Purple
  purple: '#7B3FF2',
  purpleHeader: '#6A2FE0',
  purpleBorder: '#3F1699',
  purpleSoft: '#D9C8FF',

  // Action Buttons
  primaryBg: '#7CF03D',
  primaryBorder: '#3C8F12',
  secondaryBg: '#FFD43B',
  secondaryBorder: '#C98A00',

  // Current Activity / Quest Card Gradient
  questStart: '#FF8A3D',
  questEnd: '#FF4F9A',
  questBorder: '#B82466',

  // Semantic Pastel Row / Badge Tokens
  amberBg: '#FFE08A',
  amberBorder: '#E8A000',
  greenBg: '#B8F08C',
  greenBorder: '#4CAF20',
  blueBg: '#A8E4FF',
  blueBorder: '#1689E8',
  pinkBg: '#FFC2DD',
  pinkBorder: '#E0468C',
  lavenderBg: '#D9C8FF',
  lavenderBorder: '#7B3FF2',

  // Status
  success: '#1FA855',
  warning: '#E8A000',
  error: '#D92D58',
  offline: '#6B6488',
} as const;

export type TactileVariant = 'amber' | 'green' | 'blue' | 'pink' | 'lavender' | 'white';

export const VariantPalette: Record<TactileVariant, { bg: string; border: string }> = {
  amber: { bg: Colors.amberBg, border: Colors.amberBorder },
  green: { bg: Colors.greenBg, border: Colors.greenBorder },
  blue: { bg: Colors.blueBg, border: Colors.blueBorder },
  pink: { bg: Colors.pinkBg, border: Colors.pinkBorder },
  lavender: { bg: Colors.lavenderBg, border: Colors.lavenderBorder },
  white: { bg: Colors.white, border: Colors.purple },
};
