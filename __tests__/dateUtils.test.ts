import { describe, expect, it } from 'vitest';
import { addDays, addMinutesToHHMM, diffMinutes, getDayOfWeekISO, getGreetingForHour, getMonthDates, getWeekDates, minutesToHHMM, parseHHMM } from '@/domain';

describe('Date & Time Utilities', () => {
  it('adds days across month boundaries', () => { expect(addDays('2027-01-31', 1)).toBe('2027-02-01'); });
  it('subtracts days across year boundaries', () => { expect(addDays('2027-01-01', -1)).toBe('2026-12-31'); });
  it('computes ISO day of week', () => { expect(getDayOfWeekISO('2027-01-04')).toBe(1); expect(getDayOfWeekISO('2027-01-10')).toBe(7); });
  it('parses HH:MM to minutes', () => { expect(parseHHMM('00:00')).toBe(0); expect(parseHHMM('23:59')).toBe(1439); });
  it('throws on invalid HH:MM', () => { expect(() => parseHHMM('25:99')).toThrow(); });
  it('formats minutes back to HH:MM', () => { expect(minutesToHHMM(90)).toBe('01:30'); });
  it('adds minutes to HH:MM', () => { expect(addMinutesToHHMM('23:30', 45)).toBe('00:15'); });
  it('computes diffMinutes', () => { expect(diffMinutes('09:00', '10:30')).toBe(90); });
  it('returns 7 days for getWeekDates', () => { expect(getWeekDates('2027-01-07')).toHaveLength(7); });
  it('returns correct days in February', () => { expect(getMonthDates(2027, 1)).toHaveLength(28); });
  it('returns appropriate greeting by hour', () => { expect(getGreetingForHour(8)).toBe('Morning'); expect(getGreetingForHour(14)).toBe('Afternoon'); expect(getGreetingForHour(20)).toBe('Evening'); });
});
