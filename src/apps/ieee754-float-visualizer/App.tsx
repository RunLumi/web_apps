import { useState } from 'react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  FORMATS,
  FORMAT_ORDER,
  MAX_INPUT_LENGTH,
  convertFormatBits,
  flipBit,
  getPresetInput,
  parseAndDecode,
  type DecodedFloat,
  type FloatErrorCode,
  type FloatFormatId,
  type InputMode,
  type PresetId,
} from './ieee754';

const PRESET_LIST: readonly { id: PresetId; labelKey: string }[] = [
  { id: 'pointOne', labelKey: 'presetPointOne' },
  { id: 'pointTwo', labelKey: 'presetPointTwo' },
  { id: 'pointOnePlusTwo', labelKey: 'presetPointOnePlusTwo' },
  { id: 'pi', labelKey: 'presetPi' },
  { id: 'negZero', labelKey: 'presetNegZero' },
  { id: 'nan', labelKey: 'presetNan' },
  { id: 'infinity', labelKey: 'presetInfinity' },
  { id: 'maxNormal', labelKey: 'presetMaxNormal' },
  { id: 'minSubnormal', labelKey: 'presetMinSubnormal' },
  { id: 'one', labelKey: 'presetOne' },
];

const BIT_GRID_CSS = `
.ieee754-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.ieee754-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1.25rem;
  font-size: 0.875rem;
}
.ieee754-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}
.ieee754-swatch {
  width: 0.85rem;
  height: 0.85rem;
  border-radius: 3px;
  display: inline-block;
  border: 1px solid transparent;
}
.ieee754-swatch-sign {
  background: #dc2626;
  border-color: #b91c1c;
}
.ieee754-swatch-exp {
  background: #0284c7;
  border-color: #0369a1;
}
.ieee754-swatch-mant {
  background: #16a34a;
  border-color: #15803d;
}
.ieee754-bit-groups {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
  align-items: flex-start;
  direction: ltr;
}
.ieee754-group {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  min-width: 0;
  max-width: 100%;
}
.ieee754-group-label {
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  opacity: 0.85;
}
.ieee754-bits {
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem;
}
.ieee754-bit {
  width: 1.75rem;
  height: 2.05rem;
  padding: 0;
  border-radius: 5px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.9rem;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.08rem;
  transition: transform 0.08s ease, filter 0.12s ease;
  color: inherit;
}
.ieee754-bit:hover {
  transform: translateY(-1px);
  filter: brightness(1.08);
}
.ieee754-bit:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}
.ieee754-bit-idx {
  font-size: 0.5rem;
  font-weight: 500;
  opacity: 0.72;
}
.ieee754-bit-sign {
  background: rgba(220, 38, 38, 0.12);
  border: 1px solid rgba(220, 38, 38, 0.55);
  color: #dc2626;
}
.ieee754-bit-sign[aria-pressed='true'] {
  background: #dc2626;
  border-color: #991b1b;
  color: #fff;
}
.ieee754-bit-exp {
  background: rgba(2, 132, 199, 0.12);
  border: 1px solid rgba(2, 132, 199, 0.55);
  color: #0284c7;
}
.ieee754-bit-exp[aria-pressed='true'] {
  background: #0284c7;
  border-color: #075985;
  color: #fff;
}
.ieee754-bit-mant {
  background: rgba(22, 163, 74, 0.12);
  border: 1px solid rgba(22, 163, 74, 0.55);
  color: #16a34a;
}
.ieee754-bit-mant[aria-pressed='true'] {
  background: #16a34a;
  border-color: #166534;
  color: #fff;
}
.ieee754-bit-nibble-gap {
  margin-inline-end: 0.28rem;
}
.ieee754-exact {
  word-break: break-all;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.ieee754-formula {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}
.ieee754-stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
  gap: 0.75rem;
}
.ieee754-stat-card {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}
.ieee754-stat-value {
  word-break: break-word;
  overflow-wrap: anywhere;
}
@media (max-width: 480px) {
  .ieee754-bit {
    width: 1.55rem;
    height: 1.9rem;
    font-size: 0.82rem;
  }
}
`;

