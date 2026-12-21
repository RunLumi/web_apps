import {
  computeMergePlan,
  computeTargetPageDimensions,
  formatTemplate,
  hasPdfMagicBytes,
  PAGE_SIZE_PRESETS,
  sanitizeWinAnsi,
  type DemoKind,
  type MergeConfig,
  type OutlineEntry,
  type PdfQueueItem,
} from './mergePlan';

export type PdfInspectErrorCode = 'not_pdf' | 'encrypted' | 'invalid';

export class PdfInspectError extends Error {
  readonly code: PdfInspectErrorCode;

  constructor(code: PdfInspectErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfInspectError';
    this.code = code;
  }
}

export interface MergedPdfLabels {
  creatorApp: string;
  pageNumberTemplate: string; // e.g. "Page {current} of {total}"
}

export interface MergedPdfResult {
  bytes: Uint8Array;
  pageCount: number;
  blankPagesAdded: number;
  bookmarkCount: number;
}

function isEncryptedError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return (
    err.name === 'EncryptedPDFError' ||
    /encrypt/i.test(err.message) ||
    /password/i.test(err.message)
  );
}

/**
 * Validates raw PDF bytes locally and returns the page count.
 * Detects encrypted / password-protected PDFs cleanly without crashing.
 */
export async function inspectPdfBytes(bytes: Uint8Array): Promise<{ pageCount: number }> {
  if (!hasPdfMagicBytes(bytes)) {
    throw new PdfInspectError('not_pdf');
  }

  const { PDFDocument } = await import('pdf-lib');

  let doc;
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  } catch (err) {
    if (isEncryptedError(err)) {
      throw new PdfInspectError('encrypted');
    }
    throw new PdfInspectError('invalid');
  }

  if (doc.isEncrypted) {
    throw new PdfInspectError('encrypted');
  }

  const pageCount = doc.getPageCount();
  if (pageCount < 1) {
    throw new PdfInspectError('invalid');
  }

  return { pageCount };
}

/**
 * Builds one of 3 crisp, realistic demo PDFs locally via pdf-lib so users can
 * test merging, range slicing, blank separators, normalization, and page numbers
 * with zero file uploads.
 */
