import { v4 as uuidv4 } from 'uuid';
import { addDays, getDayOfWeekISO, toISODateString } from '@/domain/dateUtils';
import { AIToolCall } from '@/types';

export interface OfflineParseResult {
  intent:
    | 'create_task'
    | 'complete_task'
    | 'list_tasks'
    | 'create_reminder'
    | 'query_schedule'
    | 'query_goals'
    | 'reschedule_event'
    | 'create_goal'
    | 'unknown';
  toolCall: AIToolCall | null;
  missingFields: string[];
  clarificationPrompt: string | null;
  replyText: string;
}

const WEEKDAY_NAMES: Record<string, number> = {
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
  sunday: 7,
};

export function extractDateFromText(text: string, referenceDateStr: string = toISODateString()): string | null {
  const lower = text.toLowerCase();
  if (/\btoday\b/.test(lower)) return referenceDateStr;
  if (/\btomorrow\b/.test(lower)) return addDays(referenceDateStr, 1);
  if (/\byesterday\b/.test(lower)) return addDays(referenceDateStr, -1);

  const isoMatch = /\b(\d{4}-\d{2}-\d{2})\b/.exec(lower);
  if (isoMatch) return isoMatch[1];

  const refDow = getDayOfWeekISO(referenceDateStr);
  for (const [name, targetDow] of Object.entries(WEEKDAY_NAMES)) {
    if (new RegExp(`\\b${name}\\b`).test(lower)) {
      let diff = targetDow - refDow;
      if (diff <= 0) diff += 7;
      return addDays(referenceDateStr, diff);
    }
  }
  return null;
}

export function extractTimeFromText(text: string): string | null {
  // Matches "7 pm", "7:30 pm", "19:00", "at 4 PM"
  const m12 = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i.exec(text);
  if (m12) {
    let h = Number(m12[1]);
    const min = Number(m12[2] ?? '0');
    const ampm = m12[3].toLowerCase();
    if (ampm === 'pm' && h < 12) h += 12;
    if (ampm === 'am' && h === 12) h = 0;
    if (h >= 0 && h <= 23 && min >= 0 && min <= 59) {
      return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    }
  }

  const m24 = /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(text);
  if (m24) {
    return `${String(Number(m24[1])).padStart(2, '0')}:${m24[2]}`;
  }
  return null;
}

/**
 * Deterministic offline NLU parser.
 * Never claims cloud AI availability; handles core task, reminder, goal, and schedule intents locally.
 */
