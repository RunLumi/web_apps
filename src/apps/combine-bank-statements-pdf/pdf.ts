import {
  formatPageRange,
  MAX_TOTAL_PACKET_PAGES,
  toPdfSafeText,
  type PacketOptions,
  type PacketPlan,
} from './statements';

export type PdfErrorCode = 'encrypted' | 'corrupt' | 'empty' | 'tooManyPages' | 'failed';

export class PdfProcessingError extends Error {
  readonly code: PdfErrorCode;

  constructor(code: PdfErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfProcessingError';
    this.code = code;
  }
}

export type PdfInspection = {
  pageCount: number;
  title?: string;
  hasMixedSizes: boolean;
  firstWidth: number;
  firstHeight: number;
};

export type PacketSourceFile = {
  id: string;
  bytes: Uint8Array;
};

export type SampleStatementFile = {
  filename: string;
  bytes: Uint8Array;
  pageCount: number;
};

function classifyPdfError(err: unknown): PdfProcessingError {
  if (err instanceof PdfProcessingError) return err;

  const text =
    err instanceof Error ? `${err.name} ${err.message}`.toLowerCase() : String(err).toLowerCase();

  if (text.includes('encrypt') || text.includes('password')) {
    return new PdfProcessingError('encrypted', 'PDF is encrypted or password-protected.');
  }

  if (
    text.includes('invalid') ||
    text.includes('header') ||
    text.includes('parse') ||
    text.includes('corrupt') ||
    text.includes('no pdf') ||
    text.includes('xref')
  ) {
    return new PdfProcessingError('corrupt', 'PDF file appears corrupt or unreadable.');
  }

  return new PdfProcessingError('failed', 'PDF processing failed.');
}

function truncateText(text: string, maxChars: number): string {
  const safe = toPdfSafeText(text);
  if (safe.length <= maxChars) return safe;
  return `${safe.slice(0, Math.max(1, maxChars - 3)).trim()}...`;
}

/**
 * Lazily loads pdf-lib and reads metadata & page count from a PDF byte array.
 */
export async function inspectPdf(bytes: Uint8Array): Promise<PdfInspection> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('empty', 'PDF file is empty.');
  }

  try {
    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes);
    const pageCount = doc.getPageCount();
    if (!Number.isInteger(pageCount) || pageCount < 1) {
      throw new PdfProcessingError('corrupt', 'PDF contains no readable pages.');
    }

    const pages = doc.getPages();
    const firstSize = pages[0].getSize();
    const firstWidth = Math.round(firstSize.width);
    const firstHeight = Math.round(firstSize.height);
    let hasMixedSizes = false;

    for (let i = 1; i < Math.min(pages.length, 200); i += 1) {
      const size = pages[i].getSize();
      if (Math.abs(size.width - firstSize.width) > 2 || Math.abs(size.height - firstSize.height) > 2) {
        hasMixedSizes = true;
        break;
      }
    }

    const rawTitle = doc.getTitle()?.trim();
    return {
      pageCount,
      title: rawTitle || undefined,
      hasMixedSizes,
      firstWidth,
      firstHeight,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}

/**
 * Merges bank statement PDFs into one tax/accountant-ready packet PDF with optional
 * Cover/Index page, odd-page duplex blank separators, running headers/footers,
 * and per-statement label stamps. All work runs locally inside the browser.
 */
