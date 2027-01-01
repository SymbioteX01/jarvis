import { z } from 'zod';
import { SyncableEntity } from './common';

export type ReminderType =
  | 'task'
  | 'event'
  | 'deadline'
  | 'daily_briefing'
  | 'evening_review'
  | 'custom';

export type ReminderStatus =
  | 'scheduled'
  | 'delivered'
  | 'dismissed'
  | 'completed'
  | 'snoozed'
  | 'missed';

export interface Reminder extends SyncableEntity {
  title: string;
  body: string;
  reminder_type: ReminderType;
  entity_id: string | null;
  trigger_at: string;
  lead_minutes: number;
  recurrence_rule: string | null;
  status: ReminderStatus;
  snoozed_until: string | null;
  local_notification_id: string | null;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  reminder_id: string;
  platform: 'android' | 'ios' | 'web';
  native_notification_id: string | null;
  state: ReminderStatus;
  observed_at: string;
  metadata_json: Record<string, unknown> | null;
  created_at: string;
}

export const CreateReminderSchema = z.object({
  title: z.string().min(1).max(160),
  body: z.string().max(500).default(''),
  reminder_type: z.enum(['task', 'event', 'deadline', 'daily_briefing', 'evening_review', 'custom']).default('custom'),
  entity_id: z.string().uuid().nullable().optional(),
  trigger_at: z.string().min(1),
  lead_minutes: z.number().int().min(0).max(1440).default(10),
  recurrence_rule: z.string().nullable().optional(),
});

export type CreateReminderInput = z.input<typeof CreateReminderSchema>;
