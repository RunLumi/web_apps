import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildPlanSummary,
  buildProjectionCsv,
  calculateFire,
  CURRENCIES,
  DEFAULT_INPUT,
  isCurrencyCode,
  LIMITS,
  type CurrencyCode,
  type FireErrorCode,
  type FireInput,
  type FireResult,
  type MilestoneStatus,
} from './fire';

type FormState = {
  currency: CurrencyCode;
  currentAge: string;
  targetRetirementAge: string;
  annualIncome: string;
  currentExpenses: string;
  retirementExpenses: string;
  currentPortfolio: string;
  nominalReturnPct: string;
  inflationPct: string;
  swrPct: string;
  sideIncome: string;
};

const ERROR_KEYS: Record<FireErrorCode, string> = {
  invalidNumber: 'errInvalidNumber',
  invalidCurrentAge: 'errInvalidCurrentAge',
  invalidTargetAge: 'errInvalidTargetAge',
  invalidIncome: 'errInvalidIncome',
  invalidCurrentExpenses: 'errInvalidCurrentExpenses',
  invalidRetirementExpenses: 'errInvalidRetirementExpenses',
  invalidPortfolio: 'errInvalidPortfolio',
  invalidSideIncome: 'errInvalidSideIncome',
  invalidNominalReturn: 'errInvalidNominalReturn',
  invalidInflation: 'errInvalidInflation',
  invalidSwr: 'errInvalidSwr',
};

const CURRENCY_LABEL_KEYS: Record<CurrencyCode, string> = {
  USD: 'currencyUSD',
  EUR: 'currencyEUR',
  GBP: 'currencyGBP',
  VND: 'currencyVND',
  JPY: 'currencyJPY',
};

function toFormState(input: FireInput): FormState {
  return {
    currency: input.currency,
    currentAge: String(input.currentAge),
    targetRetirementAge: String(input.targetRetirementAge),
    annualIncome: String(input.annualIncome),
    currentExpenses: String(input.currentExpenses),
    retirementExpenses: String(input.retirementExpenses),
    currentPortfolio: String(input.currentPortfolio),
    nominalReturnPct: String(input.nominalReturnPct),
    inflationPct: String(input.inflationPct),
    swrPct: String(input.swrPct),
    sideIncome: String(input.sideIncome),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toFireInput(form: FormState): FireInput {
  return {
    currency: form.currency,
    currentAge: parseField(form.currentAge),
    targetRetirementAge: parseField(form.targetRetirementAge),
    annualIncome: parseField(form.annualIncome),
    currentExpenses: parseField(form.currentExpenses),
    retirementExpenses: parseField(form.retirementExpenses),
    currentPortfolio: parseField(form.currentPortfolio),
    nominalReturnPct: parseField(form.nominalReturnPct),
    inflationPct: parseField(form.inflationPct),
    swrPct: parseField(form.swrPct),
    sideIncome: parseField(form.sideIncome),
  };
}

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in values ? String(values[key]) : '',
  );
}

