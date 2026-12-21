import {
  computeCanvasDimensions,
  DEFAULT_SAMPLE_FILENAME,
  MAX_PAGES_PROCESS,
  MAX_PDF_BYTES,
  type DpiOption,
  type OutputFormat,
  type PixelBuffer,
} from './grayscalePdf';

export type PdfErrorCode =
  | 'empty'
  | 'tooLarge'
  | 'notPdf'
  | 'encrypted'
  | 'corrupt'
  | 'tooManyPages'
  | 'canvas'
  | 'export';

export class PdfOperationError extends Error {
  readonly code: PdfErrorCode;
  constructor(code: PdfErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfOperationError';
    this.code = code;
  }
}

export type PdfDocumentSummary = {
  pageCount: number;
  widthPt: number;
  heightPt: number;
};

export type RenderedColorPage = {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  widthPx: number;
  heightPx: number;
  pixels: Uint8ClampedArray;
  colorDataUrl: string;
};

export type ExportPageInput = {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  pixelBuffer: PixelBuffer;
};

async function loadPdfJs() {
  const pdfjs = await import('pdfjs-dist');
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    try {
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url,
      ).toString();
    } catch {
      // Leave unset if URL resolution is unavailable in this environment.
    }
  }
  return pdfjs;
}

function assertValidPdfHeader(bytes: Uint8Array): void {
  if (bytes.byteLength === 0) {
    throw new PdfOperationError('empty');
  }
  if (bytes.byteLength > MAX_PDF_BYTES) {
    throw new PdfOperationError('tooLarge');
  }
  const probeLength = Math.min(bytes.byteLength, 1024);
  let header = '';
  for (let i = 0; i < probeLength; i += 1) {
    header += String.fromCharCode(bytes[i]);
  }
  if (!header.includes('%PDF-')) {
    throw new PdfOperationError('notPdf');
  }
}

function classifyPdfJsError(err: unknown): PdfOperationError {
  if (err instanceof PdfOperationError) return err;
  const name = err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  if (
    name === 'PasswordException' ||
    msg.includes('password') ||
    msg.includes('encrypted')
  ) {
    return new PdfOperationError('encrypted', msg);
  }
  return new PdfOperationError('corrupt', msg);
}

export async function inspectPdfMetadata(bytes: Uint8Array): Promise<PdfDocumentSummary> {
  assertValidPdfHeader(bytes);
  const pdfjs = await loadPdfJs();
  const safeBytes = new Uint8Array(bytes);
  const docState: { doc: Awaited<ReturnType<typeof pdfjs.getDocument>['promise']> | null } = {
    doc: null,
  };

  try {
    const task = pdfjs.getDocument({
      data: safeBytes,
      isEvalSupported: false,
      useSystemFonts: true,
    });
    const doc = await task.promise;
    docState.doc = doc;
    if (doc.numPages <= 0) {
      throw new PdfOperationError('corrupt');
    }
    if (doc.numPages > MAX_PAGES_PROCESS) {
      throw new PdfOperationError('tooManyPages');
    }
    const firstPage = await doc.getPage(1);
    const vp = firstPage.getViewport({ scale: 1 });
    firstPage.cleanup();
    return {
      pageCount: doc.numPages,
      widthPt: Math.max(1, vp.width),
      heightPt: Math.max(1, vp.height),
    };
  } catch (err) {
    throw classifyPdfJsError(err);
  } finally {
    if (docState.doc) {
      await docState.doc.destroy().catch(() => {});
    }
  }
}

