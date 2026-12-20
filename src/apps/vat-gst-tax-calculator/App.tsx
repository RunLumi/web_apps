import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildInvoiceCsv,
  buildSingleSummary,
  calculateInvoice,
  calculateSingleTax,
  DEFAULT_INVOICE_LINES,
  DEFAULT_SINGLE_INPUT,
  MAX_AMOUNT,
  MAX_INVOICE_LINES,
  MAX_QTY,
  MAX_RATE_PERCENT,
  MIN_INVOICE_LINES,
  MODE_ORDER,
  TAX_PRESETS,
  type CalcMode,
  type DiscountOrder,
  type DiscountType,
  type InvoiceLineInput,
  type TaxErrorCode,
  type TaxPresetId,
  type TaxStackMode,
} from './tax';

const MODE_LABEL_KEYS: Record<CalcMode, string> = {
  add: 'modeAdd',
  extract: 'modeExtract',
  invoice: 'modeInvoice',
};

const ERROR_LABEL_KEYS: Record<TaxErrorCode, string> = {
  invalidNumber: 'errorInvalidNumber',
  negativeAmount: 'errorNegativeAmount',
  amountOutOfRange: 'errorAmountOutOfRange',
  rateOutOfRange: 'errorRateOutOfRange',
  discountOutOfRange: 'errorDiscountOutOfRange',
  discountExceedsAmount: 'errorDiscountExceedsAmount',
  invalidQuantity: 'errorInvalidQuantity',
  tooManyLines: 'errorTooManyLines',
  noLines: 'errorNoLines',
  overflow: 'errorOverflow',
};

type EditableLine = {
  id: string;
  description: string;
  quantity: string;
  unitPrice: string;
  taxRatePct: string;
};

function toEditableLines(items: readonly InvoiceLineInput[]): EditableLine[] {
  return items.map((item) => ({
    id: item.id,
    description: item.description,
    quantity: String(item.quantity),
    unitPrice: String(item.unitPrice),
    taxRatePct: String(item.taxRatePct),
  }));
}

function parseField(raw: string): number {
  const trimmed = raw.trim();
  return trimmed === '' ? Number.NaN : Number(trimmed);
}

