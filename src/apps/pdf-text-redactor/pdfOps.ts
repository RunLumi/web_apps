/**
 * Browser-only PDF loading, text-coordinate extraction, rasterized burn-in
 * redaction export, and 2-page synthetic confidential sample PDF generator.
 *
 * Uses lazy pdfjs-dist v6 and lazy pdf-lib. Zero network calls, zero uploads.
 */

import {
  MAX_PDF_BYTES,
  MAX_REDACTION_PAGES,
  REDACTION_STYLE_PRESETS,
  applyRedactionBoxesToRgba,
  clamp,
  verifyRegionFullyErased,
  type DpiOption,
  type ExtractedTextRun,
  type RedactionBox,
} from './redactPdf';

export type RedactorErrorCode =
  | 'empty'
  | 'tooLarge'
  | 'encrypted'
  | 'corrupt'
  | 'renderFailed'
  | 'exportFailed'
  | 'failed';

export class RedactorPdfError extends Error {
  readonly code: RedactorErrorCode;

  constructor(code: RedactorErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'RedactorPdfError';
    this.code = code;
  }
}

export type LoadedPdfPage = {
  pageNumber: number;
  pointWidth: number;
  pointHeight: number;
  previewWidth: number;
  previewHeight: number;
  previewDataUrl: string;
  textRuns: ExtractedTextRun[];
};

export type LoadedPdfDocument = {
  pageCount: number;
  renderedCount: number;
  truncated: boolean;
  pages: LoadedPdfPage[];
  allTextRuns: ExtractedTextRun[];
};

export type ExportRedactedResult = {
  bytes: Uint8Array;
  pageCount: number;
  redactedPages: number;
  boxesBurned: number;
  pixelsErased: number;
  verifiedClean: boolean;
  beforeBytes: number;
  afterBytes: number;
};

export type SampleConfidentialPdf = {
  filename: string;
  bytes: Uint8Array;
};

export const SAMPLE_CONFIDENTIAL_FILENAME = 'sample-confidential-nda-hr.pdf';

function classifyError(err: unknown, fallback: RedactorErrorCode = 'failed'): RedactorPdfError {
  if (err instanceof RedactorPdfError) return err;
  const msg =
    err instanceof Error ? `${err.name} ${err.message}`.toLowerCase() : String(err).toLowerCase();
  if (msg.includes('password') || msg.includes('encrypt')) {
    return new RedactorPdfError('encrypted', 'PDF is encrypted or password-protected.');
  }
  if (
    msg.includes('invalid') ||
    msg.includes('corrupt') ||
    msg.includes('header') ||
    msg.includes('xref') ||
    msg.includes('parse') ||
    msg.includes('formaterror')
  ) {
    return new RedactorPdfError('corrupt', 'PDF appears invalid or corrupted.');
  }
  if (msg.includes('worker') || msg.includes('canvas') || msg.includes('render')) {
    return new RedactorPdfError('renderFailed', 'Failed to rasterize PDF page.');
  }
  return new RedactorPdfError(fallback, 'PDF operation failed.');
}

async function loadPdfJs() {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString();
  return pdfjs;
}

