import {
  buildBraceSvgPath,
  buildPageLayout,
  BASS_CLEF_PATH,
  INK_PRESETS,
  sanitizeWinAnsi,
  TREBLE_CLEF_PATH,
  validateSheetConfig,
  type ChordBoxRect,
  type PageLayout,
  type SheetConfig,
  type StaffBand,
} from './sheet';

export interface SheetHeaderLabels {
  composerLabel: string;
  tempoLabel: string;
  keyLabel: string;
  timeLabel: string;
  pageLabel: string;
}

export interface GeneratedPdfResult {
  bytes: Uint8Array;
  pageCount: number;
  systemsPerPage: number;
  totalSystems: number;
}

/**
 * Generates a crisp, 100% vector multi-page PDF music sheet using lazy-loaded pdf-lib.
 */
export async function generateSheetPdf(
  config: SheetConfig,
  labels: SheetHeaderLabels,
): Promise<GeneratedPdfResult> {
  const { PDFDocument, StandardFonts, LineCapStyle, rgb } = await import('pdf-lib');

  const safe = validateSheetConfig(config);
  const inkSpec = INK_PRESETS[config.inkPreset];
  const ink = rgb(inkSpec.rgb.r, inkSpec.rgb.g, inkSpec.rgb.b);
  const headerInk = rgb(0.1, 0.1, 0.12);
  const subtleInk = rgb(0.38, 0.4, 0.45);
  const lineWidth = safe.lineWeightPt;

  const doc = await PDFDocument.create();
  const titleSafe = sanitizeWinAnsi(config.title.trim());
  const composerSafe = sanitizeWinAnsi(config.composer.trim());
  if (titleSafe) doc.setTitle(titleSafe);
  if (composerSafe) doc.setAuthor(composerSafe);
  doc.setCreator('Lumi Printable Music Staff & Guitar Tab Maker');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const drawChordBox = (page: ReturnType<typeof doc.addPage>, py: (y: number) => number, box: ChordBoxRect) => {
    // Blank title guideline above each chord diagram
    page.drawLine({
      start: { x: box.x + 2, y: py(box.labelLineY + 7) },
      end: { x: box.x + box.width - 2, y: py(box.labelLineY + 7) },
      thickness: Math.max(0.35, lineWidth * 0.7),
      color: subtleInk,
      opacity: 0.45,
    });

    // Vertical string lines
    for (let s = 0; s < box.stringCount; s += 1) {
      const sx = box.x + s * box.stringSpacing;
      page.drawLine({
        start: { x: sx, y: py(box.nutY) },
        end: { x: sx, y: py(box.nutY + box.height) },
        thickness: lineWidth,
        color: ink,
        lineCap: LineCapStyle.Projecting,
      });
    }

    // Horizontal fret lines (top nut bar drawn thicker)
    for (let f = 0; f <= box.fretCount; f += 1) {
      const fy = box.nutY + f * box.fretSpacing;
      const isNut = f === 0;
      page.drawLine({
        start: { x: box.x, y: py(fy) },
        end: { x: box.x + box.width, y: py(fy) },
        thickness: isNut ? Math.max(1.6, lineWidth * 2.8) : lineWidth,
        color: ink,
        lineCap: LineCapStyle.Projecting,
      });
    }
  };

  const drawBandClef = (
    page: ReturnType<typeof doc.addPage>,
    py: (y: number) => number,
    xStart: number,
    band: StaffBand,
  ) => {
    const g = band.lineGapPt;
    if (band.kind === 'treble') {
      const originX = xStart + 2.5;
      page.drawSvgPath(TREBLE_CLEF_PATH, {
        x: originX,
        y: py(band.topY),
        scale: g,
        borderColor: ink,
        borderWidth: Math.max(0.85, lineWidth * 1.45) / g,
      });
      // Decorative lower finial dot
      page.drawCircle({
        x: originX + 1.18 * g,
        y: py(band.topY + 4.55 * g),
        size: Math.max(0.9, g * 0.2),
        color: ink,
      });
      return;
    }

    if (band.kind === 'bass') {
      const originX = xStart + 4;
      page.drawSvgPath(BASS_CLEF_PATH, {
        x: originX,
        y: py(band.topY),
        scale: g,
        borderColor: ink,
        borderWidth: Math.max(1.05, lineWidth * 1.85) / g,
      });
      // Starting dot on F line
      page.drawCircle({
        x: originX + 1.05 * g,
        y: py(band.topY + 1.02 * g),
        size: Math.max(1.1, g * 0.28),
        color: ink,
      });
      // Two dots straddling F line
      const dotX = originX + 3.12 * g;
      const dotR = Math.max(0.75, g * 0.16);
      page.drawCircle({ x: dotX, y: py(band.topY + 0.52 * g), size: dotR, color: ink });
      page.drawCircle({ x: dotX, y: py(band.topY + 1.48 * g), size: dotR, color: ink });
      return;
    }

    if (band.kind === 'drum') {
      const barH = g * 2;
      const barW = Math.max(2, g * 0.34);
      const yBottomPdf = py(band.topY + g * 3);
      page.drawRectangle({
        x: xStart + 6,
        y: yBottomPdf,
        width: barW,
        height: barH,
        color: ink,
      });
      page.drawRectangle({
        x: xStart + 6 + barW + Math.max(2.6, g * 0.45),
        y: yBottomPdf,
        width: barW,
        height: barH,
        color: ink,
      });
      return;
    }

    // TAB (6-string guitar or 4-string bass/ukulele)
    const staffH = band.bottomY - band.topY;
    const letterSize = Math.max(6, Math.min(13, staffH * 0.28));
    const letters = ['T', 'A', 'B'] as const;
    const centerX = xStart + Math.max(10, g * 1.45);
    const stepY = staffH / 3;
    for (let i = 0; i < letters.length; i += 1) {
      const ch = letters[i];
      const w = fontBold.widthOfTextAtSize(ch, letterSize);
      const midYTop = band.topY + stepY * (i + 0.5);
      // Center vertically on the TAB band using cap height approximation (~0.72 of font size)
      page.drawText(ch, {
        x: centerX - w / 2,
        y: py(midYTop + letterSize * 0.35),
        size: letterSize,
        font: fontBold,
        color: ink,
      });
    }
  };

  let firstPageLayout: PageLayout | null = null;
  let totalSystems = 0;

  for (let pNum = 1; pNum <= safe.pageCount; pNum += 1) {
    const layout = buildPageLayout(config, pNum);
    if (!firstPageLayout) firstPageLayout = layout;
    totalSystems += layout.systems.length;

    const page = doc.addPage([layout.pageWidth, layout.pageHeight]);
    const py = (yTop: number) => layout.pageHeight - yTop;

    // Header on page 1
    if (layout.header) {
      const h = layout.header;
      if (titleSafe) {
        const titleSize = 16;
        const tw = fontBold.widthOfTextAtSize(titleSafe, titleSize);
        page.drawText(titleSafe, {
          x: Math.max(h.leftX, h.centerX - tw / 2),
          y: py(h.titleY),
          size: titleSize,
          font: fontBold,
          color: headerInk,
        });
      } else {
        // Subtle blank title write-in line
        const lineW = Math.min(240, layout.contentWidth * 0.48);
        page.drawLine({
          start: { x: h.centerX - lineW / 2, y: py(h.titleY + 2) },
          end: { x: h.centerX + lineW / 2, y: py(h.titleY + 2) },
          thickness: 0.6,
          color: subtleInk,
          opacity: 0.5,
        });
      }

      const leftParts: string[] = [];
      const tempoSafe = sanitizeWinAnsi(config.tempo.trim());
      const keySafe = sanitizeWinAnsi(config.keySignature.trim());
      const timeSafe = sanitizeWinAnsi(config.timeSignature.trim());
      if (tempoSafe) leftParts.push(`${sanitizeWinAnsi(labels.tempoLabel)}: ${tempoSafe}`);
      if (keySafe) leftParts.push(`${sanitizeWinAnsi(labels.keyLabel)}: ${keySafe}`);
      if (timeSafe) leftParts.push(`${sanitizeWinAnsi(labels.timeLabel)}: ${timeSafe}`);

      const leftMeta = leftParts.join('   |   ');
      if (leftMeta) {
        page.drawText(leftMeta, {
          x: h.leftX,
          y: py(h.metaY),
          size: 8.5,
          font: fontRegular,
          color: subtleInk,
        });
      }

      if (composerSafe) {
        const rightMeta = `${sanitizeWinAnsi(labels.composerLabel)}: ${composerSafe}`;
        const rw = fontRegular.widthOfTextAtSize(rightMeta, 8.5);
        page.drawText(rightMeta, {
          x: Math.max(h.leftX, h.rightX - rw),
          y: py(h.metaY),
          size: 8.5,
          font: fontRegular,
          color: subtleInk,
        });
      }

      page.drawLine({
        start: { x: h.leftX, y: py(h.dividerY) },
        end: { x: h.rightX, y: py(h.dividerY) },
        thickness: 0.5,
        color: subtleInk,
        opacity: 0.35,
      });
    }

    // Optional blank chord box strip
    for (const box of layout.chordStrip) {
      drawChordBox(page, py, box);
    }

    // Systems (staves, tabs, braces, barlines, or chord grid)
    for (const sys of layout.systems) {
      if (sys.chordBoxes.length > 0) {
        for (const box of sys.chordBoxes) {
          drawChordBox(page, py, box);
        }
        continue;
      }

      // Horizontal staff lines
      for (const band of sys.bands) {
        for (const ly of band.lineYs) {
          page.drawLine({
            start: { x: sys.xStart, y: py(ly) },
            end: { x: sys.xEnd, y: py(ly) },
            thickness: lineWidth,
            color: ink,
            lineCap: LineCapStyle.Projecting,
          });
        }
      }

      // Left / right connecting barlines
      if (sys.hasLeftBar && sys.bands.length > 0) {
        const topLine = sys.bands[0].topY;
        const botLine = sys.bands[sys.bands.length - 1].bottomY;
        page.drawLine({
          start: { x: sys.xStart, y: py(topLine) },
          end: { x: sys.xStart, y: py(botLine) },
          thickness: Math.max(0.85, lineWidth * 1.4),
          color: ink,
          lineCap: LineCapStyle.Projecting,
        });
      }

      if (sys.hasRightBar && sys.bands.length > 0) {
        const topLine = sys.bands[0].topY;
        const botLine = sys.bands[sys.bands.length - 1].bottomY;
        page.drawLine({
          start: { x: sys.xEnd, y: py(topLine) },
          end: { x: sys.xEnd, y: py(botLine) },
          thickness: Math.max(0.85, lineWidth * 1.4),
          color: ink,
          lineCap: LineCapStyle.Projecting,
        });
      }

      // Internal barlines
      if (sys.barlineXs.length > 0 && sys.bands.length > 0) {
        const topLine = sys.bands[0].topY;
        const botLine = sys.bands[sys.bands.length - 1].bottomY;
        for (const bx of sys.barlineXs) {
          if (config.template === 'grand' || config.template === 'notation-tab') {
            page.drawLine({
              start: { x: bx, y: py(topLine) },
              end: { x: bx, y: py(botLine) },
              thickness: Math.max(0.45, lineWidth * 0.9),
              color: ink,
            });
          } else {
            for (const band of sys.bands) {
              page.drawLine({
                start: { x: bx, y: py(band.topY) },
                end: { x: bx, y: py(band.bottomY) },
                thickness: Math.max(0.45, lineWidth * 0.9),
                color: ink,
              });
            }
          }
        }
      }

      // Grand staff curly brace
      if (sys.hasBrace && sys.bands.length >= 2) {
        const topLine = sys.bands[0].topY;
        const botLine = sys.bands[sys.bands.length - 1].bottomY;
        const bracePath = buildBraceSvgPath(0, 0, botLine - topLine);
        page.drawSvgPath(bracePath, {
          x: sys.xStart,
          y: py(topLine),
          scale: 1,
          borderColor: ink,
          borderWidth: Math.max(1.2, lineWidth * 2.1),
        });
      }

      // Clefs / TAB labels / Drum clef
      if (config.showClef) {
        for (const band of sys.bands) {
          drawBandClef(page, py, sys.xStart, band);
        }
      }
    }

    // Optional page number footer for multi-page booklets
    if (layout.footerY !== null) {
      const footerText = sanitizeWinAnsi(
        labels.pageLabel.replace('{page}', String(pNum)).replace('{total}', String(safe.pageCount)),
      );
      const fw = fontRegular.widthOfTextAtSize(footerText, 8);
      page.drawText(footerText, {
        x: layout.pageWidth / 2 - fw / 2,
        y: py(layout.footerY),
        size: 8,
        font: fontRegular,
        color: subtleInk,
      });
    }
  }

  const bytes = await doc.save();
  return {
    bytes,
    pageCount: safe.pageCount,
    systemsPerPage: firstPageLayout ? firstPageLayout.systems.length : 0,
    totalSystems,
  };
}
