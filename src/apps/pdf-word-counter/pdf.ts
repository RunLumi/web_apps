import {
  analyzePdfBytes,
  DEFAULT_DEMO_FILENAME,
  SAMPLE_REPORT_PAGES,
  type PdfWordCountReport,
} from './pdfWordCount';

async function decompressWithFormat(
  compressed: Uint8Array,
  format: 'deflate' | 'deflate-raw',
): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream is not supported in this browser.');
  }
  const safeCopy = new Uint8Array(compressed.slice());
  const stream = new Blob([safeCopy]).stream().pipeThrough(new DecompressionStream(format));
  const buffer = await new Response(stream).arrayBuffer();
  return new Uint8Array(buffer);
}

/**
 * Browser-standard FlateDecode inflater using native DecompressionStream.
 * Tries zlib-wrapped 'deflate' first and falls back to 'deflate-raw'.
 */
export async function inflateDeflateStream(compressed: Uint8Array): Promise<Uint8Array> {
  try {
    return await decompressWithFormat(compressed, 'deflate');
  } catch {
    return decompressWithFormat(compressed, 'deflate-raw');
  }
}

export async function parseAndCountPdfFile(
  bytes: Uint8Array,
  filename: string,
  filterStopwords: boolean,
): Promise<PdfWordCountReport> {
  return analyzePdfBytes(bytes, filename, {
    inflate: inflateDeflateStream,
    filterStopwords,
  });
}

function wrapTextLines(
  text: string,
  maxWidth: number,
  fontSize: number,
  measure: (candidate: string, size: number) => number,
): string[] {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (measure(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

/**
 * Lazily loads pdf-lib and generates a realistic 4-page multi-section report PDF
 * directly in the browser using StandardFonts.Helvetica (100% local, zero external workers).
 */
export async function generateSampleFourPagePdf(): Promise<{
  bytes: Uint8Array;
  filename: string;
}> {
  const { LineCapStyle, PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  doc.setTitle('Lumi Sample 4-Page Operations Report');
  doc.setAuthor('Lumi Web Apps');
  doc.setSubject('Sample multi-section PDF report for local word and character counting');
  doc.setKeywords(['lumi', 'sample', 'word-count', 'pdf', 'report']);

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const width = 595.28;
  const height = 841.89;
  const margin = 48;
  const contentWidth = width - margin * 2 - 56;
  const ink = rgb(0.08, 0.12, 0.18);
  const bodyInk = rgb(0.2, 0.25, 0.33);
  const subtle = rgb(0.88, 0.91, 0.94);
  const cardBg = rgb(0.975, 0.985, 0.992);

  for (let i = 0; i < SAMPLE_REPORT_PAGES.length; i += 1) {
    const section = SAMPLE_REPORT_PAGES[i];
    const page = doc.addPage([width, height]);
    const accent = rgb(section.accent[0], section.accent[1], section.accent[2]);
    const pageNum = i + 1;
    const padded = String(pageNum).padStart(2, '0');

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
      width: 112,
      height: 24,
      color: accent,
    });
    page.drawText(section.badge, {
      x: margin + 39,
      y: height - margin - 50,
      size: 9.5,
      font: fontBold,
      color: rgb(1, 1, 1),
    });

    // Giant subtle page number
    page.drawText(padded, {
      x: width - margin - 108,
      y: height - margin - 118,
      size: 64,
      font: fontBold,
      color: rgb(0.91, 0.93, 0.96),
    });

    // Section title
    page.drawText(section.title, {
      x: margin + 28,
      y: height - margin - 110,
      size: 26,
      font: fontBold,
      color: ink,
    });

    // Dashed accent divider rule (uses dashArray + LineCapStyle.Butt)
    page.drawLine({
      start: { x: margin + 28, y: height - margin - 134 },
      end: { x: width - margin - 28, y: height - margin - 134 },
      thickness: 1.2,
      color: accent,
      opacity: 0.45,
      dashArray: [5, 3],
      lineCap: LineCapStyle.Butt,
    });

    // Body text card background
    page.drawRectangle({
      x: margin + 28,
      y: margin + 78,
      width: contentWidth,
      height: height - margin * 2 - 242,
      color: cardBg,
      borderColor: subtle,
      borderWidth: 1,
    });

    page.drawRectangle({
      x: margin + 28,
      y: margin + 78,
      width: 5,
      height: height - margin * 2 - 242,
      color: accent,
    });

    let cursorY = height - margin - 196;
    const lineHeight = 20;
    const fontSize = 12.5;
    const textX = margin + 52;
    const textMaxW = contentWidth - 48;

    for (let p = 0; p < section.paragraphs.length; p += 1) {
      const lines = wrapTextLines(
        section.paragraphs[p],
        textMaxW,
        fontSize,
        (candidate, size) => fontRegular.widthOfTextAtSize(candidate, size),
      );
      for (const line of lines) {
        page.drawText(line, {
          x: textX,
          y: cursorY,
          size: fontSize,
          font: fontRegular,
          color: bodyInk,
        });
        cursorY -= lineHeight;
      }
      cursorY -= 26;
    }

    // Subtle footer rule & page indicator
    page.drawLine({
      start: { x: margin + 28, y: margin + 48 },
      end: { x: width - margin - 28, y: margin + 48 },
      thickness: 0.75,
      color: subtle,
    });
    page.drawText(`Lumi Sample Report — Page ${pageNum} of ${SAMPLE_REPORT_PAGES.length}`, {
      x: margin + 28,
      y: margin + 26,
      size: 9.5,
      font: fontRegular,
      color: rgb(0.45, 0.51, 0.59),
    });
  }

  const saved = await doc.save();
  return {
    bytes: new Uint8Array(saved),
    filename: DEFAULT_DEMO_FILENAME,
  };
}
