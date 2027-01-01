import { IDBPDatabase, openDB } from 'idb';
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

interface StoredRecord {
  key: string; // `${entity_type}:${id}`
  entity_type: string;
  id: string;
  user_id: string;
  payload: Record<string, unknown>;
  deleted_at: string | null;
  updated_at: string;
}

class IndexedDbEntityRepository<T extends SyncableEntity> implements EntityRepository<T> {
  constructor(
    private readonly getDb: () => IDBPDatabase,
    private readonly tableKey: string,
    private readonly syncEntityType: SyncEntityType | null,
    private readonly enqueueSync: (
      entityType: SyncEntityType,
      action: 'upsert' | 'delete',
      item: T
    ) => Promise<void>
  ) {}

  async getById(userId: string, id: string): Promise<T | null> {
    const db = this.getDb();
    const rec = (await db.get('records', `${this.tableKey}:${id}`)) as StoredRecord | undefined;
    if (!rec || rec.user_id !== userId || rec.deleted_at !== null) {
      return null;
    }
    return rec.payload as unknown as T;
  }

  async listByUser(userId: string): Promise<T[]> {
    const db = this.getDb();
    const all = (await db.getAllFromIndex('records', 'by_user_type', [userId, this.tableKey])) as StoredRecord[];
    return all
      .filter((r) => r.deleted_at === null)
      .map((r) => r.payload as unknown as T);
  }

  async upsert(item: T, recordSync = true): Promise<T> {
    const db = this.getDb();
    const rec: StoredRecord = {
      key: `${this.tableKey}:${item.id}`,
      entity_type: this.tableKey,
      id: item.id,
      user_id: item.user_id,
      payload: item as unknown as Record<string, unknown>,
      deleted_at: item.deleted_at,
      updated_at: item.updated_at,
    };
    await db.put('records', rec);
    if (recordSync && this.syncEntityType) {
      await this.enqueueSync(this.syncEntityType, 'upsert', item);
    }
    return { ...item };
  }

  async softDelete(userId: string, id: string, recordSync = true): Promise<void> {
    const existing = await this.getById(userId, id);
    if (!existing) return;
    const now = new Date().toISOString();
    const updated: T = {
      ...existing,
      deleted_at: now,
      updated_at: now,
      version: existing.version + 1,
    };
    await this.upsert(updated, false);
    if (recordSync && this.syncEntityType) {
      await this.enqueueSync(this.syncEntityType, 'delete', updated);
    }
  }

  async bulkUpsert(items: T[], recordSync = false): Promise<void> {
    for (const item of items) {
      await this.upsert(item, recordSync);
    }
  }
}

export class IndexedDbDataStore implements IDataStore {
  private db!: IDBPDatabase;
  private initialized = false;
  private deviceId = `web-${uuidv4().slice(0, 8)}`;

