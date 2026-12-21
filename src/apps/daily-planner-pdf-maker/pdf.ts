import {
  buildDailyPlannerLayout,
  buildDropletSvgPath,
  buildSheetDays,
  MAX_ITEM_LENGTH,
  PLANNER_PALETTES,
  sanitizeTitleText,
  sanitizeWinAnsi,
  wrapTextToWidth,
  type DailyPlannerLayout,
  type PlannerConfig,
  type SectionBox,
  type SheetDayMeta,
} from './planner';

export interface PlannerPdfLabels {
  defaultTitle: string;
  dateFieldLabel: string;
  weekdayNames: string[];
  monthNames: string[];
  scheduleTitles: {
    schedule: string;
    focusBlocks: string;
    timeline: string;
    morning: string;
    afternoon: string;
  };
  sectionTitles: {
    priorities: string;
    tasks: string;
    admin: string;
    shutdown: string;
    meetings: string;
    waiting: string;
    notes: string;
    reflection: string;
    'focus-banner': string;
  };
  waterLabel: string;
  energyLabel: string;
  gratitudeLabel: string;
  tomorrowLabel: string;
  pageLabel: string;
}

export interface GeneratedPlannerPdf {
  bytes: Uint8Array;
  pageCount: number;
}

function formatDayHeading(day: SheetDayMeta, labels: PlannerPdfLabels): string {
  if (!day.isoDate || day.weekdayIndex === null || day.month === null || day.day === null || day.year === null) {
    return '';
  }
  const weekday = labels.weekdayNames[day.weekdayIndex] ?? '';
  const month = labels.monthNames[day.month - 1] ?? '';
  return sanitizeWinAnsi(`${weekday}, ${month} ${day.day}, ${day.year}`);
}

