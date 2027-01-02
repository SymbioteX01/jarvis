import { v4 as uuidv4 } from 'uuid';
import { addMinutesToHHMM, minutesToHHMM, parseHHMM } from '@/domain/dateUtils';
import { IDataStore } from '@/repositories';
import {
  CalendarEvent,
  CreateEventInput,
  CreateEventSchema,
  ScheduleVersion,
  Task,
  UserPreferences,
} from '@/types';

export interface TimeSlot {
  startMinutes: number;
  endMinutes: number;
  startTime: string;
  endTime: string;
}

export interface ConflictReport {
  hasConflict: boolean;
  conflictingEvents: CalendarEvent[];
  suggestedAlternatives: TimeSlot[];
}

export function eventsOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const a1 = parseHHMM(startA);
  const a2 = parseHHMM(endA);
  const b1 = parseHHMM(startB);
  const b2 = parseHHMM(endB);
  return a1 < b2 && b1 < a2;
}

export function detectConflicts(
  existingEvents: CalendarEvent[],
  candidateDate: string,
  candidateStart: string,
  candidateEnd: string,
  ignoreEventId?: string
): CalendarEvent[] {
  return existingEvents.filter(
    (ev) =>
      ev.event_date === candidateDate &&
      ev.id !== ignoreEventId &&
      eventsOverlap(ev.start_time, ev.end_time, candidateStart, candidateEnd)
  );
}

/**
 * Finds free time slots on a given date respecting wake/sleep hours,
 * existing events, and a mandatory break buffer between blocks.
 */
export function findFreeSlots(
  existingEvents: CalendarEvent[],
  dateStr: string,
  durationMinutes: number,
  prefs?: Pick<UserPreferences, 'wake_time' | 'sleep_time'>,
  bufferMinutes = 15
): TimeSlot[] {
  const dayStart = prefs ? parseHHMM(prefs.wake_time) : 7 * 60;
  const dayEnd = prefs ? parseHHMM(prefs.sleep_time) : 22 * 60;

  const dayEvents = existingEvents
    .filter((e) => e.event_date === dateStr)
    .map((e) => ({
      start: Math.max(dayStart, parseHHMM(e.start_time) - bufferMinutes),
      end: Math.min(dayEnd, parseHHMM(e.end_time) + bufferMinutes),
    }))
    .sort((a, b) => a.start - b.start);

  const slots: TimeSlot[] = [];
  let cursor = dayStart;

  for (const block of dayEvents) {
    if (block.start - cursor >= durationMinutes) {
      slots.push({
        startMinutes: cursor,
        endMinutes: cursor + durationMinutes,
        startTime: minutesToHHMM(cursor),
        endTime: minutesToHHMM(cursor + durationMinutes),
      });
    }
    cursor = Math.max(cursor, block.end);
  }

  if (dayEnd - cursor >= durationMinutes) {
    slots.push({
      startMinutes: cursor,
      endMinutes: cursor + durationMinutes,
      startTime: minutesToHHMM(cursor),
      endTime: minutesToHHMM(cursor + durationMinutes),
    });
  }

  return slots;
}

export async function checkEventConflicts(
  store: IDataStore,
  userId: string,
  dateStr: string,
  startTime: string,
  endTime: string,
  prefs?: Pick<UserPreferences, 'wake_time' | 'sleep_time'>,
  ignoreEventId?: string
): Promise<ConflictReport> {
  const allEvents = await store.events.listByUser(userId);
  const conflicting = detectConflicts(allEvents, dateStr, startTime, endTime, ignoreEventId);
  const duration = Math.max(15, parseHHMM(endTime) - parseHHMM(startTime));
  const suggestedAlternatives =
    conflicting.length > 0 ? findFreeSlots(allEvents, dateStr, duration, prefs).slice(0, 3) : [];

  return {
    hasConflict: conflicting.length > 0,
    conflictingEvents: conflicting,
    suggestedAlternatives,
  };
}

export async function saveScheduleSnapshot(
  store: IDataStore,
  userId: string,
  dateStr: string,
  reason: string
): Promise<ScheduleVersion> {
  const allEvents = await store.events.listByUser(userId);
  const dayEvents = allEvents
    .filter((e) => e.event_date === dateStr)
    .sort((a, b) => a.start_time.localeCompare(b.start_time));
  const existingVersions = await store.listScheduleVersions(userId, dateStr);
  const nextNumber = (existingVersions[0]?.version_number ?? 0) + 1;

  const version: ScheduleVersion = {
    id: uuidv4(),
    user_id: userId,
    schedule_date: dateStr,
    version_number: nextNumber,
    reason,
    snapshot_json: dayEvents,
    created_at: new Date().toISOString(),
  };
  await store.saveScheduleVersion(version);
  return version;
}

