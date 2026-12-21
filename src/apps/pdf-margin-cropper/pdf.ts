import {
  A4_HEIGHT_PT,
  A4_WIDTH_PT,
  computePageCrop,
  LETTER_HEIGHT_PT,
  LETTER_WIDTH_PT,
  type BoxMode,
  type CropUnit,
  type Margins,
  type PageBox,
} from './crop';

export type PdfErrorCode = 'encrypted' | 'corrupt' | 'emptySelection' | 'failed';

export class PdfProcessingError extends Error {
  readonly code: PdfErrorCode;

  constructor(code: PdfErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfProcessingError';
    this.code = code;
  }
}

export type PageBoxInfo = {
  pageNumber: number;
  mediaBox: PageBox;
  cropBox: PageBox;
  rotation: number;
};

export type PdfMarginInspection = {
  pageCount: number;
  title?: string;
  hasMixedSizes: boolean;
  pages: PageBoxInfo[];
};

export type ApplyCropOptions = {
  margins: Margins;
  unit: CropUnit;
  mirrorOddEven: boolean;
  boxMode: BoxMode;
  targetPages: readonly number[];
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
 * Lazily loads pdf-lib and reads MediaBox / CropBox metadata for every page.
 */
export async function inspectPdfMargins(bytes: Uint8Array): Promise<PdfMarginInspection> {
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

    const rawPages = doc.getPages();
    const pages: PageBoxInfo[] = rawPages.map((page, index) => {
      const mb = page.getMediaBox();
      const cb = page.getCropBox();
      return {
        pageNumber: index + 1,
        mediaBox: { x: mb.x, y: mb.y, width: mb.width, height: mb.height },
        cropBox: { x: cb.x, y: cb.y, width: cb.width, height: cb.height },
        rotation: page.getRotation().angle,
      };
    });

    const first = pages[0].mediaBox;
    let hasMixedSizes = false;
    for (let i = 1; i < Math.min(pages.length, 300); i += 1) {
      const mb = pages[i].mediaBox;
      if (Math.abs(mb.width - first.width) > 2 || Math.abs(mb.height - first.height) > 2) {
        hasMixedSizes = true;
        break;
      }
    }

    const rawTitle = doc.getTitle()?.trim();
    return {
      pageCount,
      title: rawTitle || undefined,
      hasMixedSizes,
      pages,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}

/**
 * Lazily loads pdf-lib and applies CropBox (or MediaBox + CropBox) trims
 * to the selected pages of the source PDF.
 */
export async function applyPdfMarginCrop(
  bytes: Uint8Array,
  options: ApplyCropOptions,
): Promise<{ bytes: Uint8Array; affectedCount: number; clampedCount: number }> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }
  if (options.targetPages.length === 0) {
    throw new PdfProcessingError('emptySelection', 'No pages selected for cropping.');
  }

  try {
    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes);
    const totalPages = doc.getPageCount();
    const rawPages = doc.getPages();

    let affectedCount = 0;
    let clampedCount = 0;

    for (const pageNumber of options.targetPages) {
      if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > totalPages) {
        continue;
      }
      const page = rawPages[pageNumber - 1];
      const mb = page.getMediaBox();
      const comp = computePageCrop(
        { x: mb.x, y: mb.y, width: mb.width, height: mb.height },
        options.margins,
        options.unit,
        pageNumber,
        options.mirrorOddEven,
      );

      if (comp.clamped) clampedCount += 1;

      page.setCropBox(
        comp.cropped.x,
        comp.cropped.y,
        comp.cropped.width,
        comp.cropped.height,
      );

      if (options.boxMode === 'cropAndMedia') {
        page.setMediaBox(
          comp.cropped.x,
          comp.cropped.y,
          comp.cropped.width,
          comp.cropped.height,
        );
      }

      affectedCount += 1;
    }

    if (affectedCount === 0) {
      throw new PdfProcessingError('emptySelection', 'No valid pages matched the selection.');
    }

    const saved = await doc.save();
    return {
      bytes: new Uint8Array(saved),
      affectedCount,
      clampedCount,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}

