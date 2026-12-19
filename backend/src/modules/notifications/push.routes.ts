import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validate.js';
import { z } from 'zod';
import * as pushController from './push.controller.js';

const subscribeSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string(),
    auth: z.string(),
  }),
  userAgent: z.string().optional(),
});

export const pushRouter: Router = Router();
pushRouter.use(requireAuth);
pushRouter.post('/subscribe', validateBody(subscribeSchema), pushController.subscribe);
pushRouter.delete('/unsubscribe', pushController.unsubscribe);
pushRouter.get('/key', pushController.getVapidKey);