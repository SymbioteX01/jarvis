import { describe, expect, it } from 'vitest';
import { createDefaultLeetCodeStats, recordManualLeetCodeSolve } from '@/integrations/leetcodeService';

describe('Developer Integrations', () => {
  it('tracks LeetCode daily target and difficulty counts without fabrication', () => { let stats = createDefaultLeetCodeStats('aarav'); expect(stats.total_solved).toBe(0); stats = recordManualLeetCodeSolve(stats, 'medium'); stats = recordManualLeetCodeSolve(stats, 'hard'); expect(stats.solved_today).toBe(2); expect(stats.current_streak).toBe(1); expect(stats.medium_solved).toBe(1); expect(stats.hard_solved).toBe(1); });
});
