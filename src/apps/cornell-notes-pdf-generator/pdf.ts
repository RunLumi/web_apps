import {
  buildCornellLayout,
  computeLineBaselineYs,
  INK_THEMES,
  paginateEditorNotes,
  sanitizeWinAnsi,
  TEXT_PAD_X_PT,
  validateCornellConfig,
  type CornellConfig,
  type CornellLayout,
  type RulingMarks,
  type ZoneGeometry,
} from './cornell';

export interface CornellPdfLabels {
  courseLabel: string;
  dateLabel: string;
  topicLabel: string;
  cueLabel: string;
  notesLabel: string;
  summaryLabel: string;
  pageLabel: string;
}

export interface GeneratedCornellPdf {
  bytes: Uint8Array;
  pageCount: number;
  truncated: boolean;
}

/**
 * Generates a crisp, 100% vector Cornell Notes PDF (blank printable pack or typed study sheet)
 * using lazy-loaded pdf-lib so the library is never bundled in initial page load.
 */
export async function generateCornellPdf(
  config: CornellConfig,
  labels: CornellPdfLabels,
): Promise<GeneratedCornellPdf> {
  const { PDFDocument, StandardFonts, LineCapStyle, rgb } = await import('pdf-lib');

  const safe = validateCornellConfig(config);
  const layout: CornellLayout = buildCornellLayout(config);
  const theme = INK_THEMES[config.inkTheme];

  const primaryColor = rgb(theme.primaryRgb.r, theme.primaryRgb.g, theme.primaryRgb.b);
  const subtleColor = rgb(theme.subtleRgb.r, theme.subtleRgb.g, theme.subtleRgb.b);
  const ruleColor = rgb(theme.ruleRgb.r, theme.ruleRgb.g, theme.ruleRgb.b);
  const tintColor = rgb(theme.tintRgb.r, theme.tintRgb.g, theme.tintRgb.b);
  const textColor = rgb(theme.textRgb.r, theme.textRgb.g, theme.textRgb.b);

  const doc = await PDFDocument.create();
  const topicSafe = sanitizeWinAnsi(config.topic.trim());
  const courseSafe = sanitizeWinAnsi(config.course.trim());
  const dateSafe = sanitizeWinAnsi(config.date.trim());

  if (topicSafe) doc.setTitle(topicSafe);
  if (courseSafe) doc.setSubject(courseSafe);
  doc.setCreator('Lumi Cornell Notes Template Editor & PDF Printer');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const measureText = (text: string) => fontRegular.widthOfTextAtSize(text, layout.textFontSizePt);
  const measureCueText = (text: string) => fontBold.widthOfTextAtSize(text, layout.textFontSizePt);

  const fitSingleLine = (text: string, maxWidth: number, fontSize: number, bold = false): string => {
    const font = bold ? fontBold : fontRegular;
    if (font.widthOfTextAtSize(text, fontSize) <= maxWidth) return text;
    let trimmed = text;
    while (trimmed.length > 0 && font.widthOfTextAtSize(`${trimmed}...`, fontSize) > maxWidth) {
      trimmed = trimmed.slice(0, -1);
    }
    return trimmed ? `${trimmed}...` : '';
  };

  const pagination =
    config.mode === 'editor'
      ? paginateEditorNotes(config, layout, measureText, measureCueText)
      : null;
  const pageCount = pagination ? pagination.pageCount : safe.pageCount;

  const drawZoneRuling = (
    page: ReturnType<typeof doc.addPage>,
    py: (yTop: number) => number,
    zone: ZoneGeometry,
    ruling: RulingMarks,
  ) => {
    if (config.ruling === 'lined') {
      for (const y of ruling.horizontalYs) {
        page.drawLine({
          start: { x: zone.inner.x, y: py(y) },
          end: { x: zone.inner.x + zone.inner.width, y: py(y) },
          thickness: 0.45,
          color: ruleColor,
          lineCap: LineCapStyle.Projecting,
        });
      }
      return;
    }

    if (config.ruling === 'grid') {
      for (const y of ruling.horizontalYs) {
        page.drawLine({
          start: { x: zone.inner.x, y: py(y) },
          end: { x: zone.inner.x + zone.inner.width, y: py(y) },
          thickness: 0.4,
          color: ruleColor,
          lineCap: LineCapStyle.Projecting,
        });
      }
      for (const x of ruling.verticalXs) {
        page.drawLine({
          start: { x, y: py(zone.inner.y) },
          end: { x, y: py(zone.inner.y + zone.inner.height) },
          thickness: 0.4,
          color: ruleColor,
          lineCap: LineCapStyle.Projecting,
        });
      }
      return;
    }

    if (config.ruling === 'dot') {
      const dotRadius = 0.65;
      for (const y of ruling.dotYs) {
        const pdfY = py(y);
        for (const x of ruling.dotXs) {
          page.drawCircle({
            x,
            y: pdfY,
            size: dotRadius,
            color: ruleColor,
          });
        }
      }
    }
  };

  const drawZoneLabel = (
    page: ReturnType<typeof doc.addPage>,
    py: (yTop: number) => number,
    zone: ZoneGeometry,
    labelText: string,
  ) => {
    if (!zone.labelBar) return;
    page.drawRectangle({
      x: zone.labelBar.x,
      y: py(zone.labelBar.y + zone.labelBar.height),
      width: zone.labelBar.width,
      height: zone.labelBar.height,
      color: tintColor,
    });
    page.drawLine({
      start: { x: zone.labelBar.x, y: py(zone.labelBar.y + zone.labelBar.height) },
      end: {
        x: zone.labelBar.x + zone.labelBar.width,
        y: py(zone.labelBar.y + zone.labelBar.height),
      },
      thickness: 0.6,
      color: primaryColor,
      lineCap: LineCapStyle.Projecting,
    });
    const clean = sanitizeWinAnsi(labelText).toUpperCase();
    if (clean) {
      page.drawText(clean, {
        x: zone.labelBar.x + TEXT_PAD_X_PT,
        y: py(zone.labelBar.y + zone.labelBar.height - 4.8),
        size: 7.2,
        font: fontBold,
        color: subtleColor,
      });
    }
  };

  const drawZoneText = (
    page: ReturnType<typeof doc.addPage>,
    py: (yTop: number) => number,
    zone: ZoneGeometry,
    lines: string[],
    useBold = false,
  ) => {
    if (lines.length === 0) return;
    const baselines = computeLineBaselineYs(zone.inner, layout.lineSpacingPt, lines.length);
    const font = useBold ? fontBold : fontRegular;
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (!line) continue;
      const baseY = baselines[i];
      if (baseY > zone.inner.y + zone.inner.height - 1) break;
      page.drawText(line, {
        x: zone.inner.x + TEXT_PAD_X_PT,
        y: py(baseY),
        size: layout.textFontSizePt,
        font,
        color: textColor,
      });
    }
  };

  const courseTag = sanitizeWinAnsi(labels.courseLabel).toUpperCase();
  const dateTag = sanitizeWinAnsi(labels.dateLabel).toUpperCase();
  const topicTag = sanitizeWinAnsi(labels.topicLabel).toUpperCase();

  for (let pIdx = 0; pIdx < pageCount; pIdx += 1) {
    const pageNum = pIdx + 1;
    const page = doc.addPage([layout.pageWidth, layout.pageHeight]);
    const py = (yTop: number) => layout.pageHeight - yTop;

    // 1. Optional header block (Course / Date / Topic)
    if (layout.header) {
      const h = layout.header;
      page.drawRectangle({
        x: h.box.x,
        y: py(h.box.y + h.box.height),
        width: h.box.width,
        height: h.box.height,
        borderColor: primaryColor,
        borderWidth: 0.9,
      });

      // Row divider
      page.drawLine({
        start: { x: h.box.x, y: py(h.rowSplitY) },
        end: { x: h.box.x + h.box.width, y: py(h.rowSplitY) },
        thickness: 0.65,
        color: primaryColor,
        lineCap: LineCapStyle.Projecting,
      });

      // Course / Date split
      page.drawLine({
        start: { x: h.dateSplitX, y: py(h.box.y) },
        end: { x: h.dateSplitX, y: py(h.rowSplitY) },
        thickness: 0.65,
        color: primaryColor,
        lineCap: LineCapStyle.Projecting,
      });

      // Field labels
      const tagSize = 6.2;
      const valueSize = config.paper === 'a5' ? 9 : 10;

      if (courseTag) {
        page.drawText(courseTag, {
          x: h.courseBox.x + 6,
          y: py(h.courseBox.y + 8.5),
          size: tagSize,
          font: fontBold,
          color: subtleColor,
        });
      }
      if (dateTag) {
        page.drawText(dateTag, {
          x: h.dateBox.x + 6,
          y: py(h.dateBox.y + 8.5),
          size: tagSize,
          font: fontBold,
          color: subtleColor,
        });
      }
      if (topicTag) {
        page.drawText(topicTag, {
          x: h.topicBox.x + 6,
          y: py(h.topicBox.y + 8.5),
          size: tagSize,
          font: fontBold,
          color: subtleColor,
        });
      }

      // Fill header metadata in editor mode (or if typed)
      if (config.mode === 'editor') {
        if (courseSafe) {
          page.drawText(
            fitSingleLine(courseSafe, Math.max(20, h.courseBox.width - 12), valueSize, false),
            {
              x: h.courseBox.x + 6,
              y: py(h.courseBox.y + h.courseBox.height - 6),
              size: valueSize,
              font: fontRegular,
              color: textColor,
            },
          );
        }
        if (dateSafe) {
          page.drawText(
            fitSingleLine(dateSafe, Math.max(20, h.dateBox.width - 12), valueSize, false),
            {
              x: h.dateBox.x + 6,
              y: py(h.dateBox.y + h.dateBox.height - 6),
              size: valueSize,
              font: fontRegular,
              color: textColor,
            },
          );
        }
        if (topicSafe) {
          page.drawText(
            fitSingleLine(topicSafe, Math.max(20, h.topicBox.width - 12), valueSize, true),
            {
              x: h.topicBox.x + 6,
              y: py(h.topicBox.y + h.topicBox.height - 6),
              size: valueSize,
              font: fontBold,
              color: textColor,
            },
          );
        }
      }
    }

    // 2. Zone label bars (tinted backgrounds + bottom border)
    drawZoneLabel(page, py, layout.cue, labels.cueLabel);
    drawZoneLabel(page, py, layout.notes, labels.notesLabel);
    drawZoneLabel(page, py, layout.summary, labels.summaryLabel);

    // 3. Vector rulings inside each writable box
    drawZoneRuling(page, py, layout.cue, layout.cueRuling);
    drawZoneRuling(page, py, layout.notes, layout.notesRuling);
    drawZoneRuling(page, py, layout.summary, layout.summaryRuling);

    // 4. Optional filled Cornell content in editor mode
    if (pagination) {
      const content = pagination.pages[pIdx];
      drawZoneText(page, py, layout.cue, content.cueLines, true);
      drawZoneText(page, py, layout.notes, content.notesLines, false);
      drawZoneText(page, py, layout.summary, content.summaryLines, false);
    }

    // 5. Crisp outer body frame and structural dividers drawn on top for sharp corners
    page.drawRectangle({
      x: layout.body.x,
      y: py(layout.body.y + layout.body.height),
      width: layout.body.width,
      height: layout.body.height,
      borderColor: primaryColor,
      borderWidth: 1.0,
    });

    // Cue / Notes vertical split
    page.drawLine({
      start: { x: layout.notes.box.x, y: py(layout.body.y) },
      end: { x: layout.notes.box.x, y: py(layout.summary.box.y) },
      thickness: 0.9,
      color: primaryColor,
      lineCap: LineCapStyle.Projecting,
    });

    // Main / Summary horizontal split
    page.drawLine({
      start: { x: layout.body.x, y: py(layout.summary.box.y) },
      end: { x: layout.body.x + layout.body.width, y: py(layout.summary.box.y) },
      thickness: 0.9,
      color: primaryColor,
      lineCap: LineCapStyle.Projecting,
    });

    // 6. Optional footer page number
    if (layout.footerY !== null) {
      const footerText = sanitizeWinAnsi(
        labels.pageLabel.replace('{page}', String(pageNum)).replace('{total}', String(pageCount)),
      );
      const fw = fontRegular.widthOfTextAtSize(footerText, 8);
      page.drawText(footerText, {
        x: layout.pageWidth / 2 - fw / 2,
        y: py(layout.footerY),
        size: 8,
        font: fontRegular,
        color: subtleColor,
      });
    }
  }

  const bytes = await doc.save();
  return {
    bytes,
    pageCount,
    truncated: pagination ? pagination.truncated : false,
  };
}
