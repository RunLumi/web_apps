import { normalizeRotation, type RotationAngle } from './rotate';

export type PdfErrorCode = 'encrypted' | 'corrupt' | 'invalidDeltas' | 'failed';

export class PdfProcessingError extends Error {
  readonly code: PdfErrorCode;

  constructor(code: PdfErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfProcessingError';
    this.code = code;
  }
}

export interface PdfPageInfo {
  pageNumber: number;
  width: number;
  height: number;
  rotation: RotationAngle;
}

export interface PdfDocumentInfo {
  pageCount: number;
  pages: PdfPageInfo[];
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
 * Lazily loads pdf-lib and returns the page count plus each page's dimensions
 * and current normalized rotation angle.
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
 * Lazily loads pdf-lib, adds each page's rotation delta to its existing rotation
 * normalized modulo 360, writes the new /Rotate angle permanently, and returns
 * the updated PDF bytes.
 */
export async function applyPdfRotations(
  bytes: Uint8Array,
  deltas: readonly number[],
): Promise<Uint8Array> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }

  if (deltas.length === 0) {
    throw new PdfProcessingError('invalidDeltas', 'No page rotation deltas provided.');
  }

  try {
    const { PDFDocument, degrees } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes);
    const pages = doc.getPages();

    if (deltas.length !== pages.length) {
      throw new PdfProcessingError(
        'invalidDeltas',
        `Expected ${pages.length} rotation delta(s), received ${deltas.length}.`,
      );
    }

    for (let i = 0; i < pages.length; i++) {
      const delta = normalizeRotation(deltas[i]);
      if (delta === 0) continue;
      const currentAngle = pages[i].getRotation().angle;
      const nextAngle = normalizeRotation(currentAngle + delta);
      pages[i].setRotation(degrees(nextAngle));
    }

    return await doc.save();
  } catch (err) {
    throw classifyPdfError(err);
  }
}
