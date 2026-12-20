import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildComparisonCsv,
  buildQuoteText,
  calculateFee,
  compareProcessors,
  DEFAULT_FEE_INPUT,
  detectPreset,
  getPresetLabelKey,
  MAX_AMOUNT,
  MAX_FEE_CAP,
  MAX_FIXED_FEE,
  MAX_MONTHLY_ORDERS,
  MAX_PCT,
  MODE_ORDER,
  PROCESSOR_ORDER,
  PROCESSOR_PRESETS,
  type CalcMode,
  type ComparisonRow,
  type FeeErrorCode,
  type FeeInput,
  type PresetId,
  type ProcessorSelection,
} from './fees';

type FormState = {
  amount: string;
  baseRatePct: string;
  fixedFee: string;
  feeCap: string;
  internationalPct: string;
  fxPct: string;
  thirdPartyPct: string;
  monthlyOrders: string;
};

const ERROR_LABEL_KEYS: Record<FeeErrorCode, string> = {
  invalidAmount: 'errorInvalidAmount',
  invalidRate: 'errorInvalidRate',
  invalidFixedFee: 'errorInvalidFixedFee',
  invalidFeeCap: 'errorInvalidFeeCap',
  invalidAddonRate: 'errorInvalidAddonRate',
  totalRateTooHigh: 'errorTotalRateTooHigh',
  invalidOrders: 'errorInvalidOrders',
  overflow: 'errorOverflow',
};

function toFormState(input: FeeInput): FormState {
  return {
    amount: String(input.amount),
    baseRatePct: String(input.baseRatePct),
    fixedFee: String(input.fixedFee),
    feeCap: input.feeCap === null ? '0' : String(input.feeCap),
    internationalPct: String(input.internationalPct),
    fxPct: String(input.fxPct),
    thirdPartyPct: String(input.thirdPartyPct),
    monthlyOrders: String(input.monthlyOrders),
  };
}

