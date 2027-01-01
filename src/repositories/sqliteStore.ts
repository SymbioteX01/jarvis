import * as SQLite from 'expo-sqlite';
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

class SqliteEntityRepository<T extends SyncableEntity> implements EntityRepository<T> {
  constructor(
    private readonly db: SQLite.SQLiteDatabase,
    private readonly tableKey: string,
    private readonly syncEntityType: SyncEntityType | null,
    private readonly enqueueSync: (
      entityType: SyncEntityType,
      action: 'upsert' | 'delete',
      item: T
    ) => Promise<void>
  ) {}

  async getById(userId: string, id: string): Promise<T | null> {
    const row = await this.db.getFirstAsync<{ payload_json: string }>(
      'SELECT payload_json FROM jarvis_records WHERE user_id = ? AND entity_type = ? AND id = ? AND deleted_at IS NULL',
      [userId, this.tableKey, id]
    );
    return row ? (JSON.parse(row.payload_json) as T) : null;
  }

  async listByUser(userId: string): Promise<T[]> {
    const rows = await this.db.getAllAsync<{ payload_json: string }>(
      'SELECT payload_json FROM jarvis_records WHERE user_id = ? AND entity_type = ? AND deleted_at IS NULL ORDER BY updated_at DESC',
      [userId, this.tableKey]
    );
    return rows.map((r) => JSON.parse(r.payload_json) as T);
  }

