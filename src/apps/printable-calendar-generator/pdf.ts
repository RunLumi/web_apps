import {
  buildMonthGrid,
  buildPdfFilename,
  buildYearGrids,
  getPaperDimensions,
  toWinAnsiSafe,
  type CalendarLayout,
  type MonthGrid,
  type Orientation,
  type PaperSize,
  type WeekStart,
} from './calendar.ts';

export { buildPdfFilename, getPaperDimensions };

export type CalendarPdfOptions = {
  layout: CalendarLayout;
  year: number;
  month: number;
  paperSize: PaperSize;
  orientation: Orientation;
  weekStart: WeekStart;
  showIsoWeeks: boolean;
  includeNotes: boolean;
  customTitle?: string;
  monthNames: readonly string[];
  weekdayNames: readonly string[];
  weekLabel?: string;
  notesLabel?: string;
};

const FALLBACK_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const FALLBACK_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function resolveSafeLabel(candidate: string | undefined, fallback: string): string {
  if (!candidate) return fallback;
  const safe = toWinAnsiSafe(candidate);
  return safe || fallback;
}

/**
 * Lazily loads pdf-lib and generates a vector printable calendar PDF as Uint8Array.
 */
export async function generateCalendarPdf(options: CalendarPdfOptions): Promise<Uint8Array> {
  const grids: MonthGrid[] | null =
    options.layout === 'yearly'
      ? buildYearGrids(options.year, options.weekStart)
      : (() => {
          const single = buildMonthGrid(options.year, options.month, options.weekStart);
          return single ? [single] : null;
        })();

  if (!grids || grids.length === 0) {
    throw new Error('Invalid calendar year or month.');
  }

  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const [pageWidth, pageHeight] = getPaperDimensions(options.paperSize, options.orientation);
  const margin = 36;
  const contentWidth = pageWidth - margin * 2;
  const safeCustomTitle = options.customTitle ? toWinAnsiSafe(options.customTitle) : '';
  const safeWeekLabel = resolveSafeLabel(options.weekLabel, 'Wk');
  const safeNotesLabel = resolveSafeLabel(options.notesLabel, 'Notes');
  const hasNotes = options.layout === 'monthly' && options.includeNotes;

  const orderedWeekdays = Array.from({ length: 7 }, (_, i) => {
    const dow = (options.weekStart + i) % 7;
    return resolveSafeLabel(options.weekdayNames[dow], FALLBACK_WEEKDAYS[dow]);
  });

  const colorText = rgb(0.11, 0.14, 0.19);
  const colorMuted = rgb(0.42, 0.47, 0.54);
  const colorHeaderFill = rgb(0.93, 0.95, 0.98);
  const colorWeekendFill = rgb(0.96, 0.97, 0.985);
  const colorGridLine = rgb(0.8, 0.83, 0.88);
  const colorOuterBorder = rgb(0.28, 0.33, 0.41);
  const colorNotesLine = rgb(0.82, 0.85, 0.9);

  for (const grid of grids) {
    const page = pdfDoc.addPage([pageWidth, pageHeight]);
    const monthTitle = resolveSafeLabel(
      options.monthNames[grid.month - 1],
      FALLBACK_MONTHS[grid.month - 1],
    );
    const heading = `${monthTitle} ${grid.year}`;

    const headerHeight = safeCustomTitle ? 54 : 38;
    const notesHeight = hasNotes ? (options.orientation === 'portrait' ? 136 : 92) : 0;
    const notesGap = hasNotes ? 14 : 0;

    if (safeCustomTitle) {
      let titleSize = 11;
      while (titleSize > 8 && fontRegular.widthOfTextAtSize(safeCustomTitle, titleSize) > contentWidth) {
        titleSize -= 0.5;
      }
      page.drawText(safeCustomTitle, {
        x: margin,
        y: pageHeight - margin - 11,
        size: titleSize,
        font: fontRegular,
        color: colorMuted,
      });
    }

    page.drawText(heading, {
      x: margin,
      y: pageHeight - margin - (safeCustomTitle ? 34 : 22),
      size: 21,
      font: fontBold,
      color: colorText,
    });

    const gridTop = pageHeight - margin - headerHeight;
    const gridBottom = margin + notesHeight + notesGap;
    const gridHeight = gridTop - gridBottom;
    const weekHeaderHeight = 24;
    const bodyHeight = gridHeight - weekHeaderHeight;
    const rowHeight = bodyHeight / grid.weeks.length;

    const isoColWidth = options.showIsoWeeks ? 34 : 0;
    const dayColWidth = (contentWidth - isoColWidth) / 7;

    // Header background
    page.drawRectangle({
      x: margin,
      y: gridTop - weekHeaderHeight,
      width: contentWidth,
      height: weekHeaderHeight,
      color: colorHeaderFill,
    });

    // Weekend column shading in body rows
    for (let c = 0; c < 7; c++) {
      const dow = (options.weekStart + c) % 7;
      if (dow === 0 || dow === 6) {
        const colX = margin + isoColWidth + c * dayColWidth;
        page.drawRectangle({
          x: colX,
          y: gridBottom,
          width: dayColWidth,
          height: bodyHeight,
          color: colorWeekendFill,
        });
      }
    }

    // Weekday and ISO week header labels
    if (options.showIsoWeeks) {
      const wkWidth = fontBold.widthOfTextAtSize(safeWeekLabel, 9.5);
      page.drawText(safeWeekLabel, {
        x: margin + (isoColWidth - wkWidth) / 2,
        y: gridTop - weekHeaderHeight + 8,
        size: 9.5,
        font: fontBold,
        color: colorMuted,
      });
    }

    for (let c = 0; c < 7; c++) {
      const label = orderedWeekdays[c];
      const textWidth = fontBold.widthOfTextAtSize(label, 10);
      const cellX = margin + isoColWidth + c * dayColWidth;
      page.drawText(label, {
        x: cellX + (dayColWidth - textWidth) / 2,
        y: gridTop - weekHeaderHeight + 8,
        size: 10,
        font: fontBold,
        color: colorText,
      });
    }

    // Horizontal inner grid lines
    page.drawLine({
      start: { x: margin, y: gridTop - weekHeaderHeight },
      end: { x: margin + contentWidth, y: gridTop - weekHeaderHeight },
      thickness: 0.9,
      color: colorOuterBorder,
    });

    for (let r = 1; r < grid.weeks.length; r++) {
      const lineY = gridTop - weekHeaderHeight - r * rowHeight;
      page.drawLine({
        start: { x: margin, y: lineY },
        end: { x: margin + contentWidth, y: lineY },
        thickness: 0.6,
        color: colorGridLine,
      });
    }

    // Vertical inner grid lines
    if (options.showIsoWeeks) {
      page.drawLine({
        start: { x: margin + isoColWidth, y: gridBottom },
        end: { x: margin + isoColWidth, y: gridTop },
        thickness: 0.75,
        color: colorGridLine,
      });
    }

    for (let c = 1; c < 7; c++) {
      const lineX = margin + isoColWidth + c * dayColWidth;
      page.drawLine({
        start: { x: lineX, y: gridBottom },
        end: { x: lineX, y: gridTop },
        thickness: 0.6,
        color: colorGridLine,
      });
    }

    // Outer calendar grid border
    page.drawRectangle({
      x: margin,
      y: gridBottom,
      width: contentWidth,
      height: gridHeight,
      borderWidth: 1,
      borderColor: colorOuterBorder,
    });

    // Cell contents: ISO week numbers & day numbers
    const dayFontSize = options.orientation === 'portrait' && grid.weeks.length === 6 ? 10.5 : 11.5;
    for (let r = 0; r < grid.weeks.length; r++) {
      const week = grid.weeks[r];
      const cellTop = gridTop - weekHeaderHeight - r * rowHeight;

      if (options.showIsoWeeks) {
        const wkStr = String(week.isoWeek);
        const wkTextWidth = fontRegular.widthOfTextAtSize(wkStr, 9.5);
        page.drawText(wkStr, {
          x: margin + (isoColWidth - wkTextWidth) / 2,
          y: cellTop - rowHeight / 2 - 3.5,
          size: 9.5,
          font: fontRegular,
          color: colorMuted,
        });
      }

      for (let c = 0; c < 7; c++) {
        const cell = week.cells[c];
        if (cell.day === null) continue;
        const cellX = margin + isoColWidth + c * dayColWidth;
        page.drawText(String(cell.day), {
          x: cellX + 6,
          y: cellTop - 16,
          size: dayFontSize,
          font: fontBold,
          color: cell.isWeekend ? colorMuted : colorText,
        });
      }
    }

    // Optional ruled notes section for monthly layout
    if (hasNotes) {
      const notesTop = margin + notesHeight;
      page.drawText(safeNotesLabel, {
        x: margin,
        y: notesTop - 11,
        size: 10.5,
        font: fontBold,
        color: colorText,
      });

      const lineCount = options.orientation === 'portrait' ? 5 : 3;
      const lineAreaTop = notesTop - 24;
      const lineStep = (lineAreaTop - margin) / lineCount;

      for (let i = 0; i < lineCount; i++) {
        const y = lineAreaTop - i * lineStep;
        page.drawLine({
          start: { x: margin, y },
          end: { x: margin + contentWidth, y },
          thickness: 0.65,
          color: colorNotesLine,
        });
      }
    }
  }

  return pdfDoc.save();
}
