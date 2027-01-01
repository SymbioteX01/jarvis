import { describe, expect, it } from 'vitest';
import { completeReminder, createAndScheduleReminder, isWithinQuietHours, snoozeReminder } from '@/notifications/notificationEngine';
import { MemoryDataStore } from '@/repositories';

const UID = '11111111-1111-4111-8111-111111111111';

describe('Reminder Engine', () => {
  it('detects overnight quiet hours', () => { const prefs = { quiet_hours_start: '23:00', quiet_hours_end: '06:30' }; expect(isWithinQuietHours(new Date('2027-01-01T23:30:00'), prefs)).toBe(true); expect(isWithinQuietHours(new Date('2027-01-01T12:00:00'), prefs)).toBe(false); });
});
