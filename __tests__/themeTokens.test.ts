import { describe, expect, it } from 'vitest';
import { Colors, Radii, Spacing, VariantPalette } from '@/theme';

describe('Design System Tokens', () => {
  it('defines sky-to-pink gradient and indigo ink tokens', () => { expect(Colors.bgTop).toBe('#BFEAFF'); expect(Colors.bgBottom).toBe('#FFE6F5'); expect(Colors.ink).toBe('#231A4A'); });
  it('defines all tactile row variants', () => { expect(Object.keys(VariantPalette)).toEqual(['amber', 'green', 'blue', 'pink', 'lavender', 'white']); expect(Spacing.lg).toBe(16); expect(Radii.card).toBe(22); });
});
