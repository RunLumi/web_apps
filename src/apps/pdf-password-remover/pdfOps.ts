import {
  buildUnlockedFilename,
  buildUnlockReport,
  computeCanvasDimensions,
  DEFAULT_SAMPLE_FILENAME,
  DEFAULT_SAMPLE_PASSWORD,
  encodePdfPermissions,
  encryptPdfBytesRC4_128,
  inspectPdfEncryption,
  MAX_PAGES_PROCESS,
  MAX_PDF_BYTES,
  type DpiOption,
  type UnlockReport,
} from './unlockPdf';

export type PdfUnlockErrorCode =
  | 'empty'
  | 'tooLarge'
  | 'notPdf'
  | 'needsPassword'
  | 'wrongPassword'
  | 'tooManyPages'
  | 'canvas'
  | 'export'
  | 'corrupt';

export class PdfUnlockError extends Error {
  readonly code: PdfUnlockErrorCode;
  constructor(code: PdfUnlockErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfUnlockError';
    this.code = code;
  }
}

export type UnlockPdfResult = {
  bytes: Uint8Array<ArrayBuffer>;
  pageCount: number;
  previewDataUrl: string;
  report: UnlockReport;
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
      // Leave unset if URL resolution is unavailable.
    }
  }
  return pdfjs;
}

export function assertValidPdfHeader(bytes: Uint8Array): void {
  if (bytes.byteLength === 0) {
    throw new PdfUnlockError('empty');
  }
  if (bytes.byteLength > MAX_PDF_BYTES) {
    throw new PdfUnlockError('tooLarge');
  }
  const probeLen = Math.min(bytes.byteLength, 1024);
  let header = '';
  for (let i = 0; i < probeLen; i += 1) {
    header += String.fromCharCode(bytes[i]);
  }
  if (!header.includes('%PDF-')) {
    throw new PdfUnlockError('notPdf');
  }
}

