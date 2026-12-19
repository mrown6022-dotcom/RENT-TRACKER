import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validate.js';
import * as tenantController from './tenant.controller.js';
import {
  archiveTenantSchema,
  createTenantSchema,
  updateTenantSchema,
} from './tenant.schema.js';

export const tenantRouter: Router = Router();
tenantRouter.use(requireAuth);
tenantRouter.get('/', tenantController.listTenants);
tenantRouter.get('/:id', tenantController.getTenant);
tenantRouter.post('/', validateBody(createTenantSchema), tenantController.createTenant);
tenantRouter.patch('/:id', validateBody(updateTenantSchema), tenantController.updateTenant);
tenantRouter.post('/:id/archive', validateBody(archiveTenantSchema), tenantController.archiveTenant);
tenantRouter.delete('/:id', tenantController.deleteTenant);
