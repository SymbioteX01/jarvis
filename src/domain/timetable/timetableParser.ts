import { v4 as uuidv4 } from 'uuid';
import * as XLSX from 'xlsx';
import { addDays, getDayOfWeekISO } from '@/domain/dateUtils';
import { IDataStore } from '@/repositories';
import { CalendarEvent, Timetable, TimetableEntry, TimetableEntryInput, TimetableEntryInputSchema } from '@/types';

const DAY_MAP: Record<string, number> = {
  mon: 1,
  monday: 1,
  tue: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
  sun: 7,
  sunday: 7,
};

export function normalizeDayOfWeek(raw: string | number): number | null {
  if (typeof raw === 'number' && raw >= 1 && raw <= 7) return raw;
  const key = String(raw).trim().toLowerCase();
  if (DAY_MAP[key]) return DAY_MAP[key];
  for (const [k, v] of Object.entries(DAY_MAP)) {
    if (key.startsWith(k)) return v;
  }
  const num = Number(key);
  return num >= 1 && num <= 7 ? num : null;
}

export function normalizeTimeHHMM(raw: string): string | null {
  const cleaned = raw.trim().replace(/\./g, ':');
  const m = /^(\d{1,2}):(\d{2})(?:\s*(am|pm))?$/i.exec(cleaned);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2]);
  const ampm = m[3]?.toLowerCase();
  if (ampm === 'pm' && h < 12) h += 12;
  if (ampm === 'am' && h === 12) h = 0;
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

export interface TimetableParseResult {
  entries: TimetableEntryInput[];
  warnings: string[];
}

/**
 * Parses CSV or delimited text rows into validated TimetableEntryInput[].
 * Expected columns (flexible order/header): day, subject, start_time, end_time, type, classroom, faculty
 */
export function parseTimetableCSV(csvText: string): TimetableParseResult {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const entries: TimetableEntryInput[] = [];
  const warnings: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const cols = lines[i].split(/[,\t|;]+/).map((c) => c.trim());
    if (i === 0 && /day|subject|time/i.test(cols.join(' '))) {
      continue; // Skip header row
    }
    if (cols.length < 4) {
      warnings.push(`Row ${i + 1}: expected at least 4 columns (day, subject, start, end).`);
      continue;
    }
    const day = normalizeDayOfWeek(cols[0]);
    const subject = cols[1];
    const start = normalizeTimeHHMM(cols[2]);
    const end = normalizeTimeHHMM(cols[3]);
    if (!day || !subject || !start || !end) {
      warnings.push(`Row ${i + 1}: could not parse day or time ("${lines[i]}").`);
      continue;
    }
    const rawType = (cols[4] ?? 'lecture').toLowerCase();
    const entryType = rawType.includes('lab')
      ? 'lab'
      : rawType.includes('break') || rawType.includes('lunch')
      ? 'break'
      : rawType.includes('special')
      ? 'special_lecture'
      : 'lecture';

    const validated = TimetableEntryInputSchema.safeParse({
      day_of_week: day,
      subject,
      start_time: start,
      end_time: end,
      entry_type: entryType,
      classroom: cols[5] ?? '',
      faculty: cols[6] ?? '',
    });
    if (validated.success) {
      entries.push(validated.data);
    } else {
      warnings.push(`Row ${i + 1}: validation failed.`);
    }
  }

  return { entries, warnings };
}

/**
 * Parses an XLSX binary buffer into TimetableEntryInput[] using SheetJS.
 */
export function parseTimetableXLSX(buffer: ArrayBuffer): TimetableParseResult {
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return { entries: [], warnings: ['Workbook has no sheets.'] };
  const csv = XLSX.utils.sheet_to_csv(wb.Sheets[firstSheet]);
  return parseTimetableCSV(csv);
}

/**
 * Saves a verified timetable and generates recurring weekly fixed calendar events
 * for the specified number of weeks ahead.
 */
export async function saveTimetableAndGenerateEvents(
  store: IDataStore,
  userId: string,
  meta: { name: string; semester: string; effectiveFrom: string; weeksAhead?: number },
  entriesInput: TimetableEntryInput[]
): Promise<{ timetable: Timetable; entries: TimetableEntry[]; generatedEvents: CalendarEvent[] }> {
  const now = new Date().toISOString();
  const timetable: Timetable = {
    id: uuidv4(),
    user_id: userId,
    name: meta.name.trim(),
    semester: meta.semester.trim(),
    is_active: true,
    effective_from: meta.effectiveFrom,
    effective_to: null,
    source_file_path: null,
    revision_number: 1,
    version: 1,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  };
  await store.timetables.upsert(timetable);

  const entries: TimetableEntry[] = [];
  for (const item of entriesInput) {
    const validated = TimetableEntryInputSchema.parse(item);
    const entry = await store.timetableEntries.upsert({
      id: uuidv4(),
      user_id: userId,
      timetable_id: timetable.id,
      day_of_week: validated.day_of_week,
      subject: validated.subject,
      entry_type: validated.entry_type,
      start_time: validated.start_time,
      end_time: validated.end_time,
      classroom: validated.classroom,
      faculty: validated.faculty,
      is_cancelled: false,
      override_date: null,
      version: 1,
      deleted_at: null,
      created_at: now,
      updated_at: now,
    });
    entries.push(entry);
  }

  const weeks = meta.weeksAhead ?? 2;
  const totalDays = weeks * 7;
  const generatedEvents: CalendarEvent[] = [];

  for (let offset = 0; offset < totalDays; offset++) {
    const dateStr = addDays(meta.effectiveFrom, offset);
    const dow = getDayOfWeekISO(dateStr);
    const matching = entries.filter((e) => e.day_of_week === dow && !e.is_cancelled);
    for (const entry of matching) {
      const ev = await store.events.upsert({
        id: uuidv4(),
        user_id: userId,
        title: entry.subject,
        description: `${entry.entry_type}${entry.faculty ? ` • ${entry.faculty}` : ''}`,
        classification: 'fixed',
        event_date: dateStr,
        start_time: entry.start_time,
        end_time: entry.end_time,
        location: entry.classroom,
        source_type: 'timetable',
        source_id: entry.id,
        recurring_rule_id: null,
        is_protected: true,
        is_completed: false,
        xp_reward: 35,
        version: 1,
        deleted_at: null,
        created_at: now,
        updated_at: now,
      });
      generatedEvents.push(ev);
    }
  }

  return { timetable, entries, generatedEvents };
}
