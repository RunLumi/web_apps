import {
  planPdfResize,
  SAMPLE_MULTI_SIZE_PAGES,
  type DocumentResizePlan,
  type ResizeError,
  type ResizeOptions,
} from './resize';

export type PdfErrorCode = 'encrypted' | 'corrupt' | 'invalidOptions' | 'failed';

export class PdfResizeError extends Error {
  readonly code: PdfErrorCode;
  readonly resizeError?: ResizeError;

  constructor(code: PdfErrorCode, message?: string, resizeError?: ResizeError) {
    super(message ?? code);
    this.name = 'PdfResizeError';
    this.code = code;
    this.resizeError = resizeError;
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

export interface ResizedPdfResult {
  bytes: Uint8Array;
  plan: DocumentResizePlan;
}

function classifyPdfError(err: unknown): PdfResizeError {
  if (err instanceof PdfResizeError) return err;

  const text =
    err instanceof Error ? `${err.name} ${err.message}`.toLowerCase() : String(err).toLowerCase();

  if (text.includes('encrypt') || text.includes('password')) {
    return new PdfResizeError('encrypted', 'PDF is encrypted or password-protected.');
  }

  if (
    text.includes('invalid') ||
    text.includes('header') ||
    text.includes('parse') ||
    text.includes('corrupt') ||
    text.includes('no pdf') ||
    text.includes('xref')
  ) {
    return new PdfResizeError('corrupt', 'PDF file appears corrupt or unreadable.');
  }

  return new PdfResizeError('failed', 'PDF processing failed.');
}

function isMissingContentsError(err: unknown): boolean {
  const text =
    err instanceof Error ? `${err.name} ${err.message}`.toLowerCase() : String(err).toLowerCase();
  return text.includes('contents') && (text.includes('missing') || text.includes('embed'));
}

/**
 * Lazily loads pdf-lib and reads page count and dimensions from a local PDF.
 */
export async function getPdfPageInfo(bytes: Uint8Array): Promise<PdfDocumentInfo> {
  if (bytes.byteLength === 0) {
    throw new PdfResizeError('corrupt', 'PDF file is empty.');
  }

  try {
    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes);
    const pdfPages = doc.getPages();

    if (pdfPages.length < 1) {
      throw new PdfResizeError('corrupt', 'PDF contains no readable pages.');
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
 * Lazily loads pdf-lib and generates a 4-page sample PDF with mixed paper sizes
 * and orientations so users can test resizing immediately without uploading.
 */
export async function createSampleMultiSizePdf(): Promise<{
  bytes: Uint8Array;
  info: PdfDocumentInfo;
  filename: string;
}> {
  try {
    const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    doc.setTitle('Sample multi-size PDF');
    doc.setCreator('Lumi Web Apps');

    const font = await doc.embedFont(StandardFonts.Helvetica);
    const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);

    const labels = [
      { title: 'Page 1 — US Letter Portrait', dims: '8.5 x 11 in (612 x 792 pt)', bg: rgb(0.95, 0.97, 1), accent: rgb(0.15, 0.39, 0.92) },
      { title: 'Page 2 — A4 Landscape', dims: '297 x 210 mm (841.9 x 595.3 pt)', bg: rgb(0.94, 0.99, 0.96), accent: rgb(0.09, 0.64, 0.29) },
      { title: 'Page 3 — Card Portrait', dims: '5 x 7 in (360 x 504 pt)', bg: rgb(1, 0.97, 0.93), accent: rgb(0.85, 0.47, 0.02) },
      { title: 'Page 4 — Tabloid Portrait', dims: '11 x 17 in (792 x 1224 pt)', bg: rgb(0.97, 0.95, 1), accent: rgb(0.49, 0.23, 0.93) },
    ];

    const pagesInfo: PdfPageInfo[] = [];

    for (let i = 0; i < SAMPLE_MULTI_SIZE_PAGES.length; i++) {
      const size = SAMPLE_MULTI_SIZE_PAGES[i];
      const spec = labels[i];
      const page = doc.addPage([size.width, size.height]);

      // Background tint to make padding/margins unmistakable after resizing
      page.drawRectangle({
        x: 0,
        y: 0,
        width: size.width,
        height: size.height,
        color: spec.bg,
      });

      // Outer border frame
      const inset = 18;
      page.drawRectangle({
        x: inset,
        y: inset,
        width: size.width - inset * 2,
        height: size.height - inset * 2,
        borderColor: spec.accent,
        borderWidth: 2,
      });

      // Header band
      const bandH = 44;
      page.drawRectangle({
        x: inset,
        y: size.height - inset - bandH,
        width: size.width - inset * 2,
        height: bandH,
        color: spec.accent,
      });

      const titleSize = Math.min(20, Math.max(13, size.width / 28));
      page.drawText(spec.title, {
        x: inset + 16,
        y: size.height - inset - bandH + 14,
        size: titleSize,
        font: boldFont,
        color: rgb(1, 1, 1),
      });

      // Diagonal guide lines to verify aspect ratio and cropping
      page.drawLine({
        start: { x: inset, y: inset },
        end: { x: size.width - inset, y: size.height - inset - bandH },
        thickness: 0.75,
        color: spec.accent,
        opacity: 0.25,
      });
      page.drawLine({
        start: { x: inset, y: size.height - inset - bandH },
        end: { x: size.width - inset, y: inset },
        thickness: 0.75,
        color: spec.accent,
        opacity: 0.25,
      });

      // Centered dimensions readout
      const dimsSize = Math.min(18, Math.max(11, size.width / 32));
      const dimsW = font.widthOfTextAtSize(spec.dims, dimsSize);
      page.drawText(spec.dims, {
        x: (size.width - dimsW) / 2,
        y: size.height / 2,
        size: dimsSize,
        font,
        color: rgb(0.12, 0.16, 0.23),
      });

      const note = 'Sample page for Lumi PDF Page Resizer';
      const noteSize = Math.min(12, Math.max(9, size.width / 46));
      const noteW = font.widthOfTextAtSize(note, noteSize);
      page.drawText(note, {
        x: (size.width - noteW) / 2,
        y: size.height / 2 - dimsSize * 1.6,
        size: noteSize,
        font,
        color: rgb(0.39, 0.45, 0.55),
      });

      // Corner markers
      const corners: ReadonlyArray<[number, number]> = [
        [inset + 8, inset + 8],
        [size.width - inset - 20, inset + 8],
      ];
      for (const [cx, cy] of corners) {
        page.drawText(`P${i + 1}`, {
          x: cx,
          y: cy,
          size: 9,
          font: boldFont,
          color: spec.accent,
        });
      }

      pagesInfo.push({
        pageNumber: i + 1,
        width: size.width,
        height: size.height,
      });
    }

    const bytes = await doc.save();
    return {
      bytes,
      info: {
        pageCount: pagesInfo.length,
        pages: pagesInfo,
      },
      filename: 'sample-multi-size.pdf',
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}

/**
 * Lazily loads pdf-lib, embeds every source page onto a new target-sized page
 * using exact geometry from planPdfResize, and returns the resized PDF bytes.
 */
export async function resizePdfDocument(
  bytes: Uint8Array,
  options: ResizeOptions,
): Promise<ResizedPdfResult> {
  if (bytes.byteLength === 0) {
    throw new PdfResizeError('corrupt', 'PDF file is empty.');
  }

  try {
    const {
      PDFDocument,
      clip,
      endPath,
      popGraphicsState,
      pushGraphicsState,
      rectangle,
      rgb,
    } = await import('pdf-lib');

    const srcDoc = await PDFDocument.load(bytes);
    const srcPages = srcDoc.getPages();

    if (srcPages.length < 1) {
      throw new PdfResizeError('corrupt', 'PDF contains no readable pages.');
    }

    const sizes = srcPages.map((page) => page.getSize());
    const planResult = planPdfResize(sizes, options);
    if (!planResult.ok) {
      throw new PdfResizeError(
        'invalidOptions',
        `Invalid resize options: ${planResult.error.code}`,
        planResult.error,
      );
    }

    const plan = planResult.value;
    const outDoc = await PDFDocument.create();
    outDoc.setCreator('Lumi Web Apps');

    // Embed all pages together to share fonts/images; fall back to per-page on blank-content PDFs.
    let embeddedPages: Array<Awaited<ReturnType<typeof outDoc.embedPage>> | null> = [];
    try {
      embeddedPages = await outDoc.embedPages(srcPages);
    } catch (embedErr) {
      if (!isMissingContentsError(embedErr)) {
        throw embedErr;
      }
      for (const srcPage of srcPages) {
        try {
          embeddedPages.push(await outDoc.embedPage(srcPage));
        } catch (pageErr) {
          if (isMissingContentsError(pageErr)) {
            embeddedPages.push(null);
          } else {
            throw pageErr;
          }
        }
      }
    }

    for (let i = 0; i < plan.pages.length; i++) {
      const item = plan.pages[i];
      const outPage = outDoc.addPage([item.targetWidthPt, item.targetHeightPt]);

      if (plan.options.whiteBackground) {
        outPage.drawRectangle({
          x: 0,
          y: 0,
          width: item.targetWidthPt,
          height: item.targetHeightPt,
          color: rgb(1, 1, 1),
        });
      }

      const embedded = embeddedPages[i];
      if (!embedded) continue;

      const shouldClipToMargin = plan.marginPt > 0 && item.clipped;
      if (shouldClipToMargin) {
        outPage.pushOperators(
          pushGraphicsState(),
          rectangle(item.areaX, item.areaY, item.areaWidthPt, item.areaHeightPt),
          clip(),
          endPath(),
        );
      }

      outPage.drawPage(embedded, {
        x: item.x,
        y: item.y,
        width: item.drawWidthPt,
        height: item.drawHeightPt,
      });

      if (shouldClipToMargin) {
        outPage.pushOperators(popGraphicsState());
      }
    }

    const outputBytes = await outDoc.save();
    return {
      bytes: outputBytes,
      plan,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}
