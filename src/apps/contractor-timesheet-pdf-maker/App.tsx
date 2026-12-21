import { useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalendar,
  IconCircleCheck,
  IconClock,
  IconCopy,
  IconFileDownload,
  IconFileTypePdf,
  IconInfoCircle,
  IconPlus,
  IconPrinter,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCENT_PRESETS,
  buildPeriodRows,
  buildTimesheetCsv,
  buildTimesheetFilename,
  buildTimesheetSummary,
  computeShiftDuration,
  computeTimesheet,
  createDefaultTimesheet,
  createRow,
  createSampleTimesheet,
  CURRENCIES,
  fillMonFriNineToFive,
  formatHours,
  formatMoney,
  MAX_BREAK_MINUTES,
  MAX_EXPENSES,
  MAX_HOURLY_RATE,
  MAX_OT_MULTIPLIER,
  MAX_OT_THRESHOLD,
  MAX_ROWS,
  MIN_OT_MULTIPLIER,
  PAPER_SIZES,
  PERIOD_MODES,
  type AccentPresetId,
  type ComputedRowResult,
  type CurrencyCode,
  type PaperSizeId,
  type PeriodMode,
  type TimesheetError,
  type TimesheetInput,
  type TimesheetTotals,
} from './timesheet';

const PRINT_CSS = `
@media print {
  body * { visibility: hidden !important; }
  .ts-print-zone, .ts-print-zone * { visibility: visible !important; }
  .ts-print-zone {
    position: fixed !important;
    inset: 0 !important;
    width: 100% !important;
    margin: 0 !important;
    padding: 0.25in !important;
    background: #ffffff !important;
    color: #111827 !important;
    z-index: 99999 !important;
    box-shadow: none !important;
    border: none !important;
  }
  .ts-no-print { display: none !important; }
}
`;

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function periodModeLabel(mode: PeriodMode, ui: Record<string, string>): string {
  switch (mode) {
    case 'weekly':
      return ui.periodWeekly;
    case 'biweekly':
      return ui.periodBiweekly;
    case 'semimonthly':
      return ui.periodSemimonthly;
    case 'custom':
      return ui.periodCustom;
  }
}

function paperSizeLabel(size: PaperSizeId, ui: Record<string, string>): string {
  return size === 'letter' ? ui.paperLetter : ui.paperA4;
}

function accentLabel(id: AccentPresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'navy':
      return ui.accentNavy;
    case 'forest':
      return ui.accentForest;
    case 'teal':
      return ui.accentTeal;
    case 'slate':
      return ui.accentSlate;
    case 'burgundy':
      return ui.accentBurgundy;
  }
}

function weekdayLabel(weekdayIndex: number | null, ui: Record<string, string>): string {
  switch (weekdayIndex) {
    case 0:
      return ui.daySun;
    case 1:
      return ui.dayMon;
    case 2:
      return ui.dayTue;
    case 3:
      return ui.dayWed;
    case 4:
      return ui.dayThu;
    case 5:
      return ui.dayFri;
    case 6:
      return ui.daySat;
    default:
      return '—';
  }
}

function mapError(error: TimesheetError, ui: Record<string, string>): string {
  const rowNum = error.rowIndex !== undefined ? error.rowIndex + 1 : 0;
  switch (error.code) {
    case 'invalidCurrency':
      return ui.errorInvalidCurrency;
    case 'invalidPeriodMode':
      return ui.errorInvalidPeriodMode;
    case 'invalidPaperSize':
      return ui.errorInvalidPaperSize;
    case 'invalidDate':
      return error.rowIndex !== undefined
        ? formatTemplate(ui.errorInvalidDateRow, { row: rowNum })
        : ui.errorInvalidDate;
    case 'invalidTime':
      return formatTemplate(ui.errorInvalidTimeRow, { row: rowNum });
    case 'invalidBreak':
      return formatTemplate(ui.errorInvalidBreakRow, { row: rowNum });
    case 'breakExceedsShift':
      return formatTemplate(ui.errorBreakExceedsShiftRow, { row: rowNum });
    case 'invalidRate':
      return ui.errorInvalidRate;
    case 'invalidOvertimeThreshold':
      return ui.errorInvalidOvertimeThreshold;
    case 'invalidOvertimeMultiplier':
      return ui.errorInvalidOvertimeMultiplier;
    case 'invalidExpenses':
      return ui.errorInvalidExpenses;
    case 'tooManyRows':
      return ui.errorTooManyRows;
  }
}

