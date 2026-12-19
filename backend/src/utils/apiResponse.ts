import type { Response } from 'express';
import { ApiError } from './ApiError.js';

export interface ApiSuccessBody<T> {
  success: true;
  data: T;
}

export function sendSuccess<T>(res: Response, data: T, statusCode = 200): Response {
  const body: ApiSuccessBody<T> = { success: true, data };
  return res.status(statusCode).json(body);
}

export function sendError(res: Response, error: Error): Response {
  if (error instanceof ApiError) {
    return res.status(error.statusCode).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        fields: error.fields,
      },
    });
  }
  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
    },
  });
}
