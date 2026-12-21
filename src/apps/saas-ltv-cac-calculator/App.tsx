import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalculator,
  IconCircleCheck,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTable,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildCsvReport,
  buildSummaryText,
  calculateSaasLtv,
  CHART_HORIZON_MONTHS,
  CURRENCIES,
  CURRENCY_ORDER,
  DEFAULT_INPUT,
  DEFAULT_PRESET,
  PRESET_ORDER,
  PRESETS,
  validateInput,
  type CacMode,
  type CohortPoint,
  type CurrencyCode,
  type LtvBasis,
  type LtvCacGrade,
  type MagicNumberGrade,
  type PaybackGrade,
  type PresetId,
  type ReportLabels,
  type SaasLtvInput,
  type SaasLtvResult,
  type SensitivityRow,
  type SpendPeriod,
} from './saasLtv';

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  plg: 'presetPlg',
  smb: 'presetSmb',
  'mid-market': 'presetMidMarket',
  enterprise: 'presetEnterprise',
};

type NumericKey = Exclude<
  keyof SaasLtvInput,
  'spendPeriod' | 'cacMode' | 'ltvBasis' | 'enableMagicNumber'
>;

type FormState = Record<NumericKey, string>;

function inputToForm(input: SaasLtvInput): FormState {
  return {
    arpu: String(input.arpu),
    grossMarginPct: String(input.grossMarginPct),
    monthlyLogoChurnPct: String(input.monthlyLogoChurnPct),
    monthlyExpansionPct: String(input.monthlyExpansionPct),
    smSpend: String(input.smSpend),
    newCustomers: String(input.newCustomers),
    directCac: String(input.directCac),
    lifetimeCapMonths: String(input.lifetimeCapMonths),
    annualDiscountRatePct: String(input.annualDiscountRatePct),
    periodNetNewArr: String(input.periodNetNewArr),
    priorPeriodSmSpend: String(input.priorPeriodSmSpend),
  };
}

