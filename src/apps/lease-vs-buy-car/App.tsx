import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  aprToMoneyFactor,
  buildComparisonCsv,
  calculateLeaseVsBuy,
  DEFAULT_INPUT,
  LIMITS,
  moneyFactorToApr,
  type LeaseBuyInput,
  type LeaseRateMode,
  type TaxPaymentMode,
} from './auto';

type NumericField =
  | 'vehiclePrice'
  | 'salesTaxPct'
  | 'downPayment'
  | 'annualMileageDriven'
  | 'horizonMonths'
  | 'loanAprPct'
  | 'loanTermMonths'
  | 'buyResaleValue'
  | 'leaseTermMonths'
  | 'leaseMoneyFactor'
  | 'leaseAprPct'
  | 'leaseResidualPct'
  | 'leaseFees'
  | 'leaseAnnualMileageAllowance'
  | 'leaseExcessMileageFee';

type FormState = Record<NumericField, string> & {
  taxPaymentMode: TaxPaymentMode;
  leaseRateMode: LeaseRateMode;
};

function toFormState(input: LeaseBuyInput): FormState {
  return {
    vehiclePrice: String(input.vehiclePrice),
    salesTaxPct: String(input.salesTaxPct),
    downPayment: String(input.downPayment),
    annualMileageDriven: String(input.annualMileageDriven),
    horizonMonths: String(input.horizonMonths),
    taxPaymentMode: input.taxPaymentMode,
    loanAprPct: String(input.loanAprPct),
    loanTermMonths: String(input.loanTermMonths),
    buyResaleValue: String(input.buyResaleValue),
    leaseTermMonths: String(input.leaseTermMonths),
    leaseRateMode: input.leaseRateMode,
    leaseMoneyFactor: String(input.leaseMoneyFactor),
    leaseAprPct: String(input.leaseAprPct),
    leaseResidualPct: String(input.leaseResidualPct),
    leaseFees: String(input.leaseFees),
    leaseAnnualMileageAllowance: String(input.leaseAnnualMileageAllowance),
    leaseExcessMileageFee: String(input.leaseExcessMileageFee),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toInput(form: FormState): LeaseBuyInput {
  return {
    vehiclePrice: parseField(form.vehiclePrice),
    salesTaxPct: parseField(form.salesTaxPct),
    downPayment: parseField(form.downPayment),
    annualMileageDriven: parseField(form.annualMileageDriven),
    horizonMonths: parseField(form.horizonMonths),
    taxPaymentMode: form.taxPaymentMode,
    loanAprPct: parseField(form.loanAprPct),
    loanTermMonths: parseField(form.loanTermMonths),
    buyResaleValue: parseField(form.buyResaleValue),
    leaseTermMonths: parseField(form.leaseTermMonths),
    leaseRateMode: form.leaseRateMode,
    leaseMoneyFactor: parseField(form.leaseMoneyFactor),
    leaseAprPct: parseField(form.leaseAprPct),
    leaseResidualPct: parseField(form.leaseResidualPct),
    leaseFees: parseField(form.leaseFees),
    leaseAnnualMileageAllowance: parseField(form.leaseAnnualMileageAllowance),
    leaseExcessMileageFee: parseField(form.leaseExcessMileageFee),
  };
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT));

  const updateNumber = (field: NumericField) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const switchLeaseRateMode = (nextMode: LeaseRateMode) => {
    setForm((prev) => {
      if (prev.leaseRateMode === nextMode) return prev;
      if (nextMode === 'apr') {
        const mf = parseField(prev.leaseMoneyFactor);
        const derivedApr = Number.isFinite(mf)
          ? Number(moneyFactorToApr(mf).toFixed(4))
          : prev.leaseAprPct;
        return { ...prev, leaseRateMode: nextMode, leaseAprPct: String(derivedApr) };
      }
      const apr = parseField(prev.leaseAprPct);
      const derivedMf = Number.isFinite(apr)
        ? Number(aprToMoneyFactor(apr).toFixed(6))
        : prev.leaseMoneyFactor;
      return { ...prev, leaseRateMode: nextMode, leaseMoneyFactor: String(derivedMf) };
    });
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_INPUT));
  };

  const calc = calculateLeaseVsBuy(toInput(form));

  const formatMoney = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatPct = (pct: number) =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatInt = (value: number) =>
    formatNumber(lang, value, { maximumFractionDigits: 0 });

  const parsedPrice = parseField(form.vehiclePrice);
  const parsedResale = parseField(form.buyResaleValue);
  const parsedResidualPct = parseField(form.leaseResidualPct);
  const parsedMf = parseField(form.leaseMoneyFactor);
  const parsedLeaseApr = parseField(form.leaseAprPct);

  const resalePctHint =
    Number.isFinite(parsedPrice) && parsedPrice > 0 && Number.isFinite(parsedResale)
      ? formatPct((parsedResale / parsedPrice) * 100)
      : ui.notApplicable;

  const residualDollarHint =
    Number.isFinite(parsedPrice) && parsedPrice > 0 && Number.isFinite(parsedResidualPct)
      ? formatMoney(parsedPrice * (parsedResidualPct / 100))
      : ui.notApplicable;

  const equivalentAprHint = Number.isFinite(parsedMf)
    ? formatPct(moneyFactorToApr(parsedMf))
    : ui.notApplicable;

  const derivedMfHint = Number.isFinite(parsedLeaseApr)
    ? formatNumber(lang, aprToMoneyFactor(parsedLeaseApr), {
        minimumFractionDigits: 4,
        maximumFractionDigits: 5,
      })
    : ui.notApplicable;

  const csv = calc.ok
    ? buildComparisonCsv(
        calc.data,
        {
          metric: ui.metricCol,
          buy: ui.buyCol,
          lease: ui.leaseCol,
          horizonMonths: ui.csvHorizonMonths,
          vehiclePrice: ui.csvVehiclePrice,
          salesTaxPct: ui.csvSalesTaxPct,
          downPayment: ui.rowDownPayment,
          taxes: ui.rowTaxes,
          fees: ui.rowFees,
          effectiveAprPct: ui.rowEffectiveApr,
          moneyFactor: ui.csvMoneyFactor,
          monthlyPayment: ui.rowMonthlyPayment,
          totalPaymentsInTerm: ui.rowTotalPaidInTerm,
          totalInterestOrRent: ui.rowInterestOrRent,
          remainingLoanBalance: ui.rowRemainingBalance,
          resaleOrResidualValue: ui.rowResaleOrResidual,
          endEquity: ui.rowEndEquity,
          excessMiles: ui.rowExcessMiles,
          excessMileageCost: ui.rowExcessMileageCost,
          netTotalCost: ui.rowNetTotalCost,
          monthlyNetCost: ui.rowMonthlyNetCost,
          winnerLabel: ui.csvWinnerLabel,
          netSavingsLabel: ui.csvNetSavingsLabel,
          winnerBuy: ui.csvWinnerBuy,
          winnerLease: ui.csvWinnerLease,
          winnerTie: ui.csvWinnerTie,
          notApplicable: ui.notApplicable,
        },
        csvLayoutFor(lang),
      )
    : '';

  const comparisonRows = calc.ok
    ? [
        {
          key: 'down',
          label: ui.rowDownPayment,
          buy: formatMoney(calc.data.buy.downPayment),
          lease: formatMoney(calc.data.lease.downPaymentInHorizon),
        },
        {
          key: 'tax',
          label: ui.rowTaxes,
          buy: formatMoney(calc.data.buy.salesTax),
          lease: formatMoney(calc.data.lease.taxInHorizon),
        },
        {
          key: 'fees',
          label: ui.rowFees,
          buy: formatMoney(0),
          lease: formatMoney(calc.data.lease.feesInHorizon),
        },
        {
          key: 'apr',
          label: ui.rowEffectiveApr,
          buy: formatPct(calc.data.buy.loanAprPct),
          lease: formatPct(calc.data.lease.equivalentAprPct),
        },
        {
          key: 'monthly',
          label: ui.rowMonthlyPayment,
          buy: formatMoney(calc.data.buy.monthlyPayment),
          lease: formatMoney(calc.data.lease.monthlyPayment),
        },
        {
          key: 'totalPaid',
          label: ui.rowTotalPaidInTerm,
          buy: formatMoney(calc.data.buy.totalPaymentsInHorizon),
          lease: formatMoney(calc.data.lease.totalPaymentsInHorizon),
        },
        {
          key: 'financeCost',
          label: ui.rowInterestOrRent,
          buy: formatMoney(calc.data.buy.interestPaidInHorizon),
          lease: formatMoney(calc.data.lease.rentChargeInHorizon),
        },
        {
          key: 'balance',
          label: ui.rowRemainingBalance,
          buy: formatMoney(calc.data.buy.remainingLoanBalance),
          lease: formatMoney(0),
        },
        {
          key: 'resale',
          label: ui.rowResaleOrResidual,
          buy: formatMoney(calc.data.buy.resaleValue),
          lease: formatMoney(calc.data.lease.residualValue),
        },
        {
          key: 'equity',
          label: ui.rowEndEquity,
          buy: formatMoney(calc.data.buy.endEquity),
          lease: formatMoney(0),
        },
        {
          key: 'excessMiles',
          label: ui.rowExcessMiles,
          buy: `${formatInt(0)} ${ui.milesUnit}`,
          lease: `${formatInt(calc.data.lease.excessMiles)} ${ui.milesUnit}`,
        },
        {
          key: 'excessCost',
          label: ui.rowExcessMileageCost,
          buy: formatMoney(0),
          lease: formatMoney(calc.data.lease.excessMileageCost),
        },
        {
          key: 'netCost',
          label: ui.rowNetTotalCost,
          buy: formatMoney(calc.data.buy.netTotalCost),
          lease: formatMoney(calc.data.lease.netTotalCost),
        },
        {
          key: 'netMonthly',
          label: ui.rowMonthlyNetCost,
          buy: `${formatMoney(calc.data.monthlyNetCostBuy)} ${ui.perMonthUnit}`,
          lease: `${formatMoney(calc.data.monthlyNetCostLease)} ${ui.perMonthUnit}`,
        },
      ]
    : [];

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.sharedSection}</h2>
        <div className="pair">
          <label>
            {ui.vehiclePrice}
            <input
              type="number"
              min={LIMITS.minVehiclePrice}
              max={LIMITS.maxVehiclePrice}
              step="any"
              value={form.vehiclePrice}
              onChange={(e) => updateNumber('vehiclePrice')(e.target.value)}
            />
          </label>
          <label>
            {ui.salesTaxPct}
            <input
              type="number"
              min={LIMITS.minSalesTaxPct}
              max={LIMITS.maxSalesTaxPct}
              step="any"
              value={form.salesTaxPct}
              onChange={(e) => updateNumber('salesTaxPct')(e.target.value)}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.downPayment}
            <input
              type="number"
              min={0}
              step="any"
              value={form.downPayment}
              onChange={(e) => updateNumber('downPayment')(e.target.value)}
            />
          </label>
          <label>
            {ui.annualMileageDriven}
            <input
              type="number"
              min={LIMITS.minAnnualMileage}
              max={LIMITS.maxAnnualMileage}
              step="any"
              value={form.annualMileageDriven}
              onChange={(e) => updateNumber('annualMileageDriven')(e.target.value)}
            />
          </label>
        </div>

        <label>
          {ui.horizonMonths}
          <input
            type="number"
            min={LIMITS.minHorizonMonths}
            max={LIMITS.maxHorizonMonths}
            step={1}
            value={form.horizonMonths}
            onChange={(e) => updateNumber('horizonMonths')(e.target.value)}
          />
        </label>
        <div className="actions">
          <button
            type="button"
            className="btn"
            onClick={() => updateNumber('horizonMonths')('36')}
          >
            {ui.horizonPreset36}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => updateNumber('horizonMonths')('48')}
          >
            {ui.horizonPreset48}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => updateNumber('horizonMonths')('60')}
          >
            {ui.horizonPreset60}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => updateNumber('horizonMonths')(form.leaseTermMonths)}
          >
            {ui.matchLeaseTerm}
          </button>
        </div>

        <h2>{ui.buySection}</h2>
        <div className="pair">
          <label>
            {ui.loanAprPct}
            <input
              type="number"
              min={LIMITS.minLoanAprPct}
              max={LIMITS.maxLoanAprPct}
              step="any"
              value={form.loanAprPct}
              onChange={(e) => updateNumber('loanAprPct')(e.target.value)}
            />
          </label>
          <label>
            {ui.loanTermMonths}
            <input
              type="number"
              min={LIMITS.minLoanTermMonths}
              max={LIMITS.maxLoanTermMonths}
              step={1}
              value={form.loanTermMonths}
              onChange={(e) => updateNumber('loanTermMonths')(e.target.value)}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.taxPaymentMode}
            <select
              value={form.taxPaymentMode}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  taxPaymentMode: e.target.value as TaxPaymentMode,
                }))
              }
            >
              <option value="financed">{ui.taxFinanced}</option>
              <option value="upfront">{ui.taxUpfront}</option>
            </select>
          </label>
          <label>
            {ui.buyResaleValue}
            <input
              type="number"
              min={0}
              step="any"
              value={form.buyResaleValue}
              onChange={(e) => updateNumber('buyResaleValue')(e.target.value)}
            />
            <span className="meta">
              <strong dir="ltr">{resalePctHint}</strong> {ui.resalePctHint}
            </span>
          </label>
        </div>

        <h2>{ui.leaseSection}</h2>
        <div className="pair">
          <label>
            {ui.leaseTermMonths}
            <input
              type="number"
              min={LIMITS.minLeaseTermMonths}
              max={LIMITS.maxLeaseTermMonths}
              step={1}
              value={form.leaseTermMonths}
              onChange={(e) => updateNumber('leaseTermMonths')(e.target.value)}
            />
          </label>
          <label>
            {ui.leaseRateMode}
            <select
              value={form.leaseRateMode}
              onChange={(e) => switchLeaseRateMode(e.target.value as LeaseRateMode)}
            >
              <option value="moneyFactor">{ui.rateModeMoneyFactor}</option>
              <option value="apr">{ui.rateModeApr}</option>
            </select>
          </label>
        </div>

        <div className="pair">
          {form.leaseRateMode === 'moneyFactor' ? (
            <label>
              {ui.leaseMoneyFactor}
              <input
                type="number"
                min={LIMITS.minMoneyFactor}
                max={LIMITS.maxMoneyFactor}
                step="any"
                value={form.leaseMoneyFactor}
                onChange={(e) => updateNumber('leaseMoneyFactor')(e.target.value)}
              />
              <span className="meta">
                {ui.equivalentAprLabel}: <strong dir="ltr">{equivalentAprHint}</strong>
              </span>
            </label>
          ) : (
            <label>
              {ui.leaseAprPct}
              <input
                type="number"
                min={LIMITS.minLeaseAprPct}
                max={LIMITS.maxLeaseAprPct}
                step="any"
                value={form.leaseAprPct}
                onChange={(e) => updateNumber('leaseAprPct')(e.target.value)}
              />
              <span className="meta">
                {ui.derivedMoneyFactorLabel}: <strong dir="ltr">{derivedMfHint}</strong>
              </span>
            </label>
          )}
          <label>
            {ui.leaseResidualPct}
            <input
              type="number"
              min={LIMITS.minLeaseResidualPct}
              max={LIMITS.maxLeaseResidualPct}
              step="any"
              value={form.leaseResidualPct}
              onChange={(e) => updateNumber('leaseResidualPct')(e.target.value)}
            />
            <span className="meta">
              {ui.residualValueHint}: <strong dir="ltr">{residualDollarHint}</strong>
            </span>
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.leaseFees}
            <input
              type="number"
              min={LIMITS.minLeaseFees}
              max={LIMITS.maxLeaseFees}
              step="any"
              value={form.leaseFees}
              onChange={(e) => updateNumber('leaseFees')(e.target.value)}
            />
          </label>
          <label>
            {ui.leaseAnnualMileageAllowance}
            <input
              type="number"
              min={LIMITS.minMileageAllowance}
              max={LIMITS.maxMileageAllowance}
              step="any"
              value={form.leaseAnnualMileageAllowance}
              onChange={(e) => updateNumber('leaseAnnualMileageAllowance')(e.target.value)}
            />
          </label>
        </div>

        <label>
          {ui.leaseExcessMileageFee}
          <input
            type="number"
            min={LIMITS.minExcessMileageFee}
            max={LIMITS.maxExcessMileageFee}
            step="any"
            value={form.leaseExcessMileageFee}
            onChange={(e) => updateNumber('leaseExcessMileageFee')(e.target.value)}
          />
        </label>

        <div className="actions">
          <button type="button" className="btn" onClick={reset}>
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.summaryTitle}</h2>
        {calc.ok ? (
          <div className="stack" aria-live="polite">
            <div className="stack">
              <span>
                {calc.data.winner === 'buy'
                  ? ui.winnerBuy
                  : calc.data.winner === 'lease'
                    ? ui.winnerLease
                    : ui.winnerTie}
              </span>
              <span className="stat" dir="ltr">
                {formatMoney(calc.data.netSavings)}
              </span>
              <span className="meta">
                {ui.savesLabel} ({ui.horizonBadge}:{' '}
                <strong dir="ltr">{formatInt(calc.data.horizonMonths)}</strong> {ui.monthsUnit})
              </span>
            </div>

            <div className="stack">
              <div className="row">
                <span>{ui.keyMonthlyBuy}</span>
                <strong dir="ltr">{formatMoney(calc.data.buy.monthlyPayment)}</strong>
              </div>
              <div className="row">
                <span>{ui.keyMonthlyLease}</span>
                <strong dir="ltr">{formatMoney(calc.data.lease.monthlyPayment)}</strong>
              </div>
              <div className="row">
                <span>{ui.keyBuyNetCost}</span>
                <strong dir="ltr">{formatMoney(calc.data.buy.netTotalCost)}</strong>
              </div>
              <div className="row">
                <span>{ui.keyLeaseNetCost}</span>
                <strong dir="ltr">{formatMoney(calc.data.lease.netTotalCost)}</strong>
              </div>
            </div>

            {calc.data.horizonMonths !== calc.data.lease.leaseTermMonths && (
              <p className="meta">{ui.proratedLeaseNote}</p>
            )}

            <h3>{ui.comparisonTitle}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{ui.metricCol}</th>
                    <th scope="col">{ui.buyCol}</th>
                    <th scope="col">{ui.leaseCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonRows.map((row) => (
                    <tr key={row.key}>
                      <th scope="row" className="row-head">
                        {row.label}
                      </th>
                      <td dir="ltr">{row.buy}</td>
                      <td dir="ltr">{row.lease}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Download
                common={common}
                text={'\ufeff' + csv}
                name="lease-vs-buy-car.csv"
                type="text/csv"
              />
              <Copy common={common} text={csv} />
            </div>

            <p className="meta">{ui.formulaNote}</p>
            <p className="meta">{ui.disclaimer}</p>
          </div>
        ) : (
          <p role="alert">{ui['err_' + calc.error] ?? ui.err_invalidNumber}</p>
        )}
      </div>
    </div>
  );
}
