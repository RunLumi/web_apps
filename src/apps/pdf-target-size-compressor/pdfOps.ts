import {
  applyGrayscaleToRgba,
  buildCompressionSummary,
  chooseNextCompressionStep,
  computeCanvasDimensions,
  DEFAULT_SAMPLE_FILENAME,
  estimatePdfTargetPlan,
  MAX_PAGES_PROCESS,
  MAX_PDF_BYTES,
  type AttemptCandidate,
  type ColorMode,
  type CompressionAttemptLog,
  type CompressionStep,
  type CompressionSummary,
  type DpiStep,
  type FeasibilityLevel,
} from './compressPdf';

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
  firstPageThumbUrl: string;
};

export type CachedRenderedPage = {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  widthPx: number;
  heightPx: number;
  colorPixels: Uint8ClampedArray;
  grayPixels: Uint8ClampedArray | null;
};

export type CompressedPagePreview = {
  pageNumber: number;
  widthPx: number;
  heightPx: number;
  encodedBytes: number;
  compressedDataUrl: string;
  originalDataUrl: string;
};

export type CompressionProgress = {
  attempt: number;
  maxAttempts: number;
  step: CompressionStep;
  phaseLabel: 'rendering' | 'encoding' | 'building';
  donePages: number;
  totalPages: number;
  latestAttempt?: CompressionAttemptLog;
  completedAttempts: CompressionAttemptLog[];
};

export type CompressionResult = {
  bytes: Uint8Array<ArrayBuffer>;
  summary: CompressionSummary;
  previews: CompressedPagePreview[];
  stopReason: 'hit-target' | 'floor-reached' | 'max-attempts';
  feasibility: FeasibilityLevel;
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
      // Leave unset if worker URL cannot be resolved in the current environment.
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
  if (name === 'PasswordException' || msg.includes('password') || msg.includes('encrypted')) {
    return new PdfOperationError('encrypted', msg);
  }
  return new PdfOperationError('corrupt', msg);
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

function uint8ToDataUrl(bytes: Uint8Array, mime: string): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    let chunk = '';
    for (let j = 0; j < slice.length; j += 1) {
      chunk += String.fromCharCode(slice[j]);
    }
    binary += chunk;
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

function encodePixelsToJpeg(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  quality: number,
): Uint8Array<ArrayBuffer> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new PdfOperationError('canvas');
  }
  const safeData = new Uint8ClampedArray(pixels);
  ctx.putImageData(new ImageData(safeData, width, height), 0, 0);
  const clampedQ = Math.max(0.15, Math.min(0.96, quality));
  const dataUrl = canvas.toDataURL('image/jpeg', clampedQ);
  canvas.width = 0;
  canvas.height = 0;
  return dataUrlToUint8Array(dataUrl);
}

export async function inspectPdfMetadata(bytes: Uint8Array): Promise<PdfDocumentSummary> {
  assertValidPdfHeader(bytes);
  const pdfjs = await loadPdfJs();
  const safeBytes = new Uint8Array(bytes);
  const docState: { task: ReturnType<typeof pdfjs.getDocument> | null } = { task: null };

  try {
    const task = pdfjs.getDocument({
      data: safeBytes,
      useSystemFonts: true,
    });
    docState.task = task;
    const doc = await task.promise;
    if (doc.numPages <= 0) {
      throw new PdfOperationError('corrupt');
    }
    if (doc.numPages > MAX_PAGES_PROCESS) {
      throw new PdfOperationError('tooManyPages');
    }

    const firstPage = await doc.getPage(1);
    const vp = firstPage.getViewport({ scale: 1 });
    const thumbScale = Math.min(0.5, 220 / Math.max(1, vp.width));
    const thumbVp = firstPage.getViewport({ scale: thumbScale });

    let firstPageThumbUrl = '';
    try {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(thumbVp.width));
      canvas.height = Math.max(1, Math.round(thumbVp.height));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await firstPage.render({
          canvasContext: ctx,
          canvas,
          viewport: thumbVp,
        }).promise;
        firstPageThumbUrl = canvas.toDataURL('image/jpeg', 0.78);
      }
      canvas.width = 0;
      canvas.height = 0;
    } catch {
      firstPageThumbUrl = '';
    } finally {
      firstPage.cleanup();
    }

    return {
      pageCount: doc.numPages,
      widthPt: Math.max(1, vp.width),
      heightPt: Math.max(1, vp.height),
      firstPageThumbUrl,
    };
  } catch (err) {
    throw classifyPdfJsError(err);
  } finally {
    if (docState.task) {
      await docState.task.destroy().catch(() => {});
    }
  }
}

