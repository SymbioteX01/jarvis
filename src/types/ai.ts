import { SyncableEntity } from './common';

export type MessageRole = 'user' | 'assistant' | 'system' | 'tool';
export type AIMode = 'cloud' | 'offline';
export type AIActionStatus = 'pending_approval' | 'approved' | 'rejected' | 'executed' | 'failed';

export type AIToolName =
  | 'create_task'
  | 'complete_task'
  | 'list_tasks'
  | 'create_reminder'
  | 'schedule_and_remind'
  | 'create_goal'
  | 'query_goals'
  | 'schedule_event'
  | 'reschedule_event'
  | 'query_schedule'
  | 'save_memory';

export interface AIToolCall {
  id: string;
  name: AIToolName;
  arguments: Record<string, unknown>;
}

export interface PendingAIAction {
  toolCall: AIToolCall;
  summary: string;
  previewLabel: string;
  previewDetail: string;
  conflicts: string[];
  requiresApproval: boolean;
}

export interface Conversation extends SyncableEntity {
  title: string;
  last_message_at: string;
}

export interface AIMessage extends SyncableEntity {
  conversation_id: string;
  role: MessageRole;
  content: string;
  mode: AIMode;
  tool_calls_json: AIToolCall[] | null;
  pending_action_json: PendingAIAction | null;
  action_status: AIActionStatus | null;
}

export type MemoryType =
  | 'preference'
  | 'commitment'
  | 'goal_context'
  | 'project_context'
  | 'deadline'
  | 'timetable_fact'
  | 'general';

export interface AIMemory extends SyncableEntity {
  memory_type: MemoryType;
  key: string;
  value_json: Record<string, unknown>;
  confidence: number;
  source: string;
}
