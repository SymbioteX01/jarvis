import { v4 as uuidv4 } from 'uuid';
import { addMinutesToHHMM, toISODateString } from '@/domain/dateUtils';
import { createGoal, getGoalPercentage } from '@/domain/goals/goalEngine';
import { checkEventConflicts, scheduleEventSafe } from '@/domain/scheduling/schedulingEngine';
import { completeTask, createTask } from '@/domain/tasks/taskEngine';
import { createAndScheduleReminder } from '@/notifications/notificationEngine';
import { IDataStore } from '@/repositories';
import { getSupabaseClient } from '@/services/supabaseClient';
import { AIMessage, AIToolCall, PendingAIAction } from '@/types';
import { parseOfflineIntent } from './offlineNlu';

export interface ProcessMessageOptions {
  userId: string;
  conversationId: string;
  userText: string;
  isOnline: boolean;
  requireApproval?: boolean;
  referenceDateStr?: string;
}

export interface ProcessMessageResult {
  userMessage: AIMessage;
  assistantMessage: AIMessage;
  executedSummary: string | null;
}

async function callCloudAssistant(
  userText: string,
  context: Record<string, unknown>
): Promise<{ reply: string; toolCalls?: AIToolCall[] } | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client.functions.invoke('ai-assistant', {
      body: { message: userText, context },
    });
    if (error || !data) return null;
    return data as { reply: string; toolCalls?: AIToolCall[] };
  } catch {
    return null;
  }
}

export async function buildPendingAction(
  store: IDataStore,
  userId: string,
  toolCall: AIToolCall,
  requireApproval: boolean
): Promise<PendingAIAction> {
  const args = toolCall.arguments;
  let previewLabel: string = toolCall.name;
  let previewDetail = '';
  let conflicts: string[] = [];

  if (toolCall.name === 'create_task') {
    previewLabel = String(args.title ?? 'New Task');
    const d = args.scheduled_date ? String(args.scheduled_date) : 'Unscheduled';
    const t = args.scheduled_time ? ` at ${String(args.scheduled_time)}` : '';
    previewDetail = `${d}${t}${args.recurrence_rule ? ` (${String(args.recurrence_rule)})` : ''}`;
    if (args.scheduled_date && args.scheduled_time) {
      const report = await checkEventConflicts(
        store,
        userId,
        String(args.scheduled_date),
        String(args.scheduled_time),
        addMinutesToHHMM(String(args.scheduled_time), 60)
      );
      conflicts = report.conflictingEvents.map((e) => `${e.title} (${e.start_time}-${e.end_time})`);
    }
  } else if (toolCall.name === 'create_reminder') {
    previewLabel = String(args.title ?? 'Reminder');
    previewDetail = `Trigger: ${String(args.trigger_at ?? '')}`;
  } else if (toolCall.name === 'schedule_and_remind') {
    previewLabel = String(args.title ?? 'Meeting / Visit');
    previewDetail = `${String(args.event_date ?? '')} at ${String(args.start_time ?? '')} + Reminder`;
  } else if (toolCall.name === 'reschedule_event') {
    previewLabel = `Move "${String(args.titleQuery ?? 'activity')}"`;
    previewDetail = `${String(args.newDate ?? '')}${args.newTime ? ` at ${String(args.newTime)}` : ''}`;
  } else if (toolCall.name === 'create_goal') {
    previewLabel = String(args.title ?? 'New Goal');
    previewDetail = `${String(args.goal_type ?? 'weekly')} goal`;
  }

  return {
    toolCall,
    summary: `${previewLabel} — ${previewDetail}`,
    previewLabel,
    previewDetail,
    conflicts,
    requiresApproval:
      requireApproval &&
      [
        'create_task',
        'create_reminder',
        'schedule_and_remind',
        'reschedule_event',
        'schedule_event',
        'create_goal',
      ].includes(toolCall.name),
  };
}

/**
 * Executes an approved AI tool call against the local repository and verifies the saved result.
 */
