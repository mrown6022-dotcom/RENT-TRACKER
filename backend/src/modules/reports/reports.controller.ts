import type { Request, Response } from 'express';
import { sendSuccess, sendError } from '../../utils/apiResponse.js';
import { getAuthUser } from '../auth/auth.helpers.js';
import * as reportsService from './reports.service.js';

function setDownloadHeaders(res: Response, filename: string, contentType: string): void {
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
}

export async function getMonthlyReport(req: Request, res: Response): Promise<void> {
  try {
    const user = getAuthUser(req);
    const { month, format } = req.query;
    console.log('[reports] getMonthlyReport:', { ownerId: user.id, month, format });
    const data = await reportsService.getMonthlyReport(user.id, month as string);
    console.log('[reports] getMonthlyReport data:', { detailsCount: data.details?.length, totals: data.summary });

    if (format === 'pdf') {
      const pdf = await reportsService.generateMonthlyPDF(data);
      setDownloadHeaders(res, `monthly-report-${month}.pdf`, 'application/pdf');
      pdf.pipe(res);
      pdf.end();
      return;
    }
    if (format === 'csv') {
      const csv = reportsService.generateMonthlyCSV(data);
      setDownloadHeaders(res, `monthly-report-${month}.csv`, 'text/csv');
      res.send(csv);
      return;
    }
    if (format === 'xlsx') {
      const buffer = await reportsService.generateMonthlyXLSX(data);
      setDownloadHeaders(res, `monthly-report-${month}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.send(buffer);
      return;
    }
    sendSuccess(res, data);
  } catch (error) {
    console.error('[reports] getMonthlyReport error:', error);
    sendError(res, error as Error);
  }
}

export async function getYearlyReport(req: Request, res: Response): Promise<void> {
  try {
    const user = getAuthUser(req);
    const { year, format } = req.query;
    console.log('[reports] getYearlyReport:', { ownerId: user.id, year, format });
    const data = await reportsService.getYearlyReport(user.id, Number(year as string));

    if (format === 'pdf') {
      const pdf = await reportsService.generateYearlyPDF(data);
      setDownloadHeaders(res, `yearly-report-${year}.pdf`, 'application/pdf');
      pdf.pipe(res);
      pdf.end();
      return;
    }
    if (format === 'csv') {
      const csv = reportsService.generateYearlyCSV(data);
      setDownloadHeaders(res, `yearly-report-${year}.csv`, 'text/csv');
      res.send(csv);
      return;
    }
    if (format === 'xlsx') {
      const buffer = await reportsService.generateYearlyXLSX(data);
      setDownloadHeaders(res, `yearly-report-${year}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.send(buffer);
      return;
    }
    sendSuccess(res, data);
  } catch (error) {
    console.error('[reports] getYearlyReport error:', error);
    sendError(res, error as Error);
  }
}

export async function getTenantReport(req: Request, res: Response): Promise<void> {
  try {
    const user = getAuthUser(req);
    const { tenantId, format } = req.query;
    console.log('[reports] getTenantReport:', { ownerId: user.id, tenantId, format });
    const data = await reportsService.getTenantReport(user.id, tenantId as string);

    if (format === 'pdf') {
      const pdf = await reportsService.generateTenantPDF(data);
      setDownloadHeaders(res, `tenant-report-${tenantId}.pdf`, 'application/pdf');
      pdf.pipe(res);
      pdf.end();
      return;
    }
    if (format === 'csv') {
      const csv = reportsService.generateTenantCSV(data);
      setDownloadHeaders(res, `tenant-report-${tenantId}.csv`, 'text/csv');
      res.send(csv);
      return;
    }
    if (format === 'xlsx') {
      const buffer = await reportsService.generateTenantXLSX(data);
      setDownloadHeaders(res, `tenant-report-${tenantId}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.send(buffer);
      return;
    }
    sendSuccess(res, data);
  } catch (error) {
    console.error('[reports] getTenantReport error:', error);
    sendError(res, error as Error);
  }
}

export async function getUnitReport(req: Request, res: Response): Promise<void> {
  try {
    const user = getAuthUser(req);
    const { unitId, format } = req.query;
    console.log('[reports] getUnitReport:', { ownerId: user.id, unitId, format });
    const data = await reportsService.getUnitReport(user.id, unitId as string);

    if (format === 'pdf') {
      const pdf = await reportsService.generateUnitPDF(data);
      setDownloadHeaders(res, `unit-report-${unitId}.pdf`, 'application/pdf');
      pdf.pipe(res);
      pdf.end();
      return;
    }
    if (format === 'csv') {
      const csv = reportsService.generateUnitCSV(data);
      setDownloadHeaders(res, `unit-report-${unitId}.csv`, 'text/csv');
      res.send(csv);
      return;
    }
    if (format === 'xlsx') {
      const buffer = await reportsService.generateUnitXLSX(data);
      setDownloadHeaders(res, `unit-report-${unitId}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.send(buffer);
      return;
    }
    sendSuccess(res, data);
  } catch (error) {
    console.error('[reports] getUnitReport error:', error);
    sendError(res, error as Error);
  }
}

export async function getOutstandingReport(req: Request, res: Response): Promise<void> {
  try {
    const user = getAuthUser(req);
    const { format } = req.query;
    console.log('[reports] getOutstandingReport:', { ownerId: user.id, format });
    const data = await reportsService.getOutstandingReport(user.id);

    if (format === 'pdf') {
      const pdf = await reportsService.generateOutstandingPDF(data);
      setDownloadHeaders(res, 'outstanding-report.pdf', 'application/pdf');
      pdf.pipe(res);
      pdf.end();
      return;
    }
    if (format === 'csv') {
      const csv = reportsService.generateOutstandingCSV(data);
      setDownloadHeaders(res, 'outstanding-report.csv', 'text/csv');
      res.send(csv);
      return;
    }
    if (format === 'xlsx') {
      const buffer = await reportsService.generateOutstandingXLSX(data);
      setDownloadHeaders(res, 'outstanding-report.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.send(buffer);
      return;
    }
    sendSuccess(res, data);
  } catch (error) {
    console.error('[reports] getOutstandingReport error:', error);
    sendError(res, error as Error);
  }
}

export async function getPaymentHistoryReport(req: Request, res: Response): Promise<void> {
  try {
    const user = getAuthUser(req);
    const { tenantId, unitId, from, to, format } = req.query;
    console.log('[reports] getPaymentHistoryReport:', { ownerId: user.id, tenantId, unitId, from, to, format });
    const data = await reportsService.getPaymentHistoryReport(user.id, {
      tenantId: tenantId as string,
      unitId: unitId as string,
      from: from as string,
      to: to as string,
    });

    if (format === 'pdf') {
      const pdf = await reportsService.generatePaymentHistoryPDF(data);
      setDownloadHeaders(res, 'payment-history.pdf', 'application/pdf');
      pdf.pipe(res);
      pdf.end();
      return;
    }
    if (format === 'csv') {
      const csv = reportsService.generatePaymentHistoryCSV(data);
      setDownloadHeaders(res, 'payment-history.csv', 'text/csv');
      res.send(csv);
      return;
    }
    if (format === 'xlsx') {
      const buffer = await reportsService.generatePaymentHistoryXLSX(data);
      setDownloadHeaders(res, 'payment-history.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.send(buffer);
      return;
    }
    sendSuccess(res, data);
  } catch (error) {
    console.error('[reports] getPaymentHistoryReport error:', error);
    sendError(res, error as Error);
  }
}

export async function getDepositsReport(req: Request, res: Response): Promise<void> {
  try {
    const user = getAuthUser(req);
    const { tenantId, unitId, format } = req.query;
    console.log('[reports] getDepositsReport:', { ownerId: user.id, tenantId, unitId, format });
    const data = await reportsService.getDepositsReport(user.id, {
      tenantId: tenantId as string,
      unitId: unitId as string,
    });

    if (format === 'pdf') {
      const pdf = await reportsService.generateDepositsPDF(data);
      setDownloadHeaders(res, 'deposits-report.pdf', 'application/pdf');
      pdf.pipe(res);
      pdf.end();
      return;
    }
    if (format === 'csv') {
      const csv = reportsService.generateDepositsCSV(data);
      setDownloadHeaders(res, 'deposits-report.csv', 'text/csv');
      res.send(csv);
      return;
    }
    if (format === 'xlsx') {
      const buffer = await reportsService.generateDepositsXLSX(data);
      setDownloadHeaders(res, 'deposits-report.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.send(buffer);
      return;
    }
    sendSuccess(res, data);
  } catch (error) {
    console.error('[reports] getDepositsReport error:', error);
    sendError(res, error as Error);
  }
}

export async function getExpensesReport(req: Request, res: Response): Promise<void> {
  try {
    const user = getAuthUser(req);
    const { from, to, category, format } = req.query;
    console.log('[reports] getExpensesReport:', { ownerId: user.id, from, to, category, format });
    const data = await reportsService.getExpensesReport(user.id, {
      from: from as string,
      to: to as string,
      category: category as string,
    });

    if (format === 'pdf') {
      const pdf = await reportsService.generateExpensesPDF(data);
      setDownloadHeaders(res, 'expenses-report.pdf', 'application/pdf');
      pdf.pipe(res);
      pdf.end();
      return;
    }
    if (format === 'csv') {
      const csv = reportsService.generateExpensesCSV(data);
      setDownloadHeaders(res, 'expenses-report.csv', 'text/csv');
      res.send(csv);
      return;
    }
    if (format === 'xlsx') {
      const buffer = await reportsService.generateExpensesXLSX(data);
      setDownloadHeaders(res, 'expenses-report.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.send(buffer);
      return;
    }
    sendSuccess(res, data);
  } catch (error) {
    console.error('[reports] getExpensesReport error:', error);
    sendError(res, error as Error);
  }
}

export async function getIncomeSummaryReport(req: Request, res: Response): Promise<void> {
  try {
    const user = getAuthUser(req);
    const { year, format } = req.query;
    console.log('[reports] getIncomeSummaryReport:', { ownerId: user.id, year, format });
    const data = await reportsService.getIncomeSummaryReport(user.id, year ? Number(year as string) : undefined);

    if (format === 'pdf') {
      const pdf = await reportsService.generateIncomeSummaryPDF(data);
      setDownloadHeaders(res, `income-summary-${year || 'all'}.pdf`, 'application/pdf');
      pdf.pipe(res);
      pdf.end();
      return;
    }
    if (format === 'csv') {
      const csv = reportsService.generateIncomeSummaryCSV(data);
      setDownloadHeaders(res, `income-summary-${year || 'all'}.csv`, 'text/csv');
      res.send(csv);
      return;
    }
    if (format === 'xlsx') {
      const buffer = await reportsService.generateIncomeSummaryXLSX(data);
      setDownloadHeaders(res, `income-summary-${year || 'all'}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.send(buffer);
      return;
    }
    sendSuccess(res, data);
  } catch (error) {
    console.error('[reports] getIncomeSummaryReport error:', error);
    sendError(res, error as Error);
  }
}