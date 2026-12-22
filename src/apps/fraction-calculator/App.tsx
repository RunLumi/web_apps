import { useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  formatFraction,
  formatMixed,
  formatRatio6,
  fromMixed,
  gcd,
  hasMisplacedSign,
  operate,
  parseBigIntInput,
  simplify,
  type Fraction,
  type FractionOp,
} from './fraction';

type Mode = 'simplify' | 'arith';

type Preset = {
  id: string;
  label: string;
  mode: Mode;
  op: FractionOp;
  aWhole: string;
  aNum: string;
  aDen: string;
  bWhole: string;
  bNum: string;
  bDen: string;
};

const PRESETS: readonly Preset[] = [
  {
    id: '48/64',
    label: '48/64',
    mode: 'simplify',
    op: 'add',
    aWhole: '',
    aNum: '48',
    aDen: '64',
    bWhole: '',
    bNum: '5',
    bDen: '6',
  },
  {
    id: '17/6',
    label: '17/6',
    mode: 'simplify',
    op: 'add',
    aWhole: '',
    aNum: '17',
    aDen: '6',
    bWhole: '',
    bNum: '5',
    bDen: '6',
  },
  {
    id: '3/4+5/6',
    label: '3/4 + 5/6',
    mode: 'arith',
    op: 'add',
    aWhole: '',
    aNum: '3',
    aDen: '4',
    bWhole: '',
    bNum: '5',
    bDen: '6',
  },
];

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function formatRawMixed(whole: bigint, num: bigint, den: bigint): string {
  const normDen = den < 0n ? -den : den;
  const normNum = den < 0n ? -num : num;
  if (whole === 0n) return `${normNum}/${normDen}`;
  const absNum = normNum < 0n ? -normNum : normNum;
  return `${whole} ${absNum}/${normDen}`;
}

