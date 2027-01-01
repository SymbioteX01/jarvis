import { v4 as uuidv4 } from 'uuid';
import {
  AIMemory,
  AIMessage,
  CalendarEvent,
  Conversation,
  Goal,
  GoalProgress,
  Habit,
  HabitCompletion,
  IntegrationRecord,
  Milestone,
  NotificationRecord,
  Profile,
  Project,
  RecurringRule,
  Reminder,
  ScheduleVersion,
  Subtask,
  SyncableEntity,
  SyncEntityType,
  SyncMetadata,
  SyncOperation,
  Task,
  Timetable,
  TimetableEntry,
  UserPreferences,
} from '@/types';
import { AuditLogEntry, EntityRepository, IDataStore } from './interfaces';

class MemoryEntityRepository<T extends SyncableEntity> implements EntityRepository<T> {
  private items = new Map<string, T>();

  constructor(
    private readonly entityType: SyncEntityType | null,
    private readonly onEnqueueSync: (
      entityType: SyncEntityType,
      action: 'upsert' | 'delete',
      item: T
    ) => Promise<void>
  ) {}

  async getById(userId: string, id: string): Promise<T | null> {
    const found = this.items.get(id);
    if (!found || found.user_id !== userId || found.deleted_at !== null) {
      return null;
    }
    return { ...found };
  }

  async listByUser(userId: string): Promise<T[]> {
    const out: T[] = [];
    for (const item of this.items.values()) {
      if (item.user_id === userId && item.deleted_at === null) {
        out.push({ ...item });
      }
    }
    return out;
  }

  async upsert(item: T, recordSync = true): Promise<T> {
    const saved = { ...item };
    this.items.set(saved.id, saved);
    if (recordSync && this.entityType) {
      await this.onEnqueueSync(this.entityType, 'upsert', saved);
    }
    return { ...saved };
  }

  async softDelete(userId: string, id: string, recordSync = true): Promise<void> {
    const existing = this.items.get(id);
    if (!existing || existing.user_id !== userId) return;
    const now = new Date().toISOString();
    const updated: T = {
      ...existing,
      deleted_at: now,
      updated_at: now,
      version: existing.version + 1,
    };
    this.items.set(id, updated);
    if (recordSync && this.entityType) {
      await this.onEnqueueSync(this.entityType, 'delete', updated);
    }
  }

  async bulkUpsert(items: T[], recordSync = false): Promise<void> {
    for (const item of items) {
      await this.upsert(item, recordSync);
    }
  }

  clearForUser(userId: string): void {
    for (const [id, item] of this.items.entries()) {
      if (item.user_id === userId) {
        this.items.delete(id);
      }
    }
  }
}

export class MemoryDataStore implements IDataStore {
  private deviceId = `mem-${uuidv4().slice(0, 8)}`;
  private scheduleVersions: ScheduleVersion[] = [];
  private notificationRecords: NotificationRecord[] = [];
  private syncOperations: SyncOperation[] = [];
  private syncMeta = new Map<string, SyncMetadata>();
  private auditLogs: AuditLogEntry[] = [];

  private enqueueFromRepo = async <T extends SyncableEntity>(
    entityType: SyncEntityType,
    action: 'upsert' | 'delete',
    item: T
  ): Promise<void> => {
    const op: SyncOperation = {
      id: uuidv4(),
      user_id: item.user_id,
      operation_id: uuidv4(),
      entity_type: entityType,
      entity_id: item.id,
      action,
      payload_json: item as unknown as Record<string, unknown>,
      base_version: item.version,
      device_id: this.deviceId,
      status: 'pending',
      retry_count: 0,
      last_error: null,
      created_at: new Date().toISOString(),
      applied_at: null,
    };
    this.syncOperations.push(op);
  };

  profiles = new MemoryEntityRepository<Profile>('profiles', this.enqueueFromRepo);
  preferences = new MemoryEntityRepository<UserPreferences>('user_preferences', this.enqueueFromRepo);
  tasks = new MemoryEntityRepository<Task>('tasks', this.enqueueFromRepo);
  subtasks = new MemoryEntityRepository<Subtask>('subtasks', this.enqueueFromRepo);
  goals = new MemoryEntityRepository<Goal>('goals', this.enqueueFromRepo);
  goalProgress = new MemoryEntityRepository<GoalProgress>('goal_progress', this.enqueueFromRepo);
  habits = new MemoryEntityRepository<Habit>('habits', this.enqueueFromRepo);
  habitCompletions = new MemoryEntityRepository<HabitCompletion>('habit_completions', this.enqueueFromRepo);
  projects = new MemoryEntityRepository<Project>('projects', this.enqueueFromRepo);
  milestones = new MemoryEntityRepository<Milestone>('milestones', this.enqueueFromRepo);
  events = new MemoryEntityRepository<CalendarEvent>('events', this.enqueueFromRepo);
  recurringRules = new MemoryEntityRepository<RecurringRule>(null, this.enqueueFromRepo);
  timetables = new MemoryEntityRepository<Timetable>('timetables', this.enqueueFromRepo);
  timetableEntries = new MemoryEntityRepository<TimetableEntry>('timetable_entries', this.enqueueFromRepo);
  reminders = new MemoryEntityRepository<Reminder>('reminders', this.enqueueFromRepo);
  conversations = new MemoryEntityRepository<Conversation>('conversations', this.enqueueFromRepo);
  messages = new MemoryEntityRepository<AIMessage>('messages', this.enqueueFromRepo);
  aiMemory = new MemoryEntityRepository<AIMemory>('ai_memory', this.enqueueFromRepo);
  integrations = new MemoryEntityRepository<IntegrationRecord>('integrations', this.enqueueFromRepo);

