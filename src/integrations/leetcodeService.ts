import { LeetCodeStats } from '@/types';

/**
 * Manages LeetCode daily targets and difficulty distribution.
 * Supports manual logging directly; never fabricates solved counts.
 */
export function createDefaultLeetCodeStats(username = ''): LeetCodeStats {
  return {
    username,
    daily_target: 2,
    solved_today: 0,
    total_solved: 0,
    easy_solved: 0,
    medium_solved: 0,
    hard_solved: 0,
    current_streak: 0,
    source: 'manual',
    updated_at: new Date().toISOString(),
  };
}

export function recordManualLeetCodeSolve(
  current: LeetCodeStats,
  difficulty: 'easy' | 'medium' | 'hard'
): LeetCodeStats {
  const nextSolvedToday = current.solved_today + 1;
  return {
    ...current,
    solved_today: nextSolvedToday,
    total_solved: current.total_solved + 1,
    easy_solved: current.easy_solved + (difficulty === 'easy' ? 1 : 0),
    medium_solved: current.medium_solved + (difficulty === 'medium' ? 1 : 0),
    hard_solved: current.hard_solved + (difficulty === 'hard' ? 1 : 0),
    current_streak:
      nextSolvedToday >= current.daily_target && current.solved_today < current.daily_target
        ? current.current_streak + 1
        : current.current_streak,
    source: 'manual',
    updated_at: new Date().toISOString(),
  };
}
