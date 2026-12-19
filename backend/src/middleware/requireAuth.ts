import type { RequestHandler } from 'express';
import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/jwt.js';
import { SessionModel } from '../modules/auth/session.model.js';
import { DeviceModel } from '../modules/devices/device.model.js';

const ACTIVE_WINDOW_MS = 5 * 60 * 1000;

function readBearer(header: string | undefined): string | null {
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

/**
 * Verifies the access JWT and re-checks the session + device on every
 * request so revocation takes effect immediately.
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  try {
    const token = readBearer(req.get('authorization'));
    if (!token) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required');
    }

    const payload = verifyAccessToken(token);
    const session = await SessionModel.findById(payload.sessionId);

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt.getTime() <= Date.now() ||
      session.ownerId.toString() !== payload.sub
    ) {
      throw new ApiError(401, 'TOKEN_INVALID', 'Session is no longer active');
    }

    const device = await DeviceModel.findOne({
      ownerId: payload.sub,
      deviceId: payload.deviceId,
    });

    if (!device || device.status !== 'approved') {
      throw new ApiError(401, 'TOKEN_INVALID', 'Device is no longer approved');
    }

    req.user = {
      id: payload.sub,
      deviceId: payload.deviceId,
      deviceMongoId: device._id.toString(),
      sessionId: payload.sessionId,
    };

    if (
      !device.lastActiveAt ||
      Date.now() - device.lastActiveAt.getTime() > ACTIVE_WINDOW_MS
    ) {
      void DeviceModel.updateOne(
        { _id: device._id },
        { $set: { lastActiveAt: new Date() } },
      ).catch(() => undefined);
    }

    next();
  } catch (error) {
    next(error);
  }
};
