import { useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalendar,
  IconCheck,
  IconClock,
  IconDownload,
  IconEye,
  IconFileText,
  IconFileTypePdf,
  IconInfoCircle,
  IconPalette,
  IconPlus,
  IconPrinter,
  IconRefresh,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildDailyPlannerLayout,
  buildDropletSvgPath,
  buildPlannerFilename,
  buildSheetDays,
  clamp,
  CLOCK_FORMAT_IDS,
  DEFAULT_PLANNER_CONFIG,
  EMPTY_AGENDA,
  formatClockLabel,
  INTERVAL_MINUTES_OPTIONS,
  LAYOUT_ARCHETYPE_IDS,
  MAX_END_HOUR,
  MAX_ITEM_LENGTH,
  MAX_NOTES_LENGTH,
  MAX_PACK_DAYS,
  MAX_START_HOUR,
  MAX_TASKS,
  MAX_TITLE_LENGTH,
  MIN_END_HOUR,
  MIN_PACK_DAYS,
  MIN_START_HOUR,
  PALETTE_IDS,
  PAPER_SIZE_IDS,
  PLANNER_MODE_IDS,
  PLANNER_PALETTES,
  round2,
  sanitizeTitleText,
  sanitizeWinAnsi,
  validatePlannerConfig,
  wrapTextToWidth,
  type AgendaContent,
  type ClockFormatId,
  type DailyPlannerLayout,
  type IntervalMinutes,
  type LayoutArchetypeId,
  type PaletteId,
  type PaperSizeId,
  type PlannerConfig,
  type PlannerModeId,
  type PlannerValidationError,
  type SectionBox,
  type SheetDayMeta,
} from './planner';
import { generateDailyPlannerPdf, type PlannerPdfLabels } from './pdf';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function formatFileSize(
  bytes: number,
  lang: AppProps['lang'],
  units: { b: string; kb: string; mb: string },
): string {
  const fmt = new Intl.NumberFormat(getLocale(lang).code, { maximumFractionDigits: 1 });
  if (bytes < 1024) return `${fmt.format(bytes)} ${units.b}`;
  if (bytes < 1024 * 1024) return `${fmt.format(bytes / 1024)} ${units.kb}`;
  return `${fmt.format(bytes / (1024 * 1024))} ${units.mb}`;
}

function formatHourOption(hour: number, clockFormat: ClockFormatId): string {
  return formatClockLabel(hour, 0, clockFormat, false);
}

function buildPdfLabels(ui: Record<string, string>): PlannerPdfLabels {
  return {
    defaultTitle: ui.pdfDefaultTitle,
    dateFieldLabel: ui.pdfDateLabel,
    weekdayNames: ui.pdfWeekdays.split(',').map((s) => s.trim()),
    monthNames: ui.pdfMonths.split(',').map((s) => s.trim()),
    scheduleTitles: {
      schedule: ui.pdfSchedule,
      focusBlocks: ui.pdfFocusBlocks,
      timeline: ui.pdfTimeline,
      morning: ui.pdfMorning,
      afternoon: ui.pdfAfternoon,
    },
    sectionTitles: {
      priorities: ui.pdfPriorities,
      tasks: ui.pdfTasks,
      admin: ui.pdfAdmin,
      shutdown: ui.pdfShutdown,
      meetings: ui.pdfMeetings,
      waiting: ui.pdfWaiting,
      notes: ui.pdfNotes,
      reflection: ui.pdfReflection,
      'focus-banner': ui.pdfFocusBanner,
    },
    waterLabel: ui.pdfWater,
    energyLabel: ui.pdfEnergy,
    gratitudeLabel: ui.pdfGratitude,
    tomorrowLabel: ui.pdfTomorrow,
    pageLabel: ui.pdfPageLabel,
  };
}

function buildSampleAgenda(ui: Record<string, string>): AgendaContent {
  return {
    priorities: [ui.sampleP1, ui.sampleP2, ui.sampleP3],
    tasks: [ui.sampleT1, ui.sampleT2, ui.sampleT3, ui.sampleT4, ui.sampleT5],
    secondaryList: [ui.sampleSec1, ui.sampleSec2, ui.sampleSec3],
    scheduleEntries: {
      '07:00': ui.sampleSched07,
      '08:00': ui.sampleSched08,
      '09:00': ui.sampleSched09,
      '11:00': ui.sampleSched11,
      '12:00': ui.sampleSched12,
      '14:00': ui.sampleSched14,
      '15:00': ui.sampleSched15,
      '17:00': ui.sampleSched17,
    },
    notes: ui.sampleNotes,
    gratitude: ui.sampleGratitude,
    tomorrow: ui.sampleTomorrow,
  };
}

function archetypeLabel(id: LayoutArchetypeId, ui: Record<string, string>): string {
  switch (id) {
    case 'classic':
      return ui.archetypeClassic;
    case 'deep-work':
      return ui.archetypeDeepWork;
    case 'minimal':
      return ui.archetypeMinimal;
    case 'executive':
      return ui.archetypeExecutive;
  }
}

function archetypeDesc(id: LayoutArchetypeId, ui: Record<string, string>): string {
  switch (id) {
    case 'classic':
      return ui.archetypeClassicDesc;
    case 'deep-work':
      return ui.archetypeDeepWorkDesc;
    case 'minimal':
      return ui.archetypeMinimalDesc;
    case 'executive':
      return ui.archetypeExecutiveDesc;
  }
}

function paperLabel(id: PaperSizeId, ui: Record<string, string>): string {
  switch (id) {
    case 'letter':
      return ui.paperLetter;
    case 'a4':
      return ui.paperA4;
    case 'a5':
      return ui.paperA5;
  }
}

function paletteLabel(id: PaletteId, ui: Record<string, string>): string {
  switch (id) {
    case 'charcoal':
      return ui.paletteCharcoal;
    case 'slate':
      return ui.paletteSlate;
    case 'sage':
      return ui.paletteSage;
    case 'terracotta':
      return ui.paletteTerracotta;
    case 'bw':
      return ui.paletteBw;
  }
}

function errorText(err: PlannerValidationError, ui: Record<string, string>): string {
  switch (err.code) {
    case 'INVALID_START_HOUR':
      return ui.errStartHour;
    case 'INVALID_END_HOUR':
      return ui.errEndHour;
    case 'SPAN_TOO_SHORT':
      return ui.errSpanTooShort;
    case 'INVALID_PACK_DAYS':
      return ui.errPackDays;
    case 'INVALID_START_DATE':
      return ui.errStartDate;
  }
}

