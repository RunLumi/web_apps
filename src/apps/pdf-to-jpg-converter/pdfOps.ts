import {
  clampQuality,
  computeRenderDimensions,
  dedupeFilenames,
  DEFAULT_SAMPLE_FILENAME,
  formatJpgFilename,
  MAX_PAGES_PROCESS,
  MAX_PDF_BYTES,
  normalizeHexColor,
  type DpiPreset,
  type RotationDegrees,
} from './pdfToJpg';

export type PdfErrorCode =
  | 'empty'
  | 'tooLarge'
  | 'notPdf'
  | 'encrypted'
  | 'corrupt'
  | 'tooManyPages'
  | 'canvas'
  | 'export'
  | 'cancelled';

export class PdfOperationError extends Error {
  readonly code: PdfErrorCode;
  constructor(code: PdfErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfOperationError';
    this.code = code;
  }
}

export type PdfPageInfo = {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  rotation: number;
};

export type PdfDocumentSummary = {
  pageCount: number;
  pages: PdfPageInfo[];
};

export type ConvertedJpgPage = {
  pageNumber: number;
  filename: string;
  widthPx: number;
  heightPx: number;
  rawWidthPx: number;
  rawHeightPx: number;
  effectiveDpi: number;
  capped: boolean;
  bytes: Uint8Array<ArrayBuffer>;
  byteLength: number;
  previewUrl: string;
  thumbDataUrl: string;
};

export type ConvertOptions = {
  sourceFilename: string;
  pageNumbers: readonly number[];
  dpi: DpiPreset;
  quality: number;
  matteHex: string;
  rotation: RotationDegrees;
  filenameTemplate: string;
  shouldCancel?: () => boolean;
  onProgress?: (done: number, total: number, pageNumber: number) => void;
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

async function encodeCanvasToJpeg(
  canvas: HTMLCanvasElement,
  qualityPercent: number,
): Promise<{ bytes: Uint8Array<ArrayBuffer>; blob: Blob }> {
  const q = clampQuality(qualityPercent) / 100;

  if (typeof canvas.toBlob === 'function') {
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), 'image/jpeg', q);
    });
    if (blob) {
      const ab = await blob.arrayBuffer();
      const bytes = new Uint8Array(new ArrayBuffer(ab.byteLength));
      bytes.set(new Uint8Array(ab));
      return { bytes, blob };
    }
  }

  const dataUrl = canvas.toDataURL('image/jpeg', q);
  const bytes = dataUrlToUint8Array(dataUrl);
  const blob = new Blob([new Uint8Array(bytes)], { type: 'image/jpeg' });
  return { bytes, blob };
}

function buildThumbnailDataUrl(
  sourceCanvas: HTMLCanvasElement,
  matteHex: string,
  maxThumbEdge = 460,
): string {
  const srcW = sourceCanvas.width;
  const srcH = sourceCanvas.height;
  if (srcW <= 0 || srcH <= 0) return '';
  const scale = Math.min(1, maxThumbEdge / Math.max(srcW, srcH));
  const thumbW = Math.max(1, Math.round(srcW * scale));
  const thumbH = Math.max(1, Math.round(srcH * scale));

  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = thumbW;
  thumbCanvas.height = thumbH;
  const tctx = thumbCanvas.getContext('2d');
  if (!tctx) return '';

  tctx.fillStyle = matteHex;
  tctx.fillRect(0, 0, thumbW, thumbH);
  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = 'high';
  tctx.drawImage(sourceCanvas, 0, 0, thumbW, thumbH);
  const url = thumbCanvas.toDataURL('image/jpeg', 0.82);
  thumbCanvas.width = 0;
  thumbCanvas.height = 0;
  return url;
}

