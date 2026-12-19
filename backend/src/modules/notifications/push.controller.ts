import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getAuthUser } from '../auth/auth.helpers.js';
import { PushSubscriptionModel } from './pushSubscription.model.js';
import { getVapidPublicKey } from '../../services/push.service.js';

export async function subscribe(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const { endpoint, keys, userAgent } = req.body;

  const existing = await PushSubscriptionModel.findOne({ ownerId: user.id, endpoint });
  if (existing) {
    existing.p256dh = keys.p256dh;
    existing.auth = keys.auth;
    existing.userAgent = userAgent ?? existing.userAgent;
    await existing.save();
    sendSuccess(res, { subscribed: true, updated: true });
    return;
  }

  await PushSubscriptionModel.create({
    ownerId: user.id,
    endpoint,
    p256dh: keys.p256dh,
    auth: keys.auth,
    userAgent: userAgent ?? '',
  });

  sendSuccess(res, { subscribed: true, updated: false });
}

export async function unsubscribe(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  await PushSubscriptionModel.deleteMany({ ownerId: user.id });
  sendSuccess(res, { unsubscribed: true });
}

export async function getVapidKey(req: Request, res: Response): Promise<void> {
  sendSuccess(res, { publicKey: getVapidPublicKey() });
}