function classifyPdfError(err: unknown, hadPassword: boolean): PdfUnlockError {
  if (err instanceof PdfUnlockError) return err;
  const name = err instanceof Error ? err.name : '';
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? (err as { code?: unknown }).code
      : undefined;
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();

  if (name === 'PasswordException' || msg.includes('password')) {
    // pdfjs-dist PasswordResponses: NEED_PASSWORD = 1, INCORRECT_PASSWORD = 2
    if (code === 2 || msg.includes('incorrect') || (hadPassword && code !== 1)) {
      return new PdfUnlockError('wrongPassword', msg);
    }
    return new PdfUnlockError('needsPassword', msg);
  }
  return new PdfUnlockError('corrupt', msg);
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array<ArrayBuffer> {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    throw new PdfUnlockError('export');
  }
  const base64 = dataUrl.slice(commaIdx + 1);
  const binary = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Authenticates an encrypted PDF with the user-supplied password using pdfjs-dist
 * (supporting RC4-40, RC4-128, AES-128, and AES-256) and rebuilds a fresh, unencrypted
 * PDF via pdf-lib with zero `/Encrypt` dictionary and full permissions restored.
 */
export async function unlockPdfToCleanBytes(params: {
  bytes: Uint8Array;
  filename: string;
  password: string;
  dpi: DpiOption;
  onProgress?: (done: number, total: number, pageNumber: number) => void;
}): Promise<UnlockPdfResult> {
  assertValidPdfHeader(params.bytes);
  const beforeInfo = inspectPdfEncryption(params.bytes);
  const outputFilename = buildUnlockedFilename(params.filename);

  const pdfjs = await loadPdfJs();
  const safeBytes = new Uint8Array(params.bytes);
  const docState: { task: ReturnType<typeof pdfjs.getDocument> | null } = {
    task: null,
  };

  try {
    const task = pdfjs.getDocument({
      data: safeBytes,
      password: params.password,
      useSystemFonts: true,
    });
    docState.task = task;
    const doc = await task.promise;

    if (doc.numPages <= 0) {
      throw new PdfUnlockError('corrupt');
    }
    if (doc.numPages > MAX_PAGES_PROCESS) {
      throw new PdfUnlockError('tooManyPages');
    }

    const { PDFDocument } = await import('pdf-lib');
    const outDoc = await PDFDocument.create();
    outDoc.setTitle(outputFilename.replace(/\.pdf$/i, ''));
    outDoc.setCreator('Lumi Web Apps — PDF Password Remover');
    outDoc.setProducer('pdf-lib (local in-browser)');

    let previewDataUrl = '';
    const totalPages = doc.numPages;

    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
      const page = await doc.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const dims = computeCanvasDimensions(baseViewport.width, baseViewport.height, params.dpi);
      const viewport = page.getViewport({ scale: dims.scale });

      const canvas = document.createElement('canvas');
      canvas.width = dims.widthPx;
      canvas.height = dims.heightPx;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        page.cleanup();
        throw new PdfUnlockError('canvas');
      }

      // Paint pure white sheet behind page contents before rendering.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvasContext: ctx,
        canvas,
        viewport,
      }).promise;

      if (pageNumber === 1) {
        const thumbMaxW = 460;
        const thumbScale = Math.min(1, thumbMaxW / canvas.width);
        const thumbCanvas = document.createElement('canvas');
        thumbCanvas.width = Math.max(1, Math.round(canvas.width * thumbScale));
        thumbCanvas.height = Math.max(1, Math.round(canvas.height * thumbScale));
        const tctx = thumbCanvas.getContext('2d');
        if (tctx) {
          tctx.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
          previewDataUrl = thumbCanvas.toDataURL('image/png');
        }
        thumbCanvas.width = 0;
        thumbCanvas.height = 0;
      }

      // Encode rendered page cleanly as high-quality JPEG (or PNG if tiny/alpha-safe; white fill guarantees opaque).
      const jpgUrl = canvas.toDataURL('image/jpeg', 0.92);
      const jpgBytes = dataUrlToUint8Array(jpgUrl);
      const embedded = await outDoc.embedJpg(new Uint8Array(jpgBytes));

      const outPage = outDoc.addPage([
        Math.max(1, baseViewport.width),
        Math.max(1, baseViewport.height),
      ]);
      outPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: Math.max(1, baseViewport.width),
        height: Math.max(1, baseViewport.height),
      });

      page.cleanup();
      canvas.width = 0;
      canvas.height = 0;

      if (params.onProgress) {
        params.onProgress(pageNumber, totalPages, pageNumber);
      }
    }

    const saved = await outDoc.save({ useObjectStreams: false });
    const cleanBytes = new Uint8Array(saved);
    const afterInfo = inspectPdfEncryption(cleanBytes);

    return {
      bytes: cleanBytes,
      pageCount: totalPages,
      previewDataUrl,
      report: buildUnlockReport({
        before: beforeInfo,
        after: afterInfo,
        pageCount: totalPages,
        inputSizeBytes: params.bytes.byteLength,
        outputSizeBytes: cleanBytes.byteLength,
        dpi: params.dpi,
        outputFilename,
      }),
    };
  } catch (err) {
    throw classifyPdfError(err, params.password.length > 0);
  } finally {
    if (docState.task) {
      await docState.task.destroy().catch(() => {});
    }
  }
}

/**
 * Generates a real ISO 32000-1 RC4-128 (V=2, R=3) password-protected 2-page sample PDF
 * with restricted permissions so users can immediately test inspection, wrong-password
 * rejection, and local password removal without uploading their own file.
 */
