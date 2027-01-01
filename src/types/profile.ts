import { z } from 'zod';
import { SyncableEntity, TimeStringSchema } from './common';

export interface Profile extends SyncableEntity {
  full_name: string;
  email: string;
  college_name: string;
  semester: string;
  xp: number;
  level: number;
  streak_days: number;
  coins: number;
}

export interface UserPreferences extends SyncableEntity {
  timezone: string;
  preferred_language: string;
  theme: string;
  wake_time: string;
  sleep_time: string;
  daily_available_hours: number;
  quiet_hours_start: string;
  quiet_hours_end: string;
  notifications_enabled: boolean;
  daily_briefing_time: string;
  evening_review_time: string;
  default_reminder_lead_minutes: number;
  ai_require_approval: boolean;
  offline_retention_days: number;
  auto_sync: boolean;
}

export const UpdateProfileSchema = z.object({
  full_name: z.string().min(1).max(120),
  college_name: z.string().max(160).optional(),
  semester: z.string().max(40).optional(),
});

export const UpdatePreferencesSchema = z.object({
  timezone: z.string().min(1),
  preferred_language: z.string().min(2).max(12),
  wake_time: TimeStringSchema,
  sleep_time: TimeStringSchema,
  daily_available_hours: z.number().min(1).max(20),
  quiet_hours_start: TimeStringSchema,
  quiet_hours_end: TimeStringSchema,
  notifications_enabled: z.boolean(),
  daily_briefing_time: TimeStringSchema,
  evening_review_time: TimeStringSchema,
  default_reminder_lead_minutes: z.number().int().min(0).max(120),
  ai_require_approval: z.boolean(),
  offline_retention_days: z.number().int().min(7).max(365),
  auto_sync: z.boolean(),
});
