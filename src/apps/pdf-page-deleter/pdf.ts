import {
  A4_HEIGHT_PT,
  A4_WIDTH_PT,
  DEFAULT_DEMO_FILENAME,
  type PageInfo,
} from './pageDelete';

export type PdfErrorCode = 'encrypted' | 'corrupt' | 'emptyOutput' | 'failed';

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
  author?: string;
  hasMixedSizes: boolean;
  blankHintCount: number;
  pages: PageInfo[];
};

export type DeletePagesOptions = {
  preserveMetadata: boolean;
};

export type DeletePagesResult = {
  bytes: Uint8Array;
  originalPageCount: number;
  outputPageCount: number;
  deletedCount: number;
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

function detectLikelyBlankPage(
  pageNode: unknown,
  context: unknown,
  PDFName: { of: (name: string) => unknown },
): boolean {
  try {
    if (
      !pageNode ||
      typeof pageNode !== 'object' ||
      !('get' in pageNode) ||
      typeof pageNode.get !== 'function'
    ) {
      return false;
    }
    if (
      !context ||
      typeof context !== 'object' ||
      !('lookup' in context) ||
      typeof context.lookup !== 'function'
    ) {
      return false;
    }

    const resourcesRef = pageNode.get(PDFName.of('Resources'));
    const resources = resourcesRef ? context.lookup(resourcesRef) : undefined;
    if (
      resources &&
      typeof resources === 'object' &&
      'get' in resources &&
      typeof resources.get === 'function'
    ) {
      const xObjectRef = resources.get(PDFName.of('XObject'));
      const xObjectDict = xObjectRef ? context.lookup(xObjectRef) : undefined;
      if (
        xObjectDict &&
        typeof xObjectDict === 'object' &&
        'entries' in xObjectDict &&
        typeof xObjectDict.entries === 'function'
      ) {
        const entries = xObjectDict.entries();
        if (Array.isArray(entries) && entries.length > 0) {
          return false;
        }
      }
    }

    const contentsRef = pageNode.get(PDFName.of('Contents'));
    if (!contentsRef) {
      return true;
    }

    const contents = context.lookup(contentsRef);
    if (!contents) {
      return true;
    }

    const measureStream = (obj: unknown): number => {
      if (!obj || typeof obj !== 'object') return 0;
      if ('getContents' in obj && typeof obj.getContents === 'function') {
        const raw = obj.getContents();
        if (raw instanceof Uint8Array) return raw.byteLength;
      }
      if ('contents' in obj && obj.contents instanceof Uint8Array) {
        return obj.contents.byteLength;
      }
      return 0;
    };

    let totalBytes = 0;
    if (typeof contents === 'object' && 'asArray' in contents && typeof contents.asArray === 'function') {
      const arr = contents.asArray();
      if (Array.isArray(arr)) {
        if (arr.length === 0) return true;
        for (const item of arr) {
          const resolved = context.lookup(item);
          totalBytes += measureStream(resolved);
        }
      }
    } else {
      totalBytes = measureStream(contents);
    }

    return totalBytes <= 32;
  } catch {
    return false;
  }
}

/**
 * Lazily loads pdf-lib and inspects page dimensions, rotations, metadata, and blank-page hints.
 */
export async function inspectPdfForDeletion(bytes: Uint8Array): Promise<PdfInspection> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }

  try {
    const { PDFDocument, PDFName } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes);
    const pageCount = doc.getPageCount();
    if (!Number.isInteger(pageCount) || pageCount < 1) {
      throw new PdfProcessingError('corrupt', 'PDF contains no readable pages.');
    }

    const rawPages = doc.getPages();
    const pages: PageInfo[] = rawPages.map((page, index) => {
      const mb = page.getMediaBox();
      const isLikelyBlank = detectLikelyBlankPage(page.node, doc.context, PDFName);
      return {
        pageNumber: index + 1,
        widthPt: mb.width,
        heightPt: mb.height,
        rotation: page.getRotation().angle,
        isLikelyBlank,
      };
    });

    const first = pages[0];
    let hasMixedSizes = false;
    for (let i = 1; i < Math.min(pages.length, 300); i += 1) {
      const p = pages[i];
      if (Math.abs(p.widthPt - first.widthPt) > 2 || Math.abs(p.heightPt - first.heightPt) > 2) {
        hasMixedSizes = true;
        break;
      }
    }

    const blankPages: PageInfo[] = pages.filter((p) => p.isLikelyBlank);
    const rawTitle = doc.getTitle()?.trim();
    const rawAuthor = doc.getAuthor()?.trim();

    return {
      pageCount,
      title: rawTitle || undefined,
      author: rawAuthor || undefined,
      hasMixedSizes,
      blankHintCount: blankPages.length,
      pages,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}