function approxMeasure(text: string, fontSize: number): number {
  return text.length * fontSize * 0.51;
}

function clipText(raw: string, maxWidth: number, fontSize: number): string {
  const clean = sanitizeWinAnsi(raw).replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (approxMeasure(clean, fontSize) <= maxWidth) return clean;
  let trimmed = clean;
  while (trimmed.length > 0 && approxMeasure(`${trimmed}...`, fontSize) > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed ? `${trimmed}...` : '';
}

function formatDayHeading(day: SheetDayMeta, labels: PlannerPdfLabels): string {
  if (
    !day.isoDate ||
    day.weekdayIndex === null ||
    day.month === null ||
    day.day === null ||
    day.year === null
  ) {
    return '';
  }
  const weekday = labels.weekdayNames[day.weekdayIndex] ?? '';
  const month = labels.monthNames[day.month - 1] ?? '';
  return sanitizeWinAnsi(`${weekday}, ${month} ${day.day}, ${day.year}`);
}

function triggerDownload(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes.slice()], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function PlannerSvgPreview({
  config,
  layout,
  day,
  labels,
  ariaLabel,
}: {
  config: PlannerConfig;
  layout: DailyPlannerLayout;
  day: SheetDayMeta;
  labels: PlannerPdfLabels;
  ariaLabel: string;
}) {
  const palette = PLANNER_PALETTES[config.palette];
  const h = layout.headerBox;
  const headerBottomY = h.y + h.height;
  const safeCustomTitle = sanitizeTitleText(config.customTitle);
  const titleText = safeCustomTitle || sanitizeWinAnsi(labels.defaultTitle).toUpperCase();
  const titleSize = layout.compact ? 12.5 : 15.5;
  const dateHeading = formatDayHeading(day, labels);
  const dateFieldX = h.x + h.width * 0.57;
  const fontFamily = 'Helvetica, Arial, sans-serif';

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

  return (
    <svg
      viewBox={`0 0 ${layout.pageWidth} ${layout.pageHeight}`}
      role="img"
      aria-label={ariaLabel}
      style={{
        display: 'block',
        width: '100%',
        height: 'auto',
        maxWidth: config.paper === 'a5' ? 420 : 540,
        margin: '0 auto',
        background: '#ffffff',
        border: '1px solid #d7d4cd',
        borderRadius: 6,
        boxShadow: '0 8px 24px rgba(20, 20, 18, 0.08)',
      }}
    >
      <rect x={0} y={0} width={layout.pageWidth} height={layout.pageHeight} fill="#ffffff" />

      {/* Hole punch guides */}
      {layout.punchGuides.map((guide, idx) => (
        <g key={`punch-${idx}`}>
          <circle
            cx={guide.cx}
            cy={guide.cy}
            r={guide.r}
            fill="none"
            stroke={palette.dotHex}
            strokeWidth={0.7}
            strokeDasharray="2 1.6"
          />
          <line
            x1={guide.cx - guide.r * 0.48}
            y1={guide.cy}
            x2={guide.cx + guide.r * 0.48}
            y2={guide.cy}
            stroke={palette.ruleHex}
            strokeWidth={0.45}
          />
          <line
            x1={guide.cx}
            y1={guide.cy - guide.r * 0.48}
            x2={guide.cx}
            y2={guide.cy + guide.r * 0.48}
            stroke={palette.ruleHex}
            strokeWidth={0.45}
          />
        </g>
      ))}

      {/* Editorial Header */}
      <text
        x={h.x}
        y={layout.headerTitleY}
        fontFamily={fontFamily}
        fontSize={titleSize}
        fontWeight={700}
        fill={palette.primaryHex}
        letterSpacing={0.5}
      >
        {clipText(titleText, h.width * 0.56, titleSize)}
      </text>

      {dateHeading ? (
        <g>
          <text
            x={h.x + h.width}
            y={layout.headerDateBaselineY - (layout.compact ? 10 : 12)}
            fontFamily={fontFamily}
            fontSize={layout.compact ? 5.6 : 6.2}
            fontWeight={700}
            fill={palette.subtleHex}
            textAnchor="end"
            letterSpacing={0.6}
          >
            {sanitizeWinAnsi(labels.dateFieldLabel).toUpperCase()}
          </text>
          <text
            x={h.x + h.width}
            y={layout.headerDateBaselineY}
            fontFamily={fontFamily}
            fontSize={layout.compact ? 8.2 : 9.6}
            fill={palette.textHex}
            textAnchor="end"
          >
            {clipText(dateHeading, h.width * 0.43, layout.compact ? 8.2 : 9.6)}
          </text>
        </g>
      ) : (
        <g>
          <text
            x={dateFieldX}
            y={layout.headerDateBaselineY - (layout.compact ? 9.5 : 11.5)}
            fontFamily={fontFamily}
            fontSize={layout.compact ? 5.8 : 6.4}
            fontWeight={700}
            fill={palette.subtleHex}
            letterSpacing={0.6}
          >
            {sanitizeWinAnsi(labels.dateFieldLabel).toUpperCase()}
          </text>
          <line
            x1={dateFieldX}
            y1={layout.headerDateBaselineY + 1.5}
            x2={h.x + h.width}
            y2={layout.headerDateBaselineY + 1.5}
            stroke={palette.ruleHex}
            strokeWidth={0.75}
          />
        </g>
      )}

      <line
        x1={h.x}
        y1={headerBottomY - 2}
        x2={h.x + h.width}
        y2={headerBottomY - 2}
        stroke={palette.primaryHex}
        strokeWidth={1.25}
      />
      <line
        x1={h.x}
        y1={headerBottomY + 0.5}
        x2={h.x + h.width}
        y2={headerBottomY + 0.5}
        stroke={palette.accentHex}
        strokeWidth={0.4}
      />

      {/* Schedule sections */}
      {layout.scheduleSections.map((sched, sIdx) => (
        <g key={`sched-${sIdx}`}>
          {config.palette !== 'bw' && (
            <rect
              x={sched.box.x}
              y={sched.box.y}
              width={sched.box.width}
              height={sched.headerHeight}
              fill={palette.tintHex}
            />
          )}

          {sched.rows.map((r, rIdx) => {
            const entry =
              config.mode === 'agenda' ? (config.agenda.scheduleEntries[r.slot.key] ?? '') : '';
            const nextIsHour = rIdx < sched.rows.length - 1 && sched.rows[rIdx + 1].slot.isHour;
            return (
              <g key={`row-${sIdx}-${rIdx}`}>
                {r.accentBand && config.palette !== 'bw' && (
                  <rect
                    x={r.row.x}
                    y={r.row.y}
                    width={r.row.width}
                    height={r.row.height}
                    fill={palette.softBandHex}
                  />
                )}
                <text
                  x={r.row.x + r.labelWidth - 5}
                  y={r.textBaselineY}
                  fontFamily={fontFamily}
                  fontSize={layout.scheduleFontSizePt}
                  fontWeight={r.slot.isHour ? 700 : 400}
                  fill={r.slot.isHour ? palette.primaryHex : palette.subtleHex}
                  textAnchor="end"
                >
                  {sanitizeWinAnsi(r.slot.shortLabel)}
                </text>
                {entry.trim() && (
                  <text
                    x={r.row.x + r.labelWidth + 6}
                    y={r.textBaselineY}
                    fontFamily={fontFamily}
                    fontSize={Math.min(layout.bodyFontSizePt, Math.max(5.5, r.row.height * 0.56))}
                    fill={palette.textHex}
                  >
                    {clipText(
                      entry.slice(0, MAX_ITEM_LENGTH),
                      r.row.width - r.labelWidth - 10,
                      Math.min(layout.bodyFontSizePt, Math.max(5.5, r.row.height * 0.56)),
                    )}
                  </text>
                )}
                {rIdx < sched.rows.length - 1 && (
                  <line
                    x1={r.row.x}
                    y1={r.dividerY}
                    x2={r.row.x + r.row.width}
                    y2={r.dividerY}
                    stroke={nextIsHour ? palette.ruleHex : palette.dotHex}
                    strokeWidth={nextIsHour ? 0.55 : 0.35}
                    strokeDasharray={nextIsHour ? undefined : '2 2'}
                  />
                )}
              </g>
            );
          })}

          <line
            x1={sched.box.x + sched.labelColWidth}
            y1={sched.box.y + sched.headerHeight}
            x2={sched.box.x + sched.labelColWidth}
            y2={sched.box.y + sched.box.height}
            stroke={palette.ruleHex}
            strokeWidth={0.55}
          />
          <line
            x1={sched.box.x}
            y1={sched.box.y + sched.headerHeight}
            x2={sched.box.x + sched.box.width}
            y2={sched.box.y + sched.headerHeight}
            stroke={palette.primaryHex}
            strokeWidth={0.75}
          />
          <text
            x={sched.box.x + 6}
            y={sched.box.y + sched.headerHeight - (layout.compact ? 4.8 : 5.8)}
            fontFamily={fontFamily}
            fontSize={layout.sectionLabelFontSizePt}
            fontWeight={700}
            fill={palette.primaryHex}
            letterSpacing={0.5}
          >
            {clipText(
              sanitizeWinAnsi(labels.scheduleTitles[sched.titleKey]).toUpperCase(),
              sched.box.width - 12,
              layout.sectionLabelFontSizePt,
            )}
          </text>
          <rect
            x={sched.box.x}
            y={sched.box.y}
            width={sched.box.width}
            height={sched.box.height}
            fill="none"
            stroke={palette.primaryHex}
            strokeWidth={0.85}
          />
        </g>
      ))}

      {/* Content sections */}
      {layout.sections.map((sec, idx) => {
        const items = getSectionAgendaItems(sec.id);
        return (
          <g key={`sec-${sec.id}-${idx}`}>
            {config.palette !== 'bw' && (
              <rect
                x={sec.box.x}
                y={sec.box.y}
                width={sec.box.width}
                height={sec.headerHeight}
                fill={palette.tintHex}
              />
            )}
            <line
              x1={sec.box.x}
              y1={sec.box.y + sec.headerHeight}
              x2={sec.box.x + sec.box.width}
              y2={sec.box.y + sec.headerHeight}
              stroke={palette.primaryHex}
              strokeWidth={0.7}
            />
            <text
              x={sec.box.x + 6}
              y={sec.box.y + sec.headerHeight - (layout.compact ? 4.6 : 5.6)}
              fontFamily={fontFamily}
              fontSize={layout.sectionLabelFontSizePt}
              fontWeight={700}
              fill={palette.primaryHex}
              letterSpacing={0.5}
            >
              {clipText(
                sanitizeWinAnsi(labels.sectionTitles[sec.id]).toUpperCase(),
                sec.box.width - 12,
                layout.sectionLabelFontSizePt,
              )}
            </text>

            {sec.kind === 'focus-line' && (
              <g>
                <line
                  x1={sec.inner.x + 8}
                  y1={sec.inner.y + sec.inner.height - (layout.compact ? 6.5 : 8)}
                  x2={sec.inner.x + sec.inner.width - 8}
                  y2={sec.inner.y + sec.inner.height - (layout.compact ? 6.5 : 8)}
                  stroke={palette.ruleHex}
                  strokeWidth={0.65}
                />
                {items[0]?.trim() && (
                  <text
                    x={sec.inner.x + 8}
                    y={sec.inner.y + sec.inner.height - (layout.compact ? 9.5 : 11)}
                    fontFamily={fontFamily}
                    fontSize={layout.bodyFontSizePt + 1}
                    fontWeight={700}
                    fill={palette.textHex}
                  >
                    {clipText(items[0], sec.inner.width - 18, layout.bodyFontSizePt + 1)}
                  </text>
                )}
              </g>
            )}

            {(sec.kind === 'numbered' || sec.kind === 'checkbox') &&
              sec.rows.map((row, rIdx) => {
                const text = items[rIdx] ?? '';
                return (
                  <g key={`srow-${idx}-${rIdx}`}>
                    {row.numberLabel ? (
                      <g>
                        <circle
                          cx={row.boxX + row.boxSize / 2}
                          cy={row.boxY + row.boxSize / 2}
                          r={row.boxSize * 0.56}
                          fill="none"
                          stroke={palette.accentHex}
                          strokeWidth={0.75}
                        />
                        <text
                          x={row.boxX + row.boxSize / 2}
                          y={
                            row.boxY +
                            row.boxSize / 2 +
                            (layout.compact ? 5.2 : 5.8) * 0.34
                          }
                          fontFamily={fontFamily}
                          fontSize={layout.compact ? 5.2 : 5.8}
                          fontWeight={700}
                          fill={palette.primaryHex}
                          textAnchor="middle"
                        >
                          {row.numberLabel}
                        </text>
                      </g>
                    ) : (
                      <rect
                        x={row.boxX}
                        y={row.boxY}
                        width={row.boxSize}
                        height={row.boxSize}
                        fill="none"
                        stroke={palette.accentHex}
                        strokeWidth={0.7}
                        strokeDasharray={row.dashed ? '1.8 1.4' : undefined}
                      />
                    )}
                    <line
                      x1={row.lineStartX}
                      y1={row.baselineY + 1.4}
                      x2={row.lineEndX}
                      y2={row.baselineY + 1.4}
                      stroke={palette.ruleHex}
                      strokeWidth={0.45}
                      strokeDasharray={row.dashed ? '2.2 2.2' : undefined}
                    />
                    {text.trim() && (
                      <text
                        x={row.lineStartX + 1}
                        y={row.baselineY - 0.5}
                        fontFamily={fontFamily}
                        fontSize={layout.bodyFontSizePt}
                        fill={palette.textHex}
                      >
                        {clipText(
                          text.slice(0, MAX_ITEM_LENGTH),
                          row.lineEndX - row.lineStartX - 2,
                          layout.bodyFontSizePt,
                        )}
                      </text>
                    )}
                  </g>
                );
              })}

            {sec.kind === 'lined' && (
              <g>
                {sec.lines.map((l, lIdx) => (
                  <line
                    key={`ln-${idx}-${lIdx}`}
                    x1={l.x1}
                    y1={l.y1}
                    x2={l.x2}
                    y2={l.y2}
                    stroke={palette.ruleHex}
                    strokeWidth={0.45}
                  />
                ))}
                {config.mode === 'agenda' &&
                  config.agenda.notes.trim() &&
                  sec.lines.length > 0 &&
                  wrapTextToWidth(
                    config.agenda.notes,
                    sec.inner.width - 14,
                    (s) => approxMeasure(s, layout.bodyFontSizePt - 0.4),
                    sec.lines.length,
                  ).map((lineStr, lIdx) => (
                    <text
                      key={`lt-${idx}-${lIdx}`}
                      x={sec.inner.x + 7}
                      y={sec.lines[lIdx].y1 - 2.2}
                      fontFamily={fontFamily}
                      fontSize={layout.bodyFontSizePt - 0.4}
                      fill={palette.textHex}
                    >
                      {lineStr}
                    </text>
                  ))}
              </g>
            )}

            {sec.kind === 'dot' && (
              <g>
                {sec.dots.map((pt, pIdx) => (
                  <circle
                    key={`dt-${idx}-${pIdx}`}
                    cx={pt.x}
                    cy={pt.y}
                    r={0.65}
                    fill={palette.dotHex}
                  />
                ))}
                {config.mode === 'agenda' &&
                  config.agenda.notes.trim() &&
                  (() => {
                    const stepY = layout.compact ? 12 : 14.17;
                    const maxLines = Math.max(1, Math.floor((sec.inner.height - 16) / stepY));
                    return wrapTextToWidth(
                      config.agenda.notes,
                      sec.inner.width - 18,
                      (s) => approxMeasure(s, layout.bodyFontSizePt),
                      maxLines,
                    ).map((lineStr, lIdx) => (
                      <text
                        key={`dtxt-${idx}-${lIdx}`}
                        x={sec.inner.x + 9}
                        y={sec.inner.y + 16 + lIdx * stepY}
                        fontFamily={fontFamily}
                        fontSize={layout.bodyFontSizePt}
                        fill={palette.textHex}
                      >
                        {lineStr}
                      </text>
                    ));
                  })()}
              </g>
            )}

            <rect
              x={sec.box.x}
              y={sec.box.y}
              width={sec.box.width}
              height={sec.box.height}
              fill="none"
              stroke={palette.primaryHex}
              strokeWidth={0.8}
            />
          </g>
        );
      })}

      {/* Optional bottom modules */}
      {layout.waterModule && (
        <g>
          <rect
            x={layout.waterModule.box.x}
            y={layout.waterModule.box.y}
            width={layout.waterModule.box.width}
            height={layout.waterModule.box.height}
            fill={config.palette === 'bw' ? '#ffffff' : palette.tintHex}
            stroke={palette.primaryHex}
            strokeWidth={0.75}
          />
          <text
            x={layout.waterModule.box.x + 7}
            y={
              layout.waterModule.box.y +
              layout.waterModule.box.height / 2 +
              layout.sectionLabelFontSizePt * 0.32
            }
            fontFamily={fontFamily}
            fontSize={layout.sectionLabelFontSizePt}
            fontWeight={700}
            fill={palette.primaryHex}
            letterSpacing={0.4}
          >
            {sanitizeWinAnsi(labels.waterLabel).toUpperCase()}
          </text>
          {layout.waterModule.droplets.map((d, dIdx) => (
            <path
              key={`drop-${dIdx}`}
              d={buildDropletSvgPath(d.cx, d.cy, d.size)}
              fill="none"
              stroke={palette.accentHex}
              strokeWidth={0.75}
            />
          ))}
        </g>
      )}

      {layout.energyModule && (
        <g>
          <rect
            x={layout.energyModule.box.x}
            y={layout.energyModule.box.y}
            width={layout.energyModule.box.width}
            height={layout.energyModule.box.height}
            fill={config.palette === 'bw' ? '#ffffff' : palette.tintHex}
            stroke={palette.primaryHex}
            strokeWidth={0.75}
          />
          <text
            x={layout.energyModule.box.x + 7}
            y={
              layout.energyModule.box.y +
              layout.energyModule.box.height / 2 +
              layout.sectionLabelFontSizePt * 0.32
            }
            fontFamily={fontFamily}
            fontSize={layout.sectionLabelFontSizePt}
            fontWeight={700}
            fill={palette.primaryHex}
            letterSpacing={0.4}
          >
            {sanitizeWinAnsi(labels.energyLabel).toUpperCase()}
          </text>
          {layout.energyModule.circles.map((c, cIdx) => (
            <g key={`eng-${cIdx}`}>
              <circle
                cx={c.cx}
                cy={c.cy}
                r={c.r}
                fill="none"
                stroke={palette.accentHex}
                strokeWidth={0.75}
              />
              <text
                x={c.cx}
                y={c.cy + (layout.compact ? 5.6 : 6.4) * 0.34}
                fontFamily={fontFamily}
                fontSize={layout.compact ? 5.6 : 6.4}
                fontWeight={700}
                fill={palette.subtleHex}
                textAnchor="middle"
              >
                {c.value}
              </text>
            </g>
          ))}
        </g>
      )}

      {layout.gratitudeModule && (
        <g>
          <rect
            x={layout.gratitudeModule.box.x}
            y={layout.gratitudeModule.box.y}
            width={layout.gratitudeModule.box.width}
            height={layout.gratitudeModule.box.height}
            fill="none"
            stroke={palette.primaryHex}
            strokeWidth={0.75}
          />
          <text
            x={layout.gratitudeModule.box.x + 6}
            y={layout.gratitudeModule.box.y + (layout.compact ? 9.5 : 11)}
            fontFamily={fontFamily}
            fontSize={layout.compact ? 5.5 : 6.2}
            fontWeight={700}
            fill={palette.subtleHex}
            letterSpacing={0.4}
          >
            {sanitizeWinAnsi(labels.gratitudeLabel).toUpperCase()}
          </text>
          <line
            x1={layout.gratitudeModule.line.x1}
            y1={layout.gratitudeModule.line.y1}
            x2={layout.gratitudeModule.line.x2}
            y2={layout.gratitudeModule.line.y2}
            stroke={palette.ruleHex}
            strokeWidth={0.45}
          />
          {config.mode === 'agenda' && config.agenda.gratitude.trim() && (
            <text
              x={layout.gratitudeModule.textX}
              y={layout.gratitudeModule.textBaselineY}
              fontFamily={fontFamily}
              fontSize={layout.bodyFontSizePt - 0.5}
              fill={palette.textHex}
            >
              {clipText(
                config.agenda.gratitude.slice(0, MAX_ITEM_LENGTH),
                layout.gratitudeModule.line.x2 - layout.gratitudeModule.line.x1 - 2,
                layout.bodyFontSizePt - 0.5,
              )}
            </text>
          )}
        </g>
      )}

      {layout.tomorrowModule && (
        <g>
          <rect
            x={layout.tomorrowModule.box.x}
            y={layout.tomorrowModule.box.y}
            width={layout.tomorrowModule.box.width}
            height={layout.tomorrowModule.box.height}
            fill="none"
            stroke={palette.primaryHex}
            strokeWidth={0.75}
          />
          <text
            x={layout.tomorrowModule.box.x + 6}
            y={layout.tomorrowModule.box.y + (layout.compact ? 9.5 : 11)}
            fontFamily={fontFamily}
            fontSize={layout.compact ? 5.5 : 6.2}
            fontWeight={700}
            fill={palette.subtleHex}
            letterSpacing={0.4}
          >
            {sanitizeWinAnsi(labels.tomorrowLabel).toUpperCase()}
          </text>
          <line
            x1={layout.tomorrowModule.line.x1}
            y1={layout.tomorrowModule.line.y1}
            x2={layout.tomorrowModule.line.x2}
            y2={layout.tomorrowModule.line.y2}
            stroke={palette.ruleHex}
            strokeWidth={0.45}
          />
          {config.mode === 'agenda' && config.agenda.tomorrow.trim() && (
            <text
              x={layout.tomorrowModule.textX}
              y={layout.tomorrowModule.textBaselineY}
              fontFamily={fontFamily}
              fontSize={layout.bodyFontSizePt - 0.5}
              fill={palette.textHex}
            >
              {clipText(
                config.agenda.tomorrow.slice(0, MAX_ITEM_LENGTH),
                layout.tomorrowModule.line.x2 - layout.tomorrowModule.line.x1 - 2,
                layout.bodyFontSizePt - 0.5,
              )}
            </text>
          )}
        </g>
      )}

      {/* Footer page number */}
      {layout.footerY !== null && (
        <text
          x={layout.pageWidth / 2}
          y={layout.footerY}
          fontFamily={fontFamily}
          fontSize={7.2}
          fill={palette.subtleHex}
          textAnchor="middle"
        >
          {sanitizeWinAnsi(
            labels.pageLabel
              .replace('{page}', String(day.pageNumber))
              .replace('{total}', String(day.totalPages)),
          )}
        </text>
      )}
    </svg>
  );
}

export default function App({ lang, ui }: AppProps) {
  const [config, setConfig] = useState<PlannerConfig>(() => ({
    ...DEFAULT_PLANNER_CONFIG,
    agenda: {
      priorities: [...EMPTY_AGENDA.priorities],
      tasks: [...EMPTY_AGENDA.tasks],
      secondaryList: [...EMPTY_AGENDA.secondaryList],
      scheduleEntries: {},
      notes: '',
      gratitude: '',
      tomorrow: '',
    },
  }));
  const [activePage, setActivePage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const numFmt = useMemo(
    () => new Intl.NumberFormat(getLocale(lang).code, { maximumFractionDigits: 2 }),
    [lang],
  );

  const pdfLabels = useMemo(() => buildPdfLabels(ui), [ui]);
  const errors = useMemo(() => validatePlannerConfig(config), [config]);
  const layout = useMemo(() => buildDailyPlannerLayout(config), [config]);
  const days = useMemo(() => buildSheetDays(config), [config]);
  const safePageIdx = clamp(activePage, 0, Math.max(0, days.length - 1));
  const currentDay = days[safePageIdx];
  const filename = useMemo(() => buildPlannerFilename(config), [config]);

  const firstSchedRowHeight =
    layout.scheduleSections[0]?.rows[0]?.row.height ?? 0;

  const startHourOptions = useMemo(
    () => Array.from({ length: MAX_START_HOUR - MIN_START_HOUR + 1 }, (_, i) => MIN_START_HOUR + i),
    [],
  );
  const endHourOptions = useMemo(
    () => Array.from({ length: MAX_END_HOUR - MIN_END_HOUR + 1 }, (_, i) => MIN_END_HOUR + i),
    [],
  );

  const updateConfig = (patch: Partial<PlannerConfig>) => {
    setStatus(null);
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const updateAgenda = (patch: Partial<AgendaContent>) => {
    setStatus(null);
    setConfig((prev) => ({ ...prev, agenda: { ...prev.agenda, ...patch } }));
  };

  const handleLoadSample = () => {
    setStatus(null);
    setConfig((prev) => ({
      ...prev,
      mode: 'agenda',
      customTitle: prev.customTitle || ui.sampleTitle,
      agenda: buildSampleAgenda(ui),
    }));
    setActivePage(0);
  };

  const handleClearAgenda = () => {
    setStatus(null);
    updateAgenda({
      priorities: ['', '', ''],
      tasks: ['', '', '', '', ''],
      secondaryList: ['', '', ''],
      scheduleEntries: {},
      notes: '',
      gratitude: '',
      tomorrow: '',
    });
  };

  const handleReset = () => {
    setStatus(null);
    setActivePage(0);
    setConfig({
      ...DEFAULT_PLANNER_CONFIG,
      agenda: {
        priorities: [...EMPTY_AGENDA.priorities],
        tasks: [...EMPTY_AGENDA.tasks],
        secondaryList: [...EMPTY_AGENDA.secondaryList],
        scheduleEntries: {},
        notes: '',
        gratitude: '',
        tomorrow: '',
      },
    });
  };

  const handleDownloadPdf = async () => {
    if (errors.length > 0) return;
    setBusy(true);
    setStatus(null);
    try {
      const result = await generateDailyPlannerPdf(config, pdfLabels);
      triggerDownload(result.bytes, filename);
      setStatus({
        kind: 'ok',
        text: formatTemplate(ui.successPdf, {
          filename,
          pages: result.pageCount,
          size: formatFileSize(result.bytes.byteLength, lang, {
            b: ui.unitBytes,
            kb: ui.unitKb,
            mb: ui.unitMb,
          }),
        }),
      });
    } catch {
      setStatus({ kind: 'err', text: ui.errPdf });
    } finally {
      setBusy(false);
    }
  };

  const handlePrint = async () => {
    if (errors.length > 0) return;
    setBusy(true);
    setStatus(null);
    try {
      const result = await generateDailyPlannerPdf(config, pdfLabels);
      const blob = new Blob([result.bytes.slice()], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      const opened = window.open(blobUrl, '_blank', 'noopener,noreferrer');
      if (!opened) {
        triggerDownload(result.bytes, filename);
      }
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch {
      setStatus({ kind: 'err', text: ui.errPdf });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="split">
      {/* Left controls column */}
      <div className="stack">
        {/* Mode switcher */}
        <section className="panel stack">
          <div className="row">
            <IconCalendar size={18} aria-hidden />
            <strong>{ui.modeLabel}</strong>
          </div>
          <div className="actions">
            {PLANNER_MODE_IDS.map((m: PlannerModeId) => (
              <button
                key={m}
                type="button"
                className={config.mode === m ? 'btn primary' : 'btn'}
                onClick={() => {
                  updateConfig({ mode: m });
                  setActivePage(0);
                }}
              >
                {m === 'blank' ? (
                  <IconFileTypePdf size={16} aria-hidden />
                ) : (
                  <IconFileText size={16} aria-hidden />
                )}
                {m === 'blank' ? ui.modeBlank : ui.modeAgenda}
              </button>
            ))}
          </div>
        </section>

        {/* Layout archetypes */}
        <section className="panel stack">
          <div className="row">
            <IconAdjustments size={18} aria-hidden />
            <strong>{ui.sectionArchetype}</strong>
          </div>
          <div className="stack" style={{ gap: 8 }}>
            {LAYOUT_ARCHETYPE_IDS.map((arch) => {
              const selected = config.archetype === arch;
              return (
                <button
                  key={arch}
                  type="button"
                  className={selected ? 'btn primary' : 'btn'}
                  style={{
                    justifyContent: 'flex-start',
                    textAlign: 'start',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: 2,
                    padding: '10px 12px',
                    height: 'auto',
                  }}
                  onClick={() => updateConfig({ archetype: arch })}
                >
                  <span style={{ fontWeight: 600 }}>{archetypeLabel(arch, ui)}</span>
                  <span
                    style={{
                      fontSize: '0.82rem',
                      fontWeight: 400,
                      opacity: selected ? 0.9 : 0.72,
                    }}
                  >
                    {archetypeDesc(arch, ui)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Schedule & Pack Settings */}
        <section className="panel stack">
          <div className="row">
            <IconClock size={18} aria-hidden />
            <strong>{ui.sectionSchedule}</strong>
          </div>

          <div className="pair">
            <label className="stack" style={{ gap: 4 }}>
              <span>{ui.startHourLabel}</span>
              <select
                value={config.startHour}
                onChange={(e) => updateConfig({ startHour: Number(e.target.value) })}
              >
                {startHourOptions.map((hr) => (
                  <option key={hr} value={hr}>
                    {formatHourOption(hr, config.clockFormat)}
                  </option>
                ))}
              </select>
            </label>
            <label className="stack" style={{ gap: 4 }}>
              <span>{ui.endHourLabel}</span>
              <select
                value={config.endHour}
                onChange={(e) => updateConfig({ endHour: Number(e.target.value) })}
              >
                {endHourOptions.map((hr) => (
                  <option key={hr} value={hr}>
                    {formatHourOption(hr, config.clockFormat)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pair">
            <label className="stack" style={{ gap: 4 }}>
              <span>{ui.intervalLabel}</span>
              <select
                value={config.intervalMinutes}
                onChange={(e) =>
                  updateConfig({
                    intervalMinutes: Number(e.target.value) as IntervalMinutes,
                  })
                }
              >
                {INTERVAL_MINUTES_OPTIONS.map((mins) => (
                  <option key={mins} value={mins}>
                    {mins === 30 ? ui.interval30 : ui.interval60}
                  </option>
                ))}
              </select>
            </label>
            <label className="stack" style={{ gap: 4 }}>
              <span>{ui.clockFormatLabel}</span>
              <select
                value={config.clockFormat}
                onChange={(e) =>
                  updateConfig({ clockFormat: e.target.value as ClockFormatId })
                }
              >
                {CLOCK_FORMAT_IDS.map((cf) => (
                  <option key={cf} value={cf}>
                    {cf === '12h' ? ui.clock12h : ui.clock24h}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {config.mode === 'blank' && (
            <div className="pair">
              <label className="stack" style={{ gap: 4 }}>
                <span>{ui.packDaysLabel}</span>
                <input
                  type="number"
                  min={MIN_PACK_DAYS}
                  max={MAX_PACK_DAYS}
                  step={1}
                  value={config.packDays}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    updateConfig({ packDays: Number.isNaN(next) ? 0 : next });
                    setActivePage(0);
                  }}
                />
              </label>
              <label
                className="row"
                style={{ alignSelf: 'end', paddingBottom: 8, gap: 8, cursor: 'pointer' }}
              >
                <input
                  type="checkbox"
                  checked={config.autoDate}
                  onChange={(e) => updateConfig({ autoDate: e.target.checked })}
                />
                <span>{ui.autoDateLabel}</span>
              </label>
            </div>
          )}

          {(config.autoDate || config.mode === 'agenda') && (
            <label className="stack" style={{ gap: 4 }}>
              <span>{ui.startDateLabel}</span>
              <input
                type="date"
                value={config.startDate}
                onChange={(e) => updateConfig({ startDate: e.target.value })}
              />
            </label>
          )}

          <label className="stack" style={{ gap: 4 }}>
            <span>{ui.customTitleLabel}</span>
            <input
              type="text"
              maxLength={MAX_TITLE_LENGTH}
              value={config.customTitle}
              placeholder={ui.customTitlePlaceholder}
              onChange={(e) => updateConfig({ customTitle: e.target.value })}
            />
          </label>
        </section>

        {/* Paper, Margin & Palette */}
        <section className="panel stack">
          <div className="row">
            <IconPalette size={18} aria-hidden />
            <strong>{ui.sectionPaper}</strong>
          </div>

          <label className="stack" style={{ gap: 4 }}>
            <span>{ui.paperLabel}</span>
            <select
              value={config.paper}
              onChange={(e) => updateConfig({ paper: e.target.value as PaperSizeId })}
            >
              {PAPER_SIZE_IDS.map((pid) => (
                <option key={pid} value={pid}>
                  {paperLabel(pid, ui)}
                </option>
              ))}
            </select>
          </label>

          <div className="stack" style={{ gap: 6 }}>
            <span>{ui.paletteLabel}</span>
            <div className="actions">
              {PALETTE_IDS.map((pal) => {
                const sw = PLANNER_PALETTES[pal];
                const active = config.palette === pal;
                return (
                  <button
                    key={pal}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    onClick={() => updateConfig({ palette: pal })}
                    style={{ gap: 6 }}
                  >
                    <span
                      aria-hidden
                      style={{
                        display: 'inline-block',
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        background: sw.primaryHex,
                        border: '1px solid rgba(255,255,255,0.6)',
                      }}
                    />
                    {paletteLabel(pal, ui)}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.holePunchMargin}
              onChange={(e) => updateConfig({ holePunchMargin: e.target.checked })}
            />
            <span>{ui.holePunchLabel}</span>
          </label>
          <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.showPageNumbers}
              onChange={(e) => updateConfig({ showPageNumbers: e.target.checked })}
            />
            <span>{ui.pageNumbersLabel}</span>
          </label>
        </section>

        {/* Optional Bottom Modules */}
        <section className="panel stack">
          <strong>{ui.sectionModules}</strong>
          <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.showWater}
              onChange={(e) => updateConfig({ showWater: e.target.checked })}
            />
            <span>{ui.moduleWater}</span>
          </label>
          <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.showEnergy}
              onChange={(e) => updateConfig({ showEnergy: e.target.checked })}
            />
            <span>{ui.moduleEnergy}</span>
          </label>
          <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.showGratitude}
              onChange={(e) => updateConfig({ showGratitude: e.target.checked })}
            />
            <span>{ui.moduleGratitude}</span>
          </label>
          <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.showTomorrow}
              onChange={(e) => updateConfig({ showTomorrow: e.target.checked })}
            />
            <span>{ui.moduleTomorrow}</span>
          </label>
        </section>

        {/* Typed Day Agenda Editor */}
        {config.mode === 'agenda' && (
          <section className="panel stack">
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <strong>{ui.sectionAgenda}</strong>
              <div className="actions">
                <button type="button" className="btn" onClick={handleLoadSample}>
                  <IconFileText size={16} aria-hidden />
                  {ui.loadSampleBtn}
                </button>
                <button type="button" className="btn" onClick={handleClearAgenda}>
                  <IconTrash size={16} aria-hidden />
                  {ui.clearAgendaBtn}
                </button>
              </div>
            </div>

            <div className="stack" style={{ gap: 6 }}>
              <span>{ui.prioritiesLabel}</span>
              {[0, 1, 2].map((idx) => (
                <input
                  key={`prio-${idx}`}
                  type="text"
                  maxLength={MAX_ITEM_LENGTH}
                  value={config.agenda.priorities[idx] ?? ''}
                  placeholder={formatTemplate(ui.priorityPlaceholder, { n: idx + 1 })}
                  onChange={(e) => {
                    const next = [...config.agenda.priorities];
                    next[idx] = e.target.value;
                    updateAgenda({ priorities: next });
                  }}
                />
              ))}
            </div>

            <div className="stack" style={{ gap: 6 }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span>{ui.tasksLabel}</span>
                {config.agenda.tasks.length < MAX_TASKS && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => updateAgenda({ tasks: [...config.agenda.tasks, ''] })}
                  >
                    <IconPlus size={15} aria-hidden />
                    {ui.addTaskBtn}
                  </button>
                )}
              </div>
              {config.agenda.tasks.map((task, idx) => (
                <div key={`task-${idx}`} className="row" style={{ gap: 6 }}>
                  <input
                    type="text"
                    style={{ flex: 1 }}
                    maxLength={MAX_ITEM_LENGTH}
                    value={task}
                    placeholder={formatTemplate(ui.taskPlaceholder, { n: idx + 1 })}
                    onChange={(e) => {
                      const next = [...config.agenda.tasks];
                      next[idx] = e.target.value;
                      updateAgenda({ tasks: next });
                    }}
                  />
                  {config.agenda.tasks.length > 1 && (
                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.removeTaskAria}
                      onClick={() => {
                        const next = config.agenda.tasks.filter((_, i) => i !== idx);
                        updateAgenda({ tasks: next });
                      }}
                    >
                      <IconX size={15} aria-hidden />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {(config.archetype === 'deep-work' || config.archetype === 'executive') && (
              <div className="stack" style={{ gap: 6 }}>
                <span>{ui.secondaryListLabel}</span>
                {[0, 1, 2, 3].map((idx) => (
                  <input
                    key={`sec-${idx}`}
                    type="text"
                    maxLength={MAX_ITEM_LENGTH}
                    value={config.agenda.secondaryList[idx] ?? ''}
                    placeholder={formatTemplate(ui.secondaryPlaceholder, { n: idx + 1 })}
                    onChange={(e) => {
                      const next = [...config.agenda.secondaryList];
                      next[idx] = e.target.value;
                      updateAgenda({ secondaryList: next });
                    }}
                  />
                ))}
              </div>
            )}

            <div className="stack" style={{ gap: 6 }}>
              <span>{ui.scheduleEntriesLabel}</span>
              <div
                className="stack"
                style={{ gap: 6, maxHeight: 240, overflowY: 'auto', paddingInlineEnd: 4 }}
              >
                {layout.scheduleSections.flatMap((s) => s.rows).map((r) => (
                  <div key={`se-${r.slot.key}`} className="row" style={{ gap: 8 }}>
                    <span
                      dir="ltr"
                      style={{
                        minWidth: 62,
                        fontSize: '0.84rem',
                        fontWeight: r.slot.isHour ? 600 : 400,
                      }}
                    >
                      {r.slot.shortLabel}
                    </span>
                    <input
                      type="text"
                      style={{ flex: 1 }}
                      maxLength={MAX_ITEM_LENGTH}
                      value={config.agenda.scheduleEntries[r.slot.key] ?? ''}
                      placeholder={ui.scheduleEntryPlaceholder}
                      onChange={(e) =>
                        updateAgenda({
                          scheduleEntries: {
                            ...config.agenda.scheduleEntries,
                            [r.slot.key]: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                ))}
              </div>
            </div>

            <label className="stack" style={{ gap: 4 }}>
              <span>{ui.notesLabel}</span>
              <textarea
                rows={3}
                maxLength={MAX_NOTES_LENGTH}
                value={config.agenda.notes}
                placeholder={ui.notesPlaceholder}
                onChange={(e) => updateAgenda({ notes: e.target.value })}
              />
            </label>

            {config.showGratitude && (
              <label className="stack" style={{ gap: 4 }}>
                <span>{ui.gratitudeInputLabel}</span>
                <input
                  type="text"
                  maxLength={MAX_ITEM_LENGTH}
                  value={config.agenda.gratitude}
                  placeholder={ui.gratitudePlaceholder}
                  onChange={(e) => updateAgenda({ gratitude: e.target.value })}
                />
              </label>
            )}

            {config.showTomorrow && (
              <label className="stack" style={{ gap: 4 }}>
                <span>{ui.tomorrowInputLabel}</span>
                <input
                  type="text"
                  maxLength={MAX_ITEM_LENGTH}
                  value={config.agenda.tomorrow}
                  placeholder={ui.tomorrowPlaceholder}
                  onChange={(e) => updateAgenda({ tomorrow: e.target.value })}
                />
              </label>
            )}

            <p className="meta row" style={{ gap: 6, alignItems: 'flex-start' }}>
              <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{ui.winAnsiNote}</span>
            </p>
          </section>
        )}

        {/* Validation Errors */}
        {errors.length > 0 && (
          <div className="panel stack" role="alert" style={{ gap: 6 }}>
            {errors.map((err, i) => (
              <div key={`${err.code}-${i}`} className="row" style={{ gap: 8 }}>
                <IconAlertTriangle size={16} aria-hidden />
                <span>{errorText(err, ui)}</span>
              </div>
            ))}
          </div>
        )}

        {/* Actions */}
        <section className="panel stack">
          <div className="actions">
            <button
              type="button"
              className="btn primary"
              disabled={busy || errors.length > 0}
              onClick={handleDownloadPdf}
            >
              <IconDownload size={18} aria-hidden />
              {busy ? ui.generatingPdf : ui.downloadPdf}
            </button>
            <button
              type="button"
              className="btn"
              disabled={busy || errors.length > 0}
              onClick={handlePrint}
            >
              <IconPrinter size={18} aria-hidden />
              {ui.printBtn}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRefresh size={18} aria-hidden />
              {ui.resetBtn}
            </button>
          </div>
          {status && (
            <div
              className="row"
              role={status.kind === 'err' ? 'alert' : 'status'}
              style={{ gap: 8 }}
            >
              {status.kind === 'ok' ? (
                <IconCheck size={16} aria-hidden />
              ) : (
                <IconAlertTriangle size={16} aria-hidden />
              )}
              <span>{status.text}</span>
            </div>
          )}
        </section>
      </div>

      {/* Right live preview column */}
      <div className="stack">
        <section className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div className="row" style={{ gap: 8 }}>
              <IconEye size={18} aria-hidden />
              <strong>{ui.previewHeading}</strong>
            </div>
            {days.length > 1 && (
              <div className="actions" style={{ alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn"
                  disabled={safePageIdx <= 0}
                  onClick={() => setActivePage((p) => Math.max(0, p - 1))}
                >
                  {ui.prevPage}
                </button>
                <span className="meta">
                  {formatTemplate(ui.pageIndicator, {
                    page: currentDay.pageNumber,
                    total: currentDay.totalPages,
                  })}
                </span>
                <button
                  type="button"
                  className="btn"
                  disabled={safePageIdx >= days.length - 1}
                  onClick={() => setActivePage((p) => Math.min(days.length - 1, p + 1))}
                >
                  {ui.nextPage}
                </button>
              </div>
            )}
          </div>

          <PlannerSvgPreview
            config={config}
            layout={layout}
            day={currentDay}
            labels={pdfLabels}
            ariaLabel={formatTemplate(ui.previewAria, {
              page: currentDay.pageNumber,
              total: currentDay.totalPages,
            })}
          />
        </section>

        <section className="panel">
          <div className="pair" style={{ gap: 12 }}>
            <div className="stat">
              <span className="meta">{ui.statPaper}</span>
              <strong dir="ltr">
                {numFmt.format(round2(layout.pageWidth))} × {numFmt.format(round2(layout.pageHeight))}
                {ui.unitPt}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statSlots}</span>
              <strong>{layout.totalSlots}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statRowHeight}</span>
              <strong dir="ltr">
                {numFmt.format(round2(firstSchedRowHeight))}
                {ui.unitPt}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statDays}</span>
              <strong>{days.length}</strong>
            </div>
          </div>
          <div className="stack" style={{ marginTop: 12, gap: 4 }}>
            <span className="meta">{ui.statFilename}</span>
            <code className="output" dir="ltr">
              {filename}
            </code>
          </div>
        </section>
      </div>
    </div>
  );
}
