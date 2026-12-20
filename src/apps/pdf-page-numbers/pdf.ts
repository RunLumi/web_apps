import {
  computeLabelCoordinates,
  parseHexColor,
  planPageNumbers,
  type LayoutError,
  type PageNumberOptions,
} from './layout';

export type PdfErrorCode = 'encrypted' | 'corrupt' | 'invalidOptions' | 'failed';

export class PdfProcessingError extends Error {
  readonly code: PdfErrorCode;
  readonly layoutError?: LayoutError;

  constructor(code: PdfErrorCode, message?: string, layoutError?: LayoutError) {
    super(message ?? code);
    this.name = 'PdfProcessingError';
    this.code = code;
    this.layoutError = layoutError;
  }
}

export interface PdfPageInfo {
  pageNumber: number;
  width: number;
  height: number;
}

export interface PdfDocumentInfo {
  pageCount: number;
  pages: PdfPageInfo[];
}

export interface NumberedPdfResult {
  bytes: Uint8Array;
  numberedCount: number;
  firstLabel: string;
  lastLabel: string;
}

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
 * Lazily loads pdf-lib and returns the page count plus each page's dimensions.
 */
export async function getPdfPageInfo(bytes: Uint8Array): Promise<PdfDocumentInfo> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }

  try {
    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes);
    const pdfPages = doc.getPages();

    if (pdfPages.length < 1) {
      throw new PdfProcessingError('corrupt', 'PDF contains no readable pages.');
    }

    const pages: PdfPageInfo[] = pdfPages.map((page, index) => {
      const size = page.getSize();
      return {
        pageNumber: index + 1,
        width: size.width,
        height: size.height,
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
 * Lazily loads pdf-lib, embeds Helvetica, stamps page numbers according to
 * validated options and exact PDF coordinates, and returns the updated PDF bytes.
 */
export async function applyPageNumbers(
  bytes: Uint8Array,
  options: PageNumberOptions,
): Promise<NumberedPdfResult> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }

  try {
    const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes);
    const pdfPages = doc.getPages();

    if (pdfPages.length < 1) {
      throw new PdfProcessingError('corrupt', 'PDF contains no readable pages.');
    }

    const sizes = pdfPages.map((page) => page.getSize());
    const planResult = planPageNumbers(sizes, options);
    if (!planResult.ok) {
      throw new PdfProcessingError(
        'invalidOptions',
        `Invalid numbering options: ${planResult.error.code}`,
        planResult.error,
      );
    }

    const plan = planResult.value;
    const parsedColor = parseHexColor(plan.options.colorHex);
    if (!parsedColor) {
      throw new PdfProcessingError(
        'invalidOptions',
        'Invalid hex color.',
        { code: 'invalidColor' },
      );
    }

    const font = await doc.embedFont(StandardFonts.Helvetica);
    const color = rgb(parsedColor.r, parsedColor.g, parsedColor.b);

    for (const placement of plan.placements) {
      const page = pdfPages[placement.pageIndex];
      const size = sizes[placement.pageIndex];
      const exactWidth = font.widthOfTextAtSize(placement.label, placement.fontSize);
      const coords = computeLabelCoordinates({
        pageWidth: size.width,
        pageHeight: size.height,
        position: placement.position,
        marginPx: placement.marginPx,
        fontSize: placement.fontSize,
        text: placement.label,
        textWidth: exactWidth,
      });

      page.drawText(placement.label, {
        x: coords.x,
        y: coords.y,
        size: placement.fontSize,
        font,
        color,
      });
    }

    const outputBytes = await doc.save();
    return {
      bytes: outputBytes,
      numberedCount: plan.numberedCount,
      firstLabel: plan.firstLabel,
      lastLabel: plan.lastLabel,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}
