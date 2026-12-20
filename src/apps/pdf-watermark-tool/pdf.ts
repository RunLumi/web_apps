import {
  clamp,
  computeImageDrawSize,
  computeWatermarkPlacements,
  detectImageFormat,
  expandWatermarkTokens,
  MAX_FONT_SIZE,
  MAX_OPACITY_PERCENT,
  MIN_FONT_SIZE,
  MIN_OPACITY_PERCENT,
  parseHexColor,
  parsePageRange,
  sanitizeWinAnsi,
  type PageDimensions,
  type PageRangeMode,
  type WatermarkLayoutOptions,
  type WatermarkMode,
} from './watermark';

export type PdfErrorCode = 'encrypted' | 'corrupt' | 'unsupportedImage' | 'failed';

export class PdfProcessingError extends Error {
  readonly code: PdfErrorCode;

  constructor(code: PdfErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfProcessingError';
    this.code = code;
  }
}

export interface PdfDocumentSummary {
  pageCount: number;
  pages: PageDimensions[];
  fileSize: number;
}

export interface WatermarkApplyRequest {
  mode: WatermarkMode;
  text: string;
  fontSize: number;
  bold: boolean;
  colorHex: string;
  opacityPercent: number;
  imageBytes: Uint8Array | null;
  imageScalePercent: number;
  layout: WatermarkLayoutOptions;
  pageRangeMode: PageRangeMode;
  customPageRange: string;
}

export const SAMPLE_PDF_FILENAME: string = 'project-proposal-sample.pdf';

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

/**
 * Lazily loads pdf-lib and generates a realistic 3-page sample PDF (US Letter 612x792 pt)
 * so users can test page range targeting, dynamic tokens, tiling, and logo stamps immediately.
 */
