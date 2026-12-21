import {
  clamp,
  computeRenderScale,
  MAX_JPEG_QUALITY,
  MIN_JPEG_QUALITY,
  transformImageData,
  type DpiOption,
  type InvertOptions,
  type OutputFormat,
  type TransformMetrics,
} from './invertPdf';

export type PdfOpsErrorCode = 'encrypted' | 'corrupt' | 'canvas' | 'failed';

export class PdfOpsError extends Error {
  readonly code: PdfOpsErrorCode;

  constructor(code: PdfOpsErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfOpsError';
    this.code = code;
  }
}

export interface PdfPageInfo {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
}

export interface LoadedPdfSummary {
  pageCount: number;
  pages: PdfPageInfo[];
}

export interface RenderedPageBuffer {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  widthPx: number;
  heightPx: number;
  imageData: ImageData;
}

export interface ExportPdfResult {
  bytes: Uint8Array;
  pageCount: number;
  metrics: TransformMetrics;
}

export const SAMPLE_PDF_FILENAME: string = 'dark-mode-reader-sample.pdf';

type PdfjsModule = typeof import('pdfjs-dist');
type PdfjsDocumentProxy = Awaited<ReturnType<PdfjsModule['getDocument']>['promise']>;

const workerState: { configured: boolean; promise: Promise<PdfjsModule> | null } = {
  configured: false,
  promise: null,
};

async function loadPdfjs(): Promise<PdfjsModule> {
  if (!workerState.promise) {
    workerState.promise = (async () => {
      const pdfjsLib = await import('pdfjs-dist');
      if (!workerState.configured && typeof window !== 'undefined') {
        workerState.configured = true;
        try {
          pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
            'pdfjs-dist/build/pdf.worker.min.mjs',
            import.meta.url,
          ).toString();
        } catch {
          // Allow PDF.js default fallback when bundler cannot emit a separate worker URL.
        }
      }
      return pdfjsLib;
    })();
  }
  return workerState.promise;
}

function classifyError(err: unknown): PdfOpsError {
  if (err instanceof PdfOpsError) return err;
  const text =
    err instanceof Error ? `${err.name} ${err.message}`.toLowerCase() : String(err).toLowerCase();

  if (text.includes('password') || text.includes('encrypt')) {
    return new PdfOpsError('encrypted', 'PDF is encrypted or password-protected.');
  }
  if (
    text.includes('invalid') ||
    text.includes('corrupt') ||
    text.includes('header') ||
    text.includes('parse') ||
    text.includes('missing pdf') ||
    text.includes('xref')
  ) {
    return new PdfOpsError('corrupt', 'PDF appears invalid or corrupted.');
  }
  return new PdfOpsError('failed', 'Unable to process PDF.');
}

async function openPdfTask(sourceBytes: Uint8Array) {
  const pdfjsLib = await loadPdfjs();
  // Always clone bytes before handing them to PDF.js because worker transfer can detach the buffer.
  const cloned = new Uint8Array(sourceBytes);
  return pdfjsLib.getDocument({
    data: cloned,
    useSystemFonts: true,
  });
}

export async function inspectPdfBytes(sourceBytes: Uint8Array): Promise<LoadedPdfSummary> {
  const holder: { task: Awaited<ReturnType<typeof openPdfTask>> | null; doc: PdfjsDocumentProxy | null } = { task: null, doc: null };
  try {
    holder.task = await openPdfTask(sourceBytes);
    holder.doc = await holder.task.promise;
    const pageCount = holder.doc.numPages;
    if (!Number.isInteger(pageCount) || pageCount < 1) {
      throw new PdfOpsError('corrupt', 'PDF contains no readable pages.');
    }

    const pages: PdfPageInfo[] = [];
    for (let p = 1; p <= pageCount; p++) {
      const page = await holder.doc.getPage(p);
      const viewport = page.getViewport({ scale: 1 });
      pages.push({
        pageNumber: p,
        widthPt: viewport.width,
        heightPt: viewport.height,
      });
    }
    return { pageCount, pages };
  } catch (err) {
    throw classifyError(err);
  } finally {
    if (holder.task) {
      try {
        await holder.task.destroy();
      } catch {
        // Ignore cleanup errors.
      }
    }
  }
}

