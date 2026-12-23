import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildScheduleCsv,
  calculateMortgagePayoff,
  DEFAULT_INPUT,
  LIMITS,
  TERM_PRESETS,
  type BalanceSeriesPoint,
  type MortgagePayoffInput,
} from './mortgage';

type NumericField =
  | 'loanBalance'
  | 'annualRatePct'
  | 'remainingTermYears'
  | 'extraMonthly'
  | 'extraYearly'
  | 'extraOneTime'
  | 'extraOneTimeMonth';

type FormState = Record<NumericField, string> & {
  biweeklyMode: boolean;
};

type ScheduleView = 'yearly' | 'monthly';

function toFormState(input: MortgagePayoffInput): FormState {
  return {
    loanBalance: String(input.loanBalance),
    annualRatePct: String(input.annualRatePct),
    remainingTermYears: String(input.remainingTermYears),
    extraMonthly: String(input.extraMonthly),
    extraYearly: String(input.extraYearly),
    extraOneTime: String(input.extraOneTime),
    extraOneTimeMonth: String(input.extraOneTimeMonth),
    biweeklyMode: input.biweeklyMode,
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toInput(form: FormState): MortgagePayoffInput {
  return {
    loanBalance: parseField(form.loanBalance),
    annualRatePct: parseField(form.annualRatePct),
    remainingTermYears: parseField(form.remainingTermYears),
    extraMonthly: parseField(form.extraMonthly),
    extraYearly: parseField(form.extraYearly),
    extraOneTime: parseField(form.extraOneTime),
    extraOneTimeMonth: parseField(form.extraOneTimeMonth),
    biweeklyMode: form.biweeklyMode,
  };
}

function buildPolyline(
  series: BalanceSeriesPoint[],
  accessor: (p: BalanceSeriesPoint) => number,
  maxYear: number,
  maxBalance: number,
  padLeft: number,
  padTop: number,
  plotW: number,
  plotH: number,
): string {
  const safeMaxYear = Math.max(1, maxYear);
  const safeMaxBalance = Math.max(1, maxBalance);
  return series
    .map((point) => {
      const x = padLeft + (point.year / safeMaxYear) * plotW;
      const y = padTop + plotH - (accessor(point) / safeMaxBalance) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function BalanceChart({
  series,
  maxBalance,
  maxYear,
  acceleratedPayoffYears,
  ariaLabel,
  formatCompact,
  formatInt,
}: {
  series: BalanceSeriesPoint[];
  maxBalance: number;
  maxYear: number;
  acceleratedPayoffYears: number;
  ariaLabel: string;
  formatCompact: (value: number) => string;
  formatInt: (value: number) => string;
}) {
  const width = 640;
  const height = 260;
  const padLeft = 64;
  const padRight = 20;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const safeMaxYear = Math.max(1, maxYear);
  const safeMaxBalance = Math.max(1, maxBalance);

  const stdPoints = buildPolyline(
    series,
    (p) => p.standardBalance,
    safeMaxYear,
    safeMaxBalance,
    padLeft,
    padTop,
    plotW,
    plotH,
  );
  const accPoints = buildPolyline(
    series,
    (p) => p.acceleratedBalance,
    safeMaxYear,
    safeMaxBalance,
    padLeft,
    padTop,
    plotW,
    plotH,
  );

  const accAreaPoints = [
    `${padLeft.toFixed(1)},${(padTop + plotH).toFixed(1)}`,
    accPoints,
    `${(padLeft + plotW).toFixed(1)},${(padTop + plotH).toFixed(1)}`,
  ].join(' ');

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const tickStep = safeMaxYear <= 10 ? 2 : safeMaxYear <= 20 ? 4 : safeMaxYear <= 35 ? 5 : 10;
  const xTicks: number[] = [];
  for (let y = 0; y < safeMaxYear; y += tickStep) {
    xTicks.push(y);
  }
  if (xTicks[xTicks.length - 1] !== safeMaxYear) {
    xTicks.push(safeMaxYear);
  }

  const payoffX = padLeft + (Math.min(acceleratedPayoffYears, safeMaxYear) / safeMaxYear) * plotW;
  const payoffY = padTop + plotH;

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: '100%', height: 'auto', display: 'block', maxWidth: '100%' }}
    >
      {yTicks.map((ratio) => {
        const y = padTop + plotH - ratio * plotH;
        const val = maxBalance * ratio;
        return (
          <g key={ratio}>
            <line
              x1={padLeft}
              y1={y}
              x2={padLeft + plotW}
              y2={y}
              stroke="currentColor"
              strokeOpacity={ratio === 0 ? 0.35 : 0.14}
              strokeWidth={1}
            />
            <text
              x={padLeft - 8}
              y={y + 4}
              textAnchor="end"
              fontSize={11}
              fill="currentColor"
              fillOpacity={0.72}
            >
              {formatCompact(val)}
            </text>
          </g>
        );
      })}

      {xTicks.map((yr) => {
        const x = padLeft + (yr / safeMaxYear) * plotW;
        return (
          <g key={yr}>
            <line
              x1={x}
              y1={padTop + plotH}
              x2={x}
              y2={padTop + plotH + 5}
              stroke="currentColor"
              strokeOpacity={0.35}
              strokeWidth={1}
            />
            <text
              x={x}
              y={padTop + plotH + 19}
              textAnchor="middle"
              fontSize={11}
              fill="currentColor"
              fillOpacity={0.72}
            >
              {formatInt(yr)}
            </text>
          </g>
        );
      })}

      <polygon points={accAreaPoints} fill="#2563eb" fillOpacity={0.1} />

      <polyline
        fill="none"
        stroke="#64748b"
        strokeWidth={2.25}
        strokeDasharray="6 4"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={stdPoints}
      />

      <polyline
        fill="none"
        stroke="#2563eb"
        strokeWidth={2.75}
        strokeLinejoin="round"
        strokeLinecap="round"
        points={accPoints}
      />

      <circle cx={payoffX} cy={payoffY} r={4.5} fill="#2563eb" stroke="#ffffff" strokeWidth={1.5} />
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT));
  const [scheduleView, setScheduleView] = useState<ScheduleView>('yearly');

  const updateNumber = (field: NumericField) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_INPUT));
    setScheduleView('yearly');
  };

  const calc = calculateMortgagePayoff(toInput(form));

  const formatMoney = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatCompact = (value: number) =>
    formatNumber(lang, value, { notation: 'compact', maximumFractionDigits: 1 });

  const formatInt = (value: number) => formatNumber(lang, value, { maximumFractionDigits: 0 });

  const formatDuration = (totalMonths: number) => {
    const yrs = Math.floor(totalMonths / 12);
    const mos = totalMonths % 12;
    if (yrs > 0 && mos > 0) {
      return `${formatInt(yrs)} ${ui.yearsUnit} ${formatInt(mos)} ${ui.monthsUnit}`;
    }
    if (yrs > 0) {
      return `${formatInt(yrs)} ${ui.yearsUnit}`;
    }
    return `${formatInt(mos)} ${ui.monthsUnit}`;
  };

  const termPresetLabel = (term: (typeof TERM_PRESETS)[number]) =>
    ui[`termPreset${term}`] ?? String(term);

  const parsedYears = parseField(form.remainingTermYears);
  const maxOneTimeMonth =
    Number.isInteger(parsedYears) && parsedYears >= LIMITS.minRemainingTermYears
      ? parsedYears * 12
      : LIMITS.maxRemainingTermYears * 12;

  const csv = calc.ok
    ? buildScheduleCsv(
        calc.data.monthlySchedule,
        {
          month: ui.monthCol,
          year: ui.yearCol,
          startingBalance: ui.startingBalanceCol,
          basePayment: ui.basePaymentCol,
          extraPayment: ui.extraPaymentCol,
          totalPayment: ui.totalPaymentCol,
          principal: ui.principalCol,
          interest: ui.interestCol,
          endingBalance: ui.endingBalanceCol,
        },
        csvLayoutFor(lang),
      )
    : '';

  const hasSavings =
    calc.ok &&
    (calc.data.monthsSaved > 0 ||
      calc.data.interestSaved > 0 ||
      calc.data.acceleratedTotalExtraPaid > 0);

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <h2>{ui.inputsTitle}</h2>

          <div className="pair">
            <label>
              {ui.loanBalance}
              <input
                type="number"
                min={LIMITS.minLoanBalance}
                max={LIMITS.maxLoanBalance}
                step="any"
                value={form.loanBalance}
                onChange={(e) => updateNumber('loanBalance')(e.target.value)}
              />
            </label>
            <label>
              {ui.annualRatePct}
              <input
                type="number"
                min={LIMITS.minAnnualRatePct}
                max={LIMITS.maxAnnualRatePct}
                step="any"
                value={form.annualRatePct}
                onChange={(e) => updateNumber('annualRatePct')(e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.remainingTermYears}
              <input
                type="number"
                min={LIMITS.minRemainingTermYears}
                max={LIMITS.maxRemainingTermYears}
                step={1}
                value={form.remainingTermYears}
                onChange={(e) => updateNumber('remainingTermYears')(e.target.value)}
              />
            </label>
            <label>
              {ui.extraMonthly}
              <input
                type="number"
                min={LIMITS.minExtraMonthly}
                max={LIMITS.maxExtraMonthly}
                step="any"
                value={form.extraMonthly}
                onChange={(e) => updateNumber('extraMonthly')(e.target.value)}
              />
            </label>
          </div>

          <div className="actions">
            {TERM_PRESETS.map((term) => {
              const active = parsedYears === term;
              return (
                <button
                  key={term}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => updateNumber('remainingTermYears')(String(term))}
                >
                  {termPresetLabel(term)}
                </button>
              );
            })}
          </div>

          <div className="pair">
            <label>
              {ui.extraYearly}
              <input
                type="number"
                min={LIMITS.minExtraYearly}
                max={LIMITS.maxExtraYearly}
                step="any"
                value={form.extraYearly}
                onChange={(e) => updateNumber('extraYearly')(e.target.value)}
              />
            </label>
            <label>
              {ui.extraOneTime}
              <input
                type="number"
                min={LIMITS.minExtraOneTime}
                max={LIMITS.maxExtraOneTime}
                step="any"
                value={form.extraOneTime}
                onChange={(e) => updateNumber('extraOneTime')(e.target.value)}
              />
            </label>
          </div>

          <label>
            {ui.extraOneTimeMonth}
            <input
              type="number"
              min={LIMITS.minOneTimeMonth}
              max={maxOneTimeMonth}
              step={1}
              value={form.extraOneTimeMonth}
              onChange={(e) => updateNumber('extraOneTimeMonth')(e.target.value)}
            />
          </label>

          <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
            <input
              type="checkbox"
              checked={form.biweeklyMode}
              onChange={(e) => setForm((prev) => ({ ...prev, biweeklyMode: e.target.checked }))}
            />
            <span>{ui.biweeklyMode}</span>
          </label>

          <div className="actions">
            <button type="button" className="btn" onClick={reset}>
              {ui.resetDefaults}
            </button>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.savingsTitle}</h2>
          {calc.ok ? (
            <div className="stack" aria-live="polite">
              <div className="pair">
                <div className="stack">
                  <span>{ui.interestSavedLabel}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(calc.data.interestSaved)}
                  </span>
                </div>
                <div className="stack">
                  <span>{ui.timeSavedLabel}</span>
                  <span className="stat" dir="ltr">
                    {formatDuration(calc.data.monthsSaved)}
                  </span>
                  <span className="meta" dir="ltr">
                    {formatInt(calc.data.monthsSaved)} {ui.monthsUnit}
                  </span>
                </div>
              </div>

              {!hasSavings && <p className="meta">{ui.noExtraNotice}</p>}

              <div className="stack">
                <div className="row">
                  <span>{ui.baseMonthlyLabel}</span>
                  <strong dir="ltr">
                    {formatMoney(calc.data.baseMonthlyPayment)} {ui.perMonthUnit}
                  </strong>
                </div>
                {calc.data.biweeklyMode && (
                  <>
                    <div className="row">
                      <span>{ui.rowBiweeklyHalf}</span>
                      <strong dir="ltr">{formatMoney(calc.data.biweeklyHalfPayment)}</strong>
                    </div>
                    <div className="row">
                      <span>{ui.rowBiweeklyAnnualExtra}</span>
                      <strong dir="ltr">{formatMoney(calc.data.biweeklyAnnualExtra)}</strong>
                    </div>
                  </>
                )}
              </div>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.metricCol}</th>
                      <th>{ui.standardCol}</th>
                      <th>{ui.acceleratedCol}</th>
                      <th>{ui.differenceCol}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>{ui.rowPayoffTime}</td>
                      <td dir="ltr">{formatDuration(calc.data.standardPayoffMonths)}</td>
                      <td dir="ltr">{formatDuration(calc.data.acceleratedPayoffMonths)}</td>
                      <td dir="ltr">{formatDuration(calc.data.monthsSaved)}</td>
                    </tr>
                    <tr>
                      <td>{ui.rowTotalInterest}</td>
                      <td dir="ltr">{formatMoney(calc.data.standardTotalInterest)}</td>
                      <td dir="ltr">{formatMoney(calc.data.acceleratedTotalInterest)}</td>
                      <td dir="ltr">{formatMoney(calc.data.interestSaved)}</td>
                    </tr>
                    <tr>
                      <td>{ui.rowExtraPrincipal}</td>
                      <td dir="ltr">{formatMoney(0)}</td>
                      <td dir="ltr">{formatMoney(calc.data.acceleratedTotalExtraPaid)}</td>
                      <td dir="ltr">{formatMoney(calc.data.acceleratedTotalExtraPaid)}</td>
                    </tr>
                    <tr>
                      <td>{ui.rowTotalPaid}</td>
                      <td dir="ltr">{formatMoney(calc.data.standardTotalPaid)}</td>
                      <td dir="ltr">{formatMoney(calc.data.acceleratedTotalPaid)}</td>
                      <td dir="ltr">{formatMoney(calc.data.interestSaved)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="actions">
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name="mortgage-payoff-schedule.csv"
                  type="text/csv"
                />
                <Copy common={common} text={csv}>
                  {ui.copyCsv}
                </Copy>
              </div>

              <p className="meta">{ui.formulaNote}</p>
              <p className="meta">{ui.disclaimer}</p>
            </div>
          ) : (
            <p role="alert">{ui['err_' + calc.error] ?? ui.err_invalidNumber}</p>
          )}
        </div>
      </div>

      {calc.ok && (
        <>
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              <h3>{ui.chartTitle}</h3>
              <div className="actions" style={{ gap: '1rem' }}>
                <span className="row" style={{ gap: '0.4rem' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '18px',
                      height: '0',
                      borderTop: '2.5px dashed #64748b',
                      display: 'inline-block',
                    }}
                  />
                  <span className="meta">{ui.standardLoanLabel}</span>
                </span>
                <span className="row" style={{ gap: '0.4rem' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '18px',
                      height: '0',
                      borderTop: '2.75px solid #2563eb',
                      display: 'inline-block',
                    }}
                  />
                  <span className="meta">{ui.acceleratedLoanLabel}</span>
                </span>
              </div>
            </div>

            <BalanceChart
              series={calc.data.balanceSeries}
              maxBalance={calc.data.loanBalance}
              maxYear={calc.data.remainingTermYears}
              acceleratedPayoffYears={calc.data.acceleratedPayoffMonths / 12}
              ariaLabel={ui.chartAriaLabel}
              formatCompact={formatCompact}
              formatInt={formatInt}
            />
            <p className="meta" style={{ textAlign: 'center', margin: 0 }}>
              {ui.chartYearAxisLabel}
            </p>
          </section>

          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              <h3>{ui.scheduleTitle}</h3>
              <div className="actions">
                <button
                  type="button"
                  className={scheduleView === 'yearly' ? 'btn primary' : 'btn'}
                  aria-pressed={scheduleView === 'yearly'}
                  onClick={() => setScheduleView('yearly')}
                >
                  {ui.viewYearly}
                </button>
                <button
                  type="button"
                  className={scheduleView === 'monthly' ? 'btn primary' : 'btn'}
                  aria-pressed={scheduleView === 'monthly'}
                  onClick={() => setScheduleView('monthly')}
                >
                  {ui.viewMonthly}
                </button>
              </div>
            </div>

            <div className="table-scroll">
              {scheduleView === 'yearly' ? (
                <table>
                  <thead>
                    <tr>
                      <th>{ui.periodCol}</th>
                      <th>{ui.startingBalanceCol}</th>
                      <th>{ui.principalCol}</th>
                      <th>{ui.interestCol}</th>
                      <th>{ui.extraPaymentCol}</th>
                      <th>{ui.totalPaymentCol}</th>
                      <th>{ui.endingBalanceCol}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calc.data.yearlySchedule.map((row) => (
                      <tr key={row.year}>
                        <td>
                          {ui.yearLabel} <span dir="ltr">{formatInt(row.year)}</span>
                        </td>
                        <td dir="ltr">{formatMoney(row.startingBalance)}</td>
                        <td dir="ltr">{formatMoney(row.principal)}</td>
                        <td dir="ltr">{formatMoney(row.interest)}</td>
                        <td dir="ltr">{formatMoney(row.extraPayment)}</td>
                        <td dir="ltr">{formatMoney(row.totalPayment)}</td>
                        <td dir="ltr">{formatMoney(row.endingBalance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>{ui.monthCol}</th>
                      <th>{ui.startingBalanceCol}</th>
                      <th>{ui.basePaymentCol}</th>
                      <th>{ui.extraPaymentCol}</th>
                      <th>{ui.principalCol}</th>
                      <th>{ui.interestCol}</th>
                      <th>{ui.totalPaymentCol}</th>
                      <th>{ui.endingBalanceCol}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calc.data.monthlySchedule.map((row) => (
                      <tr key={row.month}>
                        <td dir="ltr">{formatInt(row.month)}</td>
                        <td dir="ltr">{formatMoney(row.startingBalance)}</td>
                        <td dir="ltr">{formatMoney(row.basePayment)}</td>
                        <td dir="ltr">{formatMoney(row.extraPayment)}</td>
                        <td dir="ltr">{formatMoney(row.principal)}</td>
                        <td dir="ltr">{formatMoney(row.interest)}</td>
                        <td dir="ltr">{formatMoney(row.totalPayment)}</td>
                        <td dir="ltr">{formatMoney(row.endingBalance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
