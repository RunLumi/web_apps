/**
 * Browser-only PDF rendering (lazy pdfjs-dist) and built-in sample PDF pair
 * generator (lazy pdf-lib). Zero CDN calls, zero server uploads.
 */

import { MAX_COMPARE_PAGES, MAX_PDF_BYTES, type RgbaImage } from './visualDiff';

export type PdfDiffErrorCode =
  | 'encrypted'
  | 'corrupt'
  | 'empty'
  | 'tooLarge'
  | 'tooManyPages'
  | 'renderFailed'
  | 'failed';

export class PdfDiffError extends Error {
  readonly code: PdfDiffErrorCode;

  constructor(code: PdfDiffErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfDiffError';
    this.code = code;
  }
}

export type RenderedPdfPage = RgbaImage & {
  pageNumber: number;
  dataUrl: string;
  pointWidth: number;
  pointHeight: number;
};

export type RenderedPdfDocument = {
  pageCount: number;
  renderedCount: number;
  truncated: boolean;
  pages: RenderedPdfPage[];
};

export type SamplePdfPair = {
  fileAName: string;
  fileBName: string;
  bytesA: Uint8Array;
  bytesB: Uint8Array;
};

function classifyPdfError(err: unknown): PdfDiffError {
  if (err instanceof PdfDiffError) return err;
  const msg =
    err instanceof Error ? `${err.name} ${err.message}`.toLowerCase() : String(err).toLowerCase();
  if (msg.includes('password') || msg.includes('encrypt')) {
    return new PdfDiffError('encrypted', 'PDF is encrypted or password-protected.');
  }
  if (
    msg.includes('invalid') ||
    msg.includes('corrupt') ||
    msg.includes('header') ||
    msg.includes('xref') ||
    msg.includes('parse') ||
    msg.includes('formaterror')
  ) {
    return new PdfDiffError('corrupt', 'PDF appears invalid or corrupted.');
  }
  if (msg.includes('worker') || msg.includes('canvas') || msg.includes('render')) {
    return new PdfDiffError('renderFailed', 'Failed to rasterize PDF page.');
  }
  return new PdfDiffError('failed', 'PDF processing failed.');
}

async function loadPdfJs() {
  const pdfjs = await import('pdfjs-dist');
  if (pdfjs.GlobalWorkerOptions && !pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url,
    ).toString();
  }
  return pdfjs;
}

/**
 * Renders every page (up to MAX_COMPARE_PAGES) of a PDF byte buffer into RGBA
 * pixel buffers and white-backed PNG data URLs at the requested DPI.
 */
export async function renderPdfToPages(
  sourceBytes: Uint8Array,
  dpi: number,
  onProgress?: (current: number, total: number) => void,
): Promise<RenderedPdfDocument> {
  if (sourceBytes.byteLength === 0) {
    throw new PdfDiffError('empty', 'PDF file is empty.');
  }
  if (sourceBytes.byteLength > MAX_PDF_BYTES) {
    throw new PdfDiffError('tooLarge', 'PDF exceeds maximum size limit.');
  }

  const safeDpi = Number.isFinite(dpi) ? Math.min(240, Math.max(48, dpi)) : 108;
  const scale = safeDpi / 72;
  const docState: { task: { destroy: () => Promise<void> } | null } = { task: null };

  try {
    const pdfjs = await loadPdfJs();
    const cloned = new Uint8Array(sourceBytes);
    const loadingTask = pdfjs.getDocument({
      data: cloned,
      useSystemFonts: true,
      isEvalSupported: false,
    });
    const pdfDoc = await loadingTask.promise;
    docState.task = pdfDoc;

    const totalPages = pdfDoc.numPages;
    if (totalPages < 1) {
      throw new PdfDiffError('corrupt', 'PDF has no readable pages.');
    }

    const renderCount = Math.min(totalPages, MAX_COMPARE_PAGES);
    const truncated = totalPages > MAX_COMPARE_PAGES;
    const pages: RenderedPdfPage[] = [];

    for (let pageNumber = 1; pageNumber <= renderCount; pageNumber += 1) {
      onProgress?.(pageNumber, renderCount);
      const page = await pdfDoc.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale });

      const width = Math.max(1, Math.round(viewport.width));
      const height = Math.max(1, Math.round(viewport.height));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        throw new PdfDiffError('renderFailed', 'Could not initialize 2D canvas context.');
      }

      // Paint crisp white paper background before rendering vector/image layers.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);

      await page.render({
        canvasContext: ctx,
        viewport,
        canvas,
      }).promise;

      const imageData = ctx.getImageData(0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/png');

      pages.push({
        pageNumber,
        width,
        height,
        data: new Uint8ClampedArray(imageData.data),
        dataUrl,
        pointWidth: Math.round(baseViewport.width * 100) / 100,
        pointHeight: Math.round(baseViewport.height * 100) / 100,
      });

      page.cleanup();
    }

    return {
      pageCount: totalPages,
      renderedCount: renderCount,
      truncated,
      pages,
    };
  } catch (err) {
    throw classifyPdfError(err);
  } finally {
    if (docState.task) {
      try {
        await docState.task.destroy();
      } catch {
        // Ignore teardown errors.
      }
    }
  }
}

