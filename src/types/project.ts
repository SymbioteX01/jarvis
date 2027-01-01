import { z } from 'zod';
import { DateStringSchema, SyncableEntity } from './common';

export type ProjectStatus = 'active' | 'paused' | 'completed' | 'archived';

export interface Project extends SyncableEntity {
  title: string;
  description: string;
  status: ProjectStatus;
  deadline_date: string | null;
  progress_pct: number;
  notes: string;
  github_repo: string | null;
}

export interface Milestone extends SyncableEntity {
  project_id: string;
  title: string;
  due_date: string | null;
  is_completed: boolean;
  completed_at: string | null;
}

export const CreateProjectSchema = z.object({
  title: z.string().min(1, 'Project title is required').max(160),
  description: z.string().max(2000).default(''),
  deadline_date: DateStringSchema.nullable().optional(),
  notes: z.string().max(4000).default(''),
  github_repo: z.string().max(200).nullable().optional(),
});

export type CreateProjectInput = z.input<typeof CreateProjectSchema>;
