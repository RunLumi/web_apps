import { useEffect, useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildFundSummary,
  calculateEmergencyFund,
  DEFAULT_FUND_INPUT,
  displayCoverageMonths,
  displayFundingPercent,
  EXPENSE_FIELDS,
  MAX_APY_PCT,
  MAX_EXPENSE_AMOUNT,
  MAX_SAVINGS_AMOUNT,
  MAX_TARGET_MONTHS,
  MIN_TARGET_MONTHS,
  sumMonthlyEssentials,
  TARGET_MONTH_PRESETS,
  type ExpenseField,
  type FundErrorCode,
  type FundInput,
  type FundMilestone,
} from './fund';

type NumericField = ExpenseField | 'targetMonths' | 'currentSavings' | 'monthlyContribution' | 'apyPct';

type FormState = Record<NumericField, string> & {
  startMonth: string;
};

const ERROR_KEYS: Record<FundErrorCode, string> = {
  invalidNumber: 'errorInvalidNumber',
  negativeValue: 'errorNegativeValue',
  expenseOutOfRange: 'errorExpenseOutOfRange',
  savingsOutOfRange: 'errorSavingsOutOfRange',
  zeroExpenses: 'errorZeroExpenses',
  invalidTargetMonths: 'errorInvalidTargetMonths',
  invalidApy: 'errorInvalidApy',
  invalidStartMonth: 'errorInvalidStartMonth',
};

function toFormState(input: FundInput): FormState {
  return {
    housing: String(input.housing),
    utilities: String(input.utilities),
    groceries: String(input.groceries),
    transport: String(input.transport),
    insurance: String(input.insurance),
    debt: String(input.debt),
    other: String(input.other),
    targetMonths: String(input.targetMonths),
    currentSavings: String(input.currentSavings),
    monthlyContribution: String(input.monthlyContribution),
    apyPct: String(input.apyPct),
    startMonth: input.startMonth ?? '',
  };
}

function parseNumber(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toFundInput(form: FormState): FundInput {
  return {
    housing: parseNumber(form.housing),
    utilities: parseNumber(form.utilities),
    groceries: parseNumber(form.groceries),
    transport: parseNumber(form.transport),
    insurance: parseNumber(form.insurance),
    debt: parseNumber(form.debt),
    other: parseNumber(form.other),
    targetMonths: parseNumber(form.targetMonths),
    currentSavings: parseNumber(form.currentSavings),
    monthlyContribution: parseNumber(form.monthlyContribution),
    apyPct: parseNumber(form.apyPct),
    startMonth: form.startMonth.trim(),
  };
}

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => (key in values ? String(values[key]) : ''));
}

