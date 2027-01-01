import { beforeEach, describe, expect, it } from 'vitest';
import {
  addSubtask,
  completeTask,
  createTask,
  isTaskOverdue,
  reopenTask,
  toggleSubtask,
} from '@/domain';
import { MemoryDataStore } from '@/repositories';

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';

describe('Task Engine', () => {
  let store: MemoryDataStore;

  beforeEach(async () => {
    store = new MemoryDataStore();
    await store.init();
    const now = new Date().toISOString();
    await store.profiles.upsert({
      id: USER_A,
      user_id: USER_A,
      full_name: 'Aarav',
      email: 'aarav@example.com',
      college_name: 'IIT',
      semester: 'Sem 4',
      xp: 0,
      level: 1,
      streak_days: 0,
      coins: 0,
      version: 1,
      deleted_at: null,
      created_at: now,
      updated_at: now,
    });
  });

  it('creates a task, awards XP on completion, and supports undo/reopen', async () => {
    const task = await createTask(store, USER_A, {
      title: 'Revise normalization',
      priority: 'high',
      estimated_minutes: 45,
      scheduled_date: '2027-01-01',
    });

    expect(task.status).toBe('pending');
    expect(task.xp_reward).toBe(40);

    const { task: done } = await completeTask(store, USER_A, task.id);
    expect(done.status).toBe('completed');
    expect(done.completed_at).not.toBeNull();

    const profile = await store.profiles.getById(USER_A, USER_A);
    expect(profile?.xp).toBe(40);
    expect(profile?.coins).toBe(10);

    const reopened = await reopenTask(store, USER_A, task.id);
    expect(reopened.status).toBe('pending');
  });

  it('generates next occurrence for recurring tasks on completion', async () => {
    const daily = await createTask(store, USER_A, {
      title: 'Daily DSA practice',
      scheduled_date: '2027-01-01',
      recurrence_rule: 'daily',
    });

    const { nextOccurrence } = await completeTask(store, USER_A, daily.id);
    expect(nextOccurrence).not.toBeNull();
    expect(nextOccurrence?.scheduled_date).toBe('2027-01-02');
    expect(nextOccurrence?.status).toBe('pending');
  });

  it('supports subtasks and overdue detection', async () => {
    const task = await createTask(store, USER_A, {
      title: 'OS Assignment',
      scheduled_date: '2026-12-30',
    });
    expect(isTaskOverdue(task, '2027-01-01')).toBe(true);

    const sub = await addSubtask(store, USER_A, task.id, 'Write scheduler report');
    expect(sub.is_completed).toBe(false);
    const toggled = await toggleSubtask(store, USER_A, sub.id);
    expect(toggled.is_completed).toBe(true);
  });

  it('enforces strict user isolation between users', async () => {
    await createTask(store, USER_A, { title: 'Private Task A' });
    const userBTasks = await store.tasks.listByUser(USER_B);
    expect(userBTasks).toHaveLength(0);
  });
});
