import {
  getEffectiveRotation,
  normalizeRotation,
  SAMPLE_PAGE_SPECS,
  SAMPLE_PDF_FILENAME,
  type PageItem,
  type SourcePageMeta,
} from './reorder';

export type PdfErrorCode = 'encrypted' | 'corrupt' | 'invalidPages' | 'failed';

export class PdfReorderError extends Error {
  readonly code: PdfErrorCode;

  constructor(code: PdfErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfReorderError';
    this.code = code;
  }
}

export interface PdfDocumentInfo {
  pageCount: number;
  pages: SourcePageMeta[];
}

function classifyPdfError(err: unknown): PdfReorderError {
  if (err instanceof PdfReorderError) return err;

  const text =
    err instanceof Error ? `${err.name} ${err.message}`.toLowerCase() : String(err).toLowerCase();

  if (text.includes('encrypt') || text.includes('password')) {
    return new PdfReorderError('encrypted', 'PDF is encrypted or password-protected.');
  }

  if (
    text.includes('invalid') ||
    text.includes('header') ||
    text.includes('parse') ||
    text.includes('corrupt') ||
    text.includes('no pdf') ||
    text.includes('xref')
  ) {
    return new PdfReorderError('corrupt', 'PDF file appears corrupt or unreadable.');
  }

  return new PdfReorderError('failed', 'PDF processing failed.');
}

/**
 * Lazily loads pdf-lib and returns the page count plus each page's dimensions
 * and current normalized rotation angle.
 */