export async function inspectPdfDocument(bytes: Uint8Array): Promise<PdfDocumentSummary> {
  assertValidPdfHeader(bytes);
  const pdfjs = await loadPdfJs();
  const safeBytes = new Uint8Array(bytes);
  const state: { task: ReturnType<typeof pdfjs.getDocument> | null } = { task: null };

  try {
    const task = pdfjs.getDocument({
      data: safeBytes,
      useSystemFonts: true,
    });
    state.task = task;
    const doc = await task.promise;
    if (doc.numPages <= 0) {
      throw new PdfOperationError('corrupt');
    }
    if (doc.numPages > MAX_PAGES_PROCESS) {
      throw new PdfOperationError('tooManyPages');
    }

    const pages: PdfPageInfo[] = [];
    for (let i = 1; i <= doc.numPages; i += 1) {
      const page = await doc.getPage(i);
      const vp = page.getViewport({ scale: 1 });
      pages.push({
        pageNumber: i,
        widthPt: Math.max(1, vp.width),
        heightPt: Math.max(1, vp.height),
        rotation: vp.rotation ?? 0,
      });
      page.cleanup();
    }

    return {
      pageCount: doc.numPages,
      pages,
    };
  } catch (err) {
    throw classifyPdfJsError(err);
  } finally {
    if (state.task) {
      await state.task.destroy().catch(() => {});
    }
  }
}

export async function renderPdfPagesToJpg(
  bytes: Uint8Array,
  options: ConvertOptions,
): Promise<ConvertedJpgPage[]> {
  assertValidPdfHeader(bytes);
  const pdfjs = await loadPdfJs();
  const safeBytes = new Uint8Array(bytes);
  const matteHex = normalizeHexColor(options.matteHex);
  const state: { task: ReturnType<typeof pdfjs.getDocument> | null } = { task: null };
  const createdUrls: string[] = [];

  try {
    const task = pdfjs.getDocument({
      data: safeBytes,
      useSystemFonts: true,
    });
    state.task = task;
    const doc = await task.promise;

    const validNumbers = options.pageNumbers.filter((n) => n >= 1 && n <= doc.numPages);
    if (validNumbers.length === 0) {
      throw new PdfOperationError('empty');
    }

    const rawOutputs: Omit<ConvertedJpgPage, 'filename'>[] = [];
    const draftNames: string[] = [];

    for (let i = 0; i < validNumbers.length; i += 1) {
      if (options.shouldCancel?.()) {
        throw new PdfOperationError('cancelled');
      }

      const pageNumber = validNumbers[i];
      const page = await doc.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const baseRotation = baseViewport.rotation ?? 0;
      const totalRotation = (baseRotation + options.rotation) % 360;

      const dims = computeRenderDimensions(baseViewport.width, baseViewport.height, options.dpi, {
        rotation: options.rotation,
      });

      const viewport = page.getViewport({
        scale: dims.scale,
        rotation: totalRotation,
      });

      const canvas = document.createElement('canvas');
      canvas.width = dims.widthPx;
      canvas.height = dims.heightPx;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) {
        page.cleanup();
        throw new PdfOperationError('canvas');
      }

      // Fill matte paper background so transparent PDF layers render cleanly.
      ctx.fillStyle = matteHex;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvasContext: ctx,
        canvas,
        viewport,
      }).promise;

      if (options.shouldCancel?.()) {
        page.cleanup();
        canvas.width = 0;
        canvas.height = 0;
        throw new PdfOperationError('cancelled');
      }

      const thumbDataUrl = buildThumbnailDataUrl(canvas, matteHex);
      const { bytes: jpgBytes, blob } = await encodeCanvasToJpeg(canvas, options.quality);
      const previewUrl = URL.createObjectURL(blob);
      createdUrls.push(previewUrl);

      rawOutputs.push({
        pageNumber,
        widthPx: canvas.width,
        heightPx: canvas.height,
        rawWidthPx: dims.rawWidthPx,
        rawHeightPx: dims.rawHeightPx,
        effectiveDpi: dims.effectiveDpi,
        capped: dims.capped,
        bytes: jpgBytes,
        byteLength: jpgBytes.byteLength,
        previewUrl,
        thumbDataUrl,
      });

      draftNames.push(
        formatJpgFilename(options.filenameTemplate, {
          name: options.sourceFilename,
          page: pageNumber,
          totalPages: doc.numPages,
          dpi: dims.effectiveDpi,
          quality: options.quality,
          width: canvas.width,
          height: canvas.height,
        }),
      );

      page.cleanup();
      canvas.width = 0;
      canvas.height = 0;

      if (options.onProgress) {
        options.onProgress(i + 1, validNumbers.length, pageNumber);
      }
    }

    const uniqueNames = dedupeFilenames(draftNames);
    return rawOutputs.map((item, idx) => ({
      ...item,
      filename: uniqueNames[idx],
    }));
  } catch (err) {
    for (const url of createdUrls) {
      URL.revokeObjectURL(url);
    }
    throw classifyPdfJsError(err);
  } finally {
    if (state.task) {
      await state.task.destroy().catch(() => {});
    }
  }
}

