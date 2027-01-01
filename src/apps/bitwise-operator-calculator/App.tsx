import { useState, type CSSProperties } from 'react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  BITWISE_OPERATORS,
  BIT_WIDTHS,
  INPUT_BASES,
  MAX_INPUT_LENGTH,
  OPERATOR_SYMBOLS,
  calculateBitwise,
  formatOperandForInput,
  isShiftOrRotateOperator,
  isUnaryOperator,
  localizeErrorDetail,
  parseOperand,
  toggleBit,
  type BitWidth,
  type BitwiseErrorCode,
  type BitwiseOperator,
  type ComparisonRow,
  type InputBase,
  type Signedness,
} from './bitwise';

type PresetConfig = {
  id: string;
  labelKey: 'presetDefault' | 'presetPerms' | 'presetRgb' | 'presetEvenOdd' | 'presetPow2';
  bits: BitWidth;
  signedness: Signedness;
  operator: BitwiseOperator;
  baseA: InputBase;
  inputA: string;
  baseB: InputBase;
  inputB: string;
  shiftInput: string;
};

const PRESETS: readonly PresetConfig[] = [
  {
    id: 'default',
    labelKey: 'presetDefault',
    bits: 8,
    signedness: 'unsigned',
    operator: 'AND',
    baseA: 10,
    inputA: '170',
    baseB: 10,
    inputB: '204',
    shiftInput: '1',
  },
  {
    id: 'perms',
    labelKey: 'presetPerms',
    bits: 16,
    signedness: 'unsigned',
    operator: 'AND',
    baseA: 8,
    inputA: '0o755',
    baseB: 8,
    inputB: '0o077',
    shiftInput: '1',
  },
  {
    id: 'rgb',
    labelKey: 'presetRgb',
    bits: 32,
    signedness: 'unsigned',
    operator: 'AND',
    baseA: 16,
    inputA: '0xFF8A3D',
    baseB: 16,
    inputB: '0x00FF00',
    shiftInput: '8',
  },
  {
    id: 'even-odd',
    labelKey: 'presetEvenOdd',
    bits: 8,
    signedness: 'unsigned',
    operator: 'AND',
    baseA: 10,
    inputA: '42',
    baseB: 10,
    inputB: '1',
    shiftInput: '1',
  },
  {
    id: 'pow2',
    labelKey: 'presetPow2',
    bits: 8,
    signedness: 'unsigned',
    operator: 'AND',
    baseA: 10,
    inputA: '64',
    baseB: 10,
    inputB: '63',
    shiftInput: '1',
  },
];

const OPERATOR_LABEL_KEYS: Readonly<Record<BitwiseOperator, string>> = {
  AND: 'opAND',
  OR: 'opOR',
  XOR: 'opXOR',
  NAND: 'opNAND',
  NOR: 'opNOR',
  XNOR: 'opXNOR',
  NOT: 'opNOT',
  SHL: 'opSHL',
  LSHR: 'opLSHR',
  ASHR: 'opASHR',
  ROL: 'opROL',
  ROR: 'opROR',
};

const COMPARISON_LABEL_KEYS: Readonly<Record<ComparisonRow['key'], string>> = {
  AND: 'opCmpAND',
  OR: 'opCmpOR',
  XOR: 'opCmpXOR',
  NAND: 'opCmpNAND',
  NOR: 'opCmpNOR',
  XNOR: 'opCmpXNOR',
  NOT: 'opCmpNOT',
  SHL1: 'opCmpSHL1',
  LSHR1: 'opCmpLSHR1',
  ASHR1: 'opCmpASHR1',
};

const BASE_LABEL_KEYS: Readonly<Record<InputBase, string>> = {
  10: 'baseDec',
  16: 'baseHex',
  2: 'baseBin',
  8: 'baseOct',
};

const bitCellStyle: CSSProperties = {
  minWidth: '1.65rem',
  width: '1.65rem',
  height: '1.75rem',
  padding: '0',
  justifyContent: 'center',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  fontSize: '0.82rem',
  fontWeight: 700,
  fontVariantNumeric: 'tabular-nums',
  lineHeight: 1,
};