function formatError(
  ui: Record<string, string>,
  error: FloatErrorCode,
  detail?: string,
): string {
  switch (error) {
    case 'empty':
      return ui.errorEmpty;
    case 'tooLong':
      return ui.errorTooLong.replace('{max}', detail ?? String(MAX_INPUT_LENGTH));
    case 'invalidDecimal':
      return ui.errorInvalidDecimal;
    case 'invalidHex':
      return ui.errorInvalidHex;
    case 'hexTooWide':
      return ui.errorHexTooWide.replace('{max}', detail ?? '');
    case 'invalidBinary':
      return ui.errorInvalidBinary;
    case 'binaryTooWide':
      return ui.errorBinaryTooWide.replace('{max}', detail ?? '');
    default:
      return ui.errorInvalidDecimal;
  }
}

function getFormatLabel(ui: Record<string, string>, formatId: FloatFormatId): string {
  switch (formatId) {
    case 'binary16':
      return ui.formatBinary16;
    case 'binary32':
      return ui.formatBinary32;
    case 'binary64':
      return ui.formatBinary64;
    default:
      return ui.formatBinary32;
  }
}

function getClassLabel(ui: Record<string, string>, data: DecodedFloat): string {
  switch (data.classification) {
    case 'normal':
      return ui.classNormal;
    case 'subnormal':
      return ui.classSubnormal;
    case 'zero':
      return data.isNegativeZero ? ui.classNegZero : ui.classZero;
    case 'infinity':
      return ui.classInfinity;
    case 'nan':
      return data.isQuietNaN ? ui.classQuietNaN : ui.classSignalingNaN;
    default:
      return ui.classNormal;
  }
}

function getFormulaInfo(
  ui: Record<string, string>,
  data: DecodedFloat,
): { heading: string; expr: string; details: string[] } {
  const signFactor = data.signBit === 1 ? '−1' : '+1';
  const signDetail = ui.formulaSignDetail
    .replace('{sign}', String(data.signBit))
    .replace('{factor}', signFactor);
  const mantDenom = `2^${data.format.mantBits}`;

  if (data.classification === 'nan') {
    return {
      heading: ui.formulaNanLabel,
      expr: `exp = ${data.exponentBits} (${data.exponentBinary}), mant = ${data.mantissaHex} ≠ 0 → ${getClassLabel(ui, data)}`,
      details: [signDetail],
    };
  }
  if (data.classification === 'infinity') {
    return {
      heading: ui.formulaInfinityLabel,
      expr: `(−1)^${data.signBit} × ∞ = ${data.exactDecimal}`,
      details: [signDetail],
    };
  }
  if (data.classification === 'zero') {
    return {
      heading: ui.formulaZeroLabel,
      expr: `(−1)^${data.signBit} × 0 = ${data.exactDecimal}`,
      details: [signDetail],
    };
  }
  if (data.classification === 'subnormal') {
    const expUnbiased = data.unbiasedExponent ?? 1 - data.format.bias;
    const expDetail = ui.formulaSubnormalExpDetail
      .replace('{bias}', String(data.format.bias))
      .replace('{unbiased}', String(expUnbiased));
    return {
      heading: ui.formulaSubnormalLabel,
      expr: `(−1)^${data.signBit} × 2^(1 − ${data.format.bias}) × (0 + ${data.mantissaBits.toString(10)} / ${mantDenom}) = ${signFactor} × 2^(${expUnbiased}) × ${data.significandDisplay}`,
      details: [signDetail, expDetail, ui.formulaImplicitZero],
    };
  }
  const expUnbiased = data.unbiasedExponent ?? data.exponentBits - data.format.bias;
  const expDetail = ui.formulaBiasDetail
    .replace('{biased}', String(data.exponentBits))
    .replace('{bias}', String(data.format.bias))
    .replace('{unbiased}', String(expUnbiased));
  return {
    heading: ui.formulaNormalLabel,
    expr: `(−1)^${data.signBit} × 2^(${data.exponentBits} − ${data.format.bias}) × (1 + ${data.mantissaBits.toString(10)} / ${mantDenom}) = ${signFactor} × 2^(${expUnbiased}) × ${data.significandDisplay}`,
    details: [signDetail, expDetail, ui.formulaImplicitOne],
  };
}

