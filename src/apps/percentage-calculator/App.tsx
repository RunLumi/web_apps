import { useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildCalculationSummary,
  calculateAdjustByPercent,
  calculatePercentChange,
  calculatePercentOf,
  calculateReversePercent,
  calculateSuccessiveChanges,
  calculateWhatPercent,
  DEFAULT_INPUTS,
  MAX_AMOUNT,
  MAX_PERCENT,
  MAX_STACK_STEPS,
  MIN_STACK_STEPS,
  MODE_ORDER,
  type AdjustDirection,
  type BarTone,
  type PercentCalculation,
  type PercentErrorCode,
  type PercentMode,
  type Result,
  type VisualBarItem,
} from './percent';

const MODE_LABEL_KEYS: Record<PercentMode, string> = {
  change: 'modeChange',
  reverse: 'modeReverse',
  of: 'modeOf',
  'what-percent': 'modeWhatPercent',
  adjust: 'modeAdjust',
  stack: 'modeStack',
};

const ERROR_LABEL_KEYS: Record<PercentErrorCode, string> = {
  invalidNumber: 'errorInvalidNumber',
  outOfRange: 'errorOutOfRange',
  fromCannotBeZero: 'errorFromCannotBeZero',
  wholeCannotBeZero: 'errorWholeCannotBeZero',
  reversePercentNegative: 'errorReversePercentNegative',
  percentOutOfRange: 'errorPercentOutOfRange',
  stackCountInvalid: 'errorStackCountInvalid',
  stackStepTooLow: 'errorStackStepTooLow',
  overflow: 'errorOverflow',
};