export async function generateSamplePdf(): Promise<Uint8Array> {
  try {
    const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

    const width = 612;
    const height = 792;
    const margin = 56;
    const contentWidth = width - margin * 2;
    const navy = rgb(0.11, 0.19, 0.31);
    const slate = rgb(0.32, 0.38, 0.46);
    const bodyColor = rgb(0.18, 0.22, 0.28);
    const divider = rgb(0.84, 0.87, 0.92);
    const tint = rgb(0.95, 0.97, 0.99);

    const drawHeader = (pageTitle: string, subtitle: string, pageNum: number) => {
      const page = doc.addPage([width, height]);
      page.drawRectangle({
        x: 0,
        y: height - 86,
        width,
        height: 86,
        color: navy,
      });
      page.drawText(sanitizeWinAnsi(pageTitle), {
        x: margin,
        y: height - 44,
        size: 20,
        font: fontBold,
        color: rgb(1, 1, 1),
      });
      page.drawText(sanitizeWinAnsi(subtitle), {
        x: margin,
        y: height - 66,
        size: 11,
        font: fontRegular,
        color: rgb(0.8, 0.86, 0.94),
      });
      page.drawLine({
        start: { x: margin, y: 52 },
        end: { x: margin + contentWidth, y: 52 },
        thickness: 0.75,
        color: divider,
      });
      page.drawText(sanitizeWinAnsi(`Sample Proposal  |  Page ${pageNum} of 3`), {
        x: margin,
        y: 34,
        size: 9,
        font: fontRegular,
        color: slate,
      });
      return page;
    };

    // Page 1 — Cover / Executive Summary
    const page1 = drawHeader(
      'Northwind Cloud Migration Proposal',
      'Page 1: Executive Summary & Cover Sheet',
      1,
    );
    page1.drawRectangle({
      x: margin,
      y: 550,
      width: contentWidth,
      height: 110,
      color: tint,
      borderColor: divider,
      borderWidth: 1,
    });
    page1.drawText('Prepared for: Northwind Operations Team', {
      x: margin + 20,
      y: 626,
      size: 13,
      font: fontBold,
      color: navy,
    });
    page1.drawText('Prepared by: Client-Side PDF Studio Demo', {
      x: margin + 20,
      y: 602,
      size: 11,
      font: fontRegular,
      color: bodyColor,
    });
    page1.drawText('Reference: NW-2026-Q4  |  Document Size: US Letter (612 x 792 pt)', {
      x: margin + 20,
      y: 578,
      size: 10,
      font: fontRegular,
      color: slate,
    });

    const p1Lines: readonly string[] = [
      'Executive Summary',
      'This three-page sample document is generated locally in your browser so you',
      'can preview and download watermarked PDFs without uploading personal files.',
      '',
      'Try these watermarking features on this document:',
      '- Switch Placement to Tiled Grid (2 x 3) to protect every section.',
      '- Use dynamic tokens like {page} and {total} to stamp unique page markers.',
      '- Choose Skip first page to keep this cover sheet clean while stamping pages 2-3.',
      '- Upload a transparent PNG logo to test alpha-preserving image watermarks.',
    ];
    let y1 = 508;
    for (const line of p1Lines) {
      if (!line) {
        y1 -= 12;
        continue;
      }
      const isHeading = line === 'Executive Summary';
      page1.drawText(sanitizeWinAnsi(line), {
        x: margin,
        y: y1,
        size: isHeading ? 13 : 11,
        font: isHeading ? fontBold : fontRegular,
        color: isHeading ? navy : bodyColor,
      });
      y1 -= isHeading ? 24 : 20;
    }

    // Page 2 — Scope & Milestones
    const page2 = drawHeader(
      'Project Scope & Delivery Timeline',
      'Page 2: Phased Implementation Milestones',
      2,
    );
    const milestones: readonly [string, string, string][] = [
      ['Phase 1: Discovery', 'Weeks 1-2', 'Architecture audit, security baseline, workload inventory'],
      ['Phase 2: Pilot', 'Weeks 3-5', 'Staging cluster setup, data sync tests, latency checks'],
      ['Phase 3: Cutover', 'Weeks 6-8', 'Blue/green production migration and traffic verification'],
      ['Phase 4: Handover', 'Weeks 9-10', 'Runbook documentation, observability alerts, team training'],
    ];
    let y2 = 648;
    page2.drawRectangle({
      x: margin,
      y: y2 - 8,
      width: contentWidth,
      height: 28,
      color: tint,
    });
    page2.drawText('Milestone', { x: margin + 10, y: y2, size: 10.5, font: fontBold, color: navy });
    page2.drawText('Timeline', { x: margin + 150, y: y2, size: 10.5, font: fontBold, color: navy });
    page2.drawText('Deliverables', { x: margin + 235, y: y2, size: 10.5, font: fontBold, color: navy });
    y2 -= 34;

    for (const [phase, time, desc] of milestones) {
      page2.drawText(sanitizeWinAnsi(phase), {
        x: margin + 10,
        y: y2,
        size: 10,
        font: fontBold,
        color: bodyColor,
      });
      page2.drawText(sanitizeWinAnsi(time), {
        x: margin + 150,
        y: y2,
        size: 10,
        font: fontRegular,
        color: slate,
      });
      page2.drawText(sanitizeWinAnsi(desc), {
        x: margin + 235,
        y: y2,
        size: 9.5,
        font: fontRegular,
        color: bodyColor,
      });
      page2.drawLine({
        start: { x: margin, y: y2 - 12 },
        end: { x: margin + contentWidth, y: y2 - 12 },
        thickness: 0.5,
        color: divider,
      });
      y2 -= 36;
    }

    // Page 3 — Budget & Sign-off
    const page3 = drawHeader(
      'Estimated Budget & Sign-Off',
      'Page 3: Cost Summary & Stakeholder Approval',
      3,
    );
    const items: readonly [string, string][] = [
      ['Cloud readiness & security review', '$12,500'],
      ['Pilot environment & migration tooling', '$18,000'],
      ['Production cutover & validation support', '$24,500'],
      ['Team enablement & operations runbooks', '$9,000'],
      ['Total Estimated Investment', '$64,000'],
    ];
    let y3 = 640;
    for (let i = 0; i < items.length; i += 1) {
      const [label, amount] = items[i];
      const isTotal = i === items.length - 1;
      if (isTotal) {
        page3.drawRectangle({
          x: margin,
          y: y3 - 10,
          width: contentWidth,
          height: 30,
          color: tint,
        });
      }
      page3.drawText(sanitizeWinAnsi(label), {
        x: margin + 12,
        y: y3,
        size: isTotal ? 11.5 : 10.5,
        font: isTotal ? fontBold : fontRegular,
        color: isTotal ? navy : bodyColor,
      });
      page3.drawText(sanitizeWinAnsi(amount), {
        x: margin + contentWidth - 78,
        y: y3,
        size: isTotal ? 11.5 : 10.5,
        font: fontBold,
        color: isTotal ? navy : bodyColor,
      });
      y3 -= 36;
    }

    page3.drawLine({
      start: { x: margin, y: 280 },
      end: { x: margin + 210, y: 280 },
      thickness: 1,
      color: slate,
    });
    page3.drawText('Authorized Signature', { x: margin, y: 262, size: 9.5, font: fontRegular, color: slate });

    page3.drawLine({
      start: { x: margin + 290, y: 280 },
      end: { x: margin + contentWidth, y: 280 },
      thickness: 1,
      color: slate,
    });
    page3.drawText('Approval Date', { x: margin + 290, y: 262, size: 9.5, font: fontRegular, color: slate });

    return await doc.save();
  } catch (err) {
    throw classifyPdfError(err);
  }
}