export async function buildDemoPdfBytes(kind: DemoKind): Promise<Uint8Array> {
  const { LineCapStyle, PDFDocument, rgb, StandardFonts } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  doc.setCreator('RunLumi Offline PDF Merger');
  doc.setProducer('pdf-lib');

  if (kind === 'executive') {
    doc.setTitle('01 Executive Summary');
    const { width, height } = PAGE_SIZE_PRESETS.letter;
    const accent = rgb(0.145, 0.388, 0.922); // #2563EB
    const ink = rgb(0.059, 0.09, 0.165);
    const muted = rgb(0.392, 0.455, 0.545);
    const cardBg = rgb(0.957, 0.969, 0.996);
    const lineColor = rgb(0.847, 0.878, 0.925);

    // Page 1 — Executive overview
    const p1 = doc.addPage([width, height]);
    p1.drawRectangle({ x: 0, y: height - 10, width, height: 10, color: accent });
    p1.drawText('DEMO DOCUMENT 01  /  US LETTER PORTRAIT (612 x 792 pt)', {
      x: 54,
      y: height - 48,
      size: 9,
      font: fontBold,
      color: accent,
    });
    p1.drawText('Q4 2026 Executive Summary', {
      x: 54,
      y: height - 84,
      size: 26,
      font: fontBold,
      color: ink,
    });
    p1.drawText('Annual Board Briefing  |  Prepared Offline (Synthetic Sample)', {
      x: 54,
      y: height - 106,
      size: 11,
      font: fontRegular,
      color: muted,
    });
    p1.drawLine({
      start: { x: 54, y: height - 122 },
      end: { x: width - 54, y: height - 122 },
      thickness: 1,
      color: lineColor,
      lineCap: LineCapStyle.Butt,
    });

    const kpis = [
      { label: 'ANNUAL REVENUE', value: '$14.8M', note: '+22% YoY growth' },
      { label: 'OPERATING MARGIN', value: '24.6%', note: '+310 bps vs Q3' },
      { label: 'ACTIVE CUSTOMERS', value: '1,420', note: '98.1% retention' },
    ];
    const cardW = (width - 108 - 28) / 3;
    kpis.forEach((kpi, idx) => {
      const cx = 54 + idx * (cardW + 14);
      const cy = height - 224;
      p1.drawRectangle({
        x: cx,
        y: cy,
        width: cardW,
        height: 80,
        color: cardBg,
        borderColor: lineColor,
        borderWidth: 1,
      });
      p1.drawText(kpi.label, { x: cx + 14, y: cy + 58, size: 7.5, font: fontBold, color: muted });
      p1.drawText(kpi.value, { x: cx + 14, y: cy + 31, size: 20, font: fontBold, color: ink });
      p1.drawText(kpi.note, { x: cx + 14, y: cy + 13, size: 8.5, font: fontRegular, color: accent });
    });

    p1.drawText('Strategic Highlights', {
      x: 54,
      y: height - 266,
      size: 14,
      font: fontBold,
      color: ink,
    });
    const bullets = [
      '1. Enterprise renewals closed ahead of plan across North America and EMEA.',
      '2. Infrastructure efficiency initiative lowered per-seat cloud spend by 19%.',
      '3. Self-serve onboarding reduced median time-to-first-value from 6 days to 1.8 days.',
      '4. Zero unplanned downtime recorded across all core production regions in Q4.',
    ];
    bullets.forEach((line, i) => {
      p1.drawText(line, {
        x: 62,
        y: height - 294 - i * 24,
        size: 10.5,
        font: fontRegular,
        color: ink,
      });
    });

    p1.drawRectangle({
      x: 54,
      y: 120,
      width: width - 108,
      height: 250,
      color: rgb(0.985, 0.99, 1),
      borderColor: accent,
      borderWidth: 1,
      borderDashArray: [4, 3],
    });
    p1.drawText('KEY TAKEAWAY FOR MERGE TESTING', {
      x: 74,
      y: 338,
      size: 9,
      font: fontBold,
      color: accent,
    });
    p1.drawText(
      'This file uses US Letter portrait pages (612 x 792 pt). Combine it with the A4 financials',
      { x: 74, y: 312, size: 10.5, font: fontRegular, color: ink },
    );
    p1.drawText(
      'report and the Landscape appendix to test orientation-preserving size normalization,',
      { x: 74, y: 294, size: 10.5, font: fontRegular, color: ink },
    );
    p1.drawText(
      'duplex blank separators, odd/even page ranges, and global footer numbering.',
      { x: 74, y: 276, size: 10.5, font: fontRegular, color: ink },
    );
    p1.drawText('Original Document: 01-executive-summary.pdf  (Source page 1 of 2)', {
      x: 54,
      y: 42,
      size: 8.5,
      font: fontRegular,
      color: muted,
    });

    // Page 2 — Roadmap
    const p2 = doc.addPage([width, height]);
    p2.drawRectangle({ x: 0, y: height - 10, width, height: 10, color: accent });
    p2.drawText('01 EXECUTIVE SUMMARY  /  ROADMAP', {
      x: 54,
      y: height - 48,
      size: 9,
      font: fontBold,
      color: accent,
    });
    p2.drawText('2027 Execution Milestones', {
      x: 54,
      y: height - 80,
      size: 22,
      font: fontBold,
      color: ink,
    });

    const quarters = [
      { q: 'Q1 2027', title: 'Platform Hardening & Audit', detail: 'SOC 2 Type II renewal, multi-region failover drill.' },
      { q: 'Q2 2027', title: 'Self-Serve Analytics Launch', detail: 'Customer cohorts, exportable board packets, live alerts.' },
      { q: 'Q3 2027', title: 'EMEA Localization Expansion', detail: 'Regional billing templates, 6 new UI locales.' },
      { q: 'Q4 2027', title: 'Enterprise Workflow Suite', detail: 'Batch approvals, audit logs, and custom SSO rules.' },
    ];
    quarters.forEach((item, idx) => {
      const y = height - 170 - idx * 116;
      p2.drawRectangle({ x: 54, y, width: 92, height: 68, color: accent });
      p2.drawText(item.q, { x: 68, y: y + 29, size: 12, font: fontBold, color: rgb(1, 1, 1) });
      p2.drawRectangle({
        x: 146,
        y,
        width: width - 200,
        height: 68,
        color: cardBg,
        borderColor: lineColor,
        borderWidth: 1,
      });
      p2.drawText(item.title, { x: 164, y: y + 40, size: 13, font: fontBold, color: ink });
      p2.drawText(item.detail, { x: 164, y: y + 18, size: 10, font: fontRegular, color: muted });
    });

    p2.drawText('Original Document: 01-executive-summary.pdf  (Source page 2 of 2)', {
      x: 54,
      y: 42,
      size: 8.5,
      font: fontRegular,
      color: muted,
    });
  } else if (kind === 'financials') {
    doc.setTitle('02 Q4 Financials');
    const { width, height } = PAGE_SIZE_PRESETS.a4;
    const accent = rgb(0.059, 0.463, 0.431); // #0F766E
    const ink = rgb(0.059, 0.09, 0.165);
    const muted = rgb(0.392, 0.455, 0.545);
    const lineColor = rgb(0.835, 0.882, 0.875);
    const rowAlt = rgb(0.945, 0.976, 0.973);

    const drawHeader = (page: ReturnType<typeof doc.addPage>, subtitle: string) => {
      page.drawRectangle({ x: 0, y: height - 10, width, height: 10, color: accent });
      page.drawText('DEMO DOCUMENT 02  /  A4 PORTRAIT (595 x 842 pt)', {
        x: 48,
        y: height - 44,
        size: 9,
        font: fontBold,
        color: accent,
      });
      page.drawText(subtitle, {
        x: 48,
        y: height - 76,
        size: 21,
        font: fontBold,
        color: ink,
      });
      page.drawLine({
        start: { x: 48, y: height - 92 },
        end: { x: width - 48, y: height - 92 },
        thickness: 1,
        color: lineColor,
        lineCap: LineCapStyle.Butt,
      });
    };

    // Page 1 — Revenue table
    const p1 = doc.addPage([width, height]);
    drawHeader(p1, 'Q4 Revenue Summary Table');

    const rows = [
      ['Segment', 'Q3 2026', 'Q4 2026', 'QoQ'],
      ['Enterprise Subscriptions', '$2,140,000', '$2,490,000', '+16.4%'],
      ['Mid-Market Plans', '$980,000', '$1,120,000', '+14.3%'],
      ['Usage & API Add-ons', '$340,000', '$415,000', '+22.1%'],
      ['Professional Services', '$210,000', '$235,000', '+11.9%'],
      ['Total Recognized Revenue', '$3,670,000', '$4,260,000', '+16.1%'],
    ];
    const colX = [56, 260, 365, 470];
    rows.forEach((row, rIdx) => {
      const y = height - 148 - rIdx * 38;
      if (rIdx === 0) {
        p1.drawRectangle({ x: 48, y: y - 10, width: width - 96, height: 32, color: accent });
      } else if (rIdx === rows.length - 1) {
        p1.drawRectangle({ x: 48, y: y - 10, width: width - 96, height: 32, color: rowAlt });
      } else if (rIdx % 2 === 0) {
        p1.drawRectangle({ x: 48, y: y - 10, width: width - 96, height: 32, color: rgb(0.975, 0.988, 0.986) });
      }
      row.forEach((cell, cIdx) => {
        p1.drawText(cell, {
          x: colX[cIdx],
          y: y + 2,
          size: 10,
          font: rIdx === 0 || rIdx === rows.length - 1 ? fontBold : fontRegular,
          color: rIdx === 0 ? rgb(1, 1, 1) : ink,
        });
      });
    });

    p1.drawText('Original Document: 02-q4-financials.pdf  (Source page 1 of 3)', {
      x: 48,
      y: 42,
      size: 8.5,
      font: fontRegular,
      color: muted,
    });

    // Page 2 — Expense breakdown bars with dashed gridlines
    const p2 = doc.addPage([width, height]);
    drawHeader(p2, 'Operating Expense Breakdown');
    const expenses = [
      { label: 'Engineering & R&D', pct: 42, amount: '$1,344k' },
      { label: 'Sales & Marketing', pct: 28, amount: '$896k' },
      { label: 'Cloud & Support Ops', pct: 18, amount: '$576k' },
      { label: 'General & Admin', pct: 12, amount: '$384k' },
    ];
    const barOriginX = 190;
    const barMaxW = 300;
    for (let g = 0; g <= 4; g += 1) {
      const gx = barOriginX + (barMaxW * g) / 4;
      p2.drawLine({
        start: { x: gx, y: height - 135 },
        end: { x: gx, y: height - 415 },
        thickness: 0.7,
        color: lineColor,
        dashArray: [3, 3],
        lineCap: LineCapStyle.Butt,
      });
      p2.drawText(`${g * 12.5}%`, {
        x: gx - 10,
        y: height - 432,
        size: 8,
        font: fontRegular,
        color: muted,
      });
    }
    expenses.forEach((exp, idx) => {
      const y = height - 190 - idx * 62;
      p2.drawText(exp.label, { x: 48, y: y + 10, size: 10.5, font: fontBold, color: ink });
      p2.drawText(exp.amount, { x: 48, y: y - 6, size: 9, font: fontRegular, color: muted });
      const bw = Math.min(barMaxW, (exp.pct / 50) * barMaxW);
      p2.drawRectangle({ x: barOriginX, y: y - 4, width: bw, height: 26, color: accent });
      p2.drawText(`${exp.pct}%`, {
        x: barOriginX + bw + 8,
        y: y + 5,
        size: 10,
        font: fontBold,
        color: accent,
      });
    });

    p2.drawText('Original Document: 02-q4-financials.pdf  (Source page 2 of 3)', {
      x: 48,
      y: 42,
      size: 8.5,
      font: fontRegular,
      color: muted,
    });

    // Page 3 — Cash flow notes
    const p3 = doc.addPage([width, height]);
    drawHeader(p3, 'Cash Flow & Liquidity Notes');
    const notes = [
      'Ending Cash Balance: $9.42M (up from $8.15M in Q3 2026).',
      'Operating Cash Flow: +$1.39M driven by annual upfront prepayments.',
      'Capital Expenditures: $120k (office hardware and lab test rigs).',
      'Deferred Revenue: $5.88M (+18% QoQ), providing 4+ quarters visibility.',
      'Audit Status: Unaudited management draft — figures are synthetic demo data.',
    ];
    notes.forEach((note, idx) => {
      p3.drawRectangle({
        x: 48,
        y: height - 160 - idx * 56,
        width: width - 96,
        height: 40,
        color: rowAlt,
        borderColor: lineColor,
        borderWidth: 0.8,
      });
      p3.drawText(note, {
        x: 64,
        y: height - 144 - idx * 56,
        size: 10.5,
        font: fontRegular,
        color: ink,
      });
    });
    p3.drawText('Original Document: 02-q4-financials.pdf  (Source page 3 of 3)', {
      x: 48,
      y: 42,
      size: 8.5,
      font: fontRegular,
      color: muted,
    });
  } else {
    doc.setTitle('03 Appendix Notes');
    // Landscape US Letter (792 x 612 pt) to showcase mixed-orientation merging
    const width = PAGE_SIZE_PRESETS.letter.height;
    const height = PAGE_SIZE_PRESETS.letter.width;
    const accent = rgb(0.706, 0.325, 0.035); // #B45309
    const ink = rgb(0.059, 0.09, 0.165);
    const muted = rgb(0.392, 0.455, 0.545);
    const tint = rgb(0.996, 0.976, 0.945);

    const p1 = doc.addPage([width, height]);
    p1.drawRectangle({ x: 0, y: height - 10, width, height: 10, color: accent });
    p1.drawText('DEMO DOCUMENT 03  /  US LETTER LANDSCAPE (792 x 612 pt)', {
      x: 54,
      y: height - 46,
      size: 9,
      font: fontBold,
      color: accent,
    });
    p1.drawText('Appendix: Definitions & Methodology', {
      x: 54,
      y: height - 80,
      size: 24,
      font: fontBold,
      color: ink,
    });

    p1.drawRectangle({
      x: 54,
      y: 130,
      width: width - 108,
      height: 365,
      color: tint,
      borderColor: accent,
      borderWidth: 1,
      borderDashArray: [5, 3],
    });

    const glossary = [
      ['ARR (Annual Recurring Revenue)', 'Value of annualized active subscription contracts excluding one-time services.'],
      ['Net Dollar Retention (NDR)', 'Revenue retained over 12 months from existing cohorts including expansion and churn.'],
      ['Operating Margin', 'Operating income divided by total recognized revenue for the reporting period.'],
      ['Orientation-Preserving Resize', 'Landscape pages stay landscape when normalized to US Letter (792x612) or A4 (842x595).'],
    ];
    glossary.forEach(([term, desc], idx) => {
      const y = height - 168 - idx * 78;
      p1.drawText(term, { x: 80, y, size: 12, font: fontBold, color: accent });
      p1.drawText(desc, { x: 80, y: y - 20, size: 10.5, font: fontRegular, color: ink });
      if (idx < glossary.length - 1) {
        p1.drawLine({
          start: { x: 80, y: y - 38 },
          end: { x: width - 80, y: y - 38 },
          thickness: 0.7,
          color: rgb(0.914, 0.824, 0.69),
          lineCap: LineCapStyle.Butt,
        });
      }
    });

    p1.drawText('Original Document: 03-appendix-notes.pdf  (Source page 1 of 1)', {
      x: 54,
      y: 42,
      size: 8.5,
      font: fontRegular,
      color: muted,
    });
  }

  return doc.save();
}

