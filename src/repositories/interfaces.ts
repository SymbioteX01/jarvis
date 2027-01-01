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
  SyncEntityType,
  SyncMetadata,
  SyncOperation,
  Task,
  Timetable,
  TimetableEntry,
  UserPreferences,
} from '@/types';

export interface EntityRepository<T extends { id: string; user_id: string }> {
  getById(userId: string, id: string): Promise<T | null>;
  listByUser(userId: string): Promise<T[]>;
  upsert(item: T, recordSync?: boolean): Promise<T>;
  softDelete(userId: string, id: string, recordSync?: boolean): Promise<void>;
  bulkUpsert(items: T[], recordSync?: boolean): Promise<void>;
}

export interface AuditLogEntry {
  id: string;
  user_id: string;
  actor: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details_json: Record<string, unknown> | null;
  created_at: string;
}

export interface IDataStore {
  init(): Promise<void>;
  profiles: EntityRepository<Profile>;
  preferences: EntityRepository<UserPreferences>;
  tasks: EntityRepository<Task>;
  subtasks: EntityRepository<Subtask>;
  goals: EntityRepository<Goal>;
  goalProgress: EntityRepository<GoalProgress>;
  habits: EntityRepository<Habit>;
  habitCompletions: EntityRepository<HabitCompletion>;
  projects: EntityRepository<Project>;
  milestones: EntityRepository<Milestone>;
  events: EntityRepository<CalendarEvent>;
  recurringRules: EntityRepository<RecurringRule>;
  timetables: EntityRepository<Timetable>;
  timetableEntries: EntityRepository<TimetableEntry>;
  reminders: EntityRepository<Reminder>;
  conversations: EntityRepository<Conversation>;
  messages: EntityRepository<AIMessage>;
  aiMemory: EntityRepository<AIMemory>;
  integrations: EntityRepository<IntegrationRecord>;

  // Append-only / specialized tables
  listScheduleVersions(userId: string, scheduleDate?: string): Promise<ScheduleVersion[]>;
  saveScheduleVersion(version: ScheduleVersion): Promise<void>;

  listNotificationRecords(userId: string, reminderId?: string): Promise<NotificationRecord[]>;
  saveNotificationRecord(record: NotificationRecord): Promise<void>;

  listPendingSyncOperations(userId: string): Promise<SyncOperation[]>;
  enqueueSyncOperation(op: SyncOperation): Promise<void>;
  markSyncOperationStatus(
    operationId: string,
    status: SyncOperation['status'],
    error?: string | null
  ): Promise<void>;

  getSyncMetadata(userId: string): Promise<SyncMetadata>;
  setSyncMetadata(userId: string, meta: SyncMetadata): Promise<void>;

  appendAuditLog(entry: AuditLogEntry): Promise<void>;
  listAuditLogs(userId: string, limit?: number): Promise<AuditLogEntry[]>;

  /** Enforces strict user data isolation on export */
  exportUserData(userId: string): Promise<Record<string, unknown>>;
  /** Clears only a specific user's local data (e.g., on explicit wipe/delete) */
  clearUserData(userId: string): Promise<void>;
  /** Helper to resolve repository by SyncEntityType */
  getRepository(entityType: SyncEntityType): EntityRepository<{ id: string; user_id: string }> | null;
}
