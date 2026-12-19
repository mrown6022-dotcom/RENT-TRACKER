import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

export interface AccessTokenPayload {
  sub: string;
  type: 'access';
  deviceId: string;
  sessionId: string;
}

export interface RefreshTokenPayload {
  sub: string;
  type: 'refresh';
  sessionId: string;
}

export interface PendingTokenPayload {
  sub: string;
  type: 'device_pending';
  requestId: string;
  deviceId: string;
}

const accessTtl = env.ACCESS_TOKEN_TTL as SignOptions['expiresIn'];
const refreshTtl = `${env.REFRESH_TOKEN_TTL_DAYS}d` as SignOptions['expiresIn'];

export function signAccessToken(payload: Omit<AccessTokenPayload, 'type'>): string {
  return jwt.sign({ ...payload, type: 'access' }, env.JWT_ACCESS_SECRET, {
    expiresIn: accessTtl,
  });
}

export function signRefreshToken(payload: Omit<RefreshTokenPayload, 'type'>): string {
  return jwt.sign({ ...payload, type: 'refresh' }, env.JWT_REFRESH_SECRET, {
    expiresIn: refreshTtl,
  });
}

export function signPendingToken(payload: Omit<PendingTokenPayload, 'type'>): string {
  return jwt.sign({ ...payload, type: 'device_pending' }, env.JWT_ACCESS_SECRET, {
    expiresIn: '24h',
  });
}

function verifyToken<T extends { type: string }>(token: string, secret: string, type: T['type']): T {
  try {
    const decoded = jwt.verify(token, secret);
    if (typeof decoded === 'string' || decoded.type !== type) {
      throw new ApiError(401, 'TOKEN_INVALID', 'Invalid token');
    }
    return decoded as unknown as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw new ApiError(401, 'TOKEN_EXPIRED', 'Token expired');
    }
    throw new ApiError(401, 'TOKEN_INVALID', 'Invalid token');
  }
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return verifyToken<AccessTokenPayload>(token, env.JWT_ACCESS_SECRET, 'access');
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  return verifyToken<RefreshTokenPayload>(token, env.JWT_REFRESH_SECRET, 'refresh');
}

export function verifyPendingToken(token: string): PendingTokenPayload {
  return verifyToken<PendingTokenPayload>(token, env.JWT_ACCESS_SECRET, 'device_pending');
}
