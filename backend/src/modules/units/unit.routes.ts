import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validate.js';
import * as unitController from './unit.controller.js';
import { createUnitSchema, updateUnitSchema } from './unit.schema.js';

export const unitRouter: Router = Router();
unitRouter.use(requireAuth);
unitRouter.get('/', unitController.listUnits);
unitRouter.get('/:id', unitController.getUnit);
unitRouter.post('/', validateBody(createUnitSchema), unitController.createUnit);
unitRouter.patch('/:id', validateBody(updateUnitSchema), unitController.updateUnit);
unitRouter.delete('/:id', unitController.archiveUnit);
unitRouter.post('/:id/restore', unitController.restoreUnit);