function formatMoney(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatRate(lang: AppProps['lang'], ratePct: number): string {
  return `${formatNumber(lang, ratePct, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  })}%`;
}

function formatMult(lang: AppProps['lang'], factor: number): string {
  return `${formatNumber(lang, factor, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  })}×`;
}

function ShareBar({
  lang,
  ui,
  netFraction,
  tax1Fraction,
  tax2Fraction,
  secondaryEnabled,
}: {
  lang: AppProps['lang'];
  ui: AppProps['ui'];
  netFraction: number;
  tax1Fraction: number;
  tax2Fraction: number;
  secondaryEnabled: boolean;
}) {
  const totalW = 400;
  const netW = Math.max(0, Math.min(totalW, netFraction * totalW));
  const tax1W = Math.max(0, Math.min(totalW - netW, tax1Fraction * totalW));
  const tax2W = secondaryEnabled ? Math.max(0, totalW - netW - tax1W) : 0;

  return (
    <div className="stack">
      <span className="meta">{ui.visualHeading}</span>
      <svg
        viewBox="0 0 400 26"
        width="100%"
        height="26"
        preserveAspectRatio="none"
        role="img"
        aria-label={ui.visualHeading}
        style={{ display: 'block', borderRadius: '8px', overflow: 'hidden' }}
      >
        <rect x="0" y="0" width="400" height="26" fill="var(--line, #e2e8f0)" />
        {netW > 0 && <rect x="0" y="0" width={netW} height="26" fill="var(--accent, #0f766e)" />}
        {tax1W > 0 && (
          <rect x={netW} y="0" width={tax1W} height="26" fill="var(--warn, #d97706)" />
        )}
        {tax2W > 0 && (
          <rect x={netW + tax1W} y="0" width={tax2W} height="26" fill="var(--danger, #dc2626)" />
        )}
      </svg>
      <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
        <span className="meta">
          {ui.legendNet}: <strong dir="ltr">{formatPercent(lang, netFraction)}</strong>
        </span>
        <span className="meta">
          {ui.legendTax1}: <strong dir="ltr">{formatPercent(lang, tax1Fraction)}</strong>
        </span>
        {secondaryEnabled && (
          <span className="meta">
            {ui.legendTax2}: <strong dir="ltr">{formatPercent(lang, tax2Fraction)}</strong>
          </span>
        )}
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<CalcMode>(DEFAULT_SINGLE_INPUT.mode);
  const [presetId, setPresetId] = useState<TaxPresetId>('uk');
  const [amount, setAmount] = useState<string>(String(DEFAULT_SINGLE_INPUT.amount));
  const [primaryRate, setPrimaryRate] = useState<string>(
    String(DEFAULT_SINGLE_INPUT.primaryRatePct),
  );
  const [secondaryEnabled, setSecondaryEnabled] = useState<boolean>(
    DEFAULT_SINGLE_INPUT.secondaryEnabled,
  );
  const [secondaryRate, setSecondaryRate] = useState<string>(
    String(DEFAULT_SINGLE_INPUT.secondaryRatePct),
  );
  const [stackMode, setStackMode] = useState<TaxStackMode>(DEFAULT_SINGLE_INPUT.stackMode);
  const [discountType, setDiscountType] = useState<DiscountType>(
    DEFAULT_SINGLE_INPUT.discountType,
  );
  const [discountValue, setDiscountValue] = useState<string>(
    String(DEFAULT_SINGLE_INPUT.discountValue),
  );
  const [discountOrder, setDiscountOrder] = useState<DiscountOrder>(
    DEFAULT_SINGLE_INPUT.discountOrder,
  );

  const [invoiceLines, setInvoiceLines] = useState<EditableLine[]>(() =>
    toEditableLines(DEFAULT_INVOICE_LINES),
  );
  const [nextLineSeq, setNextLineSeq] = useState<number>(DEFAULT_INVOICE_LINES.length + 1);

  const singleResult =
    mode === 'add' || mode === 'extract'
      ? calculateSingleTax({
          mode,
          amount: parseField(amount),
          primaryRatePct: parseField(primaryRate),
          secondaryEnabled,
          secondaryRatePct: parseField(secondaryRate),
          stackMode,
          discountType,
          discountValue: discountValue.trim() === '' ? 0 : parseField(discountValue),
          discountOrder,
        })
      : null;

  const invoiceResult =
    mode === 'invoice'
      ? calculateInvoice(
          invoiceLines.map((line, idx) => ({
            id: line.id,
            description: line.description.trim() || `${ui.defaultItemLabel} ${idx + 1}`,
            quantity: parseField(line.quantity),
            unitPrice: parseField(line.unitPrice),
            taxRatePct: parseField(line.taxRatePct),
          })),
        )
      : null;

  const selectPreset = (id: TaxPresetId) => {
    setPresetId(id);
    const match = TAX_PRESETS.find((p) => p.id === id);
    if (match && id !== 'custom') {
      setPrimaryRate(String(match.ratePct));
    }
  };

  const handlePrimaryRateChange = (raw: string) => {
    setPrimaryRate(raw);
    const parsed = parseField(raw);
    if (!Number.isFinite(parsed)) {
      setPresetId('custom');
      return;
    }
    const currentPreset = TAX_PRESETS.find((p) => p.id === presetId);
    if (!currentPreset || currentPreset.id === 'custom' || currentPreset.ratePct !== parsed) {
      setPresetId('custom');
    }
  };

  const resetSingleDefaults = () => {
    setPresetId('uk');
    setAmount(String(DEFAULT_SINGLE_INPUT.amount));
    setPrimaryRate(String(DEFAULT_SINGLE_INPUT.primaryRatePct));
    setSecondaryEnabled(DEFAULT_SINGLE_INPUT.secondaryEnabled);
    setSecondaryRate(String(DEFAULT_SINGLE_INPUT.secondaryRatePct));
    setStackMode(DEFAULT_SINGLE_INPUT.stackMode);
    setDiscountType(DEFAULT_SINGLE_INPUT.discountType);
    setDiscountValue(String(DEFAULT_SINGLE_INPUT.discountValue));
    setDiscountOrder(DEFAULT_SINGLE_INPUT.discountOrder);
  };

  const resetInvoiceDefaults = () => {
    setInvoiceLines(toEditableLines(DEFAULT_INVOICE_LINES));
    setNextLineSeq(DEFAULT_INVOICE_LINES.length + 1);
  };

  const updateLine = (id: string, field: keyof Omit<EditableLine, 'id'>, value: string) => {
    setInvoiceLines((prev) =>
      prev.map((line) => (line.id === id ? { ...line, [field]: value } : line)),
    );
  };

  const addLine = () => {
    if (invoiceLines.length >= MAX_INVOICE_LINES) return;
    const defaultRate =
      TAX_PRESETS.find((p) => p.id === presetId && p.id !== 'custom')?.ratePct ??
      (Number.isFinite(parseField(primaryRate)) ? parseField(primaryRate) : 20);
    setInvoiceLines((prev) => [
      ...prev,
      {
        id: `line-${nextLineSeq}`,
        description: '',
        quantity: '1',
        unitPrice: '0',
        taxRatePct: String(Math.max(0, Math.min(MAX_RATE_PERCENT, defaultRate))),
      },
    ]);
    setNextLineSeq((seq) => seq + 1);
  };

  const removeLine = (id: string) => {
    setInvoiceLines((prev) =>
      prev.length > MIN_INVOICE_LINES ? prev.filter((line) => line.id !== id) : prev,
    );
  };

  const summaryText =
    singleResult && singleResult.ok
      ? buildSingleSummary(singleResult.value, {
          modeLabel: ui[MODE_LABEL_KEYS[singleResult.value.mode]],
          netLabel: ui.taxableNetLabel,
          discountLabel: ui.discountAmountLabel,
          tax1Label: ui.primaryTaxLabel,
          tax2Label: ui.secondaryTaxLabel,
          totalTaxLabel: ui.totalTaxLabel,
          effectiveRateLabel: ui.effectiveRateLabel,
          grossLabel: ui.finalPayableLabel,
        })
      : '';

  const csvText =
    invoiceResult && invoiceResult.ok
      ? buildInvoiceCsv(invoiceResult.value, {
          colLine: ui.colLine,
          colDescription: ui.colDescription,
          colQuantity: ui.colQuantity,
          colUnitPrice: ui.colUnitPrice,
          colTaxRate: ui.colTaxRate,
          colNet: ui.colNet,
          colTax: ui.colTax,
          colGross: ui.colGross,
          bucketHeading: ui.bucketHeading,
          colLinesCount: ui.colLinesCount,
          subtotalNetLabel: ui.subtotalNetLabel,
          totalTaxLabel: ui.totalTaxLabel,
          grandTotalLabel: ui.grandTotalLabel,
        })
      : '';

  return (
    <div className="stack">
      <div className="stack">
        <span className="meta">{ui.modeLabel}</span>
        <div className="actions" role="tablist" aria-label={ui.modeLabel}>
          {MODE_ORDER.map((modeKey) => (
            <button
              key={modeKey}
              type="button"
              role="tab"
              aria-selected={mode === modeKey}
              className={mode === modeKey ? 'btn primary' : 'btn'}
              onClick={() => setMode(modeKey)}
            >
              {ui[MODE_LABEL_KEYS[modeKey]]}
            </button>
          ))}
        </div>
      </div>

      {(mode === 'add' || mode === 'extract') && singleResult !== null && (
        <>
          <div className="split">
            <div className="stack">
              <h2>{ui.inputsHeading}</h2>

              <label>
                {ui.presetsLabel}
                <select
                  value={presetId}
                  onChange={(e) => selectPreset(e.target.value as TaxPresetId)}
                >
                  {TAX_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {ui[preset.labelKey]}
                    </option>
                  ))}
                </select>
              </label>
              <span className="meta">{ui.presetsNote}</span>

              <div className="pair">
                <label>
                  {mode === 'add' ? ui.netInputLabel : ui.grossInputLabel}
                  <input
                    type="number"
                    min={0}
                    max={MAX_AMOUNT}
                    step="any"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </label>
                <label>
                  {ui.primaryRateLabel}
                  <input
                    type="number"
                    min={0}
                    max={MAX_RATE_PERCENT}
                    step="any"
                    value={primaryRate}
                    onChange={(e) => handlePrimaryRateChange(e.target.value)}
                  />
                </label>
              </div>

              <div className="panel stack">
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={secondaryEnabled}
                    onChange={(e) => setSecondaryEnabled(e.target.checked)}
                    style={{ width: 'auto' }}
                  />
                  <span>{ui.secondaryToggleLabel}</span>
                </label>

                {secondaryEnabled && (
                  <div className="pair">
                    <label>
                      {ui.secondaryRateLabel}
                      <input
                        type="number"
                        min={0}
                        max={MAX_RATE_PERCENT}
                        step="any"
                        value={secondaryRate}
                        onChange={(e) => setSecondaryRate(e.target.value)}
                      />
                    </label>
                    <label>
                      {ui.stackModeLabel}
                      <select
                        value={stackMode}
                        onChange={(e) => setStackMode(e.target.value as TaxStackMode)}
                      >
                        <option value="additive">{ui.stackAdditive}</option>
                        <option value="compound">{ui.stackCompound}</option>
                      </select>
                    </label>
                  </div>
                )}
              </div>

              <div className="panel stack">
                <span className="meta">{ui.discountHeading}</span>
                <div className="pair">
                  <label>
                    {ui.discountTypeLabel}
                    <select
                      value={discountType}
                      onChange={(e) => setDiscountType(e.target.value as DiscountType)}
                    >
                      <option value="percent">{ui.discountPercent}</option>
                      <option value="fixed">{ui.discountFixed}</option>
                    </select>
                  </label>
                  <label>
                    {ui.discountValueLabel}
                    <input
                      type="number"
                      min={0}
                      max={discountType === 'percent' ? MAX_RATE_PERCENT : MAX_AMOUNT}
                      step="any"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                    />
                  </label>
                </div>
                <div className="stack">
                  <span className="meta">{ui.discountOrderLabel}</span>
                  <div className="actions" role="group" aria-label={ui.discountOrderLabel}>
                    <button
                      type="button"
                      className={discountOrder === 'before-tax' ? 'btn primary' : 'btn'}
                      aria-pressed={discountOrder === 'before-tax'}
                      onClick={() => setDiscountOrder('before-tax')}
                    >
                      {ui.discountBeforeTax}
                    </button>
                    <button
                      type="button"
                      className={discountOrder === 'after-tax' ? 'btn primary' : 'btn'}
                      aria-pressed={discountOrder === 'after-tax'}
                      onClick={() => setDiscountOrder('after-tax')}
                    >
                      {ui.discountAfterTax}
                    </button>
                  </div>
                </div>
              </div>

              <div className="actions">
                <button type="button" className="btn" onClick={resetSingleDefaults}>
                  {ui.resetDefaults}
                </button>
              </div>
            </div>

            <div className="panel stack">
              <h2>{ui.resultsHeading}</h2>

              {singleResult.ok ? (
                <div className="stack" aria-live="polite">
                  <div className="pair">
                    <div className="stack">
                      <span className="meta">
                        {mode === 'add' ? ui.finalPayableLabel : ui.taxableNetLabel}
                      </span>
                      <span className="stat" dir="ltr">
                        {formatMoney(
                          lang,
                          mode === 'add'
                            ? singleResult.value.finalGross
                            : singleResult.value.taxableNet,
                        )}
                      </span>
                    </div>
                    <div className="stack">
                      <span className="meta">{ui.totalTaxLabel}</span>
                      <span className="stat" dir="ltr">
                        {formatMoney(lang, singleResult.value.totalTax)}
                      </span>
                    </div>
                  </div>

                  <div className="row">
                    <span className="meta">
                      {singleResult.value.discountAmount > 0 &&
                      singleResult.value.discountOrder === 'before-tax'
                        ? ui.taxableNetLabel
                        : ui.netAmountLabel}
                    </span>
                    <strong dir="ltr">{formatMoney(lang, singleResult.value.taxableNet)}</strong>
                  </div>

                  {singleResult.value.discountAmount > 0 && (
                    <div className="row">
                      <span className="meta">{ui.discountAmountLabel}</span>
                      <strong dir="ltr">
                        {`−${formatMoney(lang, singleResult.value.discountAmount)}`}
                      </strong>
                    </div>
                  )}

                  <div className="row">
                    <span className="meta">
                      {`${ui.primaryTaxLabel} (${formatRate(lang, singleResult.value.primaryRatePct)})`}
                    </span>
                    <strong dir="ltr">{formatMoney(lang, singleResult.value.primaryTax)}</strong>
                  </div>

                  {singleResult.value.secondaryEnabled && (
                    <div className="row">
                      <span className="meta">
                        {`${ui.secondaryTaxLabel} (${formatRate(lang, singleResult.value.secondaryRatePct)})`}
                      </span>
                      <strong dir="ltr">
                        {formatMoney(lang, singleResult.value.secondaryTax)}
                      </strong>
                    </div>
                  )}

                  {singleResult.value.discountAmount > 0 &&
                    singleResult.value.discountOrder === 'after-tax' && (
                      <div className="row">
                        <span className="meta">{ui.grossBeforeDiscountLabel}</span>
                        <strong dir="ltr">
                          {formatMoney(lang, singleResult.value.grossBeforeDiscount)}
                        </strong>
                      </div>
                    )}

                  <div className="row">
                    <span className="meta">{ui.grossTotalLabel}</span>
                    <strong dir="ltr">{formatMoney(lang, singleResult.value.finalGross)}</strong>
                  </div>

                  <div className="pair">
                    <div className="stack">
                      <span className="meta">{ui.effectiveRateLabel}</span>
                      <strong dir="ltr">
                        {formatRate(lang, singleResult.value.effectiveRatePct)}
                      </strong>
                    </div>
                    <div className="stack">
                      <span className="meta">{ui.combinedMultiplierLabel}</span>
                      <strong dir="ltr">
                        {formatMult(lang, singleResult.value.combinedFactor)}
                      </strong>
                    </div>
                  </div>

                  <ShareBar
                    lang={lang}
                    ui={ui}
                    netFraction={singleResult.value.netShareFraction}
                    tax1Fraction={singleResult.value.primaryTaxShareFraction}
                    tax2Fraction={singleResult.value.secondaryTaxShareFraction}
                    secondaryEnabled={singleResult.value.secondaryEnabled}
                  />

                  {mode === 'extract' && singleResult.value.effectiveRatePct > 0 && (
                    <div className="panel stack">
                      <span className="meta">{ui.trapHeading}</span>
                      <div className="row">
                        <span className="meta">{ui.trapWrongLabel}</span>
                        <span dir="ltr">
                          <strong>{formatMoney(lang, singleResult.value.naiveWrongNet)}</strong> (
                          {ui.trapWrongTaxLabel}:{' '}
                          {formatMoney(lang, singleResult.value.naiveWrongTax)})
                        </span>
                      </div>
                      <div className="row">
                        <span className="meta">{ui.trapGapLabel}</span>
                        <strong dir="ltr">{formatMoney(lang, singleResult.value.trapGap)}</strong>
                      </div>
                    </div>
                  )}

                  <div className="actions">
                    <Copy common={common} text={summaryText}>
                      {ui.copySummary}
                    </Copy>
                  </div>
                </div>
              ) : (
                <p role="alert">{ui[ERROR_LABEL_KEYS[singleResult.error]]}</p>
              )}
            </div>
          </div>

          {singleResult.ok && (
            <div className="panel stack">
              <h2>{ui.stepsHeading}</h2>
              <pre className="output" dir="ltr">
                {singleResult.value.steps.join('\n')}
              </pre>
            </div>
          )}
        </>
      )}

      {mode === 'invoice' && invoiceResult !== null && (
        <div className="stack">
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2>{ui.invoiceHeading}</h2>
              <div className="actions">
                <button
                  type="button"
                  className="btn primary"
                  disabled={invoiceLines.length >= MAX_INVOICE_LINES}
                  onClick={addLine}
                >
                  {ui.addLine}
                </button>
                <button type="button" className="btn" onClick={resetInvoiceDefaults}>
                  {ui.resetDefaults}
                </button>
              </div>
            </div>
            <span className="meta">{ui.invoiceLimitNote}</span>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colLine}</th>
                    <th>{ui.colDescription}</th>
                    <th>{ui.colQuantity}</th>
                    <th>{ui.colUnitPrice}</th>
                    <th>{ui.colTaxRate}</th>
                    <th>{ui.colNet}</th>
                    <th>{ui.colTax}</th>
                    <th>{ui.colGross}</th>
                    <th>{ui.colActions}</th>
                  </tr>
                </thead>
                <tbody>
                  {invoiceLines.map((line, idx) => {
                    const computed = invoiceResult.ok ? invoiceResult.value.lines[idx] : undefined;
                    return (
                      <tr key={line.id}>
                        <td dir="ltr">{idx + 1}</td>
                        <td>
                          <input
                            type="text"
                            aria-label={`${ui.colDescription} ${idx + 1}`}
                            placeholder={`${ui.itemPlaceholder} ${idx + 1}`}
                            value={line.description}
                            onChange={(e) => updateLine(line.id, 'description', e.target.value)}
                            style={{ minWidth: '10rem' }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            aria-label={`${ui.colQuantity} ${idx + 1}`}
                            min={0}
                            max={MAX_QTY}
                            step="any"
                            value={line.quantity}
                            onChange={(e) => updateLine(line.id, 'quantity', e.target.value)}
                            style={{ width: '5.5rem' }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            aria-label={`${ui.colUnitPrice} ${idx + 1}`}
                            min={0}
                            max={MAX_AMOUNT}
                            step="any"
                            value={line.unitPrice}
                            onChange={(e) => updateLine(line.id, 'unitPrice', e.target.value)}
                            style={{ width: '7rem' }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            aria-label={`${ui.colTaxRate} ${idx + 1}`}
                            min={0}
                            max={MAX_RATE_PERCENT}
                            step="any"
                            value={line.taxRatePct}
                            onChange={(e) => updateLine(line.id, 'taxRatePct', e.target.value)}
                            style={{ width: '5.5rem' }}
                          />
                        </td>
                        <td dir="ltr">{computed ? formatMoney(lang, computed.netAmount) : '—'}</td>
                        <td dir="ltr">{computed ? formatMoney(lang, computed.taxAmount) : '—'}</td>
                        <td dir="ltr">
                          {computed ? formatMoney(lang, computed.grossAmount) : '—'}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn"
                            disabled={invoiceLines.length <= MIN_INVOICE_LINES}
                            onClick={() => removeLine(line.id)}
                          >
                            {ui.removeLine}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {!invoiceResult.ok && (
              <p role="alert">{ui[ERROR_LABEL_KEYS[invoiceResult.error]]}</p>
            )}
          </div>

          {invoiceResult.ok && (
            <div className="split">
              <div className="panel stack">
                <h2>{ui.bucketHeading}</h2>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colTaxRate}</th>
                        <th>{ui.colLinesCount}</th>
                        <th>{ui.colNet}</th>
                        <th>{ui.colTax}</th>
                        <th>{ui.colGross}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoiceResult.value.buckets.map((bucket) => (
                        <tr key={bucket.taxRatePct}>
                          <td dir="ltr">{formatRate(lang, bucket.taxRatePct)}</td>
                          <td dir="ltr">{bucket.lineCount}</td>
                          <td dir="ltr">{formatMoney(lang, bucket.netAmount)}</td>
                          <td dir="ltr">{formatMoney(lang, bucket.taxAmount)}</td>
                          <td dir="ltr">{formatMoney(lang, bucket.grossAmount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="panel stack" aria-live="polite">
                <h2>{ui.resultsHeading}</h2>
                <div className="row">
                  <span className="meta">{ui.subtotalNetLabel}</span>
                  <strong dir="ltr">{formatMoney(lang, invoiceResult.value.subtotalNet)}</strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.totalTaxLabel}</span>
                  <strong dir="ltr">{formatMoney(lang, invoiceResult.value.totalTax)}</strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.effectiveRateLabel}</span>
                  <strong dir="ltr">
                    {formatRate(lang, invoiceResult.value.effectiveRatePct)}
                  </strong>
                </div>
                <div className="stack">
                  <span className="meta">{ui.grandTotalLabel}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(lang, invoiceResult.value.grandTotal)}
                  </span>
                </div>
                <div className="stack">
                  <span className="meta">{ui.exportCsvHeading}</span>
                  <div className="actions">
                    <Download
                      common={common}
                      text={csvText}
                      name="invoice-tax-breakdown.csv"
                      type="text/csv"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
