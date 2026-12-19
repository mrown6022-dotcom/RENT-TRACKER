import { Router } from 'express';
import { validateBody } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import * as ownerController from './owner.controller.js';
import {
  changePasswordSchema,
  rotateRecoveryKeySchema,
  updateProfileSchema,
} from './owner.schema.js';

export const ownerRouter: Router = Router();

ownerRouter.use(requireAuth);
ownerRouter.get('/me', ownerController.getMe);
ownerRouter.patch('/me', validateBody(updateProfileSchema), ownerController.updateMe);
ownerRouter.post(
  '/change-password',
  validateBody(changePasswordSchema),
  ownerController.changePassword,
);
ownerRouter.post(
  '/recovery-key',
  validateBody(rotateRecoveryKeySchema),
  ownerController.rotateRecoveryKey,
);
