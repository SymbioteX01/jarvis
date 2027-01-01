import { z } from 'zod';
import { SyncableEntity, TimeStringSchema } from './common';

export type TimetableEntryType =
  | 'lecture'
  | 'lab'
  | 'break'
  | 'fixed_commitment'
  | 'special_lecture';

export interface Timetable extends SyncableEntity {
  name: string;
  semester: string;
  is_active: boolean;
  effective_from: string | null;
  effective_to: string | null;
  source_file_path: string | null;
  revision_number: number;
}

export interface TimetableEntry extends SyncableEntity {
  timetable_id: string;
  day_of_week: number; // 1 = Monday .. 7 = Sunday
  subject: string;
  entry_type: TimetableEntryType;
  start_time: string;
  end_time: string;
  classroom: string;
  faculty: string;
  is_cancelled: boolean;
  override_date: string | null;
}

export const TimetableEntryInputSchema = z.object({
  day_of_week: z.number().int().min(1).max(7),
  subject: z.string().min(1).max(160),
  entry_type: z.enum(['lecture', 'lab', 'break', 'fixed_commitment', 'special_lecture']).default('lecture'),
  start_time: TimeStringSchema,
  end_time: TimeStringSchema,
  classroom: z.string().max(80).default(''),
  faculty: z.string().max(120).default(''),
});

export type TimetableEntryInput = z.input<typeof TimetableEntryInputSchema>;
