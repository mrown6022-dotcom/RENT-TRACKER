import type { Request } from 'express';
import type { RequestMeta } from '../modules/auth/auth.types.js';
import { parseUserAgent } from './parseUserAgent.js';

export function getRequestMeta(req: Request): RequestMeta {
  const userAgent = (req.get('user-agent') ?? '').slice(0, 512);
  const parsed = parseUserAgent(userAgent);
  return {
    ip: (req.ip ?? '').slice(0, 64),
    userAgent,
    platform: parsed.platform,
  };
}
