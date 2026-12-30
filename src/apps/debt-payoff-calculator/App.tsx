import { useRef, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildPayoffCsv,
  calculateDebtPayoff,
  DEFAULT_INPUT,
  LIMITS,
  nextDebtName,
  type CombinedSeriesPoint,
  type DebtInput,
  type StrategyId,
  type StrategySummary,
} from './debt';

type EditableDebt = {
  id: string;
  name: string;
  balance: string;
  aprPct: string;
  minPayment: string;
};

function createDefaultDebts(ui: Record<string, string>): EditableDebt[] {
  const defaultNames = [ui.defaultDebt1, ui.defaultDebt2, ui.defaultDebt3];
  return DEFAULT_INPUT.debts.map((debt, index) => ({
    id: debt.id,
    name: defaultNames[index] ?? debt.name,
    balance: String(debt.balance),
    aprPct: String(debt.aprPct),
    minPayment: String(debt.minPayment),
  }));
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toDebtInputs(rows: readonly EditableDebt[]): DebtInput[] {
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    balance: parseField(row.balance),
    aprPct: parseField(row.aprPct),
    minPayment: parseField(row.minPayment),
  }));
}

function buildPolylinePoints(
  series: readonly CombinedSeriesPoint[],
  accessor: (point: CombinedSeriesPoint) => number | null,
  maxMonths: number,
  maxBalance: number,
  padLeft: number,
  padTop: number,
  plotW: number,
  plotH: number,
): string {
  const safeMaxM = Math.max(1, maxMonths);
  const safeMaxB = Math.max(1, maxBalance);
  const simulated = series.filter((pt) => accessor(pt) !== null);
  const step = Math.max(1, Math.floor(simulated.length / 200));
  const coords: string[] = [];

  for (let i = 0; i < simulated.length; i += step) {
    const pt = simulated[i];
    const x = padLeft + (pt.month / safeMaxM) * plotW;
    const y = padTop + plotH - (Math.min(accessor(pt) ?? 0, safeMaxB) / safeMaxB) * plotH;
    coords.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }

  const last = simulated[simulated.length - 1];
  if (last && (simulated.length - 1) % step !== 0) {
    const x = padLeft + (last.month / safeMaxM) * plotW;
    const y = padTop + plotH - (Math.min(accessor(last) ?? 0, safeMaxB) / safeMaxB) * plotH;
    coords.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }

  return coords.join(' ');
}

function getFirstPayoffMonth(summary: StrategySummary): number | null {
  const first = summary.payoffOrder[0];
  return first ? first.payoffMonth : null;
}