const DEMO_PAGES: ReadonlyArray<{
  kicker: string;
  title: string;
  subtitle: string;
  accent: [number, number, number];
}> = [
  {
    kicker: 'SECTION 01 • ODD LEAF',
    title: 'Wide-Margin Typesetting Study',
    subtitle: 'Wider left binding gutter + running academic header/footer guides',
    accent: [0.06, 0.49, 0.44],
  },
  {
    kicker: 'SECTION 01 • EVEN LEAF',
    title: 'Facing Spread & Gutter Mirror',
    subtitle: 'Mirror Odd/Even flips left and right trims to keep the inner spine clear',
    accent: [0.15, 0.39, 0.92],
  },
  {
    kicker: 'SECTION 02 • ODD LEAF',
    title: 'Print Proofing & Safe Areas',
    subtitle: 'Trim excess whitespace while preserving the core emerald content frame',
    accent: [0.06, 0.49, 0.44],
  },
  {
    kicker: 'SECTION 02 • EVEN LEAF',
    title: 'Compact Reader Export',
    subtitle: 'Compare CropBox (reversible) vs MediaBox + CropBox (hard trim)',
    accent: [0.15, 0.39, 0.92],
  },
];

/**
 * Generates a crisp 4-page wide-margin demo PDF (A4 or US Letter) right inside
 * the browser so visitors can immediately preview and crop a real PDF document.
 */
