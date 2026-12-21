import {
  computeTilePlan,
  DEMO_POSTER_FILENAME,
  DEMO_POSTER_HEIGHT_PT,
  DEMO_POSTER_WIDTH_PT,
  PT_PER_INCH,
  ptToCm,
  ptToIn,
  sanitizeWinAnsi,
  type SourcePageInfo,
  type TilerConfig,
  type TilePlan,
} from './tiler';

export interface LoadedPdfDocument {
  info: SourcePageInfo;
  bytes: Uint8Array;
  pageSizes: Array<{ widthPt: number; heightPt: number; rotation: number }>;
}

export interface TilePdfLabels {
  creatorApp: string;
  coverTitle: string;
  coverSubtitle: string;
  coverStatsLine: string;
  coverAssemblyTitle: string;
  coverStep1: string;
  coverStep2: string;
  coverStep3: string;
  coverSkippedLegend: string;
  coverActiveLegend: string;
  glueTabLabel: string;
  sheetBadgeTemplate: string; // e.g. "{label}  ({current}/{total})"
}

export interface TiledPdfResult {
  bytes: Uint8Array;
  plan: TilePlan;
}

export class PdfLoadError extends Error {
  readonly code: 'encrypted' | 'empty' | 'corrupt';
  constructor(code: 'encrypted' | 'empty' | 'corrupt', message: string) {
    super(message);
    this.code = code;
  }
}

