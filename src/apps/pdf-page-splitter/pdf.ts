import type { SplitGroup } from './splitter';

export type PdfErrorCode = 'encrypted' | 'corrupt' | 'emptySelection' | 'failed';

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

export type SplitFileOutput = {
  group: SplitGroup;
  bytes: Uint8Array;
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

/**
 * Lazily loads pdf-lib and reads metadata & page count from a PDF byte array.
 */
export async function inspectPdf(bytes: Uint8Array): Promise<PdfInspection> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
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
 * Lazily loads pdf-lib and splits a source PDF into multiple independent PDFs
 * according to the provided split groups.
 */
export async function splitPdfByGroups(
  bytes: Uint8Array,
  groups: readonly SplitGroup[],
  onProgress?: (completed: number, total: number) => void,
): Promise<SplitFileOutput[]> {
  if (groups.length === 0) {
    throw new PdfProcessingError('emptySelection', 'No split groups defined.');
  }
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }

  try {
    const { PDFDocument } = await import('pdf-lib');
    const srcDoc = await PDFDocument.load(bytes);
    const totalPages = srcDoc.getPageCount();
    const outputs: SplitFileOutput[] = [];

    for (let g = 0; g < groups.length; g += 1) {
      const group = groups[g];
      if (group.pages.length === 0) {
        throw new PdfProcessingError('emptySelection', `Split group ${group.label} has no pages.`);
      }

      const indices = group.pages.map((page) => {
        if (!Number.isInteger(page) || page < 1 || page > totalPages) {
          throw new PdfProcessingError('failed', `Page ${page} is out of range.`);
        }
        return page - 1;
      });

      const outDoc = await PDFDocument.create();
      const copiedPages = await outDoc.copyPages(srcDoc, indices);
      for (const page of copiedPages) {
        outDoc.addPage(page);
      }

      const saved = await outDoc.save();
      outputs.push({ group, bytes: new Uint8Array(saved) });
      onProgress?.(g + 1, groups.length);
    }

    return outputs;
  } catch (err) {
    throw classifyPdfError(err);
  }
}

/**
 * Extracts a single split group into its own standalone PDF byte array.
 */
export async function extractSingleGroupPdf(
  bytes: Uint8Array,
  pages1Based: readonly number[],
): Promise<Uint8Array> {
  if (pages1Based.length === 0) {
    throw new PdfProcessingError('emptySelection', 'No pages selected.');
  }
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }

  try {
    const { PDFDocument } = await import('pdf-lib');
    const srcDoc = await PDFDocument.load(bytes);
    const totalPages = srcDoc.getPageCount();
    const indices = pages1Based.map((page) => {
      if (!Number.isInteger(page) || page < 1 || page > totalPages) {
        throw new PdfProcessingError('failed', `Page ${page} is out of range.`);
      }
      return page - 1;
    });

    const outDoc = await PDFDocument.create();
    const copiedPages = await outDoc.copyPages(srcDoc, indices);
    for (const page of copiedPages) {
      outDoc.addPage(page);
    }

    const saved = await outDoc.save();
    return new Uint8Array(saved);
  } catch (err) {
    throw classifyPdfError(err);
  }
}

const DEMO_SECTIONS: ReadonlyArray<{ section: string; heading: string; accent: [number, number, number] }> = [
  { section: 'COVER', heading: 'Annual Product Report', accent: [0.15, 0.39, 0.92] },
  { section: 'SUMMARY', heading: 'Executive Highlights', accent: [0.05, 0.58, 0.53] },
  { section: 'CHAPTER 1', heading: 'Market Overview', accent: [0.49, 0.23, 0.93] },
  { section: 'CHAPTER 1', heading: 'Customer Metrics', accent: [0.49, 0.23, 0.93] },
  { section: 'CHAPTER 2', heading: 'Product Roadmap', accent: [0.85, 0.47, 0.02] },
  { section: 'CHAPTER 2', heading: 'Engineering Velocity', accent: [0.85, 0.47, 0.02] },
  { section: 'CHAPTER 3', heading: 'Financial Outlook', accent: [0.09, 0.64, 0.29] },
  { section: 'APPENDIX', heading: 'Notes & References', accent: [0.88, 0.11, 0.28] },
];

/**
 * Generates a crisp, multi-section 8-page A4 demo PDF inside the browser
 * so visitors can try every split mode and download real split PDFs immediately.
 */
