export const KARACHI_TIMEZONE = 'Asia/Karachi';

const dateOnlyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: KARACHI_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function partsToDateOnly(parts: Intl.DateTimeFormatPart[]): string {
  const year = parts.find((part) => part.type === 'year')?.value ?? '1970';
  const month = parts.find((part) => part.type === 'month')?.value ?? '01';
  const day = parts.find((part) => part.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/** Today's calendar date in Asia/Karachi as YYYY-MM-DD. */
export function todayKarachi(): string {
  return partsToDateOnly(dateOnlyFormatter.formatToParts(new Date()));
}

/** Current billing month in Asia/Karachi as YYYY-MM. */
export function currentMonthKarachi(): string {
  return todayKarachi().slice(0, 7);
}

export function isValidMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Parse a validated YYYY-MM-DD string into a UTC-midnight Date. */
export function dateOnlyToUtc(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

/** Format a Date as YYYY-MM-DD (UTC calendar date). */
export function utcToDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function formatLongDate(value: string | Date): string {
  const date = typeof value === 'string' ? dateOnlyToUtc(value.slice(0, 10)) : value;
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatMonthLabel(month: string): string {
  if (!isValidMonth(month)) {
    return month;
  }
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(dateOnlyToUtc(`${month}-01`));
}

export function daysInMonth(month: string): number {
  const [yearPart, monthPart] = month.split('-');
  const year = Number(yearPart);
  const monthIndex = Number(monthPart);
  return new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
}

/** Due date for a billing month, clamped to the month's last day. */
export function dueDateForMonth(month: string, dueDay: number): Date {
  const day = Math.min(Math.max(1, dueDay), daysInMonth(month));
  return dateOnlyToUtc(`${month}-${String(day).padStart(2, '0')}`);
}

export function addMonths(month: string, delta: number): string {
  const [yearPart, monthPart] = month.split('-');
  const total = Number(yearPart) * 12 + (Number(monthPart) - 1) + delta;
  const newYear = Math.floor(total / 12);
  const newMonth = (total % 12) + 1;
  return `${String(newYear).padStart(4, '0')}-${String(newMonth).padStart(2, '0')}`;
}

/** Adds calendar months to a date-only string, clamping the day and keeping an optional anchor day. */
export function addMonthsToDateOnly(value: string, months: number, anchorDay?: number): string {
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) {
    return value;
  }
  const total = year * 12 + (month - 1) + months;
  const newYear = Math.floor(total / 12);
  const newMonth = ((total % 12) + 12) % 12 + 1;
  const maxDay = new Date(Date.UTC(newYear, newMonth, 0)).getUTCDate();
  const newDay = Math.min(Math.max(1, anchorDay ?? day), maxDay);
  return `${String(newYear).padStart(4, '0')}-${String(newMonth).padStart(2, '0')}-${String(newDay).padStart(2, '0')}`;
}

/** First schedule occurrence on/after minDate for an anchor start date and interval in months. */
export function nextOccurrenceOnOrAfter(
  startDate: string,
  intervalMonths: number,
  minDate: string,
): string {
  const anchorDay = Number(startDate.slice(8, 10));
  let candidate = startDate;
  for (let index = 0; index < 1200 && candidate < minDate; index += 1) {
    candidate = addMonthsToDateOnly(candidate, intervalMonths, anchorDay);
  }
  return candidate;
}

export function addDaysDateOnly(value: string, days: number): string {
  const date = dateOnlyToUtc(value);
  date.setUTCDate(date.getUTCDate() + days);
  return utcToDateOnly(date);
}

export function diffDaysDateOnly(from: string, to: string): number {
  return Math.round((dateOnlyToUtc(to).getTime() - dateOnlyToUtc(from).getTime()) / 86_400_000);
}

export function monthBounds(month: string): { start: Date; nextMonthStart: Date } {
  return {
    start: dateOnlyToUtc(`${month}-01`),
    nextMonthStart: dateOnlyToUtc(`${addMonths(month, 1)}-01`),
  };
}

export function yearMonths(year: number): string[] {
  return Array.from(
    { length: 12 },
    (_, index) => `${String(year).padStart(4, '0')}-${String(index + 1).padStart(2, '0')}`,
  );
}

/** First and last calendar date (YYYY-MM-DD) of a month. */
export function monthDateRange(month: string): { first: string; last: string } {
  const lastDay = daysInMonth(month);
  return { first: `${month}-01`, last: `${month}-${String(lastDay).padStart(2, '0')}` };
}

/** True when the billing month intersects [startDate, endDate] (date-only strings; endDate optional). */
export function monthIntersectsRange(
  month: string,
  startDate: string,
  endDate: string | null | undefined,
): boolean {
  const range = monthDateRange(month);
  if (startDate > range.last) {
    return false;
  }
  if (endDate && endDate < range.first) {
    return false;
  }
  return true;
}

export function dateOnlyKarachi(): string {
  return todayKarachi();
}

export function daysUntil(from: Date, to: Date): number {
  const fromMs = new Date(from).setHours(0, 0, 0, 0);
  const toMs = new Date(to).setHours(0, 0, 0, 0);
  return Math.round((toMs - fromMs) / 86_400_000);
}
