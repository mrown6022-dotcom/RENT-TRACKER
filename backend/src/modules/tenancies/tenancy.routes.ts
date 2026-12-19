import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validate.js';
import * as tenancyController from './tenancy.controller.js';
import {
  createTenancySchema,
  endTenancySchema,
  renewTenancySchema,
} from './tenancy.schema.js';

export const tenancyRouter: Router = Router();
tenancyRouter.use(requireAuth);
tenancyRouter.get('/', tenancyController.listTenancies);
tenancyRouter.get('/:id', tenancyController.getTenancy);
tenancyRouter.post('/', validateBody(createTenancySchema), tenancyController.createTenancy);
tenancyRouter.post('/:id/renew', validateBody(renewTenancySchema), tenancyController.renewTenancy);
tenancyRouter.post('/:id/end', validateBody(endTenancySchema), tenancyController.endTenancy);
