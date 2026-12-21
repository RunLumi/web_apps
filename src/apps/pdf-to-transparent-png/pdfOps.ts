import {
  buildStoredZip,
  clamp,
  computeRenderScale,
  processPagePixels,
  sanitizePngFilename,
  type DpiOption,
  type ExtractOptions,
  type ProcessedPageResult,
  type ZipEntry,
} from './transparentPng';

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
  transparentCanvas: boolean;
  imageData: ImageData;
}

export interface ExportPngResult {
  bytes: Uint8Array;
  filename: string;
  processed: ProcessedPageResult;
}

export interface ExportZipResult {
  bytes: Uint8Array;
  fileCount: number;
  totalBytes: number;
  avgTransparentShare: number;
}

export const SAMPLE_PDF_FILENAME: string = 'stamp-signature-blueprint-sample.pdf';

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
  // Always clone bytes before transferring to the PDF.js worker so source remains intact.
  const cloned = new Uint8Array(sourceBytes);
  return pdfjsLib.getDocument({
    data: cloned,
    useSystemFonts: true,
  });
}

export async function inspectPdfBytes(sourceBytes: Uint8Array): Promise<LoadedPdfSummary> {
  const holder: {
    task: Awaited<ReturnType<typeof openPdfTask>> | null;
    doc: PdfjsDocumentProxy | null;
  } = { task: null, doc: null };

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
  transparentCanvas: boolean,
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

  if (transparentCanvas) {
    ctx.clearRect(0, 0, widthPx, heightPx);
    try {
      const renderTask = page.render({
        canvas,
        canvasContext: ctx,
        viewport,
        background: 'rgba(0,0,0,0)',
      });
      await renderTask.promise;
    } catch {
      ctx.clearRect(0, 0, widthPx, heightPx);
      const fallbackTask = page.render({
        canvas,
        canvasContext: ctx,
        viewport,
      });
      await fallbackTask.promise;
    }
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, widthPx, heightPx);
    const renderTask = page.render({
      canvas,
      canvasContext: ctx,
      viewport,
      background: '#ffffff',
    });
    await renderTask.promise;
  }

  const imageData = ctx.getImageData(0, 0, widthPx, heightPx);
  return {
    pageNumber,
    widthPt: baseViewport.width,
    heightPt: baseViewport.height,
    widthPx,
    heightPx,
    transparentCanvas,
    imageData,
  };
}

/**
 * Renders a single PDF page at a preview-friendly resolution (max ~1080px) so live
 * tolerance, feather, recolor, and auto-trim updates stay instantaneous.
 */
export async function renderPreviewPage(
  sourceBytes: Uint8Array,
  pageNumber: number,
  transparentCanvas: boolean,
  maxDimensionPx = 1080,
): Promise<RenderedPageBuffer> {
  const holder: {
    task: Awaited<ReturnType<typeof openPdfTask>> | null;
    doc: PdfjsDocumentProxy | null;
  } = { task: null, doc: null };

  try {
    holder.task = await openPdfTask(sourceBytes);
    holder.doc = await holder.task.promise;
    const clampedPage = Math.max(1, Math.min(holder.doc.numPages, Math.floor(pageNumber)));
    const page = await holder.doc.getPage(clampedPage);
    const baseViewport = page.getViewport({ scale: 1 });
    const longest = Math.max(baseViewport.width, baseViewport.height, 1);
    const scale = clamp(maxDimensionPx / longest, 0.5, 2.5);
    return await renderProxyPageToImageData(holder.doc, clampedPage, scale, transparentCanvas);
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

function rgbaBufferToPngBytes(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new PdfOpsError('canvas', 'Canvas 2D context is unavailable.'));
      return;
    }
    const copy = new Uint8ClampedArray(pixels);
    const imageData = new ImageData(copy, width, height);
    ctx.putImageData(imageData, 0, 0);

    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new PdfOpsError('canvas', 'Failed to encode transparent PNG.'));
          return;
        }
        const buffer = await blob.arrayBuffer();
        resolve(new Uint8Array(buffer));
      },
      'image/png',
    );
  });
}

