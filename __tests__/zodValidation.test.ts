import { describe, expect, it } from 'vitest';
import { CreateGoalSchema, CreateHabitSchema, CreateProjectSchema, CreateTaskSchema } from '@/types';

describe('Zod Input Validation', () => {
  it('rejects empty task titles', () => { expect(CreateTaskSchema.safeParse({ title: '' }).success).toBe(false); });
  it('rejects negative goal targets', () => { expect(CreateGoalSchema.safeParse({ title: 'Study', target_value: -5 }).success).toBe(false); });
});