function getCurrencySymbol(code: CurrencyCode): string {
  const match = CURRENCIES.find((c) => c.code === code);
  return match ? match.symbol : '$';
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT));

  const updateField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const resetDefaults = () => {
    setForm(toFormState(DEFAULT_INPUT));
  };

  const parsedInput = toFireInput(form);
  const calc = calculateFire(parsedInput);
  const result: FireResult | null = calc.ok ? calc.data : null;

  const formatMoney = (value: number) =>
    formatNumber(lang, value, {
      style: 'currency',
      currency: form.currency,
      maximumFractionDigits: 0,
    });

  const formatCompactMoney = (value: number) => {
    if (value >= 1_000_000_000) {
      return `${getCurrencySymbol(form.currency)}${formatNumber(lang, value / 1_000_000_000, {
        maximumFractionDigits: 1,
      })}B`;
    }
    if (value >= 1_000_000) {
      return `${getCurrencySymbol(form.currency)}${formatNumber(lang, value / 1_000_000, {
        maximumFractionDigits: 1,
      })}M`;
    }
    if (value >= 1_000) {
      return `${getCurrencySymbol(form.currency)}${formatNumber(lang, value / 1_000, {
        maximumFractionDigits: 0,
      })}k`;
    }
    return formatMoney(value);
  };

  const formatDecimal = (value: number, digits: number = 1) =>
    formatNumber(lang, value, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });

  const formatPct = (fraction: number, digits: number = 1) =>
    formatNumber(lang, fraction, {
      style: 'percent',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });

  const formatMilestoneYears = (m: MilestoneStatus) => {
    if (m.alreadyReached) return ui.alreadyReached;
    if (m.years !== null) return `${formatDecimal(m.years, 1)} ${ui.yearsUnit}`;
    return ui.statusUnreached;
  };

  const formatMilestoneAge = (m: MilestoneStatus) => {
    if (m.age === null) return '—';
    return `${formatDecimal(m.age, 1)}`;
  };

  const formatMilestoneStatus = (m: MilestoneStatus) => {
    if (m.alreadyReached) return ui.statusReached;
    if (m.reached) return ui.statusOnTrack;
    return ui.statusUnreached;
  };

  const summaryText = result
    ? buildPlanSummary(
        result,
        {
          title: ui.summaryTitle,
          realReturn: ui.realReturnBadge,
          savingsRate: ui.statSavingsRate,
          annualSavings: ui.annualSavingsLabel,
          classicFire: ui.classicName,
          leanFire: ui.leanName,
          fatFire: ui.fatName,
          coastFire: ui.coastName,
          baristaFire: ui.baristaName,
          yearsToFi: ui.statYearsToFi,
          fiAge: ui.statFiAge,
          alreadyReached: ui.alreadyReached,
          unreachable: ui.unreachable,
          yearsUnit: ui.yearsUnit,
          ageUnit: ui.agePrefix,
          disclaimer: ui.disclaimer,
        },
        {
          money: formatMoney,
          percent: (f) => formatPct(f, 2),
          decimal: formatDecimal,
        },
      )
    : '';

  const csvText = result
    ? buildProjectionCsv(result, {
        year: ui.csvYear,
        age: ui.csvAge,
        portfolio: ui.csvPortfolio,
        contributions: ui.csvContributions,
        growth: ui.csvGrowth,
        classicTarget: ui.csvClassicTarget,
        leanTarget: ui.csvLeanTarget,
        fatTarget: ui.csvFatTarget,
        status: ui.csvStatus,
        statusReached: ui.csvStatusReached,
        statusAccumulating: ui.csvStatusAccumulating,
      })
    : '';

  const renderChart = (data: FireResult) => {
    const width = 700;
    const height = 300;
    const padLeft = 72;
    const padRight = 24;
    const padTop = 20;
    const padBottom = 46;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const minAge = parsedInput.currentAge;
    const maxAge = minAge + data.chartMaxYears;
    const ageSpan = Math.max(1, maxAge - minAge);

    let maxVal = Math.max(data.fat.target, data.classic.target, data.lean.target, 1);
    for (const pt of data.projection) {
      if (pt.portfolio > maxVal) maxVal = pt.portfolio;
    }
    const yMax = maxVal * 1.08;

    const xForAge = (age: number) => padLeft + ((age - minAge) / ageSpan) * plotW;
    const yForVal = (val: number) => padTop + plotH - (Math.max(0, Math.min(val, yMax)) / yMax) * plotH;

    const polyPoints = data.projection
      .map((pt) => `${xForAge(pt.age).toFixed(1)},${yForVal(pt.portfolio).toFixed(1)}`)
      .join(' ');

    const yTicks = 4;
    const xTickCount = Math.min(6, Math.max(2, Math.round(data.chartMaxYears / 5)));

    const classicFiPoint =
      data.classic.reached &&
      !data.classic.alreadyReached &&
      data.classic.age !== null &&
      data.classic.age <= maxAge
        ? { x: xForAge(data.classic.age), y: yForVal(data.classic.target), age: data.classic.age }
        : null;

    return (
      <section className="panel stack">
        <h3>{ui.chartTitle}</h3>

        <div className="actions" style={{ gap: '1rem', fontSize: '0.88rem', flexWrap: 'wrap' }}>
          <span className="row" style={{ gap: '0.4rem' }}>
            <span
              aria-hidden="true"
              style={{
                width: '18px',
                height: '3px',
                background: '#2563eb',
                display: 'inline-block',
              }}
            />
            {ui.chartLegendPortfolio}
          </span>
          <span className="row" style={{ gap: '0.4rem' }}>
            <span
              aria-hidden="true"
              style={{
                width: '18px',
                height: '0px',
                borderTop: '2.5px dashed #16a34a',
                display: 'inline-block',
              }}
            />
            {ui.chartLegendLean}
          </span>
          <span className="row" style={{ gap: '0.4rem' }}>
            <span
              aria-hidden="true"
              style={{
                width: '18px',
                height: '0px',
                borderTop: '2.5px dashed #d97706',
                display: 'inline-block',
              }}
            />
            {ui.chartLegendClassic}
          </span>
          <span className="row" style={{ gap: '0.4rem' }}>
            <span
              aria-hidden="true"
              style={{
                width: '18px',
                height: '0px',
                borderTop: '2.5px dotted #7c3aed',
                display: 'inline-block',
              }}
            />
            {ui.chartLegendFat}
          </span>
          {classicFiPoint && (
            <span className="row" style={{ gap: '0.4rem' }}>
              <span
                aria-hidden="true"
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '999px',
                  background: '#d97706',
                  display: 'inline-block',
                }}
              />
              {ui.chartLegendMarker}
            </span>
          )}
        </div>

        <svg
          role="img"
          aria-label={ui.chartAriaLabel}
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          style={{ direction: 'ltr', display: 'block', height: 'auto', maxWidth: '100%' }}
        >
          {Array.from({ length: yTicks + 1 }, (_, i) => {
            const frac = i / yTicks;
            const y = padTop + plotH - frac * plotH;
            const val = yMax * frac;
            return (
              <g key={`y-${i}`}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={padLeft + plotW}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity="0.14"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="currentColor"
                  fillOpacity="0.72"
                >
                  {formatCompactMoney(val)}
                </text>
              </g>
            );
          })}

          {Array.from({ length: xTickCount + 1 }, (_, i) => {
            const age = minAge + Math.round((ageSpan * i) / xTickCount);
            const x = xForAge(age);
            return (
              <g key={`x-${i}`}>
                <line
                  x1={x}
                  y1={padTop + plotH}
                  x2={x}
                  y2={padTop + plotH + 5}
                  stroke="currentColor"
                  strokeOpacity="0.3"
                  strokeWidth="1"
                />
                <text
                  x={x}
                  y={padTop + plotH + 20}
                  textAnchor="middle"
                  fontSize="11"
                  fill="currentColor"
                  fillOpacity="0.72"
                >
                  {formatNumber(lang, age, { maximumFractionDigits: 0 })}
                </text>
              </g>
            );
          })}

          <line
            x1={padLeft}
            y1={padTop}
            x2={padLeft}
            y2={padTop + plotH}
            stroke="currentColor"
            strokeOpacity="0.32"
            strokeWidth="1"
          />
          <line
            x1={padLeft}
            y1={padTop + plotH}
            x2={padLeft + plotW}
            y2={padTop + plotH}
            stroke="currentColor"
            strokeOpacity="0.32"
            strokeWidth="1"
          />

          <text
            x={padLeft + plotW / 2}
            y={height - 6}
            textAnchor="middle"
            fontSize="11"
            fill="currentColor"
            fillOpacity="0.78"
          >
            {ui.chartAgeAxis}
          </text>

          <line
            x1={padLeft}
            y1={yForVal(data.lean.target)}
            x2={padLeft + plotW}
            y2={yForVal(data.lean.target)}
            stroke="#16a34a"
            strokeWidth="1.8"
            strokeDasharray="6 4"
          />
          <line
            x1={padLeft}
            y1={yForVal(data.classic.target)}
            x2={padLeft + plotW}
            y2={yForVal(data.classic.target)}
            stroke="#d97706"
            strokeWidth="2"
            strokeDasharray="8 4"
          />
          <line
            x1={padLeft}
            y1={yForVal(data.fat.target)}
            x2={padLeft + plotW}
            y2={yForVal(data.fat.target)}
            stroke="#7c3aed"
            strokeWidth="1.8"
            strokeDasharray="3 4"
          />

          <polyline
            fill="none"
            stroke="#2563eb"
            strokeWidth="2.8"
            strokeLinejoin="round"
            points={polyPoints}
          />

          {classicFiPoint && (
            <g>
              <line
                x1={classicFiPoint.x}
                y1={classicFiPoint.y}
                x2={classicFiPoint.x}
                y2={padTop + plotH}
                stroke="#d97706"
                strokeOpacity="0.45"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
              <circle
                cx={classicFiPoint.x}
                cy={classicFiPoint.y}
                r="5.5"
                fill="#d97706"
                stroke="#ffffff"
                strokeWidth="2"
              />
              <text
                x={classicFiPoint.x}
                y={Math.max(padTop + 12, classicFiPoint.y - 10)}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill="#b45309"
              >
                {`${ui.agePrefix} ${formatDecimal(classicFiPoint.age, 1)}`}
              </text>
            </g>
          )}
        </svg>
      </section>
    );
  };

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <div className="row">
            <h2>{ui.inputsTitle}</h2>
            <button type="button" className="btn" onClick={resetDefaults}>
              {ui.resetDefaults}
            </button>
          </div>

          <label>
            {ui.currencyLabel}
            <select
              value={form.currency}
              onChange={(e) => {
                if (isCurrencyCode(e.target.value)) {
                  updateField('currency', e.target.value);
                }
              }}
            >
              {CURRENCIES.map((cur) => (
                <option key={cur.code} value={cur.code}>
                  {ui[CURRENCY_LABEL_KEYS[cur.code]]}
                </option>
              ))}
            </select>
          </label>

          <div className="pair">
            <label>
              {ui.currentAge}
              <input
                type="number"
                min={LIMITS.minAge}
                max={LIMITS.maxAge}
                step={1}
                value={form.currentAge}
                onChange={(e) => updateField('currentAge', e.target.value)}
              />
            </label>
            <label>
              {ui.targetRetirementAge}
              <input
                type="number"
                min={LIMITS.minAge + 1}
                max={LIMITS.maxAge + 20}
                step={1}
                value={form.targetRetirementAge}
                onChange={(e) => updateField('targetRetirementAge', e.target.value)}
              />
              <span className="meta">{ui.targetAgeHint}</span>
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.annualIncome}
              <input
                type="number"
                min={1}
                max={LIMITS.maxMoney}
                step="any"
                value={form.annualIncome}
                onChange={(e) => updateField('annualIncome', e.target.value)}
              />
            </label>
            <label>
              {ui.currentExpenses}
              <input
                type="number"
                min={0}
                max={LIMITS.maxMoney}
                step="any"
                value={form.currentExpenses}
                onChange={(e) => updateField('currentExpenses', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.retirementExpenses}
              <input
                type="number"
                min={1}
                max={LIMITS.maxMoney}
                step="any"
                value={form.retirementExpenses}
                onChange={(e) => updateField('retirementExpenses', e.target.value)}
              />
            </label>
            <label>
              {ui.currentPortfolio}
              <input
                type="number"
                min={0}
                max={LIMITS.maxMoney}
                step="any"
                value={form.currentPortfolio}
                onChange={(e) => updateField('currentPortfolio', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.nominalReturnPct}
              <input
                type="number"
                min={LIMITS.minNominalReturnPct}
                max={LIMITS.maxNominalReturnPct}
                step="any"
                value={form.nominalReturnPct}
                onChange={(e) => updateField('nominalReturnPct', e.target.value)}
              />
            </label>
            <label>
              {ui.inflationPct}
              <input
                type="number"
                min={LIMITS.minInflationPct}
                max={LIMITS.maxInflationPct}
                step="any"
                value={form.inflationPct}
                onChange={(e) => updateField('inflationPct', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.swrPct}
              <input
                type="number"
                min={LIMITS.minSwrPct}
                max={LIMITS.maxSwrPct}
                step="any"
                value={form.swrPct}
                onChange={(e) => updateField('swrPct', e.target.value)}
              />
              <span className="meta">{ui.swrHint}</span>
            </label>
            <label>
              {ui.sideIncome}
              <input
                type="number"
                min={0}
                max={LIMITS.maxMoney}
                step="any"
                value={form.sideIncome}
                onChange={(e) => updateField('sideIncome', e.target.value)}
              />
              <span className="meta">{ui.sideIncomeHint}</span>
            </label>
          </div>
        </div>

        <div className="panel stack">
          {result ? (
            <div className="stack" aria-live="polite">
              <div className="row">
                <span className="meta">{ui.realReturnBadge}</span>
                <strong dir="ltr">{formatPct(result.realAnnualReturn, 2)}</strong>
              </div>
              <div className="row">
                <span className="meta">{ui.annualSavingsLabel}</span>
                <strong dir="ltr">{formatMoney(result.annualSavings)}</strong>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                  gap: '0.85rem',
                }}
              >
                <div className="panel stack" style={{ gap: '0.2rem' }}>
                  <span className="meta">{ui.statClassicFire}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(result.classic.target)}
                  </span>
                </div>

                <div className="panel stack" style={{ gap: '0.2rem' }}>
                  <span className="meta">{ui.statYearsToFi}</span>
                  <span className="stat" dir="ltr">
                    {formatMilestoneYears(result.classic)}
                  </span>
                  {result.classic.age !== null && !result.classic.alreadyReached && (
                    <span className="meta" dir="ltr">
                      {`${ui.statFiAge}: ${formatDecimal(result.classic.age, 1)}`}
                    </span>
                  )}
                </div>

                <div className="panel stack" style={{ gap: '0.2rem' }}>
                  <span className="meta">{ui.statSavingsRate}</span>
                  <span className="stat" dir="ltr">
                    {formatPct(result.savingsRate, 1)}
                  </span>
                </div>

                <div className="panel stack" style={{ gap: '0.2rem' }}>
                  <span className="meta">{ui.statCoastFire}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(result.coast.targetToday)}
                  </span>
                  <span className="meta">
                    {result.coast.reached
                      ? ui.statusCoastReached
                      : result.coast.coastAgeReached !== null
                        ? fill(ui.statusCoastEta, {
                            age: formatDecimal(result.coast.coastAgeReached, 1),
                          })
                        : ui.statusCoastUnreached}
                  </span>
                </div>
              </div>

              <h3>{ui.actionsTitle}</h3>
              <div className="actions">
                <Copy common={common} text={summaryText}>
                  {ui.copySummary}
                </Copy>
                <Download
                  common={common}
                  text={'\ufeff' + csvText}
                  name="fire-retirement-projection.csv"
                  type="text/csv"
                />
                <Copy common={common} text={csvText}>
                  {ui.copyCsv}
                </Copy>
              </div>

              <p className="meta">{ui.disclaimer}</p>
            </div>
          ) : !calc.ok ? (
            <p role="alert">{ui[ERROR_KEYS[calc.error]]}</p>
          ) : null}
        </div>
      </div>

      {result && (
        <>
          <section className="panel stack">
            <h3>{ui.variantsTitle}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.variantCol}</th>
                    <th>{ui.targetCol}</th>
                    <th>{ui.gapCol}</th>
                    <th>{ui.yearsCol}</th>
                    <th>{ui.ageCol}</th>
                    <th>{ui.statusCol}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <div className="stack" style={{ gap: '0.1rem' }}>
                        <strong>{ui.leanName}</strong>
                        <span className="meta">{ui.leanDesc}</span>
                      </div>
                    </td>
                    <td dir="ltr">{formatMoney(result.lean.target)}</td>
                    <td dir="ltr">{formatMoney(result.lean.gap)}</td>
                    <td dir="ltr">{formatMilestoneYears(result.lean)}</td>
                    <td dir="ltr">{formatMilestoneAge(result.lean)}</td>
                    <td>{formatMilestoneStatus(result.lean)}</td>
                  </tr>
                  <tr>
                    <td>
                      <div className="stack" style={{ gap: '0.1rem' }}>
                        <strong>{ui.classicName}</strong>
                        <span className="meta">{ui.classicDesc}</span>
                      </div>
                    </td>
                    <td dir="ltr">
                      <strong>{formatMoney(result.classic.target)}</strong>
                    </td>
                    <td dir="ltr">{formatMoney(result.classic.gap)}</td>
                    <td dir="ltr">{formatMilestoneYears(result.classic)}</td>
                    <td dir="ltr">{formatMilestoneAge(result.classic)}</td>
                    <td>{formatMilestoneStatus(result.classic)}</td>
                  </tr>
                  <tr>
                    <td>
                      <div className="stack" style={{ gap: '0.1rem' }}>
                        <strong>{ui.fatName}</strong>
                        <span className="meta">{ui.fatDesc}</span>
                      </div>
                    </td>
                    <td dir="ltr">{formatMoney(result.fat.target)}</td>
                    <td dir="ltr">{formatMoney(result.fat.gap)}</td>
                    <td dir="ltr">{formatMilestoneYears(result.fat)}</td>
                    <td dir="ltr">{formatMilestoneAge(result.fat)}</td>
                    <td>{formatMilestoneStatus(result.fat)}</td>
                  </tr>
                  <tr>
                    <td>
                      <div className="stack" style={{ gap: '0.1rem' }}>
                        <strong>{ui.coastName}</strong>
                        <span className="meta">{ui.coastDesc}</span>
                      </div>
                    </td>
                    <td dir="ltr">{formatMoney(result.coast.targetToday)}</td>
                    <td dir="ltr">{formatMoney(result.coast.gap)}</td>
                    <td dir="ltr">
                      {result.coast.reached
                        ? ui.alreadyReached
                        : result.coast.coastAgeReached !== null
                          ? `${formatDecimal(
                              Math.max(0, result.coast.coastAgeReached - parsedInput.currentAge),
                              1,
                            )} ${ui.yearsUnit}`
                          : ui.statusCoastUnreached}
                    </td>
                    <td dir="ltr">
                      {result.coast.coastAgeReached !== null
                        ? formatDecimal(result.coast.coastAgeReached, 1)
                        : '—'}
                    </td>
                    <td>
                      {result.coast.reached
                        ? ui.statusCoastReached
                        : result.coast.coastAgeReached !== null
                          ? ui.statusOnTrack
                          : ui.statusCoastUnreached}
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <div className="stack" style={{ gap: '0.1rem' }}>
                        <strong>{ui.baristaName}</strong>
                        <span className="meta">{ui.baristaDesc}</span>
                      </div>
                    </td>
                    <td dir="ltr">{formatMoney(result.barista.target)}</td>
                    <td dir="ltr">{formatMoney(result.barista.gap)}</td>
                    <td dir="ltr">{formatMilestoneYears(result.barista)}</td>
                    <td dir="ltr">{formatMilestoneAge(result.barista)}</td>
                    <td>{formatMilestoneStatus(result.barista)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {renderChart(result)}

          <section className="panel stack">
            <h3>{ui.sensitivityTitle}</h3>
            <p className="meta">{ui.sensitivityHint}</p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.sensRateCol}</th>
                    <th>{ui.sensSpendingCol}</th>
                    <th>{ui.sensTargetCol}</th>
                    <th>{ui.sensFromZeroCol}</th>
                    <th>{ui.sensFromCurrentCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.sensitivity.map((row) => (
                    <tr
                      key={row.savingsRate}
                      style={
                        row.isCurrent
                          ? { fontWeight: 700, background: 'rgba(37, 99, 235, 0.08)' }
                          : undefined
                      }
                    >
                      <td dir="ltr">
                        {formatPct(row.savingsRate, 0)}
                        {row.isCurrent ? ` (${ui.sensCurrentBadge})` : ''}
                      </td>
                      <td dir="ltr">{formatMoney(row.annualSpending)}</td>
                      <td dir="ltr">{formatMoney(row.fireTarget)}</td>
                      <td dir="ltr">
                        {row.yearsFromZero !== null
                          ? `${formatDecimal(row.yearsFromZero, 1)} ${ui.yearsUnit}`
                          : ui.statusUnreached}
                      </td>
                      <td dir="ltr">
                        {row.yearsFromCurrent !== null
                          ? row.yearsFromCurrent === 0
                            ? ui.alreadyReached
                            : `${formatDecimal(row.yearsFromCurrent, 1)} ${ui.yearsUnit}`
                          : ui.statusUnreached}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
