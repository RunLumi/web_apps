import type * as PdfLib from 'pdf-lib';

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
 * Drops form-field kids that lead only to unselected pages, from the copy of the source document
 * that this call loads. copyPages follows Parent and Kids, so an unselected widget and its value
 * would otherwise be copied through a selected sibling. Selected widgets and the fields above them
 * stay, so the selected pages keep their form fields.
 */
async function keepFormFieldsOnPages(
  srcDoc: PdfLib.PDFDocument,
  pages: readonly PdfLib.PDFPage[],
): Promise<void> {
  const { PDFArray, PDFDict, PDFName } = await import('pdf-lib');
  const { context } = srcDoc;
  const dictAt = (value: PdfLib.PDFObject | undefined): PdfLib.PDFDict | undefined => {
    const resolved = context.lookup(value);
    return resolved instanceof PDFDict ? resolved : undefined;
  };

  // Annotations on the selected pages, and each field above them through Parent.
  const keep = new Set<PdfLib.PDFDict>();
  for (const page of pages) {
    const annots = context.lookup(page.node.get(PDFName.of('Annots')));
    if (!(annots instanceof PDFArray)) continue;
    for (const item of annots.asArray()) {
      let node = dictAt(item);
      while (node && !keep.has(node)) {
        keep.add(node);
        node = dictAt(node.get(PDFName.of('Parent')));
      }
    }
  }

  // Remove every kid that is not kept. An unselected widget, and a field whose widgets are all on
  // unselected pages, can then no longer be reached from a selected page.
  for (const node of keep) {
    const kids = context.lookup(node.get(PDFName.of('Kids')));
    if (!(kids instanceof PDFArray)) continue;
    for (let idx = kids.size() - 1; idx >= 0; idx -= 1) {
      const kid = dictAt(kids.get(idx));
      if (!kid || !keep.has(kid)) kids.remove(idx);
    }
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

    await keepFormFieldsOnPages(
      srcDoc,
      indices.map((index) => srcDoc.getPage(index)),
    );

    // Links can point at other pages, and copyPages follows every reference, which would
    // carry unselected pages into the output. getPages() is cached, so clearing the
    // references leaves the selected pages readable.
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
