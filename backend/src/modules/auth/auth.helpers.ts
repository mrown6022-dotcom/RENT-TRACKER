import type { Request } from 'express';
import { ApiError } from '../../utils/ApiError.js';
import type { AuthUser } from '../../modules/auth/auth.types.js';

export function getAuthUser(req: Request): AuthUser {
  if (!req.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user;
}