function multiplyTransform(m1: readonly number[], m2: readonly number[]): number[] {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

type RawTextItem = {
  str?: unknown;
  transform?: unknown;
  width?: unknown;
  height?: unknown;
};

/**
 * Loads a PDF in browser memory, renders preview images for each page (up to
 * MAX_REDACTION_PAGES), and extracts normalized top-left text run coordinates
 * so Auto-Detect can place redaction boxes accurately over sensitive data.
 */
export async function loadPdfForRedaction(
  sourceBytes: Uint8Array,
  previewDpi = 120,
  onProgress?: (current: number, total: number) => void,
): Promise<LoadedPdfDocument> {
  if (sourceBytes.byteLength === 0) {
    throw new RedactorPdfError('empty', 'PDF file is empty.');
  }
  if (sourceBytes.byteLength > MAX_PDF_BYTES) {
    throw new RedactorPdfError('tooLarge', 'PDF exceeds maximum size limit.');
  }

  const safeDpi = Number.isFinite(previewDpi) ? Math.min(200, Math.max(72, previewDpi)) : 120;
  const scale = safeDpi / 72;
  const docState: { task: { destroy: () => Promise<void> } | null } = { task: null };

  try {
    const pdfjs = await loadPdfJs();
    const cloned = new Uint8Array(sourceBytes);
    const loadingTask = pdfjs.getDocument({
      data: cloned,
      useSystemFonts: true,
    });
    docState.task = loadingTask;
    const pdfDoc = await loadingTask.promise;

    const totalPages = pdfDoc.numPages;
    if (totalPages < 1) {
      throw new RedactorPdfError('corrupt', 'PDF has no readable pages.');
    }

    const renderCount = Math.min(totalPages, MAX_REDACTION_PAGES);
    const truncated = totalPages > MAX_REDACTION_PAGES;
    const pages: LoadedPdfPage[] = [];
    const allTextRuns: ExtractedTextRun[] = [];

    for (let pageNumber = 1; pageNumber <= renderCount; pageNumber += 1) {
      onProgress?.(pageNumber, renderCount);
      const page = await pdfDoc.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale });

      const previewWidth = Math.max(1, Math.round(viewport.width));
      const previewHeight = Math.max(1, Math.round(viewport.height));

      const canvas = document.createElement('canvas');
      canvas.width = previewWidth;
      canvas.height = previewHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new RedactorPdfError('renderFailed', 'Could not initialize 2D canvas context.');
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, previewWidth, previewHeight);

      await page.render({
        canvasContext: ctx,
        canvas,
        viewport,
      }).promise;

      const previewDataUrl = canvas.toDataURL('image/png');

      // Extract text runs with normalized top-left coordinates.
      const textContent = await page.getTextContent();
      const pageRuns: ExtractedTextRun[] = [];
      const vw = Math.max(1, baseViewport.width);
      const vh = Math.max(1, baseViewport.height);

      for (const raw of textContent.items) {
        const item = raw as RawTextItem;
        if (typeof item.str !== 'string' || !item.str.trim()) continue;
        if (!Array.isArray(item.transform) || item.transform.length < 6) continue;

        const transform = item.transform.map((v) => Number(v));
        const tx = multiplyTransform(baseViewport.transform, transform);
        const fontHeight = Math.max(
          typeof item.height === 'number' && Number.isFinite(item.height) ? item.height : 0,
          Math.hypot(transform[2], transform[3]),
          6,
        );
        const itemWidthPt =
          typeof item.width === 'number' && Number.isFinite(item.width) && item.width > 0
            ? item.width
            : Math.max(item.str.length * fontHeight * 0.5, 4);

        const xPx = tx[4];
        const baselineY = tx[5];
        const yTop = baselineY - fontHeight * 0.88;
        const yBot = baselineY + fontHeight * 0.24;

        const nx = clamp(xPx / vw, 0, 1);
        const ny = clamp(yTop / vh, 0, 1);
        const nw = clamp(itemWidthPt / vw, 0, 1 - nx);
        const nh = clamp((yBot - yTop) / vh, 0, 1 - ny);

        if (nw <= 0 || nh <= 0) continue;

        const run: ExtractedTextRun = {
          text: item.str,
          pageNumber,
          x: nx,
          y: ny,
          width: nw,
          height: nh,
        };
        pageRuns.push(run);
        allTextRuns.push(run);
      }

      pages.push({
        pageNumber,
        pointWidth: Math.round(vw * 100) / 100,
        pointHeight: Math.round(vh * 100) / 100,
        previewWidth,
        previewHeight,
        previewDataUrl,
        textRuns: pageRuns,
      });

      page.cleanup();
    }

    return {
      pageCount: totalPages,
      renderedCount: renderCount,
      truncated,
      pages,
      allTextRuns,
    };
  } catch (err) {
    throw classifyError(err, 'renderFailed');
  } finally {
    if (docState.task) {
      await docState.task.destroy().catch(() => {});
    }
  }
}

async function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise<Uint8Array>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new RedactorPdfError('exportFailed', 'Failed to encode redacted page image.'));
          return;
        }
        blob
          .arrayBuffer()
          .then((buf) => resolve(new Uint8Array(buf)))
          .catch(() => reject(new RedactorPdfError('exportFailed', 'Failed to read PNG buffer.')));
      },
      'image/png',
    );
  });
}

/**
 * Produces a truly redacted PDF by:
 * 1. Rasterizing every page to an offscreen RGBA buffer at the chosen DPI.
 * 2. Destructively overwriting RGBA pixels inside every enabled redaction box.
 * 3. Re-verifying every burned box contains 100% solid opaque fill pixels.
 * 4. Drawing optional "REDACTED" label onto the flat bitmap (for labeled style).
 * 5. Embedding lossless PNG pages into a brand-new pdf-lib document with zero
 *    original text streams, annotations, forms, or metadata.
 */
