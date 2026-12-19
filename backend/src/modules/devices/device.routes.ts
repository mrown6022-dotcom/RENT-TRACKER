import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import * as deviceController from './device.controller.js';

export const deviceRouter: Router = Router();
deviceRouter.use(requireAuth);
deviceRouter.get('/', deviceController.listDevices);
deviceRouter.get('/activity', deviceController.listActivity);
deviceRouter.delete('/:id', deviceController.revoke);

export const deviceRequestRouter: Router = Router();
deviceRequestRouter.use(requireAuth);
deviceRequestRouter.get('/', deviceController.listRequests);
deviceRequestRouter.get('/count', deviceController.countRequests);
deviceRequestRouter.post('/:id/approve', deviceController.approve);
deviceRequestRouter.post('/:id/reject', deviceController.reject);