const bitIndexStyle: CSSProperties = {
  width: '1.65rem',
  textAlign: 'center',
  fontSize: '0.68rem',
  fontVariantNumeric: 'tabular-nums',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
};

const byteLabelStyle: CSSProperties = {
  width: '3rem',
  flexShrink: 0,
  fontSize: '0.78rem',
  fontWeight: 600,
};

function formatError(
  ui: Record<string, string>,
  error: BitwiseErrorCode,
  target?: 'a' | 'b' | 'shift',
  detail?: string,
): string {
  const targetLabel =
    target === 'a'
      ? ui.errorPrefixA
      : target === 'b'
        ? ui.errorPrefixB
        : target === 'shift'
          ? ui.errorPrefixShift
          : ui.errorPrefixA;

  switch (error) {
    case 'empty':
      return ui.errorEmpty.replace('{target}', targetLabel);
    case 'tooLong':
      return ui.errorTooLong
        .replace('{target}', targetLabel)
        .replace('{max}', detail ?? String(MAX_INPUT_LENGTH));
    case 'invalidDigit':
      return ui.errorInvalidDigit
        .replace('{target}', targetLabel)
        .replace('{detail}', localizeErrorDetail(ui, detail));
    case 'outOfRange':
      return ui.errorOutOfRange
        .replace('{target}', targetLabel)
        .replace('{detail}', localizeErrorDetail(ui, detail));
    case 'invalidShift':
      return ui.errorInvalidShift
        .replace('{target}', targetLabel)
        .replace('{detail}', detail ?? '');
    case 'invalidWidth':
      return ui.errorInvalidWidth.replace('{detail}', detail ?? '');
    case 'invalidOperator':
      return ui.errorInvalidOperator.replace('{detail}', detail ?? '');
    default:
      return ui.errorInvalidDigit
        .replace('{target}', targetLabel)
        .replace('{detail}', detail ?? '');
  }
}

