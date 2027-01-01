import { beforeEach, describe, expect, it } from 'vitest';
import {
  createTask,
  eventsOverlap,
  findFreeSlots,
  generateDailySchedule,
  scheduleEventSafe,
} from '@/domain';
import { MemoryDataStore } from '@/repositories';

const USER_ID = '11111111-1111-4111-8111-111111111111';

describe('Scheduling Engine', () => {
  let store: MemoryDataStore;

  beforeEach(async () => {
    store = new MemoryDataStore();
    await store.init();
  });

  it('detects overlapping time intervals accurately', () => {
    expect(eventsOverlap('10:00', '11:00', '10:30', '11:30')).toBe(true);
    expect(eventsOverlap('10:00', '11:00', '11:00', '12:00')).toBe(false);
  });

  it('protects fixed commitments and suggests alternative free slots on conflict', async () => {
    const fixed = await scheduleEventSafe(store, USER_ID, {
      title: 'Data Structures Lecture',
      event_date: '2027-01-04',
      start_time: '10:00',
      end_time: '11:00',
      classification: 'fixed',
      is_protected: true,
    });
    expect(fixed.event).not.toBeNull();

    const conflicting = await scheduleEventSafe(store, USER_ID, {
      title: 'Gym',
      event_date: '2027-01-04',
      start_time: '10:30',
      end_time: '11:30',
      classification: 'flexible',
    });

    expect(conflicting.event).toBeNull();
    expect(conflicting.conflictReport.hasConflict).toBe(true);
    expect(conflicting.conflictReport.suggestedAlternatives.length).toBeGreaterThan(0);
  });

  it('auto-schedules pending tasks into free slots with break buffers and records version history', async () => {
    await scheduleEventSafe(store, USER_ID, {
      title: 'Morning Class',
      event_date: '2027-01-04',
      start_time: '09:00',
      end_time: '11:00',
      classification: 'fixed',
    });

    await createTask(store, USER_ID, {
      title: 'Solve 2 LeetCode problems',
      estimated_minutes: 60,
      priority: 'high',
      scheduled_date: '2027-01-04',
    });

    const scheduled = await generateDailySchedule(store, USER_ID, '2027-01-04');
    expect(scheduled).toHaveLength(1);

    const allEvents = await store.events.listByUser(USER_ID);
    const freeSlotsAfter = findFreeSlots(allEvents, '2027-01-04', 60);
    expect(freeSlotsAfter.length).toBeGreaterThan(0);

    const versions = await store.listScheduleVersions(USER_ID, '2027-01-04');
    expect(versions.length).toBeGreaterThanOrEqual(1);
  });
});