export async function generateDailyPlannerPdf(
  config: PlannerConfig,
  labels: PlannerPdfLabels,
): Promise<GeneratedPlannerPdf> {
  const { PDFDocument, StandardFonts, LineCapStyle, rgb } = await import('pdf-lib');

  const layout: DailyPlannerLayout = buildDailyPlannerLayout(config);
  const days = buildSheetDays(config);
  const palette = PLANNER_PALETTES[config.palette];

  const primary = rgb(palette.primaryRgb.r, palette.primaryRgb.g, palette.primaryRgb.b);
  const accent = rgb(palette.accentRgb.r, palette.accentRgb.g, palette.accentRgb.b);
  const subtle = rgb(palette.subtleRgb.r, palette.subtleRgb.g, palette.subtleRgb.b);
  const rule = rgb(palette.ruleRgb.r, palette.ruleRgb.g, palette.ruleRgb.b);
  const dot = rgb(palette.dotRgb.r, palette.dotRgb.g, palette.dotRgb.b);
  const tint = rgb(palette.tintRgb.r, palette.tintRgb.g, palette.tintRgb.b);
  const softBand = rgb(palette.softBandRgb.r, palette.softBandRgb.g, palette.softBandRgb.b);
  const textColor = rgb(palette.textRgb.r, palette.textRgb.g, palette.textRgb.b);

  const doc = await PDFDocument.create();
  const safeCustomTitle = sanitizeTitleText(config.customTitle);
  const docTitle = safeCustomTitle || sanitizeTitleText(labels.defaultTitle) || 'Daily Planner';
  doc.setTitle(docTitle);
  doc.setCreator('RunLumi Daily Planner & Time-Blocking Sheet Maker');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const fitLine = (raw: string, maxWidth: number, fontSize: number, bold = false): string => {
    const clean = sanitizeWinAnsi(raw).replace(/\s+/g, ' ').trim();
    if (!clean) return '';
    const font = bold ? fontBold : fontRegular;
    if (font.widthOfTextAtSize(clean, fontSize) <= maxWidth) return clean;
    let trimmed = clean;
    while (trimmed.length > 0 && font.widthOfTextAtSize(`${trimmed}...`, fontSize) > maxWidth) {
      trimmed = trimmed.slice(0, -1);
    }
    return trimmed ? `${trimmed}...` : '';
  };

  const getSectionAgendaItems = (id: SectionBox['id']): string[] => {
    if (config.mode !== 'agenda') return [];
    switch (id) {
      case 'priorities':
      case 'focus-banner':
        return config.agenda.priorities;
      case 'tasks':
      case 'admin':
      case 'meetings':
        return config.agenda.tasks;
      case 'shutdown':
      case 'waiting':
        return config.agenda.secondaryList;
      default:
        return [];
    }
  };

  for (const day of days) {
    const page = doc.addPage([layout.pageWidth, layout.pageHeight]);
    const py = (yTop: number) => layout.pageHeight - yTop;

    // 1. Optional binder hole-punch guides
    for (const guide of layout.punchGuides) {
      page.drawCircle({
        x: guide.cx,
        y: py(guide.cy),
        size: guide.r,
        borderColor: dot,
        borderWidth: 0.65,
      });
      page.drawLine({
        start: { x: guide.cx - guide.r * 0.48, y: py(guide.cy) },
        end: { x: guide.cx + guide.r * 0.48, y: py(guide.cy) },
        thickness: 0.45,
        color: rule,
        lineCap: LineCapStyle.Round,
      });
      page.drawLine({
        start: { x: guide.cx, y: py(guide.cy - guide.r * 0.48) },
        end: { x: guide.cx, y: py(guide.cy + guide.r * 0.48) },
        thickness: 0.45,
        color: rule,
        lineCap: LineCapStyle.Round,
      });
    }

    // 2. Editorial Header Bar
    const h = layout.headerBox;
    const titleText = safeCustomTitle || sanitizeWinAnsi(labels.defaultTitle).toUpperCase();
    const titleSize = layout.compact ? 12.5 : 15.5;
    page.drawText(fitLine(titleText, h.width * 0.56, titleSize, true), {
      x: h.x,
      y: py(layout.headerTitleY),
      size: titleSize,
      font: fontBold,
      color: primary,
    });

    const dateHeading = formatDayHeading(day, labels);
    const dateFieldX = h.x + h.width * 0.57;
    const dateFieldW = h.width - h.width * 0.57;
    if (dateHeading) {
      const dateSize = layout.compact ? 8.2 : 9.6;
      const fittedDate = fitLine(dateHeading, dateFieldW, dateSize, false);
      const dw = fontRegular.widthOfTextAtSize(fittedDate, dateSize);
      page.drawText(fittedDate, {
        x: h.x + h.width - dw,
        y: py(layout.headerDateBaselineY),
        size: dateSize,
        font: fontRegular,
        color: textColor,
      });
      const tagSize = layout.compact ? 5.6 : 6.2;
      const tagText = sanitizeWinAnsi(labels.dateFieldLabel).toUpperCase();
      const tw = fontBold.widthOfTextAtSize(tagText, tagSize);
      page.drawText(tagText, {
        x: h.x + h.width - tw,
        y: py(layout.headerDateBaselineY - (layout.compact ? 10 : 12)),
        size: tagSize,
        font: fontBold,
        color: subtle,
      });
    } else {
      const tagSize = layout.compact ? 5.8 : 6.4;
      const tagText = sanitizeWinAnsi(labels.dateFieldLabel).toUpperCase();
      page.drawText(tagText, {
        x: dateFieldX,
        y: py(layout.headerDateBaselineY - (layout.compact ? 9.5 : 11.5)),
        size: tagSize,
        font: fontBold,
        color: subtle,
      });
      page.drawLine({
        start: { x: dateFieldX, y: py(layout.headerDateBaselineY + 1.5) },
        end: { x: h.x + h.width, y: py(layout.headerDateBaselineY + 1.5) },
        thickness: 0.75,
        color: rule,
        lineCap: LineCapStyle.Projecting,
      });
    }

    // Crisp double-rule header underline
    const headerBottomY = h.y + h.height;
    page.drawLine({
      start: { x: h.x, y: py(headerBottomY - 2) },
      end: { x: h.x + h.width, y: py(headerBottomY - 2) },
      thickness: 1.25,
      color: primary,
      lineCap: LineCapStyle.Projecting,
    });
    page.drawLine({
      start: { x: h.x, y: py(headerBottomY + 0.5) },
      end: { x: h.x + h.width, y: py(headerBottomY + 0.5) },
      thickness: 0.4,
      color: accent,
      lineCap: LineCapStyle.Projecting,
    });

    // 3. Schedule sections
    for (const sched of layout.scheduleSections) {
      // Header bar tint
      if (config.palette !== 'bw') {
        page.drawRectangle({
          x: sched.box.x,
          y: py(sched.box.y + sched.headerHeight),
          width: sched.box.width,
          height: sched.headerHeight,
          color: tint,
        });
      }

      // Alternating subtle time-block bands
      for (const r of sched.rows) {
        if (r.accentBand && config.palette !== 'bw') {
          page.drawRectangle({
            x: r.row.x,
            y: py(r.row.y + r.row.height),
            width: r.row.width,
            height: r.row.height,
            color: softBand,
          });
        }
      }

      // Row dividers & labels
      for (let i = 0; i < sched.rows.length; i += 1) {
        const r = sched.rows[i];
        const slotText =
          config.intervalMinutes === 30 && !r.slot.isHour
            ? r.slot.shortLabel
            : r.slot.shortLabel;
        const timeStr = sanitizeWinAnsi(slotText);
        const font = r.slot.isHour ? fontBold : fontRegular;
        const timeW = font.widthOfTextAtSize(timeStr, layout.scheduleFontSizePt);
        page.drawText(timeStr, {
          x: r.row.x + Math.max(3, r.labelWidth - timeW - 5),
          y: py(r.textBaselineY),
          size: layout.scheduleFontSizePt,
          font,
          color: r.slot.isHour ? primary : subtle,
        });

        // Agenda entry text inside schedule row
        if (config.mode === 'agenda') {
          const entry = config.agenda.scheduleEntries[r.slot.key] ?? '';
          if (entry.trim()) {
            const availW = r.row.width - r.labelWidth - 10;
            const entrySize = Math.min(layout.bodyFontSizePt, Math.max(5.5, r.row.height * 0.56));
            const fitted = fitLine(entry.slice(0, MAX_ITEM_LENGTH), availW, entrySize, false);
            if (fitted) {
              page.drawText(fitted, {
                x: r.row.x + r.labelWidth + 6,
                y: py(r.textBaselineY),
                size: entrySize,
                font: fontRegular,
                color: textColor,
              });
            }
          }
        }

        // Bottom hairline divider
        if (i < sched.rows.length - 1) {
          const nextIsHour = sched.rows[i + 1].slot.isHour;
          page.drawLine({
            start: { x: r.row.x, y: py(r.dividerY) },
            end: { x: r.row.x + r.row.width, y: py(r.dividerY) },
            thickness: nextIsHour ? 0.55 : 0.35,
            color: nextIsHour ? rule : dot,
            dashArray: nextIsHour ? undefined : [2, 2],
            lineCap: LineCapStyle.Projecting,
          });
        }
      }

      // Vertical divider between time labels and notes area
      page.drawLine({
        start: { x: sched.box.x + sched.labelColWidth, y: py(sched.box.y + sched.headerHeight) },
        end: { x: sched.box.x + sched.labelColWidth, y: py(sched.box.y + sched.box.height) },
        thickness: 0.55,
        color: rule,
        lineCap: LineCapStyle.Projecting,
      });

      // Header bottom rule + label
      page.drawLine({
        start: { x: sched.box.x, y: py(sched.box.y + sched.headerHeight) },
        end: { x: sched.box.x + sched.box.width, y: py(sched.box.y + sched.headerHeight) },
        thickness: 0.75,
        color: primary,
        lineCap: LineCapStyle.Projecting,
      });
      const schedTitle = sanitizeWinAnsi(labels.scheduleTitles[sched.titleKey]).toUpperCase();
      page.drawText(fitLine(schedTitle, sched.box.width - 12, layout.sectionLabelFontSizePt, true), {
        x: sched.box.x + 6,
        y: py(sched.box.y + sched.headerHeight - (layout.compact ? 4.8 : 5.8)),
        size: layout.sectionLabelFontSizePt,
        font: fontBold,
        color: primary,
      });

      // Crisp outer frame
      page.drawRectangle({
        x: sched.box.x,
        y: py(sched.box.y + sched.box.height),
        width: sched.box.width,
        height: sched.box.height,
        borderColor: primary,
        borderWidth: 0.85,
      });
    }

    // 4. Modular content sections
    for (const sec of layout.sections) {
      if (config.palette !== 'bw') {
        page.drawRectangle({
          x: sec.box.x,
          y: py(sec.box.y + sec.headerHeight),
          width: sec.box.width,
          height: sec.headerHeight,
          color: tint,
        });
      }

      page.drawLine({
        start: { x: sec.box.x, y: py(sec.box.y + sec.headerHeight) },
        end: { x: sec.box.x + sec.box.width, y: py(sec.box.y + sec.headerHeight) },
        thickness: 0.7,
        color: primary,
        lineCap: LineCapStyle.Projecting,
      });

      const title = sanitizeWinAnsi(labels.sectionTitles[sec.id]).toUpperCase();
      page.drawText(fitLine(title, sec.box.width - 12, layout.sectionLabelFontSizePt, true), {
        x: sec.box.x + 6,
        y: py(sec.box.y + sec.headerHeight - (layout.compact ? 4.6 : 5.6)),
        size: layout.sectionLabelFontSizePt,
        font: fontBold,
        color: primary,
      });

      const items = getSectionAgendaItems(sec.id);

      if (sec.kind === 'focus-line') {
        const ly = sec.inner.y + sec.inner.height - (layout.compact ? 6.5 : 8);
        page.drawLine({
          start: { x: sec.inner.x + 8, y: py(ly) },
          end: { x: sec.inner.x + sec.inner.width - 8, y: py(ly) },
          thickness: 0.65,
          color: rule,
          lineCap: LineCapStyle.Projecting,
        });
        const focusText = items[0] ?? '';
        if (focusText.trim()) {
          page.drawText(
            fitLine(focusText, sec.inner.width - 18, layout.bodyFontSizePt + 1, true),
            {
              x: sec.inner.x + 8,
              y: py(ly - 3),
              size: layout.bodyFontSizePt + 1,
              font: fontBold,
              color: textColor,
            },
          );
        }
      } else if (sec.kind === 'numbered' || sec.kind === 'checkbox') {
        sec.rows.forEach((row, idx) => {
          if (row.numberLabel) {
            page.drawCircle({
              x: row.boxX + row.boxSize / 2,
              y: py(row.boxY + row.boxSize / 2),
              size: row.boxSize * 0.56,
              borderColor: accent,
              borderWidth: 0.75,
            });
            const nSize = layout.compact ? 5.2 : 5.8;
            const nw = fontBold.widthOfTextAtSize(row.numberLabel, nSize);
            page.drawText(row.numberLabel, {
              x: row.boxX + row.boxSize / 2 - nw / 2,
              y: py(row.boxY + row.boxSize / 2 + nSize * 0.34),
              size: nSize,
              font: fontBold,
              color: primary,
            });
          } else {
            page.drawRectangle({
              x: row.boxX,
              y: py(row.boxY + row.boxSize),
              width: row.boxSize,
              height: row.boxSize,
              borderColor: accent,
              borderWidth: 0.7,
              borderDashArray: row.dashed ? [1.8, 1.4] : undefined,
            });
          }

          page.drawLine({
            start: { x: row.lineStartX, y: py(row.baselineY + 1.4) },
            end: { x: row.lineEndX, y: py(row.baselineY + 1.4) },
            thickness: 0.45,
            color: rule,
            dashArray: row.dashed ? [2.2, 2.2] : undefined,
            lineCap: LineCapStyle.Projecting,
          });

          const text = items[idx] ?? '';
          if (text.trim()) {
            const availW = row.lineEndX - row.lineStartX - 2;
            const fitted = fitLine(
              text.slice(0, MAX_ITEM_LENGTH),
              availW,
              layout.bodyFontSizePt,
              false,
            );
            if (fitted) {
              page.drawText(fitted, {
                x: row.lineStartX + 1,
                y: py(row.baselineY - 0.5),
                size: layout.bodyFontSizePt,
                font: fontRegular,
                color: textColor,
              });
            }
          }
        });
      } else if (sec.kind === 'lined') {
        for (const l of sec.lines) {
          page.drawLine({
            start: { x: l.x1, y: py(l.y1) },
            end: { x: l.x2, y: py(l.y2) },
            thickness: 0.45,
            color: rule,
            lineCap: LineCapStyle.Projecting,
          });
        }
        if (config.mode === 'agenda' && config.agenda.notes.trim() && sec.lines.length > 0) {
          const maxW = sec.inner.width - 14;
          const wrapped = wrapTextToWidth(
            config.agenda.notes,
            maxW,
            (s) => fontRegular.widthOfTextAtSize(s, layout.bodyFontSizePt - 0.4),
            sec.lines.length,
          );
          wrapped.forEach((lineStr, idx) => {
            if (!lineStr) return;
            page.drawText(lineStr, {
              x: sec.inner.x + 7,
              y: py(sec.lines[idx].y1 - 2.2),
              size: layout.bodyFontSizePt - 0.4,
              font: fontRegular,
              color: textColor,
            });
          });
        }
      } else if (sec.kind === 'dot') {
        for (const pt of sec.dots) {
          page.drawCircle({
            x: pt.x,
            y: py(pt.y),
            size: 0.65,
            color: dot,
          });
        }
        if (config.mode === 'agenda' && config.agenda.notes.trim()) {
          const stepY = layout.compact ? 12 : 14.17;
          const maxLines = Math.max(1, Math.floor((sec.inner.height - 16) / stepY));
          const maxW = sec.inner.width - 18;
          const wrapped = wrapTextToWidth(
            config.agenda.notes,
            maxW,
            (s) => fontRegular.widthOfTextAtSize(s, layout.bodyFontSizePt),
            maxLines,
          );
          wrapped.forEach((lineStr, idx) => {
            if (!lineStr) return;
            page.drawText(lineStr, {
              x: sec.inner.x + 9,
              y: py(sec.inner.y + 16 + idx * stepY),
              size: layout.bodyFontSizePt,
              font: fontRegular,
              color: textColor,
            });
          });
        }
      }

      // Outer box border on top
      page.drawRectangle({
        x: sec.box.x,
        y: py(sec.box.y + sec.box.height),
        width: sec.box.width,
        height: sec.box.height,
        borderColor: primary,
        borderWidth: 0.8,
      });
    }

    // 5. Optional bottom tracker strip
    if (layout.waterModule) {
      const wm = layout.waterModule;
      page.drawRectangle({
        x: wm.box.x,
        y: py(wm.box.y + wm.box.height),
        width: wm.box.width,
        height: wm.box.height,
        borderColor: primary,
        borderWidth: 0.75,
        color: config.palette === 'bw' ? undefined : tint,
      });
      const wLabel = sanitizeWinAnsi(labels.waterLabel).toUpperCase();
      page.drawText(wLabel, {
        x: wm.box.x + 7,
        y: py(wm.box.y + wm.box.height / 2 + layout.sectionLabelFontSizePt * 0.32),
        size: layout.sectionLabelFontSizePt,
        font: fontBold,
        color: primary,
      });
      for (const drop of wm.droplets) {
        page.drawSvgPath(buildDropletSvgPath(0, 0, drop.size), {
          x: drop.cx,
          y: py(drop.cy),
          borderColor: accent,
          borderWidth: 0.75,
        });
      }
    }

    if (layout.energyModule) {
      const em = layout.energyModule;
      page.drawRectangle({
        x: em.box.x,
        y: py(em.box.y + em.box.height),
        width: em.box.width,
        height: em.box.height,
        borderColor: primary,
        borderWidth: 0.75,
        color: config.palette === 'bw' ? undefined : tint,
      });
      const eLabel = sanitizeWinAnsi(labels.energyLabel).toUpperCase();
      page.drawText(eLabel, {
        x: em.box.x + 7,
        y: py(em.box.y + em.box.height / 2 + layout.sectionLabelFontSizePt * 0.32),
        size: layout.sectionLabelFontSizePt,
        font: fontBold,
        color: primary,
      });
      for (const c of em.circles) {
        page.drawCircle({
          x: c.cx,
          y: py(c.cy),
          size: c.r,
          borderColor: accent,
          borderWidth: 0.75,
        });
        const label = String(c.value);
        const fs = layout.compact ? 5.6 : 6.4;
        const lw = fontBold.widthOfTextAtSize(label, fs);
        page.drawText(label, {
          x: c.cx - lw / 2,
          y: py(c.cy + fs * 0.34),
          size: fs,
          font: fontBold,
          color: subtle,
        });
      }
    }

    const drawBottomTextModule = (
      mod: NonNullable<DailyPlannerLayout['gratitudeModule']>,
      labelText: string,
      valueText: string,
    ) => {
      page.drawRectangle({
        x: mod.box.x,
        y: py(mod.box.y + mod.box.height),
        width: mod.box.width,
        height: mod.box.height,
        borderColor: primary,
        borderWidth: 0.75,
      });
      const cleanLabel = sanitizeWinAnsi(labelText).toUpperCase();
      page.drawText(cleanLabel, {
        x: mod.box.x + 6,
        y: py(mod.box.y + (layout.compact ? 9.5 : 11)),
        size: layout.compact ? 5.5 : 6.2,
        font: fontBold,
        color: subtle,
      });
      page.drawLine({
        start: { x: mod.line.x1, y: py(mod.line.y1) },
        end: { x: mod.line.x2, y: py(mod.line.y2) },
        thickness: 0.45,
        color: rule,
        lineCap: LineCapStyle.Projecting,
      });
      if (config.mode === 'agenda' && valueText.trim()) {
        const fitted = fitLine(
          valueText.slice(0, MAX_ITEM_LENGTH),
          mod.line.x2 - mod.line.x1 - 2,
          layout.bodyFontSizePt - 0.5,
          false,
        );
        if (fitted) {
          page.drawText(fitted, {
            x: mod.textX,
            y: py(mod.textBaselineY),
            size: layout.bodyFontSizePt - 0.5,
            font: fontRegular,
            color: textColor,
          });
        }
      }
    };

    if (layout.gratitudeModule) {
      drawBottomTextModule(layout.gratitudeModule, labels.gratitudeLabel, config.agenda.gratitude);
    }
    if (layout.tomorrowModule) {
      drawBottomTextModule(layout.tomorrowModule, labels.tomorrowLabel, config.agenda.tomorrow);
    }

    // 6. Optional page footer
    if (layout.footerY !== null) {
      const footerText = sanitizeWinAnsi(
        labels.pageLabel
          .replace('{page}', String(day.pageNumber))
          .replace('{total}', String(day.totalPages)),
      );
      const fw = fontRegular.widthOfTextAtSize(footerText, 7.2);
      page.drawText(footerText, {
        x: layout.pageWidth / 2 - fw / 2,
        y: py(layout.footerY),
        size: 7.2,
        font: fontRegular,
        color: subtle,
      });
    }
  }

  const bytes = await doc.save();
  return { bytes, pageCount: days.length };
}
