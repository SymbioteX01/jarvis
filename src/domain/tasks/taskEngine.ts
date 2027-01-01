import { v4 as uuidv4 } from 'uuid';
import { addDays, toISODateString } from '@/domain/dateUtils';
import { IDataStore } from '@/repositories';
import { CreateTaskInput, CreateTaskSchema, Subtask, Task, TaskPriority } from '@/types';

const PRIORITY_XP: Record<TaskPriority, number> = {
  low: 15,
  medium: 25,
  high: 40,
  urgent: 60,
};

export async function createTask(
  store: IDataStore,
  userId: string,
  rawInput: CreateTaskInput
): Promise<Task> {
  const parsed = CreateTaskSchema.parse(rawInput);
  const now = new Date().toISOString();

  const task: Task = {
    id: uuidv4(),
    user_id: userId,
    project_id: parsed.project_id ?? null,
    title: parsed.title.trim(),
    description: parsed.description.trim(),
    category: parsed.category.trim(),
    priority: parsed.priority,
    estimated_minutes: parsed.estimated_minutes,
    scheduled_date: parsed.scheduled_date ?? null,
    scheduled_time: parsed.scheduled_time ?? null,
    deadline: parsed.deadline ?? null,
    recurrence_rule: parsed.recurrence_rule ?? null,
    reminder_minutes_before: parsed.reminder_minutes_before ?? null,
    status: 'pending',
    notes: parsed.notes.trim(),
    xp_reward: PRIORITY_XP[parsed.priority],
    completed_at: null,
    version: 1,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  };

  const saved = await store.tasks.upsert(task);
  await store.appendAuditLog({
    id: uuidv4(),
    user_id: userId,
    actor: 'user',
    action: 'task.created',
    entity_type: 'tasks',
    entity_id: saved.id,
    details_json: { title: saved.title },
    created_at: now,
  });
  return saved;
}

export async function completeTask(
  store: IDataStore,
  userId: string,
  taskId: string
): Promise<{ task: Task; nextOccurrence: Task | null }> {
  const existing = await store.tasks.getById(userId, taskId);
  if (!existing) throw new Error('Task not found.');
  if (existing.status === 'completed') {
    return { task: existing, nextOccurrence: null };
  }

  const now = new Date().toISOString();
  const updated: Task = {
    ...existing,
    status: 'completed',
    completed_at: now,
    updated_at: now,
    version: existing.version + 1,
  };
  await store.tasks.upsert(updated);

  // Award XP to user profile
  const profile = await store.profiles.getById(userId, userId);
  if (profile) {
    const newXp = profile.xp + updated.xp_reward;
    const newLevel = Math.max(1, Math.floor(newXp / 1000) + 1);
    await store.profiles.upsert({
      ...profile,
      xp: newXp,
      level: newLevel,
      coins: profile.coins + 10,
      updated_at: now,
      version: profile.version + 1,
    });
  }

  // Generate next recurring task if applicable
  let nextOccurrence: Task | null = null;
  if (existing.recurrence_rule && existing.scheduled_date) {
    const deltaDays =
      existing.recurrence_rule === 'daily'
        ? 1
        : existing.recurrence_rule === 'weekly'
        ? 7
        : existing.recurrence_rule === 'monthly'
        ? 30
        : 0;
    if (deltaDays > 0) {
      nextOccurrence = await createTask(store, userId, {
        title: existing.title,
        description: existing.description,
        category: existing.category,
        priority: existing.priority,
        estimated_minutes: existing.estimated_minutes,
        scheduled_date: addDays(existing.scheduled_date, deltaDays),
        scheduled_time: existing.scheduled_time,
        recurrence_rule: existing.recurrence_rule,
        reminder_minutes_before: existing.reminder_minutes_before,
        project_id: existing.project_id,
        notes: existing.notes,
      });
    }
  }

  return { task: updated, nextOccurrence };
}

export async function reopenTask(store: IDataStore, userId: string, taskId: string): Promise<Task> {
  const existing = await store.tasks.getById(userId, taskId);
  if (!existing) throw new Error('Task not found.');
  const now = new Date().toISOString();
  return store.tasks.upsert({
    ...existing,
    status: 'pending',
    completed_at: null,
    updated_at: now,
    version: existing.version + 1,
  });
}

export async function rescheduleTask(
  store: IDataStore,
  userId: string,
  taskId: string,
  newDate: string,
  newTime: string | null
): Promise<Task> {
  const existing = await store.tasks.getById(userId, taskId);
  if (!existing) throw new Error('Task not found.');
  const now = new Date().toISOString();
  return store.tasks.upsert({
    ...existing,
    scheduled_date: newDate,
    scheduled_time: newTime,
    status: 'rescheduled',
    updated_at: now,
    version: existing.version + 1,
  });
}

export async function skipTask(store: IDataStore, userId: string, taskId: string): Promise<Task> {
  const existing = await store.tasks.getById(userId, taskId);
  if (!existing) throw new Error('Task not found.');
  const now = new Date().toISOString();
  return store.tasks.upsert({
    ...existing,
    status: 'skipped',
    updated_at: now,
    version: existing.version + 1,
  });
}

export async function addSubtask(
  store: IDataStore,
  userId: string,
  taskId: string,
  title: string,
  sortOrder = 0
): Promise<Subtask> {
  const now = new Date().toISOString();
  return store.subtasks.upsert({
    id: uuidv4(),
    user_id: userId,
    task_id: taskId,
    title: title.trim(),
    is_completed: false,
    sort_order: sortOrder,
    version: 1,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  });
}

export async function toggleSubtask(
  store: IDataStore,
  userId: string,
  subtaskId: string
): Promise<Subtask> {
  const existing = await store.subtasks.getById(userId, subtaskId);
  if (!existing) throw new Error('Subtask not found.');
  const now = new Date().toISOString();
  return store.subtasks.upsert({
    ...existing,
    is_completed: !existing.is_completed,
    updated_at: now,
    version: existing.version + 1,
  });
}

export function isTaskOverdue(task: Task, todayStr: string = toISODateString()): boolean {
  if (task.status === 'completed' || task.status === 'skipped') return false;
  if (task.scheduled_date && task.scheduled_date < todayStr) return true;
  if (task.deadline && task.deadline.slice(0, 10) < todayStr) return true;
  return false;
}