export async function renderPdfPagesToColorBuffers(
  bytes: Uint8Array,
  pageNumbers: readonly number[],
  dpi: DpiOption,
  onProgress?: (done: number, total: number, pageNumber: number) => void,
): Promise<RenderedColorPage[]> {
  assertValidPdfHeader(bytes);
  const pdfjs = await loadPdfJs();
  const safeBytes = new Uint8Array(bytes);
  const docState: { doc: Awaited<ReturnType<typeof pdfjs.getDocument>['promise']> | null } = {
    doc: null,
  };

  try {
    const task = pdfjs.getDocument({
      data: safeBytes,
      isEvalSupported: false,
      useSystemFonts: true,
    });
    const doc = await task.promise;
    docState.doc = doc;

    const validNumbers = pageNumbers.filter((n) => n >= 1 && n <= doc.numPages);
    const rendered: RenderedColorPage[] = [];

    for (let i = 0; i < validNumbers.length; i += 1) {
      const pageNumber = validNumbers[i];
      const page = await doc.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const dims = computeCanvasDimensions(baseViewport.width, baseViewport.height, dpi);
      const viewport = page.getViewport({ scale: dims.scale });

      const canvas = document.createElement('canvas');
      canvas.width = dims.widthPx;
      canvas.height = dims.heightPx;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        page.cleanup();
        throw new PdfOperationError('canvas');
      }

      // Paint pure white paper background first so transparent PDFs render cleanly.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvasContext: ctx,
        canvas,
        viewport,
      }).promise;

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const colorDataUrl = canvas.toDataURL('image/png');

      rendered.push({
        pageNumber,
        widthPt: Math.max(1, baseViewport.width),
        heightPt: Math.max(1, baseViewport.height),
        widthPx: canvas.width,
        heightPx: canvas.height,
        pixels: new Uint8ClampedArray(imageData.data),
        colorDataUrl,
      });

      page.cleanup();
      canvas.width = 0;
      canvas.height = 0;

      if (onProgress) {
        onProgress(i + 1, validNumbers.length, pageNumber);
      }
    }

    return rendered;
  } catch (err) {
    throw classifyPdfJsError(err);
  } finally {
    if (docState.doc) {
      await docState.doc.destroy().catch(() => {});
    }
  }
}