export async function executeAIToolCall(
  store: IDataStore,
  userId: string,
  toolCall: AIToolCall
): Promise<string> {
  const args = toolCall.arguments;
  const now = new Date().toISOString();

  switch (toolCall.name) {
    case 'create_task': {
      const saved = await createTask(store, userId, {
        title: String(args.title ?? 'Untitled task'),
        scheduled_date: (args.scheduled_date as string | null) ?? null,
        scheduled_time: (args.scheduled_time as string | null) ?? null,
        recurrence_rule: (args.recurrence_rule as string | null) ?? null,
        priority: (args.priority as 'low' | 'medium' | 'high' | 'urgent') ?? 'medium',
      });
      const verified = await store.tasks.getById(userId, saved.id);
      if (!verified) throw new Error('Task verification failed after write.');
      return `Saved task "${verified.title}"${verified.scheduled_date ? ` for ${verified.scheduled_date}` : ''}.`;
    }

    case 'complete_task': {
      const query = String(args.titleQuery ?? '').toLowerCase();
      const tasks = await store.tasks.listByUser(userId);
      const match = tasks.find(
        (t) => t.status !== 'completed' && t.title.toLowerCase().includes(query)
      );
      if (!match) return `No pending task matching "${String(args.titleQuery ?? '')}" was found.`;
      const res = await completeTask(store, userId, match.id);
      return `Completed "${res.task.title}" (+${res.task.xp_reward} XP).`;
    }

    case 'create_reminder': {
      const rem = await createAndScheduleReminder(store, userId, {
        title: String(args.title ?? 'Reminder'),
        body: 'JARVIS scheduled reminder',
        reminder_type: 'custom',
        trigger_at: String(args.trigger_at ?? now),
        lead_minutes: 0,
      });
      const verified = await store.reminders.getById(userId, rem.id);
      if (!verified) throw new Error('Reminder verification failed.');
      return `Saved reminder "${verified.title}" for ${verified.trigger_at}, sir.`;
    }

    case 'schedule_and_remind': {
      const eventDate = String(args.event_date ?? toISODateString());
      const startTime = String(args.start_time ?? '09:00');
      const endTime = String(args.end_time ?? addMinutesToHHMM(startTime, 45));
      const title = String(args.title ?? 'Scheduled Task');
      const recurrence = (args.recurrence_rule as string | null) ?? null;

      await createTask(store, userId, {
        title,
        scheduled_date: eventDate,
        scheduled_time: startTime,
        recurrence_rule: recurrence,
        reminder_minutes_before: 10,
        priority: 'high',
      });

      const res = await scheduleEventSafe(store, userId, {
        title,
        event_date: eventDate,
        start_time: startTime,
        end_time: endTime,
        location: String(args.location ?? ''),
        classification: recurrence ? 'recurring' : 'flexible',
      });

      await createAndScheduleReminder(store, userId, {
        title,
        body: `Scheduled for ${eventDate} at ${startTime}${args.location ? ` (${String(args.location)})` : ''}`,
        reminder_type: 'event',
        entity_id: res.event?.id ?? null,
        trigger_at: String(args.trigger_at ?? `${eventDate}T${startTime}:00`),
        lead_minutes: 10,
      });

      return `Noted "${title}" for ${eventDate} at ${startTime} and turned on your reminder notification, sir.`;
    }

    case 'create_goal': {
      const goal = await createGoal(store, userId, {
        title: String(args.title ?? 'New Goal'),
        goal_type: (args.goal_type as 'daily' | 'weekly' | 'monthly') ?? 'weekly',
        target_value: Number(args.target_value ?? 1),
      });
      return `Saved ${goal.goal_type} goal "${goal.title}".`;
    }

    case 'reschedule_event': {
      const query = String(args.titleQuery ?? '').toLowerCase();
      const newDate = String(args.newDate ?? toISODateString());
      const newTime = (args.newTime as string | null) ?? null;
      const events = await store.events.listByUser(userId);
      const ev = events.find((e) => e.title.toLowerCase().includes(query));
      if (ev) {
        if (ev.is_protected) {
          return `"${ev.title}" is a protected fixed commitment. Edit it from Timetable if needed.`;
        }
        const start = newTime ?? ev.start_time;
        const end = newTime ? addMinutesToHHMM(newTime, 60) : ev.end_time;
        await store.events.upsert({
          ...ev,
          event_date: newDate,
          start_time: start,
          end_time: end,
          updated_at: now,
          version: ev.version + 1,
        });
        return `Moved "${ev.title}" to ${newDate} at ${start}.`;
      }
      const tasks = await store.tasks.listByUser(userId);
      const task = tasks.find((t) => t.title.toLowerCase().includes(query));
      if (task) {
        await store.tasks.upsert({
          ...task,
          scheduled_date: newDate,
          scheduled_time: newTime ?? task.scheduled_time,
          status: 'rescheduled',
          updated_at: now,
          version: task.version + 1,
        });
        return `Moved task "${task.title}" to ${newDate}${newTime ? ` at ${newTime}` : ''}.`;
      }
      return `Could not find an event or task matching "${String(args.titleQuery ?? '')}".`;
    }

    case 'query_schedule': {
      const targetDate = String(args.date ?? toISODateString());
      const [events, tasks] = await Promise.all([
        store.events.listByUser(userId),
        store.tasks.listByUser(userId),
      ]);
      const dayEvents = events
        .filter((e) => e.event_date === targetDate)
        .sort((a, b) => a.start_time.localeCompare(b.start_time));
      const dayTasks = tasks.filter(
        (t) => t.scheduled_date === targetDate && t.status !== 'completed'
      );
      if (dayEvents.length === 0 && dayTasks.length === 0) {
        return `Your schedule for ${targetDate} is currently clear.`;
      }
      const evLines = dayEvents.map((e) => `• ${e.start_time}-${e.end_time} ${e.title}`);
      const taskLines = dayTasks.map((t) => `• [Task] ${t.title}`);
      return `Plan for ${targetDate}:\n${[...evLines, ...taskLines].join('\n')}`;
    }

    case 'query_goals': {
      const goals = await store.goals.listByUser(userId);
      if (goals.length === 0) return 'You have no saved goals yet.';
      const completed = goals.filter((g) => g.is_completed).length;
      const lines = goals.map((g) => `• ${g.title}: ${getGoalPercentage(g)}%`);
      return `${completed} of ${goals.length} goals completed:\n${lines.join('\n')}`;
    }

    case 'schedule_event': {
      const res = await scheduleEventSafe(store, userId, {
        title: String(args.title ?? 'Session'),
        event_date: String(args.event_date ?? toISODateString()),
        start_time: String(args.start_time ?? '16:00'),
        end_time: String(args.end_time ?? '17:00'),
        classification: 'flexible',
      });
      if (!res.event) {
        return `Conflict detected with ${res.conflictReport.conflictingEvents.map((e) => e.title).join(', ')}.`;
      }
      return `Scheduled "${res.event.title}" on ${res.event.event_date} at ${res.event.start_time}.`;
    }

    default:
      return 'Action completed.';
  }
}

