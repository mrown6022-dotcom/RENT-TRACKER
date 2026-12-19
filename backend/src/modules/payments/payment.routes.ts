import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validate.js';
import * as paymentController from './payment.controller.js';
import * as advanceController from './advance.controller.js';
import {
  allocatePaymentSchema,
  correctPaymentSchema,
  createPaymentSchema,
  deallocateSchema,
  refundPaymentSchema,
  reversePaymentSchema,
} from './payment.schema.js';

export const paymentRouter: Router = Router();
paymentRouter.use(requireAuth);
paymentRouter.get('/', paymentController.listPayments);
paymentRouter.post('/', validateBody(createPaymentSchema), paymentController.createPayment);
paymentRouter.get('/:id', paymentController.getPayment);
paymentRouter.get('/:id/receipt', paymentController.downloadReceipt);
paymentRouter.patch('/:id', validateBody(correctPaymentSchema), paymentController.correctPayment);
paymentRouter.post('/:id/allocate', validateBody(allocatePaymentSchema), paymentController.allocatePayment);
paymentRouter.post(
  '/:id/allocations/:allocationId/remove',
  validateBody(deallocateSchema),
  paymentController.removeAllocation,
);
paymentRouter.post('/:id/reverse', validateBody(reversePaymentSchema), paymentController.reversePayment);
paymentRouter.post('/:id/refund', validateBody(refundPaymentSchema), paymentController.refundPayment);

// Advance credit routes
paymentRouter.get('/advances', advanceController.listAdvances);
paymentRouter.get('/advances/:tenancyId', advanceController.getAdvanceByTenancy);
paymentRouter.post('/advances/:tenancyId/adjust', advanceController.adjustAdvance);
