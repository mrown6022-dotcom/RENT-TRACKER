import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validate.js';
import * as increaseController from './increase.controller.js';
import {
  applyIncreaseSchema,
  manualAdjustmentSchema,
  upsertPolicySchema,
} from './increase.schema.js';

export const increaseRouter: Router = Router();
increaseRouter.use(requireAuth);
increaseRouter.get('/', increaseController.listPolicies);
increaseRouter.get('/preview', increaseController.previewIncrease);
increaseRouter.get('/history', increaseController.listHistory);
increaseRouter.put(
  '/:tenancyId',
  validateBody(upsertPolicySchema),
  increaseController.upsertPolicy,
);
increaseRouter.get('/:tenancyId', increaseController.getPolicy);
increaseRouter.delete('/:tenancyId', increaseController.deletePolicy);
increaseRouter.post(
  '/:tenancyId/apply',
  validateBody(applyIncreaseSchema),
  increaseController.applyIncrease,
);
increaseRouter.post(
  '/:tenancyId/manual-adjustment',
  validateBody(manualAdjustmentSchema),
  increaseController.manualAdjustment,
);
