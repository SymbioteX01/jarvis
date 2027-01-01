/**
 * Pure date and time helpers for scheduling, tasks, and offline NLU.
 */

export function toISODateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toISODateString(dt);
}

/** ISO day of week: 1 = Monday .. 7 = Sunday */
export function getDayOfWeekISO(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const jsDay = new Date(y, m - 1, d).getDay();
  return jsDay === 0 ? 7 : jsDay;
}

export function parseHHMM(time: string): number {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(time.trim());
  if (!match) {
    throw new Error(`Invalid time format "${time}". Expected HH:MM.`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

export function minutesToHHMM(totalMinutes: number): string {
  const clamped = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function addMinutesToHHMM(time: string, deltaMinutes: number): string {
  return minutesToHHMM(parseHHMM(time) + deltaMinutes);
}

export function diffMinutes(startHHMM: string, endHHMM: string): number {
  return parseHHMM(endHHMM) - parseHHMM(startHHMM);
}

export function getWeekDates(anchorDateStr: string): string[] {
  const dow = getDayOfWeekISO(anchorDateStr);
  const monday = addDays(anchorDateStr, -(dow - 1));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function getMonthDates(year: number, monthIndexZeroBased: number): string[] {
  const daysInMonth = new Date(year, monthIndexZeroBased + 1, 0).getDate();
  return Array.from({ length: daysInMonth }, (_, i) =>
    `${year}-${String(monthIndexZeroBased + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`
  );
}

export function formatHumanDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export function getGreetingForHour(hour: number): string {
  if (hour < 12) return 'Morning';
  if (hour < 17) return 'Afternoon';
  return 'Evening';
}