async function renderPagesAtDpi(
  doc: Awaited<ReturnType<Awaited<ReturnType<typeof loadPdfJs>>['getDocument']>['promise']>,
  pageNumbers: readonly number[],
  dpi: DpiStep,
  onPageDone: (done: number, total: number) => void,
): Promise<CachedRenderedPage[]> {
  const results: CachedRenderedPage[] = [];
  for (let i = 0; i < pageNumbers.length; i += 1) {
    const pageNumber = pageNumbers[i];
    const page = await doc.getPage(pageNumber);
    const baseVp = page.getViewport({ scale: 1 });
    const dims = computeCanvasDimensions(baseVp.width, baseVp.height, dpi);
    const viewport = page.getViewport({ scale: dims.scale });

    const canvas = document.createElement('canvas');
    canvas.width = dims.widthPx;
    canvas.height = dims.heightPx;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      page.cleanup();
      throw new PdfOperationError('canvas');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      canvas,
      viewport,
    }).promise;

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    results.push({
      pageNumber,
      widthPt: Math.max(1, baseVp.width),
      heightPt: Math.max(1, baseVp.height),
      widthPx: canvas.width,
      heightPx: canvas.height,
      colorPixels: new Uint8ClampedArray(imageData.data),
      grayPixels: null,
    });

    page.cleanup();
    canvas.width = 0;
    canvas.height = 0;
    onPageDone(i + 1, pageNumbers.length);
  }
  return results;
}

async function buildOriginalPreviewUrls(
  doc: Awaited<ReturnType<Awaited<ReturnType<typeof loadPdfJs>>['getDocument']>['promise']>,
  pageNumbers: readonly number[],
): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  for (const pageNumber of pageNumbers) {
    const page = await doc.getPage(pageNumber);
    const baseVp = page.getViewport({ scale: 1 });
    const scale = Math.min(1.4, 900 / Math.max(1, baseVp.width));
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, canvas, viewport: vp }).promise;
      map.set(pageNumber, canvas.toDataURL('image/jpeg', 0.88));
    }
    page.cleanup();
    canvas.width = 0;
    canvas.height = 0;
  }
  return map;
}

type BuiltAttemptArtifact = {
  pdfBytes: Uint8Array<ArrayBuffer>;
  pageEncodings: {
    pageNumber: number;
    widthPt: number;
    heightPt: number;
    widthPx: number;
    heightPx: number;
    encodedBytes: number;
    jpegBytes: Uint8Array<ArrayBuffer>;
  }[];
};