function parseFinite(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

function fmtMoney(
  lang: AppProps['lang'],
  value: number,
  currency: CurrencyCode,
  overrideDigits?: number,
): string {
  const digits = overrideDigits ?? CURRENCIES[currency].decimals;
  return formatNumber(lang, value, {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtMoneyCompact(
  lang: AppProps['lang'],
  value: number,
  currency: CurrencyCode,
): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const sym = CURRENCIES[currency].symbol;
  if (abs >= 1_000_000_000) {
    return `${sign}${sym}${formatNumber(lang, abs / 1_000_000_000, { maximumFractionDigits: 1 })}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${sym}${formatNumber(lang, abs / 1_000_000, { maximumFractionDigits: 1 })}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${sym}${formatNumber(lang, abs / 1_000, { maximumFractionDigits: 1 })}k`;
  }
  return fmtMoney(lang, value, currency, 0);
}

function fmtDec(lang: AppProps['lang'], value: number, digits = 2): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtPctPrecise(lang: AppProps['lang'], fraction: number, digits = 1): string {
  return formatNumber(lang, fraction, {
    style: 'percent',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function gradeBadgeColor(grade: LtvCacGrade | null): { bg: string; fg: string; border: string } {
  if (grade === 'underwater') {
    return { bg: 'rgba(220, 38, 38, 0.12)', fg: '#b91c1c', border: 'rgba(220, 38, 38, 0.35)' };
  }
  if (grade === 'needs-work') {
    return { bg: 'rgba(217, 119, 6, 0.12)', fg: '#b45309', border: 'rgba(217, 119, 6, 0.35)' };
  }
  if (grade === 'healthy') {
    return { bg: 'rgba(22, 163, 74, 0.12)', fg: '#15803d', border: 'rgba(22, 163, 74, 0.35)' };
  }
  if (grade === 'under-investing') {
    return { bg: 'rgba(37, 99, 235, 0.12)', fg: '#1d4ed8', border: 'rgba(37, 99, 235, 0.35)' };
  }
  return { bg: 'rgba(100, 116, 139, 0.12)', fg: '#475569', border: 'rgba(100, 116, 139, 0.3)' };
}

function paybackBadgeColor(grade: PaybackGrade): { bg: string; fg: string; border: string } {
  if (grade === 'efficient') {
    return { bg: 'rgba(22, 163, 74, 0.12)', fg: '#15803d', border: 'rgba(22, 163, 74, 0.35)' };
  }
  if (grade === 'acceptable') {
    return { bg: 'rgba(217, 119, 6, 0.12)', fg: '#b45309', border: 'rgba(217, 119, 6, 0.35)' };
  }
  return { bg: 'rgba(220, 38, 38, 0.12)', fg: '#b91c1c', border: 'rgba(220, 38, 38, 0.35)' };
}

function magicBadgeColor(grade: MagicNumberGrade | null): { bg: string; fg: string; border: string } {
  if (grade === 'high-efficiency') {
    return { bg: 'rgba(37, 99, 235, 0.12)', fg: '#1d4ed8', border: 'rgba(37, 99, 235, 0.35)' };
  }
  if (grade === 'efficient') {
    return { bg: 'rgba(22, 163, 74, 0.12)', fg: '#15803d', border: 'rgba(22, 163, 74, 0.35)' };
  }
  if (grade === 'developing') {
    return { bg: 'rgba(217, 119, 6, 0.12)', fg: '#b45309', border: 'rgba(217, 119, 6, 0.35)' };
  }
  return { bg: 'rgba(220, 38, 38, 0.12)', fg: '#b91c1c', border: 'rgba(220, 38, 38, 0.35)' };
}

function gradeLabel(grade: LtvCacGrade | null, ui: Record<string, string>): string {
  if (grade === 'underwater') return ui.gradeUnderwater;
  if (grade === 'needs-work') return ui.gradeNeedsWork;
  if (grade === 'healthy') return ui.gradeHealthy;
  if (grade === 'under-investing') return ui.gradeUnderInvesting;
  return ui.gradeInfinite;
}

function paybackLabel(grade: PaybackGrade, ui: Record<string, string>): string {
  if (grade === 'efficient') return ui.paybackEfficient;
  if (grade === 'acceptable') return ui.paybackAcceptable;
  if (grade === 'long') return ui.paybackLong;
  return ui.paybackUnrecovered;
}

function magicLabel(grade: MagicNumberGrade | null, ui: Record<string, string>): string {
  if (grade === 'high-efficiency') return ui.magicHigh;
  if (grade === 'efficient') return ui.magicEfficient;
  if (grade === 'developing') return ui.magicDeveloping;
  if (grade === 'inefficient') return ui.magicInefficient;
  return '—';
}

function PaybackChart({
  lang,
  result,
  currency,
  ui,
}: {
  lang: AppProps['lang'];
  result: SaasLtvResult;
  currency: CurrencyCode;
  ui: Record<string, string>;
}) {
  const defaultInspect =
    result.breakEvenMonthForChart !== null
      ? Math.min(CHART_HORIZON_MONTHS, Math.round(result.breakEvenMonthForChart))
      : 12;
  const [inspectMonth, setInspectMonth] = useState<number>(defaultInspect);

  const series: CohortPoint[] = result.cohortSeries;
  const activePoint = series[Math.min(CHART_HORIZON_MONTHS, Math.max(0, inspectMonth))] ?? series[0];

  const width = 760;
  const height = 270;
  const padLeft = 68;
  const padRight = 22;
  const padTop = 24;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const yCandidates: number[] = [0, result.cac];
  for (const pt of series) {
    yCandidates.push(pt.cumulativeGrossProfit, pt.cumulativeSimpleGrossProfit);
  }
  const rawMax = Math.max(...yCandidates, 10);
  const maxY = rawMax * 1.12;
  const rangeY = Math.max(maxY, 1);

  const toX = (m: number) => padLeft + (m / CHART_HORIZON_MONTHS) * plotW;
  const toY = (v: number) => padTop + ((maxY - v) / rangeY) * plotH;

  const cumLine = series
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(pt.month).toFixed(1)} ${toY(pt.cumulativeGrossProfit).toFixed(1)}`)
    .join(' ');
  const cumArea = `${cumLine} L ${toX(CHART_HORIZON_MONTHS).toFixed(1)} ${toY(0).toFixed(1)} L ${toX(0).toFixed(1)} ${toY(0).toFixed(1)} Z`;

  const simpleLine = series
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(pt.month).toFixed(1)} ${toY(pt.cumulativeSimpleGrossProfit).toFixed(1)}`)
    .join(' ');

  const cacY = toY(result.cac);
  const yTicks: number[] = [];
  for (let i = 0; i <= 4; i++) {
    yTicks.push((maxY * i) / 4);
  }
  const xTicks: number[] = [0, 6, 12, 18, 24, 30, 36];

  const beMonth = result.breakEvenMonthForChart;
  const beX = beMonth !== null ? toX(beMonth) : null;
  const beY = beMonth !== null ? cacY : null;

  const inspectX = toX(activePoint.month);
  const inspectY = toY(activePoint.cumulativeGrossProfit);

  const fillGradId = useId().replaceAll(':', '');

  return (
    <div className="stack" style={{ gap: '0.75rem' }}>
      <div style={{ width: '100%', overflow: 'hidden' }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          role="img"
          aria-label={ui.paybackChartAria}
          style={{
            display: 'block',
            maxWidth: '100%',
            height: 'auto',
            direction: 'ltr',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          <defs>
            <linearGradient id={fillGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f766e" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#0f766e" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {yTicks.map((tick, idx) => {
            const y = toY(tick);
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  x2={width - padRight}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={0.12}
                  strokeDasharray="3 4"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="currentColor"
                  fillOpacity={0.7}
                  style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                >
                  {fmtMoneyCompact(lang, tick, currency)}
                </text>
              </g>
            );
          })}

          {xTicks.map((m) => {
            const x = toX(m);
            return (
              <g key={m}>
                <line
                  x1={x}
                  x2={x}
                  y1={padTop}
                  y2={height - padBottom}
                  stroke="currentColor"
                  strokeOpacity={0.07}
                />
                <text
                  x={x}
                  y={height - padBottom + 18}
                  textAnchor="middle"
                  fontSize="11"
                  fill="currentColor"
                  fillOpacity={0.72}
                  style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                >
                  {`${ui.axisMonthPrefix}${m}`}
                </text>
              </g>
            );
          })}

          <path d={cumArea} fill={`url(#${fillGradId})`} />

          <path
            d={simpleLine}
            fill="none"
            stroke="#64748b"
            strokeWidth={1.75}
            strokeDasharray="5 5"
            strokeOpacity={0.7}
          />

          <line
            x1={padLeft}
            x2={width - padRight}
            y1={cacY}
            y2={cacY}
            stroke="#dc2626"
            strokeWidth={2}
            strokeDasharray="7 4"
          />
          <text
            x={width - padRight - 4}
            y={Math.max(padTop + 12, cacY - 6)}
            textAnchor="end"
            fontSize="11"
            fontWeight="600"
            fill="#dc2626"
            style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
          >
            {`${ui.legendCacThreshold}: ${fmtMoneyCompact(lang, result.cac, currency)}`}
          </text>

          <path d={cumLine} fill="none" stroke="#0f766e" strokeWidth={2.75} strokeLinejoin="round" />

          {beX !== null && beY !== null && beMonth !== null && (
            <g>
              <line
                x1={beX}
                x2={beX}
                y1={beY}
                y2={height - padBottom}
                stroke="#16a34a"
                strokeWidth={1.5}
                strokeDasharray="3 3"
              />
              <circle cx={beX} cy={beY} r={6.5} fill="#16a34a" stroke="#ffffff" strokeWidth={2} />
              <text
                x={beX < width - 160 ? beX + 10 : beX - 10}
                y={beY + 18}
                textAnchor={beX < width - 160 ? 'start' : 'end'}
                fontSize="11"
                fontWeight="700"
                fill="#15803d"
                style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
              >
                {`${fmtDec(lang, beMonth, 1)} ${ui.monthsUnit}`}
              </text>
            </g>
          )}

          <line
            x1={inspectX}
            x2={inspectX}
            y1={padTop}
            y2={height - padBottom}
            stroke="#2563eb"
            strokeOpacity={0.35}
            strokeWidth={1.5}
          />
          <circle cx={inspectX} cy={inspectY} r={5} fill="#2563eb" stroke="#ffffff" strokeWidth={2} />

          {series.map((pt) => (
            <rect
              key={pt.month}
              x={toX(pt.month) - plotW / (CHART_HORIZON_MONTHS * 2)}
              y={padTop}
              width={plotW / CHART_HORIZON_MONTHS}
              height={plotH}
              fill="transparent"
              style={{ cursor: 'pointer' }}
              onClick={() => setInspectMonth(pt.month)}
            />
          ))}
        </svg>
      </div>

      <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.82rem' }}>
        <span className="row" style={{ gap: '0.35rem' }}>
          <span style={{ width: 12, height: 3, background: '#0f766e', display: 'inline-block', borderRadius: 2 }} />
          {ui.legendCumulativeGp}
        </span>
        <span className="row" style={{ gap: '0.35rem' }}>
          <span style={{ width: 12, height: 0, borderTop: '2px dashed #64748b', display: 'inline-block' }} />
          {ui.legendSimpleGp}
        </span>
        <span className="row" style={{ gap: '0.35rem' }}>
          <span style={{ width: 12, height: 0, borderTop: '2px dashed #dc2626', display: 'inline-block' }} />
          {ui.legendCacThreshold}
        </span>
        <span className="row" style={{ gap: '0.35rem' }}>
          <span style={{ width: 9, height: 9, background: '#16a34a', display: 'inline-block', borderRadius: '50%' }} />
          {beMonth !== null
            ? `${ui.breakEvenCalloutPrefix} ${fmtDec(lang, beMonth, 2)} ${ui.monthsUnit}`
            : ui.noBreakEvenCallout}
        </span>
      </div>

      <label className="range">
        <span className="row">
          <span>{ui.inspectMonthLabel}</span>
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {`${ui.inspectMonthShort} ${activePoint.month}`}
          </strong>
        </span>
        <input
          type="range"
          min={0}
          max={CHART_HORIZON_MONTHS}
          step={1}
          value={inspectMonth}
          onChange={(e) => setInspectMonth(Number(e.target.value))}
          aria-label={ui.inspectMonthLabel}
        />
      </label>

      <div className="pair" style={{ gap: '0.5rem' }}>
        <div className="stat" style={{ padding: '0.6rem 0.75rem' }}>
          <span className="meta">{ui.inspectCumGp}</span>
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {fmtMoney(lang, activePoint.cumulativeGrossProfit, currency)}
          </strong>
        </div>
        <div className="stat" style={{ padding: '0.6rem 0.75rem' }}>
          <span className="meta">{ui.inspectNetCash}</span>
          <strong
            style={{
              direction: 'ltr',
              fontVariantNumeric: 'tabular-nums',
              color: activePoint.netCashVsCac >= 0 ? '#15803d' : '#b91c1c',
            }}
          >
            {fmtMoney(lang, activePoint.netCashVsCac, currency)}
          </strong>
        </div>
        <div className="stat" style={{ padding: '0.6rem 0.75rem' }}>
          <span className="meta">{ui.inspectPaybackPct}</span>
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {activePoint.paybackPct !== null ? formatPercent(lang, activePoint.paybackPct) : '—'}
          </strong>
        </div>
      </div>
    </div>
  );
}

function RetentionChart({
  lang,
  result,
  currency,
  ui,
}: {
  lang: AppProps['lang'];
  result: SaasLtvResult;
  currency: CurrencyCode;
  ui: Record<string, string>;
}) {
  const [inspectMonth, setInspectMonth] = useState<number>(12);
  const series: CohortPoint[] = result.cohortSeries;
  const activePoint = series[Math.min(CHART_HORIZON_MONTHS, Math.max(0, inspectMonth))] ?? series[0];

  const width = 760;
  const height = 270;
  const padLeft = 56;
  const padRight = 22;
  const padTop = 24;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const pctValues: number[] = [100];
  for (const pt of series) {
    pctValues.push(pt.logoSurvivalFraction * 100, pt.nrrFraction * 100);
  }
  const rawMax = Math.max(...pctValues, 100);
  const maxPct = Math.ceil(rawMax / 20) * 20;
  const minPct = 0;
  const rangePct = Math.max(maxPct - minPct, 20);

  const toX = (m: number) => padLeft + (m / CHART_HORIZON_MONTHS) * plotW;
  const toY = (pct: number) => padTop + ((maxPct - pct) / rangePct) * plotH;

  const logoLine = series
    .map(
      (pt, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${toX(pt.month).toFixed(1)} ${toY(pt.logoSurvivalFraction * 100).toFixed(1)}`,
    )
    .join(' ');
  const nrrLine = series
    .map(
      (pt, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${toX(pt.month).toFixed(1)} ${toY(pt.nrrFraction * 100).toFixed(1)}`,
    )
    .join(' ');

  const yTicks: number[] = [];
  const stepCount = 4;
  for (let i = 0; i <= stepCount; i++) {
    yTicks.push(minPct + (rangePct * i) / stepCount);
  }
  const xTicks: number[] = [0, 6, 12, 18, 24, 30, 36];

  const m12 = series[12];
  const m12X = toX(12);
  const inspectX = toX(activePoint.month);
  const inspectLogoY = toY(activePoint.logoSurvivalFraction * 100);
  const inspectNrrY = toY(activePoint.nrrFraction * 100);

  return (
    <div className="stack" style={{ gap: '0.75rem' }}>
      <div style={{ width: '100%', overflow: 'hidden' }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          role="img"
          aria-label={ui.retentionChartAria}
          style={{
            display: 'block',
            maxWidth: '100%',
            height: 'auto',
            direction: 'ltr',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {yTicks.map((tick, idx) => {
            const y = toY(tick);
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  x2={width - padRight}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={0.12}
                  strokeDasharray="3 4"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="currentColor"
                  fillOpacity={0.7}
                  style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                >
                  {formatPercent(lang, tick / 100)}
                </text>
              </g>
            );
          })}

          {xTicks.map((m) => {
            const x = toX(m);
            return (
              <g key={m}>
                <line
                  x1={x}
                  x2={x}
                  y1={padTop}
                  y2={height - padBottom}
                  stroke="currentColor"
                  strokeOpacity={0.07}
                />
                <text
                  x={x}
                  y={height - padBottom + 18}
                  textAnchor="middle"
                  fontSize="11"
                  fill="currentColor"
                  fillOpacity={0.72}
                  style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                >
                  {`${ui.axisMonthPrefix}${m}`}
                </text>
              </g>
            );
          })}

          <line
            x1={padLeft}
            x2={width - padRight}
            y1={toY(100)}
            y2={toY(100)}
            stroke="#64748b"
            strokeWidth={1.5}
            strokeDasharray="6 4"
            strokeOpacity={0.7}
          />

          <line
            x1={m12X}
            x2={m12X}
            y1={padTop}
            y2={height - padBottom}
            stroke="#7c3aed"
            strokeWidth={1.5}
            strokeDasharray="3 3"
            strokeOpacity={0.55}
          />
          <text
            x={m12X + 5}
            y={padTop + 12}
            fontSize="10.5"
            fontWeight="700"
            fill="#7c3aed"
            style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
          >
            {ui.month12Marker}
          </text>

          <path d={logoLine} fill="none" stroke="#ea580c" strokeWidth={2.4} strokeLinejoin="round" />
          <path d={nrrLine} fill="none" stroke="#2563eb" strokeWidth={2.8} strokeLinejoin="round" />

          {m12 && (
            <g>
              <circle
                cx={m12X}
                cy={toY(m12.logoSurvivalFraction * 100)}
                r={4.5}
                fill="#ea580c"
                stroke="#ffffff"
                strokeWidth={1.5}
              />
              <circle
                cx={m12X}
                cy={toY(m12.nrrFraction * 100)}
                r={5}
                fill="#2563eb"
                stroke="#ffffff"
                strokeWidth={1.5}
              />
            </g>
          )}

          <line
            x1={inspectX}
            x2={inspectX}
            y1={padTop}
            y2={height - padBottom}
            stroke="#0f766e"
            strokeOpacity={0.35}
            strokeWidth={1.5}
          />
          <circle cx={inspectX} cy={inspectLogoY} r={5} fill="#ea580c" stroke="#ffffff" strokeWidth={2} />
          <circle cx={inspectX} cy={inspectNrrY} r={5.5} fill="#2563eb" stroke="#ffffff" strokeWidth={2} />

          {series.map((pt) => (
            <rect
              key={pt.month}
              x={toX(pt.month) - plotW / (CHART_HORIZON_MONTHS * 2)}
              y={padTop}
              width={plotW / CHART_HORIZON_MONTHS}
              height={plotH}
              fill="transparent"
              style={{ cursor: 'pointer' }}
              onClick={() => setInspectMonth(pt.month)}
            />
          ))}
        </svg>
      </div>

      <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.82rem' }}>
        <span className="row" style={{ gap: '0.35rem' }}>
          <span style={{ width: 12, height: 3, background: '#2563eb', display: 'inline-block', borderRadius: 2 }} />
          {ui.legendNrrCurve}
        </span>
        <span className="row" style={{ gap: '0.35rem' }}>
          <span style={{ width: 12, height: 3, background: '#ea580c', display: 'inline-block', borderRadius: 2 }} />
          {ui.legendLogoSurvival}
        </span>
        <span className="row" style={{ gap: '0.35rem' }}>
          <span style={{ width: 12, height: 0, borderTop: '2px dashed #64748b', display: 'inline-block' }} />
          {ui.legendBaseline100}
        </span>
      </div>

      <label className="range">
        <span className="row">
          <span>{ui.inspectMonthLabel}</span>
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {`${ui.inspectMonthShort} ${activePoint.month}`}
          </strong>
        </span>
        <input
          type="range"
          min={0}
          max={CHART_HORIZON_MONTHS}
          step={1}
          value={inspectMonth}
          onChange={(e) => setInspectMonth(Number(e.target.value))}
          aria-label={ui.inspectMonthLabel}
        />
      </label>

      <div className="pair" style={{ gap: '0.5rem' }}>
        <div className="stat" style={{ padding: '0.6rem 0.75rem' }}>
          <span className="meta">{ui.inspectLogoSurvival}</span>
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', color: '#c2410c' }}>
            {fmtPctPrecise(lang, activePoint.logoSurvivalFraction, 1)}
          </strong>
        </div>
        <div className="stat" style={{ padding: '0.6rem 0.75rem' }}>
          <span className="meta">{ui.inspectNrrValue}</span>
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', color: '#1d4ed8' }}>
            {fmtPctPrecise(lang, activePoint.nrrFraction, 1)}
          </strong>
        </div>
        <div className="stat" style={{ padding: '0.6rem 0.75rem' }}>
          <span className="meta">{ui.inspectMonthlyGp}</span>
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {fmtMoney(lang, activePoint.monthlyGrossProfit, currency)}
          </strong>
        </div>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const formId = useId();

  const [preset, setPreset] = useState<PresetId>(DEFAULT_PRESET);
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [spendPeriod, setSpendPeriod] = useState<SpendPeriod>(DEFAULT_INPUT.spendPeriod);
  const [cacMode, setCacMode] = useState<CacMode>(DEFAULT_INPUT.cacMode);
  const [ltvBasis, setLtvBasis] = useState<LtvBasis>(DEFAULT_INPUT.ltvBasis);
  const [enableMagicNumber, setEnableMagicNumber] = useState<boolean>(DEFAULT_INPUT.enableMagicNumber);
  const [form, setForm] = useState<FormState>(() => inputToForm(DEFAULT_INPUT));

  const applyPreset = (id: PresetId) => {
    const p = PRESETS[id];
    setPreset(id);
    setSpendPeriod(p.spendPeriod);
    setCacMode(p.cacMode);
    setLtvBasis(p.ltvBasis);
    setEnableMagicNumber(p.enableMagicNumber);
    setForm(inputToForm(p));
  };

  const updateField = (key: NumericKey, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const parsedInput: SaasLtvInput = useMemo(
    () => ({
      arpu: parseFinite(form.arpu),
      grossMarginPct: parseFinite(form.grossMarginPct),
      monthlyLogoChurnPct: parseFinite(form.monthlyLogoChurnPct),
      monthlyExpansionPct: parseFinite(form.monthlyExpansionPct),
      spendPeriod,
      smSpend: parseFinite(form.smSpend),
      newCustomers: parseFinite(form.newCustomers),
      cacMode,
      directCac: parseFinite(form.directCac),
      ltvBasis,
      lifetimeCapMonths: parseFinite(form.lifetimeCapMonths),
      annualDiscountRatePct: parseFinite(form.annualDiscountRatePct),
      enableMagicNumber,
      periodNetNewArr: parseFinite(form.periodNetNewArr),
      priorPeriodSmSpend: parseFinite(form.priorPeriodSmSpend),
    }),
    [form, spendPeriod, cacMode, ltvBasis, enableMagicNumber],
  );

  const errors = useMemo(() => validateInput(parsedInput), [parsedInput]);
  const result = useMemo(
    () => (errors.length === 0 ? calculateSaasLtv(parsedInput) : null),
    [errors, parsedInput],
  );

  const reportLabels: ReportLabels = useMemo(
    () => ({
      title: ui.reportTitle,
      sectionAssumptions: ui.reportSectionAssumptions,
      sectionKpis: ui.reportSectionKpis,
      sectionCohort: ui.reportSectionCohort,
      sectionSensitivity: ui.reportSectionSensitivity,
      presetName: `${ui.reportPresetPrefix}: ${ui[PRESET_LABEL_KEYS[preset]]}`,
      currency: ui.reportCurrency,
      arpu: ui.arpuLabel,
      grossMargin: ui.grossMarginPctLabel,
      monthlyLogoChurn: ui.monthlyLogoChurnPctLabel,
      monthlyExpansion: ui.monthlyExpansionPctLabel,
      cac: cacMode === 'blended' ? ui.kpiCac : ui.kpiCacDirect,
      ltvBasis: ui.ltvBasisLabel,
      ltvBasisLabel: ltvBasis === 'classic' ? ui.ltvBasisClassic : ui.ltvBasisCapped,
      classicLtv: ui.kpiClassicSub,
      cappedLtv: ui.kpiCappedSub,
      ltvCacRatio: ui.kpiLtvCacRatio,
      gradeLabel: result ? gradeLabel(result.ltvCacGrade, ui) : '',
      simplePayback: ui.kpiSimplePaybackSub,
      cohortPayback: ui.kpiCohortPaybackSub,
      nrr12: ui.kpiNrr12,
      avgLifetime: ui.colLifetime,
      year1NetCash: ui.kpiYear1NetCash,
      year1NetCashTotal: ui.kpiYear1CohortTotal,
      magicNumber: ui.kpiMagicNumber,
      magicNumberGrade: result ? magicLabel(result.magicNumberGrade, ui) : '',
      month: ui.inspectMonthShort,
      logoSurvival: ui.legendLogoSurvival,
      nrrPct: ui.legendNrrCurve,
      monthlyGp: ui.inspectMonthlyGp,
      cumulativeGp: ui.legendCumulativeGp,
      netCashVsCac: ui.inspectNetCash,
      churnRate: ui.colChurn,
      unlimited: ui.unlimited,
      unrecovered: ui.paybackUnrecovered,
      monthsUnit: ui.monthsUnit,
    }),
    [ui, preset, cacMode, ltvBasis, result],
  );

  const summaryText = useMemo(
    () => (result ? buildSummaryText(parsedInput, result, currency, reportLabels) : ''),
    [parsedInput, result, currency, reportLabels],
  );

  const csvText = useMemo(
    () => (result ? buildCsvReport(parsedInput, result, currency, reportLabels) : ''),
    [parsedInput, result, currency, reportLabels],
  );

  const ltvColors = gradeBadgeColor(result?.ltvCacGrade ?? null);
  const pbColors = paybackBadgeColor(result?.paybackGrade ?? 'efficient');
  const magicColors = magicBadgeColor(result?.magicNumberGrade ?? null);

  return (
    <div className="stack" dir={dir} style={{ gap: '1.25rem' }}>
      {/* Stage presets & currency bar */}
      <div className="panel stack" style={{ gap: '0.85rem' }}>
        <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div className="row" style={{ gap: '0.45rem' }}>
            <IconSparkles size={18} aria-hidden />
            <strong>{ui.presetSectionLabel}</strong>
          </div>
          <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
            <label className="row" style={{ gap: '0.4rem', fontSize: '0.9rem' }}>
              <span className="meta">{ui.currencyLabel}</span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                aria-label={ui.currencyLabel}
                style={{ width: 'auto', minWidth: '5.5rem' }}
              >
                {CURRENCY_ORDER.map((code) => (
                  <option key={code} value={code}>
                    {`${code} (${CURRENCIES[code].symbol})`}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="btn"
              onClick={() => applyPreset(preset)}
            >
              <IconRefresh size={16} aria-hidden />
              {ui.resetPreset}
            </button>
          </div>
        </div>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {PRESET_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              className={preset === id ? 'btn primary' : 'btn'}
              aria-pressed={preset === id}
              onClick={() => applyPreset(id)}
            >
              {ui[PRESET_LABEL_KEYS[id]]}
            </button>
          ))}
        </div>
      </div>

      {/* Main split: Inputs vs Investor KPIs */}
      <div className="split">
        {/* Left: Inputs panel */}
        <section className="panel stack" style={{ gap: '1rem' }}>
          <div className="row" style={{ gap: '0.45rem' }}>
            <IconAdjustments size={19} aria-hidden />
            <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{ui.inputsHeading}</h2>
          </div>

          {/* Group 1: Revenue, margin & retention */}
          <div className="stack" style={{ gap: '0.65rem' }}>
            <strong className="meta">{ui.groupRevenue}</strong>
            <div className="pair">
              <label htmlFor={`${formId}-arpu`}>
                {ui.arpuLabel}
                <input
                  id={`${formId}-arpu`}
                  type="number"
                  min={0.01}
                  step="any"
                  value={form.arpu}
                  onChange={(e) => updateField('arpu', e.target.value)}
                />
              </label>
              <label htmlFor={`${formId}-gm`}>
                {ui.grossMarginPctLabel}
                <input
                  id={`${formId}-gm`}
                  type="number"
                  min={0.1}
                  max={100}
                  step="0.5"
                  value={form.grossMarginPct}
                  onChange={(e) => updateField('grossMarginPct', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label htmlFor={`${formId}-churn`}>
                {ui.monthlyLogoChurnPctLabel}
                <input
                  id={`${formId}-churn`}
                  type="number"
                  min={0}
                  max={50}
                  step="0.1"
                  value={form.monthlyLogoChurnPct}
                  onChange={(e) => updateField('monthlyLogoChurnPct', e.target.value)}
                />
                {result && (
                  <span className="meta" style={{ fontSize: '0.78rem' }}>
                    {`${ui.impliedLifetimeHint} `}
                    <span style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {result.avgLifetimeMonths === null
                        ? ui.unlimited
                        : `${fmtDec(lang, result.avgLifetimeMonths, 1)} ${ui.monthsUnit}`}
                    </span>
                    {` · ${ui.impliedAnnualChurnHint} `}
                    <span style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtPctPrecise(lang, result.annualizedLogoChurnFraction, 1)}
                    </span>
                  </span>
                )}
              </label>
              <label htmlFor={`${formId}-exp`}>
                {ui.monthlyExpansionPctLabel}
                <input
                  id={`${formId}-exp`}
                  type="number"
                  min={0}
                  max={50}
                  step="0.1"
                  value={form.monthlyExpansionPct}
                  onChange={(e) => updateField('monthlyExpansionPct', e.target.value)}
                />
                {result && (
                  <span className="meta" style={{ fontSize: '0.78rem' }}>
                    {`${ui.netRetentionHint} `}
                    <span style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtPctPrecise(lang, result.monthlyRetentionFactor, 2)}
                    </span>
                  </span>
                )}
              </label>
            </div>
          </div>

          {/* Group 2: Acquisition cost (CAC) */}
          <div className="stack" style={{ gap: '0.65rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border, rgba(148,163,184,0.28))' }}>
            <strong className="meta">{ui.groupAcquisition}</strong>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className={cacMode === 'blended' ? 'btn primary' : 'btn'}
                aria-pressed={cacMode === 'blended'}
                onClick={() => setCacMode('blended')}
              >
                {ui.cacModeBlended}
              </button>
              <button
                type="button"
                className={cacMode === 'direct' ? 'btn primary' : 'btn'}
                aria-pressed={cacMode === 'direct'}
                onClick={() => setCacMode('direct')}
              >
                {ui.cacModeDirect}
              </button>
            </div>

            {cacMode === 'blended' ? (
              <div className="stack" style={{ gap: '0.65rem' }}>
                <label htmlFor={`${formId}-period`}>
                  {ui.spendPeriodLabel}
                  <select
                    id={`${formId}-period`}
                    value={spendPeriod}
                    onChange={(e) => setSpendPeriod(e.target.value as SpendPeriod)}
                  >
                    <option value="monthly">{ui.periodMonthly}</option>
                    <option value="quarterly">{ui.periodQuarterly}</option>
                  </select>
                </label>
                <div className="pair">
                  <label htmlFor={`${formId}-sm`}>
                    {ui.smSpendLabel}
                    <input
                      id={`${formId}-sm`}
                      type="number"
                      min={0}
                      step="any"
                      value={form.smSpend}
                      onChange={(e) => updateField('smSpend', e.target.value)}
                    />
                  </label>
                  <label htmlFor={`${formId}-customers`}>
                    {ui.newCustomersLabel}
                    <input
                      id={`${formId}-customers`}
                      type="number"
                      min={1}
                      step="any"
                      value={form.newCustomers}
                      onChange={(e) => updateField('newCustomers', e.target.value)}
                    />
                  </label>
                </div>
                {result && (
                  <div className="meta" style={{ fontSize: '0.84rem' }}>
                    {`${ui.computedBlendedCacHint} `}
                    <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtMoney(lang, result.cac, currency)}
                    </strong>
                  </div>
                )}
              </div>
            ) : (
              <label htmlFor={`${formId}-direct-cac`}>
                {ui.directCacLabel}
                <input
                  id={`${formId}-direct-cac`}
                  type="number"
                  min={0}
                  step="any"
                  value={form.directCac}
                  onChange={(e) => updateField('directCac', e.target.value)}
                />
              </label>
            )}
          </div>

          {/* Group 3: LTV model */}
          <div className="stack" style={{ gap: '0.65rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border, rgba(148,163,184,0.28))' }}>
            <strong className="meta">{ui.groupLtvModel}</strong>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className={ltvBasis === 'classic' ? 'btn primary' : 'btn'}
                aria-pressed={ltvBasis === 'classic'}
                onClick={() => setLtvBasis('classic')}
              >
                {ui.ltvBasisClassic}
              </button>
              <button
                type="button"
                className={ltvBasis === 'capped' ? 'btn primary' : 'btn'}
                aria-pressed={ltvBasis === 'capped'}
                onClick={() => setLtvBasis('capped')}
              >
                {ui.ltvBasisCapped}
              </button>
            </div>
            <div className="pair">
              <label htmlFor={`${formId}-cap`}>
                {ui.lifetimeCapMonthsLabel}
                <input
                  id={`${formId}-cap`}
                  type="number"
                  min={1}
                  max={120}
                  step={1}
                  value={form.lifetimeCapMonths}
                  onChange={(e) => updateField('lifetimeCapMonths', e.target.value)}
                />
              </label>
              <label htmlFor={`${formId}-disc`}>
                {ui.annualDiscountRatePctLabel}
                <input
                  id={`${formId}-disc`}
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={form.annualDiscountRatePct}
                  onChange={(e) => updateField('annualDiscountRatePct', e.target.value)}
                />
              </label>
            </div>
          </div>

          {/* Group 4: Magic Number */}
          <div className="stack" style={{ gap: '0.65rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border, rgba(148,163,184,0.28))' }}>
            <label className="row" style={{ gap: '0.5rem', cursor: 'pointer', justifyContent: 'flex-start' }}>
              <input
                type="checkbox"
                checked={enableMagicNumber}
                onChange={(e) => setEnableMagicNumber(e.target.checked)}
                style={{ width: 'auto' }}
              />
              <strong>{ui.enableMagicNumberLabel}</strong>
            </label>
            {enableMagicNumber && (
              <div className="stack" style={{ gap: '0.55rem' }}>
                <div className="pair">
                  <label htmlFor={`${formId}-net-arr`}>
                    {ui.periodNetNewArrLabel}
                    <input
                      id={`${formId}-net-arr`}
                      type="number"
                      step="any"
                      value={form.periodNetNewArr}
                      onChange={(e) => updateField('periodNetNewArr', e.target.value)}
                    />
                  </label>
                  <label htmlFor={`${formId}-prior-sm`}>
                    {ui.priorPeriodSmSpendLabel}
                    <input
                      id={`${formId}-prior-sm`}
                      type="number"
                      min={1}
                      step="any"
                      value={form.priorPeriodSmSpend}
                      onChange={(e) => updateField('priorPeriodSmSpend', e.target.value)}
                    />
                  </label>
                </div>
                {result && (
                  <p className="meta" style={{ margin: 0, fontSize: '0.78rem' }}>
                    {`${ui.grossNewArrHint} `}
                    <span style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtMoney(lang, result.grossNewArrForPeriod, currency)}
                    </span>
                    {` · ${ui.magicNumberFormulaNote}`}
                  </p>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Right: KPIs & warnings */}
        <section className="panel stack" style={{ gap: '0.9rem' }}>
          <div className="row" style={{ gap: '0.45rem' }}>
            <IconCalculator size={19} aria-hidden />
            <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{ui.resultsHeading}</h2>
          </div>

          {errors.length > 0 && (
            <div
              role="alert"
              className="stack"
              style={{
                gap: '0.35rem',
                padding: '0.85rem',
                borderRadius: '0.6rem',
                background: 'rgba(220, 38, 38, 0.09)',
                border: '1px solid rgba(220, 38, 38, 0.35)',
              }}
            >
              <div className="row" style={{ gap: '0.4rem', color: '#b91c1c' }}>
                <IconAlertTriangle size={18} aria-hidden />
                <strong>{ui.validationHeading}</strong>
              </div>
              <ul style={{ margin: 0, paddingInlineStart: '1.2rem', fontSize: '0.88rem' }}>
                {errors.map((errKey) => (
                  <li key={errKey}>{ui[errKey]}</li>
                ))}
              </ul>
            </div>
          )}

          {result && (
            <div className="stack" style={{ gap: '0.85rem' }}>
              {/* Primary LTV:CAC hero banner */}
              <div
                className="stat"
                style={{
                  background: ltvColors.bg,
                  border: `1px solid ${ltvColors.border}`,
                  padding: '0.95rem 1rem',
                }}
              >
                <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <span className="meta" style={{ fontWeight: 600 }}>{ui.kpiLtvCacRatio}</span>
                  <span
                    className="row"
                    style={{
                      gap: '0.3rem',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: ltvColors.fg,
                    }}
                  >
                    <IconCircleCheck size={15} aria-hidden />
                    {gradeLabel(result.ltvCacGrade, ui)}
                  </span>
                </div>
                <strong
                  style={{
                    fontSize: '2rem',
                    lineHeight: 1.15,
                    color: ltvColors.fg,
                    direction: 'ltr',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {result.primaryLtvCac === null
                    ? ui.unlimited
                    : `${fmtDec(lang, result.primaryLtvCac, 2)}×`}
                </strong>
                <span className="meta" style={{ fontSize: '0.8rem' }}>
                  {ltvBasis === 'classic'
                    ? `${ui.ltvBasisClassic} · ${ui.kpiCappedSub}: ${result.cappedExpansionLtvCac === null ? '—' : `${fmtDec(lang, result.cappedExpansionLtvCac, 2)}×`}`
                    : `${ui.ltvBasisCapped} (${parsedInput.lifetimeCapMonths} ${ui.monthsUnit}) · ${ui.kpiClassicSub}: ${result.classicLtvCac === null ? ui.unlimited : `${fmtDec(lang, result.classicLtvCac, 2)}×`}`}
                </span>
              </div>

              {parsedInput.monthlyLogoChurnPct === 0 && (
                <div
                  className="row"
                  style={{
                    gap: '0.5rem',
                    padding: '0.7rem 0.85rem',
                    borderRadius: '0.5rem',
                    background: 'rgba(217, 119, 6, 0.1)',
                    border: '1px solid rgba(217, 119, 6, 0.35)',
                    fontSize: '0.85rem',
                    alignItems: 'flex-start',
                  }}
                >
                  <IconInfoCircle size={18} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{ui.zeroChurnWarning}</span>
                </div>
              )}

              {parsedInput.monthlyLogoChurnPct > 0 && result.nrr12Fraction > 1 && (
                <div
                  className="row"
                  style={{
                    gap: '0.5rem',
                    padding: '0.7rem 0.85rem',
                    borderRadius: '0.5rem',
                    background: 'rgba(37, 99, 235, 0.08)',
                    border: '1px solid rgba(37, 99, 235, 0.3)',
                    fontSize: '0.85rem',
                    alignItems: 'flex-start',
                  }}
                >
                  <IconInfoCircle size={18} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{ui.expansionWarning}</span>
                </div>
              )}

              {/* KPI grid */}
              <div className="pair" style={{ gap: '0.65rem' }}>
                <div className="stat">
                  <span className="meta">{ui.kpiPrimaryLtv}</span>
                  <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {result.primaryLtv === null ? ui.unlimited : fmtMoney(lang, result.primaryLtv, currency)}
                  </strong>
                  <span className="meta" style={{ fontSize: '0.78rem' }}>
                    {ltvBasis === 'classic'
                      ? `${ui.kpiCappedSub}: ${fmtMoney(lang, result.cappedExpansionLtv, currency)}`
                      : `${ui.kpiCappedLogoSub}: ${fmtMoney(lang, result.cappedLogoLtv, currency)}`}
                  </span>
                </div>

                <div className="stat">
                  <span className="meta">{cacMode === 'blended' ? ui.kpiCac : ui.kpiCacDirect}</span>
                  <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {fmtMoney(lang, result.cac, currency)}
                  </strong>
                  <span className="meta" style={{ fontSize: '0.78rem' }}>
                    {`${ui.kpiMonthlyGpSub}: ${fmtMoney(lang, result.monthlyGrossProfit, currency)}`}
                  </span>
                </div>

                <div className="stat">
                  <div className="row" style={{ justifyContent: 'space-between', gap: '0.35rem', flexWrap: 'wrap' }}>
                    <span className="meta">{ui.kpiPayback}</span>
                    <span style={{ fontSize: '0.74rem', fontWeight: 700, color: pbColors.fg }}>
                      {paybackLabel(result.paybackGrade, ui)}
                    </span>
                  </div>
                  <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', color: pbColors.fg }}>
                    {result.simplePaybackMonths === null
                      ? ui.paybackUnrecovered
                      : `${fmtDec(lang, result.simplePaybackMonths, 1)} ${ui.monthsUnit}`}
                  </strong>
                  <span className="meta" style={{ fontSize: '0.78rem' }}>
                    {`${ui.kpiCohortPaybackSub}: `}
                    {result.cohortPaybackMonths === null
                      ? ui.paybackUnrecovered
                      : `${fmtDec(lang, result.cohortPaybackMonths, 2)} ${ui.monthsUnit}`}
                  </span>
                </div>

                <div className="stat">
                  <span className="meta">{ui.kpiNrr12}</span>
                  <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {fmtPctPrecise(lang, result.nrr12Fraction, 1)}
                  </strong>
                  <span className="meta" style={{ fontSize: '0.78rem' }}>
                    {`${ui.kpiLogoSurvivalSub}: ${fmtPctPrecise(lang, result.cohortSeries[12]?.logoSurvivalFraction ?? 0, 1)}`}
                  </span>
                </div>

                <div className="stat">
                  <span className="meta">{ui.kpiYear1NetCash}</span>
                  <strong
                    style={{
                      direction: 'ltr',
                      fontVariantNumeric: 'tabular-nums',
                      color: result.firstYearNetCashPerCustomer >= 0 ? '#15803d' : '#b91c1c',
                    }}
                  >
                    {fmtMoney(lang, result.firstYearNetCashPerCustomer, currency)}
                  </strong>
                  <span className="meta" style={{ fontSize: '0.78rem' }}>
                    {cacMode === 'blended'
                      ? `${ui.kpiYear1CohortTotal}: ${fmtMoney(lang, result.firstYearNetCashTotalCohort, currency)}`
                      : `${ui.kpiYear1GpSub}: ${fmtMoney(lang, result.year1GrossProfitPerCustomer, currency)}`}
                  </span>
                </div>

                {enableMagicNumber && result.magicNumber !== null && (
                  <div className="stat">
                    <div className="row" style={{ justifyContent: 'space-between', gap: '0.35rem', flexWrap: 'wrap' }}>
                      <span className="meta">{ui.kpiMagicNumber}</span>
                      <span style={{ fontSize: '0.74rem', fontWeight: 700, color: magicColors.fg }}>
                        {magicLabel(result.magicNumberGrade, ui)}
                      </span>
                    </div>
                    <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', color: magicColors.fg }}>
                      {fmtDec(lang, result.magicNumber, 2)}
                    </strong>
                    <span className="meta" style={{ fontSize: '0.78rem' }}>
                      {`${fmtMoneyCompact(lang, parsedInput.periodNetNewArr, currency)} ÷ ${fmtMoneyCompact(lang, parsedInput.priorPeriodSmSpend, currency)}`}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Charts */}
      {result && (
        <div className="split">
          <section className="panel stack" style={{ gap: '0.65rem' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.paybackChartHeading}</h2>
              <p className="meta" style={{ margin: '0.2rem 0 0', fontSize: '0.84rem' }}>
                {ui.paybackChartSub}
              </p>
            </div>
            <PaybackChart lang={lang} result={result} currency={currency} ui={ui} />
          </section>

          <section className="panel stack" style={{ gap: '0.65rem' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.retentionChartHeading}</h2>
              <p className="meta" style={{ margin: '0.2rem 0 0', fontSize: '0.84rem' }}>
                {ui.retentionChartSub}
              </p>
            </div>
            <RetentionChart lang={lang} result={result} currency={currency} ui={ui} />
          </section>
        </div>
      )}

      {/* Churn sensitivity matrix */}
      {result && (
        <section className="panel stack" style={{ gap: '0.75rem' }}>
          <div className="row" style={{ gap: '0.45rem' }}>
            <IconTable size={19} aria-hidden />
            <div>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.sensitivityHeading}</h2>
              <p className="meta" style={{ margin: '0.15rem 0 0', fontSize: '0.84rem' }}>
                {ui.sensitivitySub}
              </p>
            </div>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colChurn}</th>
                  <th>{ui.colLifetime}</th>
                  <th>{ui.colNrr12}</th>
                  <th>{ui.colClassicLtv}</th>
                  <th>{ui.colClassicRatio}</th>
                  <th>{ui.colCappedLtv}</th>
                  <th>{ui.colCappedRatio}</th>
                  <th>{ui.colCohortPayback}</th>
                  <th>{ui.colStatus}</th>
                </tr>
              </thead>
              <tbody>
                {result.sensitivity.map((row: SensitivityRow) => {
                  const rowColor = gradeBadgeColor(row.activeGrade);
                  return (
                    <tr
                      key={row.churnPct}
                      style={
                        row.isCurrent
                          ? { background: 'rgba(37, 99, 235, 0.08)', fontWeight: 600 }
                          : undefined
                      }
                    >
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {`${fmtDec(lang, row.churnPct, 1)}%`}
                        {row.isCurrent && (
                          <span
                            style={{
                              marginInlineStart: '0.4rem',
                              fontSize: '0.72rem',
                              padding: '0.1rem 0.35rem',
                              borderRadius: '0.3rem',
                              background: 'rgba(37, 99, 235, 0.16)',
                              color: '#1d4ed8',
                            }}
                          >
                            {ui.currentRowBadge}
                          </span>
                        )}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {`${fmtDec(lang, row.avgLifetimeMonths, 1)} ${ui.monthsUnit}`}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtPctPrecise(lang, row.nrr12Fraction, 1)}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtMoneyCompact(lang, row.classicLtv, currency)}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {row.classicLtvCac === null ? '—' : `${fmtDec(lang, row.classicLtvCac, 2)}×`}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtMoneyCompact(lang, row.cappedLtv, currency)}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {row.cappedLtvCac === null ? '—' : `${fmtDec(lang, row.cappedLtvCac, 2)}×`}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {row.cohortPaybackMonths === null
                          ? '—'
                          : `${fmtDec(lang, row.cohortPaybackMonths, 1)} ${ui.monthsUnit}`}
                      </td>
                      <td>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '0.18rem 0.45rem',
                            borderRadius: '0.35rem',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                            background: rowColor.bg,
                            color: rowColor.fg,
                            border: `1px solid ${rowColor.border}`,
                          }}
                        >
                          {gradeLabel(row.activeGrade, ui)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Investor summary & CSV export */}
      {result && (
        <section className="panel stack" style={{ gap: '0.75rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.exportHeading}</h2>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <Copy text={summaryText} common={common}>
              {ui.copySummaryBtn}
            </Copy>
            <Download
              common={common}
              text={csvText}
              name="saas-ltv-cac-report.csv"
              type="text/csv"
            />
          </div>
          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta" style={{ fontSize: '0.84rem' }}>{ui.summaryPreviewLabel}</span>
            <pre
              className="output"
              dir="ltr"
              style={{
                margin: 0,
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
                fontSize: '0.84rem',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {summaryText}
            </pre>
          </div>
        </section>
      )}
    </div>
  );
}
