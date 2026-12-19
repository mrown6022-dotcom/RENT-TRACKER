import type { Request, Response } from 'express';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from '../../utils/cookies.js';
import { getRequestMeta } from '../../utils/requestMeta.js';
import { readParam } from '../../utils/params.js';
import { getAuthUser } from './auth.helpers.js';
import type { LoginInput, RecoverInput, RegisterInput } from './auth.schema.js';
import * as authService from './auth.service.js';

function readBearerToken(req: Request): string {
  const header = req.get('authorization') ?? '';
  if (!header.startsWith('Bearer ')) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  const token = header.slice(7).trim();
  if (!token) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return token;
}

export async function setupStatus(_req: Request, res: Response): Promise<void> {
  sendSuccess(res, { setupRequired: await authService.isSetupRequired() });
}

export async function register(req: Request, res: Response): Promise<void> {
  const result = await authService.registerOwner(
    req.body as RegisterInput,
    getRequestMeta(req),
  );
  setRefreshCookie(res, result.refreshToken);
  sendSuccess(
    res,
    {
      owner: result.owner,
      device: result.device,
      accessToken: result.accessToken,
      recoveryKey: result.recoveryKey,
    },
    201,
  );
}

export async function login(req: Request, res: Response): Promise<void> {
  const result = await authService.loginOwner(req.body as LoginInput, getRequestMeta(req));

  if (result.status === 'pending') {
    res.status(202).json({
      success: true,
      data: {
        status: 'pending',
        pendingToken: result.pendingToken,
        request: result.request,
        device: result.device,
      },
    });
    return;
  }

  setRefreshCookie(res, result.refreshToken);
  sendSuccess(res, {
    status: 'authenticated',
    owner: result.owner,
    device: result.device,
    accessToken: result.accessToken,
  });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  try {
    const result = await authService.refreshSession(readRefreshCookie(req), getRequestMeta(req));
    setRefreshCookie(res, result.refreshToken);
    sendSuccess(res, { accessToken: result.accessToken });
  } catch (error) {
    clearRefreshCookie(res);
    throw error;
  }
}

export async function logout(req: Request, res: Response): Promise<void> {
  await authService.logoutOwner(readRefreshCookie(req));
  clearRefreshCookie(res);
  sendSuccess(res, { loggedOut: true });
}

export async function deviceStatus(req: Request, res: Response): Promise<void> {
  const result = await authService.getDeviceRequestStatus(readBearerToken(req));
  sendSuccess(res, result);
}

export async function recover(req: Request, res: Response): Promise<void> {
  const result = await authService.recoverAccount(
    req.body as RecoverInput,
    getRequestMeta(req),
  );
  setRefreshCookie(res, result.refreshToken);
  sendSuccess(res, {
    owner: result.owner,
    device: result.device,
    accessToken: result.accessToken,
    recoveryKey: result.recoveryKey,
  });
}

export async function listSessions(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await authService.listOwnerSessions(user.id, user.sessionId));
}

export async function revokeSession(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const sessionId = readParam(req.params.id);
  sendSuccess(res, await authService.revokeOwnerSession(user.id, sessionId, user.sessionId));
}

export async function logoutOthers(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await authService.logoutOtherSessions(user.id, user.sessionId));
}