export default function App({ ui, common }: AppProps) {
  const [bits, setBits] = useState<BitWidth>(8);
  const [signedness, setSignedness] = useState<Signedness>('unsigned');
  const [operator, setOperator] = useState<BitwiseOperator>('AND');
  const [baseA, setBaseA] = useState<InputBase>(10);
  const [baseB, setBaseB] = useState<InputBase>(10);
  const [inputA, setInputA] = useState('170');
  const [inputB, setInputB] = useState('204');
  const [shiftInput, setShiftInput] = useState('1');

  const isUnary = isUnaryOperator(operator);
  const isShift = isShiftOrRotateOperator(operator);

  const calc = calculateBitwise({
    inputA,
    inputB,
    baseA,
    baseB,
    shiftInput,
    bits,
    signedness,
    operator,
  });

  const handleBaseAChange = (nextBase: InputBase) => {
    const parsed = parseOperand(inputA, baseA, bits, signedness);
    setBaseA(nextBase);
    if (parsed.ok) {
      setInputA(formatOperandForInput(parsed.raw, bits, nextBase, signedness));
    }
  };

  const handleBaseBChange = (nextBase: InputBase) => {
    const parsed = parseOperand(inputB, baseB, bits, signedness);
    setBaseB(nextBase);
    if (parsed.ok) {
      setInputB(formatOperandForInput(parsed.raw, bits, nextBase, signedness));
    }
  };

  const handleSignednessChange = (nextSignedness: Signedness) => {
    const parsedA = parseOperand(inputA, baseA, bits, signedness);
    const parsedB = parseOperand(inputB, baseB, bits, signedness);
    setSignedness(nextSignedness);
    if (baseA === 10 && parsedA.ok) {
      setInputA(formatOperandForInput(parsedA.raw, bits, 10, nextSignedness));
    }
    if (baseB === 10 && parsedB.ok) {
      setInputB(formatOperandForInput(parsedB.raw, bits, 10, nextSignedness));
    }
  };

  const handleToggleBit = (target: 'a' | 'b', bitIndex: number) => {
    if (!calc.ok) return;
    if (target === 'a') {
      const next = toggleBit(calc.data.operandA.raw, bitIndex, bits);
      setInputA(formatOperandForInput(next, bits, baseA, signedness));
    } else {
      const next = toggleBit(calc.data.operandB.raw, bitIndex, bits);
      setInputB(formatOperandForInput(next, bits, baseB, signedness));
    }
  };

  const handleSwap = () => {
    setInputA(inputB);
    setInputB(inputA);
    setBaseA(baseB);
    setBaseB(baseA);
  };

  const handleClear = () => {
    setInputA(formatOperandForInput(0n, bits, baseA, signedness));
    setInputB(formatOperandForInput(0n, bits, baseB, signedness));
    setShiftInput('0');
  };

  const applyPreset = (preset: PresetConfig) => {
    setBits(preset.bits);
    setSignedness(preset.signedness);
    setOperator(preset.operator);
    setBaseA(preset.baseA);
    setInputA(preset.inputA);
    setBaseB(preset.baseB);
    setInputB(preset.inputB);
    setShiftInput(preset.shiftInput);
  };

  const byteCount = bits / 8;
  const byteIndices = Array.from({ length: byteCount }, (_, i) => byteCount - 1 - i);

  const expressionText = calc.ok
    ? isUnary
      ? `${OPERATOR_SYMBOLS[operator]}${calc.data.operandA.decimalDisplay}`
      : isShift
        ? `${calc.data.operandA.decimalDisplay} ${OPERATOR_SYMBOLS[operator]} ${calc.data.shiftAmount}`
        : `${calc.data.operandA.decimalDisplay} ${OPERATOR_SYMBOLS[operator]} ${calc.data.operandB.decimalDisplay}`
    : '';

  const summaryText = calc.ok
    ? [
        ui.summaryHeader,
        `${ui.summaryOpLine}: ${expressionText} = ${calc.data.result.decimalDisplay}`,
        `${ui.summaryWidthLine}: ${ui.widthOption.replace('{bits}', String(bits))} / ${
          signedness === 'signed' ? ui.signednessSigned : ui.signednessUnsigned
        }`,
        `${ui.summaryDecLine}: ${calc.data.result.decimalDisplay} (${ui.rowDecUnsigned}: ${calc.data.result.decimalUnsigned}, ${ui.rowDecSigned}: ${calc.data.result.decimalSigned})`,
        `${ui.summaryHexLine}: ${calc.data.result.hexPrefixed}`,
        `${ui.summaryBinLine}: ${calc.data.result.binaryGrouped}`,
        `${ui.summaryOctLine}: ${calc.data.result.octalPrefixed}`,
        `${ui.summaryPopLine}: ${calc.data.properties.popcount} / ${calc.data.properties.leadingZeros} / ${calc.data.properties.trailingZeros}`,
      ].join('\n')
    : '';

  const readoutRows = calc.ok
    ? [
        { key: 'bin-grouped', label: ui.rowBinary, value: calc.data.result.binaryGrouped },
        { key: 'bin-raw', label: ui.rowBinaryRaw, value: calc.data.result.binary },
        { key: 'hex', label: ui.rowHex, value: calc.data.result.hexPrefixed },
        { key: 'dec-u', label: ui.rowDecUnsigned, value: calc.data.result.decimalUnsigned },
        { key: 'dec-s', label: ui.rowDecSigned, value: calc.data.result.decimalSigned },
        { key: 'oct', label: ui.rowOctal, value: calc.data.result.octalPrefixed },
      ]
    : [];

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <h3>{ui.controlsHeading}</h3>

          <div className="pair">
            <label>
              {ui.widthLabel}
              <select
                value={String(bits)}
                onChange={(e) => setBits(Number(e.target.value) as BitWidth)}
              >
                {BIT_WIDTHS.map((w) => (
                  <option key={w} value={String(w)}>
                    {ui.widthOption.replace('{bits}', String(w))}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {ui.signednessLabel}
              <select
                value={signedness}
                onChange={(e) => handleSignednessChange(e.target.value as Signedness)}
              >
                <option value="unsigned">{ui.signednessUnsigned}</option>
                <option value="signed">{ui.signednessSigned}</option>
              </select>
            </label>
          </div>

          <label>
            {ui.operatorLabel}
            <select
              value={operator}
              onChange={(e) => setOperator(e.target.value as BitwiseOperator)}
            >
              {BITWISE_OPERATORS.map((op) => (
                <option key={op} value={op}>
                  {ui[OPERATOR_LABEL_KEYS[op]]}
                </option>
              ))}
            </select>
          </label>

          <div className="pair">
            <label>
              {ui.operandALabel}
              <input
                type="text"
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                value={inputA}
                placeholder={ui.operandPlaceholder}
                onChange={(e) => setInputA(e.target.value)}
              />
            </label>
            <label>
              {ui.baseALabel}
              <select
                value={String(baseA)}
                onChange={(e) => handleBaseAChange(Number(e.target.value) as InputBase)}
              >
                {INPUT_BASES.map((b) => (
                  <option key={b} value={String(b)}>
                    {ui[BASE_LABEL_KEYS[b]]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {!isUnary && !isShift && (
            <div className="pair">
              <label>
                {ui.operandBLabel}
                <input
                  type="text"
                  dir="ltr"
                  autoComplete="off"
                  spellCheck={false}
                  value={inputB}
                  placeholder={ui.operandPlaceholder}
                  onChange={(e) => setInputB(e.target.value)}
                />
              </label>
              <label>
                {ui.baseBLabel}
                <select
                  value={String(baseB)}
                  onChange={(e) => handleBaseBChange(Number(e.target.value) as InputBase)}
                >
                  {INPUT_BASES.map((b) => (
                    <option key={b} value={String(b)}>
                      {ui[BASE_LABEL_KEYS[b]]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {isShift && (
            <div className="stack">
              <label>
                {ui.shiftLabel}
                <input
                  type="number"
                  dir="ltr"
                  min={0}
                  max={bits}
                  step={1}
                  value={shiftInput}
                  placeholder={ui.shiftPlaceholder}
                  onChange={(e) => setShiftInput(e.target.value)}
                />
              </label>
              <p className="meta">{ui.shiftRangeHint.replace('{max}', String(bits))}</p>
              <p className="meta">{ui.shiftNote}</p>
            </div>
          )}

          {isUnary && <p className="meta">{ui.unaryNote}</p>}

          <p className="meta">{ui.inputHint}</p>

          {calc.ok && calc.data.operandA.detectedBase !== null && (
            <p className="meta" role="status">
              {ui.detectedBaseA.replace('{base}', String(calc.data.operandA.detectedBase))}
            </p>
          )}
          {calc.ok && !isUnary && !isShift && calc.data.operandB.detectedBase !== null && (
            <p className="meta" role="status">
              {ui.detectedBaseB.replace('{base}', String(calc.data.operandB.detectedBase))}
            </p>
          )}

          <div className="actions">
            {!isUnary && !isShift && (
              <button type="button" className="btn" onClick={handleSwap}>
                {ui.swapBtn}
              </button>
            )}
            <button type="button" className="btn" onClick={handleClear}>
              {ui.clearBtn}
            </button>
          </div>
        </div>

        <div className="panel stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                onClick={() => applyPreset(preset)}
              >
                {ui[preset.labelKey]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="panel stack">
        <div className="row">
          <h2>{ui.resultHeading}</h2>
          {calc.ok && (
            <code className="output" dir="ltr">
              {expressionText}
            </code>
          )}
        </div>

        {!calc.ok ? (
          <p role="alert">{formatError(ui, calc.error, calc.target, calc.detail)}</p>
        ) : (
          <div className="stack" aria-live="polite">
            <div className="pair">
              <div className="panel stack">
                <span className="meta">{ui.statDec}</span>
                <span className="stat" dir="ltr">
                  {calc.data.result.decimalDisplay}
                </span>
              </div>
              <div className="panel stack">
                <span className="meta">{ui.statHex}</span>
                <span className="stat" dir="ltr">
                  {calc.data.result.hexPrefixed}
                </span>
              </div>
              <div className="panel stack">
                <span className="meta">{ui.statPopcount}</span>
                <span className="stat" dir="ltr">
                  {calc.data.properties.popcount}
                </span>
              </div>
              <div className="panel stack">
                <span className="meta">{ui.statWidth}</span>
                <span className="stat" dir="ltr">
                  {ui.widthOption.replace('{bits}', String(bits))}
                </span>
              </div>
            </div>

            <div className="actions">
              <Copy common={common} text={calc.data.result.decimalDisplay}>
                {ui.copyResultBtn}
              </Copy>
              <Copy common={common} text={summaryText}>
                {ui.copySummaryBtn}
              </Copy>
            </div>

            <div className="stack">
              <h3>{ui.bitStripHeading}</h3>
              <p className="meta">{ui.bitStripHint}</p>

              <div className="table-scroll">
                <div className="stack" style={{ gap: '0.65rem' }}>
                  {byteIndices.map((byteIdx) => {
                    const high = byteIdx * 8 + 7;
                    const low = byteIdx * 8;
                    const bitIndices = Array.from({ length: 8 }, (_, offset) => high - offset);
                    const startChar = bits - 1 - high;
                    const sliceA = calc.data.operandA.binary.slice(startChar, startChar + 8);
                    const sliceB = calc.data.operandB.binary.slice(startChar, startChar + 8);
                    const sliceR = calc.data.result.binary.slice(startChar, startChar + 8);

                    return (
                      <div key={byteIdx} className="stack" style={{ gap: '0.22rem' }}>
                        {byteCount > 1 && (
                          <span className="meta">
                            {ui.byteRangeLabel
                              .replace('{high}', String(high))
                              .replace('{low}', String(low))}
                          </span>
                        )}

                        <div
                          dir="ltr"
                          style={{ display: 'flex', alignItems: 'center', gap: '0.18rem' }}
                        >
                          <span className="meta" style={byteLabelStyle} aria-hidden="true" />
                          {bitIndices.map((idx) => (
                            <span key={idx} className="meta" style={bitIndexStyle}>
                              {idx}
                            </span>
                          ))}
                        </div>

                        <div
                          dir="ltr"
                          style={{ display: 'flex', alignItems: 'center', gap: '0.18rem' }}
                        >
                          <span className="meta" style={byteLabelStyle}>
                            {ui.stripRowA}
                          </span>
                          {bitIndices.map((idx, pos) => {
                            const bitVal = sliceA[pos] === '1' ? '1' : '0';
                            const isSet = bitVal === '1';
                            return (
                              <button
                                key={idx}
                                type="button"
                                className={isSet ? 'btn primary' : 'btn'}
                                style={bitCellStyle}
                                aria-pressed={isSet}
                                aria-label={ui.toggleBitAria
                                  .replace('{target}', ui.stripRowA)
                                  .replace('{index}', String(idx))
                                  .replace('{value}', bitVal)}
                                onClick={() => handleToggleBit('a', idx)}
                              >
                                {bitVal}
                              </button>
                            );
                          })}
                        </div>

                        {!isUnary && !isShift && (
                          <div
                            dir="ltr"
                            style={{ display: 'flex', alignItems: 'center', gap: '0.18rem' }}
                          >
                            <span className="meta" style={byteLabelStyle}>
                              {ui.stripRowB}
                            </span>
                            {bitIndices.map((idx, pos) => {
                              const bitVal = sliceB[pos] === '1' ? '1' : '0';
                              const isSet = bitVal === '1';
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  className={isSet ? 'btn primary' : 'btn'}
                                  style={bitCellStyle}
                                  aria-pressed={isSet}
                                  aria-label={ui.toggleBitAria
                                    .replace('{target}', ui.stripRowB)
                                    .replace('{index}', String(idx))
                                    .replace('{value}', bitVal)}
                                  onClick={() => handleToggleBit('b', idx)}
                                >
                                  {bitVal}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <div
                          dir="ltr"
                          style={{ display: 'flex', alignItems: 'center', gap: '0.18rem' }}
                        >
                          <span className="meta" style={byteLabelStyle}>
                            {ui.stripRowResult}
                          </span>
                          {bitIndices.map((idx, pos) => {
                            const bitVal = sliceR[pos] === '1' ? '1' : '0';
                            const isSet = bitVal === '1';
                            return (
                              <span
                                key={idx}
                                className={isSet ? 'btn primary' : 'btn'}
                                style={{ ...bitCellStyle, cursor: 'default' }}
                                role="img"
                                aria-label={ui.resultBitAria
                                  .replace('{index}', String(idx))
                                  .replace('{value}', bitVal)}
                              >
                                {bitVal}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="stack">
              <h3>{ui.readoutsHeading}</h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{ui.colFormat}</th>
                      <th scope="col">{ui.colValue}</th>
                      <th scope="col">{ui.colAction}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {readoutRows.map((row) => (
                      <tr key={row.key}>
                        <th scope="row">{row.label}</th>
                        <td>
                          <code className="output" dir="ltr">
                            {row.value}
                          </code>
                        </td>
                        <td>
                          <Copy common={common} text={row.value} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="stack">
              <h3>{ui.propsHeading}</h3>
              <div className="table-scroll">
                <table>
                  <tbody>
                    <tr>
                      <th scope="row">{ui.propPopcount}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {calc.data.properties.popcount} / {bits}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.propLeadingZeros}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {calc.data.properties.leadingZeros}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.propTrailingZeros}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {calc.data.properties.trailingZeros}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.propHighestBit}</th>
                      <td>
                        {calc.data.properties.highestSetBit === null
                          ? ui.noneLabel
                          : ui.bitIndexFormat.replace(
                              '{index}',
                              String(calc.data.properties.highestSetBit),
                            )}
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.propLowestBit}</th>
                      <td>
                        {calc.data.properties.lowestSetBit === null
                          ? ui.noneLabel
                          : ui.bitIndexFormat.replace(
                              '{index}',
                              String(calc.data.properties.lowestSetBit),
                            )}
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.propPowerOfTwo}</th>
                      <td>{calc.data.properties.isPowerOfTwo ? ui.yesLabel : ui.noLabel}</td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.propParity}</th>
                      <td>{calc.data.properties.isEven ? ui.evenLabel : ui.oddLabel}</td>
                    </tr>
                    {!isUnary && !isShift && (
                      <tr>
                        <th scope="row">{ui.propMaskCheck}</th>
                        <td>{calc.data.properties.bitMaskMatchesA ? ui.yesLabel : ui.noLabel}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="stack">
              <h3>{ui.comparisonHeading}</h3>
              <p className="meta">{ui.comparisonNote.replace('{bits}', String(bits))}</p>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{ui.colOperation}</th>
                      <th scope="col">{ui.colDecimal}</th>
                      <th scope="col">{ui.colHex}</th>
                      <th scope="col">{ui.colBinary}</th>
                      <th scope="col">{ui.colPopcount}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calc.data.comparison.map((row) => (
                      <tr key={row.key}>
                        <th scope="row">
                          {ui[COMPARISON_LABEL_KEYS[row.key]]} (
                          <span dir="ltr">{row.symbol}</span>)
                        </th>
                        <td>
                          <code className="output" dir="ltr">
                            {row.decimal}
                          </code>
                        </td>
                        <td>
                          <code className="output" dir="ltr">
                            {row.hexPrefixed}
                          </code>
                        </td>
                        <td>
                          <code className="output" dir="ltr">
                            {row.binaryGrouped}
                          </code>
                        </td>
                        <td>
                          <code className="output" dir="ltr">
                            {row.popcount}
                          </code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
