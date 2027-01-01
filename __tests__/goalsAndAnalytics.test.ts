import { describe, expect, it } from 'vitest';
import {
  completeTask,
  computeAnalytics,
  createGoal,
  createHabit,
  createTask,
  getGoalPercentage,
  logGoalProgress,
  toggleHabitForDate,
} from '@/domain';
import { MemoryDataStore } from '@/repositories';

const USER_ID = '11111111-1111-4111-8111-111111111111';

describe('Goals, Habits, and Real-Record Analytics', () => {
  it('tracks goal progress and habit streaks accurately', async () => {
    const store = new MemoryDataStore();
    await store.init();

    const goal = await createGoal(store, USER_ID, {
      title: 'Solve 10 problems',
      target_value: 10,
      goal_type: 'weekly',
      category: 'programming',
    });

    const updated = await logGoalProgress(store, USER_ID, goal.id, 6);
    expect(getGoalPercentage(updated)).toBe(60);

    const habit = await createHabit(store, USER_ID, { title: 'Read 20 pages' });
    await toggleHabitForDate(store, USER_ID, habit.id, '2027-01-01');
    const { habit: streak2 } = await toggleHabitForDate(store, USER_ID, habit.id, '2027-01-02');
    expect(streak2.current_streak).toBe(2);
    expect(streak2.best_streak).toBe(2);
  });

  it('computes analytics from real database records without fabrication', async () => {
    const store = new MemoryDataStore();
    await store.init();

    const t1 = await createTask(store, USER_ID, {
      title: 'DSA Trees',
      category: 'academic',
      estimated_minutes: 60,
      scheduled_date: '2027-01-04',
    });
    await createTask(store, USER_ID, {
      title: 'OS Notes',
      category: 'academic',
      estimated_minutes: 30,
      scheduled_date: '2027-01-04',
    });
    await completeTask(store, USER_ID, t1.id);

    const snap = await computeAnalytics(store, USER_ID, '2027-01-04');
    expect(snap.dailyCompletionRatePct).toBe(50);
    expect(snap.weeklyCompletionRatePct).toBe(50);
    expect(snap.missedTasksCount).toBe(0);
  });
});