  profiles!: EntityRepository<Profile>;
  preferences!: EntityRepository<UserPreferences>;
  tasks!: EntityRepository<Task>;
  subtasks!: EntityRepository<Subtask>;
  goals!: EntityRepository<Goal>;
  goalProgress!: EntityRepository<GoalProgress>;
  habits!: EntityRepository<Habit>;
  habitCompletions!: EntityRepository<HabitCompletion>;
  projects!: EntityRepository<Project>;
  milestones!: EntityRepository<Milestone>;
  events!: EntityRepository<CalendarEvent>;
  recurringRules!: EntityRepository<RecurringRule>;
  timetables!: EntityRepository<Timetable>;
  timetableEntries!: EntityRepository<TimetableEntry>;
  reminders!: EntityRepository<Reminder>;
  conversations!: EntityRepository<Conversation>;
  messages!: EntityRepository<AIMessage>;
  aiMemory!: EntityRepository<AIMemory>;
  integrations!: EntityRepository<IntegrationRecord>;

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
    await this.enqueueSyncOperation(op);
  };

  async init(): Promise<void> {
    if (this.initialized) return;
    this.db = await openDB('jarvis_lifeos_idb', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('records')) {
          const store = db.createObjectStore('records', { keyPath: 'key' });
          store.createIndex('by_user_type', ['user_id', 'entity_type']);
          store.createIndex('by_user', 'user_id');
        }
        if (!db.objectStoreNames.contains('schedule_versions')) {
          const sv = db.createObjectStore('schedule_versions', { keyPath: 'id' });
          sv.createIndex('by_user', 'user_id');
        }
        if (!db.objectStoreNames.contains('notification_records')) {
          const nr = db.createObjectStore('notification_records', { keyPath: 'id' });
          nr.createIndex('by_user', 'user_id');
        }
        if (!db.objectStoreNames.contains('sync_operations')) {
          const so = db.createObjectStore('sync_operations', { keyPath: 'operation_id' });
          so.createIndex('by_user', 'user_id');
        }
        if (!db.objectStoreNames.contains('sync_metadata')) {
          db.createObjectStore('sync_metadata', { keyPath: 'user_id' });
        }
        if (!db.objectStoreNames.contains('audit_logs')) {
          const al = db.createObjectStore('audit_logs', { keyPath: 'id' });
          al.createIndex('by_user', 'user_id');
        }
      },
    });

    const getDb = () => this.db;
    this.profiles = new IndexedDbEntityRepository<Profile>(getDb, 'profiles', 'profiles', this.enqueueFromRepo);
    this.preferences = new IndexedDbEntityRepository<UserPreferences>(getDb, 'user_preferences', 'user_preferences', this.enqueueFromRepo);
    this.tasks = new IndexedDbEntityRepository<Task>(getDb, 'tasks', 'tasks', this.enqueueFromRepo);
    this.subtasks = new IndexedDbEntityRepository<Subtask>(getDb, 'subtasks', 'subtasks', this.enqueueFromRepo);
    this.goals = new IndexedDbEntityRepository<Goal>(getDb, 'goals', 'goals', this.enqueueFromRepo);
    this.goalProgress = new IndexedDbEntityRepository<GoalProgress>(getDb, 'goal_progress', 'goal_progress', this.enqueueFromRepo);
    this.habits = new IndexedDbEntityRepository<Habit>(getDb, 'habits', 'habits', this.enqueueFromRepo);
    this.habitCompletions = new IndexedDbEntityRepository<HabitCompletion>(getDb, 'habit_completions', 'habit_completions', this.enqueueFromRepo);
    this.projects = new IndexedDbEntityRepository<Project>(getDb, 'projects', 'projects', this.enqueueFromRepo);
    this.milestones = new IndexedDbEntityRepository<Milestone>(getDb, 'milestones', 'milestones', this.enqueueFromRepo);
    this.events = new IndexedDbEntityRepository<CalendarEvent>(getDb, 'events', 'events', this.enqueueFromRepo);
    this.recurringRules = new IndexedDbEntityRepository<RecurringRule>(getDb, 'recurring_rules', null, this.enqueueFromRepo);
    this.timetables = new IndexedDbEntityRepository<Timetable>(getDb, 'timetables', 'timetables', this.enqueueFromRepo);
    this.timetableEntries = new IndexedDbEntityRepository<TimetableEntry>(getDb, 'timetable_entries', 'timetable_entries', this.enqueueFromRepo);
    this.reminders = new IndexedDbEntityRepository<Reminder>(getDb, 'reminders', 'reminders', this.enqueueFromRepo);
    this.conversations = new IndexedDbEntityRepository<Conversation>(getDb, 'conversations', 'conversations', this.enqueueFromRepo);
    this.messages = new IndexedDbEntityRepository<AIMessage>(getDb, 'messages', 'messages', this.enqueueFromRepo);
    this.aiMemory = new IndexedDbEntityRepository<AIMemory>(getDb, 'ai_memory', 'ai_memory', this.enqueueFromRepo);
    this.integrations = new IndexedDbEntityRepository<IntegrationRecord>(getDb, 'integrations', 'integrations', this.enqueueFromRepo);

    this.initialized = true;
  }

  async listScheduleVersions(userId: string, scheduleDate?: string): Promise<ScheduleVersion[]> {
    const all = (await this.db.getAllFromIndex('schedule_versions', 'by_user', userId)) as ScheduleVersion[];
    return all
      .filter((v) => !scheduleDate || v.schedule_date === scheduleDate)
      .sort((a, b) => b.version_number - a.version_number);
  }

  async saveScheduleVersion(version: ScheduleVersion): Promise<void> {
    await this.db.put('schedule_versions', version);
  }

  async listNotificationRecords(userId: string, reminderId?: string): Promise<NotificationRecord[]> {
    const all = (await this.db.getAllFromIndex('notification_records', 'by_user', userId)) as NotificationRecord[];
    return all.filter((r) => !reminderId || r.reminder_id === reminderId);
  }

  async saveNotificationRecord(record: NotificationRecord): Promise<void> {
    await this.db.put('notification_records', record);
  }

  async listPendingSyncOperations(userId: string): Promise<SyncOperation[]> {
    const all = (await this.db.getAllFromIndex('sync_operations', 'by_user', userId)) as SyncOperation[];
    return all.filter((op) => op.status === 'pending' || op.status === 'failed');
  }

  async enqueueSyncOperation(op: SyncOperation): Promise<void> {
    const existing = await this.db.get('sync_operations', op.operation_id);
    if (!existing) {
      await this.db.put('sync_operations', op);
    }
  }

  async markSyncOperationStatus(
    operationId: string,
    status: SyncOperation['status'],
    error: string | null = null
  ): Promise<void> {
    const existing = (await this.db.get('sync_operations', operationId)) as SyncOperation | undefined;
    if (!existing) return;
    existing.status = status;
    existing.last_error = error;
    if (status === 'failed') existing.retry_count += 1;
    if (status === 'applied') existing.applied_at = new Date().toISOString();
    await this.db.put('sync_operations', existing);
  }

  async getSyncMetadata(userId: string): Promise<SyncMetadata> {
    const row = (await this.db.get('sync_metadata', userId)) as
      | { user_id: string; last_successful_sync_at: string | null; last_error: string | null }
      | undefined;
    const pending = await this.listPendingSyncOperations(userId);
    return {
      last_successful_sync_at: row?.last_successful_sync_at ?? null,
      pending_count: pending.length,
      last_error: row?.last_error ?? null,
    };
  }

  async setSyncMetadata(userId: string, meta: SyncMetadata): Promise<void> {
    await this.db.put('sync_metadata', {
      user_id: userId,
      last_successful_sync_at: meta.last_successful_sync_at,
      last_error: meta.last_error,
    });
  }

  async appendAuditLog(entry: AuditLogEntry): Promise<void> {
    await this.db.put('audit_logs', entry);
  }

  async listAuditLogs(userId: string, limit = 50): Promise<AuditLogEntry[]> {
    const all = (await this.db.getAllFromIndex('audit_logs', 'by_user', userId)) as AuditLogEntry[];
    return all.slice(-limit).reverse();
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
    const tx = this.db.transaction(
      ['records', 'schedule_versions', 'notification_records', 'sync_operations', 'sync_metadata', 'audit_logs'],
      'readwrite'
    );
    const records = await tx.objectStore('records').index('by_user').getAllKeys(userId);
    for (const k of records) await tx.objectStore('records').delete(k);

    const sv = await tx.objectStore('schedule_versions').index('by_user').getAllKeys(userId);
    for (const k of sv) await tx.objectStore('schedule_versions').delete(k);

    const nr = await tx.objectStore('notification_records').index('by_user').getAllKeys(userId);
    for (const k of nr) await tx.objectStore('notification_records').delete(k);

    const so = await tx.objectStore('sync_operations').index('by_user').getAllKeys(userId);
    for (const k of so) await tx.objectStore('sync_operations').delete(k);

    await tx.objectStore('sync_metadata').delete(userId);

    const al = await tx.objectStore('audit_logs').index('by_user').getAllKeys(userId);
    for (const k of al) await tx.objectStore('audit_logs').delete(k);

    await tx.done;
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
