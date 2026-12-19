import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validate.js';
import * as rentController from './rent.controller.js';
import {
  adjustInvoiceSchema,
  createInvoiceSchema,
  generateInvoicesSchema,
} from './rent.schema.js';

export const rentRouter: Router = Router();
rentRouter.use(requireAuth);
rentRouter.get('/', rentController.listInvoices);
rentRouter.post('/generate', validateBody(generateInvoicesSchema), rentController.generateInvoices);
rentRouter.post('/', validateBody(createInvoiceSchema), rentController.createInvoice);
rentRouter.get('/:id', rentController.getInvoice);
rentRouter.patch('/:id/adjust', validateBody(adjustInvoiceSchema), rentController.adjustInvoice);