export async function scheduleEventSafe(
  store: IDataStore,
  userId: string,
  input: CreateEventInput,
  options: { allowOverwriteFlexible?: boolean; prefs?: UserPreferences } = {}
): Promise<{ event: CalendarEvent | null; conflictReport: ConflictReport }> {
  const parsed = CreateEventSchema.parse(input);
  if (parseHHMM(parsed.end_time) <= parseHHMM(parsed.start_time)) {
    throw new Error('End time must be after start time.');
  }

  const conflictReport = await checkEventConflicts(
    store,
    userId,
    parsed.event_date,
    parsed.start_time,
    parsed.end_time,
    options.prefs
  );

  if (conflictReport.hasConflict) {
    const hasProtected = conflictReport.conflictingEvents.some(
      (e) => e.is_protected || e.classification === 'fixed'
    );
    if (hasProtected || !options.allowOverwriteFlexible) {
      return { event: null, conflictReport };
    }
  }

  await saveScheduleSnapshot(store, userId, parsed.event_date, `Before adding "${parsed.title}"`);
  const now = new Date().toISOString();
  const created = await store.events.upsert({
    id: uuidv4(),
    user_id: userId,
    title: parsed.title.trim(),
    description: parsed.description.trim(),
    classification: parsed.classification,
    event_date: parsed.event_date,
    start_time: parsed.start_time,
    end_time: parsed.end_time,
    location: parsed.location.trim(),
    source_type: 'manual',
    source_id: null,
    recurring_rule_id: null,
    is_protected: parsed.is_protected || parsed.classification === 'fixed',
    is_completed: false,
    xp_reward: 30,
    version: 1,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  });

  return { event: created, conflictReport };
}

/**
 * Auto-schedules unscheduled pending tasks into free slots for a target date,
 * leaving breathing room (never filling every minute) and protecting fixed blocks.
 */
export async function generateDailySchedule(
  store: IDataStore,
  userId: string,
  dateStr: string,
  prefs?: UserPreferences
): Promise<CalendarEvent[]> {
  const allEvents = await store.events.listByUser(userId);
  const allTasks = await store.tasks.listByUser(userId);

  const pendingTasks = allTasks
    .filter(
      (t) =>
        (t.status === 'pending' || t.status === 'rescheduled') &&
        (!t.scheduled_date || t.scheduled_date === dateStr)
    )
    .sort((a, b) => {
      const rank = { urgent: 0, high: 1, medium: 2, low: 3 };
      return rank[a.priority] - rank[b.priority];
    });

  // Cap auto-scheduled blocks to leave personal breathing room
  const maxAutoBlocks = 4;
  const scheduled: CalendarEvent[] = [];
  let workingEvents = [...allEvents];

  await saveScheduleSnapshot(store, userId, dateStr, 'Auto-generated daily schedule');

  for (const task of pendingTasks) {
    if (scheduled.length >= maxAutoBlocks) break;
    const alreadyScheduled = workingEvents.some((e) => e.source_id === task.id && e.event_date === dateStr);
    if (alreadyScheduled) continue;

    const slots = findFreeSlots(workingEvents, dateStr, task.estimated_minutes, prefs, 15);
    if (slots.length === 0) continue;

    const chosen = slots[0];
    const now = new Date().toISOString();
    const ev: CalendarEvent = {
      id: uuidv4(),
      user_id: userId,
      title: task.title,
      description: task.description,
      classification: task.deadline ? 'deadline' : 'flexible',
      event_date: dateStr,
      start_time: chosen.startTime,
      end_time: addMinutesToHHMM(chosen.startTime, task.estimated_minutes),
      location: '',
      source_type: 'scheduler',
      source_id: task.id,
      recurring_rule_id: null,
      is_protected: false,
      is_completed: false,
      xp_reward: task.xp_reward,
      version: 1,
      deleted_at: null,
      created_at: now,
      updated_at: now,
    };

    const saved = await store.events.upsert(ev);
    workingEvents.push(saved);
    scheduled.push(saved);
  }

  return scheduled;
}

export async function toggleEventCompletion(
  store: IDataStore,
  userId: string,
  eventId: string
): Promise<CalendarEvent> {
  const existing = await store.events.getById(userId, eventId);
  if (!existing) throw new Error('Event not found.');

  const now = new Date().toISOString();
  const nextCompleted = !existing.is_completed;
  const updated = await store.events.upsert({
    ...existing,
    is_completed: nextCompleted,
    updated_at: now,
    version: existing.version + 1,
  });

  // Update XP on profile
  const profile = await store.profiles.getById(userId, userId);
  if (profile) {
    const xpDelta = nextCompleted ? existing.xp_reward : -existing.xp_reward;
    const newXp = Math.max(0, profile.xp + xpDelta);
    await store.profiles.upsert({
      ...profile,
      xp: newXp,
      level: Math.max(1, Math.floor(newXp / 1000) + 1),
      coins: Math.max(0, profile.coins + (nextCompleted ? 10 : -10)),
      updated_at: now,
      version: profile.version + 1,
    });
  }

  return updated;
}
