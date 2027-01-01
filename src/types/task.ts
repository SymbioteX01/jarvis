import { z } from 'zod';
import { DateStringSchema, SyncableEntity, TimeStringSchema } from './common';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'skipped'
  | 'overdue'
  | 'rescheduled';

export interface Task extends SyncableEntity {
  project_id: string | null;
  title: string;
  description: string;
  category: string;
  priority: TaskPriority;
  estimated_minutes: number;
  scheduled_date: string | null;
  scheduled_time: string | null;
  deadline: string | null;
  recurrence_rule: string | null;
  reminder_minutes_before: number | null;
  status: TaskStatus;
  notes: string;
  xp_reward: number;
  completed_at: string | null;
}

export interface Subtask extends SyncableEntity {
  task_id: string;
  title: string;
  is_completed: boolean;
  sort_order: number;
}

export const CreateTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required').max(200),
  description: z.string().max(2000).default(''),
  category: z.string().min(1).max(60).default('general'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  estimated_minutes: z.number().int().min(5).max(480).default(30),
  scheduled_date: DateStringSchema.nullable().optional(),
  scheduled_time: TimeStringSchema.nullable().optional(),
  deadline: z.string().nullable().optional(),
  recurrence_rule: z.string().nullable().optional(),
  reminder_minutes_before: z.number().int().min(0).max(1440).nullable().optional(),
  project_id: z.string().uuid().nullable().optional(),
  notes: z.string().max(4000).default(''),
});

export type CreateTaskInput = z.input<typeof CreateTaskSchema>;
