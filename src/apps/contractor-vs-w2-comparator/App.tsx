import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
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
  BOUNDS,
  buildCsvReport,
  buildSummaryText,
  compareOffers,
  DEFAULT_INPUT,
  PRESET_ORDER,
  PRESETS,
  recommendedBillableWeeks,
  validateInput,
  type ComparatorInput,
  type ComparisonResult,
  type ContractorInput,
  type PresetId,
  type TaxSettings,
  type W2Input,
} from './offerCompare';

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  'software-engineer': 'presetSoftwareEngineer',
  designer: 'presetDesigner',
  'staff-consultant': 'presetStaffConsultant',
};

const COLOR_W2 = '#2563eb';
const COLOR_1099 = '#059669';
const COLOR_TAX = '#dc2626';
const COLOR_BREAKEVEN = '#d97706';

function fmtUsd(lang: AppProps['lang'], value: number, digits = 0): string {
  return formatNumber(lang, value, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtUsdSigned(lang: AppProps['lang'], value: number, digits = 0): string {
  const formatted = fmtUsd(lang, Math.abs(value), digits);
  if (value > 0.005) return `+${formatted}`;
  if (value < -0.005) return `−${formatted}`;
  return fmtUsd(lang, 0, digits);
}

function fmtUsdCompact(lang: AppProps['lang'], value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '−' : '';
  if (abs >= 1_000_000) {
    return `${sign}$${formatNumber(lang, abs / 1_000_000, { maximumFractionDigits: abs >= 10_000_000 ? 0 : 2 })}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${formatNumber(lang, abs / 1_000, { maximumFractionDigits: abs >= 100_000 ? 0 : 1 })}k`;
  }
  return fmtUsd(lang, value, 0);
}

function fmtNum(lang: AppProps['lang'], value: number, digits = 0): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function parseFinite(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

type FormStrings = {
  baseSalary: string;
  annualBonus: string;
  employerMatchPct: string;
  employerHealthValue: string;
  ptoDays: string;
  paidHolidays: string;
  annualPerks: string;
  hourlyRate: string;
  billableHoursPerWeek: string;
  billableWeeksPerYear: string;
  businessExpenses: string;
  healthInsurancePremium: string;
  solo401kContribution: string;
  federalTaxRatePct: string;
  stateTaxRatePct: string;
  ssWageBase: string;
};

function toFormStrings(input: ComparatorInput): FormStrings {
  return {
    baseSalary: String(input.w2.baseSalary),
    annualBonus: String(input.w2.annualBonus),
    employerMatchPct: String(input.w2.employerMatchPct),
    employerHealthValue: String(input.w2.employerHealthValue),
    ptoDays: String(input.w2.ptoDays),
    paidHolidays: String(input.w2.paidHolidays),
    annualPerks: String(input.w2.annualPerks),
    hourlyRate: String(input.contractor.hourlyRate),
    billableHoursPerWeek: String(input.contractor.billableHoursPerWeek),
    billableWeeksPerYear: String(input.contractor.billableWeeksPerYear),
    businessExpenses: String(input.contractor.businessExpenses),
    healthInsurancePremium: String(input.contractor.healthInsurancePremium),
    solo401kContribution: String(input.contractor.solo401kContribution),
    federalTaxRatePct: String(input.tax.federalTaxRatePct),
    stateTaxRatePct: String(input.tax.stateTaxRatePct),
    ssWageBase: String(input.tax.ssWageBase),
  };
}

function WaterfallComparisonSvg({
  lang,
  result,
  ui,
}: {
  lang: AppProps['lang'];
  result: ComparisonResult;
  ui: Record<string, string>;
}) {
  const width = 620;
  const height = 270;
  const padLeft = 62;
  const padRight = 18;
  const padTop = 34;
  const padBottom = 46;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const categories: Array<{ key: string; label: string; w2Val: number; cVal: number }> = [
    {
      key: 'gross',
      label: ui.wfLabelGross,
      w2Val: result.w2.cashGross,
      cVal: result.contractor.grossRevenue,
    },
    {
      key: 'taxes',
      label: ui.wfLabelTaxes,
      w2Val: result.w2.totalTax,
      cVal: result.contractor.totalTax,
    },
    {
      key: 'costs',
      label: ui.wfLabelCosts,
      w2Val: result.w2.outOfPocketCosts,
      cVal: result.contractor.outOfPocketCosts,
    },
    {
      key: 'benefits',
      label: ui.wfLabelBenefits,
      w2Val: result.w2.employerMatchValue + result.w2.annualPerks,
      cVal: result.contractor.solo401kContribution,
    },
    {
      key: 'net',
      label: ui.wfLabelNet,
      w2Val: Math.max(0, result.w2.trueNetWealth),
      cVal: Math.max(0, result.contractor.trueNetWealth),
    },
  ];

  const allVals: number[] = categories.flatMap((cat) => [cat.w2Val, cat.cVal]);
  const maxVal = Math.max(1_000, allVals.reduce((acc, v) => (v > acc ? v : acc), 0));
  const niceMax = Math.ceil(maxVal / 10_000) * 10_000;

  const yScale = (v: number) =>
    padTop + innerH - (Math.max(0, Math.min(niceMax, v)) / niceMax) * innerH;

  const groupW = innerW / categories.length;
  const barW = Math.min(34, groupW * 0.34);
  const gap = Math.min(8, groupW * 0.06);
  const ticks: number[] = [0, 0.25, 0.5, 0.75, 1];

  return (
    <svg
      role="img"
      aria-label={ui.waterfallSvgAria}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        overflow: 'visible',
        direction: 'ltr',
      }}
    >
      {ticks.map((t) => {
        const y = yScale(niceMax * t);
        return (
          <g key={t}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={y}
              y2={y}
              stroke="currentColor"
              strokeOpacity={t === 0 ? 0.28 : 0.12}
              strokeDasharray={t === 0 ? undefined : '3 3'}
            />
            <text
              x={padLeft - 8}
              y={y + 4}
              textAnchor="end"
              fontSize={11}
              fill="currentColor"
              opacity={0.72}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {t === 0 ? '$0' : fmtUsdCompact(lang, niceMax * t)}
            </text>
          </g>
        );
      })}

      {categories.map((cat, idx) => {
        const cx = padLeft + groupW * idx + groupW / 2;
        const w2X = cx - barW - gap / 2;
        const cX = cx + gap / 2;
        const w2Y = yScale(cat.w2Val);
        const cY = yScale(cat.cVal);
        const baseLine = yScale(0);
        const w2H = Math.max(cat.w2Val > 0 ? 2 : 0, baseLine - w2Y);
        const cH = Math.max(cat.cVal > 0 ? 2 : 0, baseLine - cY);

        return (
          <g key={cat.key} aria-label={cat.label}>
            <rect
              x={w2X}
              y={w2Y}
              width={barW}
              height={w2H}
              rx={4}
              fill={cat.key === 'taxes' ? COLOR_TAX : COLOR_W2}
              fillOpacity={cat.key === 'taxes' ? 0.72 : 0.88}
            />
            <rect
              x={cX}
              y={cY}
              width={barW}
              height={cH}
              rx={4}
              fill={cat.key === 'taxes' ? '#f97316' : COLOR_1099}
              fillOpacity={0.88}
            />
            <text
              x={w2X + barW / 2}
              y={Math.max(13, w2Y - 5)}
              textAnchor="middle"
              fontSize={9.5}
              fontWeight={600}
              fill="currentColor"
              opacity={0.85}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtUsdCompact(lang, cat.w2Val)}
            </text>
            <text
              x={cX + barW / 2}
              y={Math.max(13, cY - 5)}
              textAnchor="middle"
              fontSize={9.5}
              fontWeight={600}
              fill="currentColor"
              opacity={0.85}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtUsdCompact(lang, cat.cVal)}
            </text>
            <text
              x={cx}
              y={height - padBottom + 20}
              textAnchor="middle"
              fontSize={11}
              fontWeight={cat.key === 'net' ? 700 : 500}
              fill="currentColor"
              opacity={0.88}
            >
              {cat.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function SensitivityCurveSvg({
  lang,
  result,
  currentRate,
  ui,
}: {
  lang: AppProps['lang'];
  result: ComparisonResult;
  currentRate: number;
  ui: Record<string, string>;
}) {
  const width = 620;
  const height = 264;
  const padLeft = 64;
  const padRight = 24;
  const padTop = 34;
  const padBottom = 48;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const curve = result.sensitivityCurve;
  const xValues: number[] = curve.map((p) => p.hourlyRate);
  const minX = xValues.length > 0 ? xValues[0] : 0;
  const maxX = xValues.length > 0 ? xValues[xValues.length - 1] : 100;
  const xSpan = Math.max(1, maxX - minX);

  const yValues: number[] = curve.map((p) => p.trueNetWealth).concat([result.w2.trueNetWealth]);
  const rawMinY = yValues.reduce((acc, v) => (v < acc ? v : acc), yValues[0] ?? 0);
  const rawMaxY = yValues.reduce((acc, v) => (v > acc ? v : acc), yValues[0] ?? 100_000);
  const yPad = Math.max(5_000, (rawMaxY - rawMinY) * 0.12);
  const minY = Math.floor((rawMinY - yPad) / 5_000) * 5_000;
  const maxY = Math.ceil((rawMaxY + yPad) / 5_000) * 5_000;
  const ySpan = Math.max(1_000, maxY - minY);

  const xScale = (rate: number) => padLeft + ((Math.max(minX, Math.min(maxX, rate)) - minX) / xSpan) * innerW;
  const yScale = (val: number) => padTop + innerH - ((Math.max(minY, Math.min(maxY, val)) - minY) / ySpan) * innerH;

  const pathD = curve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xScale(pt.hourlyRate).toFixed(1)} ${yScale(pt.trueNetWealth).toFixed(1)}`)
    .join(' ');

  const yTickCount = 4;
  const yTicks: number[] = Array.from(
    { length: yTickCount + 1 },
    (_, i) => minY + (ySpan * i) / yTickCount,
  );
  const xTickCount = 5;
  const xTicks: number[] = Array.from(
    { length: xTickCount + 1 },
    (_, i) => minX + (xSpan * i) / xTickCount,
  );

  const w2Y = yScale(result.w2.trueNetWealth);
  const beX = xScale(result.breakEvenHourlyRate);
  const curX = xScale(currentRate);
  const curY = yScale(result.contractor.trueNetWealth);

  const beLabelAnchor =
    beX > width - padRight - 72 ? 'end' : beX < padLeft + 72 ? 'start' : 'middle';

  return (
    <svg
      role="img"
      aria-label={ui.sensitivitySvgAria}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        overflow: 'visible',
        direction: 'ltr',
      }}
    >
      {yTicks.map((val, idx) => {
        const y = yScale(val);
        return (
          <g key={`y-${idx}`}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={y}
              y2={y}
              stroke="currentColor"
              strokeOpacity={0.12}
              strokeDasharray={idx === 0 ? undefined : '3 3'}
            />
            <text
              x={padLeft - 8}
              y={y + 4}
              textAnchor="end"
              fontSize={11}
              fill="currentColor"
              opacity={0.72}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtUsdCompact(lang, val)}
            </text>
          </g>
        );
      })}

      {xTicks.map((val, idx) => {
        const x = xScale(val);
        return (
          <text
            key={`x-${idx}`}
            x={x}
            y={height - padBottom + 18}
            textAnchor="middle"
            fontSize={11}
            fill="currentColor"
            opacity={0.72}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            ${fmtNum(lang, Math.round(val), 0)}
          </text>
        );
      })}

      <text
        x={padLeft + innerW / 2}
        y={height - 8}
        textAnchor="middle"
        fontSize={11}
        fill="currentColor"
        opacity={0.78}
      >
        {ui.sensitivityAxisX}
      </text>

      {/* W-2 Flat Reference Line */}
      <line
        x1={padLeft}
        x2={width - padRight}
        y1={w2Y}
        y2={w2Y}
        stroke={COLOR_W2}
        strokeWidth={2}
        strokeDasharray="6 4"
      />
      <text
        x={padLeft + 6}
        y={Math.max(padTop + 12, w2Y - 6)}
        fontSize={10.5}
        fontWeight={600}
        fill={COLOR_W2}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {ui.sensitivityRefW2}: {fmtUsdCompact(lang, result.w2.trueNetWealth)}
      </text>

      {/* Break-even vertical drop line */}
      <line
        x1={beX}
        x2={beX}
        y1={padTop}
        y2={padTop + innerH}
        stroke={COLOR_BREAKEVEN}
        strokeWidth={1.6}
        strokeDasharray="4 4"
      />
      <text
        x={beX}
        y={padTop - 10}
        textAnchor={beLabelAnchor}
        fontSize={10.5}
        fontWeight={700}
        fill={COLOR_BREAKEVEN}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {ui.sensitivityBreakEven}: ${fmtNum(lang, result.breakEvenHourlyRate, 2)}
      </text>

      {/* 1099 Sensitivity Curve */}
      <path d={pathD} fill="none" stroke={COLOR_1099} strokeWidth={2.75} strokeLinecap="round" />

      {/* Break-even Intersection Dot */}
      <circle
        cx={beX}
        cy={w2Y}
        r={5}
        fill={COLOR_BREAKEVEN}
        stroke="#ffffff"
        strokeWidth={1.8}
      />

      {/* Current Rate Dot */}
      <circle
        cx={curX}
        cy={curY}
        r={6}
        fill={COLOR_1099}
        stroke="#ffffff"
        strokeWidth={2}
      />
      <text
        x={curX}
        y={curY > padTop + 26 ? curY - 11 : curY + 20}
        textAnchor={curX > width - padRight - 64 ? 'end' : curX < padLeft + 64 ? 'start' : 'middle'}
        fontSize={10.5}
        fontWeight={700}
        fill={COLOR_1099}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {ui.sensitivityCurrent}: ${fmtNum(lang, currentRate, 2)}
      </text>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps<Record<string, string>>) {
  const uid = useId();
  const dir = getLocale(lang).dir;

  const [activePreset, setActivePreset] = useState<PresetId>('software-engineer');
  const [input, setInput] = useState<ComparatorInput>(DEFAULT_INPUT);
  const [form, setForm] = useState<FormStrings>(() => toFormStrings(DEFAULT_INPUT));

  const errors = useMemo(() => validateInput(input), [input]);
  const isValid = errors.length === 0;
  const result = useMemo(() => (isValid ? compareOffers(input) : null), [input, isValid]);

  const applyPreset = (presetId: PresetId) => {
    const src = PRESETS[presetId];
    const cloned: ComparatorInput = {
      w2: { ...src.w2 },
      contractor: { ...src.contractor },
      tax: { ...src.tax },
    };
    setActivePreset(presetId);
    setInput(cloned);
    setForm(toFormStrings(cloned));
  };

  const updateW2 = (key: keyof W2Input, raw: string) => {
    setForm((prev) => ({ ...prev, [key]: raw }));
    setInput((prev) => ({ ...prev, w2: { ...prev.w2, [key]: parseFinite(raw) } }));
  };

  const updateContractorNum = (
    key: Exclude<keyof ContractorInput, 'enableQbiDeduction' | 'enableSeHalfDeduction'>,
    raw: string,
  ) => {
    setForm((prev) => ({ ...prev, [key]: raw }));
    setInput((prev) => ({
      ...prev,
      contractor: { ...prev.contractor, [key]: parseFinite(raw) },
    }));
  };

  const updateTaxNum = (
    key: Exclude<keyof TaxSettings, 'includeAdditionalMedicare'>,
    raw: string,
  ) => {
    setForm((prev) => ({ ...prev, [key]: raw }));
    setInput((prev) => ({ ...prev, tax: { ...prev.tax, [key]: parseFinite(raw) } }));
  };

  const syncWeeks = () => {
    const weeks = recommendedBillableWeeks(input.w2.ptoDays, input.w2.paidHolidays);
    setForm((prev) => ({ ...prev, billableWeeksPerYear: String(weeks) }));
    setInput((prev) => ({
      ...prev,
      contractor: { ...prev.contractor, billableWeeksPerYear: weeks },
    }));
  };

  const summaryText = useMemo(
    () => (result ? buildSummaryText(result, input) : ''),
    [result, input],
  );
  const csvReport = useMemo(
    () => (result ? buildCsvReport(result, input) : ''),
    [result, input],
  );

  const syncedWeeksPreview =
    Number.isFinite(input.w2.ptoDays) && Number.isFinite(input.w2.paidHolidays)
      ? recommendedBillableWeeks(input.w2.ptoDays, input.w2.paidHolidays)
      : input.contractor.billableWeeksPerYear;

  const sliderMin = result
    ? Math.max(BOUNDS.minHourlyRate, Math.floor((Math.min(input.contractor.hourlyRate, result.breakEvenHourlyRate) * 0.55) / 5) * 5)
    : 20;
  const sliderMax = result
    ? Math.min(BOUNDS.maxHourlyRate, Math.ceil((Math.max(input.contractor.hourlyRate, result.breakEvenHourlyRate) * 1.45) / 5) * 5)
    : 250;

  return (
    <div className="stack" dir={dir}>
      {/* Preset & Reset Toolbar */}
      <section className="panel stack" style={{ gap: '0.65rem' }}>
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.75rem',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <IconSparkles size={15} aria-hidden="true" />
              {ui.presetsLabel}
            </span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              {PRESET_ORDER.map((presetId) => (
                <button
                  key={presetId}
                  type="button"
                  className={`btn ${activePreset === presetId ? 'primary' : ''}`}
                  aria-pressed={activePreset === presetId}
                  onClick={() => applyPreset(presetId)}
                >
                  {ui[PRESET_LABEL_KEYS[presetId]]}
                </button>
              ))}
            </div>
          </div>

          <button type="button" className="btn" onClick={() => applyPreset(activePreset)}>
            <IconRefresh size={16} aria-hidden="true" />
            {ui.resetDefaults}
          </button>
        </div>
      </section>

      {/* Validation Alert */}
      {errors.length > 0 && (
        <div className="panel" role="alert" style={{ borderColor: COLOR_TAX }}>
          <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start', alignItems: 'center' }}>
            <IconAlertTriangle size={18} aria-hidden="true" />
            <strong>{ui.fixErrorsTitle}</strong>
          </div>
          <ul style={{ margin: '0.5rem 0 0', paddingInlineStart: '1.25rem' }}>
            {errors.map((errKey) => (
              <li key={errKey}>{ui[errKey]}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Verdict & Break-Even KPI Summary */}
      {result && (
        <section className="panel stack" style={{ gap: '0.9rem' }}>
          <div
            className="row"
            style={{
              flexWrap: 'wrap',
              gap: '0.5rem',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconArrowsExchange size={20} aria-hidden="true" />
              {ui.verdictHeading}
            </h2>
            <span
              className="meta"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <IconCircleCheck
                size={16}
                aria-hidden="true"
                color={
                  result.winner === 'contractor'
                    ? COLOR_1099
                    : result.winner === 'w2'
                      ? COLOR_W2
                      : COLOR_BREAKEVEN
                }
              />
              {result.winner === 'contractor'
                ? ui.winnerContractor
                : result.winner === 'w2'
                  ? ui.winnerW2
                  : ui.winnerTie}
              {result.winner !== 'tie' && (
                <strong>
                  {' '}
                  {fmtUsd(lang, Math.abs(result.annualAdvantage), 0)}
                  {ui.perYearSuffix} ({fmtUsd(lang, Math.abs(result.monthlyAdvantage), 0)}
                  {ui.perMonthSuffix})
                </strong>
              )}
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
              gap: '0.75rem',
            }}
          >
            <div className="stat" style={{ padding: '0.75rem', borderRadius: '0.6rem', border: '1px solid var(--border, rgba(125,125,125,0.22))' }}>
              <span className="meta">{ui.breakEvenRateLabel}</span>
              <strong style={{ fontSize: '1.45rem', color: COLOR_BREAKEVEN, fontVariantNumeric: 'tabular-nums' }}>
                {fmtUsd(lang, result.breakEvenHourlyRate, 2)}
              </strong>
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {ui.breakEvenGrossLabel} {fmtUsd(lang, result.breakEvenAnnualGross, 0)}
              </span>
            </div>

            <div className="stat" style={{ padding: '0.75rem', borderRadius: '0.6rem', border: '1px solid var(--border, rgba(125,125,125,0.22))' }}>
              <span className="meta">{ui.multiplierLabel}</span>
              <strong style={{ fontSize: '1.45rem', fontVariantNumeric: 'tabular-nums' }}>
                {fmtNum(lang, result.multiplierVsW2Nominal, 2)}×
              </strong>
              <span className="meta">{ui.multiplierSub}</span>
            </div>

            <div className="stat" style={{ padding: '0.75rem', borderRadius: '0.6rem', border: '1px solid var(--border, rgba(125,125,125,0.22))' }}>
              <span className="meta">{ui.currentVsBreakEvenLabel}</span>
              <strong
                style={{
                  fontSize: '1.45rem',
                  color: result.currentRateDelta >= 0 ? COLOR_1099 : COLOR_TAX,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {fmtUsdSigned(lang, result.currentRateDelta, 2)}
              </strong>
              <span className="meta">
                {result.currentRateDelta > 0.01
                  ? ui.aboveBreakEven
                  : result.currentRateDelta < -0.01
                    ? ui.belowBreakEven
                    : ui.atBreakEven}
              </span>
            </div>

            <div className="stat" style={{ padding: '0.75rem', borderRadius: '0.6rem', border: '1px solid var(--border, rgba(125,125,125,0.22))' }}>
              <span className="meta">{ui.billableHoursNote}</span>
              <strong style={{ fontSize: '1.45rem', fontVariantNumeric: 'tabular-nums' }}>
                {fmtNum(lang, result.contractor.billableHoursPerYear, 0)}
              </strong>
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {ui.unpaidTimeOffNote} {fmtNum(lang, result.unpaidDaysEquivalent, 0)} d
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Main Split Workbench: Inputs Left, Charts & Table Right */}
      <div className="split">
        {/* Left column: Offer Inputs & Tax Settings */}
        <div className="stack">
          {/* W-2 Inputs */}
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem', color: COLOR_W2 }}>
              <IconCalculator size={19} aria-hidden="true" />
              {ui.w2InputsHeading}
            </h2>

            <div className="pair">
              <label htmlFor={`${uid}-w2-base`}>
                <span>{ui.w2BaseSalaryLabel}</span>
                <input
                  id={`${uid}-w2-base`}
                  type="number"
                  min={BOUNDS.minMoney}
                  max={BOUNDS.maxSalary}
                  step={1000}
                  value={form.baseSalary}
                  onChange={(e) => updateW2('baseSalary', e.target.value)}
                />
              </label>

              <label htmlFor={`${uid}-w2-bonus`}>
                <span>{ui.w2AnnualBonusLabel}</span>
                <input
                  id={`${uid}-w2-bonus`}
                  type="number"
                  min={BOUNDS.minMoney}
                  max={BOUNDS.maxBonus}
                  step={500}
                  value={form.annualBonus}
                  onChange={(e) => updateW2('annualBonus', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label htmlFor={`${uid}-w2-match`}>
                <span>{ui.w2MatchPctLabel}</span>
                <input
                  id={`${uid}-w2-match`}
                  type="number"
                  min={0}
                  max={BOUNDS.maxMatchPct}
                  step="0.5"
                  value={form.employerMatchPct}
                  onChange={(e) => updateW2('employerMatchPct', e.target.value)}
                />
              </label>

              <label htmlFor={`${uid}-w2-health`}>
                <span>{ui.w2HealthValueLabel}</span>
                <input
                  id={`${uid}-w2-health`}
                  type="number"
                  min={0}
                  max={BOUNDS.maxHealth}
                  step={200}
                  value={form.employerHealthValue}
                  onChange={(e) => updateW2('employerHealthValue', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label htmlFor={`${uid}-w2-pto`}>
                <span>{ui.w2PtoDaysLabel}</span>
                <input
                  id={`${uid}-w2-pto`}
                  type="number"
                  min={0}
                  max={BOUNDS.maxPtoDays}
                  step={1}
                  value={form.ptoDays}
                  onChange={(e) => updateW2('ptoDays', e.target.value)}
                />
              </label>

              <label htmlFor={`${uid}-w2-holidays`}>
                <span>{ui.w2PaidHolidaysLabel}</span>
                <input
                  id={`${uid}-w2-holidays`}
                  type="number"
                  min={0}
                  max={BOUNDS.maxPaidHolidays}
                  step={1}
                  value={form.paidHolidays}
                  onChange={(e) => updateW2('paidHolidays', e.target.value)}
                />
              </label>
            </div>

            <label htmlFor={`${uid}-w2-perks`}>
              <span>{ui.w2PerksLabel}</span>
              <input
                id={`${uid}-w2-perks`}
                type="number"
                min={0}
                max={BOUNDS.maxPerks}
                step={250}
                value={form.annualPerks}
                onChange={(e) => updateW2('annualPerks', e.target.value)}
              />
            </label>
          </section>

          {/* 1099 Contractor Inputs */}
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem', color: COLOR_1099 }}>
              <IconAdjustments size={19} aria-hidden="true" />
              {ui.contractorInputsHeading}
            </h2>

            <div className="pair">
              <label htmlFor={`${uid}-c-rate`}>
                <span>{ui.hourlyRateLabel}</span>
                <input
                  id={`${uid}-c-rate`}
                  type="number"
                  min={BOUNDS.minHourlyRate}
                  max={BOUNDS.maxHourlyRate}
                  step={1}
                  value={form.hourlyRate}
                  onChange={(e) => updateContractorNum('hourlyRate', e.target.value)}
                />
              </label>

              <label htmlFor={`${uid}-c-hrs`}>
                <span>{ui.hoursPerWeekLabel}</span>
                <input
                  id={`${uid}-c-hrs`}
                  type="number"
                  min={BOUNDS.minHoursPerWeek}
                  max={BOUNDS.maxHoursPerWeek}
                  step={1}
                  value={form.billableHoursPerWeek}
                  onChange={(e) => updateContractorNum('billableHoursPerWeek', e.target.value)}
                />
              </label>
            </div>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <label htmlFor={`${uid}-c-wks`}>
                <span>{ui.weeksPerYearLabel}</span>
                <input
                  id={`${uid}-c-wks`}
                  type="number"
                  min={BOUNDS.minWeeksPerYear}
                  max={BOUNDS.maxWeeksPerYear}
                  step="0.5"
                  value={form.billableWeeksPerYear}
                  onChange={(e) => updateContractorNum('billableWeeksPerYear', e.target.value)}
                />
              </label>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {ui.syncWeeksHint} <strong>{fmtNum(lang, syncedWeeksPreview, 1)}</strong>
                </span>
                <button type="button" className="btn" onClick={syncWeeks}>
                  {ui.syncWeeksBtn}
                </button>
              </div>
            </div>

            <div className="pair">
              <label htmlFor={`${uid}-c-exp`}>
                <span>{ui.businessExpensesLabel}</span>
                <input
                  id={`${uid}-c-exp`}
                  type="number"
                  min={0}
                  max={BOUNDS.maxExpenses}
                  step={500}
                  value={form.businessExpenses}
                  onChange={(e) => updateContractorNum('businessExpenses', e.target.value)}
                />
              </label>

              <label htmlFor={`${uid}-c-health`}>
                <span>{ui.selfHealthLabel}</span>
                <input
                  id={`${uid}-c-health`}
                  type="number"
                  min={0}
                  max={BOUNDS.maxHealth}
                  step={200}
                  value={form.healthInsurancePremium}
                  onChange={(e) => updateContractorNum('healthInsurancePremium', e.target.value)}
                />
              </label>
            </div>

            <label htmlFor={`${uid}-c-solo`}>
              <span>{ui.solo401kLabel}</span>
              <input
                id={`${uid}-c-solo`}
                type="number"
                min={0}
                max={BOUNDS.maxRetirement}
                step={500}
                value={form.solo401kContribution}
                onChange={(e) => updateContractorNum('solo401kContribution', e.target.value)}
              />
            </label>

            <div className="stack" style={{ gap: '0.55rem', paddingTop: '0.25rem' }}>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={input.contractor.enableQbiDeduction}
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      contractor: { ...prev.contractor, enableQbiDeduction: e.target.checked },
                    }))
                  }
                />
                <span className="stack" style={{ gap: '0.15rem' }}>
                  <strong>{ui.qbiToggleLabel}</strong>
                  <span className="meta">{ui.qbiToggleHint}</span>
                </span>
              </label>

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={input.contractor.enableSeHalfDeduction}
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      contractor: { ...prev.contractor, enableSeHalfDeduction: e.target.checked },
                    }))
                  }
                />
                <span className="stack" style={{ gap: '0.15rem' }}>
                  <strong>{ui.seHalfToggleLabel}</strong>
                  <span className="meta">{ui.seHalfToggleHint}</span>
                </span>
              </label>
            </div>
          </section>

          {/* Shared Tax Settings */}
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconInfoCircle size={19} aria-hidden="true" />
              {ui.taxSettingsHeading}
            </h2>

            <div className="pair">
              <label htmlFor={`${uid}-tax-fed`}>
                <span>{ui.federalTaxRateLabel}</span>
                <input
                  id={`${uid}-tax-fed`}
                  type="number"
                  min={BOUNDS.minTaxRatePct}
                  max={BOUNDS.maxTaxRatePct}
                  step="0.5"
                  value={form.federalTaxRatePct}
                  onChange={(e) => updateTaxNum('federalTaxRatePct', e.target.value)}
                />
              </label>

              <label htmlFor={`${uid}-tax-state`}>
                <span>{ui.stateTaxRateLabel}</span>
                <input
                  id={`${uid}-tax-state`}
                  type="number"
                  min={BOUNDS.minTaxRatePct}
                  max={BOUNDS.maxTaxRatePct}
                  step="0.5"
                  value={form.stateTaxRatePct}
                  onChange={(e) => updateTaxNum('stateTaxRatePct', e.target.value)}
                />
              </label>
            </div>

            <label htmlFor={`${uid}-tax-cap`}>
              <span>{ui.ssWageBaseLabel}</span>
              <input
                id={`${uid}-tax-cap`}
                type="number"
                min={BOUNDS.minSsWageBase}
                max={BOUNDS.maxSsWageBase}
                step={100}
                value={form.ssWageBase}
                onChange={(e) => updateTaxNum('ssWageBase', e.target.value)}
              />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={input.tax.includeAdditionalMedicare}
                onChange={(e) =>
                  setInput((prev) => ({
                    ...prev,
                    tax: { ...prev.tax, includeAdditionalMedicare: e.target.checked },
                  }))
                }
              />
              <span>{ui.additionalMedicareLabel}</span>
            </label>

            <p className="meta" style={{ margin: 0 }}>
              {ui.taxRateHint}
            </p>
          </section>
        </div>

        {/* Right column: Charts, Table, Deductions & Export */}
        {result && (
          <div className="stack">
            {/* Waterfall SVG */}
            <section className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                <h2 style={{ margin: 0 }}>{ui.waterfallHeading}</h2>
                <div className="row" style={{ gap: '0.9rem', fontSize: '0.85rem' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ width: 10, height: 10, borderRadius: 2, background: COLOR_W2, display: 'inline-block' }} />
                    {ui.legendW2}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ width: 10, height: 10, borderRadius: 2, background: COLOR_1099, display: 'inline-block' }} />
                    {ui.legendContractor}
                  </span>
                </div>
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {ui.waterfallHint}
              </p>
              <WaterfallComparisonSvg lang={lang} result={result} ui={ui} />
            </section>

            {/* Sensitivity Curve SVG */}
            <section className="panel stack">
              <h2 style={{ margin: 0 }}>{ui.sensitivityHeading}</h2>
              <p className="meta" style={{ margin: 0 }}>
                {ui.sensitivityHint}
              </p>
              <SensitivityCurveSvg
                lang={lang}
                result={result}
                currentRate={input.contractor.hourlyRate}
                ui={ui}
              />
              <label className="range">
                <span className="row">
                  <span>{ui.hourlyRateLabel}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtUsd(lang, input.contractor.hourlyRate, 2)}
                  </strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.hourlyRateLabel}
                  min={sliderMin}
                  max={sliderMax}
                  step="0.5"
                  value={Math.min(sliderMax, Math.max(sliderMin, input.contractor.hourlyRate))}
                  onChange={(e) => updateContractorNum('hourlyRate', e.target.value)}
                />
              </label>
            </section>

            {/* Side-by-Side Comparison Table */}
            <section className="panel stack">
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconTable size={19} aria-hidden="true" />
                {ui.comparisonTableHeading}
              </h2>
              <div className="table-scroll">
                <table style={{ width: '100%', fontVariantNumeric: 'tabular-nums' }}>
                  <thead>
                    <tr>
                      <th>{ui.colMetric}</th>
                      <th style={{ textAlign: 'end' }}>{ui.colW2}</th>
                      <th style={{ textAlign: 'end' }}>{ui.colContractor}</th>
                      <th style={{ textAlign: 'end' }}>{ui.colDiff}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>{ui.rowGross}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, result.w2.cashGross)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, result.contractor.grossRevenue)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsdSigned(lang, result.contractor.grossRevenue - result.w2.cashGross)}</td>
                    </tr>
                    <tr>
                      <td>{ui.rowBenefits}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, result.w2.benefitsValue)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, 0)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsdSigned(lang, -result.w2.benefitsValue)}</td>
                    </tr>
                    <tr>
                      <td>{ui.rowTotalComp}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, result.w2.totalCompensation)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, result.contractor.grossRevenue)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsdSigned(lang, result.contractor.grossRevenue - result.w2.totalCompensation)}</td>
                    </tr>
                    <tr>
                      <td>{ui.rowExpenses}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, 0)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, result.contractor.businessExpenses)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsdSigned(lang, result.contractor.businessExpenses)}</td>
                    </tr>
                    <tr>
                      <td>{ui.rowSelfHealth}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, 0)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, result.contractor.healthInsurancePremium)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsdSigned(lang, result.contractor.healthInsurancePremium)}</td>
                    </tr>
                    <tr>
                      <td>{ui.rowPayrollSeTax}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, result.w2.payrollTax)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, result.contractor.seTax)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsdSigned(lang, result.contractor.seTax - result.w2.payrollTax)}</td>
                    </tr>
                    <tr>
                      <td>{ui.rowIncomeTax}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, result.w2.incomeTax)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, result.contractor.incomeTax)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsdSigned(lang, result.contractor.incomeTax - result.w2.incomeTax)}</td>
                    </tr>
                    <tr>
                      <td><strong>{ui.rowTotalTax}</strong></td>
                      <td style={{ textAlign: 'end' }}><strong>{fmtUsd(lang, result.w2.totalTax)}</strong></td>
                      <td style={{ textAlign: 'end' }}><strong>{fmtUsd(lang, result.contractor.totalTax)}</strong></td>
                      <td style={{ textAlign: 'end' }}><strong>{fmtUsdSigned(lang, result.contractor.totalTax - result.w2.totalTax)}</strong></td>
                    </tr>
                    <tr>
                      <td>{ui.rowEffTaxRate}</td>
                      <td style={{ textAlign: 'end' }}>{formatPercent(lang, result.w2.effectiveTaxRatePct / 100)}</td>
                      <td style={{ textAlign: 'end' }}>{formatPercent(lang, result.contractor.effectiveTaxRatePct / 100)}</td>
                      <td style={{ textAlign: 'end' }}>
                        {fmtNum(lang, result.contractor.effectiveTaxRatePct - result.w2.effectiveTaxRatePct, 1)}%
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.rowDeductions}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, 0)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, result.contractor.seHalfDeduction + result.contractor.qbiDeduction)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsdSigned(lang, result.contractor.seHalfDeduction + result.contractor.qbiDeduction)}</td>
                    </tr>
                    <tr>
                      <td>{ui.rowRetirement}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, result.w2.employerMatchValue)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, result.contractor.solo401kContribution)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsdSigned(lang, result.contractor.solo401kContribution - result.w2.employerMatchValue)}</td>
                    </tr>
                    <tr>
                      <td>{ui.rowNetCash}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, result.w2.netCashTakeHome)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, result.contractor.netCashTakeHome)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsdSigned(lang, result.contractor.netCashTakeHome - result.w2.netCashTakeHome)}</td>
                    </tr>
                    <tr>
                      <td><strong>{ui.rowTrueNetWealth}</strong></td>
                      <td style={{ textAlign: 'end', color: COLOR_W2 }}><strong>{fmtUsd(lang, result.w2.trueNetWealth)}</strong></td>
                      <td style={{ textAlign: 'end', color: COLOR_1099 }}><strong>{fmtUsd(lang, result.contractor.trueNetWealth)}</strong></td>
                      <td
                        style={{
                          textAlign: 'end',
                          color: result.annualAdvantage >= 0 ? COLOR_1099 : COLOR_W2,
                        }}
                      >
                        <strong>{fmtUsdSigned(lang, result.annualAdvantage)}</strong>
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.rowEffHourly}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, result.w2.trueNetWealth / result.w2.workedHoursPerYear, 2)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, result.contractor.effectiveHourlyNet, 2)}</td>
                      <td style={{ textAlign: 'end' }}>
                        {fmtUsdSigned(lang, result.contractor.effectiveHourlyNet - result.w2.trueNetWealth / result.w2.workedHoursPerYear, 2)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {ui.netWealthFootnote}
              </p>
            </section>

            {/* Deductions & Time-Off Details */}
            <section className="panel stack">
              <h2 style={{ margin: 0 }}>{ui.deductionsHeading}</h2>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
                  gap: '0.6rem',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <div className="row">
                  <span className="meta">{ui.seTaxableLabel}</span>
                  <strong>{fmtUsd(lang, result.contractor.seTaxableEarnings)}</strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.seHalfDeductionLabel}</span>
                  <strong>{fmtUsd(lang, result.contractor.seHalfDeduction)}</strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.healthDeductionLabel}</span>
                  <strong>{fmtUsd(lang, result.contractor.effectiveHealthDeduction)}</strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.retirementDeductionLabel}</span>
                  <strong>{fmtUsd(lang, result.contractor.effectiveRetirementDeduction)}</strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.qbiDeductionLabel}</span>
                  <strong>{fmtUsd(lang, result.contractor.qbiDeduction)}</strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.qbiSavingsLabel}</span>
                  <strong style={{ color: COLOR_1099 }}>{fmtUsd(lang, result.contractor.qbiTaxSavings)}</strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.w2ImpliedPtoLabel}</span>
                  <strong>{fmtUsd(lang, result.w2.impliedPtoValue)}</strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.w2WorkedHoursLabel}</span>
                  <strong>{fmtNum(lang, result.w2.workedHoursPerYear, 0)}</strong>
                </div>
              </div>
            </section>

            {/* Export & Copy Summary */}
            <section className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                <h2 style={{ margin: 0 }}>{ui.exportHeading}</h2>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <Copy text={summaryText} common={common}>
                    {ui.copySummaryLabel}
                  </Copy>
                  <Download
                    common={common}
                    text={csvReport}
                    name="contractor-vs-w2-comparison.csv"
                    type="text/csv"
                  />
                </div>
              </div>
              <pre
                className="output"
                dir="ltr"
                aria-label={ui.summaryPreviewLabel}
                style={{ margin: 0, overflowX: 'auto', fontSize: '0.82rem', lineHeight: 1.45 }}
              >
                {summaryText}
              </pre>
            </section>
          </div>
        )}
      </div>

      {/* Non-tax-advice Disclaimer */}
      <section className="panel stack" style={{ gap: '0.35rem' }}>
        <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <IconAlertTriangle size={16} aria-hidden="true" />
          {ui.disclaimerTitle}
        </strong>
        <p className="meta" style={{ margin: 0 }}>
          {ui.disclaimerText}
        </p>
      </section>
    </div>
  );
}
