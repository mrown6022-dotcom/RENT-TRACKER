/** Formats an integer rupee amount as "Rs 80,000". */
export function formatPKR(amount: number): string {
  return `Rs ${new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 }).format(amount)}`;
}

/** Converts PKR rupees (may include paisa decimals) to integer paisa. */
export function rupeesToPaisa(rupees: number): number {
  return Math.round(rupees * 100);
}

/** Formats integer paisa as PKR, showing paisa only when non-zero. */
export function formatPaisa(paisa: number): string {
  const hasPaisa = Math.round(paisa) % 100 !== 0;
  return `Rs ${new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: hasPaisa ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(paisa / 100)}`;
}

/** Formats integer paisa as a compact PKR amount for chart axes, e.g. "Rs 1.2L". */
export function formatPKRCompact(paisa: number): string {
  const rupees = paisa / 100;
  if (rupees === 0) return 'Rs 0';
  if (Math.abs(rupees) >= 10_000_000) return `Rs ${(rupees / 10_000_000).toFixed(2)}Cr`;
  if (Math.abs(rupees) >= 100_000) return `Rs ${(rupees / 100_000).toFixed(1)}L`;
  if (Math.abs(rupees) >= 1_000) return `Rs ${(rupees / 1_000).toFixed(0)}K`;
  return formatPKR(rupees);
}

const shortMonthFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  month: 'short',
});

/** Formats "YYYY-MM" as "Dec '26" for compact chart axes. */
export function formatMonthShort(month: string): string {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return month;
  const date = new Date(`${month}-01T00:00:00.000Z`);
  return `${shortMonthFormatter.format(date)} '${month.slice(2, 4)}`;
}

/** Formats "YYYY-MM" as a single-letter month (for a fixed 12-month axis). */
export function formatMonthLetter(month: string): string {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return month;
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'short' }).format(
    new Date(`${month}-01T00:00:00.000Z`),
  );
}

const monthFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  month: 'long',
  year: 'numeric',
});

/** Formats a billing month "YYYY-MM" as "December 2026". */
export function formatMonth(month: string | null | undefined): string {
  if (!month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return month || '—';
  }
  return monthFormatter.format(new Date(`${month}-01T00:00:00.000Z`));
}

/** Today's date in Asia/Karachi as YYYY-MM-DD (for date inputs). */
export function todayDateInput(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === 'year')?.value ?? '2026';
  const month = parts.find((part) => part.type === 'month')?.value ?? '01';
  const day = parts.find((part) => part.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function currentMonthInput(): string {
  return todayDateInput().slice(0, 7);
}

export function shiftMonth(month: string, delta: number): string {
  const [yearPart, monthPart] = month.split('-');
  const total = Number(yearPart) * 12 + (Number(monthPart) - 1) + delta;
  const year = Math.floor(total / 12);
  const nextMonth = ((total % 12) + 12) % 12 + 1;
  return `${String(year).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}`;
}

const dateTimeFormatter = new Intl.DateTimeFormat('en-PK', {
  timeZone: 'Asia/Karachi',
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** Formats an ISO timestamp in Pakistan Standard Time, or an em dash when absent/invalid. */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return dateTimeFormatter.format(date);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat('en-PK', {
    timeZone: 'Asia/Karachi',
    dateStyle: 'medium',
  }).format(date);
}