  async upsert(item: T, recordSync = true): Promise<T> {
    const payload = JSON.stringify(item);
    await this.db.runAsync(
      `INSERT INTO jarvis_records (id, user_id, entity_type, payload_json, version, deleted_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(entity_type, id) DO UPDATE SET
         payload_json = excluded.payload_json,
         version = excluded.version,
         deleted_at = excluded.deleted_at,
         updated_at = excluded.updated_at`,
      [
        item.id,
        item.user_id,
        this.tableKey,
        payload,
        item.version,
        item.deleted_at,
        item.updated_at,
      ]
    );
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

export class SqliteDataStore implements IDataStore {
  private db!: SQLite.SQLiteDatabase;
  private initialized = false;
  private deviceId = `sqlite-${uuidv4().slice(0, 8)}`;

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
    this.db = await SQLite.openDatabaseAsync('jarvis_lifeos.db');
    await this.db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS jarvis_records (
        entity_type TEXT NOT NULL,
        id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        deleted_at TEXT,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (entity_type, id)
      );
      CREATE INDEX IF NOT EXISTS idx_jarvis_records_user ON jarvis_records(user_id, entity_type, deleted_at);

      CREATE TABLE IF NOT EXISTS schedule_versions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        schedule_date TEXT NOT NULL,
        version_number INTEGER NOT NULL,
        reason TEXT NOT NULL,
        snapshot_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS notification_records (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        reminder_id TEXT NOT NULL,
        platform TEXT NOT NULL,
        native_notification_id TEXT,
        state TEXT NOT NULL,
        observed_at TEXT NOT NULL,
        metadata_json TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sync_operations (
        operation_id TEXT PRIMARY KEY,
        id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        action TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        base_version INTEGER NOT NULL,
        device_id TEXT NOT NULL,
        status TEXT NOT NULL,
        retry_count INTEGER NOT NULL DEFAULT 0,
        last_error TEXT,
        created_at TEXT NOT NULL,
        applied_at TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_sync_ops_user_status ON sync_operations(user_id, status);

      CREATE TABLE IF NOT EXISTS sync_metadata (
        user_id TEXT PRIMARY KEY,
        last_successful_sync_at TEXT,
        last_error TEXT
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        actor TEXT NOT NULL,
        action TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT,
        details_json TEXT,
        created_at TEXT NOT NULL
      );
    `);

    this.profiles = new SqliteEntityRepository<Profile>(this.db, 'profiles', 'profiles', this.enqueueFromRepo);
    this.preferences = new SqliteEntityRepository<UserPreferences>(this.db, 'user_preferences', 'user_preferences', this.enqueueFromRepo);
    this.tasks = new SqliteEntityRepository<Task>(this.db, 'tasks', 'tasks', this.enqueueFromRepo);
    this.subtasks = new SqliteEntityRepository<Subtask>(this.db, 'subtasks', 'subtasks', this.enqueueFromRepo);
    this.goals = new SqliteEntityRepository<Goal>(this.db, 'goals', 'goals', this.enqueueFromRepo);
    this.goalProgress = new SqliteEntityRepository<GoalProgress>(this.db, 'goal_progress', 'goal_progress', this.enqueueFromRepo);
    this.habits = new SqliteEntityRepository<Habit>(this.db, 'habits', 'habits', this.enqueueFromRepo);
    this.habitCompletions = new SqliteEntityRepository<HabitCompletion>(this.db, 'habit_completions', 'habit_completions', this.enqueueFromRepo);
    this.projects = new SqliteEntityRepository<Project>(this.db, 'projects', 'projects', this.enqueueFromRepo);
    this.milestones = new SqliteEntityRepository<Milestone>(this.db, 'milestones', 'milestones', this.enqueueFromRepo);
    this.events = new SqliteEntityRepository<CalendarEvent>(this.db, 'events', 'events', this.enqueueFromRepo);
    this.recurringRules = new SqliteEntityRepository<RecurringRule>(this.db, 'recurring_rules', null, this.enqueueFromRepo);
    this.timetables = new SqliteEntityRepository<Timetable>(this.db, 'timetables', 'timetables', this.enqueueFromRepo);
    this.timetableEntries = new SqliteEntityRepository<TimetableEntry>(this.db, 'timetable_entries', 'timetable_entries', this.enqueueFromRepo);
    this.reminders = new SqliteEntityRepository<Reminder>(this.db, 'reminders', 'reminders', this.enqueueFromRepo);
    this.conversations = new SqliteEntityRepository<Conversation>(this.db, 'conversations', 'conversations', this.enqueueFromRepo);
    this.messages = new SqliteEntityRepository<AIMessage>(this.db, 'messages', 'messages', this.enqueueFromRepo);
    this.aiMemory = new SqliteEntityRepository<AIMemory>(this.db, 'ai_memory', 'ai_memory', this.enqueueFromRepo);
    this.integrations = new SqliteEntityRepository<IntegrationRecord>(this.db, 'integrations', 'integrations', this.enqueueFromRepo);

    this.initialized = true;
  }

  async listScheduleVersions(userId: string, scheduleDate?: string): Promise<ScheduleVersion[]> {
    const query = scheduleDate
      ? 'SELECT * FROM schedule_versions WHERE user_id = ? AND schedule_date = ? ORDER BY version_number DESC'
      : 'SELECT * FROM schedule_versions WHERE user_id = ? ORDER BY version_number DESC';
    const params = scheduleDate ? [userId, scheduleDate] : [userId];
    const rows = await this.db.getAllAsync<{
      id: string;
      user_id: string;
      schedule_date: string;
      version_number: number;
      reason: string;
      snapshot_json: string;
      created_at: string;
    }>(query, params);
    return rows.map((r) => ({
      ...r,
      snapshot_json: JSON.parse(r.snapshot_json),
    }));
  }

  async saveScheduleVersion(version: ScheduleVersion): Promise<void> {
    await this.db.runAsync(
      'INSERT OR REPLACE INTO schedule_versions (id, user_id, schedule_date, version_number, reason, snapshot_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        version.id,
        version.user_id,
        version.schedule_date,
        version.version_number,
        version.reason,
        JSON.stringify(version.snapshot_json),
        version.created_at,
      ]
    );
  }

  async listNotificationRecords(userId: string, reminderId?: string): Promise<NotificationRecord[]> {
    const query = reminderId
      ? 'SELECT * FROM notification_records WHERE user_id = ? AND reminder_id = ? ORDER BY observed_at DESC'
      : 'SELECT * FROM notification_records WHERE user_id = ? ORDER BY observed_at DESC';
    const params = reminderId ? [userId, reminderId] : [userId];
    const rows = await this.db.getAllAsync<{
      id: string;
      user_id: string;
      reminder_id: string;
      platform: 'android' | 'ios' | 'web';
      native_notification_id: string | null;
      state: NotificationRecord['state'];
      observed_at: string;
      metadata_json: string | null;
      created_at: string;
    }>(query, params);
    return rows.map((r) => ({
      ...r,
      metadata_json: r.metadata_json ? JSON.parse(r.metadata_json) : null,
    }));
  }

  async saveNotificationRecord(record: NotificationRecord): Promise<void> {
    await this.db.runAsync(
      'INSERT OR REPLACE INTO notification_records (id, user_id, reminder_id, platform, native_notification_id, state, observed_at, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        record.id,
        record.user_id,
        record.reminder_id,
        record.platform,
        record.native_notification_id,
        record.state,
        record.observed_at,
        record.metadata_json ? JSON.stringify(record.metadata_json) : null,
        record.created_at,
      ]
    );
  }

  async listPendingSyncOperations(userId: string): Promise<SyncOperation[]> {
    const rows = await this.db.getAllAsync<{
      id: string;
      user_id: string;
      operation_id: string;
      entity_type: SyncEntityType;
      entity_id: string;
      action: 'upsert' | 'delete';
      payload_json: string;
      base_version: number;
      device_id: string;
      status: SyncOperation['status'];
      retry_count: number;
      last_error: string | null;
      created_at: string;
      applied_at: string | null;
    }>(
      "SELECT * FROM sync_operations WHERE user_id = ? AND status IN ('pending', 'failed') ORDER BY created_at ASC",
      [userId]
    );
    return rows.map((r) => ({
      ...r,
      payload_json: JSON.parse(r.payload_json),
    }));
  }

  async enqueueSyncOperation(op: SyncOperation): Promise<void> {
    await this.db.runAsync(
      `INSERT OR IGNORE INTO sync_operations
       (operation_id, id, user_id, entity_type, entity_id, action, payload_json, base_version, device_id, status, retry_count, last_error, created_at, applied_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        op.operation_id,
        op.id,
        op.user_id,
        op.entity_type,
        op.entity_id,
        op.action,
        JSON.stringify(op.payload_json),
        op.base_version,
        op.device_id,
        op.status,
        op.retry_count,
        op.last_error,
        op.created_at,
        op.applied_at,
      ]
    );
  }

  async markSyncOperationStatus(
    operationId: string,
    status: SyncOperation['status'],
    error: string | null = null
  ): Promise<void> {
    const appliedAt = status === 'applied' ? new Date().toISOString() : null;
    const retryInc = status === 'failed' ? 1 : 0;
    await this.db.runAsync(
      'UPDATE sync_operations SET status = ?, last_error = ?, retry_count = retry_count + ?, applied_at = COALESCE(?, applied_at) WHERE operation_id = ?',
      [status, error, retryInc, appliedAt, operationId]
    );
  }

  async getSyncMetadata(userId: string): Promise<SyncMetadata> {
    const row = await this.db.getFirstAsync<{
      last_successful_sync_at: string | null;
      last_error: string | null;
    }>('SELECT last_successful_sync_at, last_error FROM sync_metadata WHERE user_id = ?', [userId]);
    const pending = await this.listPendingSyncOperations(userId);
    return {
      last_successful_sync_at: row?.last_successful_sync_at ?? null,
      pending_count: pending.length,
      last_error: row?.last_error ?? null,
    };
  }

  async setSyncMetadata(userId: string, meta: SyncMetadata): Promise<void> {
    await this.db.runAsync(
      'INSERT OR REPLACE INTO sync_metadata (user_id, last_successful_sync_at, last_error) VALUES (?, ?, ?)',
      [userId, meta.last_successful_sync_at, meta.last_error]
    );
  }

  async appendAuditLog(entry: AuditLogEntry): Promise<void> {
    await this.db.runAsync(
      'INSERT INTO audit_logs (id, user_id, actor, action, entity_type, entity_id, details_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [
        entry.id,
        entry.user_id,
        entry.actor,
        entry.action,
        entry.entity_type,
        entry.entity_id,
        entry.details_json ? JSON.stringify(entry.details_json) : null,
        entry.created_at,
      ]
    );
  }

  async listAuditLogs(userId: string, limit = 50): Promise<AuditLogEntry[]> {
    const rows = await this.db.getAllAsync<{
      id: string;
      user_id: string;
      actor: string;
      action: string;
      entity_type: string;
      entity_id: string | null;
      details_json: string | null;
      created_at: string;
    }>('SELECT * FROM audit_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT ?', [userId, limit]);
    return rows.map((r) => ({
      ...r,
      details_json: r.details_json ? JSON.parse(r.details_json) : null,
    }));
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
    await this.db.runAsync('DELETE FROM jarvis_records WHERE user_id = ?', [userId]);
    await this.db.runAsync('DELETE FROM schedule_versions WHERE user_id = ?', [userId]);
    await this.db.runAsync('DELETE FROM notification_records WHERE user_id = ?', [userId]);
    await this.db.runAsync('DELETE FROM sync_operations WHERE user_id = ?', [userId]);
    await this.db.runAsync('DELETE FROM sync_metadata WHERE user_id = ?', [userId]);
    await this.db.runAsync('DELETE FROM audit_logs WHERE user_id = ?', [userId]);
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