export async function compressPdfToTargetSize(options: {
  sourceBytes: Uint8Array;
  pageNumbers: readonly number[];
  targetBytes: number;
  colorMode: ColorMode;
  minQuality: number;
  allowGrayscaleFallback: boolean;
  outputTitle: string;
  onProgress?: (progress: CompressionProgress) => void;
}): Promise<CompressionResult> {
  assertValidPdfHeader(options.sourceBytes);
  if (options.pageNumbers.length === 0) {
    throw new PdfOperationError('empty');
  }

  const [pdfjs, pdfLib] = await Promise.all([loadPdfJs(), import('pdf-lib')]);
  const { PDFDocument } = pdfLib;

  const plan = estimatePdfTargetPlan({
    originalBytes: options.sourceBytes.byteLength,
    targetBytes: options.targetBytes,
    pageCount: options.pageNumbers.length,
    colorMode: options.colorMode,
    minQuality: options.minQuality,
    allowGrayscaleFallback: options.allowGrayscaleFallback,
  });

  const safeBytes = new Uint8Array(options.sourceBytes);
  const docState: { task: ReturnType<typeof pdfjs.getDocument> | null } = { task: null };
  const dpiCache = new Map<DpiStep, CachedRenderedPage[]>();

  try {
    const task = pdfjs.getDocument({
      data: safeBytes,
      useSystemFonts: true,
    });
    docState.task = task;
    const doc = await task.promise;

    const validPages = options.pageNumbers.filter((n) => n >= 1 && n <= doc.numPages);
    if (validPages.length === 0) {
      throw new PdfOperationError('empty');
    }

    let searchState = plan.initialState;
    const rawAttempts: AttemptCandidate[] = [];
    const artifactsByAttempt = new Map<number, BuiltAttemptArtifact>();
    const progressLog: CompressionAttemptLog[] = [];
    let stopReason: 'hit-target' | 'floor-reached' | 'max-attempts' = 'floor-reached';

    while (true) {
      const step = searchState.current;
      const attemptNum = searchState.attempt + 1;

      // Render pages for this DPI only once; cache for subsequent binary-search quality probes.
      let cached = dpiCache.get(step.dpi);
      if (!cached) {
        options.onProgress?.({
          attempt: attemptNum,
          maxAttempts: searchState.maxAttempts,
          step,
          phaseLabel: 'rendering',
          donePages: 0,
          totalPages: validPages.length,
          completedAttempts: [...progressLog],
        });
        cached = await renderPagesAtDpi(doc, validPages, step.dpi, (done, total) => {
          options.onProgress?.({
            attempt: attemptNum,
            maxAttempts: searchState.maxAttempts,
            step,
            phaseLabel: 'rendering',
            donePages: done,
            totalPages: total,
            completedAttempts: [...progressLog],
          });
        });
        dpiCache.set(step.dpi, cached);
      }

      const outDoc = await PDFDocument.create();
      outDoc.setTitle(options.outputTitle);
      outDoc.setCreator('Lumi Web Apps — PDF Target Size Compressor');
      outDoc.setProducer('pdf-lib (local in-browser)');

      const pageEncodings: BuiltAttemptArtifact['pageEncodings'] = [];
      for (let i = 0; i < cached.length; i += 1) {
        const pageData = cached[i];
        let sourcePixels = pageData.colorPixels;
        if (step.grayscale) {
          if (!pageData.grayPixels) {
            pageData.grayPixels = applyGrayscaleToRgba(pageData.colorPixels);
          }
          sourcePixels = pageData.grayPixels;
        }

        const jpegBytes = encodePixelsToJpeg(
          sourcePixels,
          pageData.widthPx,
          pageData.heightPx,
          step.quality,
        );
        const embedded = await outDoc.embedJpg(new Uint8Array(jpegBytes));
        const pdfPage = outDoc.addPage([pageData.widthPt, pageData.heightPt]);
        pdfPage.drawImage(embedded, {
          x: 0,
          y: 0,
          width: pageData.widthPt,
          height: pageData.heightPt,
        });

        pageEncodings.push({
          pageNumber: pageData.pageNumber,
          widthPt: pageData.widthPt,
          heightPt: pageData.heightPt,
          widthPx: pageData.widthPx,
          heightPx: pageData.heightPx,
          encodedBytes: jpegBytes.byteLength,
          jpegBytes,
        });

        options.onProgress?.({
          attempt: attemptNum,
          maxAttempts: searchState.maxAttempts,
          step,
          phaseLabel: 'encoding',
          donePages: i + 1,
          totalPages: cached.length,
          completedAttempts: [...progressLog],
        });
      }

      options.onProgress?.({
        attempt: attemptNum,
        maxAttempts: searchState.maxAttempts,
        step,
        phaseLabel: 'building',
        donePages: cached.length,
        totalPages: cached.length,
        completedAttempts: [...progressLog],
      });

      const saved = await outDoc.save();
      const pdfBytes = new Uint8Array(saved);

      const candidate: AttemptCandidate = {
        attempt: attemptNum,
        dpi: step.dpi,
        quality: step.quality,
        grayscale: step.grayscale,
        outputBytes: pdfBytes.byteLength,
        phase: step.phase,
      };
      rawAttempts.push(candidate);
      artifactsByAttempt.set(attemptNum, { pdfBytes, pageEncodings });

      const logEntry: CompressionAttemptLog = {
        attempt: attemptNum,
        dpi: step.dpi,
        quality: step.quality,
        grayscale: step.grayscale,
        outputBytes: pdfBytes.byteLength,
        withinTarget: pdfBytes.byteLength <= options.targetBytes,
        deltaFromTarget: options.targetBytes - pdfBytes.byteLength,
        phase: step.phase,
        selected: false,
      };
      progressLog.push(logEntry);

      const decision = chooseNextCompressionStep(searchState, pdfBytes.byteLength);
      searchState = decision.nextState;

      options.onProgress?.({
        attempt: attemptNum,
        maxAttempts: searchState.maxAttempts,
        step,
        phaseLabel: 'building',
        donePages: cached.length,
        totalPages: cached.length,
        latestAttempt: logEntry,
        completedAttempts: [...progressLog],
      });

      if (decision.done) {
        stopReason = decision.reason === 'continue' ? 'floor-reached' : decision.reason;
        break;
      }
    }

    const selectedAttempt = searchState.bestUnderTarget ?? searchState.bestSmallest ?? rawAttempts[0];
    const selectedArtifact = artifactsByAttempt.get(selectedAttempt.attempt);
    if (!selectedArtifact) {
      throw new PdfOperationError('export');
    }

    // Build side-by-side preview URLs (original vs compressed).
    const originalUrls = await buildOriginalPreviewUrls(doc, validPages);
    const previews: CompressedPagePreview[] = selectedArtifact.pageEncodings.map((enc) => ({
      pageNumber: enc.pageNumber,
      widthPx: enc.widthPx,
      heightPx: enc.heightPx,
      encodedBytes: enc.encodedBytes,
      compressedDataUrl: uint8ToDataUrl(enc.jpegBytes, 'image/jpeg'),
      originalDataUrl: originalUrls.get(enc.pageNumber) ?? '',
    }));

    const summary = buildCompressionSummary({
      originalBytes: options.sourceBytes.byteLength,
      targetBytes: options.targetBytes,
      selectedAttempt,
      rawAttempts,
      pageEncodings: selectedArtifact.pageEncodings.map((e) => ({
        pageNumber: e.pageNumber,
        widthPt: e.widthPt,
        heightPt: e.heightPt,
        widthPx: e.widthPx,
        heightPx: e.heightPx,
        encodedBytes: e.encodedBytes,
      })),
    });

    return {
      bytes: selectedArtifact.pdfBytes,
      summary,
      previews,
      stopReason,
      feasibility: plan.feasibility,
    };
  } catch (err) {
    throw classifyPdfJsError(err);
  } finally {
    dpiCache.clear();
    if (docState.task) {
      await docState.task.destroy().catch(() => {});
    }
  }
}

