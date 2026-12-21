import {
  computeImpositionPlan,
  DEMO_PAGE_HEIGHT_PT,
  DEMO_PAGE_WIDTH_PT,
  DEMO_ZINE_FILENAME,
  DEMO_ZINE_PAGE_COUNT,
  sanitizeWinAnsi,
  type ImpositionConfig,
  type ImpositionPlan,
  type SourceDocumentInfo,
} from './imposition';

export interface LoadedPdfDocument {
  info: SourceDocumentInfo;
  bytes: Uint8Array;
  pageSizes: Array<{ widthPt: number; heightPt: number; rotation: number }>;
}

export interface ImposedPdfResult {
  bytes: Uint8Array;
  plan: ImpositionPlan;
}

export interface ImposePdfLabels {
  creatorApp: string;
}

export class PdfLoadError extends Error {
  readonly code: 'encrypted' | 'empty' | 'corrupt';
  constructor(code: 'encrypted' | 'empty' | 'corrupt', message: string) {
    super(message);
    this.code = code;
  }
}

function getEffectivePageSize(page: {
  getCropBox: () => { x: number; y: number; width: number; height: number };
  getRotation: () => { angle: number };
}): { widthPt: number; heightPt: number; rotation: number } {
  const box = page.getCropBox();
  const rawRot = ((page.getRotation().angle % 360) + 360) % 360;
  const swapped = rawRot === 90 || rawRot === 270;
  return {
    widthPt: swapped ? box.height : box.width,
    heightPt: swapped ? box.width : box.height,
    rotation: rawRot,
  };
}

/**
 * Generates an editorial 8-page half-letter (5.5 x 8.5 in) vector zine PDF
 * entirely in browser memory using pdf-lib. Ready to impose 2-up at 100% scale.
 */