async function renderProxyPageToImageData(
  doc: PdfjsDocumentProxy,
  pageNumber: number,
  targetScale: number,
): Promise<RenderedPageBuffer> {
  const page = await doc.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: targetScale });

  const widthPx = Math.max(1, Math.round(viewport.width));
  const heightPx = Math.max(1, Math.round(viewport.height));

  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new PdfOpsError('canvas', 'Canvas 2D context is unavailable.');
  }

  // Paint white paper backdrop so transparent PDF areas invert uniformly to the target dark base.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, widthPx, heightPx);

  const renderTask = page.render({
    canvas,
    canvasContext: ctx,
    viewport,
  });
  await renderTask.promise;

  const imageData = ctx.getImageData(0, 0, widthPx, heightPx);
  return {
    pageNumber,
    widthPt: baseViewport.width,
    heightPt: baseViewport.height,
    widthPx,
    heightPx,
    imageData,
  };
}

/**
 * Renders a single page at a preview-friendly resolution (max ~1100px wide) so live slider
 * adjustments stay instantaneous on the client thread.
 */
export async function renderPreviewPage(
  sourceBytes: Uint8Array,
  pageNumber: number,
  maxDimensionPx = 1040,
): Promise<RenderedPageBuffer> {
  const holder: { task: Awaited<ReturnType<typeof openPdfTask>> | null; doc: PdfjsDocumentProxy | null } = { task: null, doc: null };
  try {
    holder.task = await openPdfTask(sourceBytes);
    holder.doc = await holder.task.promise;
    const clampedPage = Math.max(1, Math.min(holder.doc.numPages, Math.floor(pageNumber)));
    const page = await holder.doc.getPage(clampedPage);
    const baseViewport = page.getViewport({ scale: 1 });
    const longest = Math.max(baseViewport.width, baseViewport.height, 1);
    const scale = clamp(maxDimensionPx / longest, 0.4, 2.2);
    return await renderProxyPageToImageData(holder.doc, clampedPage, scale);
  } catch (err) {
    throw classifyError(err);
  } finally {
    if (holder.task) {
      try {
        await holder.task.destroy();
      } catch {
        // Ignore cleanup errors.
      }
    }
  }
}

function imageDataToBlobBytes(
  imageData: ImageData,
  format: OutputFormat,
  jpegQuality: number,
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = imageData.width;
    canvas.height = imageData.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new PdfOpsError('canvas', 'Canvas 2D context is unavailable.'));
      return;
    }
    ctx.putImageData(imageData, 0, 0);

    const mime = format === 'png' ? 'image/png' : 'image/jpeg';
    const quality = format === 'jpeg' ? clamp(jpegQuality, MIN_JPEG_QUALITY, MAX_JPEG_QUALITY) : undefined;

    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new PdfOpsError('canvas', 'Failed to encode page image.'));
          return;
        }
        const buffer = await blob.arrayBuffer();
        resolve(new Uint8Array(buffer));
      },
      mime,
      quality,
    );
  });
}

export async function exportActivePagePng(
  sourceBuffer: RenderedPageBuffer,
  options: InvertOptions,
): Promise<Uint8Array> {
  const transformed = transformImageData(sourceBuffer.imageData.data, options);
  const copyPixels = new Uint8ClampedArray(transformed.pixels);
  const outputImageData = new ImageData(copyPixels, sourceBuffer.widthPx, sourceBuffer.heightPx);
  return imageDataToBlobBytes(outputImageData, 'png', 1);
}

/**
 * Renders the chosen pages at the selected DPI, transforms each pixel buffer with invertPdf.ts,
 * and embeds each processed page image into a new pdf-lib document preserving original page sizes.
 */
