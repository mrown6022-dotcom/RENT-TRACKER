import { ApiError } from '../../utils/ApiError.js';
import { utcToDateOnly } from '../../utils/dates.js';
import { formatPkr } from '../../utils/money.js';
import {
  createPdf,
  drawFooter,
  drawHeader,
  drawKeyValueGrid,
  drawNote,
  drawSectionTitle,
  drawTable,
  drawTotals,
  sendPdf,
  type PdfDoc,
} from '../../utils/pdf.js';
import { getPropertyInfo } from '../property/property.service.js';
import { TenancyModel } from '../tenancies/tenancy.model.js';
import { OwnerModel } from '../auth/owner.model.js';
import { getPaymentById } from './payment.service.js';

const METHOD_LABELS: Record<string, string> = {
  cash: 'Cash',
  bank_transfer: 'Bank transfer',
  easypaisa: 'Easypaisa',
  jazzcash: 'JazzCash',
  cheque: 'Cheque',
  other: 'Other',
};

function pdfDate(value: Date | string): string {
  const iso = typeof value === 'string' ? value.slice(0, 10) : utcToDateOnly(value);
  return iso;
}

async function buildReceiptPdf(
  ownerId: string,
  paymentId: string,
): Promise<{ doc: PdfDoc; receiptNumber: string }> {
  const payment = await getPaymentById(ownerId, paymentId);
  const [property, owner, tenancy] = await Promise.all([
    getPropertyInfo(ownerId),
    OwnerModel.findById(ownerId),
    TenancyModel.findById(payment.tenancyId),
  ]);
  if (!tenancy) {
    throw ApiError.notFound('Tenancy not found');
  }

  const doc = createPdf();
  const reversed = payment.status === 'reversed';

  drawHeader(doc, {
    propertyName: property.name,
    propertyAddress: property.address || undefined,
    title: reversed ? 'RENT PAYMENT RECEIPT (REVERSED)' : 'RENT PAYMENT RECEIPT',
    subtitle: `Receipt ${payment.receiptNumber} - issued by ${owner?.name ?? 'Property owner'}`,
    metaRight: [
      `Receipt no: ${payment.receiptNumber}`,
      `Paid on: ${pdfDate(payment.paidAt)}`,
      `Status: ${reversed ? 'REVERSED' : 'ACTIVE'}`,
    ],
  });

  if (reversed) {
    drawNote(
      doc,
      `This payment was reversed${payment.reversalReason ? `: ${payment.reversalReason}` : ''}. It must not be treated as collected rent.`,
      'danger',
    );
  }

  drawSectionTitle(doc, 'Payment details');
  drawKeyValueGrid(doc, [
    { label: 'Tenant', value: payment.tenantName },
    { label: 'Rental unit', value: `${payment.unitName}${payment.unitNumber ? ` (${payment.unitNumber})` : ''}` },
    { label: 'Payment method', value: METHOD_LABELS[payment.method] ?? payment.method },
    { label: 'Reference', value: payment.reference || '-' },
    { label: 'Payment date', value: pdfDate(payment.paidAt) },
    { label: 'Received by', value: owner?.name ?? 'Property owner' },
  ]);

  drawSectionTitle(doc, 'Rent allocation');
  drawTable(
    doc,
    [
      { label: 'Billing month', width: 100 },
      { label: 'Invoice status', width: 100 },
      { label: 'Allocated', align: 'right' },
    ],
    payment.allocations
      .filter((allocation) => allocation.status === 'active')
      .map((allocation) => [
        allocation.billingMonth || 'General',
        'Active',
        formatPkr(allocation.amountPaisa).replace('Rs ', 'Rs '),
      ]),
    { emptyText: 'No active invoice allocation. The payment is held as unallocated credit.' },
  );

  const refunded = payment.refunds.reduce((sum, refund) => sum + refund.amountPaisa, 0);
  drawTotals(doc, [
    { label: 'Payment received', value: formatPkr(payment.amountPaisa) },
    { label: 'Allocated to invoices', value: formatPkr(payment.allocatedPaisa) },
    { label: 'Unallocated credit', value: formatPkr(payment.unallocatedPaisa) },
    { label: 'Refunded', value: formatPkr(payment.refundedPaisa) },
    { label: 'Net recorded', value: formatPkr(payment.amountPaisa - refunded), strong: true },
  ]);

  if (payment.refunds.length > 0) {
    drawSectionTitle(doc, 'Refunds');
    drawTable(
      doc,
      [
        { label: 'Date', width: 90 },
        { label: 'Reason' },
        { label: 'Amount', width: 100, align: 'right' },
      ],
      payment.refunds.map((refund) => [
        pdfDate(refund.date),
        refund.reason,
        formatPkr(refund.amountPaisa),
      ]),
    );
  }

  if (payment.history.length > 0) {
    drawSectionTitle(doc, 'Correction and reversal history');
    drawTable(
      doc,
      [
        { label: 'When (UTC)', width: 105 },
        { label: 'Action', width: 70 },
        { label: 'Reason' },
      ],
      payment.history.map((entry) => [
        entry.at.toISOString().slice(0, 16).replace('T', ' '),
        entry.action,
        entry.reason,
      ]),
    );
  }

  if (payment.notes) {
    drawNote(doc, `Notes: ${payment.notes}`);
  }
  drawFooter(
    doc,
    `ROMA - computer-generated receipt ${payment.receiptNumber}. Amounts in Pakistani Rupees (PKR).`,
  );
  return { doc, receiptNumber: payment.receiptNumber };
}

export async function sendPaymentReceiptPdf(
  ownerId: string,
  paymentId: string,
  res: Parameters<typeof sendPdf>[0],
): Promise<void> {
  const { doc, receiptNumber } = await buildReceiptPdf(ownerId, paymentId);
  await sendPdf(res, `ROMA-Receipt-${receiptNumber}.pdf`, doc);
}