/**
 * Generates a crisp 4-page sample PDF featuring vector dashboards, pricing tables,
 * dashed architecture diagrams, typography specimens, and high-DPI hairline targets
 * for testing 72–400 DPI JPEG exports in one click.
 */
export async function generateSamplePdfBytes(): Promise<{
  bytes: Uint8Array<ArrayBuffer>;
  filename: string;
}> {
  const { LineCapStyle, PDFDocument, StandardFonts, degrees, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  doc.setTitle('Lumi High-DPI PDF to JPG Sample Report (4 Pages)');
  doc.setAuthor('Lumi Web Apps');
  doc.setSubject('4-page vector, chart, table, and hairline resolution test PDF');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await doc.embedFont(StandardFonts.Courier);
  const fontSerif = await doc.embedFont(StandardFonts.TimesRoman);

  // US Letter (8.5 × 11 in) -> exact 2550 × 3300 px at 300 DPI
  const pageW = 612;
  const pageH = 792;
  const margin = 44;

  const navy = rgb(0.06, 0.14, 0.25);
  const royal = rgb(0.14, 0.39, 0.87);
  const cyan = rgb(0.05, 0.65, 0.78);
  const emerald = rgb(0.07, 0.62, 0.44);
  const coral = rgb(0.87, 0.26, 0.22);
  const amber = rgb(0.93, 0.62, 0.1);
  const violet = rgb(0.49, 0.26, 0.84);
  const ink = rgb(0.1, 0.14, 0.2);
  const slate = rgb(0.35, 0.41, 0.5);
  const mist = rgb(0.95, 0.97, 0.99);

  // ── Page 1: Executive Cover & Analytics Bar Chart ──
  const p1 = doc.addPage([pageW, pageH]);
  p1.drawRectangle({ x: 0, y: pageH - 142, width: pageW, height: 142, color: navy });
  p1.drawRectangle({ x: 0, y: pageH - 150, width: pageW, height: 8, color: cyan });
  p1.drawRectangle({ x: pageW - 150, y: pageH - 114, width: 106, height: 26, color: emerald });
  p1.drawText('300 DPI READY', {
    x: pageW - 137,
    y: pageH - 105,
    size: 10,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  p1.drawText('HIGH-DPI RASTER REPORT', {
    x: margin,
    y: pageH - 64,
    size: 25,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  p1.drawText('US Letter (612 × 792 pt)  |  2550 × 3300 px @ 300 DPI  |  Page 1 of 4', {
    x: margin,
    y: pageH - 96,
    size: 11,
    font: fontRegular,
    color: rgb(0.76, 0.87, 0.96),
  });

  // KPI strip
  const kpis = [
    { label: 'TOTAL OUTPUT', value: '8.42 MP', sub: 'At 300 DPI', color: royal },
    { label: 'VECTOR NODES', value: '1,248', sub: 'Crisp edges', color: cyan },
    { label: 'COLOR GAMUT', value: 'sRGB', sub: '24-bit JPG', color: violet },
    { label: 'PRINT SIZE', value: '8.5 × 11"', sub: 'US Letter', color: emerald },
  ];
  const cardGap = 12;
  const cardW = (pageW - margin * 2 - cardGap * 3) / 4;
  kpis.forEach((item, idx) => {
    const x = margin + idx * (cardW + cardGap);
    const y = pageH - 266;
    p1.drawRectangle({
      x,
      y,
      width: cardW,
      height: 88,
      color: mist,
      borderColor: item.color,
      borderWidth: 1.5,
    });
    p1.drawRectangle({ x, y: y + 80, width: cardW, height: 8, color: item.color });
    p1.drawText(item.label, { x: x + 10, y: y + 58, size: 7.5, font: fontBold, color: slate });
    p1.drawText(item.value, { x: x + 10, y: y + 29, size: 17, font: fontBold, color: ink });
    p1.drawText(item.sub, { x: x + 10, y: y + 12, size: 8, font: fontRegular, color: slate });
  });

  // Quarterly chart
  const chartX = margin;
  const chartY = 250;
  const chartW = pageW - margin * 2;
  const chartH = 240;
  p1.drawRectangle({
    x: chartX,
    y: chartY,
    width: chartW,
    height: chartH,
    color: rgb(0.985, 0.99, 0.998),
    borderColor: rgb(0.83, 0.87, 0.92),
    borderWidth: 1,
  });
  p1.drawText('Resolution Pixel Growth by DPI Preset (US Letter Height in px)', {
    x: chartX + 18,
    y: chartY + chartH - 26,
    size: 12,
    font: fontBold,
    color: navy,
  });
  for (let g = 0; g < 4; g += 1) {
    const gy = chartY + 40 + g * 40;
    p1.drawLine({
      start: { x: chartX + 24, y: gy },
      end: { x: chartX + chartW - 24, y: gy },
      thickness: 0.6,
      color: rgb(0.86, 0.89, 0.93),
      dashArray: [3, 3],
      lineCap: LineCapStyle.Butt,
    });
  }
  const bars = [
    { label: '72 DPI', val: '792 px', h: 32, color: slate },
    { label: '150 DPI', val: '1650 px', h: 66, color: cyan },
    { label: '200 DPI', val: '2200 px', h: 88, color: royal },
    { label: '300 DPI', val: '3300 px', h: 132, color: emerald },
    { label: '400 DPI', val: '4096 cap', h: 162, color: violet },
  ];
  const slotW = (chartW - 60) / bars.length;
  bars.forEach((b, i) => {
    const bx = chartX + 38 + i * slotW;
    const bw = slotW - 28;
    p1.drawRectangle({ x: bx, y: chartY + 38, width: bw, height: b.h, color: b.color });
    p1.drawText(b.val, {
      x: bx + 6,
      y: chartY + 44 + b.h,
      size: 8.5,
      font: fontBold,
      color: ink,
    });
    p1.drawText(b.label, {
      x: bx + 10,
      y: chartY + 20,
      size: 9,
      font: fontRegular,
      color: slate,
    });
  });

  // Feature callout strip
  p1.drawRectangle({
    x: margin,
    y: 120,
    width: pageW - margin * 2,
    height: 92,
    color: rgb(0.93, 0.96, 1),
    borderColor: royal,
    borderWidth: 1.2,
  });
  p1.drawText('INSPECT THIS 4-PAGE TEST PACK', {
    x: margin + 16,
    y: 186,
    size: 10.5,
    font: fontBold,
    color: royal,
  });
  p1.drawText(
    'Page 1 covers solid color bars & executive KPIs. Page 2 tests table borders & fine numerals. Page 3 tests dashed vector flowcharts & typography scaling down to 7 pt. Page 4 provides hairline strokes (0.25–2 pt), alignment crosshairs, and crop marks.',
    {
      x: margin + 16,
      y: 166,
      size: 9.5,
      font: fontRegular,
      color: ink,
      maxWidth: pageW - margin * 2 - 32,
      lineHeight: 14,
    },
  );
  p1.drawText('Lumi Local PDF to JPG Converter  |  Page 1 of 4', {
    x: margin,
    y: 36,
    size: 8.5,
    font: fontRegular,
    color: slate,
  });

  // ── Page 2: Structured Table & Stacked Distribution ──
  const p2 = doc.addPage([pageW, pageH]);
  p2.drawRectangle({ x: margin, y: pageH - 96, width: pageW - margin * 2, height: 52, color: royal });
  p2.drawText('DPI PRESET SPECIFICATION TABLE', {
    x: margin + 18,
    y: pageH - 76,
    size: 16,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  p2.drawText('Compare output pixel counts, megapixel totals, and recommended destinations for US Letter pages.', {
    x: margin,
    y: pageH - 122,
    size: 10,
    font: fontRegular,
    color: slate,
  });

  const tableTop = pageH - 148;
  const rowH = 38;
  const rows = [
    ['Preset', 'DPI', 'US Letter px', 'Megapixels', 'Best For'],
    ['Web Thumbnail', '72', '612 × 792', '0.48 MP', 'CMS previews & icons'],
    ['Screen / Email', '150', '1275 × 1650', '2.10 MP', 'Slides & email attachments'],
    ['Standard', '200', '1700 × 2200', '3.74 MP', 'Balanced docs & OCR'],
    ['Print Quality', '300', '2550 × 3300', '8.42 MP', 'Brochures & photo print'],
    ['Archive (Capped)', '400', '3165 × 4096*', '12.96 MP', 'Large-format safe cap'],
  ];
  const colX = [margin, margin + 126, margin + 178, margin + 286, margin + 372];
  rows.forEach((cols, rIdx) => {
    const ry = tableTop - rIdx * rowH;
    const isHead = rIdx === 0;
    p2.drawRectangle({
      x: margin,
      y: ry - rowH,
      width: pageW - margin * 2,
      height: rowH,
      color: isHead ? navy : rIdx % 2 === 0 ? mist : rgb(1, 1, 1),
      borderColor: rgb(0.81, 0.85, 0.91),
      borderWidth: 0.75,
    });
    cols.forEach((cell, cIdx) => {
      p2.drawText(cell, {
        x: colX[cIdx] + 10,
        y: ry - 23,
        size: isHead ? 9.5 : 9.5,
        font: isHead || cIdx === 0 ? fontBold : cIdx === 2 ? fontMono : fontRegular,
        color: isHead ? rgb(1, 1, 1) : cIdx === 3 ? emerald : ink,
      });
    });
  });

  p2.drawText(
    '* At 400 DPI, raw US Letter height is 4400 px. Safe browser capping scales proportionally to 4096 px max edge (effective 372.4 DPI) to protect tab memory.',
    {
      x: margin,
      y: tableTop - rows.length * rowH - 22,
      size: 8.5,
      font: fontRegular,
      color: slate,
      maxWidth: pageW - margin * 2,
      lineHeight: 12.5,
    },
  );

  // Stacked horizontal color bar
  const stackY = 330;
  p2.drawText('Typical JPEG Payload Composition (Quality 90%)', {
    x: margin,
    y: stackY + 46,
    size: 12,
    font: fontBold,
    color: navy,
  });
  const segs = [
    { w: 196, color: royal, label: 'Luminance (Y) 42%' },
    { w: 126, color: cyan, label: 'Chroma (Cb/Cr) 26%' },
    { w: 108, color: amber, label: 'Edge Detail 20%' },
    { w: 94, color: coral, label: 'Headers 12%' },
  ];
  let sx = margin;
  segs.forEach((seg) => {
    p2.drawRectangle({ x: sx, y: stackY, width: seg.w, height: 34, color: seg.color });
    p2.drawText(seg.label, {
      x: sx + 8,
      y: stackY + 13,
      size: 8.2,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    sx += seg.w;
  });

  // Diagonal badge
  p2.drawRectangle({
    x: 206,
    y: 156,
    width: 200,
    height: 58,
    borderColor: emerald,
    borderWidth: 3,
    borderDashArray: [8, 4],
    borderLineCap: LineCapStyle.Butt,
    rotate: degrees(12),
  });
  p2.drawText('VECTOR CRISP', {
    x: 228,
    y: 181,
    size: 18,
    font: fontBold,
    color: emerald,
    rotate: degrees(12),
  });

  p2.drawText('Lumi Local PDF to JPG Converter  |  Page 2 of 4', {
    x: margin,
    y: 36,
    size: 8.5,
    font: fontRegular,
    color: slate,
  });

  // ── Page 3: Architecture Diagram & Typography Sharpness Specimen ──
  const p3 = doc.addPage([pageW, pageH]);
  p3.drawRectangle({ x: 0, y: pageH - 86, width: pageW, height: 86, color: rgb(0.96, 0.94, 0.91) });
  p3.drawText('FLOWCHART & TYPOGRAPHY SPECIMEN', {
    x: margin,
    y: pageH - 46,
    size: 17,
    font: fontBold,
    color: navy,
  });
  p3.drawText('Compare crisp serif, sans-serif, and monospace glyphs plus dashed connectors across DPI presets.', {
    x: margin,
    y: pageH - 68,
    size: 9.8,
    font: fontRegular,
    color: slate,
  });

  const nodes = [
    { x: margin, y: 560, title: '1. PDF Bytes', sub: 'Local ArrayBuffer', color: royal },
    { x: margin + 186, y: 560, title: '2. Rasterizer', sub: 'pdfjs-dist + Matte', color: violet },
    { x: margin + 372, y: 560, title: '3. JPG + ZIP', sub: 'Stored CRC-32 ZIP', color: emerald },
  ];
  nodes.forEach((node) => {
    p3.drawRectangle({
      x: node.x,
      y: node.y,
      width: 152,
      height: 82,
      color: rgb(1, 1, 1),
      borderColor: node.color,
      borderWidth: 2,
      borderDashArray: [6, 3],
      borderLineCap: LineCapStyle.Butt,
    });
    p3.drawRectangle({ x: node.x, y: node.y + 60, width: 152, height: 22, color: node.color });
    p3.drawText(node.title, {
      x: node.x + 12,
      y: node.y + 67,
      size: 9.5,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    p3.drawText(node.sub, {
      x: node.x + 12,
      y: node.y + 28,
      size: 9.5,
      font: fontRegular,
      color: ink,
    });
  });
  p3.drawLine({
    start: { x: margin + 152, y: 601 },
    end: { x: margin + 186, y: 601 },
    thickness: 2,
    color: slate,
    dashArray: [4, 3],
    lineCap: LineCapStyle.Butt,
  });
  p3.drawLine({
    start: { x: margin + 338, y: 601 },
    end: { x: margin + 372, y: 601 },
    thickness: 2,
    color: slate,
    dashArray: [4, 3],
    lineCap: LineCapStyle.Butt,
  });

  // Typography specimen ladder
  p3.drawText('Font Rendering Ladder (Inspect aliasing & JPEG ringing)', {
    x: margin,
    y: 500,
    size: 12,
    font: fontBold,
    color: navy,
  });
  const sizes = [22, 16, 12, 9.5, 7.5];
  let ty = 462;
  sizes.forEach((sz) => {
    p3.drawText(`${sz} pt — The quick brown fox jumps over 0123456789`, {
      x: margin,
      y: ty,
      size: sz,
      font: sz >= 16 ? fontSerif : fontRegular,
      color: ink,
    });
    ty -= sz + 18;
  });

  p3.drawRectangle({
    x: margin,
    y: 120,
    width: pageW - margin * 2,
    height: 184,
    color: mist,
    borderColor: rgb(0.75, 0.8, 0.88),
    borderWidth: 1,
    borderDashArray: [4, 4],
    borderLineCap: LineCapStyle.Butt,
  });
  p3.drawText('MONOSPACE CODE & DATA BLOCK (Courier 9.5 pt)', {
    x: margin + 16,
    y: 278,
    size: 9.5,
    font: fontBold,
    color: navy,
  });
  const codeLines = [
    'template = "{name}-p{page}-{dpi}dpi.jpg"',
    'letter   = 612 x 792 pt  -> 2550 x 3300 px @ 300 DPI',
    'a4       = 595 x 842 pt  -> 2479 x 3508 px @ 300 DPI',
    'bounds   = maxEdge: 4096 px | maxPixels: 16,000,000',
    'zip      = method 0 (STORE) + IEEE 802.3 CRC-32',
    'privacy  = 100% client-side, zero network uploads',
  ];
  codeLines.forEach((line, idx) => {
    p3.drawText(line, {
      x: margin + 16,
      y: 248 - idx * 20,
      size: 9.2,
      font: fontMono,
      color: ink,
    });
  });

  p3.drawText('Lumi Local PDF to JPG Converter  |  Page 3 of 4', {
    x: margin,
    y: 36,
    size: 8.5,
    font: fontRegular,
    color: slate,
  });

  // ── Page 4: High-DPI Print Proof, Hairlines & Alignment Target ──
  const p4 = doc.addPage([pageW, pageH]);
  // Corner crop marks
  const cm = 20;
  const corners = [
    { x: 24, y: 24, dx: cm, dy: cm },
    { x: pageW - 24, y: 24, dx: -cm, dy: cm },
    { x: 24, y: pageH - 24, dx: cm, dy: -cm },
    { x: pageW - 24, y: pageH - 24, dx: -cm, dy: -cm },
  ];
  corners.forEach((c) => {
    p4.drawLine({
      start: { x: c.x, y: c.y },
      end: { x: c.x + c.dx, y: c.y },
      thickness: 0.75,
      color: ink,
    });
    p4.drawLine({
      start: { x: c.x, y: c.y },
      end: { x: c.x, y: c.y + c.dy },
      thickness: 0.75,
      color: ink,
    });
  });

  p4.drawText('PRINT PROOF & HAIRLINE RESOLUTION TARGET', {
    x: margin,
    y: pageH - 68,
    size: 16,
    font: fontBold,
    color: navy,
  });
  p4.drawText('Zoom into the exported 300 DPI or 400 DPI JPG to inspect sub-point hairlines and color steps.', {
    x: margin,
    y: pageH - 90,
    size: 9.8,
    font: fontRegular,
    color: slate,
  });

  // Hairline rule thickness chart
  const weights = [0.25, 0.5, 0.75, 1, 1.5, 2, 3];
  weights.forEach((w, idx) => {
    const ly = pageH - 134 - idx * 24;
    p4.drawText(`${w.toFixed(2)} pt`, {
      x: margin,
      y: ly - 3,
      size: 8.5,
      font: fontMono,
      color: slate,
    });
    p4.drawLine({
      start: { x: margin + 56, y: ly },
      end: { x: pageW - margin, y: ly },
      thickness: w,
      color: idx % 2 === 0 ? navy : royal,
      lineCap: LineCapStyle.Butt,
    });
  });

  // Concentric alignment bullseye
  const cx = pageW / 2;
  const cy = 365;
  [102, 82, 62, 42, 22].forEach((radius, idx) => {
    p4.drawCircle({
      x: cx,
      y: cy,
      size: radius,
      borderColor: idx % 2 === 0 ? navy : cyan,
      borderWidth: idx === 0 ? 1.5 : 1,
      color: idx === 4 ? coral : undefined,
    });
  });
  p4.drawLine({
    start: { x: cx - 122, y: cy },
    end: { x: cx + 122, y: cy },
    thickness: 0.75,
    color: slate,
    dashArray: [5, 3],
    lineCap: LineCapStyle.Butt,
  });
  p4.drawLine({
    start: { x: cx, y: cy - 122 },
    end: { x: cx, y: cy + 122 },
    thickness: 0.75,
    color: slate,
    dashArray: [5, 3],
    lineCap: LineCapStyle.Butt,
  });

  // Color ramp swatches
  p4.drawText('10-Step Grayscale & Accent Density Ramp', {
    x: margin,
    y: 196,
    size: 11,
    font: fontBold,
    color: navy,
  });
  const swW = (pageW - margin * 2) / 10;
  for (let i = 0; i < 10; i += 1) {
    const shade = i / 9;
    p4.drawRectangle({
      x: margin + i * swW,
      y: 146,
      width: swW - 2,
      height: 36,
      color: rgb(shade, shade, shade),
      borderColor: rgb(0.7, 0.74, 0.8),
      borderWidth: 0.5,
    });
  }
  const accents = [navy, royal, cyan, emerald, amber, coral, violet];
  const acW = (pageW - margin * 2) / accents.length;
  accents.forEach((color, idx) => {
    p4.drawRectangle({
      x: margin + idx * acW,
      y: 100,
      width: acW - 4,
      height: 30,
      color,
    });
  });

  p4.drawText('Lumi Local PDF to JPG Converter  |  Page 4 of 4', {
    x: margin,
    y: 36,
    size: 8.5,
    font: fontRegular,
    color: slate,
  });

  const saved = await doc.save();
  return {
    bytes: new Uint8Array(saved),
    filename: DEFAULT_SAMPLE_FILENAME,
  };
}