function toBottomY(topY: number, height: number, pageHeightPt: number): number {
  return pageHeightPt - (topY + height);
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
 * Generates a crisp 12 × 16 in (864 × 1152 pt) vector architectural blueprint poster PDF
 * entirely offline with pdf-lib. Razor-sharp at any scale up to 500%.
 */
export async function createDemoBlueprintPosterPdf(): Promise<LoadedPdfDocument> {
  const { PDFDocument, StandardFonts, rgb, LineCapStyle } = await import('pdf-lib');

  const W = DEMO_POSTER_WIDTH_PT; // 864 pt (12 in)
  const H = DEMO_POSTER_HEIGHT_PT; // 1152 pt (16 in)

  const doc = await PDFDocument.create();
  doc.setTitle('North Pavilion — Architectural Blueprint Poster');
  doc.setCreator('RunLumi Posterize PDF');
  doc.setProducer('pdf-lib');

  const page = doc.addPage([W, H]);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await doc.embedFont(StandardFonts.Courier);

  // Blueprint palette
  const bg = rgb(0.067, 0.196, 0.341); // deep Prussian blueprint
  const bgPanel = rgb(0.086, 0.235, 0.4);
  const gridMinor = rgb(0.24, 0.43, 0.62);
  const gridMajor = rgb(0.36, 0.58, 0.78);
  const chalk = rgb(0.95, 0.97, 0.99);
  const chalkSoft = rgb(0.75, 0.86, 0.95);
  const cyan = rgb(0.45, 0.82, 0.96);
  const amber = rgb(0.96, 0.76, 0.38);

  // Background fill
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: bg });

  // Minor drafting grid (0.5 in = 36 pt)
  const minorStep = 36;
  for (let x = minorStep; x < W; x += minorStep) {
    const isMajor = x % (minorStep * 4) === 0;
    page.drawLine({
      start: { x, y: 0 },
      end: { x, y: H },
      thickness: isMajor ? 0.65 : 0.3,
      color: isMajor ? gridMajor : gridMinor,
      opacity: isMajor ? 0.45 : 0.25,
      lineCap: LineCapStyle.Butt,
    });
  }
  for (let y = minorStep; y < H; y += minorStep) {
    const isMajor = y % (minorStep * 4) === 0;
    page.drawLine({
      start: { x: 0, y },
      end: { x: W, y },
      thickness: isMajor ? 0.65 : 0.3,
      color: isMajor ? gridMajor : gridMinor,
      opacity: isMajor ? 0.45 : 0.25,
      lineCap: LineCapStyle.Butt,
    });
  }

  // Outer double drafting frame
  const outer = 34;
  const inner = 42;
  page.drawRectangle({
    x: outer,
    y: outer,
    width: W - outer * 2,
    height: H - outer * 2,
    borderColor: chalk,
    borderWidth: 1.8,
    opacity: 0.92,
  });
  page.drawRectangle({
    x: inner,
    y: inner,
    width: W - inner * 2,
    height: H - inner * 2,
    borderColor: chalkSoft,
    borderWidth: 0.8,
    opacity: 0.75,
  });

  // Corner registration ticks & center crosshairs
  const regMarks: Array<[number, number]> = [
    [W / 2, outer],
    [W / 2, H - outer],
    [outer, H / 2],
    [W - outer, H / 2],
  ];
  for (const [rx, ry] of regMarks) {
    const vertical = rx === W / 2;
    page.drawLine({
      start: { x: vertical ? rx : rx - 10, y: vertical ? ry - 10 : ry },
      end: { x: vertical ? rx : rx + 10, y: vertical ? ry + 10 : ry },
      thickness: 1.2,
      color: cyan,
      lineCap: LineCapStyle.Butt,
    });
  }

  // Top Header Band
  const headerTop = inner + 28;
  page.drawText('ARCHITECTURAL STUDY  //  NO. 04', {
    x: inner + 32,
    y: H - headerTop,
    size: 11,
    font: fontMono,
    color: cyan,
  });
  page.drawText('SHEET A-101  |  12 x 16 IN', {
    x: W - inner - 208,
    y: H - headerTop,
    size: 10.5,
    font: fontMono,
    color: chalkSoft,
  });
  page.drawText('NORTH PAVILION', {
    x: inner + 32,
    y: H - (headerTop + 56),
    size: 56,
    font: fontBold,
    color: chalk,
  });
  page.drawText('SECTION ELEVATION, FLOOR PLAN & SOLAR ORIENTATION', {
    x: inner + 34,
    y: H - (headerTop + 82),
    size: 12,
    font: fontRegular,
    color: chalkSoft,
  });
  page.drawLine({
    start: { x: inner + 32, y: H - (headerTop + 98) },
    end: { x: W - inner - 32, y: H - (headerTop + 98) },
    thickness: 1.1,
    color: chalk,
    opacity: 0.7,
    lineCap: LineCapStyle.Butt,
  });

  // === SECTION 01: SOUTH ELEVATION ===
  const elevBaseY = 588; // bottom-up PDF Y for plinth ground line
  page.drawText('01  /  SOUTH ELEVATION', {
    x: inner + 32,
    y: 888,
    size: 11,
    font: fontMono,
    color: amber,
  });

  // Sun-path dashed arc behind pavilion
  const sunCx = W * 0.68;
  const sunCy = elevBaseY + 20;
  const sunR = 195;
  const segs = 36;
  for (let i = 0; i < segs; i += 2) {
    const a1 = (Math.PI * 0.14) + ((Math.PI * 0.72) * i) / segs;
    const a2 = (Math.PI * 0.14) + ((Math.PI * 0.72) * (i + 1)) / segs;
    page.drawLine({
      start: { x: sunCx + Math.cos(a1) * sunR, y: sunCy + Math.sin(a1) * sunR },
      end: { x: sunCx + Math.cos(a2) * sunR, y: sunCy + Math.sin(a2) * sunR },
      thickness: 0.9,
      color: amber,
      opacity: 0.65,
      lineCap: LineCapStyle.Butt,
    });
  }
  // Sun disc on arc
  const sunAngle = Math.PI * 0.36;
  const sx = sunCx + Math.cos(sunAngle) * sunR;
  const sy = sunCy + Math.sin(sunAngle) * sunR;
  page.drawCircle({ x: sx, y: sy, size: 12, color: amber, opacity: 0.9 });
  page.drawCircle({ x: sx, y: sy, size: 20, borderColor: amber, borderWidth: 0.8, opacity: 0.55 });

  // Ground datum line
  page.drawLine({
    start: { x: inner + 28, y: elevBaseY },
    end: { x: W - inner - 28, y: elevBaseY },
    thickness: 2,
    color: chalk,
    lineCap: LineCapStyle.Butt,
  });

  // Plinth / steps
  page.drawRectangle({
    x: 136,
    y: elevBaseY,
    width: 592,
    height: 22,
    color: bgPanel,
    borderColor: chalk,
    borderWidth: 1.4,
  });
  page.drawRectangle({
    x: 162,
    y: elevBaseY + 22,
    width: 540,
    height: 14,
    color: bgPanel,
    borderColor: chalk,
    borderWidth: 1.1,
  });

  // Main glazing box
  const glassX = 186;
  const glassY = elevBaseY + 36;
  const glassW = 472;
  const glassH = 148;
  page.drawRectangle({
    x: glassX,
    y: glassY,
    width: glassW,
    height: glassH,
    color: rgb(0.11, 0.31, 0.5),
    borderColor: chalk,
    borderWidth: 1.6,
  });

  // Vertical mullions & glazing reflections
  for (let i = 1; i < 8; i += 1) {
    const mx = glassX + (glassW / 8) * i;
    page.drawLine({
      start: { x: mx, y: glassY },
      end: { x: mx, y: glassY + glassH },
      thickness: i === 4 ? 1.8 : 0.9,
      color: chalk,
      opacity: i === 4 ? 0.95 : 0.72,
      lineCap: LineCapStyle.Butt,
    });
  }
  // Transom beam
  page.drawLine({
    start: { x: glassX, y: glassY + glassH * 0.68 },
    end: { x: glassX + glassW, y: glassY + glassH * 0.68 },
    thickness: 1,
    color: chalkSoft,
    lineCap: LineCapStyle.Butt,
  });
  // Diagonal glass reflection lines
  for (const offset of [40, 58, 225, 243, 390]) {
    page.drawLine({
      start: { x: glassX + offset, y: glassY + 20 },
      end: { x: glassX + offset + 38, y: glassY + 86 },
      thickness: 0.7,
      color: cyan,
      opacity: 0.38,
      lineCap: LineCapStyle.Butt,
    });
  }

  // Cantilevered concrete canopy roof
  page.drawRectangle({
    x: 112,
    y: glassY + glassH,
    width: 640,
    height: 30,
    color: bgPanel,
    borderColor: chalk,
    borderWidth: 2,
  });
  // Upper clerestory monitor
  page.drawRectangle({
    x: 248,
    y: glassY + glassH + 30,
    width: 268,
    height: 44,
    color: rgb(0.11, 0.3, 0.48),
    borderColor: chalk,
    borderWidth: 1.4,
  });
  for (let i = 1; i < 5; i += 1) {
    const cx = 248 + (268 / 5) * i;
    page.drawLine({
      start: { x: cx, y: glassY + glassH + 30 },
      end: { x: cx, y: glassY + glassH + 74 },
      thickness: 0.8,
      color: chalkSoft,
      lineCap: LineCapStyle.Butt,
    });
  }
  // Roof parapet cap
  page.drawLine({
    start: { x: 236, y: glassY + glassH + 74 },
    end: { x: 528, y: glassY + glassH + 74 },
    thickness: 3.2,
    color: chalk,
    lineCap: LineCapStyle.Butt,
  });

  // Dimension arrows around elevation
  const dimY = elevBaseY - 28;
  page.drawLine({
    start: { x: 112, y: dimY },
    end: { x: 752, y: dimY },
    thickness: 0.85,
    color: cyan,
    lineCap: LineCapStyle.Butt,
  });
  page.drawLine({ start: { x: 112, y: dimY - 8 }, end: { x: 112, y: elevBaseY - 4 }, thickness: 0.7, color: cyan, lineCap: LineCapStyle.Butt });
  page.drawLine({ start: { x: 752, y: dimY - 8 }, end: { x: 752, y: elevBaseY - 4 }, thickness: 0.7, color: cyan, lineCap: LineCapStyle.Butt });
  page.drawText('24.00 m   [ OVERALL CANOPY SPAN ]', {
    x: 325,
    y: dimY - 14,
    size: 9.5,
    font: fontMono,
    color: cyan,
  });

  // Vertical height callout
  const dimX = 90;
  page.drawLine({
    start: { x: dimX, y: elevBaseY },
    end: { x: dimX, y: glassY + glassH + 74 },
    thickness: 0.85,
    color: cyan,
    lineCap: LineCapStyle.Butt,
  });
  page.drawLine({ start: { x: dimX - 6, y: elevBaseY }, end: { x: dimX + 6, y: elevBaseY }, thickness: 0.8, color: cyan, lineCap: LineCapStyle.Butt });
  page.drawLine({ start: { x: dimX - 6, y: glassY + glassH + 74 }, end: { x: dimX + 6, y: glassY + glassH + 74 }, thickness: 0.8, color: cyan, lineCap: LineCapStyle.Butt });
  page.drawText('5.8 m', {
    x: dimX - 18,
    y: elevBaseY + 125,
    size: 8.5,
    font: fontMono,
    color: cyan,
  });

  // === SECTION 02: GROUND FLOOR PLAN ===
  const planX = 112;
  const planY = 204;
  const planW = 472;
  const planH = 264;

  page.drawText('02  /  GROUND FLOOR PLAN  (1 : 50)', {
    x: inner + 32,
    y: 498,
    size: 11,
    font: fontMono,
    color: amber,
  });

  // Outer dashed canopy overhang
  page.drawRectangle({
    x: planX - 24,
    y: planY - 22,
    width: planW + 48,
    height: planH + 44,
    borderColor: chalkSoft,
    borderWidth: 0.9,
    borderDashArray: [6, 4],
    opacity: 0.7,
  });

  // Deck hatching (right terrace)
  for (let dx = 340; dx <= planW; dx += 14) {
    page.drawLine({
      start: { x: planX + dx, y: planY },
      end: { x: planX + dx, y: planY + planH },
      thickness: 0.55,
      color: gridMajor,
      opacity: 0.55,
      lineCap: LineCapStyle.Butt,
    });
  }

  // Main plan perimeter walls
  page.drawRectangle({
    x: planX,
    y: planY,
    width: planW,
    height: planH,
    borderColor: chalk,
    borderWidth: 2.2,
  });

  // Interior partition walls
  page.drawLine({
    start: { x: planX + 190, y: planY },
    end: { x: planX + 190, y: planY + 152 },
    thickness: 1.6,
    color: chalk,
    lineCap: LineCapStyle.Butt,
  });
  page.drawLine({
    start: { x: planX, y: planY + 152 },
    end: { x: planX + 340, y: planY + 152 },
    thickness: 1.6,
    color: chalk,
    lineCap: LineCapStyle.Butt,
  });
  page.drawLine({
    start: { x: planX + 340, y: planY },
    end: { x: planX + 340, y: planY + planH },
    thickness: 1.6,
    color: chalk,
    lineCap: LineCapStyle.Butt,
  });

  // Structural columns (4x3 grid)
  for (let c = 0; c <= 3; c += 1) {
    for (let r = 0; r <= 2; r += 1) {
      const px = planX + (planW / 3) * c;
      const py = planY + (planH / 2) * r;
      page.drawRectangle({
        x: px - 4.5,
        y: py - 4.5,
        width: 9,
        height: 9,
        color: chalk,
      });
    }
  }

  // Room labels
  page.drawText('GALLERY HALL', { x: planX + 38, y: planY + 198, size: 11.5, font: fontBold, color: chalk });
  page.drawText('68.4 m2', { x: planX + 38, y: planY + 182, size: 8.5, font: fontMono, color: cyan });
  page.drawText('ARCHIVE', { x: planX + 46, y: planY + 76, size: 10.5, font: fontBold, color: chalk });
  page.drawText('28.8 m2', { x: planX + 46, y: planY + 60, size: 8.5, font: fontMono, color: cyan });
  page.drawText('READING ROOM', { x: planX + 216, y: planY + 76, size: 10.5, font: fontBold, color: chalk });
  page.drawText('22.8 m2', { x: planX + 216, y: planY + 60, size: 8.5, font: fontMono, color: cyan });
  page.drawText('TIMBER DECK', { x: planX + 362, y: planY + 128, size: 9.5, font: fontBold, color: chalkSoft });

  // Compass Rose (right of floor plan)
  const compX = 716;
  const compY = 368;
  const compR = 64;
  page.drawCircle({ x: compX, y: compY, size: compR, borderColor: chalkSoft, borderWidth: 1.1 });
  page.drawCircle({ x: compX, y: compY, size: compR - 12, borderColor: cyan, borderWidth: 0.7, opacity: 0.7 });
  page.drawLine({ start: { x: compX, y: compY - compR - 10 }, end: { x: compX, y: compY + compR + 10 }, thickness: 1, color: chalk, lineCap: LineCapStyle.Butt });
  page.drawLine({ start: { x: compX - compR - 10, y: compY }, end: { x: compX + compR + 10, y: compY }, thickness: 1, color: chalk, lineCap: LineCapStyle.Butt });
  // North needle triangle
  page.drawLine({ start: { x: compX, y: compY + compR + 4 }, end: { x: compX - 10, y: compY + 10 }, thickness: 1.8, color: amber, lineCap: LineCapStyle.Butt });
  page.drawLine({ start: { x: compX, y: compY + compR + 4 }, end: { x: compX + 10, y: compY + 10 }, thickness: 1.8, color: amber, lineCap: LineCapStyle.Butt });
  page.drawText('N', { x: compX - 5, y: compY + compR + 15, size: 13, font: fontBold, color: amber });
  page.drawText('S', { x: compX - 4, y: compY - compR - 23, size: 10, font: fontMono, color: chalkSoft });
  page.drawText('E', { x: compX + compR + 14, y: compY - 4, size: 10, font: fontMono, color: chalkSoft });
  page.drawText('W', { x: compX - compR - 22, y: compY - 4, size: 10, font: fontMono, color: chalkSoft });

  // Bottom Title Block
  const tbX = inner;
  const tbY = inner;
  const tbW = W - inner * 2;
  const tbH = 98;
  page.drawRectangle({
    x: tbX,
    y: tbY,
    width: tbW,
    height: tbH,
    color: bgPanel,
    borderColor: chalk,
    borderWidth: 1.4,
  });
  page.drawLine({ start: { x: tbX + 410, y: tbY }, end: { x: tbX + 410, y: tbY + tbH }, thickness: 1, color: chalk, lineCap: LineCapStyle.Butt });
  page.drawLine({ start: { x: tbX + 590, y: tbY }, end: { x: tbX + 590, y: tbY + tbH }, thickness: 1, color: chalk, lineCap: LineCapStyle.Butt });
  page.drawLine({ start: { x: tbX + 410, y: tbY + tbH / 2 }, end: { x: tbX + tbW, y: tbY + tbH / 2 }, thickness: 0.8, color: chalkSoft, lineCap: LineCapStyle.Butt });

  page.drawText('PROJECT TITLE', { x: tbX + 20, y: tbY + 72, size: 8, font: fontMono, color: cyan });
  page.drawText('NORTH PAVILION  -  DEMO POSTER', { x: tbX + 20, y: tbY + 46, size: 17, font: fontBold, color: chalk });
  page.drawText('Vector test plate generated locally for multi-sheet tiling & cut-mark calibration.', { x: tbX + 20, y: tbY + 22, size: 9, font: fontRegular, color: chalkSoft });

  page.drawText('SCALE', { x: tbX + 426, y: tbY + 74, size: 7.5, font: fontMono, color: cyan });
  page.drawText('1 : 50', { x: tbX + 426, y: tbY + 56, size: 12.5, font: fontBold, color: chalk });
  page.drawText('ORIGINAL SIZE', { x: tbX + 426, y: tbY + 29, size: 7.5, font: fontMono, color: cyan });
  page.drawText('12 x 16 IN  (305 x 406 MM)', { x: tbX + 426, y: tbY + 12, size: 9.5, font: fontMono, color: chalk });

  page.drawText('DRAWING NO.', { x: tbX + 606, y: tbY + 74, size: 7.5, font: fontMono, color: cyan });
  page.drawText('A-101', { x: tbX + 606, y: tbY + 56, size: 13, font: fontBold, color: amber });
  page.drawText('ASSEMBLY', { x: tbX + 606, y: tbY + 29, size: 7.5, font: fontMono, color: cyan });
  page.drawText('TILE & TAPE SEAMS', { x: tbX + 606, y: tbY + 12, size: 9, font: fontMono, color: chalk });

  const bytes = await doc.save();
  return {
    bytes,
    info: {
      filename: DEMO_POSTER_FILENAME,
      pageCount: 1,
      selectedPage: 1,
      widthPt: W,
      heightPt: H,
      isDemo: true,
    },
    pageSizes: [{ widthPt: W, heightPt: H, rotation: 0 }],
  };
}