  async init(): Promise<void> {
    // No-op for in-memory store
  }

  async listScheduleVersions(userId: string, scheduleDate?: string): Promise<ScheduleVersion[]> {
    return this.scheduleVersions
      .filter((v) => v.user_id === userId && (!scheduleDate || v.schedule_date === scheduleDate))
      .sort((a, b) => b.version_number - a.version_number);
  }

  async saveScheduleVersion(version: ScheduleVersion): Promise<void> {
    this.scheduleVersions.push(version);
  }

  async listNotificationRecords(userId: string, reminderId?: string): Promise<NotificationRecord[]> {
    return this.notificationRecords.filter(
      (r) => r.user_id === userId && (!reminderId || r.reminder_id === reminderId)
    );
  }

  async saveNotificationRecord(record: NotificationRecord): Promise<void> {
    this.notificationRecords.push(record);
  }

  async listPendingSyncOperations(userId: string): Promise<SyncOperation[]> {
    return this.syncOperations.filter(
      (op) => op.user_id === userId && (op.status === 'pending' || op.status === 'failed')
    );
  }

  async enqueueSyncOperation(op: SyncOperation): Promise<void> {
    const exists = this.syncOperations.some((existing) => existing.operation_id === op.operation_id);
    if (!exists) {
      this.syncOperations.push(op);
    }
  }

  async markSyncOperationStatus(
    operationId: string,
    status: SyncOperation['status'],
    error: string | null = null
  ): Promise<void> {
    const target = this.syncOperations.find((op) => op.operation_id === operationId);
    if (!target) return;
    target.status = status;
    target.last_error = error;
    if (status === 'failed') {
      target.retry_count += 1;
    }
    if (status === 'applied') {
      target.applied_at = new Date().toISOString();
    }
  }

  async getSyncMetadata(userId: string): Promise<SyncMetadata> {
    const existing = this.syncMeta.get(userId);
    const pending = await this.listPendingSyncOperations(userId);
    return {
      last_successful_sync_at: existing?.last_successful_sync_at ?? null,
      pending_count: pending.length,
      last_error: existing?.last_error ?? null,
    };
  }

  async setSyncMetadata(userId: string, meta: SyncMetadata): Promise<void> {
    this.syncMeta.set(userId, meta);
  }

  async appendAuditLog(entry: AuditLogEntry): Promise<void> {
    this.auditLogs.push(entry);
  }

  async listAuditLogs(userId: string, limit = 50): Promise<AuditLogEntry[]> {
    return this.auditLogs
      .filter((a) => a.user_id === userId)
      .slice(-limit)
      .reverse();
  }

  async exportUserData(userId: string): Promise<Record<string, unknown>> {
    return {
      exported_at: new Date().toISOString(),
      user_id: userId,
      profiles: await this.profiles.listByUser(userId),
      preferences: await this.preferences.listByUser(userId),
      tasks: await this.tasks.listByUser(userId),
      subtasks: await this.subtasks.listByUser(userId),
      goals: await this.goals.listByUser(userId),
      habits: await this.habits.listByUser(userId),
      habit_completions: await this.habitCompletions.listByUser(userId),
      projects: await this.projects.listByUser(userId),
      milestones: await this.milestones.listByUser(userId),
      events: await this.events.listByUser(userId),
      timetables: await this.timetables.listByUser(userId),
      timetable_entries: await this.timetableEntries.listByUser(userId),
      reminders: await this.reminders.listByUser(userId),
      ai_memory: await this.aiMemory.listByUser(userId),
    };
  }

  async clearUserData(userId: string): Promise<void> {
    this.profiles.clearForUser(userId);
    this.preferences.clearForUser(userId);
    this.tasks.clearForUser(userId);
    this.subtasks.clearForUser(userId);
    this.goals.clearForUser(userId);
    this.goalProgress.clearForUser(userId);
    this.habits.clearForUser(userId);
    this.habitCompletions.clearForUser(userId);
    this.projects.clearForUser(userId);
    this.milestones.clearForUser(userId);
    this.events.clearForUser(userId);
    this.recurringRules.clearForUser(userId);
    this.timetables.clearForUser(userId);
    this.timetableEntries.clearForUser(userId);
    this.reminders.clearForUser(userId);
    this.conversations.clearForUser(userId);
    this.messages.clearForUser(userId);
    this.aiMemory.clearForUser(userId);
    this.integrations.clearForUser(userId);
    this.scheduleVersions = this.scheduleVersions.filter((v) => v.user_id !== userId);
    this.notificationRecords = this.notificationRecords.filter((r) => r.user_id !== userId);
    this.syncOperations = this.syncOperations.filter((op) => op.user_id !== userId);
    this.auditLogs = this.auditLogs.filter((a) => a.user_id !== userId);
    this.syncMeta.delete(userId);
  }

  getRepository(entityType: SyncEntityType): EntityRepository<{ id: string; user_id: string }> | null {
    const map: Record<SyncEntityType, EntityRepository<{ id: string; user_id: string }>> = {
      profiles: this.profiles,
      user_preferences: this.preferences,
      tasks: this.tasks,
      subtasks: this.subtasks,
      goals: this.goals,
      goal_progress: this.goalProgress,
      habits: this.habits,
      habit_completions: this.habitCompletions,
      projects: this.projects,
      milestones: this.milestones,
      events: this.events,
      timetables: this.timetables,
      timetable_entries: this.timetableEntries,
      reminders: this.reminders,
      conversations: this.conversations,
      messages: this.messages,
      ai_memory: this.aiMemory,
      integrations: this.integrations,
    };
    return map[entityType] ?? null;
  }
}