async function buildSampleContractPdf(version: 1 | 2): Promise<Uint8Array> {
  const { LineCapStyle, PDFDocument, StandardFonts, rgb } = await import('pdf-lib');

  const doc = await PDFDocument.create();
  const isV2 = version === 2;
  doc.setTitle(isV2 ? 'Master Service Agreement v2 (Revised)' : 'Master Service Agreement v1 (Original)');
  doc.setAuthor('Lumi Web Apps');
  doc.setSubject('Built-in sample PDF pair for local visual diff comparison');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageW = 612;
  const pageH = 792;
  const margin = 52;

  const inkDark = rgb(0.1, 0.13, 0.18);
  const inkMuted = rgb(0.36, 0.41, 0.48);
  const accentBlue = rgb(0.11, 0.31, 0.85);
  const accentTeal = rgb(0.05, 0.52, 0.47);
  const borderLight = rgb(0.82, 0.85, 0.9);
  const panelFill = rgb(0.96, 0.97, 0.99);

  const drawHeader = (page: ReturnType<typeof doc.addPage>, pageLabel: string) => {
    page.drawRectangle({
      x: 0,
      y: pageH - 64,
      width: pageW,
      height: 64,
      color: accentBlue,
    });
    page.drawText('NORTHSTAR ADVISORY GROUP', {
      x: margin,
      y: pageH - 36,
      size: 13,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    page.drawText(`MSA-2026-041  |  ${isV2 ? 'REV 2 (REVISED)' : 'REV 1 (ORIGINAL)'}`, {
      x: pageW - margin - 185,
      y: pageH - 35,
      size: 9.5,
      font: fontBold,
      color: rgb(0.85, 0.92, 1),
    });
    page.drawText(pageLabel, {
      x: margin,
      y: 28,
      size: 8.5,
      font: fontRegular,
      color: inkMuted,
    });
    page.drawLine({
      start: { x: margin, y: 42 },
      end: { x: pageW - margin, y: 42 },
      thickness: 0.75,
      color: borderLight,
      lineCap: LineCapStyle.Butt,
    });
  };

  // --- Page 1: Cover, Pricing Table & Deliverable Bar Chart ---
  const p1 = doc.addPage([pageW, pageH]);
  drawHeader(p1, 'Page 1 of 3 — Executive Summary & Commercial Schedule');

  p1.drawText('Master Service Agreement', {
    x: margin,
    y: pageH - 110,
    size: 24,
    font: fontBold,
    color: inkDark,
  });
  p1.drawText('Annual Product Architecture & Quality Engineering Retainer', {
    x: margin,
    y: pageH - 134,
    size: 11.5,
    font: fontRegular,
    color: inkMuted,
  });

  // Summary box
  p1.drawRectangle({
    x: margin,
    y: pageH - 228,
    width: pageW - margin * 2,
    height: 74,
    color: panelFill,
    borderColor: borderLight,
    borderWidth: 1,
  });
  p1.drawText('Client:', { x: margin + 16, y: pageH - 178, size: 9.5, font: fontBold, color: inkMuted });
  p1.drawText('Meridian Cloud Labs Inc.', { x: margin + 96, y: pageH - 178, size: 10, font: fontRegular, color: inkDark });
  p1.drawText('Term:', { x: margin + 16, y: pageH - 198, size: 9.5, font: fontBold, color: inkMuted });
  p1.drawText(isV2 ? '12 Months (Net 45 Billing)' : '12 Months (Net 30 Billing)', {
    x: margin + 96,
    y: pageH - 198,
    size: 10,
    font: fontRegular,
    color: inkDark,
  });
  p1.drawText('Effective:', { x: margin + 320, y: pageH - 178, size: 9.5, font: fontBold, color: inkMuted });
  p1.drawText('May 1, 2026', { x: margin + 382, y: pageH - 178, size: 10, font: fontRegular, color: inkDark });
  p1.drawText('Ref ID:', { x: margin + 320, y: pageH - 198, size: 9.5, font: fontBold, color: inkMuted });
  p1.drawText(isV2 ? 'NS-2026-041-B' : 'NS-2026-041-A', {
    x: margin + 382,
    y: pageH - 198,
    size: 10,
    font: fontRegular,
    color: inkDark,
  });

  // Fee schedule table
  p1.drawText('1. Fee Schedule (USD)', {
    x: margin,
    y: pageH - 266,
    size: 13,
    font: fontBold,
    color: inkDark,
  });

  const tableTop = pageH - 284;
  const rows: Array<[string, string, string]> = [
    ['Phase / Deliverable', 'Billing Cycle', 'Amount'],
    ['Discovery & Systems Audit', 'Upon Signing', '$12,000'],
    ['Core Implementation Sprint', 'Monthly Milestone', isV2 ? '$14,000' : '$12,500'],
    ['Security Review & Handover', 'Completion', '$13,000'],
    ['Total Contract Value', 'Fixed Fee Cap', isV2 ? '$39,000' : '$37,500'],
  ];

  rows.forEach((row, idx) => {
    const y = tableTop - idx * 28;
    const isHeader = idx === 0;
    const isTotal = idx === rows.length - 1;
    p1.drawRectangle({
      x: margin,
      y: y - 22,
      width: pageW - margin * 2,
      height: 28,
      color: isHeader ? inkDark : isTotal ? panelFill : rgb(1, 1, 1),
      borderColor: borderLight,
      borderWidth: 0.75,
    });
    const textColor = isHeader ? rgb(1, 1, 1) : inkDark;
    const rowFont = isHeader || isTotal ? fontBold : fontRegular;
    p1.drawText(row[0], { x: margin + 12, y: y - 12, size: 10, font: rowFont, color: textColor });
    p1.drawText(row[1], { x: margin + 270, y: y - 12, size: 10, font: rowFont, color: textColor });
    p1.drawText(row[2], { x: pageW - margin - 72, y: y - 12, size: 10, font: rowFont, color: textColor });
  });

  // Bar chart comparing quarterly deliverables (Q3 bar changes noticeably in v2!)
  p1.drawText('2. Planned Engineering Hours by Quarter', {
    x: margin,
    y: 332,
    size: 13,
    font: fontBold,
    color: inkDark,
  });

  const chartX = margin + 16;
  const chartBaseY = 128;
  const chartW = pageW - margin * 2 - 32;

  p1.drawLine({
    start: { x: chartX, y: chartBaseY },
    end: { x: chartX + chartW, y: chartBaseY },
    thickness: 1.2,
    color: inkDark,
    lineCap: LineCapStyle.Butt,
  });

  const quarters = [
    { label: 'Q1', val: 92, color: accentBlue },
    { label: 'Q2', val: 118, color: accentBlue },
    { label: 'Q3', val: isV2 ? 156 : 112, color: isV2 ? accentTeal : accentBlue },
    { label: 'Q4', val: 84, color: accentBlue },
  ];

  quarters.forEach((q, idx) => {
    const barW = 72;
    const gap = (chartW - quarters.length * barW) / (quarters.length + 1);
    const bx = chartX + gap + idx * (barW + gap);
    p1.drawRectangle({
      x: bx,
      y: chartBaseY,
      width: barW,
      height: q.val,
      color: q.color,
    });
    p1.drawText(`${q.val}h`, {
      x: bx + 20,
      y: chartBaseY + q.val + 8,
      size: 9.5,
      font: fontBold,
      color: inkDark,
    });
    p1.drawText(q.label, {
      x: bx + 28,
      y: chartBaseY - 16,
      size: 10,
      font: fontBold,
      color: inkMuted,
    });
  });

  p1.drawText(
    isV2
      ? 'Note: Q3 capacity increased by 44 hours to cover automated regression testing.'
      : 'Note: Quarterly allocation assumes baseline staffing across all four milestones.',
    {
      x: margin,
      y: 80,
      size: 9.5,
      font: fontRegular,
      color: inkMuted,
    },
  );

  // --- Page 2: Terms & Clauses (Clauses 2.2 and 2.3 swapped + renewal window changed) ---
  const p2 = doc.addPage([pageW, pageH]);
  drawHeader(p2, 'Page 2 of 3 — General Terms & Operating Clauses');

  p2.drawText('3. Standard Terms & Conditions', {
    x: margin,
    y: pageH - 110,
    size: 16,
    font: fontBold,
    color: inkDark,
  });

  const drawClause = (yTop: number, title: string, lines: string[]) => {
    p2.drawText(title, {
      x: margin,
      y: yTop,
      size: 11.5,
      font: fontBold,
      color: accentBlue,
    });
    lines.forEach((line, idx) => {
      p2.drawText(line, {
        x: margin,
        y: yTop - 19 - idx * 15,
        size: 10,
        font: fontRegular,
        color: inkDark,
      });
    });
  };

  drawClause(pageH - 150, 'Clause 3.1 — Scope of Services', [
    'Provider shall deliver architectural reviews, performance audits, and automated QA plans',
    'as summarized in Section 1. All work products are transferred upon milestone payment.',
    'Change requests exceeding 8 engineering hours require a written addendum.',
  ]);

  const paymentClause = {
    title: isV2 ? 'Clause 3.3 — Payment Schedule' : 'Clause 3.2 — Payment Schedule',
    lines: [
      isV2
        ? 'Invoices are issued monthly and due within forty-five (45) calendar days of receipt.'
        : 'Invoices are issued monthly and due within thirty (30) calendar days of receipt.',
      'Late balances beyond the grace period accrue a 1.0% monthly administrative fee.',
      'All amounts exclude applicable federal, state, or value-added sales taxes.',
    ],
  };

  const confidentialityClause = {
    title: isV2 ? 'Clause 3.2 — Confidentiality & Data Handling' : 'Clause 3.3 — Confidentiality & Data Handling',
    lines: [
      'Both parties agree to protect non-public source code, pricing, and customer records',
      'with reasonable technical safeguards for three (3) years following termination.',
      'No production customer data may be copied outside approved encrypted environments.',
    ],
  };

  if (isV2) {
    drawClause(pageH - 252, confidentialityClause.title, confidentialityClause.lines);
    drawClause(pageH - 354, paymentClause.title, paymentClause.lines);
  } else {
    drawClause(pageH - 252, paymentClause.title, paymentClause.lines);
    drawClause(pageH - 354, confidentialityClause.title, confidentialityClause.lines);
  }

  drawClause(pageH - 456, 'Clause 3.4 — Renewal & Termination Notice', [
    isV2
      ? 'Either party may opt out of automatic annual renewal with 60 days written notice.'
      : 'Either party may opt out of automatic annual renewal with 30 days written notice.',
    'Upon termination, Provider will deliver a clean archive of all completed artifacts.',
    'Unbilled hours completed prior to the termination date remain payable pro rata.',
  ]);

  // Subtle dashed callout box
  p2.drawRectangle({
    x: margin,
    y: 120,
    width: pageW - margin * 2,
    height: 92,
    color: panelFill,
    borderColor: accentBlue,
    borderWidth: 1,
    borderDashArray: [4, 3],
  });
  p2.drawText('Key Revision Summary', {
    x: margin + 16,
    y: 186,
    size: 10.5,
    font: fontBold,
    color: inkDark,
  });
  p2.drawText(
    'This agreement supersedes prior email proposals and represents the complete schedule.',
    {
      x: margin + 16,
      y: 164,
      size: 9.5,
      font: fontRegular,
      color: inkMuted,
    },
  );
  p2.drawText(
    isV2
      ? 'Updated notice period: 60 days prior to anniversary date.'
      : 'Standard notice period: 30 days prior to anniversary date.',
    {
      x: margin + 16,
      y: 146,
      size: 9.5,
      font: fontRegular,
      color: inkMuted,
    },
  );

  // --- Page 3: Approval & Signatures (Minor date & vertical shift) ---
  const p3 = doc.addPage([pageW, pageH]);
  drawHeader(p3, 'Page 3 of 3 — Authorization & Signatures');

  p3.drawText('4. Execution & Acceptance', {
    x: margin,
    y: pageH - 110,
    size: 16,
    font: fontBold,
    color: inkDark,
  });
  p3.drawText(
    'By signing below, both authorized representatives acknowledge the pricing, timeline,',
    { x: margin, y: pageH - 142, size: 10.5, font: fontRegular, color: inkDark },
  );
  p3.drawText('and terms documented across pages 1 through 3 of this agreement.', {
    x: margin,
    y: pageH - 158,
    size: 10.5,
    font: fontRegular,
    color: inkDark,
  });

  // Dotted divider line using dashArray (never square caps)
  p3.drawLine({
    start: { x: margin, y: pageH - 200 },
    end: { x: pageW - margin, y: pageH - 200 },
    thickness: 1,
    color: borderLight,
    dashArray: [3, 3],
    lineCap: LineCapStyle.Butt,
  });

  const sigOffsetY = isV2 ? -16 : 0;

  // Client signature block
  p3.drawText('For Meridian Cloud Labs Inc.', {
    x: margin,
    y: pageH - 260 + sigOffsetY,
    size: 11,
    font: fontBold,
    color: inkDark,
  });
  p3.drawLine({
    start: { x: margin, y: pageH - 318 + sigOffsetY },
    end: { x: margin + 210, y: pageH - 318 + sigOffsetY },
    thickness: 1,
    color: inkDark,
    lineCap: LineCapStyle.Butt,
  });
  p3.drawText('Authorized Signature', {
    x: margin,
    y: pageH - 334 + sigOffsetY,
    size: 9,
    font: fontRegular,
    color: inkMuted,
  });
  p3.drawText(`Date: ${isV2 ? '2026-05-15' : '2026-05-01'}`, {
    x: margin,
    y: pageH - 356 + sigOffsetY,
    size: 10,
    font: fontBold,
    color: inkDark,
  });

  // Provider signature block
  const rightX = pageW / 2 + 24;
  p3.drawText('For Northstar Advisory Group', {
    x: rightX,
    y: pageH - 260,
    size: 11,
    font: fontBold,
    color: inkDark,
  });
  p3.drawLine({
    start: { x: rightX, y: pageH - 318 },
    end: { x: rightX + 210, y: pageH - 318 },
    thickness: 1,
    color: inkDark,
    lineCap: LineCapStyle.Butt,
  });
  p3.drawText('Authorized Signature', {
    x: rightX,
    y: pageH - 334,
    size: 9,
    font: fontRegular,
    color: inkMuted,
  });
  p3.drawText(`Date: ${isV2 ? '2026-05-15' : '2026-05-01'}`, {
    x: rightX,
    y: pageH - 356,
    size: 10,
    font: fontBold,
    color: inkDark,
  });

  // Optional seal placeholder box
  p3.drawRectangle({
    x: margin,
    y: 196,
    width: 190,
    height: 92,
    color: rgb(1, 1, 1),
    borderColor: borderLight,
    borderWidth: 1,
    borderDashArray: [4, 3],
  });
  p3.drawText('COMPANY SEAL / STAMP', {
    x: margin + 32,
    y: 238,
    size: 8.5,
    font: fontBold,
    color: inkMuted,
  });

  const saved = await doc.save();
  return new Uint8Array(saved);
}

/**
 * Generates the built-in 3-page Contract v1 vs Contract v2 sample PDF pair locally
 * so reviewers can test all four diff views and bounding-box detection in one click.
 */
export async function generateSamplePdfPairBytes(): Promise<SamplePdfPair> {
  const [bytesA, bytesB] = await Promise.all([
    buildSampleContractPdf(1),
    buildSampleContractPdf(2),
  ]);
  return {
    fileAName: 'contract-v1-original.pdf',
    fileBName: 'contract-v2-revised.pdf',
    bytesA: new Uint8Array(bytesA),
    bytesB: new Uint8Array(bytesB),
  };
}