/**
 * Loads a user-selected local PDF and reads exact visual dimensions for every page.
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
      selectedPage: 1,
      widthPt: first.widthPt,
      heightPt: first.heightPt,
      isDemo: false,
    },
  };
}

/**
 * Builds the final multi-sheet tiled PDF using a single shared embedded XObject
 * with per-tile clip rectangles, scissor crop marks, glue tab shading, assembly labels,
 * and an optional Cover Index Map page.
 */
export async function buildTiledPdf(
  sourceBytes: Uint8Array,
  sourceInfo: SourcePageInfo,
  config: TilerConfig,
  labels: TilePdfLabels,
): Promise<TiledPdfResult> {
  const {
    PDFDocument,
    StandardFonts,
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
  const pageIdx = Math.max(0, Math.min(srcPages.length - 1, sourceInfo.selectedPage - 1));
  const rawSrcPage = srcPages[pageIdx];
  const rawBox = rawSrcPage.getCropBox();
  const rawRot = ((rawSrcPage.getRotation().angle % 360) + 360) % 360;
  const effSize = getEffectivePageSize(rawSrcPage);

  const normalizedSourceInfo: SourcePageInfo = {
    ...sourceInfo,
    widthPt: effSize.widthPt,
    heightPt: effSize.heightPt,
  };
  const plan = computeTilePlan(normalizedSourceInfo, config);

  const outDoc = await PDFDocument.create();
  outDoc.setTitle(sanitizeWinAnsi(`${sourceInfo.filename} - Tiled ${plan.cols}x${plan.rows} Poster`));
  outDoc.setCreator(sanitizeWinAnsi(labels.creatorApp));
  outDoc.setProducer('pdf-lib');

  const fontRegular = await outDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await outDoc.embedFont(StandardFonts.HelveticaBold);

  // Embed the target page ONCE so vector artwork is never duplicated per sheet!
  let embeddedSource;
  if (rawRot === 0) {
    embeddedSource = await outDoc.embedPage(rawSrcPage, {
      left: rawBox.x,
      bottom: rawBox.y,
      right: rawBox.x + rawBox.width,
      top: rawBox.y + rawBox.height,
    });
  } else {
    // Normalize rotated source pages onto an unrotated intermediate PDF page
    const normDoc = await PDFDocument.create();
    const normPage = normDoc.addPage([effSize.widthPt, effSize.heightPt]);
    const rawEmbed = await normDoc.embedPage(rawSrcPage, {
      left: rawBox.x,
      bottom: rawBox.y,
      right: rawBox.x + rawBox.width,
      top: rawBox.y + rawBox.height,
    });

    if (rawRot === 90) {
      normPage.drawPage(rawEmbed, {
        x: effSize.widthPt,
        y: 0,
        width: rawBox.width,
        height: rawBox.height,
        rotate: degrees(90),
      });
    } else if (rawRot === 180) {
      normPage.drawPage(rawEmbed, {
        x: effSize.widthPt,
        y: effSize.heightPt,
        width: rawBox.width,
        height: rawBox.height,
        rotate: degrees(180),
      });
    } else {
      normPage.drawPage(rawEmbed, {
        x: 0,
        y: effSize.heightPt,
        width: rawBox.width,
        height: rawBox.height,
        rotate: degrees(270),
      });
    }
    const normBytes = await normDoc.save();
    const loadedNorm = await PDFDocument.load(normBytes);
    embeddedSource = await outDoc.embedPage(loadedNorm.getPages()[0]);
  }

  // Palette for technical marks & cover map
  const inkDark = rgb(0.09, 0.14, 0.22);
  const inkMuted = rgb(0.38, 0.45, 0.55);
  const accentBlue = rgb(0.08, 0.36, 0.68);
  const glueTint = rgb(0.96, 0.9, 0.72);
  const glueBorder = rgb(0.75, 0.52, 0.14);
  const sheetBgLight = rgb(0.95, 0.97, 0.99);
  const skippedBg = rgb(0.93, 0.94, 0.96);
  const markColor = rgb(0.18, 0.22, 0.28);
  const white = rgb(1, 1, 1);

  // === OPTIONAL COVER INDEX MAP PAGE (PAGE 1) ===
  if (config.includeCoverMap) {
    const cover = outDoc.addPage([plan.sheetWidthPt, plan.sheetHeightPt]);
    const cw = plan.sheetWidthPt;
    const ch = plan.sheetHeightPt;
    const pad = Math.max(36, Math.min(52, cw * 0.065));

    // Title block
    cover.drawText(sanitizeWinAnsi(labels.coverTitle), {
      x: pad,
      y: ch - pad - 22,
      size: 20,
      font: fontBold,
      color: inkDark,
    });
    cover.drawText(sanitizeWinAnsi(labels.coverSubtitle), {
      x: pad,
      y: ch - pad - 40,
      size: 10.5,
      font: fontRegular,
      color: inkMuted,
    });

    const totalWStr =
      config.displayUnit === 'cm'
        ? `${ptToCm(plan.artworkRect.w).toFixed(1)} cm`
        : `${ptToIn(plan.artworkRect.w).toFixed(2)} in`;
    const totalHStr =
      config.displayUnit === 'cm'
        ? `${ptToCm(plan.artworkRect.h).toFixed(1)} cm`
        : `${ptToIn(plan.artworkRect.h).toFixed(2)} in`;
    const statsText = labels.coverStatsLine
      .replace('{grid}', `${plan.cols}x${plan.rows}`)
      .replace('{sheets}', String(plan.activeTileCount))
      .replace('{size}', `${totalWStr} x ${totalHStr}`)
      .replace('{scale}', `${plan.scalePct.toFixed(1)}%`);

    cover.drawText(sanitizeWinAnsi(statsText), {
      x: pad,
      y: ch - pad - 60,
      size: 9.5,
      font: fontBold,
      color: accentBlue,
    });

    cover.drawLine({
      start: { x: pad, y: ch - pad - 70 },
      end: { x: cw - pad, y: ch - pad - 70 },
      thickness: 0.8,
      color: rgb(0.8, 0.84, 0.9),
      lineCap: LineCapStyle.Butt,
    });

    // Mini grid map area
    const mapTop = pad + 88;
    const mapBottomReserved = 136;
    const availW = cw - pad * 2;
    const availH = Math.max(120, ch - mapTop - mapBottomReserved);
    const mapScale = Math.min(availW / plan.gridSpanWidthPt, availH / plan.gridSpanHeightPt);
    const drawMapW = plan.gridSpanWidthPt * mapScale;
    const drawMapH = plan.gridSpanHeightPt * mapScale;
    const mapOriginX = (cw - drawMapW) / 2;
    const mapOriginTopY = mapTop + (availH - drawMapH) / 2;

    // Draw scaled source poster lightly in background of map
    const mapArtX = mapOriginX + plan.artworkRect.x * mapScale;
    const mapArtTopY = mapOriginTopY + plan.artworkRect.y * mapScale;
    const mapArtW = plan.artworkRect.w * mapScale;
    const mapArtH = plan.artworkRect.h * mapScale;
    cover.drawPage(embeddedSource, {
      x: mapArtX,
      y: toBottomY(mapArtTopY, mapArtH, ch),
      width: mapArtW,
      height: mapArtH,
      opacity: 0.35,
    });

    // Draw tile grid cells
    for (const tile of plan.tiles) {
      const tx = mapOriginX + tile.spanRect.x * mapScale;
      const tyTop = mapOriginTopY + tile.spanRect.y * mapScale;
      const tw = tile.spanRect.w * mapScale;
      const th = tile.spanRect.h * mapScale;
      const tyBottom = toBottomY(tyTop, th, ch);

      cover.drawRectangle({
        x: tx,
        y: tyBottom,
        width: tw,
        height: th,
        color: tile.skipped ? skippedBg : undefined,
        opacity: tile.skipped ? 0.85 : 1,
        borderColor: tile.skipped ? rgb(0.68, 0.72, 0.78) : accentBlue,
        borderWidth: tile.skipped ? 0.7 : 1.1,
        borderDashArray: tile.skipped ? [3, 3] : undefined,
      });

      const cellLabel = sanitizeWinAnsi(tile.label);
      const labelSize = Math.max(7, Math.min(13, Math.min(tw, th) * 0.22));
      const lw = fontBold.widthOfTextAtSize(cellLabel, labelSize);
      cover.drawText(cellLabel, {
        x: tx + (tw - lw) / 2,
        y: tyBottom + th / 2 - labelSize * 0.35,
        size: labelSize,
        font: fontBold,
        color: tile.skipped ? inkMuted : inkDark,
      });

      if (tile.printPageNumber !== null) {
        const pStr = sanitizeWinAnsi(`p.${tile.printPageNumber}`);
        const pSize = Math.max(6, Math.min(9.5, labelSize * 0.72));
        const pw = fontRegular.widthOfTextAtSize(pStr, pSize);
        cover.drawText(pStr, {
          x: tx + (tw - pw) / 2,
          y: tyBottom + th / 2 - labelSize * 0.35 - pSize - 2,
          size: pSize,
          font: fontRegular,
          color: accentBlue,
        });
      }
    }

    // Legend & 3-step taping guide at bottom
    const guideY = pad + 88;
    cover.drawRectangle({
      x: pad,
      y: pad,
      width: cw - pad * 2,
      height: guideY - pad + 18,
      color: sheetBgLight,
      borderColor: rgb(0.8, 0.84, 0.9),
      borderWidth: 0.75,
    });

    cover.drawText(sanitizeWinAnsi(labels.coverAssemblyTitle), {
      x: pad + 14,
      y: guideY - 2,
      size: 10,
      font: fontBold,
      color: inkDark,
    });
    cover.drawText(sanitizeWinAnsi(`1. ${labels.coverStep1}`), {
      x: pad + 14,
      y: guideY - 19,
      size: 8.5,
      font: fontRegular,
      color: inkDark,
    });
    cover.drawText(sanitizeWinAnsi(`2. ${labels.coverStep2}`), {
      x: pad + 14,
      y: guideY - 33,
      size: 8.5,
      font: fontRegular,
      color: inkDark,
    });
    cover.drawText(sanitizeWinAnsi(`3. ${labels.coverStep3}`), {
      x: pad + 14,
      y: guideY - 47,
      size: 8.5,
      font: fontRegular,
      color: inkDark,
    });

    // Mini legend chips
    const legendLine = sanitizeWinAnsi(
      `[ ${labels.coverActiveLegend} ]    [ ${labels.coverSkippedLegend} ]    ${sourceInfo.filename}  (${(plan.sourceWidthPt / PT_PER_INCH).toFixed(1)} x ${(plan.sourceHeightPt / PT_PER_INCH).toFixed(1)} in)`,
    );
    cover.drawText(legendLine, {
      x: pad + 14,
      y: pad + 10,
      size: 7.5,
      font: fontRegular,
      color: inkMuted,
    });
  }

  // === INDIVIDUAL TILE SHEETS ===
  for (const tile of plan.tiles) {
    if (tile.skipped) continue;

    const page = outDoc.addPage([plan.sheetWidthPt, plan.sheetHeightPt]);
    const sw = plan.sheetWidthPt;
    const sh = plan.sheetHeightPt;

    // 1. Subtle glue / underlap shading strips behind left & top overlap seams
    if (plan.overlapPt > 0 && (tile.hasOverlapLeft || tile.hasOverlapTop)) {
      if (tile.hasOverlapLeft) {
        page.drawRectangle({
          x: plan.marginPt,
          y: plan.marginPt,
          width: plan.overlapPt,
          height: plan.printableHeightPt,
          color: glueTint,
          opacity: 0.45,
        });
      }
      if (tile.hasOverlapTop) {
        page.drawRectangle({
          x: plan.marginPt,
          y: toBottomY(plan.marginPt, plan.overlapPt, sh),
          width: plan.printableWidthPt,
          height: plan.overlapPt,
          color: glueTint,
          opacity: 0.45,
        });
      }
    }

    // 2. Clipped source poster artwork on this sheet
    if (tile.destRectOnSheet) {
      const clipX = tile.destRectOnSheet.x;
      const clipBottomY = toBottomY(tile.destRectOnSheet.y, tile.destRectOnSheet.h, sh);
      const artBottomY = toBottomY(tile.fullArtworkOnSheet.y, tile.fullArtworkOnSheet.h, sh);

      page.pushOperators(
        pushGraphicsState(),
        rectangle(clipX, clipBottomY, tile.destRectOnSheet.w, tile.destRectOnSheet.h),
        clip(),
        endPath(),
      );
      page.drawPage(embeddedSource, {
        x: tile.fullArtworkOnSheet.x,
        y: artBottomY,
        width: tile.fullArtworkOnSheet.w,
        height: tile.fullArtworkOnSheet.h,
      });
      page.pushOperators(popGraphicsState());
    }

    // 3. Re-tint light translucent glue tab indicator over overlap seam + dashed alignment line
    if (plan.overlapPt > 0) {
      if (tile.hasOverlapLeft) {
        const seamX = plan.marginPt + plan.overlapPt;
        page.drawRectangle({
          x: plan.marginPt,
          y: plan.marginPt,
          width: plan.overlapPt,
          height: plan.printableHeightPt,
          color: glueTint,
          opacity: 0.22,
        });
        page.drawLine({
          start: { x: seamX, y: plan.marginPt },
          end: { x: seamX, y: sh - plan.marginPt },
          thickness: 0.55,
          color: glueBorder,
          dashArray: [3, 3],
          lineCap: LineCapStyle.Butt,
        });
        if (plan.overlapPt >= 10) {
          const gLabel = sanitizeWinAnsi(labels.glueTabLabel);
          page.drawText(gLabel, {
            x: plan.marginPt + plan.overlapPt * 0.5 + 2.5,
            y: sh * 0.5 - 24,
            size: Math.min(6.5, plan.overlapPt * 0.42),
            font: fontBold,
            color: glueBorder,
            rotate: degrees(90),
          });
        }
      }

      if (tile.hasOverlapTop) {
        const seamTopY = plan.marginPt + plan.overlapPt;
        const seamBottomY = sh - seamTopY;
        page.drawRectangle({
          x: plan.marginPt,
          y: seamBottomY,
          width: plan.printableWidthPt,
          height: plan.overlapPt,
          color: glueTint,
          opacity: 0.22,
        });
        page.drawLine({
          start: { x: plan.marginPt, y: seamBottomY },
          end: { x: sw - plan.marginPt, y: seamBottomY },
          thickness: 0.55,
          color: glueBorder,
          dashArray: [3, 3],
          lineCap: LineCapStyle.Butt,
        });
        if (plan.overlapPt >= 10) {
          const gLabel = sanitizeWinAnsi(labels.glueTabLabel);
          const fSize = Math.min(6.5, plan.overlapPt * 0.42);
          const gw = fontBold.widthOfTextAtSize(gLabel, fSize);
          page.drawText(gLabel, {
            x: (sw - gw) / 2,
            y: seamBottomY + (plan.overlapPt - fSize) / 2 + 0.5,
            size: fSize,
            font: fontBold,
            color: glueBorder,
          });
        }
      }
    }

    // 4. Corner scissor crop marks
    if (config.showCutMarks) {
      for (const m of plan.cropMarks) {
        page.drawLine({
          start: { x: m.x1, y: sh - m.y1 },
          end: { x: m.x2, y: sh - m.y2 },
          thickness: 0.65,
          color: markColor,
          lineCap: LineCapStyle.Butt,
        });
      }
      // Faint hairline around printable box when margin exists
      if (plan.marginPt > 0) {
        page.drawRectangle({
          x: plan.marginPt,
          y: plan.marginPt,
          width: plan.printableWidthPt,
          height: plan.printableHeightPt,
          borderColor: markColor,
          borderWidth: 0.35,
          borderDashArray: [4, 5],
          opacity: 0.38,
        });
      }
    }

    // 5. Subtle assembly badge (R1-C1)
    if (config.showLabels && tile.printPageNumber !== null) {
      const badgeText = sanitizeWinAnsi(
        labels.sheetBadgeTemplate
          .replace('{label}', tile.label)
          .replace('{current}', String(tile.printPageNumber))
          .replace('{total}', String(plan.totalPdfPages)),
      );
      const fontSize = 7.2;
      const textW = fontBold.widthOfTextAtSize(badgeText, fontSize);
      const pillW = textW + 10;
      const pillH = 12;

      if (plan.marginPt >= 16) {
        // Place cleanly inside top printer margin above the artwork
        const pillX = plan.marginPt;
        const pillY = sh - plan.marginPt + 2.5;
        page.drawText(badgeText, {
          x: pillX,
          y: pillY,
          size: fontSize,
          font: fontBold,
          color: inkDark,
        });
      } else {
        // Small margin fallback: crisp translucent white corner tag
        const pillX = plan.marginPt + 6;
        const pillY = sh - plan.marginPt - pillH - 6;
        page.drawRectangle({
          x: pillX,
          y: pillY,
          width: pillW,
          height: pillH,
          color: white,
          opacity: 0.88,
          borderColor: markColor,
          borderWidth: 0.4,
        });
        page.drawText(badgeText, {
          x: pillX + 5,
          y: pillY + 3,
          size: fontSize,
          font: fontBold,
          color: inkDark,
        });
      }
    }
  }

  const bytes = await outDoc.save();
  return { bytes, plan };
}