/**
 * Generates crisp procedural photography/graphic canvases embedded as PNG/JPEG
 * inside the 4-page sample PDF so the file starts legitimately heavy (~1.8–2.6 MB)
 * and clearly showcases adaptive target-size compression down to 1 MB / 500 KB / 250 KB.
 */
function renderSampleArtwork(variant: number, w: number, h: number): Uint8Array<ArrayBuffer> | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (variant === 0) {
    // Rich coastal sunset gradient + layered mountains + water shimmer
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0f2851');
    sky.addColorStop(0.32, '#2d4b8c');
    sky.addColorStop(0.62, '#c85566');
    sky.addColorStop(0.82, '#f59e56');
    sky.addColorStop(1, '#ffe299');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const sun = ctx.createRadialGradient(w * 0.65, h * 0.56, 12, w * 0.65, h * 0.56, w * 0.28);
    sun.addColorStop(0, 'rgba(255, 250, 224, 0.98)');
    sun.addColorStop(0.3, 'rgba(255, 200, 110, 0.65)');
    sun.addColorStop(1, 'rgba(255, 140, 90, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    // Layered ridges
    const ridges = [
      { y: 0.62, amp: 90, freq: 0.006, color: '#2b3158' },
      { y: 0.70, amp: 65, freq: 0.009, color: '#1b2646' },
      { y: 0.78, amp: 45, freq: 0.012, color: '#111b33' },
    ];
    for (const r of ridges) {
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 6) {
        const y =
          h * r.y -
          Math.sin(x * r.freq + r.y * 12) * r.amp -
          Math.cos(x * r.freq * 2.3) * (r.amp * 0.35);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = r.color;
      ctx.fill();
    }

    // Water band
    const sea = ctx.createLinearGradient(0, h * 0.80, 0, h);
    sea.addColorStop(0, '#1e355f');
    sea.addColorStop(1, '#0b1830');
    ctx.fillStyle = sea;
    ctx.fillRect(0, h * 0.82, w, h * 0.18);
    for (let i = 0; i < 65; i += 1) {
      const rx = w * (0.42 + ((i * 37) % 100) / 220);
      const ry = h * (0.83 + (i % 15) * 0.011);
      ctx.fillStyle = `rgba(255, 224, 150, ${0.14 + (i % 5) * 0.08})`;
      ctx.fillRect(rx, ry, 26 + (i % 7) * 14, 2.5);
    }
  } else if (variant === 1) {
    // High-density colorful analytics mosaic & gradient bands
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#eef5ff');
    bg.addColorStop(1, '#f8f0ff');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const cols = 16;
    const rows = 10;
    const cw = w / cols;
    const ch = h / rows;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const hue = (c * 19 + r * 28) % 360;
        const sat = 65 + ((r * c) % 25);
        const light = 42 + ((r + c) % 3) * 11;
        ctx.fillStyle = `hsl(${hue}, ${sat}%, ${light}%)`;
        ctx.beginPath();
        ctx.arc(c * cw + cw * 0.5, r * ch + ch * 0.5, Math.min(cw, ch) * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 12; i += 1) {
      ctx.beginPath();
      ctx.moveTo(0, (i / 12) * h);
      ctx.lineTo(w, (i / 12) * h);
      ctx.stroke();
    }
  } else if (variant === 2) {
    // Architectural blueprint & gradient elevation study
    const bp = ctx.createRadialGradient(w * 0.5, h * 0.45, 50, w * 0.5, h * 0.5, w * 0.72);
    bp.addColorStop(0, '#1e4e8c');
    bp.addColorStop(1, '#0c2345');
    ctx.fillStyle = bp;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(180, 220, 255, 0.22)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Concentric technical arcs + blocks
    ctx.strokeStyle = 'rgba(220, 240, 255, 0.85)';
    ctx.lineWidth = 3;
    for (let k = 1; k <= 5; k += 1) {
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, k * 58, 0, Math.PI * 1.65);
      ctx.stroke();
    }
    for (let b = 0; b < 8; b += 1) {
      const bx = 90 + b * 110;
      const bh = 120 + ((b * 73) % 210);
      ctx.fillStyle = `rgba(92, 184, 255, ${0.22 + (b % 3) * 0.1})`;
      ctx.fillRect(bx, h - 80 - bh, 76, bh);
      ctx.strokeStyle = '#d6edff';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, h - 80 - bh, 76, bh);
    }
  } else {
    // Warm botanical/editorial textured color photo simulation
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#0f5c4d');
    g.addColorStop(0.5, '#1b8a6b');
    g.addColorStop(1, '#d9a441');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 42; i += 1) {
      const cx = ((i * 193) % w);
      const cy = ((i * 131) % h);
      const rad = 45 + (i % 6) * 28;
      const blob = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
      const warm = i % 2 === 0;
      blob.addColorStop(0, warm ? 'rgba(255, 214, 102, 0.58)' : 'rgba(120, 232, 198, 0.45)');
      blob.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = blob;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle photographic grain so JPEG quality/DPI differences produce realistic file-size curves!
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  let seed = 1337 + variant * 919;
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const n = ((seed >>> 24) - 128) * 0.14;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);

  // High-quality JPEG (0.95) gives a realistic ~450–650 KB per artwork image -> ~2.0 MB 4-page PDF.
  const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
  canvas.width = 0;
  canvas.height = 0;
  return dataUrlToUint8Array(dataUrl);
}

