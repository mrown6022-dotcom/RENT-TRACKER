import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { zodIssuesToFields } from '../utils/zodFields.js';

interface MongoErrorLike {
  name?: string;
  code?: number;
  keyValue?: Record<string, unknown>;
}

interface HttpErrorLike {
  status?: number;
  type?: string;
}

function isMongoErrorLike(err: unknown): err is MongoErrorLike {
  return typeof err === 'object' && err !== null;
}

function isHttpErrorLike(err: unknown): err is HttpErrorLike {
  return typeof err === 'object' && err !== null;
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  let statusCode = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong. Please try again.';
  let fields: Record<string, string[]> | undefined;

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    fields = err.fields;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed';
    fields = zodIssuesToFields(err);
  } else if (isMongoErrorLike(err) && err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_REQUEST';
    message = 'Invalid identifier format';
  } else if (isHttpErrorLike(err) && err.type === 'entity.too.large') {
    statusCode = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request body is too large';
  } else if (isHttpErrorLike(err) && err.type === 'entity.parse.failed') {
    statusCode = 400;
    code = 'INVALID_REQUEST';
    message = 'Malformed JSON body';
  } else if (isMongoErrorLike(err) && err.code === 11_000) {
    statusCode = 409;
    code = 'CONFLICT';
    const field = err.keyValue ? Object.keys(err.keyValue)[0] : undefined;
    message = field ? `${field} already exists` : 'Resource already exists';
    if (field) {
      fields = { [field]: ['Already in use'] };
    }
  }

  if (env.NODE_ENV !== 'test' && statusCode >= 500) {
    console.error('[error]', err);
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      ...(fields ? { fields } : {}),
    },
  });
};
