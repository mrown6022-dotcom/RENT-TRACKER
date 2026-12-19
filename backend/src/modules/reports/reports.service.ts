import type { Types } from 'mongoose';
import PDFDocument from 'pdfkit';
import { assertObjectId } from '../../utils/objectId.js';
import { formatPKR, formatMonthLabel } from '../../utils/format.js';
import { RentInvoiceModel } from '../rent/rentInvoice.model.js';
import { PaymentModel } from '../payments/payment.model.js';
import { TenancyModel } from '../tenancies/tenancy.model.js';
import { TenantModel } from '../tenants/tenant.model.js';
import { RentalUnitModel } from '../units/unit.model.js';
import { DepositModel } from '../deposits/deposit.model.js';
import { ExpenseModel } from '../expenses/expense.model.js';
import { toInvoiceDto } from '../rent/rent.dto.js';
import { currentMonthKarachi, isValidMonth, yearMonths } from '../../utils/dates.js';
import { percentage } from '../../utils/money.js';

interface ReportTenant {
  _id: string;
  fullName: string;
  phone: string;
}

interface ReportUnit {
  _id: string;
  name: string;
  unitNumber: string;
}

async function getTenantMap(ownerId: Types.ObjectId): Promise<Map<string, ReportTenant>> {
  const tenants = await TenantModel.find({ ownerId }).select('fullName phone').lean();
  return new Map(tenants.map((t) => [t._id.toString(), { _id: t._id.toString(), fullName: t.fullName, phone: t.phone }]));
}

async function getUnitMap(ownerId: Types.ObjectId): Promise<Map<string, ReportUnit>> {
  const units = await RentalUnitModel.find({ ownerId }).select('name unitNumber').lean();
  return new Map(units.map((u) => [u._id.toString(), { _id: u._id.toString(), name: u.name, unitNumber: u.unitNumber }]));
}

async function getInvoicesForMonth(ownerId: Types.ObjectId, month: string) {
  const invoices = await RentInvoiceModel.find({ ownerId, billingMonth: month }).lean();
  return invoices.map((invoice) => toInvoiceDto(invoice));
}

async function getAllInvoices(ownerId: Types.ObjectId) {
  const invoices = await RentInvoiceModel.find({ ownerId }).lean();
  return invoices.map((invoice) => toInvoiceDto(invoice));
}

async function getPayments(ownerId: Types.ObjectId, filters: { tenantId?: string; unitId?: string; from?: string; to?: string } = {}) {
  const query: Record<string, unknown> = { ownerId, status: 'active' };
  if (filters.tenantId) query.tenantId = assertObjectId(filters.tenantId);
  if (filters.unitId) query.unitId = assertObjectId(filters.unitId);
  if (filters.from) query.paidAt = { $gte: new Date(`${filters.from}-01`) };
  if (filters.to) {
    const endDate = new Date(`${filters.to}-01`);
    endDate.setMonth(endDate.getMonth() + 1);
    query.paidAt = { ...(query.paidAt as object), $lt: endDate };
  }
  return PaymentModel.find(query).sort({ paidAt: 1 }).lean();
}

function escapeCSV(val: string): string {
  return `"${val.replace(/"/g, '""')}"`;
}

function generateCSV(headers: string[], rows: string[][]): string {
  return [headers.map(escapeCSV).join(','), ...rows.map((r) => r.map(escapeCSV).join(','))].join('\n');
}

async function generateXLSX(headers: string[], rows: string[][]): Promise<Buffer> {
  const xml = generateXLSXXML(headers, rows);
  return Buffer.from(xml, 'utf-8');
}

