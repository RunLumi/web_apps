import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildYearlyCsv,
  DEFAULT_INPUT,
  LIMITS,
  SCENARIOS,
  simulateDcaVsLumpSum,
  type DcaInput,
  type DcaMonthlyPoint,
  type DcaScenario,
  type DcaWinner,
} from './dca';

type NumericField =
  | 'totalCapital'
  | 'dcaMonths'
  | 'horizonYears'
  | 'annualReturnPct'
  | 'cashApyPct';

type FormState = Record<NumericField, string> & {
  scenario: DcaScenario;
};

function toFormState(input: DcaInput): FormState {
  return {
    totalCapital: String(input.totalCapital),
    dcaMonths: String(input.dcaMonths),
    horizonYears: String(input.horizonYears),
    annualReturnPct: String(input.annualReturnPct),
    cashApyPct: String(input.cashApyPct),
    scenario: input.scenario,
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toInput(form: FormState): DcaInput {
  return {
    totalCapital: parseField(form.totalCapital),
    dcaMonths: parseField(form.dcaMonths),
    horizonYears: parseField(form.horizonYears),
    annualReturnPct: parseField(form.annualReturnPct),
    cashApyPct: parseField(form.cashApyPct),
    scenario: form.scenario,
  };
}

function buildPolylinePath(
  points: readonly DcaMonthlyPoint[],
  getX: (month: number) => number,
  getY: (value: number) => number,
  pick: (point: DcaMonthlyPoint) => number,
): string {
  if (points.length === 0) return '';
  return points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${getX(pt.month).toFixed(2)},${getY(pick(pt)).toFixed(2)}`)
    .join(' ');
}

function ComparisonChart({
  series,
  dcaMonths,
  horizonYears,
  chartAriaLabel,
  formatCompact,
  yearShortLabel,
  dcaCompleteLabel,
}: {
  series: readonly DcaMonthlyPoint[];
  dcaMonths: number;
  horizonYears: number;
  chartAriaLabel: string;
  formatCompact: (value: number) => string;
  yearShortLabel: string;
  dcaCompleteLabel: string;
}) {
  const width = 720;
  const height = 280;
  const padLeft = 64;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 40;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxMonth = Math.max(1, series[series.length - 1]?.month ?? 1);
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;
  for (const pt of series) {
    if (pt.lumpSumValue < minVal) minVal = pt.lumpSumValue;
    if (pt.dcaTotalValue < minVal) minVal = pt.dcaTotalValue;
    if (pt.lumpSumValue > maxVal) maxVal = pt.lumpSumValue;
    if (pt.dcaTotalValue > maxVal) maxVal = pt.dcaTotalValue;
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    minVal = 0;
    maxVal = 1;
  }
  if (minVal === maxVal) {
    const pad = Math.max(1, Math.abs(maxVal) * 0.1);
    minVal = Math.max(0, minVal - pad);
    maxVal += pad;
  } else {
    const span = maxVal - minVal;
    minVal = Math.max(0, minVal - span * 0.08);
    maxVal += span * 0.08;
  }

  const getX = (month: number) => padLeft + (month / maxMonth) * plotW;
  const getY = (val: number) => padTop + (1 - (val - minVal) / (maxVal - minVal)) * plotH;

  const lumpPath = buildPolylinePath(series, getX, getY, (p) => p.lumpSumValue);
  const dcaPath = buildPolylinePath(series, getX, getY, (p) => p.dcaTotalValue);

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => minVal + (maxVal - minVal) * t);

  const yearStep = horizonYears <= 10 ? 1 : horizonYears <= 20 ? 2 : horizonYears <= 35 ? 5 : 10;
  const xTicks: number[] = [];
  for (let y = 0; y <= horizonYears; y += yearStep) {
    xTicks.push(y);
  }
  if (xTicks[xTicks.length - 1] !== horizonYears) {
    xTicks.push(horizonYears);
  }

  const last = series[series.length - 1];
  const dcaEndMonth = Math.max(0, dcaMonths - 1);
  const showDcaMarker = dcaMonths > 1 && dcaEndMonth < maxMonth;
  const dcaMarkerX = getX(dcaEndMonth);

  return (
    <svg
      role="img"
      aria-label={chartAriaLabel}
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {yTicks.map((tick, idx) => {
        const y = getY(tick);
        return (
          <g key={idx}>
            <line
              x1={padLeft}
              y1={y}
              x2={width - padRight}
              y2={y}
              stroke="currentColor"
              strokeOpacity="0.14"
              strokeWidth="1"
            />
            <text
              x={padLeft - 8}
              y={y + 4}
              textAnchor="end"
              fill="currentColor"
              fillOpacity="0.7"
              fontSize="11"
            >
              {formatCompact(tick)}
            </text>
          </g>
        );
      })}

      {xTicks.map((yr) => {
        const x = getX(yr * 12);
        return (
          <g key={yr}>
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
              y={height - 16}
              textAnchor="middle"
              fill="currentColor"
              fillOpacity="0.7"
              fontSize="11"
            >
              {yearShortLabel}
              {yr}
            </text>
          </g>
        );
      })}

      <line
        x1={padLeft}
        y1={padTop + plotH}
        x2={width - padRight}
        y2={padTop + plotH}
        stroke="currentColor"
        strokeOpacity="0.3"
        strokeWidth="1"
      />

      {showDcaMarker && (
        <g>
          <line
            x1={dcaMarkerX}
            y1={padTop}
            x2={dcaMarkerX}
            y2={padTop + plotH}
            stroke="#059669"
            strokeOpacity="0.45"
            strokeDasharray="4 4"
            strokeWidth="1.2"
          />
          <text
            x={Math.min(Math.max(dcaMarkerX + 4, padLeft + 4), width - padRight - 80)}
            y={padTop + 12}
            fill="#059669"
            fontSize="10.5"
            fontWeight="600"
          >
            {dcaCompleteLabel}
          </text>
        </g>
      )}

      <path
        d={lumpPath}
        fill="none"
        stroke="#2563eb"
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d={dcaPath}
        fill="none"
        stroke="#059669"
        strokeWidth="2.5"
        strokeDasharray="6 4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {last && (
        <>
          <circle
            cx={getX(last.month)}
            cy={getY(last.lumpSumValue)}
            r="4.5"
            fill="#2563eb"
          />
          <circle
            cx={getX(last.month)}
            cy={getY(last.dcaTotalValue)}
            r="4.5"
            fill="#059669"
          />
        </>
      )}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT));

  const updateNumber = (field: NumericField) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const selectScenario = (scenario: DcaScenario) => {
    setForm((prev) => ({ ...prev, scenario }));
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_INPUT));
  };

  const sim = simulateDcaVsLumpSum(toInput(form));

  const formatMoney = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatSignedMoney = (value: number) => {
    const absVal = Math.abs(value);
    const formatted = formatMoney(absVal);
    if (absVal < 0.005) return formatted;
    return value > 0 ? `+${formatted}` : `−${formatted}`;
  };

  const formatCompact = (value: number) =>
    formatNumber(lang, value, {
      notation: Math.abs(value) >= 10000 ? 'compact' : 'standard',
      maximumFractionDigits: Math.abs(value) >= 10000 ? 1 : 0,
    });

  const formatPct = (pct: number) =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

  const formatSignedPct = (pct: number) => {
    const absVal = Math.abs(pct);
    const formatted = formatPct(absVal);
    if (absVal < 0.05) return formatted;
    return pct > 0 ? `+${formatted}` : `−${formatted}`;
  };

  const formatInt = (value: number) =>
    formatNumber(lang, value, { maximumFractionDigits: 0 });

  const scenarioLabel = (scenario: DcaScenario): string => {
    if (scenario === 'steady') return ui.scenarioSteady;
    if (scenario === 'earlyCrash') return ui.scenarioEarlyCrash;
    if (scenario === 'lateCrash') return ui.scenarioLateCrash;
    return ui.scenarioFlat;
  };

  const scenarioShortDesc = (scenario: DcaScenario, recoveryPct: number | null): string => {
    if (scenario === 'steady') return ui.scenarioDescSteady;
    if (scenario === 'flat') return ui.scenarioDescFlat;
    const rateText = recoveryPct !== null ? formatPct(recoveryPct) : '';
    const template =
      scenario === 'earlyCrash' ? ui.scenarioDescEarlyCrash : ui.scenarioDescLateCrash;
    return recoveryPct !== null
      ? template.replace('{rate}', rateText)
      : ui.scenarioDescSingleYearCrash;
  };

  const winnerLabel = (winner: DcaWinner): string => {
    if (winner === 'lumpSum') return ui.winnerLumpSum;
    if (winner === 'dca') return ui.winnerDca;
    return ui.winnerTie;
  };

  const maxMonthsLimit = (() => {
    const yrs = parseField(form.horizonYears);
    return Number.isInteger(yrs) && yrs >= LIMITS.minHorizonYears && yrs <= LIMITS.maxHorizonYears
      ? yrs * 12
      : LIMITS.maxHorizonYears * 12;
  })();

  const csv = sim.ok
    ? buildYearlyCsv(
        sim.data.yearlySchedule,
        {
          year: ui.yearCol,
          marketPrice: ui.marketIndexCol,
          lumpSumValue: ui.lumpSumCol,
          lumpSumGain: ui.lumpSumGainCol,
          dcaTotalValue: ui.dcaCol,
          dcaInvestedValue: ui.dcaInvestedCol,
          dcaCashValue: ui.dcaCashCol,
          dcaGain: ui.dcaGainCol,
          difference: ui.differenceCol,
        },
        csvLayoutFor(lang),
      )
    : '';

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <h2>{ui.inputsTitle}</h2>

          <label>
            {ui.totalCapital}
            <input
              type="number"
              min={LIMITS.minTotalCapital}
              max={LIMITS.maxTotalCapital}
              step="any"
              value={form.totalCapital}
              onChange={(e) => updateNumber('totalCapital')(e.target.value)}
            />
          </label>

          <div className="pair">
            <label>
              {ui.dcaMonths}
              <input
                type="number"
                min={LIMITS.minDcaMonths}
                max={maxMonthsLimit}
                step={1}
                value={form.dcaMonths}
                onChange={(e) => updateNumber('dcaMonths')(e.target.value)}
              />
            </label>
            <label>
              {ui.horizonYears}
              <input
                type="number"
                min={LIMITS.minHorizonYears}
                max={LIMITS.maxHorizonYears}
                step={1}
                value={form.horizonYears}
                onChange={(e) => updateNumber('horizonYears')(e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.annualReturnPct}
              <input
                type="number"
                min={LIMITS.minAnnualReturnPct}
                max={LIMITS.maxAnnualReturnPct}
                step="any"
                value={form.annualReturnPct}
                onChange={(e) => updateNumber('annualReturnPct')(e.target.value)}
              />
            </label>
            <label>
              {ui.cashApyPct}
              <input
                type="number"
                min={LIMITS.minCashApyPct}
                max={LIMITS.maxCashApyPct}
                step="any"
                value={form.cashApyPct}
                onChange={(e) => updateNumber('cashApyPct')(e.target.value)}
              />
            </label>
          </div>

          <div className="stack">
            <span>{ui.scenarioLabel}</span>
            <div className="actions" role="group" aria-label={ui.scenarioLabel}>
              {SCENARIOS.map((scenario) => {
                const active = form.scenario === scenario;
                return (
                  <button
                    key={scenario}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => selectScenario(scenario)}
                  >
                    {scenarioLabel(scenario)}
                  </button>
                );
              })}
            </div>
            {sim.ok && (
              <p className="meta">
                {scenarioShortDesc(sim.data.input.scenario, sim.data.recoveryAnnualReturnPct)}
              </p>
            )}
          </div>

          <div className="actions">
            <button type="button" className="btn" onClick={reset}>
              {ui.resetDefaults}
            </button>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.summaryTitle}</h2>
          {sim.ok ? (
            <div className="stack" aria-live="polite">
              <div className="stack">
                <span className="meta">
                  {ui.activeScenarioLabel}: <strong>{scenarioLabel(sim.data.active.scenario)}</strong>
                </span>
                <p>
                  <strong>{winnerLabel(sim.data.active.winner)}</strong>
                  {sim.data.active.winner !== 'tie' && (
                    <>
                      {' '}
                      <span dir="ltr">
                        ({formatMoney(Math.abs(sim.data.active.difference))},{' '}
                        {formatPct(Math.abs(sim.data.active.differencePct))})
                      </span>
                    </>
                  )}
                </p>
              </div>

              <div className="pair">
                <div className="stack">
                  <span>{ui.lumpSumFinalLabel}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(sim.data.active.lumpSumFinal)}
                  </span>
                  <span className="meta" dir="ltr">
                    {formatSignedMoney(sim.data.active.lumpSumGain)} (
                    {formatSignedPct(sim.data.active.lumpSumReturnPct)})
                  </span>
                </div>
                <div className="stack">
                  <span>{ui.dcaFinalLabel}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(sim.data.active.dcaFinal)}
                  </span>
                  <span className="meta" dir="ltr">
                    {formatSignedMoney(sim.data.active.dcaGain)} (
                    {formatSignedPct(sim.data.active.dcaReturnPct)})
                  </span>
                </div>
              </div>

              <div className="stack">
                <div className="row">
                  <span>{ui.monthlyTrancheLabel}</span>
                  <strong dir="ltr">{formatMoney(sim.data.monthlyTranche)}</strong>
                </div>
                <div className="row">
                  <span>{ui.differenceLabel}</span>
                  <strong dir="ltr">{formatSignedMoney(sim.data.active.difference)}</strong>
                </div>
                <div className="row">
                  <span>{ui.cashInterestLabel}</span>
                  <strong dir="ltr">{formatMoney(sim.data.active.dcaCashInterestEarned)}</strong>
                </div>
                <div className="row">
                  <span>{ui.avgCostLabel}</span>
                  <strong dir="ltr">
                    {formatMoney(sim.data.active.lumpSumAvgCost)} /{' '}
                    {formatMoney(sim.data.active.dcaAvgCost)}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.maxDrawdownLabel}</span>
                  <strong dir="ltr">
                    {formatPct(sim.data.active.lumpSumMaxDrawdownPct)} /{' '}
                    {formatPct(sim.data.active.dcaMaxDrawdownPct)}
                  </strong>
                </div>
              </div>

              <div className="actions">
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name="dca-vs-lump-sum.csv"
                  type="text/csv"
                />
                <Copy common={common} text={csv}>
                  {ui.copyCsv}
                </Copy>
              </div>

              <p className="meta">{ui.methodologyNote}</p>
              <p className="meta">{ui.disclaimer}</p>
            </div>
          ) : (
            <p role="alert">{ui['err_' + sim.error] ?? ui.err_invalidNumber}</p>
          )}
        </div>
      </div>

      {sim.ok && (
        <>
          <section className="panel stack">
            <div className="row">
              <h3>{ui.chartTitle}</h3>
              <div className="actions">
                <span className="row" style={{ gap: '0.4rem' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '14px',
                      height: '3px',
                      borderRadius: '2px',
                      background: '#2563eb',
                      display: 'inline-block',
                    }}
                  />
                  {ui.legendLumpSum}
                </span>
                <span className="row" style={{ gap: '0.4rem' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '14px',
                      height: '0',
                      borderTop: '3px dashed #059669',
                      display: 'inline-block',
                    }}
                  />
                  {ui.legendDca}
                </span>
              </div>
            </div>
            <ComparisonChart
              series={sim.data.monthlySeries}
              dcaMonths={sim.data.input.dcaMonths}
              horizonYears={sim.data.input.horizonYears}
              chartAriaLabel={ui.chartAriaLabel}
              formatCompact={formatCompact}
              yearShortLabel={ui.yearShortPrefix}
              dcaCompleteLabel={ui.dcaCompleteMarker}
            />
          </section>

          <section className="panel stack">
            <h3>{ui.scenarioComparisonTitle}</h3>
            <p className="meta">{ui.scenarioIllustrationNote}</p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.scenarioCol}</th>
                    <th>{ui.lumpSumCol}</th>
                    <th>{ui.dcaCol}</th>
                    <th>{ui.differenceCol}</th>
                    <th>{ui.dcaAvgCostCol}</th>
                    <th>{ui.drawdownPairCol}</th>
                    <th>{ui.outcomeCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {sim.data.scenarios.map((row) => {
                    const isSelected = row.scenario === sim.data.input.scenario;
                    return (
                      <tr
                        key={row.scenario}
                        aria-current={isSelected ? 'true' : undefined}
                        style={
                          isSelected
                            ? { fontWeight: 600, background: 'rgba(37, 99, 235, 0.08)' }
                            : undefined
                        }
                      >
                        <td>
                          <button
                            type="button"
                            className={isSelected ? 'btn primary' : 'btn'}
                            aria-pressed={isSelected}
                            onClick={() => selectScenario(row.scenario)}
                          >
                            {scenarioLabel(row.scenario)}
                          </button>
                        </td>
                        <td dir="ltr">{formatMoney(row.lumpSumFinal)}</td>
                        <td dir="ltr">{formatMoney(row.dcaFinal)}</td>
                        <td dir="ltr">{formatSignedMoney(row.difference)}</td>
                        <td dir="ltr">{formatMoney(row.dcaAvgCost)}</td>
                        <td dir="ltr">
                          {formatPct(row.lumpSumMaxDrawdownPct)} /{' '}
                          {formatPct(row.dcaMaxDrawdownPct)}
                        </td>
                        <td>{winnerLabel(row.winner)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel stack">
            <h3>{ui.yearlyTableTitle}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.yearCol}</th>
                    <th>{ui.marketIndexCol}</th>
                    <th>{ui.lumpSumCol}</th>
                    <th>{ui.lumpSumGainCol}</th>
                    <th>{ui.dcaCol}</th>
                    <th>{ui.dcaInvestedCol}</th>
                    <th>{ui.dcaCashCol}</th>
                    <th>{ui.dcaGainCol}</th>
                    <th>{ui.differenceCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {sim.data.yearlySchedule.map((row) => (
                    <tr key={row.year}>
                      <td dir="ltr">{formatInt(row.year)}</td>
                      <td dir="ltr">{formatMoney(row.marketPrice)}</td>
                      <td dir="ltr">{formatMoney(row.lumpSumValue)}</td>
                      <td dir="ltr">{formatSignedMoney(row.lumpSumGain)}</td>
                      <td dir="ltr">{formatMoney(row.dcaTotalValue)}</td>
                      <td dir="ltr">{formatMoney(row.dcaInvestedValue)}</td>
                      <td dir="ltr">{formatMoney(row.dcaCashValue)}</td>
                      <td dir="ltr">{formatSignedMoney(row.dcaGain)}</td>
                      <td dir="ltr">{formatSignedMoney(row.difference)}</td>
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