function currentYearMonth(): string {
  const now = new Date();
  return `${String(now.getFullYear()).padStart(4, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_FUND_INPUT));

  useEffect(() => {
    setForm((prev) => (prev.startMonth === '' ? { ...prev, startMonth: currentYearMonth() } : prev));
  }, []);

  const updateField = (field: keyof FormState) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const reset = () => {
    setForm({ ...toFormState(DEFAULT_FUND_INPUT), startMonth: currentYearMonth() });
  };

  const parsedInput = toFundInput(form);
  const calculation = calculateEmergencyFund(parsedInput);
  const result = calculation.ok ? calculation.result : null;

  const hasValidExpenses = EXPENSE_FIELDS.every(
    (f) => Number.isFinite(parsedInput[f]) && parsedInput[f] >= 0,
  );
  const previewEssentials = hasValidExpenses ? sumMonthlyEssentials(parsedInput) : null;

  const formatMoney = (value: number) =>
    formatNumber(lang, value, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatDecimal = (value: number, digits = 1) =>
    formatNumber(lang, value, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });

  const formatPct = (pct: number) =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    });

  const formatYearMonth = (yearMonth: string) => {
    const [y, m] = yearMonth.split('-').map(Number);
    try {
      return new Intl.DateTimeFormat(lang, {
        year: 'numeric',
        month: 'short',
        timeZone: 'UTC',
      }).format(new Date(Date.UTC(y, m - 1, 1)));
    } catch {
      return yearMonth;
    }
  };

  const formatMonths = (count: number) =>
    count === 1 ? ui.monthCountOne : fill(ui.monthsCount, { n: count });

  const formatMilestoneTag = (row: FundMilestone) => {
    if (row.isStart) return ui.milestoneStart;
    if (row.isGoal) return ui.milestoneGoal;
    if (row.milestoneMonths !== null) {
      return fill(ui.milestoneCoverage, { n: row.milestoneMonths });
    }
    return '';
  };

  const hasDates = Boolean(result && result.milestones.some((row) => row.date !== null));

  const summary = result
    ? buildFundSummary(
        parsedInput,
        result,
        {
          title: ui.summaryTitle,
          monthlyEssentials: ui.monthlyEssentialsTotal,
          targetCoverage: ui.targetMonths,
          targetFund: ui.targetFund,
          currentSavings: ui.currentSavings,
          currentRunway: ui.currentRunway,
          remainingGap: ui.remainingGap,
          monthlyContribution: ui.monthlyContribution,
          apyRate: ui.apyPct,
          monthsToGoal: ui.monthsToGoal,
          projectedDate: ui.projectedDate,
          totalContributions: ui.totalContributions,
          interestEarned: ui.interestEarned,
          finalBalance: ui.finalBalance,
          alreadyFunded: ui.alreadyFunded,
          unreachable: ui.unreachable,
          cappedWarning: ui.cappedWarning,
          monthsUnit: fill(ui.monthsShort, { n: '' }).trim(),
        },
        {
          money: formatMoney,
          decimal: formatDecimal,
          percent: formatPct,
          date: formatYearMonth,
        },
      )
    : '';

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.expensesSection}</h2>
        <p className="meta">{ui.expensesHint}</p>

        <div className="pair">
          <label>
            {ui.housing}
            <input
              type="number"
              min={0}
              max={MAX_EXPENSE_AMOUNT}
              step="any"
              value={form.housing}
              onChange={(e) => updateField('housing')(e.target.value)}
            />
          </label>
          <label>
            {ui.utilities}
            <input
              type="number"
              min={0}
              max={MAX_EXPENSE_AMOUNT}
              step="any"
              value={form.utilities}
              onChange={(e) => updateField('utilities')(e.target.value)}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.groceries}
            <input
              type="number"
              min={0}
              max={MAX_EXPENSE_AMOUNT}
              step="any"
              value={form.groceries}
              onChange={(e) => updateField('groceries')(e.target.value)}
            />
          </label>
          <label>
            {ui.transport}
            <input
              type="number"
              min={0}
              max={MAX_EXPENSE_AMOUNT}
              step="any"
              value={form.transport}
              onChange={(e) => updateField('transport')(e.target.value)}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.insurance}
            <input
              type="number"
              min={0}
              max={MAX_EXPENSE_AMOUNT}
              step="any"
              value={form.insurance}
              onChange={(e) => updateField('insurance')(e.target.value)}
            />
          </label>
          <label>
            {ui.debt}
            <input
              type="number"
              min={0}
              max={MAX_EXPENSE_AMOUNT}
              step="any"
              value={form.debt}
              onChange={(e) => updateField('debt')(e.target.value)}
            />
          </label>
        </div>

        <label>
          {ui.other}
          <input
            type="number"
            min={0}
            max={MAX_EXPENSE_AMOUNT}
            step="any"
            value={form.other}
            onChange={(e) => updateField('other')(e.target.value)}
          />
        </label>

        {previewEssentials !== null && (
          <div className="row">
            <span>{ui.monthlyEssentialsTotal}</span>
            <strong dir="ltr">{formatMoney(previewEssentials)}</strong>
          </div>
        )}

        <h2>{ui.savingsSection}</h2>

        <div className="stack">
          <span className="meta">{ui.targetPresetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.targetPresetsLabel}>
            {TARGET_MONTH_PRESETS.map((months) => {
              const active = Number(form.targetMonths) === months;
              return (
                <button
                  key={months}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => updateField('targetMonths')(String(months))}
                >
                  {fill(ui.presetMonths, { n: months })}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pair">
          <label>
            {ui.targetMonths}
            <input
              type="number"
              min={MIN_TARGET_MONTHS}
              max={MAX_TARGET_MONTHS}
              step={1}
              value={form.targetMonths}
              onChange={(e) => updateField('targetMonths')(e.target.value)}
            />
          </label>
          <label>
            {ui.currentSavings}
            <input
              type="number"
              min={0}
              max={MAX_SAVINGS_AMOUNT}
              step="any"
              value={form.currentSavings}
              onChange={(e) => updateField('currentSavings')(e.target.value)}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.monthlyContribution}
            <input
              type="number"
              min={0}
              max={MAX_SAVINGS_AMOUNT}
              step="any"
              value={form.monthlyContribution}
              onChange={(e) => updateField('monthlyContribution')(e.target.value)}
            />
          </label>
          <label>
            {ui.apyPct}
            <input
              type="number"
              min={0}
              max={MAX_APY_PCT}
              step="any"
              value={form.apyPct}
              onChange={(e) => updateField('apyPct')(e.target.value)}
            />
            <span className="meta">{ui.apyHint}</span>
          </label>
        </div>

        <label>
          {ui.startMonth}
          <input
            type="month"
            value={form.startMonth}
            onChange={(e) => updateField('startMonth')(e.target.value)}
          />
          <span className="meta">{ui.startMonthHint}</span>
        </label>

        <div className="actions">
          <button type="button" className="btn" onClick={reset}>
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.summarySection}</h2>

        {result ? (
          <div className="stack" aria-live="polite">
            <div className="stack">
              <span>{ui.targetFund}</span>
              <span className="stat" dir="ltr">
                {formatMoney(result.targetFund)}
              </span>

              <div className="row">
                <span>
                  {fill(ui.fundedStatus, {
                    pct: formatPercent(lang, displayFundingPercent(result, 0) / 100),
                  })}
                </span>
                <strong dir="ltr">{formatPct(displayFundingPercent(result, 1))}</strong>
              </div>
              <div
                role="progressbar"
                aria-label={ui.progressLabel}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={displayFundingPercent(result, 1)}
                style={{
                  width: '100%',
                  height: '0.75rem',
                  borderRadius: '999px',
                  border: '1px solid currentColor',
                  overflow: 'hidden',
                  opacity: 0.9,
                }}
              >
                <div
                  style={{
                    width: `${result.fundingPercent}%`,
                    height: '100%',
                    backgroundColor: 'currentColor',
                    transition: 'width 0.2s ease',
                  }}
                />
              </div>
            </div>

            <div className="stack">
              <div className="row">
                <span>{ui.monthlyEssentialsTotal}</span>
                <strong dir="ltr">{formatMoney(result.monthlyEssentials)}</strong>
              </div>
              <div className="row">
                <span>{ui.currentRunway}</span>
                <strong dir="ltr">
                  {fill(ui.monthsCount, {
                    n: formatDecimal(displayCoverageMonths(result.currentCoverageMonths), 1),
                  })}
                </strong>
              </div>
              <div className="row">
                <span>{ui.remainingGap}</span>
                <strong dir="ltr">{formatMoney(result.remainingGap)}</strong>
              </div>
              <div className="row">
                <span>{ui.monthsToGoal}</span>
                <strong>
                  {result.alreadyFunded
                    ? ui.alreadyFunded
                    : result.reachable && result.monthsToGoal !== null
                      ? formatMonths(result.monthsToGoal)
                      : result.cappedAtMaxMonths
                        ? ui.cappedWarning
                        : ui.unreachable}
                </strong>
              </div>
              {result.reachable && result.projectedDate && !result.alreadyFunded && (
                <div className="row">
                  <span>{ui.projectedDate}</span>
                  <strong>{formatYearMonth(result.projectedDate)}</strong>
                </div>
              )}
              {result.reachable && !result.alreadyFunded && (
                <>
                  <div className="row">
                    <span>{ui.totalContributions}</span>
                    <strong dir="ltr">{formatMoney(result.totalContributions)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.interestEarned}</span>
                    <strong dir="ltr">{formatMoney(result.totalInterestEarned)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.finalBalance}</span>
                    <strong dir="ltr">{formatMoney(result.finalBalance)}</strong>
                  </div>
                </>
              )}
            </div>

            {!result.reachable && (
              <p role="alert" className="meta">
                {result.cappedAtMaxMonths ? ui.cappedHint : ui.unreachableHint}
              </p>
            )}

            <h3>{ui.milestonesSection}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colMonth}</th>
                    {hasDates && <th>{ui.colDate}</th>}
                    <th>{ui.colContributions}</th>
                    <th>{ui.colInterest}</th>
                    <th>{ui.colBalance}</th>
                    <th>{ui.colCoverage}</th>
                    <th>{ui.colMilestone}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.milestones.map((row) => (
                    <tr key={row.month}>
                      <td dir="ltr">{row.month}</td>
                      {hasDates && <td>{row.date ? formatYearMonth(row.date) : ''}</td>}
                      <td dir="ltr">{formatMoney(row.totalContributions)}</td>
                      <td dir="ltr">{formatMoney(row.totalInterest)}</td>
                      <td dir="ltr">{formatMoney(row.balance)}</td>
                      <td dir="ltr">
                        {fill(ui.monthsShort, {
                          n: formatDecimal(displayCoverageMonths(row.coverageMonths), 1),
                        })}
                      </td>
                      <td>{formatMilestoneTag(row)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Copy common={common} text={summary}>
                {ui.copySummary}
              </Copy>
            </div>

            <p className="meta">{ui.disclaimer}</p>
          </div>
        ) : !calculation.ok ? (
          <p role="alert">{ui[ERROR_KEYS[calculation.error]]}</p>
        ) : null}
      </div>
    </div>
  );
}