export async function exportSinglePagePng(
  sourceBytes: Uint8Array,
  sourceFilename: string,
  pageNumber: number,
  totalPages: number,
  dpi: DpiOption,
  options: ExtractOptions,
): Promise<ExportPngResult> {
  const holder: {
    task: Awaited<ReturnType<typeof openPdfTask>> | null;
    doc: PdfjsDocumentProxy | null;
  } = { task: null, doc: null };

  try {
    holder.task = await openPdfTask(sourceBytes);
    holder.doc = await holder.task.promise;
    const clampedPage = Math.max(1, Math.min(holder.doc.numPages, Math.floor(pageNumber)));
    const page = await holder.doc.getPage(clampedPage);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = computeRenderScale(dpi, baseViewport.width, baseViewport.height);
    const rendered = await renderProxyPageToImageData(
      holder.doc,
      clampedPage,
      scale,
      options.mode === 'native',
    );

    const processed = processPagePixels(
      rendered.imageData.data,
      rendered.widthPx,
      rendered.heightPx,
      options,
    );
    const pngBytes = await rgbaBufferToPngBytes(
      processed.pixels,
      processed.outputWidth,
      processed.outputHeight,
    );
    const filename = sanitizePngFilename(
      sourceFilename,
      clampedPage,
      totalPages,
      processed.wasTrimmed,
    );

    return { bytes: new Uint8Array(pngBytes), filename, processed };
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

export async function exportPagesAsZip(
  sourceBytes: Uint8Array,
  sourceFilename: string,
  pageNumbers: readonly number[],
  totalPages: number,
  dpi: DpiOption,
  options: ExtractOptions,
  onProgress?: (current: number, total: number, pageNumber: number) => void,
): Promise<ExportZipResult> {
  const holder: {
    task: Awaited<ReturnType<typeof openPdfTask>> | null;
    doc: PdfjsDocumentProxy | null;
  } = { task: null, doc: null };

  try {
    holder.task = await openPdfTask(sourceBytes);
    holder.doc = await holder.task.promise;

    const entries: ZipEntry[] = [];
    const transparentShares: number[] = [];
    const total = pageNumbers.length;

    for (let idx = 0; idx < total; idx++) {
      const pageNum = pageNumbers[idx];
      onProgress?.(idx + 1, total, pageNum);

      const page = await holder.doc.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = computeRenderScale(dpi, baseViewport.width, baseViewport.height);
      const rendered = await renderProxyPageToImageData(
        holder.doc,
        pageNum,
        scale,
        options.mode === 'native',
      );

      const processed = processPagePixels(
        rendered.imageData.data,
        rendered.widthPx,
        rendered.heightPx,
        options,
      );
      const pngBytes = await rgbaBufferToPngBytes(
        processed.pixels,
        processed.outputWidth,
        processed.outputHeight,
      );

      entries.push({
        name: sanitizePngFilename(sourceFilename, pageNum, totalPages, processed.wasTrimmed),
        data: new Uint8Array(pngBytes),
      });
      transparentShares.push(processed.stats.transparentShare);
    }

    const zipBytes = buildStoredZip(entries);
    const avgTransparentShare =
      transparentShares.length > 0
        ? transparentShares.reduce((acc, v) => acc + v, 0) / transparentShares.length
        : 0;

    return {
      bytes: new Uint8Array(zipBytes),
      fileCount: entries.length,
      totalBytes: zipBytes.length,
      avgTransparentShare,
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
 * Generates a crisp 3-page sample PDF showcasing every extraction workflow:
 * - Page 1: Vector Brand Emblem / Official Seal on a transparent canvas (Native + Auto-Trim)
 * - Page 2: Handwritten-style Bezier signature + red rubber stamp on warm ivory paper (Knock Out + Eyedropper)
 * - Page 3: Technical blueprint wireframe icon on a transparent canvas (Ink Recolor + Auto-Trim)
 */
export async function generateSamplePdfBytes(): Promise<Uint8Array> {
  try {
    const { PDFDocument, StandardFonts, rgb, LineCapStyle } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    doc.setTitle('Lumi Transparent PNG Extraction Sample');
    doc.setAuthor('Lumi Web Apps');

    const regular = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const italic = await doc.embedFont(StandardFonts.HelveticaBoldOblique);

    const width = 612;
    const height = 792;
    const cx = width / 2;
    const cy = height / 2;

    const navy = rgb(0.06, 0.14, 0.28);
    const teal = rgb(0.04, 0.56, 0.52);
    const cobalt = rgb(0.11, 0.31, 0.85);
    const amber = rgb(0.84, 0.52, 0.06);
    const crimson = rgb(0.75, 0.13, 0.16);
    const ivoryPaper = rgb(0.98, 0.968, 0.937);

    // =========================================================================
    // Page 1 — Vector Brand Emblem / Official Seal (NO white background rect!)
    // =========================================================================
    const p1 = doc.addPage([width, height]);

    // Outer dashed ring + double concentric borders
    p1.drawCircle({
      x: cx,
      y: cy,
      size: 162,
      borderColor: navy,
      borderWidth: 5,
    });
    p1.drawCircle({
      x: cx,
      y: cy,
      size: 146,
      borderColor: amber,
      borderWidth: 2,
      borderDashArray: [8, 5],
    });
    p1.drawCircle({
      x: cx,
      y: cy,
      size: 118,
      color: navy,
    });

    // Crisp geometric compass star (SVG path centered around emblem)
    p1.drawSvgPath('M 0 -76 L 19 -19 L 76 0 L 19 19 L 0 76 L -19 19 L -76 0 L -19 -19 Z', {
      x: cx,
      y: cy,
      color: amber,
      scale: 0.95,
    });
    p1.drawCircle({
      x: cx,
      y: cy,
      size: 28,
      color: teal,
      borderColor: rgb(1, 1, 1),
      borderWidth: 3,
    });
    p1.drawCircle({
      x: cx,
      y: cy,
      size: 9,
      color: rgb(1, 1, 1),
    });

    // Ribbon banner below emblem
    p1.drawRectangle({
      x: cx - 150,
      y: cy - 196,
      width: 300,
      height: 46,
      color: teal,
      borderColor: navy,
      borderWidth: 3,
    });
    p1.drawText('LUMI ATELIER • EST. 2026', {
      x: cx - 108,
      y: cy - 179,
      size: 15,
      font: bold,
      color: rgb(1, 1, 1),
    });

    // Top seal label
    p1.drawText('CERTIFIED ORIGINAL SEAL', {
      x: cx - 88,
      y: cy + 178,
      size: 13,
      font: bold,
      color: navy,
    });
    p1.drawLine({
      start: { x: cx - 110, y: cy + 170 },
      end: { x: cx + 110, y: cy + 170 },
      thickness: 1.5,
      color: amber,
      lineCap: LineCapStyle.Butt,
    });

    // =========================================================================
    // Page 2 — Handwritten Signature & Rubber Stamp on Solid Warm Ivory Paper
    // =========================================================================
    const p2 = doc.addPage([width, height]);
    // Solid scanned-paper backdrop to demonstrate Knock Out + Eyedropper + Decontaminate
    p2.drawRectangle({
      x: 0,
      y: 0,
      width,
      height,
      color: ivoryPaper,
    });

    // Baseline rule for signature
    const sigBaseY = cy + 36;
    p2.drawLine({
      start: { x: 96, y: sigBaseY },
      end: { x: 400, y: sigBaseY },
      thickness: 1.5,
      color: rgb(0.45, 0.43, 0.39),
      dashArray: [5, 4],
      lineCap: LineCapStyle.Butt,
    });
    p2.drawText('AUTHORIZED SIGNATURE', {
      x: 96,
      y: sigBaseY - 18,
      size: 9.5,
      font: bold,
      color: rgb(0.35, 0.33, 0.3),
    });

    // Flowing fountain-pen Bezier signature strokes
    p2.drawSvgPath(
      'M 102 0 C 118 -64, 146 -84, 152 -24 C 156 12, 174 -48, 198 -42 C 218 -38, 206 4, 232 -16 C 254 -34, 266 -62, 272 -22 C 276 6, 296 -36, 326 -24 C 350 -14, 366 -28, 392 -20',
      {
        x: 0,
        y: sigBaseY + 12,
        borderColor: navy,
        borderWidth: 4.2,
      },
    );
    p2.drawSvgPath(
      'M 118 8 C 190 22, 286 24, 386 6',
      {
        x: 0,
        y: sigBaseY - 2,
        borderColor: cobalt,
        borderWidth: 2.2,
      },
    );

    // Classic red rectangular rubber stamp ("APPROVED")
    const stampX = 330;
    const stampY = cy - 118;
    p2.drawRectangle({
      x: stampX,
      y: stampY,
      width: 196,
      height: 76,
      borderColor: crimson,
      borderWidth: 4,
    });
    p2.drawRectangle({
      x: stampX + 7,
      y: stampY + 7,
      width: 182,
      height: 62,
      borderColor: crimson,
      borderWidth: 1.5,
      borderDashArray: [6, 3],
    });
    p2.drawText('APPROVED', {
      x: stampX + 26,
      y: stampY + 34,
      size: 26,
      font: italic,
      color: crimson,
    });
    p2.drawText('VERIFIED LOCAL COPY • #0842', {
      x: stampX + 24,
      y: stampY + 16,
      size: 8.5,
      font: bold,
      color: crimson,
    });

    // Subtle paper sample note below signature
    p2.drawText('Sample ivory scan background (#faf7f0) — switch to Knock Out mode to extract cleanly.', {
      x: 96,
      y: cy - 164,
      size: 10,
      font: regular,
      color: rgb(0.32, 0.3, 0.27),
    });

    // =========================================================================
    // Page 3 — Technical Blueprint Wireframe Emblem (Transparent Canvas)
    // =========================================================================
    const p3 = doc.addPage([width, height]);

    // Dashed technical crosshair axes
    p3.drawLine({
      start: { x: cx - 180, y: cy },
      end: { x: cx + 180, y: cy },
      thickness: 1.25,
      color: cobalt,
      dashArray: [8, 4, 2, 4],
      lineCap: LineCapStyle.Butt,
    });
    p3.drawLine({
      start: { x: cx, y: cy - 180 },
      end: { x: cx, y: cy + 180 },
      thickness: 1.25,
      color: cobalt,
      dashArray: [8, 4, 2, 4],
      lineCap: LineCapStyle.Butt,
    });

    // Concentric precision wireframe circles
    p3.drawCircle({
      x: cx,
      y: cy,
      size: 138,
      borderColor: cobalt,
      borderWidth: 3.5,
    });
    p3.drawCircle({
      x: cx,
      y: cy,
      size: 108,
      borderColor: teal,
      borderWidth: 1.5,
      borderDashArray: [6, 4],
    });
    p3.drawCircle({
      x: cx,
      y: cy,
      size: 64,
      borderColor: navy,
      borderWidth: 3,
    });
    p3.drawCircle({
      x: cx,
      y: cy,
      size: 24,
      borderColor: cobalt,
      borderWidth: 2.5,
    });

    // 12 radial gear / calibration ticks
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6;
      const r1 = i % 3 === 0 ? 120 : 128;
      const r2 = 152;
      p3.drawLine({
        start: { x: cx + Math.cos(angle) * r1, y: cy + Math.sin(angle) * r1 },
        end: { x: cx + Math.cos(angle) * r2, y: cy + Math.sin(angle) * r2 },
        thickness: i % 3 === 0 ? 4 : 2.5,
        color: navy,
        lineCap: LineCapStyle.Butt,
      });
    }

    // Technical isometric cube outline
    p3.drawSvgPath('M 0 -46 L 40 -23 L 40 23 L 0 46 L -40 23 L -40 -23 Z M 0 0 L 0 46 M 0 0 L 40 -23 M 0 0 L -40 -23', {
      x: cx,
      y: cy,
      borderColor: teal,
      borderWidth: 2.2,
    });

    // Dimension callout line + label
    p3.drawLine({
      start: { x: cx - 138, y: cy - 168 },
      end: { x: cx + 138, y: cy - 168 },
      thickness: 1.25,
      color: navy,
      lineCap: LineCapStyle.Butt,
    });
    p3.drawLine({
      start: { x: cx - 138, y: cy - 178 },
      end: { x: cx - 138, y: cy - 158 },
      thickness: 1.25,
      color: navy,
      lineCap: LineCapStyle.Butt,
    });
    p3.drawLine({
      start: { x: cx + 138, y: cy - 178 },
      end: { x: cx + 138, y: cy - 158 },
      thickness: 1.25,
      color: navy,
      lineCap: LineCapStyle.Butt,
    });
    p3.drawText('DIA 276 PT  •  REV 3.0', {
      x: cx - 64,
      y: cy - 190,
      size: 10.5,
      font: bold,
      color: navy,
    });

    const bytes = await doc.save();
    return new Uint8Array(bytes);
  } catch (err) {
    throw classifyError(err);
  }
}
