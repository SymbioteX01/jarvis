import { v4 as uuidv4 } from 'uuid';
import { addDays, addMinutesToHHMM, getDayOfWeekISO, toISODateString } from '@/domain/dateUtils';
import { AIToolCall } from '@/types';

export interface OfflineParseResult {
  intent:
    | 'greeting'
    | 'schedule_and_remind'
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

function cleanCommandText(text: string): string {
  return text
    .replace(/^(hey|hi|hello)?\s*jarvis[,.\s]*/i, '')
    .replace(/\b(please|kindly)\b/gi, '')
    .replace(/\b(note down|write down|remember|schedule|add|create)\s+(this thing|that|a|my|for)?\s*/gi, '')
    .replace(/\b(i wanted to have a schedule for|i want to|i need to)\s+/gi, '')
    .replace(/\b(today|tomorrow|yesterday|at\s+\d+(:\d+)?\s*(am|pm)?)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Deterministic offline NLU parser & wake-greeting handler.
 */
export function parseOfflineIntent(
  message: string,
  referenceDateStr: string = toISODateString()
): OfflineParseResult {
  const trimmed = message.trim();
  const lower = trimmed.toLowerCase();
  const extractedDate = extractDateFromText(trimmed, referenceDateStr);
  const extractedTime = extractTimeFromText(trimmed);

  // 0. Wake word / greeting ("Hi JARVIS", "Hey JARVIS", "Hello JARVIS")
  if (/^(hi|hey|hello|yo|good morning|good afternoon|good evening)?\s*jarvis[!?.]*$/i.test(lower)) {
    return {
      intent: 'greeting',
      toolCall: null,
      missingFields: [],
      clarificationPrompt: null,
      replyText: 'Hi sir. I am listening—what would you like me to note down or schedule?',
    };
  }

  // 1. Query weekly goals
  if (/(how many|show|check|what).*(goal|goals)/i.test(lower)) {
    return {
      intent: 'query_goals',
      toolCall: { id: uuidv4(), name: 'query_goals', arguments: {} },
      missingFields: [],
      clarificationPrompt: null,
      replyText: 'Checking your saved goals, sir...',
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
      replyText: `Looking up your plan for ${extractedDate ?? referenceDateStr}, sir...`,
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
        clarificationPrompt: 'Which task would you like me to mark as completed, sir?',
        replyText: 'Which task would you like me to mark as completed, sir?',
      };
    }
    return {
      intent: 'complete_task',
      toolCall: { id: uuidv4(), name: 'complete_task', arguments: { titleQuery: title } },
      missingFields: [],
      clarificationPrompt: null,
      replyText: `Marking "${title}" complete, sir...`,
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
        clarificationPrompt: `When should I move "${cleaned || 'that activity'}" to, sir?`,
        replyText: `Please specify a new day or time for "${cleaned || 'that activity'}", sir.`,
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
      replyText: `Preparing to move "${cleaned || 'session'}" to ${extractedDate ?? referenceDateStr}${extractedTime ? ` at ${extractedTime}` : ''}, sir.`,
    };
  }

  // 5. Note down / Meeting / Office Visit + Automatic Reminder Notification
  if (/\b(note down|write down|meeting|visit|office|appointment|sir)\b/i.test(lower)) {
    const targetDate = extractedDate ?? referenceDateStr;
    const targetTime = extractedTime ?? '10:00';
    const endTime = addMinutesToHHMM(targetTime, 30);
    const cleanedTitle = cleanCommandText(trimmed) || 'Meeting / Visit';
    const locationMatch = /\b(office|room\s+\w+|lab\s+\w+)\b/i.exec(trimmed);

    return {
      intent: 'schedule_and_remind',
      toolCall: {
        id: uuidv4(),
        name: 'schedule_and_remind',
        arguments: {
          title: cleanedTitle.charAt(0).toUpperCase() + cleanedTitle.slice(1),
          event_date: targetDate,
          start_time: targetTime,
          end_time: endTime,
          location: locationMatch ? locationMatch[0] : '',
          trigger_at: `${targetDate}T${targetTime}:00`,
        },
      },
      missingFields: [],
      clarificationPrompt: null,
      replyText: `Noted, sir. Scheduled "${cleanedTitle}" on ${targetDate} at ${targetTime} with a reminder notification.`,
    };
  }

  // 6. Create reminder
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
        clarificationPrompt: 'What should I remind you about, sir?',
        replyText: 'What should I remind you about, sir?',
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
      replyText: `Prepared reminder: "${title}" on ${targetDate} at ${targetTime}, sir.`,
    };
  }

  // 7. Create goal
  if (/\b(goal|target)\b/i.test(lower) && /\b(create|add|set|new)\b/i.test(lower)) {
    const title = trimmed.replace(/\b(create|add|set|new|a|my|goal|target)\b/gi, '').trim();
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
      replyText: `Prepared goal: "${title || 'New Goal'}", sir.`,
    };
  }

  // 8. Create task / daily practice / assignment / submission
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
      'I am in Offline NLU mode, sir. Say "Hi JARVIS", or ask me to note down a meeting, visit, task, or reminder with a time.',
  };
}
