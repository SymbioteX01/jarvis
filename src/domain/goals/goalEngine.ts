import { v4 as uuidv4 } from 'uuid';
import { addDays, toISODateString } from '@/domain/dateUtils';
import { IDataStore } from '@/repositories';
import {
  CreateGoalInput,
  CreateGoalSchema,
  CreateHabitInput,
  CreateHabitSchema,
  Goal,
  Habit,
  HabitCompletion,
} from '@/types';

export async function createGoal(
  store: IDataStore,
  userId: string,
  input: CreateGoalInput
): Promise<Goal> {
  const parsed = CreateGoalSchema.parse(input);
  const now = new Date().toISOString();
  return store.goals.upsert({
    id: uuidv4(),
    user_id: userId,
    title: parsed.title.trim(),
    description: parsed.description.trim(),
    category: parsed.category,
    custom_category: parsed.custom_category ?? null,
    goal_type: parsed.goal_type,
    target_value: parsed.target_value,
    current_value: 0,
    unit: parsed.unit.trim(),
    streak_count: 0,
    deadline_date: parsed.deadline_date ?? null,
    is_completed: false,
    version: 1,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  });
}

export async function logGoalProgress(
  store: IDataStore,
  userId: string,
  goalId: string,
  delta: number,
  note = ''
): Promise<Goal> {
  const goal = await store.goals.getById(userId, goalId);
  if (!goal) throw new Error('Goal not found.');

  const now = new Date().toISOString();
  const nextValue = Math.max(0, goal.current_value + delta);
  const isCompleted = nextValue >= goal.target_value;

  const updated = await store.goals.upsert({
    ...goal,
    current_value: nextValue,
    is_completed: isCompleted,
    streak_count: delta > 0 ? goal.streak_count + 1 : goal.streak_count,
    updated_at: now,
    version: goal.version + 1,
  });

  await store.goalProgress.upsert({
    id: uuidv4(),
    user_id: userId,
    goal_id: goalId,
    delta,
    recorded_value: nextValue,
    note,
    recorded_date: toISODateString(),
    version: 1,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  });

  return updated;
}

export function getGoalPercentage(goal: Pick<Goal, 'current_value' | 'target_value'>): number {
  if (goal.target_value <= 0) return 0;
  return Math.min(100, Math.round((goal.current_value / goal.target_value) * 100));
}

export async function createHabit(
  store: IDataStore,
  userId: string,
  input: CreateHabitInput
): Promise<Habit> {
  const parsed = CreateHabitSchema.parse(input);
  const now = new Date().toISOString();
  return store.habits.upsert({
    id: uuidv4(),
    user_id: userId,
    title: parsed.title.trim(),
    description: parsed.description.trim(),
    target_time: parsed.target_time ?? null,
    frequency: parsed.frequency,
    days_of_week: parsed.days_of_week,
    current_streak: 0,
    best_streak: 0,
    active: true,
    version: 1,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  });
}

export function computeHabitStreak(
  completions: HabitCompletion[],
  referenceDate: string = toISODateString()
): number {
  const completedDates = new Set(
    completions.filter((c) => c.status === 'completed').map((c) => c.completed_date)
  );
  let streak = 0;
  let cursor = referenceDate;
  if (!completedDates.has(cursor)) {
    cursor = addDays(cursor, -1);
  }
  while (completedDates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export async function toggleHabitForDate(
  store: IDataStore,
  userId: string,
  habitId: string,
  dateStr: string = toISODateString()
): Promise<{ habit: Habit; completed: boolean }> {
  const habit = await store.habits.getById(userId, habitId);
  if (!habit) throw new Error('Habit not found.');

  const allCompletions = await store.habitCompletions.listByUser(userId);
  const forHabit = allCompletions.filter((c) => c.habit_id === habitId);
  const existing = forHabit.find((c) => c.completed_date === dateStr);
  const now = new Date().toISOString();

  let completedNow = false;
  if (existing) {
    await store.habitCompletions.softDelete(userId, existing.id);
    completedNow = false;
  } else {
    const newComp: HabitCompletion = {
      id: uuidv4(),
      user_id: userId,
      habit_id: habitId,
      completed_date: dateStr,
      status: 'completed',
      version: 1,
      deleted_at: null,
      created_at: now,
      updated_at: now,
    };
    await store.habitCompletions.upsert(newComp);
    completedNow = true;
  }

  const refreshed = (await store.habitCompletions.listByUser(userId)).filter(
    (c) => c.habit_id === habitId
  );
  const newStreak = computeHabitStreak(refreshed, dateStr);
  const updatedHabit = await store.habits.upsert({
    ...habit,
    current_streak: newStreak,
    best_streak: Math.max(habit.best_streak, newStreak),
    updated_at: now,
    version: habit.version + 1,
  });

  return { habit: updatedHabit, completed: completedNow };
}
