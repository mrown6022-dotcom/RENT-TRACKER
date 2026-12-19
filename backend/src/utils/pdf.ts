import PDFDocument from 'pdfkit';
import type { Response } from 'express';

export type PdfDoc = PDFKit.PDFDocument;

export const PDF_COLORS = {
  brand: '#15803d',
  brandSoft: '#f0fdf4',
  slate900: '#0f172a',
  slate700: '#334155',
  slate500: '#64748b',
  slate300: '#cbd5e1',
  slate100: '#f1f5f9',
  danger: '#b91c1c',
  dangerSoft: '#fef2f2',
  amber: '#b45309',
};

export function createPdf(): PdfDoc {
  return new PDFDocument({
    size: 'A4',
    margins: { top: 48, bottom: 56, left: 48, right: 48 },
    bufferPages: true,
    info: { Producer: 'ROMA Rent Owner Management App', Creator: 'ROMA' },
  });
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-+/g, '-').slice(0, 120);
}

/** Streams a PDFKit document to the HTTP response as a download. */
export function sendPdf(res: Response, filename: string, doc: PdfDoc): Promise<void> {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${sanitizeFilename(filename)}"`,
  );
  res.setHeader('Cache-Control', 'no-store');
  return new Promise((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => res.write(chunk));
    doc.on('end', () => {
      res.end();
      resolve();
    });
    doc.on('error', (error) => {
      reject(error);
    });
    doc.end();
  });
}

export interface PdfHeaderOptions {
  title: string;
  subtitle?: string;
  propertyName?: string;
  propertyAddress?: string;
  metaRight?: string[];
}

export function contentWidth(doc: PdfDoc): number {
  return doc.page.width - doc.page.margins.left - doc.page.margins.right;
}

export function drawHeader(doc: PdfDoc, options: PdfHeaderOptions): void {
  const left = doc.page.margins.left;
  const right = doc.page.width - doc.page.margins.right;
  const top = doc.page.margins.top;

  doc.rect(left, top, contentWidth(doc), 3).fill(PDF_COLORS.brand);

  doc
    .fillColor(PDF_COLORS.slate900)
    .font('Helvetica-Bold')
    .fontSize(18)
    .text(options.propertyName ?? 'ROMA', left, top + 14, { width: contentWidth(doc) * 0.62 });

  if (options.propertyAddress) {
    doc
      .fillColor(PDF_COLORS.slate500)
      .font('Helvetica')
      .fontSize(9)
      .text(options.propertyAddress, left, doc.y + 2, { width: contentWidth(doc) * 0.62 });
  }

  const meta = options.metaRight ?? [];
  let metaY = top + 14;
  for (const line of meta) {
    doc
      .fillColor(PDF_COLORS.slate500)
      .font('Helvetica')
      .fontSize(9)
      .text(line, left + contentWidth(doc) * 0.62, metaY, {
        width: contentWidth(doc) * 0.38,
        align: 'right',
      });
    metaY = doc.y + 1;
  }

  const afterHeader = Math.max(doc.y, metaY) + 12;

  doc
    .fillColor(PDF_COLORS.slate900)
    .font('Helvetica-Bold')
    .fontSize(15)
    .text(options.title, left, afterHeader, { width: contentWidth(doc) });
  if (options.subtitle) {
    doc
      .fillColor(PDF_COLORS.slate500)
      .font('Helvetica')
      .fontSize(9.5)
      .text(options.subtitle, left, doc.y + 2, { width: contentWidth(doc) });
  }

  const lineY = doc.y + 12;
  doc
    .moveTo(left, lineY)
    .lineTo(right, lineY)
    .strokeColor(PDF_COLORS.slate300)
    .lineWidth(1)
    .stroke();
  doc.y = lineY + 14;
  doc.x = left;
}

export function drawSectionTitle(doc: PdfDoc, text: string): void {
  ensureSpace(doc, 36);
  doc
    .fillColor(PDF_COLORS.brand)
    .font('Helvetica-Bold')
    .fontSize(10)
    .text(text.toUpperCase(), doc.page.margins.left, doc.y, {
      width: contentWidth(doc),
      characterSpacing: 0.6,
    });
  doc.y += 4;
  doc.x = doc.page.margins.left;
}

export function drawKeyValueGrid(
  doc: PdfDoc,
  pairs: Array<{ label: string; value: string }>,
  columns = 2,
): void {
  const left = doc.page.margins.left;
  const gap = 16;
  const colWidth = (contentWidth(doc) - gap * (columns - 1)) / columns;
  const rows = Math.ceil(pairs.length / columns);
  for (let row = 0; row < rows; row += 1) {
    let maxHeight = 0;
    const items = pairs.slice(row * columns, row * columns + columns);
    const startY = doc.y;
    items.forEach((pair, index) => {
      const x = left + index * (colWidth + gap);
      doc
        .fillColor(PDF_COLORS.slate500)
        .font('Helvetica')
        .fontSize(8)
        .text(pair.label.toUpperCase(), x, startY, { width: colWidth });
      doc
        .fillColor(PDF_COLORS.slate900)
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(pair.value, x, startY + 11, { width: colWidth });
      maxHeight = Math.max(maxHeight, doc.y - startY);
    });
    doc.y = startY + maxHeight + 6;
    doc.x = left;
  }
  doc.y += 4;
}

export interface PdfTableColumn {
  label: string;
  width?: number;
  align?: 'left' | 'right' | 'center';
}