/**
 * Lazily reads PDF page count and individual page dimensions.
 */
export async function readPdfSummary(bytes: Uint8Array): Promise<PdfDocumentSummary> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }

  try {
    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    const rawPages = doc.getPages();
    const pages: PageDimensions[] = rawPages.map((p) => {
      const size = p.getSize();
      return { width: Math.round(size.width * 100) / 100, height: Math.round(size.height * 100) / 100 };
    });

    return {
      pageCount: pages.length,
      pages,
      fileSize: bytes.byteLength,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}

/**
 * Lazily loads pdf-lib and stamps text or PNG/JPEG logo watermarks onto the targeted
 * pages of the PDF document. PNG transparency (alpha channel) is preserved natively.
 */
export async function applyWatermarkToPdf(
  bytes: Uint8Array,
  request: WatermarkApplyRequest,
): Promise<Uint8Array> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }

  try {
    const { PDFDocument, StandardFonts, degrees, rgb } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    const allPages = doc.getPages();
    const totalPages = allPages.length;

    const rangeResult = parsePageRange(request.pageRangeMode, request.customPageRange, totalPages);
    if (!rangeResult.ok) {
      throw new PdfProcessingError('failed', 'Invalid page range.');
    }

    const opacity = clamp(request.opacityPercent, MIN_OPACITY_PERCENT, MAX_OPACITY_PERCENT) / 100;

    if (request.mode === 'text') {
      const colorResult = parseHexColor(request.colorHex);
      const rgbVals = colorResult.ok ? colorResult.rgb : { r: 0.8627, g: 0.149, b: 0.149 };
      const font = await doc.embedFont(
        request.bold ? StandardFonts.HelveticaBold : StandardFonts.Helvetica,
      );
      const fontSize = clamp(request.fontSize, MIN_FONT_SIZE, MAX_FONT_SIZE);

      for (const pageNum of rangeResult.pages) {
        const page = allPages[pageNum - 1];
        if (!page) continue;
        const size = page.getSize();
        const expanded = expandWatermarkTokens(request.text, pageNum, totalPages);
        const safeText = sanitizeWinAnsi(expanded);
        if (!safeText) continue;

        const textWidth = font.widthOfTextAtSize(safeText, fontSize);
        const textHeight = font.heightAtSize(fontSize, { descender: false });
        const placements = computeWatermarkPlacements(
          { width: size.width, height: size.height },
          textWidth,
          textHeight,
          request.layout,
        );

        for (const p of placements) {
          page.drawText(safeText, {
            x: p.x,
            y: p.y,
            size: fontSize,
            font,
            color: rgb(rgbVals.r, rgbVals.g, rgbVals.b),
            opacity,
            rotate: degrees(p.rotationDeg),
          });
        }
      }
    } else {
      if (!request.imageBytes || request.imageBytes.byteLength === 0) {
        throw new PdfProcessingError('unsupportedImage', 'No watermark image provided.');
      }
      const format = detectImageFormat(request.imageBytes);
      if (!format) {
        throw new PdfProcessingError('unsupportedImage', 'Image must be PNG or JPEG.');
      }

      const embedded =
        format === 'png'
          ? await doc.embedPng(request.imageBytes)
          : await doc.embedJpg(request.imageBytes);

      for (const pageNum of rangeResult.pages) {
        const page = allPages[pageNum - 1];
        if (!page) continue;
        const size = page.getSize();
        const drawSize = computeImageDrawSize(
          embedded.width,
          embedded.height,
          { width: size.width, height: size.height },
          request.imageScalePercent,
        );
        const placements = computeWatermarkPlacements(
          { width: size.width, height: size.height },
          drawSize.width,
          drawSize.height,
          request.layout,
        );

        for (const p of placements) {
          page.drawImage(embedded, {
            x: p.x,
            y: p.y,
            width: drawSize.width,
            height: drawSize.height,
            opacity,
            rotate: degrees(p.rotationDeg),
          });
        }
      }
    }

    return await doc.save();
  } catch (err) {
    throw classifyPdfError(err);
  }
}
