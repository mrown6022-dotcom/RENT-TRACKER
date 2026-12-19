import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { ApiError } from '../utils/ApiError.js';
import { zodIssuesToFields } from '../utils/zodFields.js';

/** Validates req.body against a Zod schema and replaces it with parsed data. */
export function validateBody<T>(schema: ZodType<T>): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(
        new ApiError(
          400,
          'VALIDATION_ERROR',
          'Validation failed',
          zodIssuesToFields(result.error),
        ),
      );
      return;
    }
    req.body = result.data;
    next();
  };
}

/** Validates req.query against a Zod schema and replaces it with parsed data. */
export function validateQuery<T>(schema: ZodType<T>): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      next(
        new ApiError(
          400,
          'VALIDATION_ERROR',
          'Validation failed',
          zodIssuesToFields(result.error),
        ),
      );
      return;
    }
    req.query = result.data as Record<string, string>;
    next();
  };
}
