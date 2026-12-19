import { formatMonthLabel } from './dates.js';

/** Formats an integer paisa amount as a PKR currency string (e.g. "Rs. 40,000"). */
export function formatPKR(paisa: number): string {
  return `Rs. ${(paisa / 100).toLocaleString('en-PK', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

export { formatMonthLabel };