function getInputHint(ui: Record<string, string>, mode: InputMode): string {
  switch (mode) {
    case 'decimal':
      return ui.inputHintDecimal;
    case 'hex':
      return ui.inputHintHex;
    case 'binary':
      return ui.inputHintBinary;
    default:
      return ui.inputHintDecimal;
  }
}

function getInputPlaceholder(ui: Record<string, string>, mode: InputMode): string {
  switch (mode) {
    case 'decimal':
      return ui.placeholderDecimal;
    case 'hex':
      return ui.placeholderHex;
    case 'binary':
      return ui.placeholderBinary;
    default:
      return ui.placeholderDecimal;
  }
}

function buildSummaryText(ui: Record<string, string>, data: DecodedFloat): string {
  const ulpText =
    data.ulpExp2 !== null && data.ulpDecimal !== null
      ? `2^${data.ulpExp2} (${data.ulpDecimal})`
      : ui.notApplicable;
  const errorText =
    data.exactError !== null
      ? data.isExactMatch
        ? ui.exactMatchLabel
        : data.exactError
      : ui.notApplicable;
  return [
    `${getFormatLabel(ui, data.format.id)}`,
    `${ui.statClassLabel}: ${getClassLabel(ui, data)}`,
    `${ui.statHexLabel}: ${data.hexPrefixed}`,
    `${ui.rowFull}: ${data.binaryGrouped}`,
    `${ui.exactDecimalHeading}: ${data.exactDecimal}`,
    `${ui.statErrorLabel}: ${errorText}`,
    `${ui.statUlpLabel}: ${ulpText}`,
  ].join('\n');
}