/**
 * Lazily loads pdf-lib and creates a new PDF containing only the requested 1-based keptPages.
 */
export async function deletePdfPages(
  bytes: Uint8Array,
  keptPages: readonly number[],
  options: DeletePagesOptions,
): Promise<DeletePagesResult> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }
  if (keptPages.length === 0) {
    throw new PdfProcessingError('emptyOutput', 'Cannot create a PDF with zero pages.');
  }

  try {
    const { PDFDocument } = await import('pdf-lib');
    const srcDoc = await PDFDocument.load(bytes);
    const originalPageCount = srcDoc.getPageCount();

    const indices: number[] = keptPages
      .filter((p): p is number => Number.isInteger(p) && p >= 1 && p <= originalPageCount)
      .map((p) => p - 1);

    if (indices.length === 0) {
      throw new PdfProcessingError('emptyOutput', 'No valid pages remain after deletion.');
    }

    const outDoc = await PDFDocument.create();
    const copied = await outDoc.copyPages(srcDoc, indices);
    for (const page of copied) {
      outDoc.addPage(page);
    }

    if (options.preserveMetadata) {
      const title = srcDoc.getTitle();
      if (title) outDoc.setTitle(title);
      const author = srcDoc.getAuthor();
      if (author) outDoc.setAuthor(author);
      const subject = srcDoc.getSubject();
      if (subject) outDoc.setSubject(subject);
      const keywords = srcDoc.getKeywords();
      if (keywords) {
        const kwList: string[] = keywords
          .split(/[\s,;]+/)
          .filter((item) => item.trim().length > 0);
        if (kwList.length > 0) outDoc.setKeywords(kwList);
      }
      const creator = srcDoc.getCreator();
      if (creator) outDoc.setCreator(creator);
      const producer = srcDoc.getProducer();
      if (producer) outDoc.setProducer(producer);
      const creationDate = srcDoc.getCreationDate();
      if (creationDate) outDoc.setCreationDate(creationDate);
      const modificationDate = srcDoc.getModificationDate();
      if (modificationDate) outDoc.setModificationDate(modificationDate);
    }

    const saved = await outDoc.save();
    return {
      bytes: new Uint8Array(saved),
      originalPageCount,
      outputPageCount: indices.length,
      deletedCount: originalPageCount - indices.length,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}

type DemoSlide = {
  section: string;
  title: string;
  subtitle: string;
  accent: [number, number, number];
  blank?: boolean;
};

const DEMO_SLIDES: readonly DemoSlide[] = [
  {
    section: 'COVER',
    title: 'Annual Operations Packet',
    subtitle: 'Sample 10-page document for testing range deletion & page remapping',
    accent: [0.05, 0.58, 0.41],
  },
  {
    section: 'DRAFT NOTE',
    title: 'Internal Review Memo',
    subtitle: 'Temporary cover note — ideal candidate to remove before sending',
    accent: [0.88, 0.25, 0.34],
  },
  {
    section: 'SECTION 01',
    title: 'Executive Summary',
    subtitle: 'Key highlights, milestones, and quarterly performance overview',
    accent: [0.05, 0.58, 0.41],
  },
  {
    section: 'DUPLICATE SCAN',
    title: 'Scanned Receipt Sheet A',
    subtitle: 'Part of a contiguous 4-6 draft block ready for range removal',
    accent: [0.88, 0.25, 0.34],
  },
  {
    section: 'DUPLICATE SCAN',
    title: 'Scanned Receipt Sheet B',
    subtitle: 'Middle page inside the 4-6 block — toggle individually or via range',
    accent: [0.88, 0.25, 0.34],
  },
  {
    section: 'DUPLICATE SCAN',
    title: 'Scanned Receipt Sheet C',
    subtitle: 'Final page inside the 4-6 block — notice live remapping of remaining pages',
    accent: [0.88, 0.25, 0.34],
  },
  {
    section: 'BLANK SEPARATOR',
    title: '',
    subtitle: '',
    accent: [0.58, 0.64, 0.72],
    blank: true,
  },
  {
    section: 'SECTION 02',
    title: 'Financial Summary Table',
    subtitle: 'Primary clean reference sheet preserved in the final PDF export',
    accent: [0.08, 0.45, 0.78],
  },
  {
    section: 'APPENDIX A',
    title: 'Raw Log Extract',
    subtitle: 'Extra trailing sheet — remove cleanly with 9-end',
    accent: [0.65, 0.38, 0.08],
  },
  {
    section: 'APPENDIX B',
    title: 'Scratch Checklist',
    subtitle: 'Final trailing page — matched automatically by last or 9-end',
    accent: [0.65, 0.38, 0.08],
  },
];

/**
 * Generates a crisp 10-page labeled A4 demo PDF inside the browser.
 * Page 7 is intentionally left completely empty so the blank-page hint heuristic flags it.
 */
export async function generateDemoTenPagePdf(): Promise<{ bytes: Uint8Array; filename: string }> {
  try {
    const { LineCapStyle, PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    doc.setTitle('Lumi 10-Page Demo Packet');
    doc.setAuthor('Lumi Web Apps');
    doc.setSubject('10-page labeled PDF for testing specific page deletion (page 7 is blank)');
    doc.setKeywords(['lumi', 'demo', 'delete-pages', 'sample']);

    const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

    const width = A4_WIDTH_PT;
    const height = A4_HEIGHT_PT;
    const margin = 48;
    const ink = rgb(0.08, 0.12, 0.18);
    const slate = rgb(0.39, 0.45, 0.55);
    const subtle = rgb(0.88, 0.91, 0.94);

    for (let i = 0; i < DEMO_SLIDES.length; i += 1) {
      const pageNum = i + 1;
      const slide = DEMO_SLIDES[i];
      const page = doc.addPage([width, height]);

      // Leave page 7 intentionally empty (no content stream) so blank-hint detection flags it cleanly
      if (slide.blank) {
        continue;
      }

      const accent = rgb(slide.accent[0], slide.accent[1], slide.accent[2]);
      const paddedNum = String(pageNum).padStart(2, '0');

      // Outer dashed frame (uses borderDashArray + LineCapStyle.Butt)
      page.drawRectangle({
        x: margin,
        y: margin,
        width: width - margin * 2,
        height: height - margin * 2,
        borderColor: subtle,
        borderWidth: 1.25,
        borderDashArray: [6, 4],
        borderLineCap: LineCapStyle.Butt,
      });

      // Top accent bar
      page.drawRectangle({
        x: margin,
        y: height - margin - 10,
        width: width - margin * 2,
        height: 10,
        color: accent,
      });

      // Section pill badge
      page.drawRectangle({
        x: margin + 28,
        y: height - margin - 58,
        width: 158,
        height: 24,
        color: accent,
      });
      page.drawText(slide.section, {
        x: margin + 38,
        y: height - margin - 50,
        size: 9.5,
        font: fontBold,
        color: rgb(1, 1, 1),
      });

      // Giant page number badge on the right
      page.drawText(paddedNum, {
        x: width - margin - 110,
        y: height - margin - 122,
        size: 72,
        font: fontBold,
        color: rgb(0.91, 0.93, 0.96),
      });

      // Title and subtitle
      page.drawText(slide.title, {
        x: margin + 28,
        y: height - margin - 114,
        size: 24,
        font: fontBold,
        color: ink,
      });
      page.drawText(slide.subtitle, {
        x: margin + 28,
        y: height - margin - 140,
        size: 11,
        font: fontRegular,
        color: slate,
      });

      // Divider rule
      page.drawLine({
        start: { x: margin + 28, y: height - margin - 164 },
        end: { x: width - margin - 28, y: height - margin - 164 },
        thickness: 1,
        color: accent,
        opacity: 0.45,
        dashArray: [5, 3],
        lineCap: LineCapStyle.Butt,
      });

      // Clean mock layout blocks so every non-blank sheet feels crisp and unmistakable
      for (let row = 0; row < 3; row += 1) {
        const boxW = width - margin * 2 - 56;
        const boxH = 128;
        const boxTop = height - margin - 200 - row * 158;
        page.drawRectangle({
          x: margin + 28,
          y: boxTop - boxH,
          width: boxW,
          height: boxH,
          color: rgb(0.975, 0.985, 0.992),
          borderColor: subtle,
          borderWidth: 1,
        });
        page.drawRectangle({
          x: margin + 28,
          y: boxTop - boxH,
          width: 5,
          height: boxH,
          color: accent,
        });
        page.drawText(`Page ${pageNum} of 10  —  Content Block ${row + 1}`, {
          x: margin + 48,
          y: boxTop - 28,
          size: 12,
          font: fontBold,
          color: ink,
        });

        const barWidths = [boxW - 72, boxW - 116, boxW - 160, boxW - 96];
        for (let b = 0; b < barWidths.length; b += 1) {
          page.drawRectangle({
            x: margin + 48,
            y: boxTop - 52 - b * 16,
            width: Math.max(80, barWidths[b]),
            height: 6,
            color: rgb(0.83, 0.87, 0.91),
          });
        }
      }

      // Crisp centered footer
      page.drawText(`Lumi Delete Pages Demo  |  Original Page ${pageNum} of 10`, {
        x: margin + 28,
        y: margin + 22,
        size: 9.5,
        font: fontRegular,
        color: slate,
      });
    }

    const saved = await doc.save();
    return {
      bytes: new Uint8Array(saved),
      filename: DEFAULT_DEMO_FILENAME,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}