export function parseOfflineIntent(
  message: string,
  referenceDateStr: string = toISODateString()
): OfflineParseResult {
  const trimmed = message.trim();
  const lower = trimmed.toLowerCase();
  const extractedDate = extractDateFromText(trimmed, referenceDateStr);
  const extractedTime = extractTimeFromText(trimmed);

  // 1. Query weekly goals
  if (/(how many|show|check|what).*(goal|goals)/i.test(lower)) {
    return {
      intent: 'query_goals',
      toolCall: {
        id: uuidv4(),
        name: 'query_goals',
        arguments: {},
      },
      missingFields: [],
      clarificationPrompt: null,
      replyText: 'Checking your saved goals locally...',
    };
  }

  // 2. Query today's schedule / pending tasks
  if (/(show|what).*(today|schedule|plan|complete today|due)/i.test(lower)) {
    return {
      intent: 'query_schedule',
      toolCall: {
        id: uuidv4(),
        name: 'query_schedule',
        arguments: { date: extractedDate ?? referenceDateStr },
      },
      missingFields: [],
      clarificationPrompt: null,
      replyText: `Looking up your plan for ${extractedDate ?? referenceDateStr}...`,
    };
  }

  // 3. Complete a task
  if (/^(complete|finish|done|mark done)\b/i.test(lower)) {
    const title = trimmed.replace(/^(complete|finish|done|mark done)\s+/i, '').trim();
    if (!title) {
      return {
        intent: 'complete_task',
        toolCall: null,
        missingFields: ['title'],
        clarificationPrompt: 'Which task would you like me to mark as completed?',
        replyText: 'Which task would you like me to mark as completed?',
      };
    }
    return {
      intent: 'complete_task',
      toolCall: {
        id: uuidv4(),
        name: 'complete_task',
        arguments: { titleQuery: title },
      },
      missingFields: [],
      clarificationPrompt: null,
      replyText: `Looking for "${title}" to mark complete...`,
    };
  }

  // 4. Reschedule / Move event or session
  if (/^(move|reschedule|shift)\b/i.test(lower)) {
    const cleaned = trimmed
      .replace(/^(move|reschedule|shift)\s+(my\s+)?/i, '')
      .replace(/\bto\s+.+$/i, '')
      .trim();
    if (!extractedDate && !extractedTime) {
      return {
        intent: 'reschedule_event',
        toolCall: null,
        missingFields: ['date_or_time'],
        clarificationPrompt: `When should I move "${cleaned || 'that activity'}" to?`,
        replyText: `Please specify a new day or time for "${cleaned || 'that activity'}".`,
      };
    }
    return {
      intent: 'reschedule_event',
      toolCall: {
        id: uuidv4(),
        name: 'reschedule_event',
        arguments: {
          titleQuery: cleaned || 'session',
          newDate: extractedDate ?? referenceDateStr,
          newTime: extractedTime,
        },
      },
      missingFields: [],
      clarificationPrompt: null,
      replyText: `Preparing to move "${cleaned || 'session'}" to ${extractedDate ?? referenceDateStr}${extractedTime ? ` at ${extractedTime}` : ''}.`,
    };
  }

  // 5. Create reminder
  if (/\b(remind me|reminder)\b/i.test(lower)) {
    const title = trimmed
      .replace(/.*?\bremind me\s+(to|about)?\s*/i, '')
      .replace(/\b(today|tomorrow|at\s+\d+(:\d+)?\s*(am|pm)?)\b/gi, '')
      .trim();
    if (!title) {
      return {
        intent: 'create_reminder',
        toolCall: null,
        missingFields: ['title'],
        clarificationPrompt: 'What should I remind you about?',
        replyText: 'What should I remind you about?',
      };
    }
    const targetDate = extractedDate ?? referenceDateStr;
    const targetTime = extractedTime ?? '09:00';
    return {
      intent: 'create_reminder',
      toolCall: {
        id: uuidv4(),
        name: 'create_reminder',
        arguments: {
          title,
          trigger_at: `${targetDate}T${targetTime}:00`,
        },
      },
      missingFields: [],
      clarificationPrompt: null,
      replyText: `Prepared reminder: "${title}" on ${targetDate} at ${targetTime}.`,
    };
  }

  // 6. Create goal
  if (/\b(goal|target)\b/i.test(lower) && /\b(create|add|set|new)\b/i.test(lower)) {
    const title = trimmed
      .replace(/\b(create|add|set|new|a|my|goal|target)\b/gi, '')
      .trim();
    return {
      intent: 'create_goal',
      toolCall: {
        id: uuidv4(),
        name: 'create_goal',
        arguments: {
          title: title || 'New Goal',
          goal_type: /\bdaily\b/i.test(lower) ? 'daily' : /\bmonthly\b/i.test(lower) ? 'monthly' : 'weekly',
          target_value: 1,
        },
      },
      missingFields: [],
      clarificationPrompt: null,
      replyText: `Prepared goal: "${title || 'New Goal'}".`,
    };
  }

  // 7. Create task / daily practice / assignment / submission
  if (
    /\b(create|add|schedule|practice|assignment|submission|study|task|solve|leetcode|dsa)\b/i.test(lower)
  ) {
    const recurrence = /\bdaily\b/i.test(lower)
      ? 'daily'
      : /\bweekly\b/i.test(lower)
      ? 'weekly'
      : null;
    const priority = /\b(urgent|asap|submission|exam|deadline)\b/i.test(lower) ? 'high' : 'medium';
    const title = trimmed
      .replace(/^(please\s+)?(create|add|schedule)\s+(a\s+)?/i, '')
      .replace(/\b(today|tomorrow)\b/gi, '')
      .trim();

    return {
      intent: 'create_task',
      toolCall: {
        id: uuidv4(),
        name: 'create_task',
        arguments: {
          title: title || trimmed,
          scheduled_date: extractedDate ?? referenceDateStr,
          scheduled_time: extractedTime,
          recurrence_rule: recurrence,
          priority,
        },
      },
      missingFields: [],
      clarificationPrompt: null,
      replyText: `Prepared task: "${title || trimmed}" for ${extractedDate ?? referenceDateStr}.`,
    };
  }

  return {
    intent: 'unknown',
    toolCall: null,
    missingFields: [],
    clarificationPrompt: null,
    replyText:
      'I am currently in Offline NLU mode. I can create tasks, set reminders, complete tasks, reschedule sessions, and check today’s schedule or goals. Complex open-ended planning requires an internet connection.',
  };
}
