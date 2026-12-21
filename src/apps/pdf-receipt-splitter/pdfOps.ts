import {
  clamp01,
  computeInkRatio,
  MAX_PAGES_PROCESS,
  MAX_PDF_BYTES,
  type CropBoxNorm,
  type ExpenseCategory,
  type ReceiptMeta,
} from './receiptSplit';

export type PdfErrorCode =
  | 'empty'
  | 'tooLarge'
  | 'notPdf'
  | 'encrypted'
  | 'corrupt'
  | 'tooManyPages'
  | 'canvas'
  | 'export';

export class PdfReceiptError extends Error {
  readonly code: PdfErrorCode;
  constructor(code: PdfErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfReceiptError';
    this.code = code;
  }
}

export type RenderedScannedPage = {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  widthPx: number;
  heightPx: number;
  inkRatio: number;
  previewDataUrl: string;
  rgba: Uint8ClampedArray;
};

export type SamplePresetEntry = {
  pageNumber: number;
  regionIndex: number;
  vendor: string;
  date: string;
  amount: string;
  currency: string;
  category: ExpenseCategory;
};

export const SAMPLE_RECEIPT_PRESETS: readonly SamplePresetEntry[] = [
  {
    pageNumber: 1,
    regionIndex: 0,
    vendor: 'Bluebird Coffee Roasters',
    date: '2026-04-12',
    amount: '18.50',
    currency: 'USD',
    category: 'Meals',
  },
  {
    pageNumber: 1,
    regionIndex: 1,
    vendor: 'Metro Transit Express',
    date: '2026-04-12',
    amount: '42.00',
    currency: 'USD',
    category: 'Travel',
  },
  {
    pageNumber: 2,
    regionIndex: 0,
    vendor: 'Harborview Grand Hotel',
    date: '2026-04-14',
    amount: '289.40',
    currency: 'USD',
    category: 'Lodging',
  },
  {
    pageNumber: 3,
    regionIndex: 0,
    vendor: 'Apex Office Supplies',
    date: '2026-04-15',
    amount: '64.20',
    currency: 'USD',
    category: 'Supplies',
  },
];

async function loadPdfJs() {
  const pdfjs = await import('pdfjs-dist');
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    try {
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url,
      ).toString();
    } catch {
      // Leave unset if URL resolution is unavailable.
    }
  }
  return pdfjs;
}

function assertValidPdfHeader(bytes: Uint8Array): void {
  if (bytes.byteLength === 0) {
    throw new PdfReceiptError('empty');
  }
  if (bytes.byteLength > MAX_PDF_BYTES) {
    throw new PdfReceiptError('tooLarge');
  }
  const probeLength = Math.min(bytes.byteLength, 1024);
  let header = '';
  for (let i = 0; i < probeLength; i += 1) {
    header += String.fromCharCode(bytes[i]);
  }
  if (!header.includes('%PDF-')) {
    throw new PdfReceiptError('notPdf');
  }
}

function classifyPdfError(err: unknown): PdfReceiptError {
  if (err instanceof PdfReceiptError) return err;
  const name = err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  if (name === 'PasswordException' || msg.includes('password') || msg.includes('encrypted')) {
    return new PdfReceiptError('encrypted', msg);
  }
  return new PdfReceiptError('corrupt', msg);
}

/**
 * Renders every page of a PDF into preview RGBA buffers (capped for speed & RAM)
 * so pure-TS receipt island detection and blank-page analysis run instantaneously.
 */