export function pixelBufferToDataUrl(
  buffer: PixelBuffer,
  format: OutputFormat = 'png',
  quality = 0.9,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = buffer.width;
  canvas.height = buffer.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new PdfOperationError('canvas');
  }
  const safeData = new Uint8ClampedArray(buffer.data);
  const imgData = new ImageData(safeData, buffer.width, buffer.height);
  ctx.putImageData(imgData, 0, 0);
  const url =
    format === 'jpeg'
      ? canvas.toDataURL('image/jpeg', Math.min(0.98, Math.max(0.55, quality)))
      : canvas.toDataURL('image/png');
  canvas.width = 0;
  canvas.height = 0;
  return url;
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array<ArrayBuffer> {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    throw new PdfOperationError('export');
  }
  const base64 = dataUrl.slice(commaIdx + 1);
  const binary = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function convertBuffersToPdfBytes(
  pages: readonly ExportPageInput[],
  format: OutputFormat,
  jpegQuality: number,
  title: string,
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array<ArrayBuffer>> {
  if (pages.length === 0) {
    throw new PdfOperationError('empty');
  }

  const { PDFDocument } = await import('pdf-lib');
  const outDoc = await PDFDocument.create();
  outDoc.setTitle(title);
  outDoc.setCreator('Lumi Web Apps — PDF Grayscale Converter');
  outDoc.setProducer('pdf-lib (local in-browser)');

  for (let i = 0; i < pages.length; i += 1) {
    const item = pages[i];
    const encodedUrl = pixelBufferToDataUrl(item.pixelBuffer, format, jpegQuality);
    const encodedBytes = dataUrlToUint8Array(encodedUrl);

    const embedded =
      format === 'jpeg'
        ? await outDoc.embedJpg(new Uint8Array(encodedBytes))
        : await outDoc.embedPng(new Uint8Array(encodedBytes));

    const page = outDoc.addPage([item.widthPt, item.heightPt]);
    page.drawImage(embedded, {
      x: 0,
      y: 0,
      width: item.widthPt,
      height: item.heightPt,
    });

    if (onProgress) {
      onProgress(i + 1, pages.length);
    }
  }

  const saved = await outDoc.save();
  return new Uint8Array(saved);
}

/**
 * Generates a vibrant 3-page sample color PDF with charts, colored highlighters,
 * a warm-tinted financial table, and a simulated uneven scan shadow so users can
 * test all 8 grayscale / B&W / ink-saver / channel-extraction modes in one click.
 */
export async function generateSampleColorPdfBytes(): Promise<{
  bytes: Uint8Array<ArrayBuffer>;
  filename: string;
}> {
  const { LineCapStyle, PDFDocument, StandardFonts, degrees, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  doc.setTitle('Lumi Color Print Test Report — Q4 Sample');
  doc.setAuthor('Lumi Web Apps');
  doc.setSubject('3-page color sample PDF for grayscale, B&W, and toner-saving tests');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageW = 595.28;
  const pageH = 841.89;
  const margin = 42;

  const navy = rgb(0.07, 0.16, 0.28);
  const royal = rgb(0.14, 0.39, 0.86);
  const cyan = rgb(0.06, 0.64, 0.78);
  const emerald = rgb(0.08, 0.62, 0.42);
  const coral = rgb(0.86, 0.24, 0.22);
  const amber = rgb(0.92, 0.62, 0.1);
  const violet = rgb(0.49, 0.27, 0.82);
  const ink = rgb(0.11, 0.15, 0.22);
  const slate = rgb(0.32, 0.39, 0.48);

  // Page 1: Executive Summary + Color Bar Chart + Highlighter Strips
  const p1 = doc.addPage([pageW, pageH]);
  p1.drawRectangle({ x: 0, y: pageH - 134, width: pageW, height: 134, color: navy });
  p1.drawRectangle({ x: 0, y: pageH - 142, width: pageW, height: 8, color: cyan });
  p1.drawText('QUARTERLY PRINT & TONER REPORT', {
    x: margin,
    y: pageH - 64,
    size: 22,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  p1.drawText('Color Chart, Highlighter Callouts & Executive KPIs (Sample Page 1 of 3)', {
    x: margin,
    y: pageH - 94,
    size: 11.5,
    font: fontRegular,
    color: rgb(0.76, 0.88, 0.96),
  });
  p1.drawRectangle({
    x: pageW - margin - 110,
    y: pageH - 112,
    width: 110,
    height: 24,
    color: emerald,
  });
  p1.drawText('FULL COLOR PDF', {
    x: pageW - margin - 97,
    y: pageH - 104,
    size: 9.5,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  // Colored KPI tiles
  const kpis = [
    { label: 'COLOR PAGES', value: '12,480', color: royal },
    { label: 'EST. INK COST', value: '$1,497', color: coral },
    { label: 'AVG COVERAGE', value: '38.4%', color: amber },
    { label: 'SAVING TARGET', value: '-64%', color: emerald },
  ];
  const cardGap = 12;
  const cardW = (pageW - margin * 2 - cardGap * 3) / 4;
  kpis.forEach((item, idx) => {
    const x = margin + idx * (cardW + cardGap);
    const y = pageH - 252;
    p1.drawRectangle({
      x,
      y,
      width: cardW,
      height: 82,
      color: rgb(0.96, 0.97, 0.99),
      borderColor: item.color,
      borderWidth: 1.5,
    });
    p1.drawRectangle({ x, y: y + 74, width: cardW, height: 8, color: item.color });
    p1.drawText(item.label, { x: x + 10, y: y + 52, size: 7.5, font: fontBold, color: slate });
    p1.drawText(item.value, { x: x + 10, y: y + 22, size: 19, font: fontBold, color: ink });
  });

  // Vibrant bar chart
  const chartX = margin;
  const chartY = 300;
  const chartW = pageW - margin * 2;
  const chartH = 240;
  p1.drawRectangle({
    x: chartX,
    y: chartY,
    width: chartW,
    height: chartH,
    color: rgb(0.98, 0.985, 0.995),
    borderColor: rgb(0.84, 0.87, 0.92),
    borderWidth: 1,
  });
  p1.drawText('Department Color Print Volume (Thousands of Pages)', {
    x: chartX + 16,
    y: chartY + chartH - 26,
    size: 12,
    font: fontBold,
    color: navy,
  });
  const bars = [
    { label: 'Sales', h: 150, val: '4.2k', color: coral },
    { label: 'Design', h: 172, val: '4.8k', color: violet },
    { label: 'Ops', h: 112, val: '3.1k', color: royal },
    { label: 'Finance', h: 86, val: '2.4k', color: emerald },
    { label: 'HR', h: 64, val: '1.8k', color: amber },
  ];
  const barSlot = (chartW - 60) / bars.length;
  bars.forEach((b, i) => {
    const bx = chartX + 36 + i * barSlot;
    const bw = barSlot - 28;
    p1.drawRectangle({ x: bx, y: chartY + 34, width: bw, height: b.h, color: b.color });
    p1.drawText(b.val, {
      x: bx + bw / 2 - 12,
      y: chartY + 40 + b.h,
      size: 9.5,
      font: fontBold,
      color: ink,
    });
    p1.drawText(b.label, {
      x: bx + bw / 2 - 16,
      y: chartY + 16,
      size: 9.5,
      font: fontRegular,
      color: slate,
    });
  });

  // Highlighter callouts (demonstrates channel extraction!)
  p1.drawText('Highlighted Review Notes (Try Red / Green / Blue Channel Modes):', {
    x: margin,
    y: 256,
    size: 11.5,
    font: fontBold,
    color: navy,
  });
  p1.drawRectangle({ x: margin, y: 204, width: pageW - margin * 2, height: 34, color: rgb(1, 0.94, 0.45) });
  p1.drawText('YELLOW HIGHLIGHT: Switch to Blue Channel to turn pale yellow marker dark, or Green/Red to fade it.', {
    x: margin + 12,
    y: 217,
    size: 10,
    font: fontBold,
    color: ink,
  });
  p1.drawRectangle({ x: margin, y: 158, width: pageW - margin * 2, height: 34, color: rgb(1, 0.72, 0.78) });
  p1.drawText('PINK STAMP ZONE: Try Red Channel extraction to make light red/pink markings disappear onto white.', {
    x: margin + 12,
    y: 171,
    size: 10,
    font: fontBold,
    color: ink,
  });
  p1.drawRectangle({ x: margin, y: 112, width: pageW - margin * 2, height: 34, color: rgb(0.75, 0.91, 1) });
  p1.drawText('CYAN ANNOTATION: Ink-Saver mode clips light pastel shading straight to pure white (#FFFFFF).', {
    x: margin + 12,
    y: 125,
    size: 10,
    font: fontBold,
    color: ink,
  });
  p1.drawText('Lumi Local PDF Grayscale Converter  |  Page 1 of 3', {
    x: margin,
    y: 38,
    size: 8.5,
    font: fontRegular,
    color: slate,
  });

  // Page 2: Soft Tinted Background + Colorful Table + Diagonal Stamp
  const p2 = doc.addPage([pageW, pageH]);
  p2.drawRectangle({ x: 0, y: 0, width: pageW, height: pageH, color: rgb(0.955, 0.945, 0.915) });
  p2.drawRectangle({ x: margin, y: pageH - 86, width: pageW - margin * 2, height: 46, color: royal });
  p2.drawText('FINANCIAL SUMMARY & TINTED BACKGROUND TEST', {
    x: margin + 16,
    y: pageH - 68,
    size: 15,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  p2.drawText(
    'This entire page carries a warm cream tint (#F4F1EA). Standard grayscale prints pale gray toner across the whole sheet; Ink-Saver clips it to pure white.',
    {
      x: margin,
      y: pageH - 116,
      size: 10,
      font: fontRegular,
      color: ink,
      maxWidth: pageW - margin * 2,
      lineHeight: 15,
    },
  );

  // Table
  const tableTop = pageH - 168;
  const rowH = 38;
  const rows = [
    ['Cost Center', 'Color Print', 'Grayscale Est.', 'Delta', 'Status'],
    ['Marketing Deck', '$420.00', '$118.00', '-71.9%', 'High Savings'],
    ['Product Specs', '$310.00', '$96.00', '-69.0%', 'Ready'],
    ['Legal Packets', '$280.00', '$74.00', '-73.6%', 'Use B&W Mode'],
    ['Field Manuals', '$245.00', '$88.00', '-64.1%', 'Ink-Saver'],
    ['Invoices & Receipts', '$190.00', '$42.00', '-77.9%', 'High Savings'],
  ];
  const colX = [margin, margin + 150, margin + 250, margin + 350, margin + 422];
  rows.forEach((cols, rIdx) => {
    const ry = tableTop - rIdx * rowH;
    const isHead = rIdx === 0;
    p2.drawRectangle({
      x: margin,
      y: ry - rowH,
      width: pageW - margin * 2,
      height: rowH,
      color: isHead ? navy : rIdx % 2 === 0 ? rgb(0.91, 0.93, 0.97) : rgb(1, 1, 1),
      borderColor: rgb(0.8, 0.84, 0.9),
      borderWidth: 0.75,
    });
    cols.forEach((text, cIdx) => {
      const color = isHead
        ? rgb(1, 1, 1)
        : cIdx === 3
          ? emerald
          : cIdx === 4
            ? rIdx === 3
              ? coral
              : royal
            : ink;
      p2.drawText(text, {
        x: colX[cIdx] + 8,
        y: ry - 23,
        size: isHead ? 9.5 : 10,
        font: isHead || cIdx === 3 ? fontBold : fontRegular,
        color,
      });
    });
  });

  // Stacked horizontal CMYK-style visual breakdown
  const barTop = 370;
  p2.drawText('Channel Composition Example (CMYK Process Ink vs. Pure K-Only)', {
    x: margin,
    y: barTop + 34,
    size: 11.5,
    font: fontBold,
    color: navy,
  });
  const segments = [
    { w: 120, color: cyan, label: 'Cyan 28%' },
    { w: 110, color: rgb(0.88, 0.14, 0.56), label: 'Magenta 24%' },
    { w: 96, color: amber, label: 'Yellow 21%' },
    { w: 80, color: ink, label: 'Black 18%' },
  ];
  let sx = margin;
  segments.forEach((seg) => {
    p2.drawRectangle({ x: sx, y: barTop - 16, width: seg.w, height: 34, color: seg.color });
    p2.drawText(seg.label, {
      x: sx + 8,
      y: barTop - 3,
      size: 8.5,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    sx += seg.w;
  });

  // Diagonal colored stamp
  p2.drawRectangle({
    x: 205,
    y: 165,
    width: 210,
    height: 62,
    borderColor: coral,
    borderWidth: 3.5,
    borderDashArray: [8, 4],
    borderLineCap: LineCapStyle.Butt,
    rotate: degrees(16),
  });
  p2.drawText('COLOR COPY', {
    x: 230,
    y: 194,
    size: 22,
    font: fontBold,
    color: coral,
    rotate: degrees(16),
  });

  p2.drawText('Lumi Local PDF Grayscale Converter  |  Page 2 of 3', {
    x: margin,
    y: 38,
    size: 8.5,
    font: fontRegular,
    color: slate,
  });

  // Page 3: Simulated Uneven Scanner Shadow + Dashed Diagram + Fine Legal Print
  const p3 = doc.addPage([pageW, pageH]);
  // Stepped vector bands simulate uneven lighting across a scanned sheet.
  const bands = 14;
  for (let i = 0; i < bands; i += 1) {
    const shade = 0.78 + (i / (bands - 1)) * 0.21;
    p3.drawRectangle({
      x: (i / bands) * pageW,
      y: 0,
      width: pageW / bands + 1,
      height: pageH,
      color: rgb(shade, shade - 0.01, shade - 0.025),
    });
  }

  p3.drawText('SCANNED SHADOW CLEANUP & DIAGRAM TEST', {
    x: margin,
    y: pageH - 64,
    size: 16,
    font: fontBold,
    color: ink,
  });
  p3.drawText(
    'Left edge has a darker simulated scan shadow while the right side is bright paper. Global B&W thresholding darkens the left edge — switch to Adaptive B&W (Sauvola) to clean the background evenly.',
    {
      x: margin,
      y: pageH - 96,
      size: 10.5,
      font: fontRegular,
      color: rgb(0.14, 0.16, 0.2),
      maxWidth: pageW - margin * 2,
      lineHeight: 15,
    },
  );

  // Dashed wireframe diagram
  const boxes = [
    { x: margin + 6, y: 490, label: '1. Color PDF', sub: 'RGB / CMYK Layers', color: royal },
    { x: margin + 186, y: 490, label: '2. Local Engine', sub: 'Sauvola / Rec.709', color: violet },
    { x: margin + 366, y: 490, label: '3. Print Ready', sub: 'Pure K-Only PDF', color: emerald },
  ];
  boxes.forEach((box) => {
    p3.drawRectangle({
      x: box.x,
      y: box.y,
      width: 140,
      height: 82,
      color: rgb(1, 1, 1),
      borderColor: box.color,
      borderWidth: 2,
      borderDashArray: [6, 3],
      borderLineCap: LineCapStyle.Butt,
    });
    p3.drawRectangle({ x: box.x, y: box.y + 62, width: 140, height: 20, color: box.color });
    p3.drawText(box.label, {
      x: box.x + 12,
      y: box.y + 68,
      size: 9.5,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    p3.drawText(box.sub, { x: box.x + 12, y: box.y + 28, size: 9.5, font: fontRegular, color: ink });
  });
  p3.drawLine({
    start: { x: margin + 146, y: 531 },
    end: { x: margin + 186, y: 531 },
    thickness: 2,
    color: slate,
    dashArray: [4, 3],
    lineCap: LineCapStyle.Butt,
  });
  p3.drawLine({
    start: { x: margin + 326, y: 531 },
    end: { x: margin + 366, y: 531 },
    thickness: 2,
    color: slate,
    dashArray: [4, 3],
    lineCap: LineCapStyle.Butt,
  });

  // Legal fine-print block
  p3.drawRectangle({
    x: margin,
    y: 190,
    width: pageW - margin * 2,
    height: 220,
    color: rgb(1, 1, 1),
    borderColor: rgb(0.35, 0.4, 0.48),
    borderWidth: 1,
    borderDashArray: [5, 4],
    borderLineCap: LineCapStyle.Butt,
  });
  p3.drawText('LEGAL FINE-PRINT READABILITY SAMPLE', {
    x: margin + 18,
    y: 382,
    size: 11,
    font: fontBold,
    color: navy,
  });
  const legalLines = [
    'Clause 1. All rasterization, grayscale math, adaptive thresholding, and PDF assembly run 100% locally in your browser memory.',
    'Clause 2. Zero files, image tiles, or usage telemetry are transmitted to external servers during preview or export.',
    'Clause 3. Recommended DPI: 144 DPI for quick office drafts, 200 DPI for standard reports, 300 DPI for crisp legal archives.',
    'Clause 4. Note: Converting pages to pure black-and-white images removes selectable vector text layers in exchange for guaranteed K-only printing.',
    'Clause 5. For contracts, invoices, or photocopies, enable High-Contrast B&W or Adaptive B&W with lossless PNG encoding.',
  ];
  legalLines.forEach((line, idx) => {
    p3.drawText(line, {
      x: margin + 18,
      y: 348 - idx * 32,
      size: 9.2,
      font: fontRegular,
      color: rgb(0.15, 0.18, 0.22),
      maxWidth: pageW - margin * 2 - 36,
      lineHeight: 13,
    });
  });

  p3.drawText('Lumi Local PDF Grayscale Converter  |  Page 3 of 3', {
    x: margin,
    y: 38,
    size: 8.5,
    font: fontRegular,
    color: rgb(0.22, 0.26, 0.32),
  });

  const saved = await doc.save();
  return {
    bytes: new Uint8Array(saved),
    filename: DEFAULT_SAMPLE_FILENAME,
  };
}