function parseNumber(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function parseOptionalCap(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed === '0') return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return Number.NaN;
  return parsed === 0 ? null : parsed;
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<CalcMode>(DEFAULT_FEE_INPUT.mode);
  const [selection, setSelection] = useState<ProcessorSelection>('stripe-card');
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_FEE_INPUT));
  const [includeInternational, setIncludeInternational] = useState<boolean>(
    DEFAULT_FEE_INPUT.includeInternational,
  );
  const [includeFx, setIncludeFx] = useState<boolean>(DEFAULT_FEE_INPUT.includeFx);
  const [includeThirdParty, setIncludeThirdParty] = useState<boolean>(
    DEFAULT_FEE_INPUT.includeThirdParty,
  );

  const feeInput: FeeInput = {
    mode,
    amount: parseNumber(form.amount),
    baseRatePct: parseNumber(form.baseRatePct),
    fixedFee: parseNumber(form.fixedFee),
    feeCap: parseOptionalCap(form.feeCap),
    includeInternational,
    internationalPct: parseNumber(form.internationalPct),
    includeFx,
    fxPct: parseNumber(form.fxPct),
    includeThirdParty,
    thirdPartyPct: parseNumber(form.thirdPartyPct),
    monthlyOrders: parseNumber(form.monthlyOrders),
  };

  const calculation = calculateFee(feeInput);
  const comparisonRows: ComparisonRow[] = calculation.ok
    ? compareProcessors(feeInput, selection, calculation.value)
    : [];
  const csv = comparisonRows.length > 0 ? buildComparisonCsv(comparisonRows, ui) : '';
  const quoteText = calculation.ok ? buildQuoteText(calculation.value, selection, ui) : '';

  const updateField = (field: keyof FormState) => (value: string) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'baseRatePct' || field === 'fixedFee' || field === 'feeCap') {
        const nextRate = parseNumber(next.baseRatePct);
        const nextFixed = parseNumber(next.fixedFee);
        const nextCap = parseOptionalCap(next.feeCap);
        if (
          Number.isFinite(nextRate) &&
          Number.isFinite(nextFixed) &&
          (nextCap === null || Number.isFinite(nextCap))
        ) {
          setSelection(detectPreset(nextRate, nextFixed, nextCap, selection));
        } else {
          setSelection('custom');
        }
      }
      return next;
    });
  };

  const applyPreset = (presetId: PresetId) => {
    const preset = PROCESSOR_PRESETS[presetId];
    setSelection(presetId);
    setForm((prev) => ({
      ...prev,
      baseRatePct: String(preset.ratePct),
      fixedFee: String(preset.fixedFee),
      feeCap: preset.feeCap === null ? '0' : String(preset.feeCap),
    }));
  };

  const reset = () => {
    setMode(DEFAULT_FEE_INPUT.mode);
    setSelection('stripe-card');
    setForm(toFormState(DEFAULT_FEE_INPUT));
    setIncludeInternational(DEFAULT_FEE_INPUT.includeInternational);
    setIncludeFx(DEFAULT_FEE_INPUT.includeFx);
    setIncludeThirdParty(DEFAULT_FEE_INPUT.includeThirdParty);
  };

  const formatMoney = (value: number) =>
    formatNumber(lang, value, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatExactCharge = (value: number) =>
    formatNumber(lang, value, {
      minimumFractionDigits: 4,
      maximumFractionDigits: 4,
    });

  const formatPct = (pct: number) =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatFormula = (row: ComparisonRow) => {
    const capText =
      row.feeCap !== null && row.feeCap > 0
        ? ` (${ui.capShortLabel} ${formatMoney(row.feeCap)})`
        : '';
    return `${formatPct(row.totalRatePct)} + ${formatMoney(row.fixedFee)}${capText}`;
  };

  const maxEffectivePct =
    comparisonRows.length > 0
      ? Math.max(
          1,
          ...comparisonRows.map((row) => row.effectiveFeePct),
        )
      : 1;

  const chartRowHeight = 36;
  const chartTopPad = 14;
  const chartLabelWidth = 170;
  const chartBarMaxWidth = 325;
  const chartSvgWidth = 600;
  const chartSvgHeight = Math.max(120, comparisonRows.length * chartRowHeight + chartTopPad * 2);

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <h2>{ui.inputsHeading}</h2>
          <p className="meta">{ui.disclaimerText}</p>

          <div className="stack">
            <span className="meta">{ui.modeLabel}</span>
            <div className="actions" role="group" aria-label={ui.modeLabel}>
              {MODE_ORDER.map((modeKey) => (
                <button
                  key={modeKey}
                  type="button"
                  className={mode === modeKey ? 'btn primary' : 'btn'}
                  aria-pressed={mode === modeKey}
                  onClick={() => setMode(modeKey)}
                >
                  {modeKey === 'reverse' ? ui.modeReverse : ui.modeForward}
                </button>
              ))}
            </div>
            <span className="meta">
              {mode === 'reverse' ? ui.modeHintReverse : ui.modeHintForward}
            </span>
          </div>

          <div className="pair">
            <label>
              {mode === 'reverse' ? ui.targetNetLabel : ui.chargeInputLabel}
              <input
                type="number"
                min={0.01}
                max={MAX_AMOUNT}
                step="any"
                value={form.amount}
                onChange={(e) => updateField('amount')(e.target.value)}
              />
            </label>
            <label>
              {ui.monthlyOrdersLabel}
              <input
                type="number"
                min={0}
                max={MAX_MONTHLY_ORDERS}
                step={1}
                value={form.monthlyOrders}
                onChange={(e) => updateField('monthlyOrders')(e.target.value)}
              />
            </label>
          </div>

          <div className="stack">
            <div className="row">
              <span className="meta">{ui.processorLabel}</span>
              {selection === 'custom' && <strong className="meta">{ui.presetCustom}</strong>}
            </div>
            <div className="actions" role="group" aria-label={ui.processorLabel}>
              {PROCESSOR_ORDER.map((presetId) => (
                <button
                  key={presetId}
                  type="button"
                  className={selection === presetId ? 'btn primary' : 'btn'}
                  aria-pressed={selection === presetId}
                  onClick={() => applyPreset(presetId)}
                >
                  {ui[getPresetLabelKey(presetId)]}
                </button>
              ))}
            </div>
          </div>

          <h3>{ui.ratesHeading}</h3>
          <div className="pair">
            <label>
              {ui.baseRateLabel}
              <input
                type="number"
                min={0}
                max={MAX_PCT}
                step="any"
                value={form.baseRatePct}
                onChange={(e) => updateField('baseRatePct')(e.target.value)}
              />
            </label>
            <label>
              {ui.fixedFeeLabel}
              <input
                type="number"
                min={0}
                max={MAX_FIXED_FEE}
                step="any"
                value={form.fixedFee}
                onChange={(e) => updateField('fixedFee')(e.target.value)}
              />
            </label>
          </div>
          <div className="pair">
            <label>
              {ui.feeCapLabel}
              <input
                type="number"
                min={0}
                max={MAX_FEE_CAP}
                step="any"
                value={form.feeCap}
                onChange={(e) => updateField('feeCap')(e.target.value)}
              />
            </label>
          </div>

          <h3>{ui.addonsHeading}</h3>
          <div className="stack">
            <div className="row">
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  checked={includeInternational}
                  onChange={(e) => setIncludeInternational(e.target.checked)}
                />
                <span>{ui.addonInternationalLabel}</span>
              </label>
              {includeInternational && (
                <label style={{ maxWidth: '140px' }}>
                  {ui.addonInternationalPctLabel}
                  <input
                    type="number"
                    min={0}
                    max={MAX_PCT}
                    step="any"
                    value={form.internationalPct}
                    onChange={(e) => updateField('internationalPct')(e.target.value)}
                  />
                </label>
              )}
            </div>

            <div className="row">
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  checked={includeFx}
                  onChange={(e) => setIncludeFx(e.target.checked)}
                />
                <span>{ui.addonFxLabel}</span>
              </label>
              {includeFx && (
                <label style={{ maxWidth: '140px' }}>
                  {ui.addonFxPctLabel}
                  <input
                    type="number"
                    min={0}
                    max={MAX_PCT}
                    step="any"
                    value={form.fxPct}
                    onChange={(e) => updateField('fxPct')(e.target.value)}
                  />
                </label>
              )}
            </div>

            <div className="row">
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  checked={includeThirdParty}
                  onChange={(e) => setIncludeThirdParty(e.target.checked)}
                />
                <span>{ui.addonThirdPartyLabel}</span>
              </label>
              {includeThirdParty && (
                <label style={{ maxWidth: '140px' }}>
                  {ui.addonThirdPartyPctLabel}
                  <input
                    type="number"
                    min={0}
                    max={MAX_PCT}
                    step="any"
                    value={form.thirdPartyPct}
                    onChange={(e) => updateField('thirdPartyPct')(e.target.value)}
                  />
                </label>
              )}
            </div>
          </div>

          <div className="actions">
            <button type="button" className="btn" onClick={reset}>
              {ui.resetDefaults}
            </button>
          </div>
        </div>

        <div className="panel stack">
          <div className="row">
            <h2>{ui.resultsHeading}</h2>
            {calculation.ok && calculation.value.wasFeeCapped && (
              <span className="meta">{ui.capAppliedBadge}</span>
            )}
          </div>

          {calculation.ok ? (
            <div className="stack" aria-live="polite">
              <div className="pair">
                <div className="stack">
                  <span className="meta">
                    {calculation.value.mode === 'reverse' ? ui.statChargeLabel : ui.statNetLabel}
                  </span>
                  <span className="stat" dir="ltr">
                    {formatMoney(
                      calculation.value.mode === 'reverse'
                        ? calculation.value.chargeAmount
                        : calculation.value.netAmount,
                    )}
                  </span>
                </div>
                <div className="stack">
                  <span className="meta">{ui.statFeeLabel}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(calculation.value.feeAmount)}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="stack">
                  <span className="meta">{ui.statEffectiveLabel}</span>
                  <span className="stat" dir="ltr">
                    {formatPct(calculation.value.effectiveFeePct)}
                  </span>
                </div>
                <div className="stack">
                  <span className="meta">{ui.statAnnualFeesLabel}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(calculation.value.annualFees)}
                  </span>
                </div>
              </div>

              <div className="row">
                <span className="meta">
                  {calculation.value.mode === 'reverse' ? ui.statNetLabel : ui.statChargeLabel}
                </span>
                <strong dir="ltr">
                  {formatMoney(
                    calculation.value.mode === 'reverse'
                      ? calculation.value.netAmount
                      : calculation.value.chargeAmount,
                  )}
                </strong>
              </div>

              {calculation.value.mode === 'reverse' && (
                <div className="row">
                  <span className="meta">{ui.exactFormulaLabel}</span>
                  <strong dir="ltr">
                    {formatExactCharge(calculation.value.exactUnroundedCharge)}
                  </strong>
                </div>
              )}

              <div className="row">
                <span className="meta">{ui.totalRateRow}</span>
                <strong dir="ltr">{formatPct(calculation.value.totalRatePct)}</strong>
              </div>

              <div className="row">
                <span className="meta">{ui.baseFeeRow}</span>
                <strong dir="ltr">{formatMoney(calculation.value.baseFeeAmount)}</strong>
              </div>

              {calculation.value.addonRatePct > 0 && (
                <div className="row">
                  <span className="meta">{ui.addonFeeRow}</span>
                  <strong dir="ltr">{formatMoney(calculation.value.addonFeeAmount)}</strong>
                </div>
              )}

              <div className="row">
                <span className="meta">{ui.feeMarkupRow}</span>
                <strong dir="ltr">{formatPct(calculation.value.feeMarkupOverTargetPct)}</strong>
              </div>

              {calculation.value.mode === 'reverse' && (
                <div className="row">
                  <span className="meta">{ui.pennyVerifiedNote}</span>
                  <strong dir="ltr">
                    {calculation.value.pennyVariance > 0
                      ? `+${formatMoney(calculation.value.pennyVariance)} (${ui.pennyOverNote})`
                      : formatMoney(0)}
                  </strong>
                </div>
              )}

              <h3>{ui.volumeHeading}</h3>
              <div className="row">
                <span className="meta">{ui.monthlyGrossLabel}</span>
                <strong dir="ltr">{formatMoney(calculation.value.monthlyGross)}</strong>
              </div>
              <div className="row">
                <span className="meta">{ui.monthlyFeesLabel}</span>
                <strong dir="ltr">{formatMoney(calculation.value.monthlyFees)}</strong>
              </div>
              <div className="row">
                <span className="meta">{ui.monthlyNetLabel}</span>
                <strong dir="ltr">{formatMoney(calculation.value.monthlyNet)}</strong>
              </div>
              <div className="row">
                <span className="meta">{ui.annualGrossLabel}</span>
                <strong dir="ltr">{formatMoney(calculation.value.annualGross)}</strong>
              </div>
              <div className="row">
                <span className="meta">{ui.annualNetLabel}</span>
                <strong dir="ltr">{formatMoney(calculation.value.annualNet)}</strong>
              </div>

              <div className="actions">
                <Copy common={common} text={quoteText}>
                  {ui.copyQuoteButton}
                </Copy>
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name="payment-fee-comparison.csv"
                  type="text/csv"
                />
              </div>
            </div>
          ) : (
            <p role="alert">{ui[ERROR_LABEL_KEYS[calculation.error]]}</p>
          )}
        </div>
      </div>

      {calculation.ok && comparisonRows.length > 0 && (
        <div className="panel stack">
          <div className="stack">
            <h2>{ui.chartHeading}</h2>
            <div className="actions">
              <span className="meta">
                <span
                  aria-hidden="true"
                  style={{
                    display: 'inline-block',
                    width: '10px',
                    height: '10px',
                    borderRadius: '2px',
                    background: '#0f766e',
                    marginInlineEnd: '6px',
                  }}
                />
                {ui.chartLegendCheapest}
              </span>
              <span className="meta">
                <span
                  aria-hidden="true"
                  style={{
                    display: 'inline-block',
                    width: '10px',
                    height: '10px',
                    borderRadius: '2px',
                    background: '#2563eb',
                    marginInlineEnd: '6px',
                  }}
                />
                {ui.chartLegendActive}
              </span>
              <span className="meta">
                <span
                  aria-hidden="true"
                  style={{
                    display: 'inline-block',
                    width: '10px',
                    height: '10px',
                    borderRadius: '2px',
                    background: '#94a3b8',
                    marginInlineEnd: '6px',
                  }}
                />
                {ui.chartLegendOther}
              </span>
            </div>
          </div>

          <svg
            role="img"
            aria-label={ui.chartAriaLabel}
            viewBox={`0 0 ${chartSvgWidth} ${chartSvgHeight}`}
            width="100%"
            style={{ direction: 'ltr', display: 'block', maxWidth: '100%', height: 'auto' }}
          >
            {comparisonRows.map((row, idx) => {
              const y = chartTopPad + idx * chartRowHeight;
              const ratio = Math.max(0, Math.min(1, row.effectiveFeePct / maxEffectivePct));
              const barWidth = Math.max(4, ratio * chartBarMaxWidth);
              const fillColor = row.isCheapest
                ? '#0f766e'
                : row.isActive
                  ? '#2563eb'
                  : '#94a3b8';
              const label = ui[getPresetLabelKey(row.id)];

              return (
                <g key={row.id} transform={`translate(0, ${y})`}>
                  <text
                    x={0}
                    y={18}
                    fontSize={13}
                    fontWeight={row.isActive || row.isCheapest ? 600 : 400}
                    fill="currentColor"
                  >
                    {label}
                  </text>
                  <rect
                    x={chartLabelWidth}
                    y={6}
                    width={chartBarMaxWidth}
                    height={16}
                    rx={4}
                    fill="currentColor"
                    opacity={0.08}
                  />
                  <rect
                    x={chartLabelWidth}
                    y={6}
                    width={barWidth}
                    height={16}
                    rx={4}
                    fill={fillColor}
                  />
                  <text
                    x={chartLabelWidth + chartBarMaxWidth + 12}
                    y={18}
                    fontSize={13}
                    fontWeight={600}
                    fill="currentColor"
                  >
                    {formatPct(row.effectiveFeePct)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {calculation.ok && comparisonRows.length > 0 && (
        <div className="panel stack">
          <div className="stack">
            <h2>{ui.comparisonHeading}</h2>
            <p className="meta">{ui.comparisonSubheading}</p>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colProcessor}</th>
                  <th>{ui.colRateFormula}</th>
                  <th>{ui.colCharge}</th>
                  <th>{ui.colFee}</th>
                  <th>{ui.colNet}</th>
                  <th>{ui.colEffectivePct}</th>
                  <th>{ui.colAnnualFees}</th>
                  <th>{ui.colCapped}</th>
                  <th aria-label={ui.applyPresetAction} />
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map((row) => (
                  <tr
                    key={row.id}
                    style={
                      row.isCheapest
                        ? { background: 'rgba(15, 118, 110, 0.08)' }
                        : row.isActive
                          ? { background: 'rgba(37, 99, 235, 0.07)' }
                          : undefined
                    }
                  >
                    <td>
                      <strong>{ui[getPresetLabelKey(row.id)]}</strong>
                      {row.isCheapest && (
                        <span className="meta" style={{ marginInlineStart: '6px' }}>
                          ({ui.cheapestBadge})
                        </span>
                      )}
                      {row.isActive && (
                        <span className="meta" style={{ marginInlineStart: '6px' }}>
                          ({ui.activeBadge})
                        </span>
                      )}
                    </td>
                    <td dir="ltr">{formatFormula(row)}</td>
                    <td dir="ltr">{formatMoney(row.chargeAmount)}</td>
                    <td dir="ltr">{formatMoney(row.feeAmount)}</td>
                    <td dir="ltr">{formatMoney(row.netAmount)}</td>
                    <td dir="ltr">{formatPct(row.effectiveFeePct)}</td>
                    <td dir="ltr">{formatMoney(row.annualFees)}</td>
                    <td>{row.wasFeeCapped ? ui.yesLabel : ui.noLabel}</td>
                    <td>
                      {!row.isCustom && (
                        <button
                          type="button"
                          className={row.isActive ? 'btn primary' : 'btn'}
                          onClick={() => applyPreset(row.id as PresetId)}
                        >
                          {ui.applyPresetAction}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
