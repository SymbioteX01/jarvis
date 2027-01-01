import { describe, expect, it } from 'vitest';
import { CreateGoalSchema, CreateHabitSchema, CreateProjectSchema, CreateTaskSchema } from '@/types';

describe('Zod Input Validation', () => {
  it('rejects empty task titles', () => { expect(CreateTaskSchema.safeParse({ title: '' }).success).toBe(false); });
  it('rejects negative goal targets', () => { expect(CreateGoalSchema.safeParse({ title: 'Study', target_value: -5 }).success).toBe(false); });
  it('rejects invalid habit days_of_week', () => { expect(CreateHabitSchema.safeParse({ title: 'Run', days_of_week: [9] }).success).toBe(false); });
  it('accepts valid project input', () => { expect(CreateProjectSchema.safeParse({ title: 'JARVIS' }).success).toBe(true); });
});
