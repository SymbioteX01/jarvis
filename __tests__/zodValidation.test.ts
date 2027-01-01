import { describe, expect, it } from 'vitest';
import { CreateGoalSchema, CreateHabitSchema, CreateProjectSchema, CreateTaskSchema } from '@/types';

describe('Zod Input Validation', () => {
  it('rejects empty task titles', () => { expect(CreateTaskSchema.safeParse({ title: '' }).success).toBe(false); });
});