export async function processUserMessage(
  store: IDataStore,
  opts: ProcessMessageOptions
): Promise<ProcessMessageResult> {
  const now = new Date().toISOString();
  const mode = opts.isOnline ? 'cloud' : 'offline';

  const userMessage: AIMessage = await store.messages.upsert({
    id: uuidv4(),
    user_id: opts.userId,
    conversation_id: opts.conversationId,
    role: 'user',
    content: opts.userText.trim(),
    mode,
    tool_calls_json: null,
    pending_action_json: null,
    action_status: null,
    version: 1,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  });

  // Load structured memory for cloud context
  const memories = await store.aiMemory.listByUser(opts.userId);
  let replyText = '';
  let toolCall: AIToolCall | null = null;
  let actualMode: 'cloud' | 'offline' = 'offline';

  if (opts.isOnline) {
    const cloud = await callCloudAssistant(opts.userText, {
      memories: memories.map((m) => ({ type: m.memory_type, key: m.key, value: m.value_json })),
      date: opts.referenceDateStr ?? toISODateString(),
    });
    if (cloud) {
      actualMode = 'cloud';
      replyText = cloud.reply;
      toolCall = cloud.toolCalls?.[0] ?? null;
    }
  }

  // Deterministic offline NLU fallback when offline or when cloud edge function is not deployed
  if (!toolCall && !replyText) {
    actualMode = 'offline';
    const parsed = parseOfflineIntent(opts.userText, opts.referenceDateStr ?? toISODateString());
    replyText = parsed.replyText;
    toolCall = parsed.toolCall;
  }

  let pendingAction: PendingAIAction | null = null;
  let actionStatus: AIMessage['action_status'] = null;
  let executedSummary: string | null = null;

  if (toolCall) {
    pendingAction = await buildPendingAction(
      store,
      opts.userId,
      toolCall,
      opts.requireApproval ?? true
    );
    if (pendingAction.requiresApproval) {
      actionStatus = 'pending_approval';
    } else {
      executedSummary = await executeAIToolCall(store, opts.userId, toolCall);
      replyText = executedSummary;
      actionStatus = 'executed';
    }
  }

  const assistantNow = new Date().toISOString();
  const assistantMessage: AIMessage = await store.messages.upsert({
    id: uuidv4(),
    user_id: opts.userId,
    conversation_id: opts.conversationId,
    role: 'assistant',
    content: replyText,
    mode: actualMode,
    tool_calls_json: toolCall ? [toolCall] : null,
    pending_action_json: pendingAction,
    action_status: actionStatus,
    version: 1,
    deleted_at: null,
    created_at: assistantNow,
    updated_at: assistantNow,
  });

  return { userMessage, assistantMessage, executedSummary };
}

export async function approvePendingAction(
  store: IDataStore,
  userId: string,
  messageId: string
): Promise<AIMessage> {
  const msg = await store.messages.getById(userId, messageId);
  if (!msg || !msg.pending_action_json) {
    throw new Error('Pending action not found.');
  }
  const resultText = await executeAIToolCall(store, userId, msg.pending_action_json.toolCall);
  const now = new Date().toISOString();
  return store.messages.upsert({
    ...msg,
    content: resultText,
    action_status: 'executed',
    updated_at: now,
    version: msg.version + 1,
  });
}

export async function rejectPendingAction(
  store: IDataStore,
  userId: string,
  messageId: string
): Promise<AIMessage> {
  const msg = await store.messages.getById(userId, messageId);
  if (!msg) throw new Error('Message not found.');
  const now = new Date().toISOString();
  return store.messages.upsert({
    ...msg,
    content: 'Cancelled — no changes were saved.',
    action_status: 'rejected',
    updated_at: now,
    version: msg.version + 1,
  });
}