export async function exportRedactedPdf(
  sourceBytes: Uint8Array,
  boxes: readonly RedactionBox[],
  dpi: DpiOption,
  redactedLabel: string,
  onProgress?: (current: number, total: number) => void,
): Promise<ExportRedactedResult> {
  if (sourceBytes.byteLength === 0) {
    throw new RedactorPdfError('empty', 'PDF file is empty.');
  }
  if (sourceBytes.byteLength > MAX_PDF_BYTES) {
    throw new RedactorPdfError('tooLarge', 'PDF exceeds maximum size limit.');
  }

  const safeDpi = Number.isFinite(dpi) ? Math.min(240, Math.max(96, dpi)) : 200;
  const scale = safeDpi / 72;
  const docState: { task: { destroy: () => Promise<void> } | null } = { task: null };

  try {
    const [pdfjs, { PDFDocument }] = await Promise.all([loadPdfJs(), import('pdf-lib')]);
    const cloned = new Uint8Array(sourceBytes);
    const loadingTask = pdfjs.getDocument({
      data: cloned,
      useSystemFonts: true,
    });
    docState.task = loadingTask;
    const srcDoc = await loadingTask.promise;

    const totalPages = Math.min(srcDoc.numPages, MAX_REDACTION_PAGES);
    if (totalPages < 1) {
      throw new RedactorPdfError('corrupt', 'PDF has no readable pages.');
    }

    const outDoc = await PDFDocument.create();
    // Explicitly wipe every standard PDF metadata field.
    outDoc.setTitle('');
    outDoc.setAuthor('');
    outDoc.setSubject('');
    outDoc.setKeywords([]);
    outDoc.setCreator('');
    outDoc.setProducer('');

    let boxesBurned = 0;
    let pixelsErased = 0;
    let redactedPages = 0;
    let verifiedClean = true;

    const labelText = (redactedLabel || 'REDACTED').toUpperCase().slice(0, 24);

    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
      onProgress?.(pageNumber, totalPages);
      const srcPage = await srcDoc.getPage(pageNumber);
      const baseViewport = srcPage.getViewport({ scale: 1 });
      const viewport = srcPage.getViewport({ scale });

      const width = Math.max(1, Math.round(viewport.width));
      const height = Math.max(1, Math.round(viewport.height));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        throw new RedactorPdfError('exportFailed', 'Could not initialize 2D canvas context.');
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);

      await srcPage.render({
        canvasContext: ctx,
        canvas,
        viewport,
      }).promise;

      const pageBoxes = boxes.filter((b) => b.pageNumber === pageNumber && b.enabled);
      if (pageBoxes.length > 0) {
        redactedPages += 1;
        const imgData = ctx.getImageData(0, 0, width, height);
        const burned = applyRedactionBoxesToRgba(imgData.data, width, height, pageBoxes);
        boxesBurned += burned.boxesApplied;
        pixelsErased += burned.pixelsErased;

        // Verify 100% pixel erasure BEFORE optional label ink is painted on top.
        for (const box of pageBoxes) {
          const preset = REDACTION_STYLE_PRESETS[box.style] ?? REDACTION_STYLE_PRESETS.black;
          if (!verifyRegionFullyErased(burned.pixels, width, height, box, preset.rgba)) {
            verifiedClean = false;
          }
        }

        const outImageData = new ImageData(
          new Uint8ClampedArray(burned.pixels),
          width,
          height,
        );
        ctx.putImageData(outImageData, 0, 0);

        // Bake "REDACTED" label directly into pixels for labeled bars.
        for (const box of pageBoxes) {
          const preset = REDACTION_STYLE_PRESETS[box.style] ?? REDACTION_STYLE_PRESETS.black;
          if (!preset.drawLabel) continue;
          const bx = box.x * width;
          const by = box.y * height;
          const bw = box.width * width;
          const bh = box.height * height;
          if (bw < 28 || bh < 10) continue;

          const fontSize = Math.max(8, Math.min(bh * 0.56, bw / Math.max(4, labelText.length * 0.72)));
          ctx.save();
          ctx.fillStyle = preset.labelHex;
          ctx.font = `700 ${Math.round(fontSize)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(labelText, bx + bw / 2, by + bh / 2, bw - 4);
          ctx.restore();
        }
      }

      const pngBytes = await canvasToPngBytes(canvas);
      const embedded = await outDoc.embedPng(pngBytes);
      const outPage = outDoc.addPage([baseViewport.width, baseViewport.height]);
      outPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });

      srcPage.cleanup();
    }

    const saved = await outDoc.save({ useObjectStreams: true });
    const outBytes = new Uint8Array(saved);

    return {
      bytes: outBytes,
      pageCount: totalPages,
      redactedPages,
      boxesBurned,
      pixelsErased,
      verifiedClean,
      beforeBytes: sourceBytes.byteLength,
      afterBytes: outBytes.byteLength,
    };
  } catch (err) {
    throw classifyError(err, 'exportFailed');
  } finally {
    if (docState.task) {
      await docState.task.destroy().catch(() => {});
    }
  }
}

/**
 * Generates a crisp 2-page synthetic confidential NDA / HR onboarding PDF
 * containing ONLY clearly fictional demo values (.invalid emails, 555-01xx
 * phone numbers, 000-00-0000 SSN, 4111-1111-1111-1111 Luhn test card,
 * sk-demo-* token, RFC 5737 documentation IPv4, ISO 7064 sample IBAN).
 */
export async function generateSampleConfidentialPdf(): Promise<SampleConfidentialPdf> {
  try {
    const { LineCapStyle, PDFDocument, StandardFonts, rgb } = await import('pdf-lib');

    const doc = await PDFDocument.create();
    doc.setTitle('Confidential NDA & Onboarding Packet (Synthetic Demo)');
    doc.setAuthor('Northwind Demo HR Department');
    doc.setSubject('Sample sensitive document for local rasterized PDF redaction testing');
    doc.setKeywords(['demo', 'confidential', 'nda', 'sample']);
    doc.setCreator('Lumi Synthetic Sample Generator');

    const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
    const fontMono = await doc.embedFont(StandardFonts.Courier);

    const pageW = 612;
    const pageH = 792;
    const margin = 48;
    const contentW = pageW - margin * 2;

    const accent = rgb(0.58, 0.11, 0.15);
    const ink = rgb(0.08, 0.11, 0.16);
    const muted = rgb(0.36, 0.42, 0.5);
    const surface = rgb(0.97, 0.975, 0.985);
    const border = rgb(0.8, 0.84, 0.88);

    const drawHeader = (page: ReturnType<typeof doc.addPage>, badge: string, title: string, sub: string) => {
      page.drawRectangle({
        x: margin,
        y: pageH - margin - 6,
        width: contentW,
        height: 6,
        color: accent,
      });

      page.drawRectangle({
        x: margin,
        y: pageH - margin - 34,
        width: 148,
        height: 18,
        color: accent,
      });
      page.drawText(badge, {
        x: margin + 10,
        y: pageH - margin - 28,
        size: 8.5,
        font: fontBold,
        color: rgb(1, 1, 1),
      });

      page.drawText(title, {
        x: margin,
        y: pageH - margin - 64,
        size: 19,
        font: fontBold,
        color: ink,
      });
      page.drawText(sub, {
        x: margin,
        y: pageH - margin - 81,
        size: 9.5,
        font: fontRegular,
        color: muted,
      });

      page.drawLine({
        start: { x: margin, y: pageH - margin - 94 },
        end: { x: margin + contentW, y: pageH - margin - 94 },
        thickness: 0.9,
        color: border,
        dashArray: [5, 3],
        lineCap: LineCapStyle.Butt,
      });
    };

    const drawFieldRow = (
      page: ReturnType<typeof doc.addPage>,
      y: number,
      label: string,
      value: string,
      mono = false,
    ) => {
      page.drawRectangle({
        x: margin,
        y: y - 10,
        width: contentW,
        height: 36,
        color: surface,
        borderColor: border,
        borderWidth: 0.7,
      });
      page.drawText(label, {
        x: margin + 12,
        y: y + 12,
        size: 7.5,
        font: fontBold,
        color: muted,
      });
      page.drawText(value, {
        x: margin + 12,
        y: y - 2,
        size: mono ? 10.5 : 11,
        font: mono ? fontMono : fontRegular,
        color: ink,
      });
    };

    // ---------------- PAGE 1 ----------------
    const p1 = doc.addPage([pageW, pageH]);
    drawHeader(
      p1,
      'CONFIDENTIAL - DEMO',
      'Mutual NDA & HR Onboarding Form',
      'Page 1 of 2  |  Contains synthetic placeholder identifiers for redaction testing only.',
    );

    drawFieldRow(p1, 610, 'CONTRACTOR FULL NAME (PUBLIC)', 'Jordan Avery (Fictional Demo Record)');
    drawFieldRow(p1, 562, 'PERSONAL EMAIL ADDRESS', 'demo.user@runlumi.invalid', true);
    drawFieldRow(p1, 514, 'MOBILE / CONTACT PHONE', '+1 (555) 010-2099', true);
    drawFieldRow(p1, 466, 'SOCIAL SECURITY / TAX ID', '000-00-0000', true);
    drawFieldRow(p1, 418, 'DATE OF BIRTH (YYYY-MM-DD)', '1990-05-14', true);
    drawFieldRow(p1, 370, 'CORPORATE EXPENSE CARD (TEST LUHN)', '4111-1111-1111-1111', true);

    p1.drawRectangle({
      x: margin,
      y: 230,
      width: contentW,
      height: 112,
      borderColor: accent,
      borderWidth: 1,
      borderDashArray: [6, 4],
      borderLineCap: LineCapStyle.Butt,
      color: rgb(0.995, 0.975, 0.975),
    });
    p1.drawText('CONFIDENTIALITY CLAUSE & CONTACT NOTICE', {
      x: margin + 14,
      y: 320,
      size: 9,
      font: fontBold,
      color: accent,
    });
    p1.drawText(
      'Before sharing this packet with external auditors, redact all personal identifiers,',
      {
        x: margin + 14,
        y: 298,
        size: 9.5,
        font: fontRegular,
        color: ink,
      },
    );
    p1.drawText(
      'payment cards, tax numbers, and email addresses such as alex.morgan@northwind.invalid.',
      {
        x: margin + 14,
        y: 282,
        size: 9.5,
        font: fontRegular,
        color: ink,
      },
    );
    p1.drawText(
      'Project codename for custom search test: PROJECT-NIGHTINGALE',
      {
        x: margin + 14,
        y: 256,
        size: 9.5,
        font: fontMono,
        color: ink,
      },
    );

    p1.drawText('Internal Document Ref: DEMO-NDA-2026-014  |  Page 1 of 2', {
      x: margin,
      y: 52,
      size: 8.5,
      font: fontRegular,
      color: muted,
    });

    // ---------------- PAGE 2 ----------------
    const p2 = doc.addPage([pageW, pageH]);
    drawHeader(
      p2,
      'RESTRICTED ADDENDUM',
      'Banking & Technical Access Credentials',
      'Page 2 of 2  |  Fake credentials generated strictly inside your browser.',
    );

    drawFieldRow(p2, 610, 'DIRECT DEPOSIT IBAN (ISO DEMO)', 'DE89 3704 0044 0532 0130 00', true);
    drawFieldRow(p2, 562, 'SANDBOX API SECRET KEY', 'sk-demo-000000000000', true);
    drawFieldRow(p2, 514, 'TEMPORARY BEARER TOKEN', 'Bearer demo_tok_000000000000', true);
    drawFieldRow(p2, 466, 'INTERNAL GATEWAY IPV4 (RFC 5737)', '198.51.100.42', true);
    drawFieldRow(p2, 418, 'SECURITY DESK PHONE', '555-019-2834', true);
    drawFieldRow(p2, 370, 'SECONDARY BILLING EMAIL', 'billing.demo@runlumi.invalid', true);

    p2.drawLine({
      start: { x: margin, y: 318 },
      end: { x: margin + contentW, y: 318 },
      thickness: 0.9,
      color: border,
      dashArray: [4, 3],
      lineCap: LineCapStyle.Butt,
    });

    p2.drawText('VERIFICATION TIP', {
      x: margin,
      y: 294,
      size: 9,
      font: fontBold,
      color: accent,
    });
    p2.drawText(
      'After downloading the redacted PDF, open it in any viewer and try pressing Ctrl+F or',
      {
        x: margin,
        y: 274,
        size: 9.5,
        font: fontRegular,
        color: ink,
      },
    );
    p2.drawText(
      'dragging to select text under the black bars. Because pages are flattened to raster pixels',
      {
        x: margin,
        y: 258,
        size: 9.5,
        font: fontRegular,
        color: ink,
      },
    );
    p2.drawText(
      'and metadata is stripped, zero original text or hidden secrets remain in the output file.',
      {
        x: margin,
        y: 242,
        size: 9.5,
        font: fontRegular,
        color: ink,
      },
    );

    p2.drawText('Internal Document Ref: DEMO-NDA-2026-014  |  Page 2 of 2', {
      x: margin,
      y: 52,
      size: 8.5,
      font: fontRegular,
      color: muted,
    });

    const saved = await doc.save({ useObjectStreams: true });
    return {
      filename: SAMPLE_CONFIDENTIAL_FILENAME,
      bytes: new Uint8Array(saved),
    };
  } catch (err) {
    throw classifyError(err, 'failed');
  }
}