async function attachOutlineBookmarks(
  doc: import('pdf-lib').PDFDocument,
  outline: readonly OutlineEntry[],
): Promise<number> {
  if (outline.length === 0) return 0;

  const { PDFArray, PDFName, PDFNumber, PDFString } = await import('pdf-lib');
  const pages = doc.getPages();
  const context = doc.context;

  const validEntries = outline.filter(
    (entry) => entry.startPageIndex >= 0 && entry.startPageIndex < pages.length,
  );
  if (validEntries.length === 0) return 0;

  const outlineDict = context.obj({
    Type: PDFName.of('Outlines'),
    Count: PDFNumber.of(validEntries.length),
  });
  const outlineRef = context.register(outlineDict);

  const itemRefs = validEntries.map((entry) => {
    const destArray = PDFArray.withContext(context);
    destArray.push(pages[entry.startPageIndex].ref);
    destArray.push(PDFName.of('Fit'));

    const itemDict = context.obj({
      Title: PDFString.of(sanitizeWinAnsi(entry.title) || 'Document'),
      Parent: outlineRef,
      Dest: destArray,
    });
    return context.register(itemDict);
  });

  for (let i = 0; i < itemRefs.length; i += 1) {
    const dict = context.lookup(itemRefs[i]);
    if (dict && 'set' in dict && typeof dict.set === 'function') {
      if (i > 0) dict.set(PDFName.of('Prev'), itemRefs[i - 1]);
      if (i < itemRefs.length - 1) dict.set(PDFName.of('Next'), itemRefs[i + 1]);
    }
  }

  outlineDict.set(PDFName.of('First'), itemRefs[0]);
  outlineDict.set(PDFName.of('Last'), itemRefs[itemRefs.length - 1]);
  doc.catalog.set(PDFName.of('Outlines'), outlineRef);
  doc.catalog.set(PDFName.of('PageMode'), PDFName.of('UseOutlines'));

  return validEntries.length;
}