export async function generateSampleEncryptedPdfBytes(
  password = DEFAULT_SAMPLE_PASSWORD,
): Promise<{
  bytes: Uint8Array<ArrayBuffer>;
  filename: string;
  password: string;
}> {
  const { LineCapStyle, PDFDocument, StandardFonts, degrees, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  doc.setTitle('Confidential Quarterly Statement — RC4-128 Demo');
  doc.setAuthor('Lumi Web Apps');
  doc.setSubject('Password-protected sample PDF (ISO 32000-1 Standard Security Handler V=2 R=3)');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageW = 595.28;
  const pageH = 841.89;
  const margin = 46;

  const navy = rgb(0.08, 0.16, 0.29);
  const blue = rgb(0.14, 0.42, 0.85);
  const teal = rgb(0.05, 0.58, 0.56);
  const amber = rgb(0.86, 0.52, 0.08);
  const ink = rgb(0.12, 0.16, 0.23);
  const slate = rgb(0.35, 0.42, 0.52);

  // Page 1: Confidential Statement Header + Metrics + Summary Table
  const p1 = doc.addPage([pageW, pageH]);
  p1.drawRectangle({ x: 0, y: pageH - 132, width: pageW, height: 132, color: navy });
  p1.drawRectangle({ x: 0, y: pageH - 139, width: pageW, height: 7, color: teal });

  p1.drawText('CONFIDENTIAL STATEMENT', {
    x: margin,
    y: pageH - 64,
    size: 22,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  p1.drawText('RC4-128 Password-Protected Sample Document (Page 1 of 2)', {
    x: margin,
    y: pageH - 94,
    size: 11,
    font: fontRegular,
    color: rgb(0.76, 0.86, 0.96),
  });
  p1.drawRectangle({
    x: pageW - margin - 118,
    y: pageH - 110,
    width: 118,
    height: 24,
    color: amber,
  });
  p1.drawText('ENCRYPTED PDF', {
    x: pageW - margin - 104,
    y: pageH - 102,
    size: 9.5,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  // Security summary callout
  p1.drawRectangle({
    x: margin,
    y: pageH - 252,
    width: pageW - margin * 2,
    height: 82,
    color: rgb(0.95, 0.97, 1),
    borderColor: blue,
    borderWidth: 1.5,
    borderDashArray: [6, 3],
    borderLineCap: LineCapStyle.Butt,
  });
  p1.drawText('Encryption Handler: /Standard (V=2, R=3, 128-bit RC4)', {
    x: margin + 16,
    y: pageH - 196,
    size: 11,
    font: fontBold,
    color: navy,
  });
  p1.drawText(
    'Restricted Flags: Copy, Modify, Annotate, Form Fill, Page Assembly, and High-Res Print are locked.',
    {
      x: margin + 16,
      y: pageH - 218,
      size: 9.5,
      font: fontRegular,
      color: slate,
      maxWidth: pageW - margin * 2 - 32,
    },
  );
  p1.drawText(
    'If you are viewing this rendered page, your valid password unlocked the PDF cleanly in browser memory.',
    {
      x: margin + 16,
      y: pageH - 236,
      size: 9.5,
      font: fontBold,
      color: teal,
    },
  );

  // Sample financial table
  const tableTop = pageH - 294;
  const rowH = 38;
  const rows = [
    ['Account Line', 'Period', 'Amount', 'Status'],
    ['Operating Reserve', 'Q4 2026', '$48,250.00', 'Verified'],
    ['Cloud Infrastructure', 'Q4 2026', '$6,840.00', 'Approved'],
    ['Security Audit Retainer', 'Q4 2026', '$12,500.00', 'Paid'],
    ['R&D Hardware Pool', 'Q4 2026', '$9,120.00', 'Scheduled'],
    ['Closing Balance', 'Dec 31, 2026', '$76,710.00', 'Reconciled'],
  ];
  const colX = [margin, margin + 205, margin + 315, margin + 415];
  rows.forEach((cols, rIdx) => {
    const ry = tableTop - rIdx * rowH;
    const isHead = rIdx === 0;
    const isTotal = rIdx === rows.length - 1;
    p1.drawRectangle({
      x: margin,
      y: ry - rowH,
      width: pageW - margin * 2,
      height: rowH,
      color: isHead ? navy : isTotal ? rgb(0.92, 0.96, 0.98) : rIdx % 2 === 0 ? rgb(0.97, 0.98, 1) : rgb(1, 1, 1),
      borderColor: rgb(0.82, 0.86, 0.92),
      borderWidth: 0.75,
    });
    cols.forEach((text, cIdx) => {
      p1.drawText(text, {
        x: colX[cIdx] + 10,
        y: ry - 23,
        size: isHead ? 9.5 : 10,
        font: isHead || isTotal ? fontBold : fontRegular,
        color: isHead ? rgb(1, 1, 1) : cIdx === 3 && !isHead ? teal : ink,
      });
    });
  });

  // Diagonal stamp
  p1.drawRectangle({
    x: 195,
    y: 165,
    width: 218,
    height: 60,
    borderColor: teal,
    borderWidth: 3,
    borderDashArray: [8, 4],
    borderLineCap: LineCapStyle.Butt,
    rotate: degrees(14),
  });
  p1.drawText('UNLOCKED COPY', {
    x: 214,
    y: 194,
    size: 20,
    font: fontBold,
    color: teal,
    rotate: degrees(14),
  });

  p1.drawText('Lumi Local PDF Password Remover  |  Sample Page 1 of 2', {
    x: margin,
    y: 38,
    size: 8.5,
    font: fontRegular,
    color: slate,
  });

  // Page 2: Authorization Notes
  const p2 = doc.addPage([pageW, pageH]);
  p2.drawRectangle({ x: margin, y: pageH - 96, width: pageW - margin * 2, height: 48, color: blue });
  p2.drawText('SECURITY & PRIVACY VERIFICATION NOTES', {
    x: margin + 16,
    y: pageH - 76,
    size: 14,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  const notes = [
    '1. Client-Side Decryption: Password authentication and PDF rebuilding happen strictly inside your browser tab.',
    '2. Authorized Use Only: This tool only unlocks documents when you already know the valid password.',
    '3. Permissions Cleared: After rebuilding, the new PDF has no /Encrypt dictionary and allows printing, copying, and editing.',
    '4. Visual Fidelity: Every page is re-rendered cleanly onto an unencrypted PDF canvas at your chosen DPI (150 / 200 / 300).',
    '5. Zero Uploads: Your password, raw bytes, and unlocked output never leave your device.',
  ];
  notes.forEach((line, idx) => {
    p2.drawText(line, {
      x: margin,
      y: pageH - 148 - idx * 44,
      size: 10.5,
      font: fontRegular,
      color: ink,
      maxWidth: pageW - margin * 2,
      lineHeight: 16,
    });
  });

  p2.drawLine({
    start: { x: margin, y: 260 },
    end: { x: pageW - margin, y: 260 },
    thickness: 1.5,
    color: slate,
    dashArray: [5, 4],
    lineCap: LineCapStyle.Butt,
  });
  p2.drawText('Document Reference: LUMI-SAMPLE-RC4-128  |  Password Verified Locally', {
    x: margin,
    y: 232,
    size: 9.5,
    font: fontBold,
    color: navy,
  });
  p2.drawText('Lumi Local PDF Password Remover  |  Sample Page 2 of 2', {
    x: margin,
    y: 38,
    size: 8.5,
    font: fontRegular,
    color: slate,
  });

  // Save classic uncompressed object structure so our pure-TS RC4-128 encryptor applies cleanly.
  const rawPdf = await doc.save({ useObjectStreams: false });
  const permissionsMask = encodePdfPermissions({
    canPrint: true,
    canModify: false,
    canCopy: false,
    canAnnotate: false,
    canFillForms: false,
    canExtractAccessible: true,
    canAssemble: false,
    canPrintHighRes: false,
  });

  const encryptedBytes = encryptPdfBytesRC4_128(new Uint8Array(rawPdf), {
    userPassword: password,
    ownerPassword: `${password}-owner`,
    permissionsMask,
  });

  return {
    bytes: encryptedBytes,
    filename: DEFAULT_SAMPLE_FILENAME,
    password,
  };
}