export async function createDemoZinePdf(): Promise<LoadedPdfDocument> {
  const { PDFDocument, StandardFonts, rgb, LineCapStyle } = await import('pdf-lib');

  const W = DEMO_PAGE_WIDTH_PT; // 396 pt (5.5 in)
  const H = DEMO_PAGE_HEIGHT_PT; // 612 pt (8.5 in)

  const doc = await PDFDocument.create();
  doc.setTitle('Lumi Field Guide - 8-Page Demo Zine');
  doc.setCreator('RunLumi Booklet Imposition Maker');
  doc.setProducer('pdf-lib');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await doc.embedFont(StandardFonts.Courier);

  const navy = rgb(0.09, 0.145, 0.33);
  const navyDeep = rgb(0.055, 0.09, 0.22);
  const cream = rgb(0.973, 0.961, 0.937);
  const paper = rgb(0.99, 0.985, 0.97);
  const teal = rgb(0.059, 0.463, 0.431);
  const terracotta = rgb(0.761, 0.255, 0.047);
  const forest = rgb(0.082, 0.502, 0.239);
  const slate = rgb(0.2, 0.255, 0.333);
  const amber = rgb(0.96, 0.72, 0.28);
  const ink = rgb(0.11, 0.15, 0.22);
  const muted = rgb(0.42, 0.47, 0.54);

  const drawFolio = (
    page: ReturnType<typeof doc.addPage>,
    num: number,
    darkBg: boolean,
    label: string,
  ) => {
    const color = darkBg ? rgb(0.85, 0.89, 0.96) : muted;
    page.drawLine({
      start: { x: 28, y: 40 },
      end: { x: W - 28, y: 40 },
      thickness: 0.6,
      color: darkBg ? rgb(0.32, 0.4, 0.58) : rgb(0.82, 0.84, 0.87),
      lineCap: LineCapStyle.Butt,
    });
    const isLeftPage = num % 2 === 0;
    page.drawText(sanitizeWinAnsi(label), {
      x: isLeftPage ? W - 28 - fontMono.widthOfTextAtSize(label, 7.5) : 28,
      y: 25,
      size: 7.5,
      font: fontMono,
      color,
    });
    const numStr = String(num).padStart(2, '0');
    page.drawText(numStr, {
      x: isLeftPage ? 28 : W - 28 - fontBold.widthOfTextAtSize(numStr, 9),
      y: 24,
      size: 9,
      font: fontBold,
      color: darkBg ? amber : ink,
    });
  };

  // === PAGE 1: FRONT COVER ===
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: navy });
    p.drawRectangle({ x: 0, y: 0, width: 14, height: H, color: amber });
    p.drawRectangle({
      x: 28,
      y: 54,
      width: W - 56,
      height: H - 82,
      borderColor: rgb(0.34, 0.45, 0.68),
      borderWidth: 1,
    });
    p.drawText('ISSUE 01  /  8-PAGE MINI ZINE', {
      x: 44,
      y: H - 64,
      size: 8.5,
      font: fontMono,
      color: amber,
    });
    p.drawText('LUMI', {
      x: 42,
      y: H - 152,
      size: 64,
      font: fontBold,
      color: cream,
    });
    p.drawText('FIELD', {
      x: 42,
      y: H - 208,
      size: 54,
      font: fontBold,
      color: cream,
    });
    p.drawText('GUIDE', {
      x: 42,
      y: H - 264,
      size: 54,
      font: fontBold,
      color: amber,
    });
    p.drawText('BOOKLET IMPOSITION & PRINT CRAFT', {
      x: 44,
      y: H - 294,
      size: 10,
      font: fontRegular,
      color: rgb(0.78, 0.84, 0.94),
    });

    // Geometric compass emblem
    const cx = W * 0.56;
    const cy = 190;
    p.drawCircle({ x: cx, y: cy, size: 78, color: navyDeep });
    p.drawCircle({ x: cx, y: cy, size: 78, borderColor: amber, borderWidth: 1.4 });
    p.drawCircle({ x: cx, y: cy, size: 54, borderColor: rgb(0.45, 0.6, 0.85), borderWidth: 0.9 });
    p.drawCircle({ x: cx, y: cy, size: 22, color: amber });
    p.drawLine({
      start: { x: cx - 92, y: cy },
      end: { x: cx + 92, y: cy },
      thickness: 0.8,
      color: rgb(0.55, 0.7, 0.92),
      lineCap: LineCapStyle.Butt,
    });
    p.drawLine({
      start: { x: cx, y: cy - 92 },
      end: { x: cx, y: cy + 92 },
      thickness: 0.8,
      color: rgb(0.55, 0.7, 0.92),
      lineCap: LineCapStyle.Butt,
    });

    p.drawText('01', {
      x: 44,
      y: 74,
      size: 38,
      font: fontBold,
      color: rgb(0.24, 0.34, 0.56),
    });
    drawFolio(p, 1, true, 'FRONT COVER');
  }

  // === PAGE 2: INSIDE FRONT COVER ===
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: cream });
    p.drawText('HOW TO FOLD', {
      x: 34,
      y: H - 68,
      size: 24,
      font: fontBold,
      color: navy,
    });
    p.drawText('Quick saddle-stitch bench checklist', {
      x: 34,
      y: H - 88,
      size: 10.5,
      font: fontRegular,
      color: muted,
    });

    const steps = [
      ['STEP 01', 'Print at 100% / Actual Size on duplex printer.'],
      ['STEP 02', 'Flip on SHORT edge for landscape 2-up sheets.'],
      ['STEP 03', 'Stack Sheet 1 under Sheet 2 in exact order.'],
      ['STEP 04', 'Fold down the dashed center spine & staple.'],
    ];
    let sy = H - 140;
    for (const [tag, body] of steps) {
      p.drawRectangle({
        x: 34,
        y: sy - 42,
        width: W - 68,
        height: 54,
        color: paper,
        borderColor: rgb(0.84, 0.82, 0.77),
        borderWidth: 0.9,
      });
      p.drawText(tag, { x: 48, y: sy - 8, size: 8.5, font: fontMono, color: terracotta });
      p.drawText(body, { x: 48, y: sy - 26, size: 10, font: fontRegular, color: ink });
      sy -= 70;
    }

    // Mini fold diagram
    p.drawRectangle({
      x: 78,
      y: 120,
      width: 240,
      height: 112,
      color: rgb(0.92, 0.91, 0.87),
      borderColor: navy,
      borderWidth: 1.2,
    });
    p.drawLine({
      start: { x: 198, y: 112 },
      end: { x: 198, y: 240 },
      thickness: 1.2,
      color: terracotta,
      dashArray: [4, 3],
      lineCap: LineCapStyle.Butt,
    });
    p.drawText('8', { x: 132, y: 168, size: 22, font: fontBold, color: navy });
    p.drawText('1', { x: 252, y: 168, size: 22, font: fontBold, color: navy });
    p.drawText('SHEET 1 FRONT', { x: 146, y: 98, size: 8, font: fontMono, color: muted });

    drawFolio(p, 2, false, 'INSIDE FRONT');
  }

  // === PAGE 3: PAPER STOCK ===
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: paper });
    p.drawRectangle({ x: 0, y: H - 150, width: W, height: 150, color: teal });
    p.drawText('CHAPTER 01', { x: 34, y: H - 56, size: 9, font: fontMono, color: amber });
    p.drawText('PAPER STOCK', { x: 34, y: H - 96, size: 32, font: fontBold, color: cream });
    p.drawText('Choosing thickness for crisp folds', {
      x: 34,
      y: H - 122,
      size: 11,
      font: fontRegular,
      color: rgb(0.84, 0.95, 0.93),
    });

    const stocks: Array<{ gsm: string; note: string; width: number }> = [
      { gsm: '80 gsm', note: 'Everyday copy paper — minimal creep', width: 120 },
      { gsm: '100 gsm', note: 'Smooth zine interior — sharp color', width: 168 },
      { gsm: '120 gsm', note: 'Heavy text weight — slight creep', width: 218 },
      { gsm: '160 gsm', note: 'Matte cardstock cover stock', width: 274 },
    ];
    let by = H - 220;
    for (const s of stocks) {
      p.drawText(s.gsm, { x: 34, y: by, size: 12, font: fontBold, color: teal });
      p.drawText(s.note, { x: 110, y: by, size: 9.5, font: fontRegular, color: ink });
      p.drawRectangle({ x: 34, y: by - 22, width: W - 68, height: 11, color: rgb(0.91, 0.93, 0.93) });
      p.drawRectangle({ x: 34, y: by - 22, width: s.width, height: 11, color: teal });
      by -= 72;
    }

    p.drawText('03', { x: 34, y: 74, size: 52, font: fontBold, color: rgb(0.85, 0.91, 0.9) });
    drawFolio(p, 3, false, 'PAPER STOCK');
  }

  // === PAGE 4: LEFT CENTERFOLD ===
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: terracotta });
    p.drawText('CHAPTER 02  /  SPINE SPREAD', {
      x: 34,
      y: H - 56,
      size: 9,
      font: fontMono,
      color: cream,
    });
    p.drawText('CREEP', { x: 34, y: H - 110, size: 46, font: fontBold, color: cream });
    p.drawText('MATH', { x: 34, y: H - 154, size: 46, font: fontBold, color: amber });
    p.drawText('Inner sheets shift slightly outward', {
      x: 34,
      y: H - 186,
      size: 11,
      font: fontRegular,
      color: cream,
    });
    p.drawText('as folded signatures stack together.', {
      x: 34,
      y: H - 202,
      size: 11,
      font: fontRegular,
      color: cream,
    });

    // Left half of continuous arch meeting Page 5 at x = W
    p.drawCircle({ x: W, y: 210, size: 155, borderColor: cream, borderWidth: 16 });
    p.drawCircle({ x: W, y: 210, size: 108, borderColor: amber, borderWidth: 10 });
    p.drawCircle({ x: W, y: 210, size: 60, color: navyDeep });

    drawFolio(p, 4, true, 'CENTERFOLD LEFT');
  }

  // === PAGE 5: RIGHT CENTERFOLD ===
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: terracotta });
    p.drawText('MATCHES PAGE 04 ACROSS FOLD', {
      x: 34,
      y: H - 56,
      size: 9,
      font: fontMono,
      color: cream,
    });
    p.drawText('04 + 05', { x: 34, y: H - 110, size: 46, font: fontBold, color: amber });
    p.drawText('ALIGN', { x: 34, y: H - 154, size: 46, font: fontBold, color: cream });
    p.drawText('Use progressive creep (0.1-0.25 mm)', {
      x: 34,
      y: H - 186,
      size: 11,
      font: fontRegular,
      color: cream,
    });
    p.drawText('to keep outer margins balanced.', {
      x: 34,
      y: H - 202,
      size: 11,
      font: fontRegular,
      color: cream,
    });

    // Right half of continuous arch meeting Page 4 at x = 0
    p.drawCircle({ x: 0, y: 210, size: 155, borderColor: cream, borderWidth: 16 });
    p.drawCircle({ x: 0, y: 210, size: 108, borderColor: amber, borderWidth: 10 });
    p.drawCircle({ x: 0, y: 210, size: 60, color: navyDeep });

    drawFolio(p, 5, true, 'CENTERFOLD RIGHT');
  }

  // === PAGE 6: DUPLEX CHECK ===
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: paper });
    p.drawRectangle({ x: 0, y: H - 150, width: W, height: 150, color: forest });
    p.drawText('CHAPTER 03', { x: 34, y: H - 56, size: 9, font: fontMono, color: amber });
    p.drawText('DUPLEX CHECK', { x: 34, y: H - 96, size: 30, font: fontBold, color: cream });
    p.drawText('Short-edge vs. Long-edge binding', {
      x: 34,
      y: H - 122,
      size: 11,
      font: fontRegular,
      color: rgb(0.86, 0.96, 0.89),
    });

    // Landscape box = SHORT EDGE
    p.drawRectangle({
      x: 34,
      y: 268,
      width: W - 68,
      height: 132,
      color: rgb(0.93, 0.97, 0.94),
      borderColor: forest,
      borderWidth: 1.4,
    });
    p.drawText('LANDSCAPE 2-UP BOOKLET', { x: 50, y: 374, size: 10, font: fontBold, color: forest });
    p.drawText('Choose: Flip on SHORT edge', { x: 50, y: 356, size: 11, font: fontBold, color: ink });
    p.drawText('Keeps front & back spreads upright after folding.', {
      x: 50,
      y: 338,
      size: 9.2,
      font: fontRegular,
      color: muted,
    });
    p.drawRectangle({
      x: 118,
      y: 284,
      width: 152,
      height: 40,
      color: paper,
      borderColor: forest,
      borderWidth: 1,
    });
    p.drawLine({
      start: { x: 194, y: 280 },
      end: { x: 194, y: 328 },
      thickness: 1.2,
      color: terracotta,
      dashArray: [3, 2],
      lineCap: LineCapStyle.Butt,
    });

    // Portrait box = LONG EDGE
    p.drawRectangle({
      x: 34,
      y: 110,
      width: W - 68,
      height: 132,
      color: rgb(0.95, 0.96, 0.97),
      borderColor: slate,
      borderWidth: 1.2,
    });
    p.drawText('PORTRAIT 4-UP / 9-UP HANDOUT', { x: 50, y: 216, size: 10, font: fontBold, color: slate });
    p.drawText('Choose: Flip on LONG edge', { x: 50, y: 198, size: 11, font: fontBold, color: ink });
    p.drawText('Matches standard binder and book-style turns.', {
      x: 50,
      y: 180,
      size: 9.2,
      font: fontRegular,
      color: muted,
    });
    p.drawRectangle({
      x: 162,
      y: 122,
      width: 68,
      height: 48,
      color: paper,
      borderColor: slate,
      borderWidth: 1,
    });

    drawFolio(p, 6, false, 'DUPLEX CHECK');
  }

  // === PAGE 7: NOTES & COLOPHON ===
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: cream });
    p.drawText('PRINT NOTES', { x: 34, y: H - 64, size: 22, font: fontBold, color: slate });
    p.drawText('Test sheet calibration & stock log', {
      x: 34,
      y: H - 84,
      size: 9.5,
      font: fontRegular,
      color: muted,
    });

    // Clean dot grid
    for (let x = 44; x <= W - 44; x += 24) {
      for (let y = 160; y <= H - 120; y += 24) {
        p.drawCircle({ x, y, size: 1.1, color: rgb(0.7, 0.72, 0.74) });
      }
    }

    p.drawRectangle({
      x: 34,
      y: 66,
      width: W - 68,
      height: 68,
      color: slate,
    });
    p.drawText('COLOPHON', { x: 48, y: 114, size: 8.5, font: fontMono, color: amber });
    p.drawText('Size: 5.5 x 8.5 in (Half-Letter) · 8 pages', {
      x: 48,
      y: 96,
      size: 9.5,
      font: fontRegular,
      color: cream,
    });
    p.drawText('Generated locally inside RunLumi Web Apps.', {
      x: 48,
      y: 80,
      size: 9,
      font: fontRegular,
      color: rgb(0.8, 0.85, 0.91),
    });

    drawFolio(p, 7, false, 'NOTES');
  }

  // === PAGE 8: BACK COVER ===
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: navy });
    p.drawRectangle({ x: W - 14, y: 0, width: 14, height: H, color: amber });
    p.drawRectangle({
      x: 28,
      y: 54,
      width: W - 56,
      height: H - 82,
      borderColor: rgb(0.34, 0.45, 0.68),
      borderWidth: 1,
    });
    p.drawText('BACK COVER', { x: 44, y: H - 64, size: 9, font: fontMono, color: amber });
    p.drawText('SADDLE-STITCH', { x: 44, y: H - 122, size: 30, font: fontBold, color: cream });
    p.drawText('READY TO FOLD', { x: 44, y: H - 154, size: 22, font: fontBold, color: amber });

    p.drawText('Outer Sheet 1 Front pairs this back cover', {
      x: 44,
      y: H - 200,
      size: 10.5,
      font: fontRegular,
      color: rgb(0.82, 0.88, 0.96),
    });
    p.drawText('right beside Front Cover (Page 01).', {
      x: 44,
      y: H - 216,
      size: 10.5,
      font: fontRegular,
      color: rgb(0.82, 0.88, 0.96),
    });

    p.drawText('08', {
      x: W - 102,
      y: 196,
      size: 52,
      font: fontBold,
      color: rgb(0.24, 0.34, 0.56),
    });

    // Stylized barcode motif
    p.drawRectangle({ x: 44, y: 78, width: 120, height: 50, color: cream });
    const barPattern = [2, 1, 3, 1, 2, 2, 1, 1, 3, 2, 1, 2, 1, 3, 1, 1, 2, 1, 2, 1, 3];
    let bx = 54;
    for (let i = 0; i < barPattern.length; i += 1) {
      const bw = barPattern[i] * 2.1;
      if (i % 2 === 0 && bx + bw < 156) {
        p.drawRectangle({ x: bx, y: 88, width: bw, height: 32, color: navyDeep });
      }
      bx += bw + 1.5;
    }

    drawFolio(p, 8, true, 'BACK COVER');
  }

  const bytes = await doc.save();
  return {
    bytes,
    info: {
      filename: DEMO_ZINE_FILENAME,
      pageCount: DEMO_ZINE_PAGE_COUNT,
      widthPt: W,
      heightPt: H,
      isDemo: true,
    },
    pageSizes: Array.from({ length: DEMO_ZINE_PAGE_COUNT }, () => ({
      widthPt: W,
      heightPt: H,
      rotation: 0,
    })),
  };
}