export async function generateDemoWideMarginPdf(
  format: 'a4' | 'letter' = 'a4',
): Promise<{ bytes: Uint8Array; filename: string }> {
  try {
    const { LineCapStyle, PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    doc.setTitle('Lumi Wide-Margin Demo Document');
    doc.setAuthor('Lumi Web Apps');
    doc.setSubject('4-page wide-margin sample PDF with crop guides and alternating gutters');

    const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

    const width = format === 'letter' ? LETTER_WIDTH_PT : A4_WIDTH_PT;
    const height = format === 'letter' ? LETTER_HEIGHT_PT : A4_HEIGHT_PT;

    const trimTop = 54;
    const trimBottom = 54;

    const coral = rgb(0.9, 0.31, 0.25);
    const slate = rgb(0.39, 0.45, 0.55);
    const darkInk = rgb(0.09, 0.13, 0.18);
    const emerald = rgb(0.05, 0.58, 0.41);

    for (let i = 0; i < DEMO_PAGES.length; i += 1) {
      const pageNum = i + 1;
      const isEven = pageNum % 2 === 0;
      const meta = DEMO_PAGES[i];
      const accent = rgb(meta.accent[0], meta.accent[1], meta.accent[2]);

      const trimLeft = isEven ? 28 : 64;
      const trimRight = isEven ? 64 : 28;

      const contentX = trimLeft;
      const contentY = trimBottom;
      const contentW = width - trimLeft - trimRight;
      const contentH = height - trimTop - trimBottom;

      const page = doc.addPage([width, height]);

      // Outer subtle margin tint bands
      page.drawRectangle({ x: 0, y: height - trimTop, width, height: trimTop, color: rgb(0.99, 0.94, 0.93) });
      page.drawRectangle({ x: 0, y: 0, width, height: trimBottom, color: rgb(0.99, 0.94, 0.93) });
      page.drawRectangle({ x: 0, y: trimBottom, width: trimLeft, height: contentH, color: rgb(0.98, 0.93, 0.92) });
      page.drawRectangle({ x: width - trimRight, y: trimBottom, width: trimRight, height: contentH, color: rgb(0.98, 0.93, 0.92) });

      // Dashed outer trim box (uses borderDashArray + LineCapStyle.Butt)
      page.drawRectangle({
        x: contentX,
        y: contentY,
        width: contentW,
        height: contentH,
        borderColor: emerald,
        borderWidth: 1.4,
        borderDashArray: [7, 4],
        borderLineCap: LineCapStyle.Butt,
      });

      // Running header guide line
      page.drawLine({
        start: { x: 18, y: height - trimTop },
        end: { x: width - 18, y: height - trimTop },
        thickness: 0.75,
        color: coral,
        opacity: 0.65,
        dashArray: [4, 4],
        lineCap: LineCapStyle.Butt,
      });

      // Running footer guide line
      page.drawLine({
        start: { x: 18, y: trimBottom },
        end: { x: width - 18, y: trimBottom },
        thickness: 0.75,
        color: coral,
        opacity: 0.65,
        dashArray: [4, 4],
        lineCap: LineCapStyle.Butt,
      });

      // Corner crop marks (butt line caps)
      const mark = 16;
      const markColor = rgb(0.28, 0.34, 0.42);
      const corners: ReadonlyArray<[number, number, number, number]> = [
        [contentX - mark, contentY + contentH, contentX - 4, contentY + contentH],
        [contentX, contentY + contentH + 4, contentX, contentY + contentH + mark],
        [contentX + contentW + 4, contentY + contentH, contentX + contentW + mark, contentY + contentH],
        [contentX + contentW, contentY + contentH + 4, contentX + contentW, contentY + contentH + mark],
        [contentX - mark, contentY, contentX - 4, contentY],
        [contentX, contentY - mark, contentX, contentY - 4],
        [contentX + contentW + 4, contentY, contentX + contentW + mark, contentY],
        [contentX + contentW, contentY - mark, contentX + contentW, contentY - 4],
      ];
      for (const [x1, y1, x2, y2] of corners) {
        page.drawLine({
          start: { x: x1, y: y1 },
          end: { x: x2, y: y2 },
          thickness: 0.8,
          color: markColor,
          lineCap: LineCapStyle.Butt,
        });
      }

      // Running header & footer text (intentionally inside removable outer margin zone)
      page.drawText('LUMI DEMO PREPRINT  |  RUNNING HEADER (TRIM ZONE: 54 pt)', {
        x: contentX + 10,
        y: height - 32,
        size: 8.5,
        font: fontBold,
        color: coral,
      });
      page.drawText(`Page ${pageNum} of 4  |  RUNNING FOOTER (TRIM ZONE: 54 pt)  |  ${format.toUpperCase()}`, {
        x: contentX + 10,
        y: 26,
        size: 8.5,
        font: fontRegular,
        color: slate,
      });

      // Gutter annotation label inside wider margin
      const gutterX = isEven ? width - trimRight + 10 : 12;
      page.drawText('GUTTER', {
        x: gutterX,
        y: height / 2 + 10,
        size: 7,
        font: fontBold,
        color: coral,
      });
      page.drawText('64 pt', {
        x: gutterX,
        y: height / 2 - 2,
        size: 7,
        font: fontRegular,
        color: coral,
      });

      // Inner content card header
      const innerPad = 24;
      const textX = contentX + innerPad;
      const innerW = contentW - innerPad * 2;
      let cursorY = contentY + contentH - 42;

      page.drawRectangle({
        x: textX,
        y: cursorY - 6,
        width: 175,
        height: 22,
        color: accent,
      });
      page.drawText(meta.kicker, {
        x: textX + 10,
        y: cursorY + 1,
        size: 8.5,
        font: fontBold,
        color: rgb(1, 1, 1),
      });

      cursorY -= 44;
      page.drawText(meta.title, {
        x: textX,
        y: cursorY,
        size: 22,
        font: fontBold,
        color: darkInk,
      });

      cursorY -= 22;
      page.drawText(meta.subtitle, {
        x: textX,
        y: cursorY,
        size: 10.5,
        font: fontRegular,
        color: slate,
      });

      cursorY -= 24;
      page.drawLine({
        start: { x: textX, y: cursorY },
        end: { x: textX + innerW, y: cursorY },
        thickness: 1,
        color: accent,
        opacity: 0.45,
        lineCap: LineCapStyle.Butt,
      });

      // Safe-content callout blocks
      for (let b = 0; b < 3; b += 1) {
        const blockTop = cursorY - 26 - b * 145;
        const blockH = 118;
        page.drawRectangle({
          x: textX,
          y: blockTop - blockH,
          width: innerW,
          height: blockH,
          color: rgb(0.975, 0.985, 0.992),
          borderColor: rgb(0.84, 0.88, 0.92),
          borderWidth: 1,
        });
        page.drawRectangle({
          x: textX,
          y: blockTop - blockH,
          width: 5,
          height: blockH,
          color: accent,
        });
        page.drawText(`Safe Content Block ${pageNum}.${b + 1}`, {
          x: textX + 18,
          y: blockTop - 26,
          size: 12,
          font: fontBold,
          color: darkInk,
        });
        page.drawText(
          isEven
            ? 'Even page: right margin is wider (64 pt) for inner book binding.'
            : 'Odd page: left margin is wider (64 pt) for inner book binding.',
          {
            x: textX + 18,
            y: blockTop - 46,
            size: 9.5,
            font: fontRegular,
            color: slate,
          },
        );

        const widths = [innerW - 56, innerW - 84, innerW - 120, innerW - 150];
        for (let ln = 0; ln < widths.length; ln += 1) {
          page.drawRectangle({
            x: textX + 18,
            y: blockTop - 66 - ln * 12,
            width: Math.max(80, widths[ln]),
            height: 5,
            color: rgb(0.82, 0.86, 0.91),
          });
        }
      }
    }

    const saved = await doc.save();
    return {
      bytes: new Uint8Array(saved),
      filename: `lumi-wide-margin-demo-${format}-4p.pdf`,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}
