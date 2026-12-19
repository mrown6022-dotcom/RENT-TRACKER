import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateQuery } from '../../middleware/validate.js';
import { z } from 'zod';
import * as reportsController from './reports.controller.js';

const monthlyQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Use YYYY-MM format'),
  format: z.enum(['json', 'pdf', 'csv', 'xlsx']).default('json'),
});

const yearlyQuerySchema = z.object({
  year: z.string().regex(/^\d{4}$/, 'Use YYYY format'),
  format: z.enum(['json', 'pdf', 'csv', 'xlsx']).default('json'),
});

const tenantQuerySchema = z.object({
  tenantId: z.string().min(1),
  format: z.enum(['json', 'pdf', 'csv', 'xlsx']).default('json'),
});

const unitQuerySchema = z.object({
  unitId: z.string().min(1),
  format: z.enum(['json', 'pdf', 'csv', 'xlsx']).default('json'),
});

const outstandingQuerySchema = z.object({
  format: z.enum(['json', 'pdf', 'csv', 'xlsx']).default('json'),
});

const historyQuerySchema = z.object({
  tenantId: z.string().optional(),
  unitId: z.string().optional(),
  from: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  format: z.enum(['json', 'pdf', 'csv', 'xlsx']).default('json'),
});

const depositQuerySchema = z.object({
  tenantId: z.string().optional(),
  unitId: z.string().optional(),
  format: z.enum(['json', 'pdf', 'csv', 'xlsx']).default('json'),
});

const expenseQuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  category: z.string().optional(),
  format: z.enum(['json', 'pdf', 'csv', 'xlsx']).default('json'),
});

const incomeSummaryQuerySchema = z.object({
  year: z.string().regex(/^\d{4}$/).optional(),
  format: z.enum(['json', 'pdf', 'csv', 'xlsx']).default('json'),
});

export const reportsRouter: Router = Router();
reportsRouter.use(requireAuth);
reportsRouter.get('/monthly', validateQuery(monthlyQuerySchema), reportsController.getMonthlyReport);
reportsRouter.get('/yearly', validateQuery(yearlyQuerySchema), reportsController.getYearlyReport);
reportsRouter.get('/tenant', validateQuery(tenantQuerySchema), reportsController.getTenantReport);
reportsRouter.get('/unit', validateQuery(unitQuerySchema), reportsController.getUnitReport);
reportsRouter.get('/outstanding', validateQuery(outstandingQuerySchema), reportsController.getOutstandingReport);
reportsRouter.get('/payment-history', validateQuery(historyQuerySchema), reportsController.getPaymentHistoryReport);
reportsRouter.get('/deposits', validateQuery(depositQuerySchema), reportsController.getDepositsReport);
reportsRouter.get('/expenses', validateQuery(expenseQuerySchema), reportsController.getExpensesReport);
reportsRouter.get('/income-summary', validateQuery(incomeSummaryQuerySchema), reportsController.getIncomeSummaryReport);