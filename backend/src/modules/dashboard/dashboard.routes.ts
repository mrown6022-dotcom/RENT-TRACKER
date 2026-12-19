import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import * as dashboardController from './dashboard.controller.js';

export const dashboardRouter: Router = Router();
dashboardRouter.use(requireAuth);
dashboardRouter.get('/', dashboardController.getDashboard);