export default function App({ ui, common }: AppProps) {
  const [formatId, setFormatId] = useState<FloatFormatId>('binary32');
  const [inputMode, setInputMode] = useState<InputMode>('decimal');
  const [inputValue, setInputValue] = useState('0.1');

  const result = parseAndDecode(formatId, inputMode, inputValue);
  const activeFormat = FORMATS[formatId];

  const handleFormatChange = (nextFormat: FloatFormatId) => {
    if (nextFormat === formatId) return;
    if (inputMode !== 'decimal' && result.ok) {
      const converted = convertFormatBits(formatId, nextFormat, result.data.bits);
      setInputMode(converted.mode);
      setInputValue(converted.value);
    }
    setFormatId(nextFormat);
  };

  const handleModeChange = (nextMode: InputMode) => {
    if (nextMode === inputMode) return;
    if (result.ok) {
      if (nextMode === 'hex') {
        setInputValue(result.data.hexPrefixed);
      } else if (nextMode === 'binary') {
        setInputValue(result.data.binaryRaw);
      } else {
        setInputValue(result.data.shortDecimal);
      }
    }
    setInputMode(nextMode);
  };

  const handleBitClick = (bitIndexFromMsb: number) => {
    if (!result.ok) return;
    const nextBits = flipBit(formatId, result.data.bits, bitIndexFromMsb);
    if (inputMode === 'binary') {
      const nextBin = nextBits.toString(2).padStart(activeFormat.totalBits, '0');
      setInputValue(nextBin);
    } else {
      const nextHex = '0x' + nextBits.toString(16).padStart(activeFormat.hexDigits, '0');
      setInputMode('hex');
      setInputValue(nextHex);
    }
  };

  const handlePreset = (presetId: PresetId) => {
    const preset = getPresetInput(formatId, presetId);
    setInputMode(preset.mode);
    setInputValue(preset.value);
  };

  const renderBitButton = (
    data: DecodedFloat,
    bitIndexFromMsb: number,
    groupClass: string,
    fieldName: string,
    extraGap: boolean,
  ) => {
    const bitVal = data.bitArray[bitIndexFromMsb];
    const hwIndex = data.format.totalBits - 1 - bitIndexFromMsb;
    const ariaLabel = ui.bitAriaLabel
      .replace('{field}', fieldName)
      .replace('{index}', String(hwIndex))
      .replace('{value}', String(bitVal));
    return (
      <button
        key={bitIndexFromMsb}
        type="button"
        className={`ieee754-bit ${groupClass}${extraGap ? ' ieee754-bit-nibble-gap' : ''}`}
        aria-pressed={bitVal === 1}
        aria-label={ariaLabel}
        onClick={() => handleBitClick(bitIndexFromMsb)}
      >
        <span>{bitVal}</span>
        <span className="ieee754-bit-idx" aria-hidden="true">
          {hwIndex}
        </span>
      </button>
    );
  };

  const formulaInfo = result.ok ? getFormulaInfo(ui, result.data) : null;

  return (
    <div className="stack">
      <style>{BIT_GRID_CSS}</style>

      <div className="panel stack">
        <div className="stack">
          <span className="meta">{ui.formatLabel}</span>
          <div className="ieee754-tabs" role="tablist" aria-label={ui.formatLabel}>
            {FORMAT_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={formatId === id}
                className={formatId === id ? 'btn primary' : 'btn'}
                onClick={() => handleFormatChange(id)}
              >
                {getFormatLabel(ui, id)}
              </button>
            ))}
          </div>
        </div>

        <div className="split">
          <div className="stack">
            <div className="pair">
              <label>
                {ui.inputModeLabel}
                <select
                  value={inputMode}
                  onChange={(e) => handleModeChange(e.target.value as InputMode)}
                >
                  <option value="decimal">{ui.modeDecimal}</option>
                  <option value="hex">{ui.modeHex}</option>
                  <option value="binary">{ui.modeBinary}</option>
                </select>
              </label>

              <label>
                {ui.valueLabel}
                <input
                  type="text"
                  dir="ltr"
                  autoComplete="off"
                  spellCheck={false}
                  value={inputValue}
                  placeholder={getInputPlaceholder(ui, inputMode)}
                  onChange={(e) => setInputValue(e.target.value)}
                />
              </label>
            </div>
            <p className="meta">{getInputHint(ui, inputMode)}</p>
          </div>

          <div className="stack">
            <span className="meta">{ui.presetsLabel}</span>
            <div className="actions">
              {PRESET_LIST.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="btn"
                  onClick={() => handlePreset(preset.id)}
                >
                  {ui[preset.labelKey]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {!result.ok ? (
        <div className="panel">
          <p role="alert">{formatError(ui, result.error, result.detail)}</p>
        </div>
      ) : (
        <div className="stack" aria-live="polite">
          <div className="panel stack">
            <div className="row">
              <h2>{ui.resultHeading}</h2>
              <div className="actions">
                <Copy common={common} text={result.data.hexPrefixed}>
                  {ui.copyHex}
                </Copy>
                <Copy common={common} text={result.data.binaryRaw}>
                  {ui.copyBinary}
                </Copy>
                <Copy common={common} text={buildSummaryText(ui, result.data)}>
                  {ui.copySummary}
                </Copy>
              </div>
            </div>

            <div className="ieee754-stats-grid">
              <div className="ieee754-stat-card">
                <span className="meta">{ui.statClassLabel}</span>
                <span className="stat ieee754-stat-value">
                  {getClassLabel(ui, result.data)}
                </span>
              </div>

              <div className="ieee754-stat-card">
                <span className="meta">{ui.statHexLabel}</span>
                <span className="stat ieee754-stat-value" dir="ltr">
                  {result.data.hexPrefixed}
                </span>
              </div>

              <div className="ieee754-stat-card">
                <span className="meta">{ui.statErrorLabel}</span>
                <span className="stat ieee754-stat-value" dir="ltr">
                  {inputMode !== 'decimal'
                    ? ui.notApplicable
                    : result.data.exactError === null
                      ? result.data.classification === 'nan' ||
                        result.data.classification === 'infinity'
                        ? ui.notApplicable
                        : ui.errorGapTooLarge
                      : result.data.isExactMatch
                        ? ui.exactMatchLabel
                        : result.data.shortError}
                </span>
                {inputMode !== 'decimal' && (
                  <span className="meta">{ui.errorOnlyDecimalNote}</span>
                )}
              </div>

              <div className="ieee754-stat-card">
                <span className="meta">{ui.statUlpLabel}</span>
                <span className="stat ieee754-stat-value" dir="ltr">
                  {result.data.ulpExp2 !== null && result.data.ulpDecimal !== null
                    ? `2^${result.data.ulpExp2} (${result.data.ulpDecimal})`
                    : ui.notApplicable}
                </span>
              </div>
            </div>
          </div>

          <div className="panel stack">
            <div className="row">
              <h3>{ui.bitGridHeading}</h3>
              <div className="ieee754-legend">
                <span className="ieee754-legend-item">
                  <span className="ieee754-swatch ieee754-swatch-sign" aria-hidden="true" />
                  {ui.legendSign}
                </span>
                <span className="ieee754-legend-item">
                  <span className="ieee754-swatch ieee754-swatch-exp" aria-hidden="true" />
                  {ui.legendExponent.replace('{bits}', String(result.data.format.expBits))}
                </span>
                <span className="ieee754-legend-item">
                  <span className="ieee754-swatch ieee754-swatch-mant" aria-hidden="true" />
                  {ui.legendMantissa.replace('{bits}', String(result.data.format.mantBits))}
                </span>
              </div>
            </div>
            <p className="meta">{ui.bitGridHint}</p>

            <div className="ieee754-bit-groups">
              <div className="ieee754-group">
                <span className="ieee754-group-label">{ui.fieldSign}</span>
                <div className="ieee754-bits">
                  {renderBitButton(result.data, 0, 'ieee754-bit-sign', ui.fieldSign, false)}
                </div>
              </div>

              <div className="ieee754-group">
                <span className="ieee754-group-label">
                  {ui.fieldExponent} ({result.data.exponentBits})
                </span>
                <div className="ieee754-bits">
                  {Array.from({ length: result.data.format.expBits }, (_, idx) => {
                    const pos = 1 + idx;
                    const gap =
                      (idx + 1) % 4 === 0 && idx + 1 < result.data.format.expBits;
                    return renderBitButton(
                      result.data,
                      pos,
                      'ieee754-bit-exp',
                      ui.fieldExponent,
                      gap,
                    );
                  })}
                </div>
              </div>

              <div className="ieee754-group">
                <span className="ieee754-group-label">
                  {ui.fieldMantissa} ({result.data.mantissaHex})
                </span>
                <div className="ieee754-bits">
                  {Array.from({ length: result.data.format.mantBits }, (_, idx) => {
                    const pos = 1 + result.data.format.expBits + idx;
                    const gap =
                      (idx + 1) % 4 === 0 && idx + 1 < result.data.format.mantBits;
                    return renderBitButton(
                      result.data,
                      pos,
                      'ieee754-bit-mant',
                      ui.fieldMantissa,
                      gap,
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="split">
            <div className="panel stack">
              <h3>{ui.exactDecimalHeading}</h3>
              <p className="meta">{ui.exactDecimalHint}</p>
              <code className="output ieee754-exact" dir="ltr">
                {result.data.exactDecimal}
              </code>
              {inputMode === 'decimal' && result.data.exactError !== null && (
                <div className="stack">
                  <span className="meta">{ui.statErrorLabel}</span>
                  <code className="output ieee754-exact" dir="ltr">
                    {result.data.isExactMatch ? ui.exactMatchLabel : result.data.exactError}
                  </code>
                </div>
              )}
            </div>

            {formulaInfo && (
              <div className="panel ieee754-formula">
                <h3>{ui.formulaHeading}</h3>
                <span className="meta">{formulaInfo.heading}</span>
                <code className="output ieee754-exact" dir="ltr">
                  {formulaInfo.expr}
                </code>
                {formulaInfo.details.map((line, i) => (
                  <p key={i} className="meta">
                    {line}
                  </p>
                ))}
              </div>
            )}
          </div>

          <div className="panel stack">
            <h3>{ui.breakdownHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{ui.colField}</th>
                    <th scope="col">{ui.colBits}</th>
                    <th scope="col">{ui.colHex}</th>
                    <th scope="col">{ui.colValue}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">{ui.rowSign}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {result.data.signBit}
                      </code>
                    </td>
                    <td>
                      <code className="output" dir="ltr">
                        0x{result.data.signBit}
                      </code>
                    </td>
                    <td>
                      {result.data.signBit === 1 ? ui.signNegative : ui.signPositive}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.rowExponent}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {result.data.exponentBinary}
                      </code>
                    </td>
                    <td>
                      <code className="output" dir="ltr">
                        0x{result.data.exponentBits.toString(16).padStart(Math.ceil(result.data.format.expBits / 4), '0')}
                      </code>
                    </td>
                    <td>
                      {result.data.unbiasedExponent !== null
                        ? result.data.classification === 'subnormal'
                          ? ui.formulaSubnormalExpDetail
                              .replace('{bias}', String(result.data.format.bias))
                              .replace('{unbiased}', String(result.data.unbiasedExponent))
                          : ui.formulaBiasDetail
                              .replace('{biased}', String(result.data.exponentBits))
                              .replace('{bias}', String(result.data.format.bias))
                              .replace('{unbiased}', String(result.data.unbiasedExponent))
                        : getClassLabel(ui, result.data)}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.rowMantissa}</th>
                    <td>
                      <code className="output ieee754-exact" dir="ltr">
                        {result.data.mantissaBinary}
                      </code>
                    </td>
                    <td>
                      <code className="output" dir="ltr">
                        {result.data.mantissaHex}
                      </code>
                    </td>
                    <td>
                      {result.data.classification === 'normal'
                        ? ui.mantissaImplicitOne
                            .replace('{frac}', '0.' + result.data.significandDisplay.slice(2))
                            .replace('{sig}', result.data.significandDisplay)
                        : result.data.classification === 'subnormal'
                          ? ui.mantissaImplicitZero
                              .replace('{frac}', '0.' + result.data.significandDisplay.slice(2))
                              .replace('{sig}', result.data.significandDisplay)
                          : ui.notApplicable}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.rowFull}</th>
                    <td colSpan={2}>
                      <code className="output ieee754-exact" dir="ltr">
                        {result.data.binaryGrouped}
                      </code>
                    </td>
                    <td>
                      <code className="output" dir="ltr">
                        {result.data.hexPrefixed} ({result.data.format.totalBits} {ui.bitsUnit})
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.rowBytesBigEndian}</th>
                    <td colSpan={3}>
                      <code className="output" dir="ltr">
                        {result.data.bytesHex.join(' ')}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.rowBytesLittleEndian}</th>
                    <td colSpan={3}>
                      <code className="output" dir="ltr">
                        {[...result.data.bytesHex].reverse().join(' ')}
                      </code>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
