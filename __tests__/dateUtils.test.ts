import { describe, expect, it } from 'vitest';
import { addDays, addMinutesToHHMM, diffMinutes, getDayOfWeekISO, getGreetingForHour, getMonthDates, getWeekDates, minutesToHHMM, parseHHMM } from '@/domain';

describe('Date & Time Utilities', () => {
  it('adds days across month boundaries', () => { expect(addDays('2027-01-31', 1)).toBe('2027-02-01'); });
  it('subtracts days across year boundaries', () => { expect(addDays('2027-01-01', -1)).toBe('2026-12-31'); });
});