export default function App({ lang, ui, common }: AppProps) {
  const nextIdRef = useRef(DEFAULT_INPUT.debts.length + 1);
  const [debts, setDebts] = useState<EditableDebt[]>(() => createDefaultDebts(ui));
  const [extraPayment, setExtraPayment] = useState<string>(() =>
    String(DEFAULT_INPUT.extraMonthlyPayment),
  );
  const [activeTab, setActiveTab] = useState<StrategyId>('avalanche');

  const formatMoney = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatCompactMoney = (value: number) =>
    formatNumber(lang, value, { maximumFractionDigits: 0 });

  const formatPct = (pct: number) =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    });

  const formatInt = (value: number) => formatNumber(lang, value, { maximumFractionDigits: 0 });

  const updateDebt = (
    id: string,
    field: keyof Omit<EditableDebt, 'id'>,
    value: string,
  ) => {
    setDebts((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    );
  };

  const addDebt = () => {
    if (debts.length >= LIMITS.maxDebts) return;
    const idNum = nextIdRef.current++;
    setDebts((prev) => [
      ...prev,
      {
        id: `debt-${idNum}`,
        name: nextDebtName(
          ui.newDebtDefaultName,
          prev.map((row) => row.name),
        ),
        balance: '1000',
        aprPct: '19.9',
        minPayment: '35',
      },
    ]);
  };

  const removeDebt = (id: string) => {
    if (debts.length <= LIMITS.minDebts) return;
    setDebts((prev) => prev.filter((row) => row.id !== id));
  };

  const resetDefaults = () => {
    nextIdRef.current = DEFAULT_INPUT.debts.length + 1;
    setDebts(createDefaultDebts(ui));
    setExtraPayment(String(DEFAULT_INPUT.extraMonthlyPayment));
    setActiveTab('avalanche');
  };

  const calc = calculateDebtPayoff({
    debts: toDebtInputs(debts),
    extraMonthlyPayment: parseField(extraPayment),
  });

  const csv = calc.ok
    ? buildPayoffCsv(
        calc.data.combinedSeries,
        {
          month: ui.csvMonth,
          avalancheBalance: ui.csvAvalancheBalance,
          avalancheInterest: ui.csvAvalancheInterest,
          snowballBalance: ui.csvSnowballBalance,
          snowballInterest: ui.csvSnowballInterest,
          minimumsBalance: ui.csvMinimumsBalance,
          minimumsInterest: ui.csvMinimumsInterest,
        },
        csvLayoutFor(lang),
      )
    : '';

  const renderStrategyCard = (
    summary: StrategySummary,
    title: string,
    subtitle: string,
    badge: string | null,
    accentColor: string,
  ) => {
    const isHighlighted = badge !== null;
    return (
      <div
        key={summary.id}
        className="panel stack"
        style={{
          borderTop: `3px solid ${accentColor}`,
          background: isHighlighted ? 'rgba(37, 99, 235, 0.04)' : undefined,
        }}
      >
        <div className="row" style={{ alignItems: 'flex-start', gap: '0.5rem' }}>
          <div className="stack" style={{ gap: '0.15rem' }}>
            <h3>{title}</h3>
            <span className="meta">{subtitle}</span>
          </div>
          {summary.unreachable ? (
            <span
              className="meta"
              style={{
                padding: '0.15rem 0.5rem',
                borderRadius: '999px',
                background: 'rgba(220, 38, 38, 0.14)',
                color: '#b91c1c',
                fontWeight: 600,
              }}
            >
              {ui.unreachableBadge}
            </span>
          ) : (
            badge && (
              <span
                className="meta"
                style={{
                  padding: '0.15rem 0.5rem',
                  borderRadius: '999px',
                  background: 'rgba(37, 99, 235, 0.14)',
                  color: accentColor,
                  fontWeight: 600,
                }}
              >
                {badge}
              </span>
            )
          )}
        </div>

        <div className="stack" style={{ gap: '0.25rem' }}>
          <span className="meta">{ui.payoffTimeLabel}</span>
          <span className="stat" dir="ltr">
            {summary.unreachable
              ? ui.notPaidOffLabel
              : `${formatInt(summary.monthsToPayoff)} ${ui.monthsUnit}`}
          </span>
        </div>

        <div className="stack" style={{ gap: '0.35rem' }}>
          {summary.paidOff && (
            <>
              <div className="row">
                <span>{ui.totalInterestLabel}</span>
                <strong dir="ltr">{formatMoney(summary.totalInterest)}</strong>
              </div>
              <div className="row">
                <span>{ui.totalPaidLabel}</span>
                <strong dir="ltr">{formatMoney(summary.totalPaid)}</strong>
              </div>
            </>
          )}
          {summary.id !== 'minimums' && summary.interestSavedVsMinimum !== null && (
            <div className="row">
              <span>{ui.savedVsMinimumLabel}</span>
              <strong dir="ltr" style={{ color: '#15803d' }}>
                {formatMoney(summary.interestSavedVsMinimum)}
              </strong>
            </div>
          )}
          {summary.id !== 'minimums' && summary.monthsSavedVsMinimum !== null && (
            <div className="row">
              <span>{ui.monthsSavedLabel}</span>
              <strong dir="ltr" style={{ color: '#15803d' }}>
                {formatInt(summary.monthsSavedVsMinimum)} {ui.monthsUnit}
              </strong>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderChart = () => {
    if (!calc.ok) return null;
    const { combinedSeries, maxSimulatedMonths, totalBalance } = calc.data;
    const width = 680;
    const height = 280;
    const padLeft = 64;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 42;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    let maxBal = totalBalance;
    for (const pt of combinedSeries) {
      maxBal = Math.max(maxBal, pt.avalancheBalance ?? 0);
      maxBal = Math.max(maxBal, pt.snowballBalance ?? 0);
      maxBal = Math.max(maxBal, pt.minimumsBalance ?? 0);
    }
    if (maxBal <= 0) maxBal = 1;

    const yTicks = 4;
    const xTicks = Math.min(6, Math.max(1, maxSimulatedMonths));

    const avalanchePts = buildPolylinePoints(
      combinedSeries,
      (p) => p.avalancheBalance,
      maxSimulatedMonths,
      maxBal,
      padLeft,
      padTop,
      plotW,
      plotH,
    );
    const snowballPts = buildPolylinePoints(
      combinedSeries,
      (p) => p.snowballBalance,
      maxSimulatedMonths,
      maxBal,
      padLeft,
      padTop,
      plotW,
      plotH,
    );
    const minimumsPts = buildPolylinePoints(
      combinedSeries,
      (p) => p.minimumsBalance,
      maxSimulatedMonths,
      maxBal,
      padLeft,
      padTop,
      plotW,
      plotH,
    );

    return (
      <section className="panel stack">
        <h3>{ui.chartTitle}</h3>
        <div
          className="actions"
          style={{ gap: '1rem', fontSize: '0.9rem', flexWrap: 'wrap' }}
        >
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
            {ui.chartLegendAvalanche}
          </span>
          <span className="row" style={{ gap: '0.4rem' }}>
            <span
              aria-hidden="true"
              style={{
                width: '18px',
                height: '0px',
                borderTop: '3px dashed #16a34a',
                display: 'inline-block',
              }}
            />
            {ui.chartLegendSnowball}
          </span>
          <span className="row" style={{ gap: '0.4rem' }}>
            <span
              aria-hidden="true"
              style={{
                width: '18px',
                height: '0px',
                borderTop: '3px dotted #64748b',
                display: 'inline-block',
              }}
            />
            {ui.chartLegendMinimums}
          </span>
        </div>

        <svg
          role="img"
          aria-label={ui.chartAriaLabel}
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          style={{ display: 'block', height: 'auto', maxWidth: '100%' }}
        >
          {Array.from({ length: yTicks + 1 }, (_, i) => {
            const frac = i / yTicks;
            const y = padTop + plotH - frac * plotH;
            const val = maxBal * frac;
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
                  fillOpacity="0.7"
                >
                  {formatCompactMoney(val)}
                </text>
              </g>
            );
          })}

          {Array.from({ length: xTicks + 1 }, (_, i) => {
            const m = Math.round((maxSimulatedMonths * i) / xTicks);
            const x = padLeft + (m / Math.max(1, maxSimulatedMonths)) * plotW;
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
                  fillOpacity="0.7"
                >
                  {`${ui.chartMonthPrefix} ${formatInt(m)}`}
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
            strokeOpacity="0.3"
            strokeWidth="1"
          />
          <line
            x1={padLeft}
            y1={padTop + plotH}
            x2={padLeft + plotW}
            y2={padTop + plotH}
            stroke="currentColor"
            strokeOpacity="0.3"
            strokeWidth="1"
          />

          <text
            x={padLeft + plotW / 2}
            y={height - 4}
            textAnchor="middle"
            fontSize="11"
            fill="currentColor"
            fillOpacity="0.75"
          >
            {ui.chartMonthAxis}
          </text>

          <polyline
            fill="none"
            stroke="#64748b"
            strokeWidth="2"
            strokeDasharray="3 4"
            strokeLinejoin="round"
            points={minimumsPts}
          />
          <polyline
            fill="none"
            stroke="#16a34a"
            strokeWidth="2.5"
            strokeDasharray="7 4"
            strokeLinejoin="round"
            points={snowballPts}
          />
          <polyline
            fill="none"
            stroke="#2563eb"
            strokeWidth="2.5"
            strokeLinejoin="round"
            points={avalanchePts}
          />
        </svg>
      </section>
    );
  };

  const activeSummary: StrategySummary | null = calc.ok ? calc.data[activeTab] : null;
  const anyUnreachable =
    calc.ok &&
    (calc.data.avalanche.unreachable ||
      calc.data.snowball.unreachable ||
      calc.data.minimums.unreachable);

  const avalancheFirstMonth = calc.ok ? getFirstPayoffMonth(calc.data.avalanche) : null;
  const snowballFirstMonth = calc.ok ? getFirstPayoffMonth(calc.data.snowball) : null;
  const snowballQuickerFirstWin =
    snowballFirstMonth !== null &&
    (avalancheFirstMonth === null || snowballFirstMonth < avalancheFirstMonth);

  const errorMessage = !calc.ok
    ? `${calc.debtIndex !== undefined ? `${ui.err_rowPrefix} ${calc.debtIndex + 1}: ` : ''}${
        ui['err_' + calc.error] ?? ui.err_invalidNumber
      }`
    : null;

  return (
    <div className="stack">
      <section className="panel stack">
        <div className="row">
          <h2>{ui.inputsTitle}</h2>
          <div className="actions">
            <button
              type="button"
              className="btn"
              onClick={addDebt}
              disabled={debts.length >= LIMITS.maxDebts}
            >
              {ui.addDebt}
            </button>
            <button type="button" className="btn" onClick={resetDefaults}>
              {ui.resetDefaults}
            </button>
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.debtNameCol}</th>
                <th>{ui.balanceCol}</th>
                <th>{ui.aprCol}</th>
                <th>{ui.minPaymentCol}</th>
                <th>{ui.actionsCol}</th>
              </tr>
            </thead>
            <tbody>
              {debts.map((debt, index) => (
                <tr key={debt.id}>
                  <td>
                    <input
                      type="text"
                      aria-label={`${ui.debtNameCol} ${index + 1}`}
                      maxLength={LIMITS.maxNameLength}
                      placeholder={ui.debtNamePlaceholder}
                      value={debt.name}
                      onChange={(e) => updateDebt(debt.id, 'name', e.target.value)}
                      style={{ minWidth: '8.5rem' }}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      aria-label={`${ui.balanceCol} ${index + 1}`}
                      min={LIMITS.minBalance}
                      max={LIMITS.maxBalance}
                      step="any"
                      value={debt.balance}
                      onChange={(e) => updateDebt(debt.id, 'balance', e.target.value)}
                      style={{ minWidth: '6.5rem' }}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      aria-label={`${ui.aprCol} ${index + 1}`}
                      min={LIMITS.minAprPct}
                      max={LIMITS.maxAprPct}
                      step="any"
                      value={debt.aprPct}
                      onChange={(e) => updateDebt(debt.id, 'aprPct', e.target.value)}
                      style={{ minWidth: '5rem' }}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      aria-label={`${ui.minPaymentCol} ${index + 1}`}
                      min={LIMITS.minMinPayment}
                      max={LIMITS.maxMinPayment}
                      step="any"
                      value={debt.minPayment}
                      onChange={(e) => updateDebt(debt.id, 'minPayment', e.target.value)}
                      style={{ minWidth: '5.5rem' }}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn"
                      aria-label={`${ui.removeDebt} ${debt.name || index + 1}`}
                      disabled={debts.length <= LIMITS.minDebts}
                      onClick={() => removeDebt(debt.id)}
                    >
                      {ui.removeDebt}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pair">
          <label>
            {ui.extraMonthlyPayment}
            <input
              type="number"
              min={LIMITS.minExtraPayment}
              max={LIMITS.maxExtraPayment}
              step="any"
              value={extraPayment}
              onChange={(e) => setExtraPayment(e.target.value)}
            />
          </label>

          {calc.ok && (
            <div className="stack" style={{ justifyContent: 'center', gap: '0.3rem' }}>
              <div className="row">
                <span>{ui.totalBalanceLabel}</span>
                <strong dir="ltr">{formatMoney(calc.data.totalBalance)}</strong>
              </div>
              <div className="row">
                <span>{ui.totalMinPaymentLabel}</span>
                <strong dir="ltr">
                  {formatMoney(calc.data.totalMinPayment)} {ui.perMonthUnit}
                </strong>
              </div>
              <div className="row">
                <span>{ui.monthlyBudgetLabel}</span>
                <strong dir="ltr">
                  {formatMoney(calc.data.monthlyBudget)} {ui.perMonthUnit}
                </strong>
              </div>
            </div>
          )}
        </div>

        {errorMessage && <p role="alert">{errorMessage}</p>}
      </section>

      {calc.ok && (
        <>
          <section className="stack" aria-live="polite">
            <div className="row">
              <h2>{ui.comparisonTitle}</h2>
              <div className="actions">
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name="debt-payoff-schedule.csv"
                  type="text/csv"
                />
                <Copy common={common} text={csv}>
                  {ui.copyCsv}
                </Copy>
              </div>
            </div>

            {anyUnreachable && <p role="alert">{ui.unreachableWarning}</p>}

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '1rem',
              }}
            >
              {renderStrategyCard(
                calc.data.avalanche,
                ui.avalancheTitle,
                ui.avalancheSubtitle,
                calc.data.recommendedStrategy === 'avalanche' ? ui.lowestInterestBadge : null,
                '#2563eb',
              )}
              {renderStrategyCard(
                calc.data.snowball,
                ui.snowballTitle,
                ui.snowballSubtitle,
                calc.data.recommendedStrategy === 'snowball'
                  ? ui.lowestInterestBadge
                  : snowballQuickerFirstWin
                    ? ui.quickestWinBadge
                    : null,
                '#16a34a',
              )}
              {renderStrategyCard(
                calc.data.minimums,
                ui.minimumsTitle,
                ui.minimumsSubtitle,
                null,
                '#64748b',
              )}
            </div>

            {calc.data.avalanche.paidOff && calc.data.snowball.paidOff && (
              <div className="panel row">
                {calc.data.interestDiffBetweenStrategies > 0 ? (
                  <>
                    <span>{ui.avalancheSavesLabel}</span>
                    <strong dir="ltr">
                      {formatMoney(calc.data.interestDiffBetweenStrategies)}
                    </strong>
                  </>
                ) : calc.data.interestDiffBetweenStrategies < 0 ? (
                  <>
                    <span>{ui.snowballSavesLabel}</span>
                    <strong dir="ltr">
                      {formatMoney(Math.abs(calc.data.interestDiffBetweenStrategies))}
                    </strong>
                  </>
                ) : (
                  <span>{ui.strategiesTieLabel}</span>
                )}
              </div>
            )}
          </section>

          {renderChart()}

          <section className="panel stack">
            <div className="row">
              <h3>{ui.payoffOrderTitle}</h3>
              <div className="actions">
                <button
                  type="button"
                  className={activeTab === 'avalanche' ? 'btn primary' : 'btn'}
                  aria-pressed={activeTab === 'avalanche'}
                  onClick={() => setActiveTab('avalanche')}
                >
                  {ui.strategyAvalancheTab}
                </button>
                <button
                  type="button"
                  className={activeTab === 'snowball' ? 'btn primary' : 'btn'}
                  aria-pressed={activeTab === 'snowball'}
                  onClick={() => setActiveTab('snowball')}
                >
                  {ui.strategySnowballTab}
                </button>
                <button
                  type="button"
                  className={activeTab === 'minimums' ? 'btn primary' : 'btn'}
                  aria-pressed={activeTab === 'minimums'}
                  onClick={() => setActiveTab('minimums')}
                >
                  {ui.strategyMinimumsTab}
                </button>
              </div>
            </div>

            {activeSummary && (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.orderCol}</th>
                      <th>{ui.debtCol}</th>
                      <th>{ui.balanceCol}</th>
                      <th>{ui.aprCol}</th>
                      <th>{ui.minPaymentCol}</th>
                      <th>{ui.payoffMonthCol}</th>
                      <th>{ui.interestPaidCol}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeSummary.payoffOrder.map((item, idx) => (
                      <tr key={item.id}>
                        <td dir="ltr">{formatInt(idx + 1)}</td>
                        <td>{item.name}</td>
                        <td dir="ltr">{formatMoney(item.originalBalance)}</td>
                        <td dir="ltr">{formatPct(item.aprPct)}</td>
                        <td dir="ltr">{formatMoney(item.minPayment)}</td>
                        <td>
                          {item.payoffMonth !== null ? (
                            <>
                              {ui.monthLabel}{' '}
                              <strong dir="ltr">{formatInt(item.payoffMonth)}</strong>
                            </>
                          ) : (
                            ui.notPaidOffLabel
                          )}
                        </td>
                        <td dir="ltr">
                          {activeSummary.paidOff || item.payoffMonth !== null
                            ? formatMoney(item.totalInterestPaid)
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="meta">{ui.formulaNote}</p>
            <p className="meta">{ui.disclaimer}</p>
          </section>
        </>
      )}
    </div>
  );
}
