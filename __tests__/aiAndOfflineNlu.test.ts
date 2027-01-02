import { describe, expect, it } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import {
  approvePendingAction,
  extractDateFromText,
  extractKeywordsTitle,
  extractTimeFromText,
  parseOfflineIntent,
  processUserMessage,
} from '@/ai';
import { MemoryDataStore } from '@/repositories';

const USER_ID = '11111111-1111-4111-8111-111111111111';

describe('Offline NLU & AI Tool Calling', () => {
  it('extracts relative dates, weekdays, and 12h/24h times', () => {
    expect(extractDateFromText('Tomorrow I have an assignment', '2027-01-04')).toBe('2027-01-05');
    expect(extractDateFromText('Move session to Sunday', '2027-01-04')).toBe('2027-01-10');
    expect(extractTimeFromText('Move gym to 7 pm')).toBe('19:00');
    expect(extractTimeFromText('Class ends at 4 PM')).toBe('16:00');
  });

  it('extracts clean deduplicated keywords from natural requests', () => {
    expect(
      extractKeywordsTitle(
        'Hi JARVIS, I want to complete my math homework till tomorrow, so schedule my math homework'
      )
    ).toBe('Math Homework');
  });

  it('parses offline intents and requires approval when configured', async () => {
    const store = new MemoryDataStore();
    await store.init();
    const convId = uuidv4();

    const res = await processUserMessage(store, {
      userId: USER_ID,
      conversationId: convId,
      userText: 'Create a daily DSA practice session',
      isOnline: false,
      requireApproval: true,
      referenceDateStr: '2027-01-04',
    });

    expect(res.assistantMessage.mode).toBe('offline');
    expect(res.assistantMessage.action_status).toBe('pending_approval');
    expect(await store.tasks.listByUser(USER_ID)).toHaveLength(0);

    const approved = await approvePendingAction(store, USER_ID, res.assistantMessage.id);
    expect(approved.action_status).toBe('executed');

    const tasks = await store.tasks.listByUser(USER_ID);
    expect(tasks).toHaveLength(1);
    expect(tasks[0].recurrence_rule).toBe('daily');
  });

  it('recognizes reminder and goal queries offline', () => {
    const rem = parseOfflineIntent('Remind me about the hackathon registration deadline tomorrow at 5 pm', '2027-01-04');
    expect(rem.intent).toBe('schedule_and_remind');
    expect(rem.toolCall?.arguments.trigger_at).toBe('2027-01-05T17:00:00');

    const goals = parseOfflineIntent('How many of my weekly goals have I completed?', '2027-01-04');
    expect(goals.intent).toBe('query_goals');
  });

  it('responds "Hi sir" to "Hi JARVIS" and auto-schedules Math Homework + reminder for tomorrow', async () => {
    const greet = parseOfflineIntent('Hi JARVIS', '2027-01-04');
    expect(greet.intent).toBe('greeting');
    expect(greet.replyText.toLowerCase()).toContain('hi sir');

    const store = new MemoryDataStore();
    await store.init();
    const convId = uuidv4();

    const res = await processUserMessage(store, {
      userId: USER_ID,
      conversationId: convId,
      userText: 'Hi JARVIS, I want to complete my math homework till tomorrow, so schedule my math homework',
      isOnline: false,
      requireApproval: false,
      referenceDateStr: '2027-01-04',
    });

    expect(res.assistantMessage.action_status).toBe('executed');
    const tasks = await store.tasks.listByUser(USER_ID);
    expect(tasks).toHaveLength(1);
    expect(tasks[0].title).toBe('Math Homework');
    expect(tasks[0].scheduled_date).toBe('2027-01-05');
    expect(await store.events.listByUser(USER_ID)).toHaveLength(1);
    expect(await store.reminders.listByUser(USER_ID)).toHaveLength(1);
  });
});
