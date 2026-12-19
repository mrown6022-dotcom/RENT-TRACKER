/** Formats integer paisa as "Rs 80,000" (or with paisa only when non-zero). */
export function formatPkr(paisa: number): string {
  const rupees = paisa / 100;
  const hasPaisa = paisa % 100 !== 0;
  const formatted = new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: hasPaisa ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rupees);
  return `Rs ${formatted}`;
}

/** Converts a PKR rupee number to integer paisa safely. */
export function rupeesToPaisa(rupees: number): number {
  return Math.round(rupees * 100);
}

export function paisaToRupees(paisa: number): number {
  return Math.round(paisa) / 100;
}

/** Percentage rounded to 1 decimal place, or null when denominator is 0. */
export function percentage(numerator: number, denominator: number): number | null {
  if (denominator <= 0) {
    return null;
  }
  return Math.round((numerator / denominator) * 1000) / 10;
}