export async function buildCombinedPacketPdf(
  sources: readonly PacketSourceFile[],
  plan: PacketPlan,
  options: PacketOptions,
  onProgress?: (completed: number, total: number) => void,
): Promise<Uint8Array> {
  if (plan.entries.length === 0) {
    throw new PdfProcessingError('empty', 'No bank statements to combine.');
  }
  if (plan.totalOutputPages > MAX_TOTAL_PACKET_PAGES) {
    throw new PdfProcessingError('tooManyPages', 'Total output pages exceed safety limit.');
  }

  const sourceMap = new Map<string, Uint8Array>();
  for (const src of sources) {
    sourceMap.set(src.id, src.bytes);
  }

  try {
    const { LineCapStyle, PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const outDoc = await PDFDocument.create();

    const safeAccount = toPdfSafeText(options.accountName || 'Account Statement Packet');
    const safeYear = toPdfSafeText(options.taxYear || '');
    outDoc.setTitle(safeYear ? `${safeAccount} - ${safeYear} Bank Statements` : `${safeAccount} - Bank Statements`);
    outDoc.setAuthor('Lumi Web Apps (Local Browser Builder)');
    outDoc.setSubject('Combined bank statement packet with table of contents');

    const fontRegular = await outDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await outDoc.embedFont(StandardFonts.HelveticaBold);
    const fontOblique = await outDoc.embedFont(StandardFonts.HelveticaOblique);

    const navy = rgb(0.08, 0.16, 0.29);
    const accent = rgb(0.05, 0.45, 0.47);
    const slate = rgb(0.32, 0.37, 0.45);
    const muted = rgb(0.52, 0.56, 0.63);
    const border = rgb(0.82, 0.86, 0.91);
    const panelBg = rgb(0.955, 0.97, 0.985);
    const warnBg = rgb(1, 0.965, 0.91);
    const warnInk = rgb(0.65, 0.32, 0.03);
    const white = rgb(1, 1, 1);

    // Match cover page size to US Letter unless first source document looks like A4.
    let sheetW = 612;
    let sheetH = 792;
    const firstBytes = sourceMap.get(plan.entries[0].id);
    if (firstBytes) {
      const probe = await PDFDocument.load(firstBytes);
      if (probe.getPageCount() > 0) {
        const sz = probe.getPages()[0].getSize();
        if (Math.abs(sz.width - 595.28) < 12 && Math.abs(sz.height - 841.89) < 12) {
          sheetW = 595.28;
          sheetH = 841.89;
        }
      }
    }

    const totalSteps = plan.entries.length + (options.includeCoverPage ? 1 : 0);
    let completedSteps = 0;

    // 1. Optional Cover / Index Page (always page 1 when enabled)
    if (options.includeCoverPage) {
      const cover = outDoc.addPage([sheetW, sheetH]);
      const margin = 48;

      // Top executive accent band
      cover.drawRectangle({
        x: 0,
        y: sheetH - 126,
        width: sheetW,
        height: 126,
        color: navy,
      });
      cover.drawRectangle({
        x: 0,
        y: sheetH - 132,
        width: sheetW,
        height: 6,
        color: accent,
      });

      cover.drawText('BANK STATEMENT PACKET & INDEX', {
        x: margin,
        y: sheetH - 44,
        size: 10,
        font: fontBold,
        color: rgb(0.62, 0.85, 0.86),
      });

      cover.drawText(truncateText(safeAccount, 42), {
        x: margin,
        y: sheetH - 78,
        size: 24,
        font: fontBold,
        color: white,
      });

      const subtitleParts: string[] = [];
      if (safeYear) subtitleParts.push(`Tax Year ${safeYear}`);
      if (plan.dateRangeLabel) subtitleParts.push(`Period: ${toPdfSafeText(plan.dateRangeLabel)}`);
      subtitleParts.push('Compiled locally in browser');
      cover.drawText(truncateText(subtitleParts.join('  |  '), 86), {
        x: margin,
        y: sheetH - 104,
        size: 10.5,
        font: fontRegular,
        color: rgb(0.84, 0.89, 0.94),
      });

      // Summary metric cards
      const cardGap = 12;
      const cardCount = 4;
      const cardW = (sheetW - margin * 2 - cardGap * (cardCount - 1)) / cardCount;
      const cardY = sheetH - 216;
      const cardH = 62;
      const metrics: ReadonlyArray<{ label: string; value: string }> = [
        { label: 'STATEMENTS', value: String(plan.statementCount) },
        { label: 'SOURCE PAGES', value: String(plan.totalSourcePages) },
        { label: 'BLANK DUPLEX', value: String(plan.totalBlankPages) },
        { label: 'TOTAL PAGES', value: String(plan.totalOutputPages) },
      ];

      for (let m = 0; m < metrics.length; m += 1) {
        const cx = margin + m * (cardW + cardGap);
        cover.drawRectangle({
          x: cx,
          y: cardY,
          width: cardW,
          height: cardH,
          color: panelBg,
          borderColor: border,
          borderWidth: 1,
        });
        cover.drawText(metrics[m].label, {
          x: cx + 12,
          y: cardY + 42,
          size: 7.5,
          font: fontBold,
          color: muted,
        });
        cover.drawText(metrics[m].value, {
          x: cx + 12,
          y: cardY + 14,
          size: 20,
          font: fontBold,
          color: navy,
        });
      }

      // Optional gap warning strip
      let tocTop = cardY - 34;
      if (plan.missingMonths.length > 0) {
        const gapList = plan.missingMonths.slice(0, 8).map((g) => g.isoMonth).join(', ');
        const extra = plan.missingMonths.length > 8 ? ` (+${plan.missingMonths.length - 8} more)` : '';
        cover.drawRectangle({
          x: margin,
          y: tocTop - 16,
          width: sheetW - margin * 2,
          height: 30,
          color: warnBg,
          borderColor: rgb(0.92, 0.72, 0.42),
          borderWidth: 1,
          borderDashArray: [4, 3],
          borderLineCap: LineCapStyle.Butt,
        });
        cover.drawText(
          truncateText(`Audit Note: Missing month(s) detected: ${gapList}${extra}`, 90),
          {
            x: margin + 12,
            y: tocTop - 5,
            size: 9,
            font: fontBold,
            color: warnInk,
          },
        );
        tocTop -= 42;
      }

      // Table of Contents heading
      cover.drawText('TABLE OF CONTENTS', {
        x: margin,
        y: tocTop,
        size: 11,
        font: fontBold,
        color: navy,
      });

      const colNo = margin;
      const colLabel = margin + 28;
      const colPeriod = sheetW - margin - 185;
      const colCount = sheetW - margin - 98;
      const colRange = sheetW - margin - 58;

      const headerY = tocTop - 22;
      cover.drawRectangle({
        x: margin,
        y: headerY - 6,
        width: sheetW - margin * 2,
        height: 22,
        color: rgb(0.91, 0.94, 0.97),
      });
      cover.drawText('#', { x: colNo + 6, y: headerY + 2, size: 8.5, font: fontBold, color: slate });
      cover.drawText('STATEMENT', { x: colLabel, y: headerY + 2, size: 8.5, font: fontBold, color: slate });
      cover.drawText('PERIOD', { x: colPeriod, y: headerY + 2, size: 8.5, font: fontBold, color: slate });
      cover.drawText('LENGTH', { x: colCount, y: headerY + 2, size: 8.5, font: fontBold, color: slate });
      cover.drawText('PAGES', { x: colRange, y: headerY + 2, size: 8.5, font: fontBold, color: slate });

      const bottomLimit = 78;
      const rowHeight = plan.entries.length > 18 ? 16 : 22;
      const maxVisibleRows = Math.max(1, Math.floor((headerY - 12 - bottomLimit) / rowHeight));
      const rowsToDraw = Math.min(plan.entries.length, maxVisibleRows);
      const fontSize = plan.entries.length > 18 ? 8.5 : 9.5;

      let rowY = headerY - 22;
      for (let i = 0; i < rowsToDraw; i += 1) {
        const entry = plan.entries[i];
        if (i % 2 === 1) {
          cover.drawRectangle({
            x: margin,
            y: rowY - 5,
            width: sheetW - margin * 2,
            height: rowHeight,
            color: rgb(0.985, 0.99, 0.996),
          });
        }

        cover.drawText(String(entry.order), {
          x: colNo + 6,
          y: rowY + 1,
          size: fontSize,
          font: fontBold,
          color: accent,
        });
        cover.drawText(truncateText(entry.displayLabel, 40), {
          x: colLabel,
          y: rowY + 1,
          size: fontSize,
          font: fontRegular,
          color: navy,
        });
        cover.drawText(toPdfSafeText(entry.periodLabel), {
          x: colPeriod,
          y: rowY + 1,
          size: fontSize,
          font: fontRegular,
          color: slate,
        });
        cover.drawText(`${entry.sourcePages}p`, {
          x: colCount + 6,
          y: rowY + 1,
          size: fontSize,
          font: fontRegular,
          color: slate,
        });
        cover.drawText(toPdfSafeText(formatPageRange(entry.startPage, entry.endPage)), {
          x: colRange,
          y: rowY + 1,
          size: fontSize,
          font: fontBold,
          color: navy,
        });

        cover.drawLine({
          start: { x: margin, y: rowY - 5 },
          end: { x: sheetW - margin, y: rowY - 5 },
          thickness: 0.5,
          color: border,
          dashArray: [2, 3],
          lineCap: LineCapStyle.Butt,
        });

        rowY -= rowHeight;
      }

      if (plan.entries.length > rowsToDraw) {
        cover.drawText(
          `+ ${plan.entries.length - rowsToDraw} additional statements included in this packet.`,
          {
            x: margin,
            y: rowY - 2,
            size: 8.5,
            font: fontOblique,
            color: muted,
          },
        );
      }

      // Cover footer
      cover.drawLine({
        start: { x: margin, y: 54 },
        end: { x: sheetW - margin, y: 54 },
        thickness: 0.75,
        color: border,
      });
      cover.drawText(
        options.duplexPadding
          ? 'Duplex-ready packet: each statement begins on an odd right-hand page.'
          : 'Combined locally with zero server uploads.',
        {
          x: margin,
          y: 38,
          size: 8.5,
          font: fontRegular,
          color: muted,
        },
      );
      if (options.addPageNumbers) {
        const coverFooter = `${toPdfSafeText(options.footerPrefix || 'Page')} 1 / ${plan.totalOutputPages}`;
        const textW = fontBold.widthOfTextAtSize(coverFooter, 8.5);
        cover.drawText(coverFooter, {
          x: sheetW - margin - textW,
          y: 38,
          size: 8.5,
          font: fontBold,
          color: navy,
        });
      }

      // Optional blank page 2 behind cover so Statement 1 starts on odd page 3
      if (plan.coverPaddingPage !== null) {
        const blank = outDoc.addPage([sheetW, sheetH]);
        const note = 'Intentionally left blank for double-sided (duplex) printing';
        const noteW = fontOblique.widthOfTextAtSize(note, 9.5);
        blank.drawText(note, {
          x: (sheetW - noteW) / 2,
          y: sheetH / 2,
          size: 9.5,
          font: fontOblique,
          color: rgb(0.68, 0.72, 0.78),
        });
        if (options.addPageNumbers) {
          const footerLabel = `${toPdfSafeText(options.footerPrefix || 'Page')} ${plan.coverPaddingPage} / ${plan.totalOutputPages}`;
          const fw = fontRegular.widthOfTextAtSize(footerLabel, 8.5);
          blank.drawText(footerLabel, {
            x: sheetW - margin - fw,
            y: 30,
            size: 8.5,
            font: fontRegular,
            color: muted,
          });
        }
      }

      completedSteps += 1;
      onProgress?.(completedSteps, totalSteps);
    }

    // 2. Append each statement PDF in exact planned order
    const safeHeaderCustom = toPdfSafeText(options.headerText || '');
    const safeFooterPrefix = toPdfSafeText(options.footerPrefix || 'Page');

    for (let i = 0; i < plan.entries.length; i += 1) {
      const entry = plan.entries[i];
      const srcBytes = sourceMap.get(entry.id);
      if (!srcBytes || srcBytes.byteLength === 0) {
        throw new PdfProcessingError('empty', `Missing PDF bytes for ${entry.filename}`);
      }

      const srcDoc = await PDFDocument.load(srcBytes);
      const srcPageCount = srcDoc.getPageCount();
      const indices = Array.from({ length: srcPageCount }, (_, idx) => idx);
      const copiedPages = await outDoc.copyPages(srcDoc, indices);

      let lastWidth = sheetW;
      let lastHeight = sheetH;

      for (let p = 0; p < copiedPages.length; p += 1) {
        const page = copiedPages[p];
        outDoc.addPage(page);
        const { width, height } = page.getSize();
        lastWidth = width;
        lastHeight = height;

        const packetPageNum = entry.startPage + p;
        const marginX = 28;

        // Running header (Account Label / custom text)
        if (options.addPageNumbers) {
          const headerLeft = truncateText(
            safeHeaderCustom || (safeAccount !== 'Account Statement Packet' ? safeAccount : entry.displayLabel),
            54,
          );
          page.drawRectangle({
            x: marginX,
            y: height - 20,
            width: Math.max(80, width - marginX * 2),
            height: 12,
            color: white,
            opacity: 0.88,
          });
          page.drawText(headerLeft, {
            x: marginX + 2,
            y: height - 16,
            size: 7.5,
            font: fontRegular,
            color: muted,
          });

          const rightHeader = entry.periodLabel !== '—' ? toPdfSafeText(entry.periodLabel) : `#${entry.order}`;
          const rightW = fontBold.widthOfTextAtSize(rightHeader, 7.5);
          page.drawText(rightHeader, {
            x: width - marginX - rightW - 2,
            y: height - 16,
            size: 7.5,
            font: fontBold,
            color: accent,
          });

          // Running footer Page X of Y
          const footerText = `${safeFooterPrefix} ${packetPageNum} of ${plan.totalOutputPages}`;
          const footerW = fontBold.widthOfTextAtSize(footerText, 8);
          page.drawRectangle({
            x: width - marginX - footerW - 14,
            y: 10,
            width: footerW + 14,
            height: 14,
            color: white,
            opacity: 0.92,
          });
          page.drawText(footerText, {
            x: width - marginX - footerW - 7,
            y: 14,
            size: 8,
            font: fontBold,
            color: navy,
          });

          const footerLeft = truncateText(`Statement ${entry.order}/${plan.statementCount} - ${entry.displayLabel}`, 50);
          page.drawRectangle({
            x: marginX,
            y: 10,
            width: Math.min(width - footerW - marginX * 2 - 20, 320),
            height: 14,
            color: white,
            opacity: 0.9,
          });
          page.drawText(footerLeft, {
            x: marginX + 4,
            y: 14,
            size: 7.5,
            font: fontRegular,
            color: muted,
          });
        }

        // Statement label stamp on first page of each statement
        if (options.stampStatementLabel && p === 0) {
          const stampText = truncateText(
            entry.periodLabel !== '—'
              ? `STMT #${entry.order}  |  ${entry.periodLabel}  |  ${entry.displayLabel}`
              : `STMT #${entry.order}  |  ${entry.displayLabel}`,
            48,
          );
          const stampW = Math.min(width - 60, fontBold.widthOfTextAtSize(stampText, 7.5) + 16);
          const stampX = width - marginX - stampW;
          const stampY = options.addPageNumbers ? height - 40 : height - 28;
          page.drawRectangle({
            x: stampX,
            y: stampY,
            width: stampW,
            height: 16,
            color: rgb(0.92, 0.97, 0.97),
            borderColor: accent,
            borderWidth: 0.85,
          });
          page.drawText(stampText, {
            x: stampX + 8,
            y: stampY + 5,
            size: 7.5,
            font: fontBold,
            color: accent,
          });
        }
      }

      // Optional blank separator page for odd-page duplex printing
      if (entry.hasBlankPaddingAfter && entry.paddingPage !== null) {
        const blank = outDoc.addPage([lastWidth, lastHeight]);
        const note = 'Intentionally left blank for double-sided (duplex) printing';
        const noteW = fontOblique.widthOfTextAtSize(note, 9.5);
        blank.drawText(note, {
          x: (lastWidth - noteW) / 2,
          y: lastHeight / 2,
          size: 9.5,
          font: fontOblique,
          color: rgb(0.68, 0.72, 0.78),
        });
        if (options.addPageNumbers) {
          const footerLabel = `${safeFooterPrefix} ${entry.paddingPage} of ${plan.totalOutputPages}`;
          const fw = fontRegular.widthOfTextAtSize(footerLabel, 8);
          blank.drawText(footerLabel, {
            x: lastWidth - 28 - fw - 7,
            y: 14,
            size: 8,
            font: fontRegular,
            color: muted,
          });
        }
      }

      completedSteps += 1;
      onProgress?.(completedSteps, totalSteps);
    }

    const saved = await outDoc.save();
    return new Uint8Array(saved);
  } catch (err) {
    throw classifyPdfError(err);
  }
}

type SampleSpec = {
  filename: string;
  monthTitle: string;
  periodText: string;
  accountMask: string;
  openingBalance: string;
  closingBalance: string;
  pages: ReadonlyArray<ReadonlyArray<{ date: string; desc: string; amount: string; balance: string }>>;
};

const SAMPLE_STATEMENTS: readonly SampleSpec[] = [
  {
    filename: '2026-03-northstar-checking.pdf',
    monthTitle: 'March 2026',
    periodText: '03/01/2026 - 03/31/2026',
    accountMask: 'XXXX-4821',
    openingBalance: '$28,410.50',
    closingBalance: '$33,982.15',
    pages: [
      [
        { date: '03/02/2026', desc: 'Client Retainer - Stripe Payout', amount: '+$6,800.00', balance: '$35,210.50' },
        { date: '03/05/2026', desc: 'Cloud Hosting Infrastructure', amount: '-$412.35', balance: '$34,798.15' },
        { date: '03/11/2026', desc: 'Commercial Office Lease', amount: '-$2,450.00', balance: '$32,348.15' },
        { date: '03/14/2026', desc: 'Business Fiber Internet', amount: '-$129.00', balance: '$32,219.15' },
      ],
      [
        { date: '03/19/2026', desc: 'Consulting Invoice #1048', amount: '+$3,200.00', balance: '$35,419.15' },
        { date: '03/24/2026', desc: 'Quarterly Accounting Services', amount: '-$850.00', balance: '$34,569.15' },
        { date: '03/28/2026', desc: 'SaaS Subscriptions Bundle', amount: '-$587.00', balance: '$33,982.15' },
      ],
    ],
  },
  {
    filename: '2026-01-northstar-checking.pdf',
    monthTitle: 'January 2026',
    periodText: '01/01/2026 - 01/31/2026',
    accountMask: 'XXXX-4821',
    openingBalance: '$21,640.00',
    closingBalance: '$24,895.40',
    pages: [
      [
        { date: '01/03/2026', desc: 'Client Retainer - Stripe Payout', amount: '+$6,800.00', balance: '$28,440.00' },
        { date: '01/06/2026', desc: 'Cloud Hosting Infrastructure', amount: '-$395.60', balance: '$28,044.40' },
        { date: '01/10/2026', desc: 'Commercial Office Lease', amount: '-$2,450.00', balance: '$25,594.40' },
        { date: '01/15/2026', desc: 'Business Insurance Premium', amount: '-$320.00', balance: '$25,274.40' },
      ],
      [
        { date: '01/22/2026', desc: 'Hardware Supplies', amount: '-$250.00', balance: '$25,024.40' },
        { date: '01/27/2026', desc: 'Business Fiber Internet', amount: '-$129.00', balance: '$24,895.40' },
      ],
    ],
  },
  {
    filename: '2026-02-northstar-checking.pdf',
    monthTitle: 'February 2026',
    periodText: '02/01/2026 - 02/28/2026',
    accountMask: 'XXXX-4821',
    openingBalance: '$24,895.40',
    closingBalance: '$28,410.50',
    pages: [
      [
        { date: '02/02/2026', desc: 'Client Retainer - Stripe Payout', amount: '+$6,800.00', balance: '$31,695.40' },
        { date: '02/05/2026', desc: 'Cloud Hosting Infrastructure', amount: '-$408.90', balance: '$31,286.50' },
        { date: '02/10/2026', desc: 'Commercial Office Lease', amount: '-$2,450.00', balance: '$28,836.50' },
      ],
      [
        { date: '02/14/2026', desc: 'Software Licenses Renewal', amount: '-$960.00', balance: '$27,876.50' },
        { date: '02/18/2026', desc: 'Design Contract Invoice #1042', amount: '+$1,850.00', balance: '$29,726.50' },
        { date: '02/21/2026', desc: 'Travel & Lodging', amount: '-$645.00', balance: '$29,081.50' },
      ],
      [
        { date: '02/24/2026', desc: 'Business Fiber Internet', amount: '-$129.00', balance: '$28,952.50' },
        { date: '02/27/2026', desc: 'Payroll Processing Fee', amount: '-$542.00', balance: '$28,410.50' },
      ],
    ],
  },
];

/**
 * Generates 3 crisp realistic multi-page demo bank statement PDFs locally
 * (Jan 2026 = 2p, Feb 2026 = 3p, Mar 2026 = 2p) so visitors can immediately
 * test chronological date auto-detection, cover generation, and duplex padding.
 */
export async function generateSampleBankStatements(): Promise<SampleStatementFile[]> {
  try {
    const { LineCapStyle, PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const results: SampleStatementFile[] = [];

    for (const spec of SAMPLE_STATEMENTS) {
      const doc = await PDFDocument.create();
      doc.setTitle(`Northstar Bank Statement - ${spec.monthTitle}`);
      doc.setAuthor('Lumi Demo Generator');

      const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
      const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

      const width = 612;
      const height = 792;
      const margin = 44;
      const navy = rgb(0.08, 0.16, 0.29);
      const accent = rgb(0.05, 0.45, 0.47);
      const slate = rgb(0.32, 0.37, 0.45);
      const muted = rgb(0.52, 0.56, 0.63);
      const border = rgb(0.84, 0.87, 0.91);
      const bgTint = rgb(0.955, 0.97, 0.985);

      for (let p = 0; p < spec.pages.length; p += 1) {
        const page = doc.addPage([width, height]);
        const txRows = spec.pages[p];

        // Header bar
        page.drawRectangle({ x: 0, y: height - 92, width, height: 92, color: navy });
        page.drawRectangle({ x: 0, y: height - 96, width, height: 4, color: accent });

        page.drawText('NORTHSTAR COMMERCIAL BANK', {
          x: margin,
          y: height - 42,
          size: 16,
          font: fontBold,
          color: rgb(1, 1, 1),
        });
        page.drawText(`Business Checking Statement  |  ${spec.monthTitle}`, {
          x: margin,
          y: height - 66,
          size: 11,
          font: fontRegular,
          color: rgb(0.82, 0.89, 0.95),
        });

        page.drawText(`DEMO SAMPLE`, {
          x: width - margin - 86,
          y: height - 40,
          size: 9,
          font: fontBold,
          color: rgb(0.62, 0.88, 0.89),
        });
        page.drawText(`Page ${p + 1} of ${spec.pages.length}`, {
          x: width - margin - 86,
          y: height - 64,
          size: 10,
          font: fontBold,
          color: rgb(1, 1, 1),
        });

        // Summary box on page 1
        let tableTop = height - 134;
        if (p === 0) {
          page.drawRectangle({
            x: margin,
            y: height - 196,
            width: width - margin * 2,
            height: 76,
            color: bgTint,
            borderColor: border,
            borderWidth: 1,
          });
          page.drawText('ACCOUNT NUMBER', { x: margin + 16, y: height - 140, size: 7.5, font: fontBold, color: muted });
          page.drawText(spec.accountMask, { x: margin + 16, y: height - 158, size: 12, font: fontBold, color: navy });
          page.drawText(spec.periodText, { x: margin + 16, y: height - 178, size: 9, font: fontRegular, color: slate });

          page.drawText('OPENING BALANCE', { x: margin + 200, y: height - 140, size: 7.5, font: fontBold, color: muted });
          page.drawText(spec.openingBalance, { x: margin + 200, y: height - 160, size: 14, font: fontBold, color: navy });

          page.drawText('CLOSING BALANCE', { x: margin + 370, y: height - 140, size: 7.5, font: fontBold, color: muted });
          page.drawText(spec.closingBalance, { x: margin + 370, y: height - 160, size: 14, font: fontBold, color: accent });

          tableTop = height - 232;
        }

        page.drawText(p === 0 ? 'TRANSACTION ACTIVITY' : 'TRANSACTION ACTIVITY (CONTINUED)', {
          x: margin,
          y: tableTop,
          size: 10.5,
          font: fontBold,
          color: navy,
        });

        const hdrY = tableTop - 22;
        page.drawRectangle({
          x: margin,
          y: hdrY - 6,
          width: width - margin * 2,
          height: 22,
          color: rgb(0.91, 0.94, 0.97),
        });
        page.drawText('DATE', { x: margin + 10, y: hdrY + 2, size: 8.5, font: fontBold, color: slate });
        page.drawText('DESCRIPTION', { x: margin + 102, y: hdrY + 2, size: 8.5, font: fontBold, color: slate });
        page.drawText('AMOUNT', { x: width - margin - 170, y: hdrY + 2, size: 8.5, font: fontBold, color: slate });
        page.drawText('BALANCE', { x: width - margin - 86, y: hdrY + 2, size: 8.5, font: fontBold, color: slate });

        let y = hdrY - 30;
        for (let r = 0; r < txRows.length; r += 1) {
          const row = txRows[r];
          if (r % 2 === 1) {
            page.drawRectangle({
              x: margin,
              y: y - 10,
              width: width - margin * 2,
              height: 30,
              color: rgb(0.985, 0.99, 0.995),
            });
          }
          page.drawText(row.date, { x: margin + 10, y: y + 1, size: 9.5, font: fontRegular, color: slate });
          page.drawText(row.desc, { x: margin + 102, y: y + 1, size: 9.5, font: fontRegular, color: navy });
          const isDeposit = row.amount.startsWith('+');
          page.drawText(row.amount, {
            x: width - margin - 170,
            y: y + 1,
            size: 9.5,
            font: fontBold,
            color: isDeposit ? accent : navy,
          });
          page.drawText(row.balance, {
            x: width - margin - 86,
            y: y + 1,
            size: 9.5,
            font: fontRegular,
            color: slate,
          });
          page.drawLine({
            start: { x: margin, y: y - 10 },
            end: { x: width - margin, y: y - 10 },
            thickness: 0.5,
            color: border,
            dashArray: [3, 3],
            lineCap: LineCapStyle.Butt,
          });
          y -= 32;
        }

        // Subtle dashed demo watermark frame near bottom
        page.drawRectangle({
          x: margin,
          y: 64,
          width: width - margin * 2,
          height: 46,
          color: bgTint,
          borderColor: border,
          borderWidth: 1,
          borderDashArray: [5, 4],
          borderLineCap: LineCapStyle.Butt,
        });
        page.drawText('Synthetic sample statement generated locally for testing packet sorting, cover pages, and duplex merging.', {
          x: margin + 14,
          y: 84,
          size: 8.5,
          font: fontRegular,
          color: muted,
        });
      }

      const saved = await doc.save();
      results.push({
        filename: spec.filename,
        bytes: new Uint8Array(saved),
        pageCount: spec.pages.length,
      });
    }

    return results;
  } catch (err) {
    throw classifyPdfError(err);
  }
}
