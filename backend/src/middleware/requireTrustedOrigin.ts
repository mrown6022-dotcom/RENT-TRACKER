import type { RequestHandler } from 'express';
import { corsOrigins } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * CSRF defence for cookie-authenticated endpoints. Browsers send an Origin
 * header on cross-site POST requests; only configured frontend origins pass.
 * Non-browser clients without an Origin header are unaffected.
 */
export const requireTrustedOrigin: RequestHandler = (req, _res, next) => {
  const origin = req.get('origin');
  if (origin && !corsOrigins.includes(origin)) {
    next(new ApiError(403, 'FORBIDDEN', 'Origin is not allowed'));
    return;
  }
  next();
};