function generateXLSXXML(headers: string[], rows: string[][]): string {
  const escapeXML = (val: string) => val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

  const headerRow = headers.map(h => `<c r="${colIndexToLetter(headers.indexOf(h))}1" t="inlineStr"><is><t>${escapeXML(h)}</t></is></c>`).join('');
  const dataRows = rows.map((row, rowIdx) => {
    const cells = row.map((cell, colIdx) => `<c r="${colIndexToLetter(colIdx)}${rowIdx + 2}" t="inlineStr"><is><t>${escapeXML(cell)}</t></is></c>`).join('');
    return `<row r="${rowIdx + 2}">${cells}</row>`;
  }).join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    <row r="1">${headerRow}</row>
    ${dataRows}
  </sheetData>
</worksheet>`;
}

function colIndexToLetter(index: number): string {
  let letter = '';
  while (index >= 0) {
    letter = String.fromCharCode(65 + (index % 26)) + letter;
    index = Math.floor(index / 26) - 1;
  }
  return letter;
}

export async function getMonthlyReport(ownerId: string, month: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  if (!isValidMonth(month)) throw new Error('Invalid month format');

  const [tenantMap, unitMap, invoices] = await Promise.all([
    getTenantMap(ownerObjectId),
    getUnitMap(ownerObjectId),
    getInvoicesForMonth(ownerObjectId, month),
  ]);

  const expectedPaisa = invoices.reduce((sum, inv) => sum + inv.expectedPaisa, 0);
  const collectedPaisa = invoices.reduce((sum, inv) => sum + inv.paidPaisa, 0);
  const outstandingPaisa = invoices.reduce((sum, inv) => sum + inv.balancePaisa, 0);

  const details = invoices.map((invoice) => {
    const tenant = tenantMap.get(invoice.tenantId);
    const unit = unitMap.get(invoice.unitId);
    return {
      tenantName: tenant?.fullName ?? 'Unknown',
      unitName: unit?.name ?? 'Unknown',
      unitNumber: unit?.unitNumber ?? '',
      billingMonth: invoice.billingMonth,
      expected: formatPKR(invoice.expectedPaisa),
      paid: formatPKR(invoice.paidPaisa),
      balance: formatPKR(invoice.balancePaisa),
      status: invoice.status,
      dueDate: new Date(invoice.dueDate).toLocaleDateString('en-GB'),
    };
  });

  return {
    month,
    monthLabel: formatMonthLabel(month),
    generatedAt: new Date().toISOString(),
    summary: {
      expected: formatPKR(expectedPaisa),
      collected: formatPKR(collectedPaisa),
      outstanding: formatPKR(outstandingPaisa),
      collectionRate: percentage(collectedPaisa, expectedPaisa)?.toFixed(1) ?? 'N/A',
      totalInvoices: invoices.length,
      paidCount: invoices.filter((i) => i.status === 'paid').length,
      partialCount: invoices.filter((i) => i.status === 'partial').length,
      overdueCount: invoices.filter((i) => i.status === 'overdue').length,
      pendingCount: invoices.filter((i) => i.status === 'pending').length,
    },
    details,
  };
}

export async function getYearlyReport(ownerId: string, year: number) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const months = yearMonths(year);

  const allInvoices = await getAllInvoices(ownerObjectId);

  const yearInvoices = allInvoices.filter((inv) => inv.billingMonth.startsWith(String(year)));
  const expectedPaisa = yearInvoices.reduce((sum, inv) => sum + inv.expectedPaisa, 0);
  const collectedPaisa = yearInvoices.reduce((sum, inv) => sum + inv.paidPaisa, 0);
  const outstandingPaisa = yearInvoices.reduce((sum, inv) => sum + inv.balancePaisa, 0);

  const monthlyBreakdown = months.map((month) => {
    const monthInvoices = yearInvoices.filter((inv) => inv.billingMonth === month);
    const monthExpected = monthInvoices.reduce((sum, inv) => sum + inv.expectedPaisa, 0);
    const monthCollected = monthInvoices.reduce((sum, inv) => sum + inv.paidPaisa, 0);
    return {
      month,
      monthLabel: formatMonthLabel(month),
      expected: formatPKR(monthExpected),
      collected: formatPKR(monthCollected),
      outstanding: formatPKR(Math.max(0, monthExpected - monthCollected)),
      collectionRate: percentage(monthCollected, monthExpected)?.toFixed(1) ?? 'N/A',
    };
  });

  return {
    year,
    generatedAt: new Date().toISOString(),
    summary: {
      expected: formatPKR(expectedPaisa),
      collected: formatPKR(collectedPaisa),
      outstanding: formatPKR(outstandingPaisa),
      collectionRate: percentage(collectedPaisa, expectedPaisa)?.toFixed(1) ?? 'N/A',
    },
    monthlyBreakdown,
  };
}

export async function getTenantReport(ownerId: string, tenantId: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const tenantObjectId = assertObjectId(tenantId, 'Tenant not found');

  const [tenant, tenancies, invoices, payments] = await Promise.all([
    TenantModel.findOne({ _id: tenantObjectId, ownerId: ownerObjectId }).lean(),
    TenancyModel.find({ ownerId: ownerObjectId, tenantId: tenantObjectId }).lean(),
    RentInvoiceModel.find({ ownerId: ownerObjectId, tenantId: tenantObjectId }).lean(),
    PaymentModel.find({ ownerId: ownerObjectId, tenantId: tenantObjectId, status: 'active' }).sort({ paidAt: 1 }).lean(),
  ]);

  if (!tenant) throw new Error('Tenant not found');

  const tenantInvoices = invoices.map((inv) => toInvoiceDto(inv));
  const totalExpected = tenantInvoices.reduce((sum, inv) => sum + inv.expectedPaisa, 0);
  const totalPaid = tenantInvoices.reduce((sum, inv) => sum + inv.paidPaisa, 0);
  const totalOutstanding = tenantInvoices.reduce((sum, inv) => sum + inv.balancePaisa, 0);

  const tenancyIds = tenancies.map((t) => t._id.toString());
  const relevantPayments = payments.filter((p) => tenancyIds.includes(p.tenancyId.toString()));

  return {
    tenant: {
      id: tenant._id.toString(),
      name: tenant.fullName,
      phone: tenant.phone,
      cnic: tenant.cnic,
      emergencyContact: tenant.emergencyContact,
    },
    generatedAt: new Date().toISOString(),
    summary: {
      totalExpected: formatPKR(totalExpected),
      totalPaid: formatPKR(totalPaid),
      totalOutstanding: formatPKR(totalOutstanding),
      collectionRate: percentage(totalPaid, totalExpected)?.toFixed(1) ?? 'N/A',
      totalInvoices: tenantInvoices.length,
    },
    invoices: tenantInvoices.map((inv) => ({
      billingMonth: inv.billingMonth,
      expected: formatPKR(inv.expectedPaisa),
      paid: formatPKR(inv.paidPaisa),
      balance: formatPKR(inv.balancePaisa),
      status: inv.status,
      dueDate: new Date(inv.dueDate).toLocaleDateString('en-GB'),
    })),
    payments: relevantPayments.map((p) => ({
      receiptNumber: p.receiptNumber,
      date: new Date(p.paidAt).toLocaleDateString('en-GB'),
      amount: formatPKR(p.amountPaisa),
      method: p.method,
      reference: p.reference,
    })),
  };
}

export async function getUnitReport(ownerId: string, unitId: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const unitObjectId = assertObjectId(unitId, 'Unit not found');

  const [unit, invoices, payments] = await Promise.all([
    RentalUnitModel.findOne({ _id: unitObjectId, ownerId: ownerObjectId }).lean(),
    RentInvoiceModel.find({ ownerId: ownerObjectId, unitId: unitObjectId }).lean(),
    PaymentModel.find({ ownerId: ownerObjectId, unitId: unitObjectId, status: 'active' }).sort({ paidAt: 1 }).lean(),
  ]);

  if (!unit) throw new Error('Unit not found');

  const unitInvoices = invoices.map((inv) => toInvoiceDto(inv));
  const totalExpected = unitInvoices.reduce((sum, inv) => sum + inv.expectedPaisa, 0);
  const totalPaid = unitInvoices.reduce((sum, inv) => sum + inv.paidPaisa, 0);
  const totalOutstanding = unitInvoices.reduce((sum, inv) => sum + inv.balancePaisa, 0);

  return {
    unit: {
      id: unit._id.toString(),
      name: unit.name,
      unitNumber: unit.unitNumber,
      floor: unit.floor,
      monthlyRent: formatPKR(unit.monthlyRentPaisa),
    },
    generatedAt: new Date().toISOString(),
    summary: {
      totalExpected: formatPKR(totalExpected),
      totalPaid: formatPKR(totalPaid),
      totalOutstanding: formatPKR(totalOutstanding),
      collectionRate: percentage(totalPaid, totalExpected)?.toFixed(1) ?? 'N/A',
      totalInvoices: unitInvoices.length,
    },
    invoices: unitInvoices.map((inv) => ({
      billingMonth: inv.billingMonth,
      tenantId: inv.tenantId,
      expected: formatPKR(inv.expectedPaisa),
      paid: formatPKR(inv.paidPaisa),
      balance: formatPKR(inv.balancePaisa),
      status: inv.status,
      dueDate: new Date(inv.dueDate).toLocaleDateString('en-GB'),
    })),
    payments: payments.map((p) => ({
      receiptNumber: p.receiptNumber,
      date: new Date(p.paidAt).toLocaleDateString('en-GB'),
      amount: formatPKR(p.amountPaisa),
      method: p.method,
    })),
  };
}

export async function getOutstandingReport(ownerId: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const currentMonth = currentMonthKarachi();

  const [tenantMap, unitMap, invoices] = await Promise.all([
    getTenantMap(ownerObjectId),
    getUnitMap(ownerObjectId),
    getAllInvoices(ownerObjectId),
  ]);

  const unpaidInvoices = invoices.filter((inv) => inv.balancePaisa > 0 && inv.billingMonth <= currentMonth);
  const totalOutstanding = unpaidInvoices.reduce((sum, inv) => sum + inv.balancePaisa, 0);
  const overdueInvoices = unpaidInvoices.filter((inv) => inv.status === 'overdue');
  const overdueAmount = overdueInvoices.reduce((sum, inv) => sum + inv.balancePaisa, 0);

  const byTenant = new Map<string, { tenantName: string; tenantPhone: string; totalOutstanding: number; invoices: typeof unpaidInvoices }>();
  for (const inv of unpaidInvoices) {
    const tenant = tenantMap.get(inv.tenantId);
    const key = inv.tenantId;
    if (!byTenant.has(key)) {
      byTenant.set(key, { tenantName: tenant?.fullName ?? 'Unknown', tenantPhone: tenant?.phone ?? '', totalOutstanding: 0, invoices: [] });
    }
    const entry = byTenant.get(key)!;
    entry.totalOutstanding += inv.balancePaisa;
    entry.invoices.push(inv);
  }

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalOutstanding: formatPKR(totalOutstanding),
      overdueAmount: formatPKR(overdueAmount),
      overdueCount: overdueInvoices.length,
      totalUnpaidInvoices: unpaidInvoices.length,
      affectedTenants: byTenant.size,
    },
    byTenant: [...byTenant.entries()].map(([tenantId, data]) => ({
      tenantId,
      tenantName: data.tenantName,
      tenantPhone: data.tenantPhone,
      totalOutstanding: formatPKR(data.totalOutstanding),
      invoiceCount: data.invoices.length,
      overdueCount: data.invoices.filter((i) => i.status === 'overdue').length,
    })).sort((a, b) => b.totalOutstanding.localeCompare(a.totalOutstanding)),
    details: unpaidInvoices.map((inv) => {
      const tenant = tenantMap.get(inv.tenantId);
      const unit = unitMap.get(inv.unitId);
      return {
        tenantName: tenant?.fullName ?? 'Unknown',
        unitName: unit?.name ?? 'Unknown',
        billingMonth: inv.billingMonth,
        expected: formatPKR(inv.expectedPaisa),
        paid: formatPKR(inv.paidPaisa),
        balance: formatPKR(inv.balancePaisa),
        status: inv.status,
        dueDate: new Date(inv.dueDate).toLocaleDateString('en-GB'),
      };
    }),
  };
}

export async function getPaymentHistoryReport(ownerId: string, filters: { tenantId?: string; unitId?: string; from?: string; to?: string }) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const [tenantMap, unitMap, payments] = await Promise.all([
    getTenantMap(ownerObjectId),
    getUnitMap(ownerObjectId),
    getPayments(ownerObjectId, filters),
  ]);

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalPayments: payments.length,
      totalAmount: formatPKR(payments.reduce((sum, p) => sum + p.amountPaisa, 0)),
    },
    payments: payments.map((p) => ({
      receiptNumber: p.receiptNumber,
      date: new Date(p.paidAt).toLocaleDateString('en-GB'),
      tenantName: tenantMap.get(p.tenantId.toString())?.fullName ?? 'Unknown',
      unitName: unitMap.get(p.unitId.toString())?.name ?? 'Unknown',
      amount: formatPKR(p.amountPaisa),
      method: p.method,
      reference: p.reference,
      notes: p.notes,
    })),
  };
}

export async function getDepositsReport(ownerId: string, filters: { tenantId?: string; unitId?: string }) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const query: Record<string, unknown> = { ownerId: ownerObjectId };
  if (filters.tenantId) query.tenantId = assertObjectId(filters.tenantId);
  if (filters.unitId) query.unitId = assertObjectId(filters.unitId);

  const [tenantMap, unitMap, deposits] = await Promise.all([
    getTenantMap(ownerObjectId),
    getUnitMap(ownerObjectId),
    DepositModel.find(query).lean(),
  ]);

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalDeposits: deposits.length,
      totalInitial: formatPKR(deposits.reduce((sum, d) => sum + d.initialAmountPaisa, 0)),
      totalBalance: formatPKR(deposits.reduce((sum, d) => sum + d.balancePaisa, 0)),
      totalDeducted: formatPKR(deposits.reduce((sum, d) => sum + d.deductions.reduce((s, ded) => s + ded.amountPaisa, 0), 0)),
      totalRefunded: formatPKR(deposits.reduce((sum, d) => sum + d.refunds.reduce((s, ref) => s + ref.amountPaisa, 0), 0)),
    },
    deposits: deposits.map((d) => ({
      tenantName: tenantMap.get(d.tenantId.toString())?.fullName ?? 'Unknown',
      unitName: unitMap.get(d.unitId.toString())?.name ?? 'Unknown',
      initialAmount: formatPKR(d.initialAmountPaisa),
      receivedDate: new Date(d.receivedDate).toLocaleDateString('en-GB'),
      balance: formatPKR(d.balancePaisa),
      deductions: d.deductions.map((ded) => ({
        amount: formatPKR(ded.amountPaisa),
        reason: ded.reason,
        date: new Date(ded.date).toLocaleDateString('en-GB'),
      })),
      refunds: d.refunds.map((ref) => ({
        amount: formatPKR(ref.amountPaisa),
        date: new Date(ref.date).toLocaleDateString('en-GB'),
        notes: ref.notes,
      })),
    })),
  };
}

export async function getExpensesReport(ownerId: string, filters: { from?: string; to?: string; category?: string }) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const query: Record<string, unknown> = { ownerId: ownerObjectId };
  if (filters.from) query.date = { $gte: new Date(`${filters.from}-01`) };
  if (filters.to) {
    const endDate = new Date(`${filters.to}-01`);
    endDate.setMonth(endDate.getMonth() + 1);
    query.date = { ...(query.date as object), $lt: endDate };
  }
  if (filters.category) query.category = filters.category;

  const [unitMap, expenses] = await Promise.all([
    getUnitMap(ownerObjectId),
    ExpenseModel.find(query).sort({ date: -1 }).lean(),
  ]);

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalExpenses: expenses.length,
      totalAmount: formatPKR(expenses.reduce((sum, e) => sum + e.amountPaisa, 0)),
    },
    expenses: expenses.map((e) => ({
      category: e.category,
      date: new Date(e.date).toLocaleDateString('en-GB'),
      amount: formatPKR(e.amountPaisa),
      unitName: e.unitId ? unitMap.get(e.unitId.toString())?.name ?? 'Unknown' : 'Unknown',
      description: e.description,
    })),
  };
}

export async function getIncomeSummaryReport(ownerId: string, year?: number) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const currentYear = year ?? new Date().getFullYear();
  const months = yearMonths(currentYear);

  const [allInvoices, allPayments, expenses] = await Promise.all([
    getAllInvoices(ownerObjectId),
    getPayments(ownerObjectId),
    ExpenseModel.find({ ownerId: ownerObjectId }).lean(),
  ]);

  const yearInvoices = allInvoices.filter((inv) => inv.billingMonth.startsWith(String(currentYear)));
  const yearPayments = allPayments.filter((p) => p.paidAt.toISOString().startsWith(String(currentYear)));
  const yearExpenses = expenses.filter((e) => e.date.toISOString().startsWith(String(currentYear)));

  const totalExpected = yearInvoices.reduce((sum, inv) => sum + inv.expectedPaisa, 0);
  const totalCollected = yearPayments.reduce((sum, p) => sum + p.amountPaisa, 0);
  const totalExpenses = yearExpenses.reduce((sum, e) => sum + e.amountPaisa, 0);
  const netIncome = totalCollected - totalExpenses;

  const monthlyBreakdown = months.map((month) => {
    const monthInvoices = yearInvoices.filter((inv) => inv.billingMonth === month);
    const monthPayments = yearPayments.filter((p) => p.paidAt.toISOString().startsWith(month));
    const monthExpenses = yearExpenses.filter((e) => e.date.toISOString().startsWith(month));

    return {
      month,
      monthLabel: formatMonthLabel(month),
      expected: formatPKR(monthInvoices.reduce((sum, inv) => sum + inv.expectedPaisa, 0)),
      collected: formatPKR(monthPayments.reduce((sum, p) => sum + p.amountPaisa, 0)),
      expenses: formatPKR(monthExpenses.reduce((sum, e) => sum + e.amountPaisa, 0)),
      net: formatPKR(
        monthPayments.reduce((sum, p) => sum + p.amountPaisa, 0) -
        monthExpenses.reduce((sum, e) => sum + e.amountPaisa, 0)
      ),
    };
  });

  return {
    year: currentYear,
    generatedAt: new Date().toISOString(),
    summary: {
      totalExpected: formatPKR(totalExpected),
      totalCollected: formatPKR(totalCollected),
      totalExpenses: formatPKR(totalExpenses),
      netIncome: formatPKR(netIncome),
    },
    monthlyBreakdown,
  };
}

function addTable(doc: PDFKit.PDFDocument, headers: string[], rows: string[][], colWidths: number[]) {
  const startX = doc.x;
  let y = doc.y;

  doc.font('Helvetica-Bold');
  headers.forEach((header, i) => {
    doc.text(header, startX + colWidths.slice(0, i).reduce((a, b) => a + b, 0), y, { width: colWidths[i], align: 'left' });
  });
  y += 20;

  doc.font('Helvetica');
  for (const row of rows) {
    if (y > doc.page.height - 80) {
      doc.addPage();
      y = doc.y;
    }
    row.forEach((cell, i) => {
      doc.text(cell, startX + colWidths.slice(0, i).reduce((a, b) => a + b, 0), y, { width: colWidths[i], align: 'left' });
    });
    y += 18;
  }
  doc.y = y + 10;
}

function generateMonthlyPDFInternal(data: Awaited<ReturnType<typeof getMonthlyReport>>) {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  doc.fontSize(18).text('Monthly Rent Report', { align: 'center' });
  doc.moveDown();
  doc.fontSize(12).text(`Period: ${data.monthLabel}`, { align: 'center' });
  doc.moveDown(0.5);
  doc.fontSize(10).text(`Generated: ${new Date(data.generatedAt).toLocaleDateString('en-GB')}`, { align: 'center' });
  doc.moveDown();

  doc.fontSize(14).text('Summary', { underline: true });
  doc.moveDown(0.5);
  const summaryRows = [
    ['Expected Rent', data.summary.expected],
    ['Collected', data.summary.collected],
    ['Outstanding', data.summary.outstanding],
    ['Collection Rate', `${data.summary.collectionRate}%`],
    ['Total Invoices', data.summary.totalInvoices.toString()],
    ['Paid', data.summary.paidCount.toString()],
    ['Partial', data.summary.partialCount.toString()],
    ['Overdue', data.summary.overdueCount.toString()],
    ['Pending', data.summary.pendingCount.toString()],
  ];
  addTable(doc, ['Metric', 'Value'], summaryRows, [250, 200]);
  doc.moveDown();

  doc.fontSize(14).text('Invoice Details', { underline: true });
  doc.moveDown(0.5);
  const detailHeaders = ['Tenant', 'Unit', 'Month', 'Expected', 'Paid', 'Balance', 'Status', 'Due Date'];
  const detailWidths = [100, 80, 70, 70, 70, 70, 60, 70];
  const detailRows = data.details.map((d) => [
    d.tenantName, d.unitName, d.billingMonth, d.expected, d.paid, d.balance, d.status, d.dueDate,
  ]);
  addTable(doc, detailHeaders, detailRows, detailWidths);

  return doc;
}

function generateYearlyPDFInternal(data: Awaited<ReturnType<typeof getYearlyReport>>) {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  doc.fontSize(18).text('Yearly Rent Report', { align: 'center' });
  doc.moveDown();
  doc.fontSize(12).text(`Year: ${data.year}`, { align: 'center' });
  doc.moveDown(0.5);
  doc.fontSize(10).text(`Generated: ${new Date(data.generatedAt).toLocaleDateString('en-GB')}`, { align: 'center' });
  doc.moveDown();

  doc.fontSize(14).text('Summary', { underline: true });
  doc.moveDown(0.5);
  const summaryRows = [
    ['Expected Rent', data.summary.expected],
    ['Collected', data.summary.collected],
    ['Outstanding', data.summary.outstanding],
    ['Collection Rate', `${data.summary.collectionRate}%`],
  ];
  addTable(doc, ['Metric', 'Value'], summaryRows, [250, 200]);
  doc.moveDown();

  doc.fontSize(14).text('Monthly Breakdown', { underline: true });
  doc.moveDown(0.5);
  const headers = ['Month', 'Expected', 'Collected', 'Outstanding', 'Rate'];
  const widths = [120, 100, 100, 100, 80];
  const rows = data.monthlyBreakdown.map((m) => [m.monthLabel, m.expected, m.collected, m.outstanding, m.collectionRate]);
  addTable(doc, headers, rows, widths);

  return doc;
}

function generateTenantPDFInternal(data: Awaited<ReturnType<typeof getTenantReport>>) {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  doc.fontSize(18).text('Tenant Report', { align: 'center' });
  doc.moveDown();
  doc.fontSize(14).text(`${data.tenant.name}`, { align: 'center' });
  doc.fontSize(10).text(`Phone: ${data.tenant.phone} | CNIC: ${data.tenant.cnic || 'N/A'}`, { align: 'center' });
  doc.moveDown();

  doc.fontSize(14).text('Summary', { underline: true });
  doc.moveDown(0.5);
  const summaryRows = [
    ['Total Expected', data.summary.totalExpected],
    ['Total Paid', data.summary.totalPaid],
    ['Total Outstanding', data.summary.totalOutstanding],
    ['Collection Rate', `${data.summary.collectionRate}%`],
    ['Total Invoices', data.summary.totalInvoices.toString()],
  ];
  addTable(doc, ['Metric', 'Value'], summaryRows, [250, 200]);
  doc.moveDown();

  doc.fontSize(14).text('Invoices', { underline: true });
  doc.moveDown(0.5);
  const invHeaders = ['Month', 'Expected', 'Paid', 'Balance', 'Status', 'Due Date'];
  const invWidths = [100, 90, 90, 90, 80, 90];
  const invRows = data.invoices.map((i) => [i.billingMonth, i.expected, i.paid, i.balance, i.status, i.dueDate]);
  addTable(doc, invHeaders, invRows, invWidths);
  doc.moveDown();

  doc.fontSize(14).text('Payments', { underline: true });
  doc.moveDown(0.5);
  const payHeaders = ['Receipt', 'Date', 'Amount', 'Method', 'Reference'];
  const payWidths = [80, 90, 90, 80, 100];
  const payRows = data.payments.map((p) => [p.receiptNumber, p.date, p.amount, p.method, p.reference]);
  addTable(doc, payHeaders, payRows, payWidths);

  return doc;
}

function generateUnitPDFInternal(data: Awaited<ReturnType<typeof getUnitReport>>) {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  doc.fontSize(18).text('Unit Report', { align: 'center' });
  doc.moveDown();
  doc.fontSize(14).text(`${data.unit.name} (${data.unit.unitNumber})`, { align: 'center' });
  doc.fontSize(10).text(`Monthly Rent: ${data.unit.monthlyRent}`, { align: 'center' });
  doc.moveDown();

  doc.fontSize(14).text('Summary', { underline: true });
  doc.moveDown(0.5);
  const summaryRows = [
    ['Total Expected', data.summary.totalExpected],
    ['Total Paid', data.summary.totalPaid],
    ['Total Outstanding', data.summary.totalOutstanding],
    ['Collection Rate', `${data.summary.collectionRate}%`],
    ['Total Invoices', data.summary.totalInvoices.toString()],
  ];
  addTable(doc, ['Metric', 'Value'], summaryRows, [250, 200]);
  doc.moveDown();

  doc.fontSize(14).text('Invoices', { underline: true });
  doc.moveDown(0.5);
  const invHeaders = ['Month', 'Tenant', 'Expected', 'Paid', 'Balance', 'Status', 'Due Date'];
  const invWidths = [80, 100, 80, 80, 80, 70, 80];
  const invRows = data.invoices.map((i) => [i.billingMonth, i.tenantId, i.expected, i.paid, i.balance, i.status, i.dueDate]);
  addTable(doc, invHeaders, invRows, invWidths);
  doc.moveDown();

  doc.fontSize(14).text('Payments', { underline: true });
  doc.moveDown(0.5);
  const payHeaders = ['Receipt', 'Date', 'Amount', 'Method'];
  const payWidths = [100, 100, 100, 100];
  const payRows = data.payments.map((p) => [p.receiptNumber, p.date, p.amount, p.method]);
  addTable(doc, payHeaders, payRows, payWidths);

  return doc;
}

function generateOutstandingPDFInternal(data: Awaited<ReturnType<typeof getOutstandingReport>>) {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  doc.fontSize(18).text('Outstanding Rent Report', { align: 'center' });
  doc.moveDown();
  doc.fontSize(10).text(`Generated: ${new Date(data.generatedAt).toLocaleDateString('en-GB')}`, { align: 'center' });
  doc.moveDown();

  doc.fontSize(14).text('Summary', { underline: true });
  doc.moveDown(0.5);
  const summaryRows = [
    ['Total Outstanding', data.summary.totalOutstanding],
    ['Overdue Amount', data.summary.overdueAmount],
    ['Overdue Invoices', data.summary.overdueCount.toString()],
    ['Total Unpaid Invoices', data.summary.totalUnpaidInvoices.toString()],
    ['Affected Tenants', data.summary.affectedTenants.toString()],
  ];
  addTable(doc, ['Metric', 'Value'], summaryRows, [250, 200]);
  doc.moveDown();

  doc.fontSize(14).text('By Tenant', { underline: true });
  doc.moveDown(0.5);
  const tenantHeaders = ['Tenant', 'Phone', 'Outstanding', 'Invoices', 'Overdue'];
  const tenantWidths = [150, 100, 100, 80, 80];
  const tenantRows = data.byTenant.map((t) => [t.tenantName, t.tenantPhone, t.totalOutstanding, t.invoiceCount.toString(), t.overdueCount.toString()]);
  addTable(doc, tenantHeaders, tenantRows, tenantWidths);
  doc.moveDown();

  doc.fontSize(14).text('Invoice Details', { underline: true });
  doc.moveDown(0.5);
  const invHeaders = ['Tenant', 'Unit', 'Month', 'Expected', 'Paid', 'Balance', 'Status', 'Due Date'];
  const invWidths = [100, 80, 70, 70, 70, 70, 60, 70];
  const invRows = data.details.map((d) => [d.tenantName, d.unitName, d.billingMonth, d.expected, d.paid, d.balance, d.status, d.dueDate]);
  addTable(doc, invHeaders, invRows, invWidths);

  return doc;
}

function generatePaymentHistoryPDFInternal(data: Awaited<ReturnType<typeof getPaymentHistoryReport>>) {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  doc.fontSize(18).text('Payment History Report', { align: 'center' });
  doc.moveDown();
  doc.fontSize(10).text(`Generated: ${new Date(data.generatedAt).toLocaleDateString('en-GB')}`, { align: 'center' });
  doc.moveDown();

  doc.fontSize(14).text('Summary', { underline: true });
  doc.moveDown(0.5);
  const summaryRows = [
    ['Total Payments', data.summary.totalPayments.toString()],
    ['Total Amount', data.summary.totalAmount],
  ];
  addTable(doc, ['Metric', 'Value'], summaryRows, [250, 200]);
  doc.moveDown();

  doc.fontSize(14).text('Payments', { underline: true });
  doc.moveDown(0.5);
  const headers = ['Receipt', 'Date', 'Tenant', 'Unit', 'Amount', 'Method', 'Reference'];
  const widths = [80, 80, 100, 80, 80, 70, 90];
  const rows = data.payments.map((p) => [p.receiptNumber, p.date, p.tenantName, p.unitName, p.amount, p.method, p.reference]);
  addTable(doc, headers, rows, widths);

  return doc;
}

function generateDepositsPDFInternal(data: Awaited<ReturnType<typeof getDepositsReport>>) {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  doc.fontSize(18).text('Security Deposits Report', { align: 'center' });
  doc.moveDown();
  doc.fontSize(10).text(`Generated: ${new Date(data.generatedAt).toLocaleDateString('en-GB')}`, { align: 'center' });
  doc.moveDown();

  doc.fontSize(14).text('Summary', { underline: true });
  doc.moveDown(0.5);
  const summaryRows = [
    ['Total Deposits', data.summary.totalDeposits.toString()],
    ['Total Initial', data.summary.totalInitial],
    ['Current Balance', data.summary.totalBalance],
    ['Total Deducted', data.summary.totalDeducted],
    ['Total Refunded', data.summary.totalRefunded],
  ];
  addTable(doc, ['Metric', 'Value'], summaryRows, [250, 200]);
  doc.moveDown();

  doc.fontSize(14).text('Deposits', { underline: true });
  doc.moveDown(0.5);
  for (const deposit of data.deposits) {
    doc.fontSize(12).font('Helvetica-Bold').text(`${deposit.tenantName} - ${deposit.unitName}`);
    doc.font('Helvetica').fontSize(10);
    doc.text(`Initial: ${deposit.initialAmount} | Received: ${deposit.receivedDate} | Balance: ${deposit.balance}`);
    if (deposit.deductions.length) {
      doc.text('Deductions:');
      deposit.deductions.forEach((d) => doc.text(`  - ${d.amount} (${d.reason}) on ${d.date}`, { indent: 20 }));
    }
    if (deposit.refunds.length) {
      doc.text('Refunds:');
      deposit.refunds.forEach((r) => doc.text(`  - ${r.amount} on ${r.date}`, { indent: 20 }));
    }
    doc.moveDown(0.5);
  }

  return doc;
}

function generateExpensesPDFInternal(data: Awaited<ReturnType<typeof getExpensesReport>>) {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  doc.fontSize(18).text('Expenses Report', { align: 'center' });
  doc.moveDown();
  doc.fontSize(10).text(`Generated: ${new Date(data.generatedAt).toLocaleDateString('en-GB')}`, { align: 'center' });
  doc.moveDown();

  doc.fontSize(14).text('Summary', { underline: true });
  doc.moveDown(0.5);
  const summaryRows = [
    ['Total Expenses', data.summary.totalExpenses.toString()],
    ['Total Amount', data.summary.totalAmount],
  ];
  addTable(doc, ['Metric', 'Value'], summaryRows, [250, 200]);
  doc.moveDown();

  doc.fontSize(14).text('Expenses', { underline: true });
  doc.moveDown(0.5);
  const headers = ['Category', 'Date', 'Amount', 'Unit', 'Description'];
  const widths = [100, 80, 80, 100, 150];
  const rows = data.expenses.map((e) => [e.category, e.date, e.amount, e.unitName, e.description]);
  addTable(doc, headers, rows, widths);

  return doc;
}

function generateIncomeSummaryPDFInternal(data: Awaited<ReturnType<typeof getIncomeSummaryReport>>) {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  doc.fontSize(18).text('Annual Income Summary', { align: 'center' });
  doc.moveDown();
  doc.fontSize(12).text(`Year: ${data.year}`, { align: 'center' });
  doc.moveDown(0.5);
  doc.fontSize(10).text(`Generated: ${new Date(data.generatedAt).toLocaleDateString('en-GB')}`, { align: 'center' });
  doc.moveDown();

  doc.fontSize(14).text('Summary', { underline: true });
  doc.moveDown(0.5);
  const summaryRows = [
    ['Total Expected', data.summary.totalExpected],
    ['Total Collected', data.summary.totalCollected],
    ['Total Expenses', data.summary.totalExpenses],
    ['Net Income', data.summary.netIncome],
  ];
  addTable(doc, ['Metric', 'Value'], summaryRows, [250, 200]);
  doc.moveDown();

  doc.fontSize(14).text('Monthly Breakdown', { underline: true });
  doc.moveDown(0.5);
  const headers = ['Month', 'Expected', 'Collected', 'Expenses', 'Net'];
  const widths = [100, 100, 100, 100, 100];
  const rows = data.monthlyBreakdown.map((m) => [m.monthLabel, m.expected, m.collected, m.expenses, m.net]);
  addTable(doc, headers, rows, widths);

  return doc;
}

export async function generateMonthlyPDF(data: Awaited<ReturnType<typeof getMonthlyReport>>): Promise<PDFKit.PDFDocument> {
  return generateMonthlyPDFInternal(data);
}

export function generateMonthlyCSV(data: Awaited<ReturnType<typeof getMonthlyReport>>): string {
  const headers = ['Tenant', 'Unit', 'Month', 'Expected', 'Paid', 'Balance', 'Status', 'Due Date'];
  const rows = data.details.map((d) => [d.tenantName, d.unitName, d.billingMonth, d.expected, d.paid, d.balance, d.status, d.dueDate]);
  return generateCSV(headers, rows);
}

export async function generateMonthlyXLSX(data: Awaited<ReturnType<typeof getMonthlyReport>>): Promise<Buffer> {
  const headers = ['Tenant', 'Unit', 'Month', 'Expected', 'Paid', 'Balance', 'Status', 'Due Date'];
  const rows = data.details.map((d) => [d.tenantName, d.unitName, d.billingMonth, d.expected, d.paid, d.balance, d.status, d.dueDate]);
  return generateXLSX(headers, rows);
}

export async function generateYearlyPDF(data: Awaited<ReturnType<typeof getYearlyReport>>): Promise<PDFKit.PDFDocument> {
  return generateYearlyPDFInternal(data);
}

export function generateYearlyCSV(data: Awaited<ReturnType<typeof getYearlyReport>>): string {
  const headers = ['Month', 'Expected', 'Collected', 'Outstanding', 'Rate'];
  const rows = data.monthlyBreakdown.map((m) => [m.monthLabel, m.expected, m.collected, m.outstanding, m.collectionRate]);
  return generateCSV(headers, rows);
}

export async function generateYearlyXLSX(data: Awaited<ReturnType<typeof getYearlyReport>>): Promise<Buffer> {
  const headers = ['Month', 'Expected', 'Collected', 'Outstanding', 'Rate'];
  const rows = data.monthlyBreakdown.map((m) => [m.monthLabel, m.expected, m.collected, m.outstanding, m.collectionRate]);
  return generateXLSX(headers, rows);
}

export async function generateTenantPDF(data: Awaited<ReturnType<typeof getTenantReport>>): Promise<PDFKit.PDFDocument> {
  return generateTenantPDFInternal(data);
}

export function generateTenantCSV(data: Awaited<ReturnType<typeof getTenantReport>>): string {
  const invHeaders = ['Month', 'Expected', 'Paid', 'Balance', 'Status', 'Due Date'];
  const invRows = data.invoices.map((i) => [i.billingMonth, i.expected, i.paid, i.balance, i.status, i.dueDate]);
  const payHeaders = ['Receipt', 'Date', 'Amount', 'Method', 'Reference'];
  const payRows = data.payments.map((p) => [p.receiptNumber, p.date, p.amount, p.method, p.reference]);
  return `Invoices\n${generateCSV(invHeaders, invRows)}\n\nPayments\n${generateCSV(payHeaders, payRows)}`;
}

export async function generateTenantXLSX(data: Awaited<ReturnType<typeof getTenantReport>>): Promise<Buffer> {
  const invHeaders = ['Month', 'Expected', 'Paid', 'Balance', 'Status', 'Due Date'];
  const invRows = data.invoices.map((i) => [i.billingMonth, i.expected, i.paid, i.balance, i.status, i.dueDate]);
  const payHeaders = ['Receipt', 'Date', 'Amount', 'Method', 'Reference'];
  const payRows = data.payments.map((p) => [p.receiptNumber, p.date, p.amount, p.method, p.reference]);
  const combinedHeaders = [...invHeaders, ...payHeaders];
  const combinedRows = invRows.map((row, i) => [...row, ...(payRows[i] || [])]);
  return generateXLSX(combinedHeaders, combinedRows);
}

export async function generateUnitPDF(data: Awaited<ReturnType<typeof getUnitReport>>): Promise<PDFKit.PDFDocument> {
  return generateUnitPDFInternal(data);
}

export function generateUnitCSV(data: Awaited<ReturnType<typeof getUnitReport>>): string {
  const invHeaders = ['Month', 'Tenant', 'Expected', 'Paid', 'Balance', 'Status', 'Due Date'];
  const invRows = data.invoices.map((i) => [i.billingMonth, i.tenantId, i.expected, i.paid, i.balance, i.status, i.dueDate]);
  const payHeaders = ['Receipt', 'Date', 'Amount', 'Method'];
  const payRows = data.payments.map((p) => [p.receiptNumber, p.date, p.amount, p.method]);
  return `Invoices\n${generateCSV(invHeaders, invRows)}\n\nPayments\n${generateCSV(payHeaders, payRows)}`;
}

export async function generateUnitXLSX(data: Awaited<ReturnType<typeof getUnitReport>>): Promise<Buffer> {
  const invHeaders = ['Month', 'Tenant', 'Expected', 'Paid', 'Balance', 'Status', 'Due Date'];
  const invRows = data.invoices.map((i) => [i.billingMonth, i.tenantId, i.expected, i.paid, i.balance, i.status, i.dueDate]);
  const payHeaders = ['Receipt', 'Date', 'Amount', 'Method'];
  const payRows = data.payments.map((p) => [p.receiptNumber, p.date, p.amount, p.method]);
  const combinedHeaders = [...invHeaders, ...payHeaders];
  const combinedRows = invRows.map((row, i) => [...row, ...(payRows[i] || [])]);
  return generateXLSX(combinedHeaders, combinedRows);
}

export async function generateOutstandingPDF(data: Awaited<ReturnType<typeof getOutstandingReport>>): Promise<PDFKit.PDFDocument> {
  return generateOutstandingPDFInternal(data);
}

export function generateOutstandingCSV(data: Awaited<ReturnType<typeof getOutstandingReport>>): string {
  const tenantHeaders = ['Tenant', 'Phone', 'Outstanding', 'Invoices', 'Overdue'];
  const tenantRows = data.byTenant.map((t) => [t.tenantName, t.tenantPhone, t.totalOutstanding, t.invoiceCount.toString(), t.overdueCount.toString()]);
  const invHeaders = ['Tenant', 'Unit', 'Month', 'Expected', 'Paid', 'Balance', 'Status', 'Due Date'];
  const invRows = data.details.map((d) => [d.tenantName, d.unitName, d.billingMonth, d.expected, d.paid, d.balance, d.status, d.dueDate]);
  return `By Tenant\n${generateCSV(tenantHeaders, tenantRows)}\n\nInvoice Details\n${generateCSV(invHeaders, invRows)}`;
}

export async function generateOutstandingXLSX(data: Awaited<ReturnType<typeof getOutstandingReport>>): Promise<Buffer> {
  const tenantHeaders = ['Tenant', 'Phone', 'Outstanding', 'Invoices', 'Overdue'];
  const tenantRows = data.byTenant.map((t) => [t.tenantName, t.tenantPhone, t.totalOutstanding, t.invoiceCount.toString(), t.overdueCount.toString()]);
  const invHeaders = ['Tenant', 'Unit', 'Month', 'Expected', 'Paid', 'Balance', 'Status', 'Due Date'];
  const invRows = data.details.map((d) => [d.tenantName, d.unitName, d.billingMonth, d.expected, d.paid, d.balance, d.status, d.dueDate]);
  const combinedHeaders = [...tenantHeaders, ...invHeaders];
  const combinedRows = tenantRows.map((row, i) => [...row, ...(invRows[i] || [])]);
  return generateXLSX(combinedHeaders, combinedRows);
}

export async function generatePaymentHistoryPDF(data: Awaited<ReturnType<typeof getPaymentHistoryReport>>): Promise<PDFKit.PDFDocument> {
  return generatePaymentHistoryPDFInternal(data);
}

export function generatePaymentHistoryCSV(data: Awaited<ReturnType<typeof getPaymentHistoryReport>>): string {
  const headers = ['Receipt', 'Date', 'Tenant', 'Unit', 'Amount', 'Method', 'Reference'];
  const rows = data.payments.map((p) => [p.receiptNumber, p.date, p.tenantName, p.unitName, p.amount, p.method, p.reference]);
  return generateCSV(headers, rows);
}

export async function generatePaymentHistoryXLSX(data: Awaited<ReturnType<typeof getPaymentHistoryReport>>): Promise<Buffer> {
  const headers = ['Receipt', 'Date', 'Tenant', 'Unit', 'Amount', 'Method', 'Reference'];
  const rows = data.payments.map((p) => [p.receiptNumber, p.date, p.tenantName, p.unitName, p.amount, p.method, p.reference]);
  return generateXLSX(headers, rows);
}

export async function generateDepositsPDF(data: Awaited<ReturnType<typeof getDepositsReport>>): Promise<PDFKit.PDFDocument> {
  return generateDepositsPDFInternal(data);
}

export function generateDepositsCSV(data: Awaited<ReturnType<typeof getDepositsReport>>): string {
  const headers = ['Tenant', 'Unit', 'Initial', 'Received', 'Balance', 'Deductions', 'Refunds'];
  const rows = data.deposits.map((d) => [
    d.tenantName, d.unitName, d.initialAmount, d.receivedDate, d.balance,
    d.deductions.map((ded) => `${ded.amount} (${ded.reason})`).join('; '),
    d.refunds.map((r) => `${r.amount} on ${r.date}`).join('; '),
  ]);
  return generateCSV(headers, rows);
}

export async function generateDepositsXLSX(data: Awaited<ReturnType<typeof getDepositsReport>>): Promise<Buffer> {
  const headers = ['Tenant', 'Unit', 'Initial', 'Received', 'Balance'];
  const rows = data.deposits.map((d) => [d.tenantName, d.unitName, d.initialAmount, d.receivedDate, d.balance]);
  return generateXLSX(headers, rows);
}

export async function generateExpensesPDF(data: Awaited<ReturnType<typeof getExpensesReport>>): Promise<PDFKit.PDFDocument> {
  return generateExpensesPDFInternal(data);
}

export function generateExpensesCSV(data: Awaited<ReturnType<typeof getExpensesReport>>): string {
  const headers = ['Category', 'Date', 'Amount', 'Unit', 'Description'];
  const rows = data.expenses.map((e) => [e.category, e.date, e.amount, e.unitName, e.description]);
  return generateCSV(headers, rows);
}

export async function generateExpensesXLSX(data: Awaited<ReturnType<typeof getExpensesReport>>): Promise<Buffer> {
  const headers = ['Category', 'Date', 'Amount', 'Unit', 'Description'];
  const rows = data.expenses.map((e) => [e.category, e.date, e.amount, e.unitName, e.description]);
  return generateXLSX(headers, rows);
}

export async function generateIncomeSummaryPDF(data: Awaited<ReturnType<typeof getIncomeSummaryReport>>): Promise<PDFKit.PDFDocument> {
  return generateIncomeSummaryPDFInternal(data);
}

export function generateIncomeSummaryCSV(data: Awaited<ReturnType<typeof getIncomeSummaryReport>>): string {
  const headers = ['Month', 'Expected', 'Collected', 'Expenses', 'Net'];
  const rows = data.monthlyBreakdown.map((m) => [m.monthLabel, m.expected, m.collected, m.expenses, m.net]);
  return generateCSV(headers, rows);
}

export async function generateIncomeSummaryXLSX(data: Awaited<ReturnType<typeof getIncomeSummaryReport>>): Promise<Buffer> {
  const headers = ['Month', 'Expected', 'Collected', 'Expenses', 'Net'];
  const rows = data.monthlyBreakdown.map((m) => [m.monthLabel, m.expected, m.collected, m.expenses, m.net]);
  return generateXLSX(headers, rows);
}