export function zonedToday(timeZone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '01';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function addDays(isoDay: string, amount: number): string {
  const [year, month, day] = isoDay.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function monthEnd(year: number, month: number): string {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${pad(month)}-${pad(last)}`;
}

export type Preset = 'today' | 'last7' | 'thisMonth' | 'lastMonth';

export function presetRange(preset: Preset, timeZone: string): { start: string; end: string } {
  const today = zonedToday(timeZone);
  if (preset === 'today') return { start: today, end: today };
  if (preset === 'last7') return { start: addDays(today, -6), end: today };
  const [year, month] = today.split('-').map(Number);
  if (preset === 'thisMonth') {
    return { start: `${year}-${pad(month)}-01`, end: monthEnd(year, month) };
  }
  const previousMonth = month === 1 ? 12 : month - 1;
  const previousYear = month === 1 ? year - 1 : year;
  return {
    start: `${previousYear}-${pad(previousMonth)}-01`,
    end: monthEnd(previousYear, previousMonth),
  };
}

export function countDays(start: string, end: string): number {
  const from = Date.parse(`${start}T00:00:00Z`);
  const to = Date.parse(`${end}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to)) return 0;
  return Math.round((to - from) / 86_400_000) + 1;
}

export function formatDisplayDate(iso: string): string {
  const day = iso.slice(0, 10);
  const [year, month, date] = day.split('-');
  if (!year || !month || !date) return iso;
  return `${date}/${month}/${year}`;
}

export function formatShort(isoDay: string): string {
  const [, month, day] = isoDay.split('-');
  return `${day}/${month}`;
}

const WEEKDAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

export function weekdayIndex(isoDay: string): number {
  const [year, month, day] = isoDay.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function weekday(isoDay: string): string {
  return WEEKDAYS[weekdayIndex(isoDay)];
}

export function isWeekend(isoDay: string): boolean {
  const day = weekdayIndex(isoDay);
  return day === 0 || day === 6;
}
