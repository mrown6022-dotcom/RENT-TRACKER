import type { RequestHandler } from 'express';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isForbiddenKey(key: string): boolean {
  return key.startsWith('$') || key.includes('.') || FORBIDDEN_KEYS.has(key);
}

function sanitizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (value instanceof Date || Buffer.isBuffer(value)) {
    return value;
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (!isForbiddenKey(key)) {
        clean[key] = sanitizeValue(nested);
      }
    }
    return clean;
  }
  return value;
}

/**
 * Express 5-safe NoSQL injection guard.
 *
 * `express-mongo-sanitize` is unmaintained and incompatible with Express 5
 * (req.query is a getter-only property). This middleware strips MongoDB
 * operators and dotted keys from the body and params. Query strings are
 * validated with Zod in each module and never passed to Mongoose raw.
 */
export const sanitizeRequest: RequestHandler = (req, _res, next) => {
  if (req.body !== null && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }

  for (const key of Object.keys(req.params)) {
    if (isForbiddenKey(key)) {
      delete req.params[key];
    }
  }

  next();
};
