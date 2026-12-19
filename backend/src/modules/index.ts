import { Router } from 'express';
import { authRouter } from './auth/auth.routes.js';
import { dashboardRouter } from './dashboard/dashboard.routes.js';
import { deviceRequestRouter, deviceRouter } from './devices/device.routes.js';
import { increaseRouter } from './increases/increase.routes.js';
import { notificationRouter, pushRouter } from './notifications/notification.routes.js';
import { ownerRouter } from './owner/owner.routes.js';
import { paymentRouter } from './payments/payment.routes.js';
import { propertyRouter } from './property/property.routes.js';
import { rentRouter } from './rent/rent.routes.js';
import { reportsRouter } from './reports/reports.routes.js';
import { settingsRouter } from './settings/settings.routes.js';
import { tenancyRouter } from './tenancies/tenancy.routes.js';
import { tenantRouter } from './tenants/tenant.routes.js';
import { unitRouter } from './units/unit.routes.js';
import { expenseRouter } from './expenses/expense.routes.js';

/**
 * API v1 router. Domain modules are mounted here phase by phase.
 */
export const apiRouter: Router = Router();

apiRouter.use('/auth', authRouter);
apiRouter.use('/owner', ownerRouter);
apiRouter.use('/devices', deviceRouter);
apiRouter.use('/device-requests', deviceRequestRouter);
apiRouter.use('/property', propertyRouter);
apiRouter.use('/units', unitRouter);
apiRouter.use('/tenants', tenantRouter);
apiRouter.use('/tenancies', tenancyRouter);
apiRouter.use('/rent-invoices', rentRouter);
apiRouter.use('/payments', paymentRouter);
apiRouter.use('/dashboard', dashboardRouter);
apiRouter.use('/settings', settingsRouter);
apiRouter.use('/notifications', notificationRouter);
apiRouter.use('/push', pushRouter);
apiRouter.use('/rent-increases', increaseRouter);
apiRouter.use('/reports', reportsRouter);
apiRouter.use('/expenses', expenseRouter);
