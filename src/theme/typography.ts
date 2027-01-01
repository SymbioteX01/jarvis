import { Platform, TextStyle } from 'react-native';

export const FontFamilies = {
  bold: Platform.select({ web: 'Nunito, sans-serif', default: 'Nunito_700Bold' }),
  extraBold: Platform.select({ web: 'Nunito, sans-serif', default: 'Nunito_800ExtraBold' }),
  black: Platform.select({ web: 'Nunito, sans-serif', default: 'Nunito_900Black' }),
};

export const Typography: Record<string, TextStyle> = {
  hero: {
    fontFamily: FontFamilies.black,
    fontWeight: '900',
    fontSize: 28,
    lineHeight: 34,
  },
  h1: {
    fontFamily: FontFamilies.black,
    fontWeight: '900',
    fontSize: 22,
    lineHeight: 28,
  },
  h2: {
    fontFamily: FontFamilies.black,
    fontWeight: '900',
    fontSize: 20,
    lineHeight: 26,
  },
  sectionTitle: {
    fontFamily: FontFamilies.extraBold,
    fontWeight: '800',
    fontSize: 17,
    lineHeight: 22,
  },
  body: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 14,
    lineHeight: 20,
  },
  button: {
    fontFamily: FontFamilies.extraBold,
    fontWeight: '800',
    fontSize: 14,
    lineHeight: 18,
  },
  caption: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 12,
    lineHeight: 16,
  },
  micro: {
    fontFamily: FontFamilies.bold,
    fontWeight: '700',
    fontSize: 11,
    lineHeight: 14,
  },
};
