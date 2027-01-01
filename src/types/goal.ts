import { z } from 'zod';
import { DateStringSchema, SyncableEntity } from './common';

export type GoalCategory =
  | 'academic'
  | 'programming'
  | 'career'
  | 'personal'
  | 'health'
  | 'projects'
  | 'financial'
  | 'custom';

export type GoalType =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'deadline'
  | 'milestone';

export interface Goal extends SyncableEntity {
  title: string;
  description: string;
  category: GoalCategory;
  custom_category: string | null;
  goal_type: GoalType;
  target_value: number;
  current_value: number;
  unit: string;
  streak_count: number;
  deadline_date: string | null;
  is_completed: boolean;
}

export interface GoalProgress extends SyncableEntity {
  goal_id: string;
  delta: number;
  recorded_value: number;
  note: string;
  recorded_date: string;
}

export const CreateGoalSchema = z.object({
  title: z.string().min(1, 'Goal title is required').max(160),
  description: z.string().max(1000).default(''),
  category: z.enum([
    'academic',
    'programming',
    'career',
    'personal',
    'health',
    'projects',
    'financial',
    'custom',
  ]).default('personal'),
  custom_category: z.string().max(60).nullable().optional(),
  goal_type: z.enum(['daily', 'weekly', 'monthly', 'yearly', 'deadline', 'milestone']).default('weekly'),
  target_value: z.number().positive().default(1),
  unit: z.string().min(1).max(30).default('units'),
  deadline_date: DateStringSchema.nullable().optional(),
});

export type CreateGoalInput = z.input<typeof CreateGoalSchema>;