export async function generateDemoPdf(totalPages = 8): Promise<{ bytes: Uint8Array; filename: string }> {
  try {
    const { LineCapStyle, PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const safeCount = Math.min(24, Math.max(2, Math.floor(totalPages)));
    const doc = await PDFDocument.create();
    doc.setTitle('Lumi Demo Report');
    doc.setAuthor('Lumi Web Apps');
    doc.setSubject('Sample multi-page PDF for testing split ranges');

    const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

    const width = 595.28; // A4 width (pt)
    const height = 841.89; // A4 height (pt)

    for (let i = 0; i < safeCount; i += 1) {
      const pageNum = i + 1;
      const meta = DEMO_SECTIONS[i % DEMO_SECTIONS.length];
      const accent = rgb(meta.accent[0], meta.accent[1], meta.accent[2]);
      const darkInk = rgb(0.11, 0.14, 0.2);
      const mutedInk = rgb(0.42, 0.46, 0.54);
      const tintBg = rgb(
        0.95 + meta.accent[0] * 0.04,
        0.95 + meta.accent[1] * 0.04,
        0.95 + meta.accent[2] * 0.04,
      );

      const page = doc.addPage([width, height]);

      // Top accent bar
      page.drawRectangle({
        x: 0,
        y: height - 18,
        width,
        height: 18,
        color: accent,
      });

      // Outer dashed editorial frame (uses borderDashArray + LineCapStyle.Butt)
      page.drawRectangle({
        x: 34,
        y: 38,
        width: width - 68,
        height: height - 86,
        borderColor: accent,
        borderOpacity: 0.35,
        borderWidth: 1,
        borderDashArray: [6, 4],
        borderLineCap: LineCapStyle.Butt,
      });

      // Section pill
      page.drawRectangle({
        x: 56,
        y: height - 110,
        width: 140,
        height: 28,
        color: accent,
      });
      page.drawText(meta.section, {
        x: 70,
        y: height - 101,
        size: 11,
        font: fontBold,
        color: rgb(1, 1, 1),
      });

      // Large watermark-style page number badge
      page.drawRectangle({
        x: width - 154,
        y: height - 152,
        width: 98,
        height: 76,
        color: tintBg,
        borderColor: accent,
        borderWidth: 1.5,
      });
      page.drawText('PAGE', {
        x: width - 134,
        y: height - 98,
        size: 10,
        font: fontBold,
        color: mutedInk,
      });
      const numText = String(pageNum).padStart(2, '0');
      page.drawText(numText, {
        x: width - 136,
        y: height - 138,
        size: 38,
        font: fontBold,
        color: accent,
      });

      // Page heading
      page.drawText(meta.heading, {
        x: 56,
        y: height - 180,
        size: 28,
        font: fontBold,
        color: darkInk,
      });
      page.drawText(`Sample page ${pageNum} of ${safeCount} - generated locally in your browser`, {
        x: 56,
        y: height - 208,
        size: 12,
        font: fontRegular,
        color: mutedInk,
      });

      // Dashed divider line (uses dashArray + LineCapStyle.Butt)
      page.drawLine({
        start: { x: 56, y: height - 230 },
        end: { x: width - 56, y: height - 230 },
        thickness: 1.25,
        color: accent,
        opacity: 0.55,
        dashArray: [8, 5],
        lineCap: LineCapStyle.Butt,
      });

      // Placeholder editorial content cards
      for (let card = 0; card < 3; card += 1) {
        const cardTop = height - 270 - card * 135;
        page.drawRectangle({
          x: 56,
          y: cardTop - 102,
          width: width - 112,
          height: 102,
          color: rgb(0.975, 0.98, 0.99),
          borderColor: rgb(0.87, 0.9, 0.94),
          borderWidth: 1,
        });
        page.drawRectangle({
          x: 56,
          y: cardTop - 102,
          width: 6,
          height: 102,
          color: accent,
          opacity: 0.75,
        });

        page.drawText(`Block ${pageNum}.${card + 1} - ${meta.section} Content`, {
          x: 78,
          y: cardTop - 28,
          size: 13,
          font: fontBold,
          color: darkInk,
        });

        const lineWidths = [395, 360, 290];
        for (let ln = 0; ln < lineWidths.length; ln += 1) {
          page.drawRectangle({
            x: 78,
            y: cardTop - 52 - ln * 16,
            width: lineWidths[ln],
            height: 7,
            color: rgb(0.8, 0.84, 0.89),
          });
        }
      }

      // Dashed cut-guide footer line
      page.drawLine({
        start: { x: 56, y: 90 },
        end: { x: width - 56, y: 90 },
        thickness: 1,
        color: mutedInk,
        opacity: 0.45,
        dashArray: [4, 4],
        lineCap: LineCapStyle.Butt,
      });

      page.drawText('Lumi Split PDF Demo Document', {
        x: 56,
        y: 62,
        size: 10,
        font: fontRegular,
        color: mutedInk,
      });
      page.drawText(`Page ${pageNum} / ${safeCount}`, {
        x: width - 120,
        y: 62,
        size: 10,
        font: fontBold,
        color: darkInk,
      });
    }

    const saved = await doc.save();
    return {
      bytes: new Uint8Array(saved),
      filename: `lumi-demo-report-${safeCount}p.pdf`,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}