export async function exportInvertedPdf(
  sourceBytes: Uint8Array,
  pageNumbers: readonly number[],
  options: InvertOptions,
  dpi: DpiOption,
  format: OutputFormat,
  jpegQuality: number,
  onProgress?: (current: number, total: number, pageNumber: number) => void,
): Promise<ExportPdfResult> {
  const holder: { task: Awaited<ReturnType<typeof openPdfTask>> | null; doc: PdfjsDocumentProxy | null } = { task: null, doc: null };
  try {
    holder.task = await openPdfTask(sourceBytes);
    holder.doc = await holder.task.promise;
    const { PDFDocument } = await import('pdf-lib');
    const outDoc = await PDFDocument.create();

    const total = pageNumbers.length;
    const lumBeforeSamples: number[] = [];
    const lumAfterSamples: number[] = [];
    const oledSamples: number[] = [];
    const darkBeforeSamples: number[] = [];
    const darkAfterSamples: number[] = [];
    let totalPixels = 0;
    let lastContrast = 1;
    let lastGrade: TransformMetrics['wcagGrade'] = 'low';

    for (let idx = 0; idx < total; idx++) {
      const pageNum = pageNumbers[idx];
      onProgress?.(idx + 1, total, pageNum);

      const page = await holder.doc.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = computeRenderScale(dpi, baseViewport.width, baseViewport.height);
      const rendered = await renderProxyPageToImageData(holder.doc, pageNum, scale);

      const result = transformImageData(rendered.imageData.data, options);
      const pixelCopy = new Uint8ClampedArray(result.pixels);
      const processed = new ImageData(pixelCopy, rendered.widthPx, rendered.heightPx);
      const encodedBytes = await imageDataToBlobBytes(processed, format, jpegQuality);

      const embedded =
        format === 'png'
          ? await outDoc.embedPng(new Uint8Array(encodedBytes))
          : await outDoc.embedJpg(new Uint8Array(encodedBytes));

      const outPage = outDoc.addPage([baseViewport.width, baseViewport.height]);
      outPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });

      totalPixels += result.metrics.pixelCount;
      lumBeforeSamples.push(result.metrics.avgLuminanceBefore);
      lumAfterSamples.push(result.metrics.avgLuminanceAfter);
      oledSamples.push(result.metrics.estimatedOledSavingsFraction);
      darkBeforeSamples.push(result.metrics.darkPixelShareBefore);
      darkAfterSamples.push(result.metrics.darkPixelShareAfter);
      lastContrast = result.metrics.paletteContrastRatio;
      lastGrade = result.metrics.wcagGrade;
    }

    const saved = await outDoc.save();
    const count = total > 0 ? total : 1;
    const avg = (values: number[]): number => values.reduce((acc, v) => acc + v, 0) / count;
    const avgLumBefore = avg(lumBeforeSamples);
    const avgLumAfter = avg(lumAfterSamples);

    return {
      bytes: new Uint8Array(saved),
      pageCount: total,
      metrics: {
        pixelCount: totalPixels,
        avgLuminanceBefore: avgLumBefore,
        avgLuminanceAfter: avgLumAfter,
        luminanceDelta: avgLumAfter - avgLumBefore,
        estimatedOledSavingsFraction: avg(oledSamples),
        paletteContrastRatio: lastContrast,
        wcagGrade: lastGrade,
        darkPixelShareBefore: avg(darkBeforeSamples),
        darkPixelShareAfter: avg(darkAfterSamples),
      },
    };
  } catch (err) {
    throw classifyError(err);
  } finally {
    if (holder.task) {
      try {
        await holder.task.destroy();
      } catch {
        // Ignore cleanup errors.
      }
    }
  }
}

/**
 * Generates a crisp 3-page sample PDF (US Letter 612x792 pt) featuring a cover sheet,
 * a readable report with a data table, and a vivid color bar chart so users can test
 * dark-mode palettes and hue-preserving inversion immediately with one click.
 */