/**
 * Merges queued PDFs entirely in-browser memory using lazy-loaded pdf-lib.
 * Lazily synthesizes demo PDFs only at export time when needed.
 */
export async function buildMergedPdf(
  items: readonly PdfQueueItem[],
  fileBytesMap: ReadonlyMap<string, Uint8Array>,
  config: MergeConfig,
  labels: MergedPdfLabels,
): Promise<MergedPdfResult> {
  const plan = computeMergePlan(items, config);
  if (plan.hasRangeErrors) {
    throw new Error('Invalid page range in queue');
  }
  if (plan.exceedsMaxPages) {
    throw new Error('Output page limit exceeded');
  }
  if (plan.totalOutputPages === 0) {
    throw new Error('No pages selected to merge');
  }

  const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib');

  // Load each referenced source PDF once
  const loadedDocs = new Map<string, import('pdf-lib').PDFDocument>();
  const demoCache = new Map<DemoKind, Uint8Array>();

  const neededIds = new Set<string>();
  for (const page of plan.pages) {
    if (page.kind === 'source' && page.sourceId) neededIds.add(page.sourceId);
  }

  for (const item of items) {
    if (!neededIds.has(item.id)) continue;

    let bytes = fileBytesMap.get(item.id);
    if (!bytes && item.isDemo && item.demoKind) {
      let cachedDemo = demoCache.get(item.demoKind);
      if (!cachedDemo) {
        cachedDemo = await buildDemoPdfBytes(item.demoKind);
        demoCache.set(item.demoKind, cachedDemo);
      }
      bytes = cachedDemo;
    }

    if (!bytes) {
      throw new Error(`Missing PDF data for ${item.filename}`);
    }

    const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: false });
    loadedDocs.set(item.id, srcDoc);
  }

  const merged = await PDFDocument.create();
  let lastPageSize: { width: number; height: number } = {
    width: PAGE_SIZE_PRESETS.letter.width,
    height: PAGE_SIZE_PRESETS.letter.height,
  };

  for (const planned of plan.pages) {
    if (planned.kind === 'blank') {
      const targetDims = computeTargetPageDimensions(
        lastPageSize.width,
        lastPageSize.height,
        config.pageSize,
      );
      merged.addPage([targetDims.width, targetDims.height]);
      lastPageSize = { width: targetDims.width, height: targetDims.height };
      continue;
    }

    if (!planned.sourceId || planned.sourcePageNumber === undefined) continue;
    const srcDoc = loadedDocs.get(planned.sourceId);
    if (!srcDoc) continue;

    const srcIndex = planned.sourcePageNumber - 1;
    const srcPage = srcDoc.getPage(srcIndex);
    const { width: srcW, height: srcH } = srcPage.getSize();

    if (config.pageSize === 'original') {
      const [copied] = await merged.copyPages(srcDoc, [srcIndex]);
      merged.addPage(copied);
      lastPageSize = { width: srcW, height: srcH };
    } else {
      const dims = computeTargetPageDimensions(srcW, srcH, config.pageSize);
      const destPage = merged.addPage([dims.width, dims.height]);
      const embedded = await merged.embedPage(srcPage);
      destPage.drawPage(embedded, {
        x: dims.drawX,
        y: dims.drawY,
        width: dims.drawW,
        height: dims.drawH,
      });
      lastPageSize = { width: dims.width, height: dims.height };
    }
  }

  const totalPages = merged.getPageCount();

  // Optional global footer page numbers
  if (config.addPageNumbers && totalPages > 0) {
    const footerFont = await merged.embedFont(StandardFonts.Helvetica);
    const footerSize = 9;
    const footerColor = rgb(0.278, 0.333, 0.412); // #475569
    const pages = merged.getPages();

    for (let i = 0; i < pages.length; i += 1) {
      const page = pages[i];
      const { width } = page.getSize();
      const rawText = formatTemplate(labels.pageNumberTemplate, {
        current: i + 1,
        total: totalPages,
      });
      const safeText = sanitizeWinAnsi(rawText) || `${i + 1} / ${totalPages}`;
      const textWidth = footerFont.widthOfTextAtSize(safeText, footerSize);
      const x = Math.max(18, (width - textWidth) / 2);

      // Clean white pill backdrop so page numbers stay legible over dark margins
      page.drawRectangle({
        x: x - 6,
        y: 12,
        width: textWidth + 12,
        height: 15,
        color: rgb(1, 1, 1),
        opacity: 0.88,
      });
      page.drawText(safeText, {
        x,
        y: 16,
        size: footerSize,
        font: footerFont,
        color: footerColor,
      });
    }
  }

  // Metadata
  const now = new Date();
  if (config.title.trim()) merged.setTitle(config.title.trim());
  if (config.author.trim()) merged.setAuthor(config.author.trim());
  if (config.subject.trim()) merged.setSubject(config.subject.trim());
  merged.setCreator(labels.creatorApp);
  merged.setProducer('pdf-lib');
  merged.setCreationDate(now);
  merged.setModificationDate(now);

  // Real PDF bookmarks / outline tree
  let bookmarkCount = 0;
  try {
    bookmarkCount = await attachOutlineBookmarks(merged, plan.outline);
  } catch {
    bookmarkCount = 0;
  }

  const outBytes = await merged.save();
  return {
    bytes: outBytes,
    pageCount: totalPages,
    blankPagesAdded: plan.blankPagesAdded,
    bookmarkCount,
  };
}
