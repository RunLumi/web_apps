export type PdfErrorCode = 'encrypted' | 'corrupt' | 'emptySelection' | 'failed';

export class PdfProcessingError extends Error {
  readonly code: PdfErrorCode;

  constructor(code: PdfErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfProcessingError';
    this.code = code;
  }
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
 * Lazily loads pdf-lib and returns the number of pages in a PDF byte buffer.
 */
export async function getPdfPageCount(bytes: Uint8Array): Promise<number> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }

  try {
    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes);
    const count = doc.getPageCount();
    if (!Number.isInteger(count) || count < 1) {
      throw new PdfProcessingError('corrupt', 'PDF contains no readable pages.');
    }
    return count;
  } catch (err) {
    throw classifyPdfError(err);
  }
}

/**
 * Lazily loads pdf-lib and builds a new PDF containing only the selected 1-based pages.
 */
export async function extractPdfPages(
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
    const { PDFDocument, PDFNull } = await import('pdf-lib');
    const srcDoc = await PDFDocument.load(bytes);
    const totalPages = srcDoc.getPageCount();

    const indices = pages1Based.map((page) => {
      if (!Number.isInteger(page) || page < 1 || page > totalPages) {
        throw new PdfProcessingError('failed', `Page ${page} is out of range.`);
      }
      return page - 1;
    });

    // Links and form fields can point at other pages, and copyPages follows every
    // reference, which would carry unselected pages into the output. getPages() is
    // cached, so clearing the references leaves the selected pages readable.
    for (const page of srcDoc.getPages()) {
      srcDoc.context.assign(page.ref, PDFNull);
    }

    const outDoc = await PDFDocument.create();
    const copiedPages = await outDoc.copyPages(srcDoc, indices);
    for (const page of copiedPages) {
      outDoc.addPage(page);
    }

    return await outDoc.save();
  } catch (err) {
    throw classifyPdfError(err);
  }
}
