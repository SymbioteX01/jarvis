import { describe, expect, it } from 'vitest';
import { Colors, Radii, Spacing, VariantPalette } from '@/theme';

describe('Design System Tokens', () => {
  it('defines sky-to-pink gradient and indigo ink tokens', () => { expect(Colors.bgTop).toBe('#BFEAFF'); expect(Colors.bgBottom).toBe('#FFE6F5'); expect(Colors.ink).toBe('#231A4A'); });
});
