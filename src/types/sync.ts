export type SyncAction = 'upsert' | 'delete';
export type SyncOpStatus = 'pending' | 'applied' | 'conflict' | 'failed';

export type SyncEntityType =
  | 'profiles'
  | 'user_preferences'
  | 'tasks'
  | 'subtasks'
  | 'goals'
  | 'goal_progress'
  | 'habits'
  | 'habit_completions'
  | 'projects'
  | 'milestones'
  | 'events'
  | 'timetables'
  | 'timetable_entries'
  | 'reminders'
  | 'conversations'
  | 'messages'
  | 'ai_memory'
  | 'integrations';

export interface SyncOperation {
  id: string;
  user_id: string;
  operation_id: string;
  entity_type: SyncEntityType;
  entity_id: string;
  action: SyncAction;
  payload_json: Record<string, unknown>;
  base_version: number;
  device_id: string;
  status: SyncOpStatus;
  retry_count: number;
  last_error: string | null;
  created_at: string;
  applied_at: string | null;
}

export interface SyncMetadata {
  last_successful_sync_at: string | null;
  pending_count: number;
  last_error: string | null;
}
