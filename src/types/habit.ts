import { z } from 'zod';
import { SyncableEntity, TimeStringSchema } from './common';

export type HabitFrequency = 'daily' | 'weekdays' | 'weekends' | 'custom';

export interface Habit extends SyncableEntity {
  title: string;
  description: string;
  target_time: string | null;
  frequency: HabitFrequency;
  days_of_week: number[];
  current_streak: number;
  best_streak: number;
  active: boolean;
}

export interface HabitCompletion extends SyncableEntity {
  habit_id: string;
  completed_date: string;
  status: 'completed' | 'skipped';
}

export const CreateHabitSchema = z.object({
  title: z.string().min(1, 'Habit title is required').max(120),
  description: z.string().max(500).default(''),
  target_time: TimeStringSchema.nullable().optional(),
  frequency: z.enum(['daily', 'weekdays', 'weekends', 'custom']).default('daily'),
  days_of_week: z.array(z.number().int().min(1).max(7)).default([1, 2, 3, 4, 5, 6, 7]),
});

export type CreateHabitInput = z.input<typeof CreateHabitSchema>;