function HoursBarChart({
  rows,
  accentHex,
  enableOvertime,
  weeklyThresholdHours,
  ui,
}: {
  rows: ComputedRowResult[];
  accentHex: string;
  enableOvertime: boolean;
  weeklyThresholdHours: number;
  ui: Record<string, string>;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const activeRows: ComputedRowResult[] = rows.filter((r) => r.date || r.netMinutes > 0);
  if (activeRows.length === 0) {
    return <p className="meta">{ui.chartEmpty}</p>;
  }

  const dailyTarget = enableOvertime && weeklyThresholdHours > 0 ? weeklyThresholdHours / 5 : 0;
  const maxRowHours = Math.max(
    ...activeRows.map((r) => r.hours),
    dailyTarget > 0 ? dailyTarget : 0,
    8,
  );
  const scaleMax = Math.ceil(maxRowHours / 2) * 2;

  const chartW = 640;
  const chartH = 210;
  const padL = 40;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const count = activeRows.length;
  const slotW = plotW / count;
  const barW = Math.min(44, Math.max(10, slotW * 0.62));

  const yFor = (hrs: number) => padT + plotH - (hrs / scaleMax) * plotH;

  const tickStep = scaleMax <= 8 ? 2 : scaleMax <= 14 ? 4 : 6;
  const ticks: number[] = [];
  for (let v = 0; v <= scaleMax; v += tickStep) {
    ticks.push(v);
  }
  if (ticks[ticks.length - 1] !== scaleMax) ticks.push(scaleMax);

  const selectedRow =
    activeRows.find((r) => r.id === selectedId) ?? activeRows[0] ?? null;

  const otColor = '#d97706';
  const nbColor = '#94a3b8';

  const svgTextStyle: CSSProperties = {
    direction: 'ltr',
    fontVariantNumeric: 'tabular-nums',
  };

  return (
    <div className="stack" style={{ gap: '0.65rem' }}>
      <div
        className="row"
        style={{ flexWrap: 'wrap', gap: '0.9rem', fontSize: '0.82rem', alignItems: 'center' }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden="true"
            style={{ width: 11, height: 11, borderRadius: 2, background: accentHex, display: 'inline-block' }}
          />
          {ui.chartLegendRegular}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden="true"
            style={{ width: 11, height: 11, borderRadius: 2, background: otColor, display: 'inline-block' }}
          />
          {ui.chartLegendOvertime}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden="true"
            style={{ width: 11, height: 11, borderRadius: 2, background: nbColor, display: 'inline-block' }}
          />
          {ui.chartLegendNonBillable}
        </span>
        {dailyTarget > 0 && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span
              aria-hidden="true"
              style={{
                width: 14,
                height: 0,
                borderTop: '2px dashed #64748b',
                display: 'inline-block',
              }}
            />
            {formatTemplate(ui.chartLegendTarget, { hours: formatHours(dailyTarget).replace(/\.00$/, '') })}
          </span>
        )}
      </div>

      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          role="img"
          aria-label={ui.chartAriaLabel}
          viewBox={`0 0 ${chartW} ${chartH}`}
          style={{ width: '100%', minWidth: count > 10 ? 520 : 260, height: 'auto', display: 'block' }}
        >
          {ticks.map((tick) => {
            const ty = yFor(tick);
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={ty}
                  x2={chartW - padR}
                  y2={ty}
                  stroke="currentColor"
                  strokeOpacity={0.14}
                  strokeWidth={1}
                />
                <text
                  x={padL - 7}
                  y={ty + 3.5}
                  textAnchor="end"
                  fontSize={10.5}
                  fill="currentColor"
                  fillOpacity={0.65}
                  style={svgTextStyle}
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {dailyTarget > 0 && dailyTarget <= scaleMax && (
            <line
              x1={padL}
              y1={yFor(dailyTarget)}
              x2={chartW - padR}
              y2={yFor(dailyTarget)}
              stroke="#64748b"
              strokeWidth={1.3}
              strokeDasharray="5 4"
            />
          )}

          {activeRows.map((row, idx) => {
            const cx = padL + idx * slotW + slotW / 2;
            const bx = cx - barW / 2;
            const isSelected = selectedRow?.id === row.id;

            const regH = (row.regularHours / scaleMax) * plotH;
            const otH = (row.overtimeHours / scaleMax) * plotH;
            const nbH = (row.nonBillableHours / scaleMax) * plotH;

            const yReg = padT + plotH - regH;
            const yOt = yReg - otH;
            const yNb = yOt - nbH;

            const dateShort = row.date ? row.date.slice(5) : `#${idx + 1}`;
            const label = count <= 14 ? weekdayLabel(row.weekdayIndex, ui) : dateShort;

            return (
              <g
                key={row.id}
                role="button"
                tabIndex={0}
                aria-label={formatTemplate(ui.chartSelectedTemplate, {
                  date: row.date || `#${idx + 1}`,
                  total: formatHours(row.hours),
                  reg: formatHours(row.regularHours),
                  ot: formatHours(row.overtimeHours),
                  nb: formatHours(row.nonBillableHours),
                })}
                onClick={() => setSelectedId(row.id)}
                onFocus={() => setSelectedId(row.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedId(row.id);
                  }
                }}
                style={{ cursor: 'pointer', outline: 'none' }}
              >
                {isSelected && (
                  <rect
                    x={bx - 3}
                    y={padT}
                    width={barW + 6}
                    height={plotH}
                    rx={4}
                    fill="currentColor"
                    fillOpacity={0.07}
                  />
                )}
                {row.regularHours > 0 && (
                  <rect x={bx} y={yReg} width={barW} height={Math.max(1, regH)} rx={2} fill={accentHex} />
                )}
                {row.overtimeHours > 0 && (
                  <rect x={bx} y={yOt} width={barW} height={Math.max(1, otH)} rx={2} fill={otColor} />
                )}
                {row.nonBillableHours > 0 && (
                  <rect x={bx} y={yNb} width={barW} height={Math.max(1, nbH)} rx={2} fill={nbColor} />
                )}
                {row.hours > 0 && count <= 16 && (
                  <text
                    x={cx}
                    y={Math.max(11, yNb - 4)}
                    textAnchor="middle"
                    fontSize={9.5}
                    fontWeight={600}
                    fill="currentColor"
                    fillOpacity={0.82}
                    style={svgTextStyle}
                  >
                    {formatHours(row.hours).replace(/\.00$/, '')}
                  </text>
                )}
                {(count <= 14 || idx % 2 === 0) && (
                  <text
                    x={cx}
                    y={chartH - 15}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={isSelected ? 700 : 500}
                    fill="currentColor"
                    fillOpacity={isSelected ? 1 : 0.7}
                    style={svgTextStyle}
                  >
                    {label}
                  </text>
                )}
                {count <= 10 && row.date && (
                  <text
                    x={cx}
                    y={chartH - 3}
                    textAnchor="middle"
                    fontSize={8.5}
                    fill="currentColor"
                    fillOpacity={0.5}
                    style={svgTextStyle}
                  >
                    {dateShort}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
        <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {selectedRow
            ? formatTemplate(ui.chartSelectedTemplate, {
                date: selectedRow.date || '—',
                total: formatHours(selectedRow.hours),
                reg: formatHours(selectedRow.regularHours),
                ot: formatHours(selectedRow.overtimeHours),
                nb: formatHours(selectedRow.nonBillableHours),
              })
            : ui.chartHint}
        </span>
        <span className="meta">{ui.chartHint}</span>
      </div>
    </div>
  );
}

function TimesheetPreview({
  input,
  totals,
  ui,
}: {
  input: TimesheetInput;
  totals: TimesheetTotals;
  ui: Record<string, string>;
}) {
  const money = (v: number) => formatMoney(v, totals.currency, false);
  const accent = totals.accentHex;
  const numStyle: CSSProperties = { fontVariantNumeric: 'tabular-nums', direction: 'ltr' };

  return (
    <div
      className="ts-print-zone"
      style={{
        background: '#ffffff',
        color: '#111827',
        border: '1px solid #cbd5e1',
        borderRadius: 10,
        overflow: 'hidden',
        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.06)',
        fontSize: '0.84rem',
      }}
    >
      {/* Header Band */}
      <div
        style={{
          background: accent,
          color: '#ffffff',
          padding: '1.15rem 1.35rem',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: '0.85rem',
          alignItems: 'flex-start',
        }}
      >
        <div>
          <div style={{ fontSize: '1.15rem', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
            {ui.previewDocTitle}
          </div>
          <div style={{ opacity: 0.88, fontSize: '0.8rem', marginTop: 2 }}>
            {ui.previewDocSubtitle}
          </div>
        </div>
        <div style={{ textAlign: 'end', ...numStyle }}>
          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
            {ui.timesheetNumberLabel}: {input.timesheetNumber || '—'}
          </div>
          <div style={{ opacity: 0.9, fontSize: '0.78rem', marginTop: 2 }}>
            {totals.periodStart} {ui.toConnector} {totals.periodEnd}
          </div>
          {input.issueDate.trim() && (
            <div style={{ opacity: 0.8, fontSize: '0.74rem', marginTop: 2 }}>
              {ui.issueDateLabel}: {input.issueDate}
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <div style={{ padding: '1.15rem 1.35rem' }} className="stack">
        {/* Parties Grid */}
        <div className="pair" style={{ gap: '1.2rem' }}>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', color: accent, letterSpacing: '0.05em' }}>
              {ui.contractorHeading}
            </div>
            <div style={{ fontWeight: 700, fontSize: '0.95rem', marginTop: 3 }}>
              {input.contractorName || input.contractorBusiness || '—'}
            </div>
            {input.contractorName && input.contractorBusiness && (
              <div style={{ color: '#475569', fontSize: '0.8rem' }}>{input.contractorBusiness}</div>
            )}
            {input.contractorAddress && (
              <div style={{ color: '#475569', fontSize: '0.78rem' }}>{input.contractorAddress}</div>
            )}
            {input.contractorEmail && (
              <div style={{ color: '#475569', fontSize: '0.78rem', direction: 'ltr' }}>{input.contractorEmail}</div>
            )}
          </div>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', color: accent, letterSpacing: '0.05em' }}>
              {ui.clientHeading}
            </div>
            <div style={{ fontWeight: 700, fontSize: '0.95rem', marginTop: 3 }}>
              {input.clientCompany || input.clientName || '—'}
            </div>
            {input.clientCompany && input.clientName && (
              <div style={{ color: '#475569', fontSize: '0.8rem' }}>{input.clientName}</div>
            )}
            {input.clientDepartment && (
              <div style={{ color: '#475569', fontSize: '0.78rem' }}>
                {ui.clientDepartmentLabel}: {input.clientDepartment}
              </div>
            )}
            {input.projectPo && (
              <div style={{ color: '#1e293b', fontSize: '0.78rem', fontWeight: 600 }}>
                {ui.projectPoLabel}: {input.projectPo}
              </div>
            )}
          </div>
        </div>

        {/* Dashed reference / disclaimer box */}
        <div
          style={{
            background: '#f8fafc',
            border: '1px dashed #cbd5e1',
            borderRadius: 6,
            padding: '0.5rem 0.75rem',
            fontSize: '0.76rem',
            color: '#475569',
          }}
        >
          {input.maskedTaxId.trim() && (
            <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: 2 }}>
              {ui.taxIdRefLabel}: <span style={numStyle}>{input.maskedTaxId.trim()}</span>
            </div>
          )}
          <div style={{ fontStyle: 'italic' }}>{ui.pdfNotW9Notice}</div>
        </div>

        {/* Time Table */}
        <div className="table-scroll">
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
            <thead>
              <tr style={{ background: '#f1f5f9', color: accent, textTransform: 'uppercase', fontSize: '0.68rem' }}>
                <th style={{ padding: '0.45rem 0.5rem', textAlign: 'start', borderBottom: '1px solid #cbd5e1' }}>{ui.colDate}</th>
                <th style={{ padding: '0.45rem 0.5rem', textAlign: 'start', borderBottom: '1px solid #cbd5e1' }}>{ui.pdfColShift}</th>
                <th style={{ padding: '0.45rem 0.5rem', textAlign: 'end', borderBottom: '1px solid #cbd5e1' }}>{ui.colBreak}</th>
                <th style={{ padding: '0.45rem 0.5rem', textAlign: 'start', borderBottom: '1px solid #cbd5e1' }}>{ui.colTask}</th>
                <th style={{ padding: '0.45rem 0.5rem', textAlign: 'center', borderBottom: '1px solid #cbd5e1' }}>{ui.colBillable}</th>
                <th style={{ padding: '0.45rem 0.5rem', textAlign: 'end', borderBottom: '1px solid #cbd5e1' }}>{ui.pdfColReg}</th>
                <th style={{ padding: '0.45rem 0.5rem', textAlign: 'end', borderBottom: '1px solid #cbd5e1' }}>{ui.pdfColOt}</th>
                <th style={{ padding: '0.45rem 0.5rem', textAlign: 'end', borderBottom: '1px solid #cbd5e1' }}>{ui.pdfColTotal}</th>
              </tr>
            </thead>
            <tbody>
              {totals.rows.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ padding: '0.85rem', textAlign: 'center', color: '#64748b', fontStyle: 'italic' }}>
                    {ui.emptyEntriesNotice}
                  </td>
                </tr>
              ) : (
                totals.rows.map((row, idx) => (
                  <tr
                    key={row.id}
                    style={{
                      background: idx % 2 === 1 ? '#f8fafc' : '#ffffff',
                      borderBottom: '1px solid #e2e8f0',
                    }}
                  >
                    <td style={{ padding: '0.4rem 0.5rem', whiteSpace: 'nowrap', ...numStyle }}>
                      {row.date || '—'}
                    </td>
                    <td style={{ padding: '0.4rem 0.5rem', whiteSpace: 'nowrap', ...numStyle }}>
                      {row.startTime && row.endTime ? `${row.startTime}–${row.endTime}` : '—'}
                      {row.isOvernight && (
                        <span
                          style={{
                            marginInlineStart: 4,
                            padding: '0 4px',
                            borderRadius: 3,
                            fontSize: '0.66rem',
                            background: '#fef3c7',
                            color: '#b45309',
                            fontWeight: 700,
                          }}
                        >
                          {ui.overnightBadge}
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '0.4rem 0.5rem', textAlign: 'end', color: '#64748b', ...numStyle }}>
                      {row.breakMinutes}m
                    </td>
                    <td style={{ padding: '0.4rem 0.5rem', color: '#1e293b' }}>
                      {row.task || '—'}
                    </td>
                    <td style={{ padding: '0.4rem 0.5rem', textAlign: 'center', fontWeight: 600, color: row.billable ? accent : '#64748b' }}>
                      {row.billable ? ui.pdfBillableYes : ui.pdfBillableNo}
                    </td>
                    <td style={{ padding: '0.4rem 0.5rem', textAlign: 'end', ...numStyle }}>
                      {row.regularMinutes > 0 ? formatHours(row.regularHours) : '—'}
                    </td>
                    <td
                      style={{
                        padding: '0.4rem 0.5rem',
                        textAlign: 'end',
                        color: row.overtimeMinutes > 0 ? '#b45309' : '#64748b',
                        fontWeight: row.overtimeMinutes > 0 ? 700 : 400,
                        ...numStyle,
                      }}
                    >
                      {row.overtimeMinutes > 0 ? formatHours(row.overtimeHours) : '—'}
                    </td>
                    <td style={{ padding: '0.4rem 0.5rem', textAlign: 'end', fontWeight: 700, ...numStyle }}>
                      {formatHours(row.hours)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Summary & Notes */}
        <div className="pair" style={{ gap: '1.2rem', alignItems: 'flex-start' }}>
          <div className="stack" style={{ gap: '0.5rem' }}>
            {totals.expenses > 0 && input.expensesNote.trim() && (
              <div>
                <div style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', color: accent }}>
                  {ui.pdfExpenses}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#475569' }}>{input.expensesNote}</div>
              </div>
            )}
            {input.notes.trim() && (
              <div>
                <div style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', color: accent }}>
                  {ui.notesLabel}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#334155', whiteSpace: 'pre-wrap' }}>
                  {input.notes}
                </div>
              </div>
            )}
          </div>

          <div style={{ border: '1px solid #cbd5e1', borderRadius: 6, overflow: 'hidden' }}>
            <div
              style={{
                background: '#f1f5f9',
                color: accent,
                padding: '0.4rem 0.7rem',
                fontSize: '0.72rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              {ui.pdfSummaryHeading}
            </div>
            <div style={{ fontSize: '0.78rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.35rem 0.7rem', borderBottom: '1px solid #e2e8f0' }}>
                <span>
                  {ui.pdfRegularHours} ({formatHours(totals.regularHours)}h × {money(totals.hourlyRate)})
                </span>
                <strong style={numStyle}>{money(totals.regularPay)}</strong>
              </div>
              {(input.enableOvertime || totals.overtimeMinutes > 0) && (
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.35rem 0.7rem', borderBottom: '1px solid #e2e8f0', color: totals.overtimeMinutes > 0 ? '#b45309' : '#64748b' }}>
                  <span>
                    {ui.pdfOvertimeHours} ({formatHours(totals.overtimeHours)}h × {input.overtimeMultiplier}×)
                  </span>
                  <strong style={numStyle}>{money(totals.overtimePay)}</strong>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.35rem 0.7rem', borderBottom: '1px solid #e2e8f0', color: '#64748b' }}>
                <span>
                  {ui.pdfNonBillableHours} ({formatHours(totals.nonBillableHours)}h)
                </span>
                <span style={numStyle}>{money(0)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.35rem 0.7rem', borderBottom: '1px solid #e2e8f0', fontWeight: 700 }}>
                <span>{ui.pdfLaborSubtotal}</span>
                <span style={numStyle}>{money(totals.laborSubtotal)}</span>
              </div>
              {totals.expenses > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.35rem 0.7rem', borderBottom: '1px solid #e2e8f0' }}>
                  <span>{ui.pdfExpenses}</span>
                  <strong style={numStyle}>{money(totals.expenses)}</strong>
                </div>
              )}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '0.55rem 0.7rem',
                  background: accent,
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                }}
              >
                <span>{ui.pdfGrandTotal}</span>
                <span style={numStyle}>{money(totals.grandTotal)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Signature Lines */}
        <div className="pair" style={{ gap: '2rem', paddingTop: '1.5rem' }}>
          <div>
            <div style={{ borderBottom: '1.5px dashed #64748b', height: 22 }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, fontSize: '0.74rem', color: '#475569' }}>
              <strong style={{ color: '#0f172a' }}>{ui.pdfContractorSignature}</strong>
              <span>{ui.pdfDateSigned}: __________</span>
            </div>
            {input.contractorName && (
              <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{input.contractorName}</div>
            )}
          </div>
          <div>
            <div style={{ borderBottom: '1.5px dashed #64748b', height: 22 }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, fontSize: '0.74rem', color: '#475569' }}>
              <strong style={{ color: '#0f172a' }}>{ui.pdfClientSignature}</strong>
              <span>{ui.pdfDateSigned}: __________</span>
            </div>
            {(input.clientName || input.clientCompany) && (
              <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                {input.clientName || input.clientCompany}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const [input, setInput] = useState<TimesheetInput>(() => createSampleTimesheet());
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfStatus, setPdfStatus] = useState<{ kind: 'ok' | 'err'; message: string } | null>(null);
  const nextIdCounter = useRef(100);

  const result = useMemo(() => computeTimesheet(input), [input]);
  const totals = result.ok ? result.totals : null;
  const validationError = result.ok ? null : mapError(result.error, ui);

  const summaryText = useMemo(() => {
    if (!totals) return '';
    return buildTimesheetSummary(input, totals, {
      title: ui.previewDocTitle,
      timesheetNo: ui.timesheetNumberLabel,
      period: ui.periodStartLabel,
      contractor: ui.contractorHeading,
      client: ui.clientHeading,
      projectPo: ui.projectPoLabel,
      taxIdRef: ui.taxIdRefLabel,
      regularHours: ui.pdfRegularHours,
      overtimeHours: ui.pdfOvertimeHours,
      nonBillableHours: ui.pdfNonBillableHours,
      laborSubtotal: ui.pdfLaborSubtotal,
      expenses: ui.pdfExpenses,
      grandTotal: ui.pdfGrandTotal,
      billableYes: ui.pdfBillableYes,
      billableNo: ui.pdfBillableNo,
      notW9Notice: ui.pdfNotW9Notice,
    });
  }, [input, totals, ui]);

  const update = <K extends keyof TimesheetInput>(key: K, value: TimesheetInput[K]) => {
    setPdfStatus(null);
    setInput((prev) => ({ ...prev, [key]: value }));
  };

  const updateRow = (
    id: string,
    patch: Partial<TimesheetInput['rows'][number]>,
  ) => {
    setPdfStatus(null);
    setInput((prev) => ({
      ...prev,
      rows: prev.rows.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    }));
  };

  const handleAddRow = () => {
    if (input.rows.length >= MAX_ROWS) return;
    setPdfStatus(null);
    const id = `row-new-${nextIdCounter.current++}`;
    const lastDate = input.rows[input.rows.length - 1]?.date || input.periodStart;
    setInput((prev) => ({
      ...prev,
      rows: [...prev.rows, createRow(lastDate, '09:00', '17:00', 0, true, '', id)],
    }));
  };

  const handleDuplicateRow = (id: string) => {
    if (input.rows.length >= MAX_ROWS) return;
    setPdfStatus(null);
    const newId = `row-dup-${nextIdCounter.current++}`;
    setInput((prev) => {
      const idx = prev.rows.findIndex((r) => r.id === id);
      if (idx === -1) return prev;
      const source = prev.rows[idx];
      const next = [...prev.rows];
      next.splice(idx + 1, 0, { ...source, id: newId });
      return { ...prev, rows: next };
    });
  };

  const handleRemoveRow = (id: string) => {
    setPdfStatus(null);
    setInput((prev) => ({
      ...prev,
      rows: prev.rows.filter((r) => r.id !== id),
    }));
  };

  const handleFillMonFri = () => {
    setPdfStatus(null);
    setInput((prev) => ({
      ...prev,
      rows: fillMonFriNineToFive(prev.periodStart, prev.periodMode, prev.rows, ''),
    }));
  };

  const handleSyncPeriodDates = () => {
    setPdfStatus(null);
    setInput((prev) => ({
      ...prev,
      rows: buildPeriodRows(prev.periodStart, prev.periodMode, prev.rows),
    }));
  };

  const handleDownloadCsv = () => {
    if (!totals) return;
    const csv = buildTimesheetCsv(input, totals);
    const filename = buildTimesheetFilename(input, 'csv');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  const handleDownloadPdf = async () => {
    if (!totals || pdfBusy) return;
    setPdfBusy(true);
    setPdfStatus(null);
    try {
      const { generateTimesheetPdf } = await import('./pdf');
      const bytes = await generateTimesheetPdf(input, totals, {
        docTitle: ui.previewDocTitle,
        docSubtitle: ui.previewDocSubtitle,
        timesheetNo: ui.timesheetNumberLabel,
        period: ui.periodStartLabel,
        issueDate: ui.issueDateLabel,
        contractor: ui.contractorHeading,
        client: ui.clientHeading,
        department: ui.clientDepartmentLabel,
        projectPo: ui.projectPoLabel,
        taxIdRef: ui.taxIdRefLabel,
        notW9Notice: ui.pdfNotW9Notice,
        colDate: ui.colDate,
        colShift: ui.pdfColShift,
        colBreak: ui.colBreak,
        colTask: ui.colTask,
        colBillable: ui.colBillable,
        colReg: ui.pdfColReg,
        colOt: ui.pdfColOt,
        colTotal: ui.pdfColTotal,
        yes: ui.pdfBillableYes,
        no: ui.pdfBillableNo,
        overnightTag: ui.overnightBadge,
        summaryHeading: ui.pdfSummaryHeading,
        regularHours: ui.pdfRegularHours,
        overtimeHours: ui.pdfOvertimeHours,
        nonBillableHours: ui.pdfNonBillableHours,
        laborSubtotal: ui.pdfLaborSubtotal,
        expenses: ui.pdfExpenses,
        grandTotal: ui.pdfGrandTotal,
        notes: ui.notesLabel,
        contractorSignature: ui.pdfContractorSignature,
        clientSignature: ui.pdfClientSignature,
        dateSigned: ui.pdfDateSigned,
        pageOf: ui.pdfPageOf,
        toConnector: ui.toConnector,
        emptyRows: ui.emptyEntriesNotice,
        continued: ui.pdfContinued,
      });

      const filename = buildTimesheetFilename(input, 'pdf');
      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setPdfStatus({
        kind: 'ok',
        message: formatTemplate(ui.pdfGeneratedStatus, { filename }),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setPdfStatus({ kind: 'err', message: `${ui.pdfErrorPrefix} ${msg}` });
    } finally {
      setPdfBusy(false);
    }
  };

  const numStyle: CSSProperties = { fontVariantNumeric: 'tabular-nums', direction: 'ltr' };

  return (
    <div dir={dir} className="stack" style={{ gap: '1.25rem' }}>
      <style>{PRINT_CSS}</style>

      {/* Honesty / W-9 Scope Notice */}
      <div
        className="panel ts-no-print"
        style={{
          display: 'flex',
          gap: '0.7rem',
          alignItems: 'flex-start',
          borderInlineStart: '4px solid var(--accent, #1e3a5f)',
          padding: '0.85rem 1rem',
        }}
      >
        <IconInfoCircle size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        <div className="stack" style={{ gap: '0.2rem' }}>
          <strong style={{ fontSize: '0.92rem' }}>{ui.honestyNoticeTitle}</strong>
          <span className="meta" style={{ fontSize: '0.84rem' }}>{ui.honestyNoticeBody}</span>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="panel ts-no-print">
        <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.65rem' }}>
          <strong style={{ fontSize: '0.88rem' }}>{ui.quickActionsLabel}</strong>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setPdfStatus(null);
                setInput(createSampleTimesheet());
              }}
            >
              <IconSparkles size={17} aria-hidden="true" />
              {ui.loadSampleButton}
            </button>
            <button type="button" className="btn" onClick={handleFillMonFri}>
              <IconCalendar size={17} aria-hidden="true" />
              {ui.fillMonFriButton}
            </button>
            {input.periodMode !== 'custom' && (
              <button type="button" className="btn" onClick={handleSyncPeriodDates}>
                <IconClock size={17} aria-hidden="true" />
                {ui.generatePeriodButton}
              </button>
            )}
            <button
              type="button"
              className="btn"
              onClick={() => {
                setPdfStatus(null);
                setInput(createDefaultTimesheet(getTodayIso()));
              }}
            >
              <IconRefresh size={17} aria-hidden="true" />
              {ui.resetButton}
            </button>
          </div>
        </div>
      </div>

      {/* Validation Error Alert */}
      {validationError && (
        <div
          role="alert"
          className="panel ts-no-print"
          style={{
            display: 'flex',
            gap: '0.6rem',
            alignItems: 'center',
            borderColor: '#dc2626',
            color: '#991b1b',
            background: '#fef2f2',
          }}
        >
          <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span>{validationError}</span>
        </div>
      )}

      {/* Key Stats */}
      {totals && (
        <div
          className="ts-no-print"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '0.75rem',
          }}
        >
          <div className="panel stat">
            <span className="meta">{ui.statTotalHours}</span>
            <strong style={numStyle}>{formatHours(totals.totalHours)} h</strong>
          </div>
          <div className="panel stat">
            <span className="meta">
              {formatTemplate(ui.statBillableHours, {
                pct: formatPercent(lang, totals.billableShare),
              })}
            </span>
            <strong style={numStyle}>{formatHours(totals.billableHours)} h</strong>
          </div>
          <div className="panel stat">
            <span className="meta">{ui.statOvertimeHours}</span>
            <strong style={{ ...numStyle, color: totals.overtimeMinutes > 0 ? '#b45309' : undefined }}>
              {formatHours(totals.overtimeHours)} h
            </strong>
          </div>
          <div className="panel stat">
            <span className="meta">{ui.statGrandTotal}</span>
            <strong style={numStyle}>{formatMoney(totals.grandTotal, totals.currency, false)}</strong>
          </div>
        </div>
      )}

      {/* Period & Header Details */}
      <section className="panel stack ts-no-print">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, fontSize: '1.05rem' }}>
          <IconCalendar size={19} aria-hidden="true" />
          {ui.sectionPeriodTitle}
        </h2>
        <div className="pair">
          <label>
            {ui.timesheetNumberLabel}
            <input
              type="text"
              value={input.timesheetNumber}
              placeholder={ui.timesheetNumberPlaceholder}
              onChange={(e) => update('timesheetNumber', e.target.value)}
            />
          </label>
          <label>
            {ui.periodModeLabel}
            <select
              value={input.periodMode}
              onChange={(e) => update('periodMode', e.target.value as PeriodMode)}
            >
              {PERIOD_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {periodModeLabel(mode, ui)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="pair">
          <label>
            {ui.periodStartLabel}
            <input
              type="date"
              value={input.periodStart}
              onChange={(e) => update('periodStart', e.target.value)}
            />
          </label>
          <label>
            {ui.issueDateLabel}
            <input
              type="date"
              value={input.issueDate}
              onChange={(e) => update('issueDate', e.target.value)}
            />
          </label>
        </div>
        {totals && (
          <span className="meta" style={numStyle}>
            {ui.periodEndLabel}: <strong>{totals.periodEnd}</strong>
          </span>
        )}
      </section>

      {/* Contractor & Client Details */}
      <section className="panel stack ts-no-print">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, fontSize: '1.05rem' }}>
          <IconAdjustments size={19} aria-hidden="true" />
          {ui.sectionPartiesTitle}
        </h2>
        <div className="pair" style={{ alignItems: 'flex-start' }}>
          <div className="stack">
            <strong>{ui.contractorHeading}</strong>
            <label>
              {ui.contractorNameLabel}
              <input
                type="text"
                value={input.contractorName}
                placeholder={ui.contractorNamePlaceholder}
                onChange={(e) => update('contractorName', e.target.value)}
              />
            </label>
            <label>
              {ui.contractorBusinessLabel}
              <input
                type="text"
                value={input.contractorBusiness}
                placeholder={ui.contractorBusinessPlaceholder}
                onChange={(e) => update('contractorBusiness', e.target.value)}
              />
            </label>
            <label>
              {ui.contractorAddressLabel}
              <input
                type="text"
                value={input.contractorAddress}
                placeholder={ui.contractorAddressPlaceholder}
                onChange={(e) => update('contractorAddress', e.target.value)}
              />
            </label>
            <label>
              {ui.contractorEmailLabel}
              <input
                type="email"
                value={input.contractorEmail}
                placeholder={ui.contractorEmailPlaceholder}
                onChange={(e) => update('contractorEmail', e.target.value)}
              />
            </label>
            <label>
              {ui.maskedTaxIdLabel}
              <input
                type="text"
                value={input.maskedTaxId}
                placeholder={ui.maskedTaxIdPlaceholder}
                onChange={(e) => update('maskedTaxId', e.target.value)}
              />
              <span className="meta" style={{ fontSize: '0.78rem' }}>{ui.maskedTaxIdHint}</span>
            </label>
          </div>
          <div className="stack">
            <strong>{ui.clientHeading}</strong>
            <label>
              {ui.clientCompanyLabel}
              <input
                type="text"
                value={input.clientCompany}
                placeholder={ui.clientCompanyPlaceholder}
                onChange={(e) => update('clientCompany', e.target.value)}
              />
            </label>
            <label>
              {ui.clientNameLabel}
              <input
                type="text"
                value={input.clientName}
                placeholder={ui.clientNamePlaceholder}
                onChange={(e) => update('clientName', e.target.value)}
              />
            </label>
            <label>
              {ui.clientDepartmentLabel}
              <input
                type="text"
                value={input.clientDepartment}
                placeholder={ui.clientDepartmentPlaceholder}
                onChange={(e) => update('clientDepartment', e.target.value)}
              />
            </label>
            <label>
              {ui.projectPoLabel}
              <input
                type="text"
                value={input.projectPo}
                placeholder={ui.projectPoPlaceholder}
                onChange={(e) => update('projectPo', e.target.value)}
              />
            </label>
          </div>
        </div>
      </section>

      {/* Daily Time Entries Grid */}
      <section className="panel stack ts-no-print">
        <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, fontSize: '1.05rem' }}>
            <IconTable size={19} aria-hidden="true" />
            {ui.sectionEntriesTitle}
          </h2>
          <button
            type="button"
            className="btn primary"
            disabled={input.rows.length >= MAX_ROWS}
            onClick={handleAddRow}
          >
            <IconPlus size={17} aria-hidden="true" />
            {ui.addRowButton}
          </button>
        </div>

        {input.rows.length >= MAX_ROWS && (
          <span className="meta">
            {formatTemplate(ui.rowLimitNotice, { max: MAX_ROWS })}
          </span>
        )}

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colDate}</th>
                <th>{ui.colDay}</th>
                <th>{ui.colStart}</th>
                <th>{ui.colEnd}</th>
                <th>{ui.colBreak}</th>
                <th>{ui.colHours}</th>
                <th>{ui.colBillable}</th>
                <th style={{ minWidth: 180 }}>{ui.colTask}</th>
                <th>{ui.colActions}</th>
              </tr>
            </thead>
            <tbody>
              {input.rows.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '1rem' }}>
                    <span className="meta">{ui.emptyEntriesNotice}</span>
                  </td>
                </tr>
              ) : (
                input.rows.map((row, idx) => {
                  const shift = computeShiftDuration(row.startTime, row.endTime, row.breakMinutes);
                  const computed = totals?.rows[idx];
                  const dow = computed?.weekdayIndex ?? null;
                  return (
                    <tr key={row.id}>
                      <td>
                        <input
                          type="date"
                          aria-label={`${ui.colDate} ${idx + 1}`}
                          value={row.date}
                          onChange={(e) => updateRow(row.id, { date: e.target.value })}
                          style={{ minWidth: 128 }}
                        />
                      </td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: '0.84rem' }}>
                        {weekdayLabel(dow, ui)}
                      </td>
                      <td>
                        <input
                          type="time"
                          aria-label={`${ui.colStart} ${idx + 1}`}
                          value={row.startTime}
                          onChange={(e) => updateRow(row.id, { startTime: e.target.value })}
                          style={{ minWidth: 94 }}
                        />
                      </td>
                      <td>
                        <input
                          type="time"
                          aria-label={`${ui.colEnd} ${idx + 1}`}
                          value={row.endTime}
                          onChange={(e) => updateRow(row.id, { endTime: e.target.value })}
                          style={{ minWidth: 94 }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          max={MAX_BREAK_MINUTES}
                          step={5}
                          aria-label={`${ui.colBreak} ${idx + 1}`}
                          value={row.breakMinutes}
                          onChange={(e) =>
                            updateRow(row.id, {
                              breakMinutes: e.target.value === '' ? 0 : Number(e.target.value),
                            })
                          }
                          style={{ width: 68, ...numStyle }}
                        />
                      </td>
                      <td style={{ whiteSpace: 'nowrap', fontWeight: 600, ...numStyle }}>
                        {shift.valid ? formatHours(shift.netMinutes / 60) : '—'}
                        {shift.valid && shift.isOvernight && (
                          <span
                            style={{
                              marginInlineStart: 4,
                              padding: '1px 4px',
                              borderRadius: 4,
                              fontSize: '0.68rem',
                              background: '#fef3c7',
                              color: '#b45309',
                            }}
                          >
                            {ui.overnightBadge}
                          </span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          aria-label={`${ui.colBillable} ${idx + 1}`}
                          checked={row.billable}
                          onChange={(e) => updateRow(row.id, { billable: e.target.checked })}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          aria-label={`${ui.colTask} ${idx + 1}`}
                          value={row.task}
                          placeholder={ui.taskPlaceholder}
                          onChange={(e) => updateRow(row.id, { task: e.target.value })}
                          style={{ width: '100%', minWidth: 160 }}
                        />
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div className="actions" style={{ gap: '0.25rem' }}>
                          <button
                            type="button"
                            className="btn"
                            title={formatTemplate(ui.duplicateRowLabel, { n: idx + 1 })}
                            aria-label={formatTemplate(ui.duplicateRowLabel, { n: idx + 1 })}
                            disabled={input.rows.length >= MAX_ROWS}
                            onClick={() => handleDuplicateRow(row.id)}
                            style={{ padding: '0.35rem 0.5rem' }}
                          >
                            <IconCopy size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="btn"
                            title={formatTemplate(ui.removeRowLabel, { n: idx + 1 })}
                            aria-label={formatTemplate(ui.removeRowLabel, { n: idx + 1 })}
                            onClick={() => handleRemoveRow(row.id)}
                            style={{ padding: '0.35rem 0.5rem' }}
                          >
                            <IconTrash size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totals && totals.overnightCount > 0 && (
          <span className="meta">
            {formatTemplate(ui.overnightSummaryNote, { count: totals.overnightCount })}
          </span>
        )}
      </section>

      {/* Interactive Daily Hours Chart SVG */}
      {totals && (
        <section className="panel stack ts-no-print">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, fontSize: '1.05rem' }}>
            <IconClock size={19} aria-hidden="true" />
            {ui.sectionChartTitle}
          </h2>
          <HoursBarChart
            rows={totals.rows}
            accentHex={totals.accentHex}
            enableOvertime={input.enableOvertime}
            weeklyThresholdHours={input.overtimeThresholdHours}
            ui={ui}
          />
        </section>
      )}

      {/* Rates, Overtime & Expenses */}
      <section className="panel stack ts-no-print">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, fontSize: '1.05rem' }}>
          <IconAdjustments size={19} aria-hidden="true" />
          {ui.sectionRatesTitle}
        </h2>
        <div className="pair">
          <label>
            {ui.currencyLabel}
            <select
              value={input.currency}
              onChange={(e) => update('currency', e.target.value as CurrencyCode)}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label>
            {ui.hourlyRateLabel}
            <input
              type="number"
              min={0}
              max={MAX_HOURLY_RATE}
              step="any"
              value={input.hourlyRate}
              onChange={(e) => update('hourlyRate', Number(e.target.value))}
              style={numStyle}
            />
          </label>
        </div>

        <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
          <input
            type="checkbox"
            checked={input.enableOvertime}
            onChange={(e) => update('enableOvertime', e.target.checked)}
          />
          <span>{ui.enableOvertimeLabel}</span>
        </label>

        {input.enableOvertime && (
          <div className="pair">
            <label>
              {ui.overtimeThresholdLabel}
              <input
                type="number"
                min={0}
                max={MAX_OT_THRESHOLD}
                step="0.5"
                value={input.overtimeThresholdHours}
                onChange={(e) => update('overtimeThresholdHours', Number(e.target.value))}
                style={numStyle}
              />
            </label>
            <label>
              {ui.overtimeMultiplierLabel}
              <input
                type="number"
                min={MIN_OT_MULTIPLIER}
                max={MAX_OT_MULTIPLIER}
                step="0.1"
                value={input.overtimeMultiplier}
                onChange={(e) => update('overtimeMultiplier', Number(e.target.value))}
                style={numStyle}
              />
            </label>
          </div>
        )}

        <div className="pair">
          <label>
            {ui.expensesLabel}
            <input
              type="number"
              min={0}
              max={MAX_EXPENSES}
              step="any"
              value={input.expenses}
              onChange={(e) => update('expenses', Number(e.target.value))}
              style={numStyle}
            />
          </label>
          <label>
            {ui.expensesNoteLabel}
            <input
              type="text"
              value={input.expensesNote}
              placeholder={ui.expensesNotePlaceholder}
              onChange={(e) => update('expensesNote', e.target.value)}
            />
          </label>
        </div>

        <label>
          {ui.notesLabel}
          <textarea
            rows={2}
            value={input.notes}
            placeholder={ui.notesPlaceholder}
            onChange={(e) => update('notes', e.target.value)}
          />
        </label>
      </section>

      {/* Export Controls */}
      <section className="panel stack ts-no-print">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, fontSize: '1.05rem' }}>
          <IconFileTypePdf size={19} aria-hidden="true" />
          {ui.sectionExportTitle}
        </h2>
        <div className="pair">
          <label>
            {ui.paperSizeLabel}
            <select
              value={input.paperSize}
              onChange={(e) => update('paperSize', e.target.value as PaperSizeId)}
            >
              {PAPER_SIZES.map((s) => (
                <option key={s} value={s}>
                  {paperSizeLabel(s, ui)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {ui.accentLabel}
            <select
              value={input.accentId}
              onChange={(e) => update('accentId', e.target.value as AccentPresetId)}
            >
              {ACCENT_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {accentLabel(preset.id, ui)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn primary"
            disabled={!totals || pdfBusy}
            onClick={handleDownloadPdf}
          >
            <IconFileTypePdf size={18} aria-hidden="true" />
            {pdfBusy ? ui.generatingPdfLabel : ui.downloadPdfButton}
          </button>
          <button
            type="button"
            className="btn"
            disabled={!totals}
            onClick={handleDownloadCsv}
          >
            <IconFileDownload size={18} aria-hidden="true" />
            {ui.exportCsvButton}
          </button>
          <button
            type="button"
            className="btn"
            disabled={!totals}
            onClick={() => window.print()}
          >
            <IconPrinter size={18} aria-hidden="true" />
            {ui.printButton}
          </button>
          <Copy text={summaryText} common={common}>
            {ui.copySummaryLabel}
          </Copy>
        </div>

        {pdfStatus && (
          <div
            role={pdfStatus.kind === 'err' ? 'alert' : 'status'}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              fontSize: '0.86rem',
              color: pdfStatus.kind === 'ok' ? '#166534' : '#991b1b',
            }}
          >
            {pdfStatus.kind === 'ok' ? (
              <IconCircleCheck size={17} aria-hidden="true" />
            ) : (
              <IconAlertTriangle size={17} aria-hidden="true" />
            )}
            <span>{pdfStatus.message}</span>
          </div>
        )}
      </section>

      {/* Live Declarative Print Preview */}
      {totals && (
        <section className="stack">
          <h2 className="ts-no-print" style={{ margin: 0, fontSize: '1.05rem' }}>
            {ui.sectionPreviewTitle}
          </h2>
          <TimesheetPreview input={input} totals={totals} ui={ui} />
        </section>
      )}
    </div>
  );
}