export function drawTable(
  doc: PdfDoc,
  columns: PdfTableColumn[],
  rows: string[][],
  options: { emptyText?: string } = {},
): void {
  const left = doc.page.margins.left;
  const totalWidth = contentWidth(doc);
  const fixed = columns.reduce((sum, column) => sum + (column.width ?? 0), 0);
  const autoCount = columns.filter((column) => column.width === undefined).length;
  const autoWidth = autoCount > 0 ? (totalWidth - fixed) / autoCount : 1;
  const widths = columns.map((column) => column.width ?? autoWidth);
  const paddingX = 5;
  const paddingY = 5;
  const fontSize = 8.5;
  const headerHeight = 20;

  if (rows.length === 0 && options.emptyText) {
    doc
      .fillColor(PDF_COLORS.slate500)
      .font('Helvetica-Oblique')
      .fontSize(9.5)
      .text(options.emptyText, left, doc.y, { width: totalWidth });
    doc.y += 8;
    return;
  }

  function drawHeaderRow(): void {
    const y = doc.y;
    doc.rect(left, y, totalWidth, headerHeight).fill(PDF_COLORS.brandSoft);
    let x = left;
    columns.forEach((column, index) => {
      const width = widths[index] ?? autoWidth;
      doc
        .fillColor(PDF_COLORS.slate700)
        .font('Helvetica-Bold')
        .fontSize(fontSize)
        .text(column.label, x + paddingX, y + 6, {
          width: width - paddingX * 2,
          align: column.align ?? 'left',
          lineBreak: false,
        });
      x += width;
    });
    doc.y = y + headerHeight;
    doc.x = left;
  }

  ensureSpace(doc, headerHeight + 26);
  drawHeaderRow();

  rows.forEach((row, rowIndex) => {
    const cellHeights = row.map((cell, index) => {
      const width = widths[index] ?? autoWidth;
      doc.font('Helvetica').fontSize(fontSize);
      return doc.heightOfString(cell, { width: width - paddingX * 2 });
    });
    const rowHeight = Math.max(16, Math.max(...cellHeights, 0) + paddingY * 2);

    if (doc.y + rowHeight > doc.page.height - doc.page.margins.bottom - 18) {
      doc.addPage();
      drawHeaderRow();
    }

    const y = doc.y;
    if (rowIndex % 2 === 1) {
      doc.rect(left, y, totalWidth, rowHeight).fill(PDF_COLORS.slate100);
    }
    let x = left;
    row.forEach((cell, index) => {
      const column = columns[index];
      const width = widths[index] ?? autoWidth;
      doc
        .fillColor(PDF_COLORS.slate900)
        .font('Helvetica')
        .fontSize(fontSize)
        .text(cell, x + paddingX, y + paddingY, {
          width: width - paddingX * 2,
          align: column?.align ?? 'left',
        });
      x += width;
    });
    doc
      .moveTo(left, y + rowHeight)
      .lineTo(left + totalWidth, y + rowHeight)
      .strokeColor(PDF_COLORS.slate300)
      .lineWidth(0.5)
      .stroke();
    doc.y = y + rowHeight;
    doc.x = left;
  });

  doc.y += 10;
  doc.x = left;
}

export function ensureSpace(doc: PdfDoc, needed: number): void {
  const limit = doc.page.height - doc.page.margins.bottom - 18;
  if (doc.y + needed > limit) {
    doc.addPage();
  }
}

export function drawNote(doc: PdfDoc, text: string, tone: 'neutral' | 'danger' = 'neutral'): void {
  ensureSpace(doc, 30);
  const left = doc.page.margins.left;
  const width = contentWidth(doc);
  doc.font('Helvetica').fontSize(9);
  const height = doc.heightOfString(text, { width: width - 16 }) + 12;
  const y = doc.y;
  doc
    .roundedRect(left, y, width, height, 5)
    .fill(tone === 'danger' ? PDF_COLORS.dangerSoft : PDF_COLORS.slate100);
  doc
    .fillColor(tone === 'danger' ? PDF_COLORS.danger : PDF_COLORS.slate700)
    .font('Helvetica')
    .fontSize(9)
    .text(text, left + 8, y + 6, { width: width - 16 });
  doc.y = y + height + 10;
  doc.x = left;
}

export function drawTotals(
  doc: PdfDoc,
  items: Array<{ label: string; value: string; strong?: boolean }>,
): void {
  ensureSpace(doc, items.length * 18 + 14);
  const width = 230;
  const left = doc.page.width - doc.page.margins.right - width;
  let y = doc.y + 2;
  for (const item of items) {
    doc
      .fillColor(item.strong ? PDF_COLORS.slate900 : PDF_COLORS.slate700)
      .font(item.strong ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(item.strong ? 12 : 9.5)
      .text(item.label, left, y, { width: width * 0.58, align: 'left' });
    doc
      .fillColor(item.strong ? PDF_COLORS.brand : PDF_COLORS.slate900)
      .font(item.strong ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(item.strong ? 12 : 9.5)
      .text(item.value, left + width * 0.58, y, { width: width * 0.42, align: 'right' });
    y += item.strong ? 22 : 15;
  }
  if (y > doc.y) {
    doc.y = y + 6;
  }
  doc.x = doc.page.margins.left;
}

export function drawFooter(doc: PdfDoc, text: string): void {
  const range = doc.bufferedPageRange();
  for (let index = range.start; index < range.start + range.count; index += 1) {
    doc.switchToPage(index);
    const bottom = doc.page.height - doc.page.margins.bottom + 22;
    doc
      .fillColor(PDF_COLORS.slate500)
      .font('Helvetica')
      .fontSize(7.5)
      .text(
        `${text}  |  Page ${index + 1} of ${range.count}`,
        doc.page.margins.left,
        bottom,
        { width: contentWidth(doc), align: 'center', lineBreak: false },
      );
  }
}
