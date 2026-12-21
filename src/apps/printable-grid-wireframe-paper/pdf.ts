import {
  buildPageGeometry,
  buildRoundedRectPath,
  sanitizeWinAnsi,
  THEME_PRESETS,
  validatePaperConfig,
  type PaperConfig,
  type PageGeometry,
  type SegmentRole,
} from './paper.ts';

export interface PdfLabels {
  headerDateLabel: string;
  pageLabel: string;
  bpProject: string;
  bpScale: string;
  bpDate: string;
  bpSheet: string;
}

export interface GeneratedPdfResult {
  bytes: Uint8Array;
  pageCount: number;
  elementCountPerPage: number;
}

/**
 * Generates a crisp, 100% vector multi-page PDF grid or wireframe sheet using lazy-loaded pdf-lib.
 */
export async function generateGridPdf(
  config: PaperConfig,
  labels: PdfLabels,
): Promise<GeneratedPdfResult> {
  const { PDFDocument, StandardFonts, LineCapStyle, rgb } = await import('pdf-lib');

  const safe = validatePaperConfig(config);
  const theme = THEME_PRESETS[config.theme];

  const paperColor = rgb(theme.paperRgb.r, theme.paperRgb.g, theme.paperRgb.b);
  const minorColor = rgb(theme.minorRgb.r, theme.minorRgb.g, theme.minorRgb.b);
  const majorColor = rgb(theme.majorRgb.r, theme.majorRgb.g, theme.majorRgb.b);
  const accentColor = rgb(theme.accentRgb.r, theme.accentRgb.g, theme.accentRgb.b);
  const textColor = rgb(theme.textRgb.r, theme.textRgb.g, theme.textRgb.b);

  const minorW = safe.lineWeightPt;
  const majorW = Math.max(0.65, safe.lineWeightPt * 1.65);
  const accentW = Math.max(0.65, safe.lineWeightPt * 1.35);
  const borderW = Math.max(0.75, safe.lineWeightPt * 1.6);

  const roleStyle = (role: SegmentRole) => {
    switch (role) {
      case 'major':
        return { color: majorColor, thickness: majorW };
      case 'accent':
        return { color: accentColor, thickness: accentW };
      case 'border':
        return { color: majorColor, thickness: borderW };
      default:
        return { color: minorColor, thickness: minorW };
    }
  };

  const doc = await PDFDocument.create();
  const titleSafe = sanitizeWinAnsi(config.headerTitle.trim());
  if (titleSafe) doc.setTitle(titleSafe);
  doc.setCreator('Lumi Printable Grid & Wireframe Paper Generator');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  let firstPageGeom: PageGeometry | null = null;

  for (let pNum = 1; pNum <= safe.pageCount; pNum += 1) {
    const geom = buildPageGeometry(config, pNum);
    if (!firstPageGeom) firstPageGeom = geom;

    const page = doc.addPage([geom.pageWidth, geom.pageHeight]);
    const py = (yTop: number) => geom.pageHeight - yTop;

    // Paper tint background when non-white
    if (theme.paperHex.toLowerCase() !== '#ffffff') {
      page.drawRectangle({
        x: 0,
        y: 0,
        width: geom.pageWidth,
        height: geom.pageHeight,
        color: paperColor,
      });
    }

    // Optional header bar
    if (geom.header) {
      const h = geom.header;
      if (titleSafe) {
        page.drawText(titleSafe, {
          x: h.leftX,
          y: py(h.baselineY),
          size: 10.5,
          font: fontBold,
          color: textColor,
        });
      }

      const datePrefix = sanitizeWinAnsi(labels.headerDateLabel);
      const dateW = fontRegular.widthOfTextAtSize(datePrefix, 8);
      page.drawText(datePrefix, {
        x: Math.max(h.leftX, h.dateLineStartX - dateW - 4),
        y: py(h.baselineY),
        size: 8,
        font: fontRegular,
        color: majorColor,
      });

      page.drawLine({
        start: { x: h.dateLineStartX, y: py(h.baselineY + 1.5) },
        end: { x: h.dateLineEndX, y: py(h.baselineY + 1.5) },
        thickness: 0.5,
        color: majorColor,
        lineCap: LineCapStyle.Butt,
      });

      page.drawLine({
        start: { x: h.leftX, y: py(h.dividerY) },
        end: { x: h.rightX, y: py(h.dividerY) },
        thickness: 0.65,
        color: majorColor,
        lineCap: LineCapStyle.Butt,
      });
    }

    // Filled subtle column bands first (so lines sit cleanly on top)
    for (const rect of geom.rects) {
      if (!rect.fillSubtle) continue;
      page.drawRectangle({
        x: rect.x,
        y: py(rect.y + rect.height),
        width: rect.width,
        height: rect.height,
        color: minorColor,
        opacity: theme.isDark ? 0.16 : 0.12,
        borderColor: minorColor,
        borderOpacity: theme.isDark ? 0.45 : 0.35,
        borderWidth: Math.max(0.25, minorW * 0.65),
      });
    }

    // Vector line segments
    for (const seg of geom.lines) {
      const style = roleStyle(seg.role);
      page.drawLine({
        start: { x: seg.x1, y: py(seg.y1) },
        end: { x: seg.x2, y: py(seg.y2) },
        thickness: style.thickness,
        color: style.color,
        lineCap: seg.role === 'accent' ? LineCapStyle.Round : LineCapStyle.Butt,
      });
    }

    // Vector rounded rectangle outlines
    for (const rect of geom.rects) {
      if (rect.fillSubtle) continue;
      const style = roleStyle(rect.role);
      if (rect.radius <= 0.1) {
        page.drawRectangle({
          x: rect.x,
          y: py(rect.y + rect.height),
          width: rect.width,
          height: rect.height,
          borderColor: style.color,
          borderWidth: style.thickness,
        });
      } else {
        const d = buildRoundedRectPath(0, 0, rect.width, rect.height, rect.radius);
        page.drawSvgPath(d, {
          x: rect.x,
          y: py(rect.y),
          scale: 1,
          borderColor: style.color,
          borderWidth: style.thickness,
        });
      }
    }

    // Dot grid points
    for (const dot of geom.dots) {
      page.drawCircle({
        x: dot.x,
        y: py(dot.y),
        size: dot.r,
        color: majorColor,
      });
    }

    // Architectural Blueprint title block
    if (geom.titleBlock) {
      const tb = geom.titleBlock;
      page.drawRectangle({
        x: tb.x,
        y: py(tb.y + tb.height),
        width: tb.width,
        height: tb.height,
        color: paperColor,
        borderColor: accentColor,
        borderWidth: Math.max(0.8, majorW),
      });
      page.drawLine({
        start: { x: tb.x, y: py(tb.rowY) },
        end: { x: tb.x + tb.width, y: py(tb.rowY) },
        thickness: Math.max(0.5, minorW),
        color: accentColor,
        lineCap: LineCapStyle.Butt,
      });
      page.drawLine({
        start: { x: tb.splitX, y: py(tb.y) },
        end: { x: tb.splitX, y: py(tb.y + tb.height) },
        thickness: Math.max(0.5, minorW),
        color: accentColor,
        lineCap: LineCapStyle.Butt,
      });

      const pad = 4;
      const smallSize = 5.5;
      page.drawText(sanitizeWinAnsi(labels.bpProject), {
        x: tb.x + pad,
        y: py(tb.y + 8),
        size: smallSize,
        font: fontBold,
        color: accentColor,
      });
      if (titleSafe) {
        page.drawText(titleSafe.slice(0, 26), {
          x: tb.x + pad,
          y: py(tb.y + 17),
          size: 6.5,
          font: fontRegular,
          color: textColor,
        });
      }
      page.drawText(sanitizeWinAnsi(labels.bpScale), {
        x: tb.splitX + pad,
        y: py(tb.y + 8),
        size: smallSize,
        font: fontBold,
        color: accentColor,
      });
      page.drawText(sanitizeWinAnsi(labels.bpDate), {
        x: tb.x + pad,
        y: py(tb.rowY + 8),
        size: smallSize,
        font: fontBold,
        color: accentColor,
      });
      page.drawText(sanitizeWinAnsi(labels.bpSheet), {
        x: tb.splitX + pad,
        y: py(tb.rowY + 8),
        size: smallSize,
        font: fontBold,
        color: accentColor,
      });
      page.drawText(`${pNum} / ${safe.pageCount}`, {
        x: tb.splitX + pad,
        y: py(tb.rowY + 17),
        size: 6.5,
        font: fontRegular,
        color: textColor,
      });
    }

    // Optional footer page numbers
    if (geom.footerY !== null) {
      const footerText = sanitizeWinAnsi(
        labels.pageLabel.replace('{page}', String(pNum)).replace('{total}', String(safe.pageCount)),
      );
      const fw = fontRegular.widthOfTextAtSize(footerText, 7.5);
      page.drawText(footerText, {
        x: geom.pageWidth / 2 - fw / 2,
        y: py(geom.footerY),
        size: 7.5,
        font: fontRegular,
        color: majorColor,
      });
    }
  }

  const bytes = await doc.save();
  return {
    bytes,
    pageCount: safe.pageCount,
    elementCountPerPage: firstPageGeom ? firstPageGeom.elementCount : 0,
  };
}
