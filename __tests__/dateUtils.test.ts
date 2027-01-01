import { describe, expect, it } from 'vitest';
import { addDays, addMinutesToHHMM, diffMinutes, getDayOfWeekISO, getGreetingForHour, getMonthDates, getWeekDates, minutesToHHMM, parseHHMM } from '@/domain';

describe('Date & Time Utilities', () => {
  it('adds days across month boundaries', () => { expect(addDays('2027-01-31', 1)).toBe('2027-02-01'); });
});