/**
 * Built-in 4-page heavy sample PDF (~1.8–2.5 MB) with rich color gradients,
 * charts, blueprint graphics, and textured photography-style artwork so users
 * can test compressing to 1 MB, 500 KB, or 250 KB in one click.
 */
export async function generateSamplePdfBytes(): Promise<{
  bytes: Uint8Array<ArrayBuffer>;
  filename: string;
}> {
  const { LineCapStyle, PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  doc.setTitle('Lumi Heavy 4-Page Portfolio Sample');
  doc.setAuthor('Lumi Web Apps');
  doc.setSubject('4-page sample PDF for target-size compression benchmarks');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageW = 595.28;
  const pageH = 841.89;
  const margin = 40;
  const navy = rgb(0.06, 0.14, 0.26);
  const blue = rgb(0.11, 0.36, 0.84);
  const slate = rgb(0.32, 0.39, 0.48);
  const emerald = rgb(0.07, 0.56, 0.39);
  const coral = rgb(0.84, 0.24, 0.22);
  const amber = rgb(0.91, 0.61, 0.10);

  const pagesMeta = [
    {
      kicker: 'PAGE 1 OF 4  |  EXECUTIVE COVER',
      title: 'Annual Visual Field Report',
      subtitle: 'High-resolution hero cover image, color gradients, and crisp executive typography.',
      caption: 'Figure 1.1 — Coastal horizon gradient with atmospheric grain (tests smooth gradient banding at low JPEG quality).',
    },
    {
      kicker: 'PAGE 2 OF 4  |  COLOR ANALYTICS',
      title: 'Regional Market Distribution',
      subtitle: 'Dense multi-hue mosaic artwork paired with structured comparative bar metrics.',
      caption: 'Figure 2.1 — High-frequency color circle matrix (tests chroma subsampling and DPI scaling efficiency).',
    },
    {
      kicker: 'PAGE 3 OF 4  |  TECHNICAL SCHEMATIC',
      title: 'System Elevation Blueprint',
      subtitle: 'Fine grid lines, radial arcs, and dashed callouts to verify legibility after compression.',
      caption: 'Figure 3.1 — Blueprint wireframe elevation (watch crispness of thin lines across 200 → 120 → 96 DPI).',
    },
    {
      kicker: 'PAGE 4 OF 4  |  EDITORIAL SUMMARY',
      title: 'Field Notes & Readiness Checklist',
      subtitle: 'Textured editorial panel with fine-print readability targets for portal and email uploads.',
      caption: 'Figure 4.1 — Warm organic gradient texture (compare Color vs. Grayscale ink-saver compression).',
    },
  ];

  for (let idx = 0; idx < 4; idx += 1) {
    const info = pagesMeta[idx];
    const page = doc.addPage([pageW, pageH]);

    // Header banner
    page.drawRectangle({ x: 0, y: pageH - 118, width: pageW, height: 118, color: navy });
    page.drawRectangle({
      x: 0,
      y: pageH - 124,
      width: pageW,
      height: 6,
      color: idx % 2 === 0 ? blue : emerald,
    });
    page.drawText(info.kicker, {
      x: margin,
      y: pageH - 42,
      size: 9,
      font: fontBold,
      color: rgb(0.68, 0.82, 0.98),
    });
    page.drawText(info.title, {
      x: margin,
      y: pageH - 74,
      size: 23,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    page.drawText(info.subtitle, {
      x: margin,
      y: pageH - 98,
      size: 10.5,
      font: fontRegular,
      color: rgb(0.84, 0.90, 0.97),
      maxWidth: pageW - margin * 2,
    });

    // Embedded heavy canvas artwork
    const artW = 1360;
    const artH = 820;
    const artX = margin;
    const artY = pageH - 462;
    const drawW = pageW - margin * 2;
    const drawH = 310;

    const artBytes = renderSampleArtwork(idx, artW, artH);
    if (artBytes) {
      const embedded = await doc.embedJpg(new Uint8Array(artBytes));
      page.drawImage(embedded, { x: artX, y: artY, width: drawW, height: drawH });
    } else {
      page.drawRectangle({ x: artX, y: artY, width: drawW, height: drawH, color: blue });
    }
    page.drawRectangle({
      x: artX,
      y: artY,
      width: drawW,
      height: drawH,
      borderColor: rgb(0.75, 0.82, 0.92),
      borderWidth: 1,
    });

    page.drawText(info.caption, {
      x: margin,
      y: artY - 18,
      size: 8.8,
      font: fontRegular,
      color: slate,
      maxWidth: drawW,
    });

    // Page-specific structured vector section below image
    const boxY = 104;
    const boxH = 232;
    page.drawRectangle({
      x: margin,
      y: boxY,
      width: drawW,
      height: boxH,
      color: rgb(0.97, 0.98, 1),
      borderColor: rgb(0.80, 0.86, 0.94),
      borderWidth: 1,
      borderDashArray: idx === 2 ? [6, 3] : undefined,
      borderLineCap: LineCapStyle.Butt,
    });

    if (idx === 1) {
      page.drawText('QUARTERLY PERFORMANCE BY REGION (USD MILLIONS)', {
        x: margin + 18,
        y: boxY + boxH - 28,
        size: 10.5,
        font: fontBold,
        color: navy,
      });
      const bars = [
        { label: 'North', val: 4.8, color: blue },
        { label: 'Europe', val: 3.9, color: emerald },
        { label: 'APAC', val: 5.2, color: amber },
        { label: 'LatAm', val: 2.7, color: coral },
      ];
      bars.forEach((b, bi) => {
        const bx = margin + 40 + bi * 116;
        const bh = b.val * 26;
        page.drawRectangle({ x: bx, y: boxY + 42, width: 62, height: bh, color: b.color });
        page.drawText(`$${b.val.toFixed(1)}M`, {
          x: bx + 10,
          y: boxY + 48 + bh,
          size: 9.5,
          font: fontBold,
          color: navy,
        });
        page.drawText(b.label, {
          x: bx + 14,
          y: boxY + 22,
          size: 9.5,
          font: fontRegular,
          color: slate,
        });
      });
    } else {
      page.drawText(
        idx === 0
          ? 'TARGET COMPRESSION BENCHMARK CHECKLIST'
          : idx === 2
            ? 'READABILITY & LINE-WEIGHT INSPECTION'
            : 'RECOMMENDED UPLOAD BUDGETS',
        {
          x: margin + 18,
          y: boxY + boxH - 30,
          size: 11,
          font: fontBold,
          color: navy,
        },
      );

      const lines =
        idx === 0
          ? [
              '1. Click "1 MB" to keep crisp 144-160 DPI color fidelity for email decks and client reviews.',
              '2. Click "500 KB" to watch adaptive binary search balance DPI steps and JPEG quality.',
              '3. Click "250 KB" or enable Grayscale mode for strict visa, HR, and government portals.',
              '4. Every pixel is processed locally in your browser — zero uploads leave this device.',
            ]
          : idx === 2
            ? [
                'Fine line target: verify dashed borders, axis ticks, and labels stay clearly legible.',
                'Binary search probes midpoint JPEG quality within each DPI rung before stepping down.',
                'Original PDF page dimensions in points (595 x 842 pt / A4) are preserved verbatim.',
                'Compare any page side-by-side in the visual quality inspector after compressing.',
              ]
            : [
                '250 KB  —  Strict job portals, ID uploads, and scholarship applications.',
                '500 KB  —  University admissions, bank statements, and insurance claims.',
                '1 MB    —  Standard web forms, invoicing systems, and mobile attachments.',
                '2 MB+   —  Slide decks, portfolios, and print-ready handouts with photos.',
              ];

      lines.forEach((line, li) => {
        const ly = boxY + boxH - 64 - li * 36;
        page.drawCircle({
          x: margin + 26,
          y: ly + 3,
          size: 4,
          color: idx === 3 ? emerald : blue,
        });
        page.drawText(line, {
          x: margin + 40,
          y: ly,
          size: 10,
          font: fontRegular,
          color: rgb(0.14, 0.19, 0.27),
          maxWidth: drawW - 60,
        });
        if (li < lines.length - 1) {
          page.drawLine({
            start: { x: margin + 18, y: ly - 15 },
            end: { x: margin + drawW - 18, y: ly - 15 },
            thickness: 0.6,
            color: rgb(0.84, 0.88, 0.94),
            dashArray: [3, 3],
            lineCap: LineCapStyle.Butt,
          });
        }
      });
    }

    // Footer
    page.drawText(`Lumi PDF Target Size Compressor Sample  |  Page ${idx + 1} of 4  |  A4 (595 × 842 pt)`, {
      x: margin,
      y: 44,
      size: 8.5,
      font: fontRegular,
      color: slate,
    });
  }

  const saved = await doc.save();
  return {
    bytes: new Uint8Array(saved),
    filename: DEFAULT_SAMPLE_FILENAME,
  };
}
