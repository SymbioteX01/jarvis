import { z } from 'zod';
import { DateStringSchema, SyncableEntity, TimeStringSchema } from './common';

export type EventClassification = 'fixed' | 'recurring' | 'flexible' | 'deadline' | 'optional';
export type EventSourceType = 'manual' | 'timetable' | 'task' | 'ai' | 'scheduler' | 'project';

export interface RecurringRule extends SyncableEntity {
  frequency: 'daily' | 'weekly' | 'monthly' | 'custom';
  interval_value: number;
  days_of_week: number[] | null;
  start_date: string;
  end_date: string | null;
  exceptions_dates: string[];
}

export interface CalendarEvent extends SyncableEntity {
  title: string;
  description: string;
  classification: EventClassification;
  event_date: string;
  start_time: string;
  end_time: string;
  location: string;
  source_type: EventSourceType;
  source_id: string | null;
  recurring_rule_id: string | null;
  is_protected: boolean;
  is_completed: boolean;
  xp_reward: number;
}

export interface ScheduleVersion {
  id: string;
  user_id: string;
  schedule_date: string;
  version_number: number;
  reason: string;
  snapshot_json: CalendarEvent[];
  created_at: string;
}

export const CreateEventSchema = z.object({
  title: z.string().min(1).max(160),
  description: z.string().max(1000).default(''),
  classification: z.enum(['fixed', 'recurring', 'flexible', 'deadline', 'optional']).default('flexible'),
  event_date: DateStringSchema,
  start_time: TimeStringSchema,
  end_time: TimeStringSchema,
  location: z.string().max(160).default(''),
  is_protected: z.boolean().default(false),
});

export type CreateEventInput = z.input<typeof CreateEventSchema>;
