import { Platform, ViewStyle } from 'react-native';

/**
 * Creates the signature tactile raised card/button style:
 * 3px solid border + 4px hard bottom drop shadow.
 */
export function tactileSurface(
  backgroundColor: string,
  borderColor: string,
  borderRadius: number = 18
): ViewStyle {
  return {
    backgroundColor,
    borderColor,
    borderWidth: 3,
    borderRadius,
    ...Platform.select({
      web: {
        boxShadow: `0 4px 0 ${borderColor}`,
      } as ViewStyle,
      default: {
        shadowColor: borderColor,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 1,
        shadowRadius: 0,
        elevation: 4,
      },
    }),
  };
}
