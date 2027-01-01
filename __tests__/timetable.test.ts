import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  normalizeDayOfWeek,
  normalizeTimeHHMM,
  parseTimetableCSV,
  parseTimetableXLSX,
  saveTimetableAndGenerateEvents,
} from '@/domain';
import { MemoryDataStore } from '@/repositories';

const USER_ID = '11111111-1111-4111-8111-111111111111';

describe('Timetable Parser & Event Generator', () => {
  it('normalizes weekdays and 12h/24h times', () => {
    expect(normalizeDayOfWeek('Monday')).toBe(1);
    expect(normalizeDayOfWeek('fri')).toBe(5);
    expect(normalizeTimeHHMM('9:00 am')).toBe('09:00');
    expect(normalizeTimeHHMM('2:15 pm')).toBe('14:15');
    expect(normalizeTimeHHMM('16:30')).toBe('16:30');
  });

  it('parses CSV timetable rows and generates recurring weekly events', async () => {
    const csv = [
      'Day,Subject,Start,End,Type,Room,Faculty',
      'Monday,Data Structures,10:00,11:00,lecture,Room 204,Dr. Rao',
      'Monday,DBMS Lab,11:15,13:15,lab,Lab 3,Prof. Sen',
    ].join('\n');

    const parsed = parseTimetableCSV(csv);
    expect(parsed.warnings).toHaveLength(0);
    expect(parsed.entries).toHaveLength(2);

    const store = new MemoryDataStore();
    await store.init();
    const res = await saveTimetableAndGenerateEvents(
      store,
      USER_ID,
      { name: 'Sem 4', semester: 'Sem 4', effectiveFrom: '2027-01-04', weeksAhead: 2 },
      parsed.entries
    );

    // 2 Mondays in 2 weeks * 2 entries = 4 fixed protected events
    expect(res.generatedEvents).toHaveLength(4);
    expect(res.generatedEvents[0].is_protected).toBe(true);
  });

  it('parses XLSX workbook buffers', () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ['Day', 'Subject', 'Start', 'End', 'Type', 'Room'],
      ['Tuesday', 'Operating Systems', '09:00', '10:00', 'lecture', 'Room 101'],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Timetable');
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

    const parsed = parseTimetableXLSX(buf);
    expect(parsed.entries).toHaveLength(1);
    expect(parsed.entries[0].subject).toBe('Operating Systems');
  });
});