const TONE_FILL: Record<BarTone, string> = {
  neutral: 'var(--muted, #64748b)',
  positive: 'var(--accent, #0f766e)',
  negative: 'var(--danger, #dc2626)',
  accent: 'var(--accent, #0f766e)',
};

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function ComparisonBars({
  lang,
  ui,
  bars,
  stacked,
  formatVal,
}: {
  lang: AppProps['lang'];
  ui: AppProps['ui'];
  bars: VisualBarItem[];
  stacked: boolean;
  formatVal: (value: number) => string;
}) {
  if (stacked && bars.length === 2) {
    const partBar = bars[0];
    const remBar = bars[1];
    const partW = Math.max(0, Math.min(400, (partBar.widthPct / 100) * 400));
    const remW = Math.max(0, 400 - partW);

    return (
      <div className="stack">
        <svg
          viewBox="0 0 400 28"
          width="100%"
          height="28"
          preserveAspectRatio="none"
          role="img"
          aria-label={ui.visualHeading}
          style={{ display: 'block', borderRadius: '8px', overflow: 'hidden' }}
        >
          <rect x="0" y="0" width="400" height="28" rx="6" fill="var(--line, #e2e8f0)" />
          {partW > 0 && (
            <rect x="0" y="0" width={partW} height="28" fill={TONE_FILL[partBar.tone]} />
          )}
          {remW > 0 && (
            <rect x={partW} y="0" width={remW} height="28" fill={TONE_FILL[remBar.tone]} />
          )}
        </svg>
        <div className="row">
          <span className="meta">
            {ui[partBar.labelKey]}:{' '}
            <strong dir="ltr">{formatVal(partBar.value)}</strong> (
            <span dir="ltr">{formatPercent(lang, partBar.widthPct / 100)}</span>)
          </span>
          <span className="meta">
            {ui[remBar.labelKey]}:{' '}
            <strong dir="ltr">{formatVal(remBar.value)}</strong> (
            <span dir="ltr">{formatPercent(lang, remBar.widthPct / 100)}</span>)
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      {bars.map((bar) => {
        const barW = Math.max(bar.widthPct > 0 ? 4 : 0, (bar.widthPct / 100) * 400);
        return (
          <div className="stack" key={bar.id}>
            <div className="row">
              <span className="meta">{ui[bar.labelKey]}</span>
              <strong dir="ltr">{formatVal(bar.value)}</strong>
            </div>
            <svg
              viewBox="0 0 400 16"
              width="100%"
              height="16"
              preserveAspectRatio="none"
              role="img"
              aria-label={ui[bar.labelKey]}
              style={{ display: 'block', borderRadius: '6px', overflow: 'hidden' }}
            >
              <rect x="0" y="0" width="400" height="16" rx="6" fill="var(--line, #e2e8f0)" />
              {barW > 0 && (
                <rect
                  x="0"
                  y="0"
                  width={barW}
                  height="16"
                  rx="6"
                  fill={TONE_FILL[bar.tone]}
                />
              )}
            </svg>
          </div>
        );
      })}
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<PercentMode>('change');

  const [changeFrom, setChangeFrom] = useState<string>(String(DEFAULT_INPUTS.changeFrom));
  const [changeTo, setChangeTo] = useState<string>(String(DEFAULT_INPUTS.changeTo));

  const [reverseFinal, setReverseFinal] = useState<string>(String(DEFAULT_INPUTS.reverseFinal));
  const [reversePercent, setReversePercent] = useState<string>(
    String(DEFAULT_INPUTS.reversePercent),
  );

  const [ofPercent, setOfPercent] = useState<string>(String(DEFAULT_INPUTS.ofPercent));
  const [ofWhole, setOfWhole] = useState<string>(String(DEFAULT_INPUTS.ofWhole));

  const [whatPart, setWhatPart] = useState<string>(String(DEFAULT_INPUTS.whatPart));
  const [whatWhole, setWhatWhole] = useState<string>(String(DEFAULT_INPUTS.whatWhole));

  const [adjustBase, setAdjustBase] = useState<string>(String(DEFAULT_INPUTS.adjustBase));
  const [adjustPercent, setAdjustPercent] = useState<string>(String(DEFAULT_INPUTS.adjustPercent));
  const [adjustDirection, setAdjustDirection] = useState<AdjustDirection>(
    DEFAULT_INPUTS.adjustDirection,
  );

  const [stackBase, setStackBase] = useState<string>(String(DEFAULT_INPUTS.stackBase));
  const [stackChanges, setStackChanges] = useState<string[]>(() =>
    DEFAULT_INPUTS.stackChanges.map((v) => String(v)),
  );

  let calculation: Result<PercentCalculation>;
  if (mode === 'change') {
    calculation = calculatePercentChange(parseField(changeFrom), parseField(changeTo));
  } else if (mode === 'reverse') {
    calculation = calculateReversePercent(parseField(reverseFinal), parseField(reversePercent));
  } else if (mode === 'of') {
    calculation = calculatePercentOf(parseField(ofPercent), parseField(ofWhole));
  } else if (mode === 'what-percent') {
    calculation = calculateWhatPercent(parseField(whatPart), parseField(whatWhole));
  } else if (mode === 'adjust') {
    calculation = calculateAdjustByPercent(
      parseField(adjustBase),
      parseField(adjustPercent),
      adjustDirection,
    );
  } else {
    calculation = calculateSuccessiveChanges(
      parseField(stackBase),
      stackChanges.map((raw) => parseField(raw)),
    );
  }

  const formatNum = (value: number, maxDecimals = 2): string =>
    formatNumber(lang, value, {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxDecimals,
    });

  const formatFixed = (value: number): string =>
    formatNumber(lang, value, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatSignedNum = (value: number, maxDecimals = 2): string => {
    const abs = Math.abs(value);
    const formatted = formatNum(abs, maxDecimals);
    if (value > 0) return `+${formatted}`;
    if (value < 0) return `−${formatted}`;
    return formatted;
  };

  const formatPct = (pct: number): string =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatSignedPct = (pct: number): string => {
    const abs = formatPct(Math.abs(pct));
    if (pct > 0) return `+${abs}`;
    if (pct < 0) return `−${abs}`;
    return abs;
  };

  const formatMult = (mult: number): string =>
    `${formatNumber(lang, mult, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    })}×`;

  const resetCurrentMode = () => {
    if (mode === 'change') {
      setChangeFrom(String(DEFAULT_INPUTS.changeFrom));
      setChangeTo(String(DEFAULT_INPUTS.changeTo));
    } else if (mode === 'reverse') {
      setReverseFinal(String(DEFAULT_INPUTS.reverseFinal));
      setReversePercent(String(DEFAULT_INPUTS.reversePercent));
    } else if (mode === 'of') {
      setOfPercent(String(DEFAULT_INPUTS.ofPercent));
      setOfWhole(String(DEFAULT_INPUTS.ofWhole));
    } else if (mode === 'what-percent') {
      setWhatPart(String(DEFAULT_INPUTS.whatPart));
      setWhatWhole(String(DEFAULT_INPUTS.whatWhole));
    } else if (mode === 'adjust') {
      setAdjustBase(String(DEFAULT_INPUTS.adjustBase));
      setAdjustPercent(String(DEFAULT_INPUTS.adjustPercent));
      setAdjustDirection(DEFAULT_INPUTS.adjustDirection);
    } else {
      setStackBase(String(DEFAULT_INPUTS.stackBase));
      setStackChanges(DEFAULT_INPUTS.stackChanges.map((v) => String(v)));
    }
  };

  const updateStackStep = (index: number, value: string) => {
    setStackChanges((prev) => prev.map((item, idx) => (idx === index ? value : item)));
  };

  const addStackStep = () => {
    setStackChanges((prev) => (prev.length < MAX_STACK_STEPS ? [...prev, '-10'] : prev));
  };

  const removeStackStep = (index: number) => {
    setStackChanges((prev) =>
      prev.length > MIN_STACK_STEPS ? prev.filter((_, idx) => idx !== index) : prev,
    );
  };

  const summaryText = calculation.ok ? buildCalculationSummary(calculation.value, ui) : '';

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

      <div className="split">
        <div className="stack">
          <h2>{ui.inputsHeading}</h2>

          {mode === 'change' && (
            <div className="stack">
              <div className="pair">
                <label>
                  {ui.fromLabel}
                  <input
                    type="number"
                    min={-MAX_AMOUNT}
                    max={MAX_AMOUNT}
                    step="any"
                    value={changeFrom}
                    onChange={(e) => setChangeFrom(e.target.value)}
                  />
                </label>
                <label>
                  {ui.toLabel}
                  <input
                    type="number"
                    min={-MAX_AMOUNT}
                    max={MAX_AMOUNT}
                    step="any"
                    value={changeTo}
                    onChange={(e) => setChangeTo(e.target.value)}
                  />
                </label>
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setChangeFrom(changeTo);
                    setChangeTo(changeFrom);
                  }}
                >
                  {ui.swapValues}
                </button>
                <button type="button" className="btn" onClick={resetCurrentMode}>
                  {ui.resetDefaults}
                </button>
              </div>
            </div>
          )}

          {mode === 'reverse' && (
            <div className="stack">
              <div className="pair">
                <label>
                  {ui.reverseFinalLabel}
                  <input
                    type="number"
                    min={-MAX_AMOUNT}
                    max={MAX_AMOUNT}
                    step="any"
                    value={reverseFinal}
                    onChange={(e) => setReverseFinal(e.target.value)}
                  />
                </label>
                <label>
                  {ui.reversePercentLabel}
                  <input
                    type="number"
                    min={0}
                    max={MAX_PERCENT}
                    step="any"
                    value={reversePercent}
                    onChange={(e) => setReversePercent(e.target.value)}
                  />
                </label>
              </div>
              <div className="actions">
                <button type="button" className="btn" onClick={resetCurrentMode}>
                  {ui.resetDefaults}
                </button>
              </div>
            </div>
          )}

          {mode === 'of' && (
            <div className="stack">
              <div className="pair">
                <label>
                  {ui.ofPercentLabel}
                  <input
                    type="number"
                    min={-MAX_PERCENT}
                    max={MAX_PERCENT}
                    step="any"
                    value={ofPercent}
                    onChange={(e) => setOfPercent(e.target.value)}
                  />
                </label>
                <label>
                  {ui.ofWholeLabel}
                  <input
                    type="number"
                    min={-MAX_AMOUNT}
                    max={MAX_AMOUNT}
                    step="any"
                    value={ofWhole}
                    onChange={(e) => setOfWhole(e.target.value)}
                  />
                </label>
              </div>
              <div className="actions">
                <button type="button" className="btn" onClick={resetCurrentMode}>
                  {ui.resetDefaults}
                </button>
              </div>
            </div>
          )}

          {mode === 'what-percent' && (
            <div className="stack">
              <div className="pair">
                <label>
                  {ui.whatPartLabel}
                  <input
                    type="number"
                    min={-MAX_AMOUNT}
                    max={MAX_AMOUNT}
                    step="any"
                    value={whatPart}
                    onChange={(e) => setWhatPart(e.target.value)}
                  />
                </label>
                <label>
                  {ui.whatWholeLabel}
                  <input
                    type="number"
                    min={-MAX_AMOUNT}
                    max={MAX_AMOUNT}
                    step="any"
                    value={whatWhole}
                    onChange={(e) => setWhatWhole(e.target.value)}
                  />
                </label>
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setWhatPart(whatWhole);
                    setWhatWhole(whatPart);
                  }}
                >
                  {ui.swapValues}
                </button>
                <button type="button" className="btn" onClick={resetCurrentMode}>
                  {ui.resetDefaults}
                </button>
              </div>
            </div>
          )}

          {mode === 'adjust' && (
            <div className="stack">
              <div className="pair">
                <label>
                  {ui.adjustBaseLabel}
                  <input
                    type="number"
                    min={-MAX_AMOUNT}
                    max={MAX_AMOUNT}
                    step="any"
                    value={adjustBase}
                    onChange={(e) => setAdjustBase(e.target.value)}
                  />
                </label>
                <label>
                  {ui.adjustPercentLabel}
                  <input
                    type="number"
                    min={-MAX_PERCENT}
                    max={MAX_PERCENT}
                    step="any"
                    value={adjustPercent}
                    onChange={(e) => setAdjustPercent(e.target.value)}
                  />
                </label>
              </div>
              <div className="stack">
                <span className="meta">{ui.adjustDirectionLabel}</span>
                <div className="actions" role="group" aria-label={ui.adjustDirectionLabel}>
                  <button
                    type="button"
                    className={adjustDirection === 'increase' ? 'btn primary' : 'btn'}
                    aria-pressed={adjustDirection === 'increase'}
                    onClick={() => setAdjustDirection('increase')}
                  >
                    {ui.directionIncrease}
                  </button>
                  <button
                    type="button"
                    className={adjustDirection === 'decrease' ? 'btn primary' : 'btn'}
                    aria-pressed={adjustDirection === 'decrease'}
                    onClick={() => setAdjustDirection('decrease')}
                  >
                    {ui.directionDecrease}
                  </button>
                </div>
              </div>
              <div className="actions">
                <button type="button" className="btn" onClick={resetCurrentMode}>
                  {ui.resetDefaults}
                </button>
              </div>
            </div>
          )}

          {mode === 'stack' && (
            <div className="stack">
              <label>
                {ui.stackBaseLabel}
                <input
                  type="number"
                  min={-MAX_AMOUNT}
                  max={MAX_AMOUNT}
                  step="any"
                  value={stackBase}
                  onChange={(e) => setStackBase(e.target.value)}
                />
              </label>

              <div className="stack">
                <span className="meta">{ui.stackChangesLabel}</span>
                {stackChanges.map((rawVal, idx) => (
                  <div className="row" key={`step-${idx}`}>
                    <label style={{ flex: 1 }}>
                      {`${ui.stackStepLabel} ${idx + 1} (%)`}
                      <input
                        type="number"
                        min={-100}
                        max={MAX_PERCENT}
                        step="any"
                        value={rawVal}
                        onChange={(e) => updateStackStep(idx, e.target.value)}
                      />
                    </label>
                    {stackChanges.length > MIN_STACK_STEPS && (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => removeStackStep(idx)}
                      >
                        {ui.removeStep}
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="actions">
                <button
                  type="button"
                  className="btn primary"
                  disabled={stackChanges.length >= MAX_STACK_STEPS}
                  onClick={addStackStep}
                >
                  {ui.addStep}
                </button>
                <button type="button" className="btn" onClick={resetCurrentMode}>
                  {ui.resetDefaults}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="panel stack">
          <div className="row">
            <h2>{ui.resultsHeading}</h2>
            {calculation.ok && calculation.value.mode === 'change' && (
              <span className="meta">
                {calculation.value.isIncrease
                  ? ui.statusIncrease
                  : calculation.value.isDecrease
                    ? ui.statusDecrease
                    : ui.statusNoChange}
              </span>
            )}
          </div>

          {calculation.ok ? (
            <div className="stack" aria-live="polite">
              {calculation.value.mode === 'change' && (
                <>
                  <div className="pair">
                    <div className="stack">
                      <span className="meta">{ui.primaryChangeLabel}</span>
                      <span className="stat" dir="ltr">
                        {formatSignedPct(calculation.value.percentChange)}
                      </span>
                    </div>
                    <div className="stack">
                      <span className="meta">{ui.differenceLabel}</span>
                      <span className="stat" dir="ltr">
                        {formatSignedNum(calculation.value.delta, 4)}
                      </span>
                    </div>
                  </div>
                  <div className="pair">
                    <div className="stack">
                      <span className="meta">{ui.multiplierLabel}</span>
                      <strong dir="ltr">{formatMult(calculation.value.multiplier)}</strong>
                    </div>
                    <div className="stack">
                      <span className="meta">{ui.symmetricDiffLabel}</span>
                      <strong dir="ltr">{formatPct(calculation.value.symmetricDiffPct)}</strong>
                    </div>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.percentagePointsLabel}</span>
                    <strong dir="ltr">
                      {`${formatSignedNum(calculation.value.percentagePoints, 2)} ${ui.unitPp}`}
                    </strong>
                  </div>
                  <span className="meta">
                    {ui.pointsNote}{' '}
                    <strong dir="ltr">
                      {`${formatSignedNum(calculation.value.percentagePoints, 2)} ${ui.unitPp}`}
                    </strong>
                  </span>
                </>
              )}

              {calculation.value.mode === 'reverse' && (
                <>
                  <div className="pair">
                    <div className="stack">
                      <span className="meta">{ui.removeIncreaseLabel}</span>
                      <span className="stat" dir="ltr">
                        {formatFixed(calculation.value.originalBeforeIncrease)}
                      </span>
                    </div>
                    <div className="stack">
                      <span className="meta">{ui.removeDiscountLabel}</span>
                      <span className="stat" dir="ltr">
                        {calculation.value.originalBeforeDiscount === null
                          ? ui.notAvailable
                          : formatFixed(calculation.value.originalBeforeDiscount)}
                      </span>
                    </div>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.removedAmountLabel}</span>
                    <strong dir="ltr">
                      {formatFixed(calculation.value.removedIncreaseAmount)}
                    </strong>
                  </div>
                  {calculation.value.removedDiscountAmount !== null ? (
                    <div className="row">
                      <span className="meta">{ui.discountRemovedAmountLabel}</span>
                      <strong dir="ltr">
                        {formatFixed(calculation.value.removedDiscountAmount)}
                      </strong>
                    </div>
                  ) : (
                    <span className="meta">{ui.discount100Unavailable}</span>
                  )}
                  <div className="panel stack">
                    <span className="meta">{ui.reverseTrapHeading}</span>
                    <div className="row">
                      <span className="meta">{ui.naiveSubtractNote}</span>
                      <span dir="ltr">
                        <strong>{formatFixed(calculation.value.naiveDecreaseMistake)}</strong>{' '}
                        ({ui.offByLabel} {formatFixed(Math.abs(calculation.value.naiveIncreaseGap))})
                      </span>
                    </div>
                    {calculation.value.naiveIncreaseMistake !== null &&
                      calculation.value.naiveDiscountGap !== null && (
                        <div className="row">
                          <span className="meta">{ui.naiveAddNote}</span>
                          <span dir="ltr">
                            <strong>{formatFixed(calculation.value.naiveIncreaseMistake)}</strong>{' '}
                            ({ui.offByLabel}{' '}
                            {formatFixed(Math.abs(calculation.value.naiveDiscountGap))})
                          </span>
                        </div>
                      )}
                  </div>
                </>
              )}

              {calculation.value.mode === 'of' && (
                <>
                  <div className="pair">
                    <div className="stack">
                      <span className="meta">{ui.partResultLabel}</span>
                      <span className="stat" dir="ltr">
                        {formatNum(calculation.value.part, 4)}
                      </span>
                    </div>
                    <div className="stack">
                      <span className="meta">{ui.remainderLabel}</span>
                      <span className="stat" dir="ltr">
                        {formatNum(calculation.value.remainder, 4)}
                      </span>
                    </div>
                  </div>
                  <div className="pair">
                    <div className="stack">
                      <span className="meta">{ui.multiplierLabel}</span>
                      <strong dir="ltr">{formatMult(calculation.value.multiplier)}</strong>
                    </div>
                    <div className="stack">
                      <span className="meta">{ui.remainderPercentLabel}</span>
                      <strong dir="ltr">{formatPct(calculation.value.remainderPct)}</strong>
                    </div>
                  </div>
                </>
              )}

              {calculation.value.mode === 'what-percent' && (
                <>
                  <div className="pair">
                    <div className="stack">
                      <span className="meta">{ui.percentResultLabel}</span>
                      <span className="stat" dir="ltr">
                        {formatPct(calculation.value.percent)}
                      </span>
                    </div>
                    <div className="stack">
                      <span className="meta">{ui.remainderLabel}</span>
                      <span className="stat" dir="ltr">
                        {formatNum(calculation.value.remaining, 4)}
                      </span>
                    </div>
                  </div>
                  <div className="pair">
                    <div className="stack">
                      <span className="meta">{ui.multiplierLabel}</span>
                      <strong dir="ltr">{formatMult(calculation.value.ratio)}</strong>
                    </div>
                    <div className="stack">
                      <span className="meta">{ui.remainderPercentLabel}</span>
                      <strong dir="ltr">{formatPct(calculation.value.remainingPct)}</strong>
                    </div>
                  </div>
                </>
              )}

              {calculation.value.mode === 'adjust' && (
                <>
                  <div className="pair">
                    <div className="stack">
                      <span className="meta">{ui.adjustedResultLabel}</span>
                      <span className="stat" dir="ltr">
                        {formatNum(calculation.value.primaryValue, 4)}
                      </span>
                    </div>
                    <div className="stack">
                      <span className="meta">{ui.differenceLabel}</span>
                      <span className="stat" dir="ltr">
                        {formatSignedNum(calculation.value.primaryDelta, 4)}
                      </span>
                    </div>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.increasedLabel}</span>
                    <strong dir="ltr">
                      {`${formatNum(calculation.value.increasedValue, 4)} (${formatMult(calculation.value.increaseMultiplier)})`}
                    </strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.decreasedLabel}</span>
                    <strong dir="ltr">
                      {`${formatNum(calculation.value.decreasedValue, 4)} (${formatMult(calculation.value.decreaseMultiplier)})`}
                    </strong>
                  </div>
                </>
              )}

              {calculation.value.mode === 'stack' && (
                <>
                  <div className="pair">
                    <div className="stack">
                      <span className="meta">{ui.netChangeLabel}</span>
                      <span className="stat" dir="ltr">
                        {formatSignedPct(calculation.value.netChangePct)}
                      </span>
                    </div>
                    <div className="stack">
                      <span className="meta">{ui.finalValueLabel}</span>
                      <span className="stat" dir="ltr">
                        {formatNum(calculation.value.finalValue, 4)}
                      </span>
                    </div>
                  </div>
                  <div className="pair">
                    <div className="stack">
                      <span className="meta">{ui.naiveSumLabel}</span>
                      <strong dir="ltr">{formatSignedPct(calculation.value.naiveSumPct)}</strong>
                    </div>
                    <div className="stack">
                      <span className="meta">{ui.compoundingGapLabel}</span>
                      <strong dir="ltr">
                        {`${formatSignedNum(calculation.value.compoundingGapPp, 2)} ${ui.unitPp}`}
                      </strong>
                    </div>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.multiplierLabel}</span>
                    <strong dir="ltr">{formatMult(calculation.value.netMultiplier)}</strong>
                  </div>
                  <span className="meta">{ui.stackExplainNote}</span>
                </>
              )}

              <div className="stack">
                <span className="meta">{ui.visualHeading}</span>
                <ComparisonBars
                  lang={lang}
                  ui={ui}
                  bars={calculation.value.bars}
                  stacked={
                    (calculation.value.mode === 'of' ||
                      calculation.value.mode === 'what-percent') &&
                    calculation.value.isStackedPart
                  }
                  formatVal={(v) => formatNum(v, 2)}
                />
              </div>

              <div className="actions">
                <Copy common={common} text={summaryText}>
                  {ui.copySummary}
                </Copy>
              </div>
            </div>
          ) : (
            <p role="alert">{ui[ERROR_LABEL_KEYS[calculation.error]]}</p>
          )}
        </div>
      </div>

      {calculation.ok && (
        <div className="panel stack">
          <h2>{ui.stepsHeading}</h2>
          <pre className="output" dir="ltr">
            {calculation.value.steps.join('\n')}
          </pre>
        </div>
      )}

      {calculation.ok && calculation.value.mode === 'stack' && (
        <div className="panel stack">
          <h2>{ui.stackTableHeading}</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colStep}</th>
                  <th>{ui.colChangePct}</th>
                  <th>{ui.colStepFactor}</th>
                  <th>{ui.colRunningFactor}</th>
                  <th>{ui.colStepDelta}</th>
                  <th>{ui.colRunningValue}</th>
                </tr>
              </thead>
              <tbody>
                {calculation.value.rows.map((row) => (
                  <tr key={row.index}>
                    <td dir="ltr">{row.index}</td>
                    <td dir="ltr">{formatSignedPct(row.changePct)}</td>
                    <td dir="ltr">{formatMult(row.stepMultiplier)}</td>
                    <td dir="ltr">{formatMult(row.runningMultiplier)}</td>
                    <td dir="ltr">{formatSignedNum(row.stepDelta, 4)}</td>
                    <td dir="ltr">{formatNum(row.runningValue, 4)}</td>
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