export async function renderPdfPagesForAnalysis(
  bytes: Uint8Array,
  whiteThreshold = 236,
  maxPreviewPx = 1100,
  onProgress?: (done: number, total: number) => void,
): Promise<RenderedScannedPage[]> {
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
      throw new PdfReceiptError('corrupt');
    }
    if (doc.numPages > MAX_PAGES_PROCESS) {
      throw new PdfReceiptError('tooManyPages');
    }

    const pages: RenderedScannedPage[] = [];
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
      const page = await doc.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.min(2, maxPreviewPx / Math.max(baseViewport.width, baseViewport.height));
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        page.cleanup();
        throw new PdfReceiptError('canvas');
      }

      // Paint pure white flatbed background first so transparent PDFs detect ink properly.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, canvas, viewport }).promise;

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const rgba = new Uint8ClampedArray(imageData.data);
      const inkRatio = computeInkRatio(
        { width: canvas.width, height: canvas.height, data: rgba },
        whiteThreshold,
      );
      const previewDataUrl = canvas.toDataURL('image/jpeg', 0.86);

      pages.push({
        pageNumber,
        widthPt: Math.max(1, baseViewport.width),
        heightPt: Math.max(1, baseViewport.height),
        widthPx: canvas.width,
        heightPx: canvas.height,
        inkRatio,
        previewDataUrl,
        rgba,
      });

      page.cleanup();
      canvas.width = 0;
      canvas.height = 0;
      onProgress?.(pageNumber, doc.numPages);
    }

    return pages;
  } catch (err) {
    throw classifyPdfError(err);
  } finally {
    if (state.task) {
      await state.task.destroy().catch(() => {});
    }
  }
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function renderCroppedRegionPng(
  sourceBytes: Uint8Array,
  pageNumber: number,
  box: CropBoxNorm,
  targetLongEdgePx = 1800,
): Promise<{ pngBytes: Uint8Array; widthPt: number; heightPt: number }> {
  const pdfjs = await loadPdfJs();
  const safeBytes = new Uint8Array(sourceBytes);
  const state: { task: ReturnType<typeof pdfjs.getDocument> | null } = { task: null };

  try {
    const task = pdfjs.getDocument({
      data: safeBytes,
      useSystemFonts: true,
    });
    state.task = task;
    const doc = await task.promise;
    const page = await doc.getPage(pageNumber);

    const baseViewport = page.getViewport({ scale: 1 });
    const renderScale = Math.min(
      2.6,
      targetLongEdgePx / Math.max(baseViewport.width, baseViewport.height),
    );
    const viewport = page.getViewport({ scale: renderScale });

    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = Math.max(1, Math.floor(viewport.width));
    fullCanvas.height = Math.max(1, Math.floor(viewport.height));
    const fullCtx = fullCanvas.getContext('2d');
    if (!fullCtx) {
      page.cleanup();
      throw new PdfReceiptError('canvas');
    }

    fullCtx.fillStyle = '#ffffff';
    fullCtx.fillRect(0, 0, fullCanvas.width, fullCanvas.height);
    await page.render({ canvasContext: fullCtx, canvas: fullCanvas, viewport }).promise;

    const sx = Math.max(0, Math.floor(clamp01(box.x) * fullCanvas.width));
    const sy = Math.max(0, Math.floor(clamp01(box.y) * fullCanvas.height));
    const sw = Math.max(1, Math.min(fullCanvas.width - sx, Math.ceil(clamp01(box.w) * fullCanvas.width)));
    const sh = Math.max(1, Math.min(fullCanvas.height - sy, Math.ceil(clamp01(box.h) * fullCanvas.height)));

    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = sw;
    cropCanvas.height = sh;
    const cropCtx = cropCanvas.getContext('2d');
    if (!cropCtx) {
      fullCanvas.width = 0;
      fullCanvas.height = 0;
      page.cleanup();
      throw new PdfReceiptError('canvas');
    }
    cropCtx.fillStyle = '#ffffff';
    cropCtx.fillRect(0, 0, sw, sh);
    cropCtx.drawImage(fullCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

    const pngUrl = cropCanvas.toDataURL('image/png');
    const pngBytes = dataUrlToUint8Array(pngUrl);

    const widthPt = Math.max(36, (sw / fullCanvas.width) * baseViewport.width);
    const heightPt = Math.max(36, (sh / fullCanvas.height) * baseViewport.height);

    fullCanvas.width = 0;
    fullCanvas.height = 0;
    cropCanvas.width = 0;
    cropCanvas.height = 0;
    page.cleanup();

    return { pngBytes, widthPt, heightPt };
  } catch (err) {
    throw classifyPdfError(err);
  } finally {
    if (state.task) {
      await state.task.destroy().catch(() => {});
    }
  }
}

/**
 * Exports one receipt as a standalone PDF:
 * - Full-page / multi-page range: lossless vector page copy (with CropBox/MediaBox sync).
 * - Multi-receipt flatbed crop: high-res PNG sub-region embedded into a snug PDF page.
 */
export async function exportReceiptPdfBytes(
  sourceBytes: Uint8Array,
  receipt: Pick<ReceiptMeta, 'pageNumber' | 'pages' | 'box' | 'isFullPage' | 'vendor' | 'date'>,
): Promise<Uint8Array> {
  const { PDFDocument } = await import('pdf-lib');

  try {
    if (receipt.isFullPage) {
      const srcDoc = await PDFDocument.load(new Uint8Array(sourceBytes), {
        ignoreEncryption: false,
      });
      const outDoc = await PDFDocument.create();
      const pageIndices = receipt.pages
        .map((p) => p - 1)
        .filter((idx) => idx >= 0 && idx < srcDoc.getPageCount());
      if (pageIndices.length === 0) {
        throw new PdfReceiptError('export');
      }
      const copied = await outDoc.copyPages(srcDoc, pageIndices);
      for (const page of copied) {
        const media = page.getMediaBox();
        page.setMediaBox(media.x, media.y, media.width, media.height);
        page.setCropBox(media.x, media.y, media.width, media.height);
        outDoc.addPage(page);
      }
      if (receipt.vendor) outDoc.setTitle(receipt.vendor);
      outDoc.setProducer('Lumi Receipt Splitter');
      return new Uint8Array(await outDoc.save());
    }

    const { pngBytes, widthPt, heightPt } = await renderCroppedRegionPng(
      sourceBytes,
      receipt.pageNumber,
      receipt.box,
    );
    const outDoc = await PDFDocument.create();
    const img = await outDoc.embedPng(pngBytes);
    const page = outDoc.addPage([widthPt, heightPt]);
    page.drawImage(img, {
      x: 0,
      y: 0,
      width: widthPt,
      height: heightPt,
    });
    if (receipt.vendor) outDoc.setTitle(receipt.vendor);
    outDoc.setProducer('Lumi Receipt Splitter');
    return new Uint8Array(await outDoc.save());
  } catch (err) {
    if (err instanceof PdfReceiptError) throw err;
    throw new PdfReceiptError('export', err instanceof Error ? err.message : undefined);
  }
}

/**
 * Generates a crisp 4-page realistic sample scanned receipt bundle:
 * - Page 1: Two side-by-side receipts on a flatbed scanner bed (Coffee + Transit)
 * - Page 2: Single full-page hotel invoice (Harborview Grand Hotel)
 * - Page 3: Single office supplies receipt (Apex Office Supplies)
 * - Page 4: Near-blank separator sheet (demonstrates blank-page auto-skip)
 */
export async function generateSampleReceiptsPdfBytes(): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb, LineCapStyle } = await import('pdf-lib');

  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await doc.embedFont(StandardFonts.Courier);

  const ink = rgb(0.11, 0.14, 0.18);
  const muted = rgb(0.39, 0.45, 0.52);
  const border = rgb(0.75, 0.78, 0.82);
  const paper = rgb(0.992, 0.992, 0.988);
  const accentBlue = rgb(0.13, 0.31, 0.58);
  const accentTeal = rgb(0.08, 0.43, 0.42);
  const accentAmber = rgb(0.57, 0.31, 0.08);

  const drawBarcode = (
    page: ReturnType<typeof doc.addPage>,
    x: number,
    y: number,
    width: number,
    height: number,
  ) => {
    const pattern = [2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 2, 1, 1, 3, 1, 2, 1, 1, 3, 1, 2, 2, 1, 2];
    const totalUnits = pattern.reduce((a, b) => a + b, 0);
    let cursor = x;
    const unitW = width / totalUnits;
    for (let i = 0; i < pattern.length; i += 1) {
      const w = pattern[i] * unitW;
      if (i % 2 === 0) {
        page.drawRectangle({ x: cursor, y, width: w, height, color: ink });
      }
      cursor += w;
    }
  };

  // Helper to draw a thermal paper receipt card on a flatbed page
  const drawThermalReceipt = (
    page: ReturnType<typeof doc.addPage>,
    opts: {
      x: number;
      y: number;
      w: number;
      h: number;
      bannerColor: ReturnType<typeof rgb>;
      store: string;
      subtitle: string;
      date: string;
      receiptNo: string;
      items: readonly [string, string][];
      subtotal: string;
      tax: string;
      total: string;
    },
  ) => {
    const { x, y, w, h } = opts;
    page.drawRectangle({
      x,
      y,
      width: w,
      height: h,
      color: paper,
      borderColor: border,
      borderWidth: 1,
    });
    // Top colored strip
    page.drawRectangle({
      x,
      y: y + h - 46,
      width: w,
      height: 46,
      color: opts.bannerColor,
    });
    page.drawText(opts.store, {
      x: x + 16,
      y: y + h - 24,
      size: 12,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    page.drawText(opts.subtitle, {
      x: x + 16,
      y: y + h - 38,
      size: 8,
      font: fontRegular,
      color: rgb(0.92, 0.95, 0.98),
    });

    let cy = y + h - 72;
    page.drawText(`Date: ${opts.date}`, { x: x + 16, y: cy, size: 9, font: fontMono, color: ink });
    cy -= 14;
    page.drawText(`Receipt #: ${opts.receiptNo}`, {
      x: x + 16,
      y: cy,
      size: 9,
      font: fontMono,
      color: muted,
    });
    cy -= 16;

    page.drawLine({
      start: { x: x + 14, y: cy },
      end: { x: x + w - 14, y: cy },
      thickness: 0.8,
      color: muted,
      dashArray: [3, 2],
      lineCap: LineCapStyle.Butt,
    });
    cy -= 20;

    for (const [label, price] of opts.items) {
      page.drawText(label, { x: x + 16, y: cy, size: 9, font: fontRegular, color: ink });
      const priceW = fontMono.widthOfTextAtSize(price, 9);
      page.drawText(price, {
        x: x + w - 16 - priceW,
        y: cy,
        size: 9,
        font: fontMono,
        color: ink,
      });
      cy -= 19;
    }

    cy -= 6;
    page.drawLine({
      start: { x: x + 14, y: cy },
      end: { x: x + w - 14, y: cy },
      thickness: 0.8,
      color: muted,
      dashArray: [3, 2],
      lineCap: LineCapStyle.Butt,
    });
    cy -= 18;

    page.drawText('Subtotal', { x: x + 16, y: cy, size: 9, font: fontRegular, color: muted });
    page.drawText(opts.subtotal, {
      x: x + w - 16 - fontMono.widthOfTextAtSize(opts.subtotal, 9),
      y: cy,
      size: 9,
      font: fontMono,
      color: muted,
    });
    cy -= 15;

    page.drawText('Tax', { x: x + 16, y: cy, size: 9, font: fontRegular, color: muted });
    page.drawText(opts.tax, {
      x: x + w - 16 - fontMono.widthOfTextAtSize(opts.tax, 9),
      y: cy,
      size: 9,
      font: fontMono,
      color: muted,
    });
    cy -= 24;

    page.drawRectangle({
      x: x + 14,
      y: cy - 6,
      width: w - 28,
      height: 24,
      color: rgb(0.94, 0.96, 0.98),
    });
    page.drawText('TOTAL', { x: x + 22, y: cy + 2, size: 11, font: fontBold, color: ink });
    const totalW = fontBold.widthOfTextAtSize(opts.total, 12);
    page.drawText(opts.total, {
      x: x + w - 22 - totalW,
      y: cy + 2,
      size: 12,
      font: fontBold,
      color: opts.bannerColor,
    });

    page.drawText('Paid via Corporate Card ****4821', {
      x: x + 16,
      y: y + 66,
      size: 7.5,
      font: fontRegular,
      color: muted,
    });
    drawBarcode(page, x + 28, y + 24, w - 56, 30);
    page.drawText('THANK YOU', {
      x: x + w / 2 - fontMono.widthOfTextAtSize('THANK YOU', 7.5) / 2,
      y: y + 11,
      size: 7.5,
      font: fontMono,
      color: muted,
    });
  };

  // --- Page 1: Two side-by-side receipts on a flatbed scanner bed ---
  const p1 = doc.addPage([612, 792]);
  drawThermalReceipt(p1, {
    x: 42,
    y: 230,
    w: 224,
    h: 440,
    bannerColor: accentBlue,
    store: 'BLUEBIRD COFFEE',
    subtitle: 'Roasters & Bakery · Seattle, WA',
    date: '2026-04-12',
    receiptNo: 'BB-40918',
    items: [
      ['Oat Cortado (x2)', '$9.50'],
      ['Almond Croissant', '$4.75'],
      ['Cold Brew Bottle', '$2.85'],
    ],
    subtotal: '$17.10',
    tax: '$1.40',
    total: '$18.50',
  });

  drawThermalReceipt(p1, {
    x: 346,
    y: 230,
    w: 224,
    h: 440,
    bannerColor: accentTeal,
    store: 'METRO TRANSIT',
    subtitle: 'Airport Express Pass · Zone 3',
    date: '2026-04-12',
    receiptNo: 'MT-88241',
    items: [
      ['Express Roundtrip', '$34.00'],
      ['City Rail Transfer', '$5.00'],
      ['Service Fee', '$1.00'],
    ],
    subtotal: '$40.00',
    tax: '$2.00',
    total: '$42.00',
  });

  // --- Page 2: Single full-page hotel invoice ---
  const p2 = doc.addPage([612, 792]);
  p2.drawRectangle({
    x: 48,
    y: 66,
    width: 516,
    height: 660,
    color: paper,
    borderColor: border,
    borderWidth: 1.2,
    borderDashArray: [4, 3],
  });
  p2.drawRectangle({ x: 48, y: 656, width: 516, height: 70, color: accentBlue });
  p2.drawText('HARBORVIEW GRAND HOTEL', {
    x: 74,
    y: 694,
    size: 20,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  p2.drawText('FOLIO INVOICE · 420 Waterfront Ave · Portland, OR', {
    x: 74,
    y: 672,
    size: 10,
    font: fontRegular,
    color: rgb(0.9, 0.94, 0.99),
  });

  p2.drawText('Check-in: 2026-04-12', { x: 74, y: 616, size: 11, font: fontRegular, color: ink });
  p2.drawText('Check-out: 2026-04-14', { x: 74, y: 598, size: 11, font: fontRegular, color: ink });
  p2.drawText('Folio #: HV-77219', { x: 400, y: 616, size: 11, font: fontMono, color: ink });
  p2.drawText('Room: 814 (King)', { x: 400, y: 598, size: 11, font: fontMono, color: muted });

  p2.drawLine({
    start: { x: 74, y: 572 },
    end: { x: 538, y: 572 },
    thickness: 1.2,
    color: accentBlue,
    lineCap: LineCapStyle.Butt,
  });

  const hotelItems: readonly [string, string][] = [
    ['Room Charge — Night 1 (2026-04-12)', '$120.00'],
    ['Room Charge — Night 2 (2026-04-13)', '$120.00'],
    ['High-Speed Wi-Fi & Workspace', '$14.00'],
    ['Occupancy & Municipal Tax (14%)', '$35.40'],
  ];
  let hy = 534;
  for (const [desc, amt] of hotelItems) {
    p2.drawText(desc, { x: 74, y: hy, size: 11, font: fontRegular, color: ink });
    const w = fontMono.widthOfTextAtSize(amt, 11);
    p2.drawText(amt, { x: 538 - w, y: hy, size: 11, font: fontMono, color: ink });
    hy -= 34;
  }

  p2.drawLine({
    start: { x: 74, y: hy + 8 },
    end: { x: 538, y: hy + 8 },
    thickness: 0.9,
    color: border,
    dashArray: [3, 2],
    lineCap: LineCapStyle.Butt,
  });
  p2.drawRectangle({ x: 74, y: hy - 48, width: 464, height: 38, color: rgb(0.93, 0.96, 0.99) });
  p2.drawText('TOTAL PAID', { x: 92, y: hy - 34, size: 14, font: fontBold, color: ink });
  const hTotal = '$289.40';
  p2.drawText(hTotal, {
    x: 520 - fontBold.widthOfTextAtSize(hTotal, 16),
    y: hy - 35,
    size: 16,
    font: fontBold,
    color: accentBlue,
  });

  drawBarcode(p2, 160, 128, 292, 44);
  p2.drawText('Thank you for staying at Harborview Grand Hotel', {
    x: 185,
    y: 102,
    size: 9.5,
    font: fontRegular,
    color: muted,
  });

  // --- Page 3: Single office supplies receipt centered-left on flatbed ---
  const p3 = doc.addPage([612, 792]);
  drawThermalReceipt(p3, {
    x: 170,
    y: 180,
    w: 272,
    h: 470,
    bannerColor: accentAmber,
    store: 'APEX OFFICE SUPPLIES',
    subtitle: 'Stationery & Tech · Store #118',
    date: '2026-04-15',
    receiptNo: 'AX-30512',
    items: [
      ['USB-C Hub Adapter', '$34.00'],
      ['Dot-Grid Notebook (2x)', '$19.00'],
      ['Gel Pens Pack (Black)', '$6.40'],
    ],
    subtotal: '$59.40',
    tax: '$4.80',
    total: '$64.20',
  });

  // --- Page 4: Near-blank separator sheet (tiny dust mark only) ---
  const p4 = doc.addPage([612, 792]);
  p4.drawRectangle({
    x: 24,
    y: 760,
    width: 14,
    height: 3,
    color: rgb(0.84, 0.85, 0.87),
  });

  return new Uint8Array(await doc.save());
}
