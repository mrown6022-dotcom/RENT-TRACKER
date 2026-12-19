import type { ZodType } from 'zod';
import { ApiError } from './ApiError.js';
import { zodIssuesToFields } from './zodFields.js';

/** Validates a request query object against a Zod schema (Express 5 keeps req.query read-only). */
export function parseQuery<T>(schema: ZodType<T>, query: unknown): T {
  const result = schema.safeParse(query);
  if (!result.success) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'Validation failed',
      zodIssuesToFields(result.error),
    );
  }
  return result.data;
}

/** Parses a route/query text value as a positive integer with bounds. */
export function optionalInt(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'string' || value.trim() === '') {
    return fallback;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, parsed));
}