export default function App({ lang, ui, common }: AppProps) {
  const separator = formatNumber(lang, 1.5).includes(',') ? ',' : '.';
  const [mode, setMode] = useState<Mode>('simplify');
  const [op, setOp] = useState<FractionOp>('add');

  const [aWhole, setAWhole] = useState('');
  const [aNum, setANum] = useState('48');
  const [aDen, setADen] = useState('64');

  const [bWhole, setBWhole] = useState('');
  const [bNum, setBNum] = useState('5');
  const [bDen, setBDen] = useState('6');

  const applyPreset = (preset: Preset) => {
    setMode(preset.mode);
    setOp(preset.op);
    setAWhole(preset.aWhole);
    setANum(preset.aNum);
    setADen(preset.aDen);
    setBWhole(preset.bWhole);
    setBNum(preset.bNum);
    setBDen(preset.bDen);
  };

  let errorMsg = '';
  let expressionText = '';
  let reducedText = '';
  let mixedText = '';
  let decimalText = '';
  let percentText = '';
  let gcdText = '';
  let lcdText = '';
  const stepLines: string[] = [];

  const parsedAWhole = parseBigIntInput(aWhole, true);
  const parsedANum = parseBigIntInput(aNum, false);
  const parsedADen = parseBigIntInput(aDen, false);

  if (parsedAWhole === null || parsedANum === null || parsedADen === null) {
    errorMsg = ui.errorInvalidInteger;
  } else if (parsedADen === 0n) {
    errorMsg = ui.errorZeroDen;
  } else if (hasMisplacedSign(parsedAWhole, parsedANum, parsedADen)) {
    errorMsg = ui.errorMixedSign;
  } else if (mode === 'simplify') {
    const absADen = parsedADen < 0n ? -parsedADen : parsedADen;
    const normANum = parsedADen < 0n ? -parsedANum : parsedANum;
    const rawTotalNum =
      parsedAWhole === 0n
        ? normANum
        : parsedAWhole > 0n
          ? parsedAWhole * absADen + normANum
          : parsedAWhole * absADen - (normANum < 0n ? -normANum : normANum);

    const fracA = fromMixed(parsedAWhole, parsedANum, parsedADen);
    const simp = fracA ? simplify(rawTotalNum, absADen) : null;

    if (!fracA || !simp) {
      errorMsg = ui.errorOverflow;
    } else {
      const rawExpr = `${rawTotalNum}/${absADen}`;
      expressionText =
        parsedAWhole !== 0n ? formatRawMixed(parsedAWhole, parsedANum, parsedADen) : rawExpr;
      reducedText = formatFraction(simp.reduced);
      mixedText = formatMixed(simp.mixed);
      decimalText = formatRatio6(simp.reduced.num, simp.reduced.den, separator);
      percentText = `${formatRatio6(simp.reduced.num * 100n, simp.reduced.den, separator)}%`;
      gcdText = simp.gcd.toString();

      if (parsedAWhole !== 0n) {
        stepLines.push(
          fillTemplate(ui.stepConvertMixed, {
            raw: expressionText,
            frac: rawExpr,
          }),
        );
      }

      if (simp.gcd > 1n) {
        stepLines.push(
          fillTemplate(ui.stepSimplifyGcd, {
            raw: rawExpr,
            gcd: gcdText,
            reduced: reducedText,
          }),
        );
      } else {
        stepLines.push(
          fillTemplate(ui.stepAlreadyReduced, {
            raw: rawExpr,
          }),
        );
      }

      if (!simp.isInteger && simp.mixed.whole > 0n) {
        stepLines.push(
          fillTemplate(ui.stepToMixed, {
            reduced: reducedText,
            mixed: mixedText,
          }),
        );
      } else if (simp.isInteger) {
        stepLines.push(
          fillTemplate(ui.stepIntegerNote, {
            reduced: reducedText,
          }),
        );
      }
    }
  } else {
    const parsedBWhole = parseBigIntInput(bWhole, true);
    const parsedBNum = parseBigIntInput(bNum, false);
    const parsedBDen = parseBigIntInput(bDen, false);

    if (parsedBWhole === null || parsedBNum === null || parsedBDen === null) {
      errorMsg = ui.errorInvalidInteger;
    } else if (parsedBDen === 0n) {
      errorMsg = ui.errorZeroDen;
    } else if (hasMisplacedSign(parsedBWhole, parsedBNum, parsedBDen)) {
      errorMsg = ui.errorMixedSign;
    } else {
      const fracA = fromMixed(parsedAWhole, parsedANum, parsedADen);
      const fracB = fromMixed(parsedBWhole, parsedBNum, parsedBDen);

      if (!fracA || !fracB) {
        errorMsg = ui.errorOverflow;
      } else if (op === 'div' && fracB.num === 0n) {
        errorMsg = ui.errorDivZero;
      } else {
        const opRes = operate(fracA, fracB, op);
        if (!opRes) {
          errorMsg = ui.errorOverflow;
        } else {
          const { result, lcd } = opRes;
          const aLabel =
            parsedAWhole !== 0n
              ? formatRawMixed(parsedAWhole, parsedANum, parsedADen)
              : formatFraction(fracA);
          const bLabel =
            parsedBWhole !== 0n
              ? formatRawMixed(parsedBWhole, parsedBNum, parsedBDen)
              : formatFraction(fracB);
          const opSymbol = op === 'add' ? '+' : op === 'sub' ? '−' : op === 'mul' ? '×' : '÷';

          expressionText = `${aLabel} ${opSymbol} ${bLabel}`;
          reducedText = formatFraction(result.reduced);
          mixedText = formatMixed(result.mixed);
          decimalText = formatRatio6(result.reduced.num, result.reduced.den, separator);
          percentText = `${formatRatio6(result.reduced.num * 100n, result.reduced.den, separator)}%`;
          gcdText = result.gcd.toString();
          lcdText = lcd.toString();

          if (parsedAWhole !== 0n) {
            stepLines.push(
              fillTemplate(ui.stepConvertMixed, {
                raw: aLabel,
                frac: formatFraction(fracA),
              }),
            );
          }
          if (parsedBWhole !== 0n) {
            stepLines.push(
              fillTemplate(ui.stepConvertMixed, {
                raw: bLabel,
                frac: formatFraction(fracB),
              }),
            );
          }

          const faText = formatFraction(fracA);
          const fbText = formatFraction(fracB);
          let rawResultStr = '';
          let rawGcd = 1n;

          if (op === 'add' || op === 'sub') {
            const sA = fracA.num * (lcd / fracA.den);
            const sB = fracB.num * (lcd / fracB.den);
            const rawNum = op === 'add' ? sA + sB : sA - sB;
            rawResultStr = `${rawNum}/${lcd}`;
            rawGcd = gcd(rawNum, lcd);
            stepLines.push(
              fillTemplate(ui.stepCommonDen, {
                a: faText,
                b: fbText,
                lcd: lcdText,
                scaledA: `${sA}/${lcd}`,
                scaledB: `${sB}/${lcd}`,
                op: opSymbol,
                raw: rawResultStr,
              }),
            );
          } else if (op === 'mul') {
            const rawNum = fracA.num * fracB.num;
            const rawDen = fracA.den * fracB.den;
            rawResultStr = `${rawNum}/${rawDen}`;
            rawGcd = gcd(rawNum, rawDen);
            stepLines.push(
              fillTemplate(ui.stepMultiply, {
                a: faText,
                b: fbText,
                raw: rawResultStr,
              }),
            );
          } else {
            const recip: Fraction = {
              num: fracB.num < 0n ? -fracB.den : fracB.den,
              den: fracB.num < 0n ? -fracB.num : fracB.num,
            };
            const rawNum = fracA.num * recip.num;
            const rawDen = fracA.den * recip.den;
            rawResultStr = `${rawNum}/${rawDen}`;
            rawGcd = gcd(rawNum, rawDen);
            stepLines.push(
              fillTemplate(ui.stepDivide, {
                a: faText,
                b: fbText,
                recip: formatFraction(recip),
                raw: rawResultStr,
              }),
            );
          }

          if (rawGcd > 1n) {
            gcdText = rawGcd.toString();
            stepLines.push(
              fillTemplate(ui.stepSimplifyGcd, {
                raw: rawResultStr,
                gcd: gcdText,
                reduced: reducedText,
              }),
            );
          } else {
            stepLines.push(
              fillTemplate(ui.stepAlreadyReduced, {
                raw: rawResultStr,
              }),
            );
          }

          if (!result.isInteger && result.mixed.whole > 0n) {
            stepLines.push(
              fillTemplate(ui.stepToMixed, {
                reduced: reducedText,
                mixed: mixedText,
              }),
            );
          } else if (result.isInteger) {
            stepLines.push(
              fillTemplate(ui.stepIntegerNote, {
                reduced: reducedText,
              }),
            );
          }
        }
      }
    }
  }

  const summaryText = errorMsg
    ? ''
    : [
        `${expressionText} = ${reducedText}`,
        `${ui.mixedNumber}: ${mixedText}`,
        `${ui.decimal}: ${decimalText}`,
        `${ui.percentage}: ${percentText}`,
        `${ui.gcdLabel}: ${gcdText}`,
        ...(mode === 'arith' ? [`${ui.lcdLabel}: ${lcdText}`] : []),
      ].join('\n');

  return (
    <div className="split">
      <div className="stack">
        <div className="actions" role="group" aria-label={ui.modeLabel}>
          <button
            type="button"
            className="btn"
            aria-pressed={mode === 'simplify'}
            onClick={() => setMode('simplify')}
          >
            {ui.modeSimplify}
          </button>
          <button
            type="button"
            className="btn"
            aria-pressed={mode === 'arith'}
            onClick={() => setMode('arith')}
          >
            {ui.modeArithmetic}
          </button>
        </div>

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                dir="ltr"
                onClick={() => applyPreset(preset)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div
          className="stack"
          role="group"
          aria-label={mode === 'arith' ? ui.fractionA : ui.inputFraction}
        >
          <h2>{mode === 'arith' ? ui.fractionA : ui.inputFraction}</h2>
          <label>
            {ui.wholeOptional}
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={aWhole}
              placeholder={ui.wholePlaceholder}
              onChange={(e) => setAWhole(e.target.value)}
            />
          </label>
          <div className="pair">
            <label>
              {ui.numerator}
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={aNum}
                onChange={(e) => setANum(e.target.value)}
              />
            </label>
            <label>
              {ui.denominator}
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={aDen}
                onChange={(e) => setADen(e.target.value)}
              />
            </label>
          </div>
        </div>

        {mode === 'arith' && (
          <>
            <label>
              {ui.operator}
              <select value={op} onChange={(e) => setOp(e.target.value as FractionOp)}>
                <option value="add">{ui.opAdd}</option>
                <option value="sub">{ui.opSub}</option>
                <option value="mul">{ui.opMul}</option>
                <option value="div">{ui.opDiv}</option>
              </select>
            </label>

            <div className="stack" role="group" aria-label={ui.fractionB}>
              <h2>{ui.fractionB}</h2>
              <label>
                {ui.wholeOptional}
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={bWhole}
                  placeholder={ui.wholePlaceholder}
                  onChange={(e) => setBWhole(e.target.value)}
                />
              </label>
              <div className="pair">
                <label>
                  {ui.numerator}
                  <input
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={bNum}
                    onChange={(e) => setBNum(e.target.value)}
                  />
                </label>
                <label>
                  {ui.denominator}
                  <input
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={bDen}
                    onChange={(e) => setBDen(e.target.value)}
                  />
                </label>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="stack panel">
        <h2>{ui.resultHeading}</h2>
        {errorMsg ? (
          <p role="alert">{errorMsg}</p>
        ) : (
          <div className="stack" aria-live="polite">
            <div>
              <p className="meta">{ui.simplifiedFraction}</p>
              <span className="stat" dir="ltr">
                {reducedText}
              </span>
            </div>

            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <th scope="row">{ui.mixedNumber}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {mixedText}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.decimal}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {decimalText}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.percentage}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {percentText}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.gcdLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {gcdText}
                      </code>
                    </td>
                  </tr>
                  {mode === 'arith' && (
                    <tr>
                      <th scope="row">{ui.lcdLabel}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {lcdText}
                        </code>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="stack">
              <h3>{ui.stepsHeading}</h3>
              <ol>
                {stepLines.map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ol>
            </div>

            <div className="actions">
              <Copy common={common} text={summaryText} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
