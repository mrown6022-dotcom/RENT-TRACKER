import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validate.js';
import * as settingsController from './settings.controller.js';
import { updateSettingsSchema } from './settings.schema.js';

export const settingsRouter: Router = Router();
settingsRouter.use(requireAuth);
settingsRouter.get('/', settingsController.getSettings);
settingsRouter.patch('/', validateBody(updateSettingsSchema), settingsController.updateSettings);