/**
 * Loads a user-selected local PDF and reads its page count and visual dimensions.
 */
export async function inspectUploadedPdf(
  bytes: Uint8Array,
  filename: string,
): Promise<LoadedPdfDocument> {
  const { PDFDocument } = await import('pdf-lib');

  let doc;
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/encrypt/i.test(msg)) {
      throw new PdfLoadError('encrypted', 'PDF is encrypted');
    }
    throw new PdfLoadError('corrupt', msg);
  }

  const pages = doc.getPages();
  if (pages.length === 0) {
    throw new PdfLoadError('empty', 'PDF has no pages');
  }

  const pageSizes = pages.map((p) => getEffectivePageSize(p));
  const first = pageSizes[0];

  return {
    bytes,
    pageSizes,
    info: {
      filename: filename || 'document.pdf',
      pageCount: pages.length,
      widthPt: first.widthPt,
      heightPt: first.heightPt,
      isDemo: false,
    },
  };
}

/**
 * Imposes any source PDF into a print-ready booklet or N-up handout PDF
 * with clipped cell regions, creep compensation, center fold line, optional
 * cell borders, and optional corner crop marks.
 */
export async function buildImposedPdf(
  sourceBytes: Uint8Array,
  sourceInfo: SourceDocumentInfo,
  config: ImpositionConfig,
  labels: ImposePdfLabels,
): Promise<ImposedPdfResult> {
  const {
    PDFDocument,
    rgb,
    degrees,
    LineCapStyle,
    pushGraphicsState,
    popGraphicsState,
    rectangle,
    clip,
    endPath,
  } = await import('pdf-lib');

  const srcDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: false });
  const srcPages = srcDoc.getPages();
  if (srcPages.length === 0) {
    throw new PdfLoadError('empty', 'PDF has no pages');
  }

  const firstSize = getEffectivePageSize(srcPages[0]);
  const plan = computeImpositionPlan(
    {
      ...sourceInfo,
      pageCount: srcPages.length,
      widthPt: firstSize.widthPt,
      heightPt: firstSize.heightPt,
    },
    config,
  );

  const outDoc = await PDFDocument.create();
  outDoc.setTitle(
    sanitizeWinAnsi(
      config.mode === 'booklet'
        ? `${sourceInfo.filename} - Saddle-Stitch Booklet`
        : `${sourceInfo.filename} - ${config.nupCount}-Up Handout`,
    ),
  );
  outDoc.setCreator(sanitizeWinAnsi(labels.creatorApp));
  outDoc.setProducer('pdf-lib');

  // Embed each source page once (handling rotation normalization if needed).
  const embeddedPages: Array<{
    embedded: Awaited<ReturnType<typeof outDoc.embedPage>>;
    widthPt: number;
    heightPt: number;
  }> = [];

  for (const srcPage of srcPages) {
    const rawBox = srcPage.getCropBox();
    const rawRot = ((srcPage.getRotation().angle % 360) + 360) % 360;
    const eff = getEffectivePageSize(srcPage);

    if (rawRot === 0) {
      const embedded = await outDoc.embedPage(srcPage, {
        left: rawBox.x,
        bottom: rawBox.y,
        right: rawBox.x + rawBox.width,
        top: rawBox.y + rawBox.height,
      });
      embeddedPages.push({ embedded, widthPt: eff.widthPt, heightPt: eff.heightPt });
    } else {
      const normDoc = await PDFDocument.create();
      const normPage = normDoc.addPage([eff.widthPt, eff.heightPt]);
      const rawEmbed = await normDoc.embedPage(srcPage, {
        left: rawBox.x,
        bottom: rawBox.y,
        right: rawBox.x + rawBox.width,
        top: rawBox.y + rawBox.height,
      });

      if (rawRot === 90) {
        normPage.drawPage(rawEmbed, {
          x: eff.widthPt,
          y: 0,
          width: rawBox.width,
          height: rawBox.height,
          rotate: degrees(90),
        });
      } else if (rawRot === 180) {
        normPage.drawPage(rawEmbed, {
          x: eff.widthPt,
          y: eff.heightPt,
          width: rawBox.width,
          height: rawBox.height,
          rotate: degrees(180),
        });
      } else {
        normPage.drawPage(rawEmbed, {
          x: 0,
          y: eff.heightPt,
          width: rawBox.width,
          height: rawBox.height,
          rotate: degrees(270),
        });
      }
      const normBytes = await normDoc.save();
      const loadedNorm = await PDFDocument.load(normBytes);
      const embedded = await outDoc.embedPage(loadedNorm.getPages()[0]);
      embeddedPages.push({ embedded, widthPt: eff.widthPt, heightPt: eff.heightPt });
    }
  }

  const foldColor = rgb(0.45, 0.5, 0.58);
  const borderColor = rgb(0.76, 0.8, 0.85);
  const cropColor = rgb(0.18, 0.22, 0.28);

  const sheetW = plan.sheetWidthPt;
  const sheetH = plan.sheetHeightPt;

  for (const sidePlan of plan.sides) {
    const outPage = outDoc.addPage([sheetW, sheetH]);

    for (const slot of sidePlan.slots) {
      const cellBottomY = sheetH - (slot.cellY + slot.cellH);

      if (slot.pageNumber !== null) {
        const entry = embeddedPages[slot.pageNumber - 1];
        if (entry) {
          const scale = Math.min(slot.cellW / entry.widthPt, slot.cellH / entry.heightPt);
          const drawW = entry.widthPt * scale;
          const drawH = entry.heightPt * scale;
          const drawX = slot.cellX + (slot.cellW - drawW) / 2 + slot.creepShiftPt;
          const drawY = cellBottomY + (slot.cellH - drawH) / 2;

          outPage.pushOperators(
            pushGraphicsState(),
            rectangle(slot.cellX, cellBottomY, slot.cellW, slot.cellH),
            clip(),
            endPath(),
          );
          outPage.drawPage(entry.embedded, {
            x: drawX,
            y: drawY,
            width: drawW,
            height: drawH,
          });
          outPage.pushOperators(popGraphicsState());
        }
      }

      if (config.mode === 'nup' && config.showCellBorders && slot.pageNumber !== null) {
        outPage.drawRectangle({
          x: slot.cellX,
          y: cellBottomY,
          width: slot.cellW,
          height: slot.cellH,
          borderColor,
          borderWidth: 0.6,
        });
      }

      if (config.showCropMarks) {
        const tick = Math.min(10, Math.max(4, plan.marginPt * 0.65));
        const gap = Math.min(2, Math.max(0.5, plan.marginPt * 0.15));
        const x0 = slot.cellX;
        const x1 = slot.cellX + slot.cellW;
        const y0 = cellBottomY;
        const y1 = cellBottomY + slot.cellH;

        const segs: Array<[number, number, number, number]> = [
          // bottom-left
          [x0 - gap - tick, y0, x0 - gap, y0],
          [x0, y0 - gap - tick, x0, y0 - gap],
          // bottom-right
          [x1 + gap, y0, x1 + gap + tick, y0],
          [x1, y0 - gap - tick, x1, y0 - gap],
          // top-left
          [x0 - gap - tick, y1, x0 - gap, y1],
          [x0, y1 + gap, x0, y1 + gap + tick],
          // top-right
          [x1 + gap, y1, x1 + gap + tick, y1],
          [x1, y1 + gap, x1, y1 + gap + tick],
        ];
        for (const [sx, sy, ex, ey] of segs) {
          outPage.drawLine({
            start: { x: sx, y: sy },
            end: { x: ex, y: ey },
            thickness: 0.55,
            color: cropColor,
            lineCap: LineCapStyle.Butt,
          });
        }
      }
    }

    // Center dashed fold line (booklet mode or 2-up landscape)
    if (config.showFoldLine && (config.mode === 'booklet' || config.nupCount === 2)) {
      const centerX = sheetW / 2;
      outPage.drawLine({
        start: { x: centerX, y: 0 },
        end: { x: centerX, y: sheetH },
        thickness: 0.65,
        color: foldColor,
        dashArray: [5, 4],
        opacity: 0.75,
        lineCap: LineCapStyle.Butt,
      });
    }
  }

  const bytes = await outDoc.save();
  return { bytes, plan };
}