export async function getPdfPageInfo(bytes: Uint8Array): Promise<PdfDocumentInfo> {
  if (bytes.byteLength === 0) {
    throw new PdfReorderError('corrupt', 'PDF file is empty.');
  }

  try {
    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes);
    const pdfPages = doc.getPages();

    if (pdfPages.length < 1) {
      throw new PdfReorderError('corrupt', 'PDF contains no readable pages.');
    }

    const pages: SourcePageMeta[] = pdfPages.map((page, index) => {
      const size = page.getSize();
      return {
        pageNumber: index + 1,
        width: Math.round(size.width),
        height: Math.round(size.height),
        rotation: normalizeRotation(page.getRotation().angle),
      };
    });

    return {
      pageCount: pages.length,
      pages,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}

/**
 * Lazily loads pdf-lib and creates a 6-page sample PDF with distinct color-coded
 * numbered pages so users can test reordering, duplicating, rotating, and exporting
 * immediately without uploading a file.
 */
export async function createSampleSixPagePdf(): Promise<{
  bytes: Uint8Array;
  info: PdfDocumentInfo;
  filename: string;
}> {
  try {
    const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    doc.setTitle('Sample 6-page PDF');
    doc.setCreator('Lumi Web Apps');

    const font = await doc.embedFont(StandardFonts.Helvetica);
    const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);

    const width = 595.28; // A4 portrait width (pt)
    const height = 841.89; // A4 portrait height (pt)
    const inset = 28;
    const pages: SourcePageMeta[] = [];

    for (const spec of SAMPLE_PAGE_SPECS) {
      const page = doc.addPage([width, height]);
      const bg = rgb(spec.bgRgb[0], spec.bgRgb[1], spec.bgRgb[2]);
      const accent = rgb(spec.accentRgb[0], spec.accentRgb[1], spec.accentRgb[2]);

      // Background wash
      page.drawRectangle({ x: 0, y: 0, width, height, color: bg });

      // Outer border
      page.drawRectangle({
        x: inset,
        y: inset,
        width: width - inset * 2,
        height: height - inset * 2,
        borderColor: accent,
        borderWidth: 4,
      });

      // Top color band
      const bandH = 84;
      page.drawRectangle({
        x: inset,
        y: height - inset - bandH,
        width: width - inset * 2,
        height: bandH,
        color: accent,
      });

      page.drawText(`PAGE ${spec.pageNumber} OF ${SAMPLE_PAGE_SPECS.length}`, {
        x: inset + 26,
        y: height - inset - 36,
        size: 16,
        font: boldFont,
        color: rgb(1, 1, 1),
      });

      page.drawText(spec.label.toUpperCase(), {
        x: inset + 26,
        y: height - inset - 66,
        size: 24,
        font: boldFont,
        color: rgb(1, 1, 1),
      });

      // Giant center number for unmistakable order verification
      const bigNum = String(spec.pageNumber);
      const bigSize = 180;
      const bigW = boldFont.widthOfTextAtSize(bigNum, bigSize);
      page.drawText(bigNum, {
        x: (width - bigW) / 2,
        y: height / 2 - 48,
        size: bigSize,
        font: boldFont,
        color: accent,
      });

      const sub = `${spec.label} - Original Page ${spec.pageNumber}`;
      const subSize = 20;
      const subW = font.widthOfTextAtSize(sub, subSize);
      page.drawText(sub, {
        x: (width - subW) / 2,
        y: height / 2 - 110,
        size: subSize,
        font,
        color: rgb(0.16, 0.2, 0.26),
      });

      // Direction arrow mark near top-center below band so 90/180/270 rotation is obvious
      const markerText = 'TOP EDGE';
      const markerSize = 11;
      const markerW = boldFont.widthOfTextAtSize(markerText, markerSize);
      page.drawRectangle({
        x: (width - markerW - 24) / 2,
        y: height - inset - bandH - 42,
        width: markerW + 24,
        height: 24,
        color: accent,
        opacity: 0.14,
      });
      page.drawText(markerText, {
        x: (width - markerW) / 2,
        y: height - inset - bandH - 34,
        size: markerSize,
        font: boldFont,
        color: accent,
      });

      const footer = 'Created locally by Lumi PDF Page Reorder';
      const footerSize = 11;
      const footerW = font.widthOfTextAtSize(footer, footerSize);
      page.drawText(footer, {
        x: (width - footerW) / 2,
        y: inset + 24,
        size: footerSize,
        font,
        color: rgb(0.39, 0.45, 0.55),
      });

      pages.push({
        pageNumber: spec.pageNumber,
        width: Math.round(width),
        height: Math.round(height),
        rotation: 0,
      });
    }

    const bytes = await doc.save();
    return {
      bytes,
      info: {
        pageCount: pages.length,
        pages,
      },
      filename: SAMPLE_PDF_FILENAME,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}

/**
 * Lazily loads pdf-lib, copies source pages in the requested order (supporting
 * reordering, deletions, and independent duplicates), applies each page's final
 * /Rotate angle via setRotation(degrees(...)), and returns the new PDF bytes.
 */
export async function exportReorderedPdf(
  bytes: Uint8Array,
  items: readonly PageItem[],
): Promise<Uint8Array> {
  if (bytes.byteLength === 0) {
    throw new PdfReorderError('corrupt', 'PDF file is empty.');
  }

  if (items.length < 1) {
    throw new PdfReorderError('invalidPages', 'At least one output page is required.');
  }

  try {
    const { PDFDocument, degrees } = await import('pdf-lib');
    const srcDoc = await PDFDocument.load(bytes);
    const srcCount = srcDoc.getPageCount();

    const indices: number[] = [];
    for (const item of items) {
      const idx = item.sourcePage - 1;
      if (!Number.isInteger(idx) || idx < 0 || idx >= srcCount) {
        throw new PdfReorderError(
          'invalidPages',
          `Source page ${item.sourcePage} is out of bounds for ${srcCount}-page PDF.`,
        );
      }
      indices.push(idx);
    }

    const outDoc = await PDFDocument.create();
    outDoc.setCreator('Lumi Web Apps');

    const copiedPages = await outDoc.copyPages(srcDoc, indices);

    for (let i = 0; i < copiedPages.length; i++) {
      const copied = copiedPages[i];
      const item = items[i];
      const currentAngle = copied.getRotation().angle;
      const effectiveAngle = getEffectiveRotation(currentAngle, item.rotationDelta);
      if (item.rotationDelta !== 0) {
        copied.setRotation(degrees(effectiveAngle));
      }
      outDoc.addPage(copied);
    }

    return await outDoc.save();
  } catch (err) {
    throw classifyPdfError(err);
  }
}