export async function generateSamplePdfBytes(): Promise<Uint8Array> {
  try {
    const { PDFDocument, StandardFonts, rgb, LineCapStyle } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    doc.setTitle('Lumi Dark Mode Reading Sample');
    doc.setAuthor('Lumi Web Apps');

    const regular = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const mono = await doc.embedFont(StandardFonts.Courier);

    const width = 612;
    const height = 792;
    const margin = 52;
    const contentWidth = width - margin * 2;

    const ink = rgb(0.11, 0.16, 0.23);
    const slate = rgb(0.35, 0.41, 0.49);
    const border = rgb(0.82, 0.86, 0.91);
    const surface = rgb(0.96, 0.97, 0.99);
    const accentBlue = rgb(0.14, 0.39, 0.92);
    const accentTeal = rgb(0.05, 0.58, 0.53);
    const accentAmber = rgb(0.85, 0.47, 0.02);
    const accentCoral = rgb(0.86, 0.15, 0.15);
    const accentViolet = rgb(0.49, 0.23, 0.93);

    const drawFooter = (page: ReturnType<typeof doc.addPage>, pageNum: number) => {
      page.drawLine({
        start: { x: margin, y: 48 },
        end: { x: width - margin, y: 48 },
        thickness: 0.75,
        color: border,
        lineCap: LineCapStyle.Butt,
      });
      page.drawText('Lumi Dark Mode Sample PDF  •  3 Pages (US Letter)', {
        x: margin,
        y: 30,
        size: 9,
        font: regular,
        color: slate,
      });
      page.drawText(`Page ${pageNum} of 3`, {
        x: width - margin - 52,
        y: 30,
        size: 9,
        font: bold,
        color: slate,
      });
    };

    // Page 1 — Cover Sheet
    const p1 = doc.addPage([width, height]);
    p1.drawRectangle({ x: 0, y: 0, width, height, color: rgb(1, 1, 1) });
    p1.drawRectangle({ x: margin, y: height - 248, width: contentWidth, height: 186, color: accentBlue });
    p1.drawRectangle({ x: margin, y: height - 254, width: contentWidth, height: 6, color: accentAmber });

    p1.drawText('SAMPLE DOCUMENT  •  2026 EDITION', {
      x: margin + 28,
      y: height - 102,
      size: 10,
      font: bold,
      color: rgb(0.86, 0.92, 1),
    });
    p1.drawText('Night Reading & OLED', {
      x: margin + 28,
      y: height - 146,
      size: 32,
      font: bold,
      color: rgb(1, 1, 1),
    });
    p1.drawText('Ergonomics Field Guide', {
      x: margin + 28,
      y: height - 186,
      size: 32,
      font: bold,
      color: rgb(1, 1, 1),
    });
    p1.drawText('Designed to preview Smart Dark, Midnight Blue, Sepia Night, and hue-preserving inversion.', {
      x: margin + 28,
      y: height - 220,
      size: 11,
      font: regular,
      color: rgb(0.92, 0.95, 1),
    });

    p1.drawText('Executive Summary', {
      x: margin,
      y: height - 306,
      size: 18,
      font: bold,
      color: ink,
    });
    const summaryLines = [
      'Pure white PDF pages emit high luminance across desktop monitors, tablets, and OLED phones.',
      'Inverting page luminance into a soft charcoal ramp lowers screen glare while preserving crisp',
      'legibility for long research papers, contracts, textbooks, and late-night technical reviews.',
      '',
      'Try switching between presets and dragging the before/after divider to inspect how neutral',
      'text, subtle tinted cards, and vivid chart hues respond to each dark-mode algorithm.',
    ];
    summaryLines.forEach((line, idx) => {
      p1.drawText(line, {
        x: margin,
        y: height - 336 - idx * 20,
        size: 11.5,
        font: regular,
        color: slate,
      });
    });

    const cards = [
      { label: 'Contrast Target', value: '15.3 : 1', note: 'WCAG AAA pair', color: accentBlue },
      { label: 'OLED Savings', value: '~84%', note: 'vs bright white', color: accentTeal },
      { label: 'Local Privacy', value: '100%', note: 'Zero uploads', color: accentViolet },
    ];
    const cardGap = 14;
    const cardW = (contentWidth - cardGap * 2) / 3;
    cards.forEach((card, i) => {
      const cx = margin + i * (cardW + cardGap);
      const cy = height - 565;
      p1.drawRectangle({
        x: cx,
        y: cy,
        width: cardW,
        height: 98,
        color: surface,
        borderColor: border,
        borderWidth: 1,
      });
      p1.drawRectangle({ x: cx, y: cy + 92, width: cardW, height: 6, color: card.color });
      p1.drawText(card.label, { x: cx + 14, y: cy + 68, size: 9.5, font: bold, color: slate });
      p1.drawText(card.value, { x: cx + 14, y: cy + 36, size: 22, font: bold, color: ink });
      p1.drawText(card.note, { x: cx + 14, y: cy + 16, size: 9, font: regular, color: slate });
    });

    p1.drawRectangle({
      x: margin,
      y: 96,
      width: contentWidth,
      height: 82,
      color: rgb(0.99, 0.96, 0.91),
      borderColor: accentAmber,
      borderWidth: 1,
      borderDashArray: [4, 3],
    });
    p1.drawText('Tip: Toggle "Preserve Color Hues" on Page 3', {
      x: margin + 18,
      y: 148,
      size: 12,
      font: bold,
      color: ink,
    });
    p1.drawText('Hue preservation flips HSL lightness while keeping blue, teal, amber, coral, and violet intuitive.', {
      x: margin + 18,
      y: 122,
      size: 10.5,
      font: regular,
      color: slate,
    });
    drawFooter(p1, 1);

    // Page 2 — Text + Comparison Table
    const p2 = doc.addPage([width, height]);
    p2.drawRectangle({ x: 0, y: 0, width, height, color: rgb(1, 1, 1) });
    p2.drawText('02  /  TYPOGRAPHY & TABLES', {
      x: margin,
      y: height - 66,
      size: 10,
      font: bold,
      color: accentBlue,
    });
    p2.drawText('Dark-Mode Palette Comparison', {
      x: margin,
      y: height - 98,
      size: 24,
      font: bold,
      color: ink,
    });
    const intro2 = [
      'Classic 255 - RGB inversion flips every channel directly, creating pure #000000 backgrounds.',
      'Soft OLED themes lift the floor slightly to #121417 charcoal or #1e1914 warm sepia so high-',
      'contrast text feels calmer during extended reading sessions without harsh halation.',
    ];
    intro2.forEach((line, i) => {
      p2.drawText(line, { x: margin, y: height - 134 - i * 19, size: 11, font: regular, color: slate });
    });

    const tableTop = height - 224;
    const rowH = 38;
    const colXs = [margin, margin + 135, margin + 230, margin + 325, margin + 415];
    const headers = ['Preset', 'Background', 'Foreground', 'Contrast', 'Best For'];
    p2.drawRectangle({ x: margin, y: tableTop, width: contentWidth, height: rowH, color: ink });
    headers.forEach((h, i) => {
      p2.drawText(h, { x: colXs[i] + 10, y: tableTop + 14, size: 10, font: bold, color: rgb(1, 1, 1) });
    });

    const rows = [
      ['Smart Dark', '#121417', '#e8eaed', '15.3 : 1', 'Everyday reading'],
      ['Classic Invert', '#000000', '#ffffff', '21.0 : 1', 'Maximum OLED drop'],
      ['Midnight Blue', '#0f172a', '#e2e8f0', '14.5 : 1', 'Code & technical docs'],
      ['Sepia Night', '#1e1914', '#f3e8d2', '14.4 : 1', 'Low blue-light evening'],
    ];
    rows.forEach((row, rIdx) => {
      const y = tableTop - (rIdx + 1) * rowH;
      p2.drawRectangle({
        x: margin,
        y,
        width: contentWidth,
        height: rowH,
        color: rIdx % 2 === 0 ? rgb(1, 1, 1) : surface,
        borderColor: border,
        borderWidth: 0.75,
      });
      row.forEach((cell, cIdx) => {
        p2.drawText(cell, {
          x: colXs[cIdx] + 10,
          y: y + 14,
          size: 10,
          font: cIdx === 1 || cIdx === 2 ? mono : cIdx === 0 ? bold : regular,
          color: cIdx === 0 ? ink : slate,
        });
      });
    });

    p2.drawText('Sample Technical Excerpt', {
      x: margin,
      y: height - 458,
      size: 16,
      font: bold,
      color: ink,
    });
    const bodyParagraph = [
      'When rendering multi-page PDFs locally, canvas resolution directly affects text sharpness and',
      'file size. At 144 DPI, standard US Letter pages render at 1224 x 1584 pixels — crisp enough',
      'for laptops and tablets while keeping JPEG-compressed exports lightweight. Select 200 or',
      '240 DPI when exporting dense scientific plots, fine footnotes, or archival print proofs.',
    ];
    bodyParagraph.forEach((line, i) => {
      p2.drawText(line, { x: margin, y: height - 488 - i * 19, size: 11, font: regular, color: ink });
    });

    p2.drawRectangle({
      x: margin,
      y: 120,
      width: contentWidth,
      height: 118,
      color: surface,
      borderColor: border,
      borderWidth: 1,
    });
    p2.drawText('Luminance Calculation Formula', {
      x: margin + 18,
      y: 206,
      size: 11,
      font: bold,
      color: accentBlue,
    });
    p2.drawText('L = 0.2126 * R_lin + 0.7152 * G_lin + 0.0722 * B_lin', {
      x: margin + 18,
      y: 174,
      size: 11.5,
      font: mono,
      color: ink,
    });
    p2.drawText('Contrast Ratio = (L_lighter + 0.05) / (L_darker + 0.05)', {
      x: margin + 18,
      y: 146,
      size: 11.5,
      font: mono,
      color: ink,
    });
    drawFooter(p2, 2);

    // Page 3 — Vivid Color Bar Chart + Syntax Snippet
    const p3 = doc.addPage([width, height]);
    p3.drawRectangle({ x: 0, y: 0, width, height, color: rgb(1, 1, 1) });
    p3.drawText('03  /  COLOR CHARTS & SYNTAX', {
      x: margin,
      y: height - 66,
      size: 10,
      font: bold,
      color: accentTeal,
    });
    p3.drawText('Hue-Preserving Chart Test', {
      x: margin,
      y: height - 98,
      size: 24,
      font: bold,
      color: ink,
    });
    p3.drawText('Compare Classic Invert vs. Preserve Color Hues: blue, teal, amber, coral, and violet keep their meaning.', {
      x: margin,
      y: height - 128,
      size: 10.5,
      font: regular,
      color: slate,
    });

    const chartX = margin + 26;
    const chartY = height - 420;
    const chartW = contentWidth - 40;
    const chartH = 220;

    for (let step = 0; step <= 4; step++) {
      const gy = chartY + (chartH / 4) * step;
      p3.drawLine({
        start: { x: chartX, y: gy },
        end: { x: chartX + chartW, y: gy },
        thickness: 0.75,
        color: border,
        dashArray: step === 0 ? undefined : [3, 3],
        lineCap: LineCapStyle.Butt,
      });
      p3.drawText(`${step * 25}%`, {
        x: margin - 4,
        y: gy - 3,
        size: 8.5,
        font: regular,
        color: slate,
      });
    }

    const bars = [
      { label: 'Focus', value: 0.88, color: accentBlue },
      { label: 'Battery', value: 0.76, color: accentTeal },
      { label: 'Warmth', value: 0.64, color: accentAmber },
      { label: 'Alerts', value: 0.52, color: accentCoral },
      { label: 'Accent', value: 0.92, color: accentViolet },
    ];
    const slotW = chartW / bars.length;
    const barW = slotW * 0.58;
    bars.forEach((bar, i) => {
      const bx = chartX + i * slotW + (slotW - barW) / 2;
      const bh = chartH * bar.value;
      p3.drawRectangle({ x: bx, y: chartY, width: barW, height: bh, color: bar.color });
      p3.drawText(`${Math.round(bar.value * 100)}%`, {
        x: bx + barW / 2 - 12,
        y: chartY + bh + 8,
        size: 9.5,
        font: bold,
        color: ink,
      });
      p3.drawText(bar.label, {
        x: bx + barW / 2 - 16,
        y: chartY - 18,
        size: 9.5,
        font: bold,
        color: slate,
      });
    });

    p3.drawText('Syntax Color Sample', {
      x: margin,
      y: height - 486,
      size: 16,
      font: bold,
      color: ink,
    });
    p3.drawRectangle({
      x: margin,
      y: 112,
      width: contentWidth,
      height: 170,
      color: surface,
      borderColor: border,
      borderWidth: 1,
    });
    const codeLines: Array<{ text: string; color: ReturnType<typeof rgb> }> = [
      { text: '// Transform one RGBA pixel into an eye-friendly dark ramp', color: slate },
      { text: 'const theme = { bg: "#121417", fg: "#e8eaed", preserveHue: true };', color: accentBlue },
      { text: 'const flippedLightness = 1 - rgbToHsl(r, g, b).l;', color: accentViolet },
      { text: 'const oledSaving = (powerBefore - powerAfter) / powerBefore;', color: accentTeal },
      { text: 'if (contrastRatio >= 7.0) return "WCAG AAA Ready";', color: accentAmber },
      { text: 'export { transformImageData, parsePageRange };', color: accentCoral },
    ];
    codeLines.forEach((line, i) => {
      p3.drawText(line.text, {
        x: margin + 18,
        y: 250 - i * 23,
        size: 10.5,
        font: mono,
        color: line.color,
      });
    });
    drawFooter(p3, 3);

    const bytes = await doc.save();
    return new Uint8Array(bytes);
  } catch (err) {
    throw classifyError(err);
  }
}
