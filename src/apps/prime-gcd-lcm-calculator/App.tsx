import { useMemo, useState } from 'react';
import { IconRestore } from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_FACTORIZE_INPUT,
  DEFAULT_GCD_LCM_INPUT,
  DEFAULT_MODE,
  PRESETS,
  calculateGcdLcm,
  factorizeInteger,
  formatBigInt,
  parseFactorizeInput,
  parseGcdLcmInput,
  type CalculatorMode,
  type FactorizeErrorCode,
  type GcdLcmErrorCode,
} from './primes';

function getFactorizeErrorMessage(ui: Record<string, string>, code: FactorizeErrorCode): string {
  switch (code) {
    case 'empty':
      return ui.errFactorEmpty;
    case 'invalid_integer':
      return ui.errFactorInvalid;
    case 'too_small':
      return ui.errFactorTooSmall;
    case 'too_large':
      return ui.errFactorTooLarge;
  }
}

function getGcdLcmErrorMessage(
  ui: Record<string, string>,
  code: GcdLcmErrorCode,
  detail?: string,
): string {
  switch (code) {
    case 'empty':
      return ui.errListEmpty;
    case 'invalid_token':
      return detail ? `${ui.errListInvalidToken} ${detail}` : ui.errListInvalidToken;
    case 'zero_not_allowed':
      return ui.errListZero;
    case 'value_too_large':
      return detail ? `${ui.errListTooLarge} ${detail}` : ui.errListTooLarge;
    case 'too_few_numbers':
      return ui.errListTooFew;
    case 'too_many_numbers':
      return ui.errListTooMany;
  }
}

export default function App({ ui, common }: AppProps) {
  const [mode, setMode] = useState<CalculatorMode>(DEFAULT_MODE);
  const [singleInput, setSingleInput] = useState(DEFAULT_FACTORIZE_INPUT);
  const [listInput, setListInput] = useState(DEFAULT_GCD_LCM_INPUT);
  const [showSteps, setShowSteps] = useState(true);

  const factorCalculation = useMemo(() => {
    const parsed = parseFactorizeInput(singleInput);
    if (!parsed.ok) return parsed;
    return factorizeInteger(parsed.value);
  }, [singleInput]);

  const gcdLcmCalculation = useMemo(() => {
    const parsed = parseGcdLcmInput(listInput);
    if (!parsed.ok) return parsed;
    return calculateGcdLcm(parsed.value);
  }, [listInput]);

  const factorResult = factorCalculation.ok ? factorCalculation.value : null;
  const gcdLcmResult = gcdLcmCalculation.ok ? gcdLcmCalculation.value : null;

  const activePresetId = useMemo(() => {
    const currentInput = mode === 'factorize' ? singleInput.trim() : listInput.trim();
    return PRESETS.find((p) => p.mode === mode && p.input === currentInput)?.id;
  }, [mode, singleInput, listInput]);

  const summaryText = useMemo(() => {
    if (mode === 'factorize' && factorResult) {
      const primeLabel = factorResult.isPrime ? ui.typePrime : ui.typeComposite;
      const aliquotLabel =
        factorResult.aliquotType === 'perfect'
          ? ui.aliquotPerfect
          : factorResult.aliquotType === 'abundant'
            ? ui.aliquotAbundant
            : ui.aliquotDeficient;
      return [
        `${factorResult.formattedN} = ${factorResult.exponential}`,
        `${ui.caretNotationLabel}: ${factorResult.caret}`,
        `${ui.expandedLabel}: ${factorResult.expanded}`,
        `${ui.classificationLabel}: ${primeLabel} · ${aliquotLabel}`,
        `${ui.divisorCountLabel}: ${formatBigInt(factorResult.divisorCount)}`,
        `${ui.sumOfDivisorsLabel}: ${formatBigInt(factorResult.sumOfDivisors)}`,
        `${ui.properDivisorSumLabel}: ${formatBigInt(factorResult.properDivisorSum)}`,
        `${ui.totientLabel}: ${formatBigInt(factorResult.eulerTotient)}`,
      ].join('\n');
    }
    if (mode === 'gcd-lcm' && gcdLcmResult) {
      return [
        `${gcdLcmResult.values.map(formatBigInt).join(', ')}`,
        `${ui.gcdLabel}: ${formatBigInt(gcdLcmResult.gcd)}`,
        `${ui.lcmLabel}: ${formatBigInt(gcdLcmResult.lcm)}`,
        `${ui.coprimeStatusLabel}: ${gcdLcmResult.isCoprime ? ui.coprimeYes : ui.coprimeNo}`,
      ].join('\n');
    }
    return '';
  }, [mode, factorResult, gcdLcmResult, ui]);

  const divisorsText = useMemo(() => {
    if (!factorResult) return '';
    return factorResult.divisors.map(formatBigInt).join(', ');
  }, [factorResult]);

  function handlePreset(presetMode: CalculatorMode, input: string) {
    setMode(presetMode);
    if (presetMode === 'factorize') {
      setSingleInput(input);
    } else {
      setListInput(input);
    }
  }

  function handleReset() {
    setMode(DEFAULT_MODE);
    setSingleInput(DEFAULT_FACTORIZE_INPUT);
    setListInput(DEFAULT_GCD_LCM_INPUT);
    setShowSteps(true);
  }

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      <div className="panel stack">
        <div className="actions" role="tablist" aria-label={`${ui.modeFactorize} / ${ui.modeGcdLcm}`}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'factorize'}
            className={mode === 'factorize' ? 'btn primary' : 'btn'}
            onClick={() => setMode('factorize')}
          >
            {ui.modeFactorize}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'gcd-lcm'}
            className={mode === 'gcd-lcm' ? 'btn primary' : 'btn'}
            onClick={() => setMode('gcd-lcm')}
          >
            {ui.modeGcdLcm}
          </button>
        </div>

        {mode === 'factorize' ? (
          <label>
            {ui.singleInputLabel}
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={singleInput}
              placeholder={ui.singleInputPlaceholder}
              onChange={(e) => setSingleInput(e.target.value)}
            />
            <span className="meta">{ui.singleInputHint}</span>
          </label>
        ) : (
          <label>
            {ui.listInputLabel}
            <textarea
              dir="ltr"
              rows={2}
              value={listInput}
              placeholder={ui.listInputPlaceholder}
              onChange={(e) => setListInput(e.target.value)}
            />
            <span className="meta">{ui.listInputHint}</span>
          </label>
        )}

        {mode === 'factorize' && !factorCalculation.ok && (
          <p role="alert">{getFactorizeErrorMessage(ui, factorCalculation.error)}</p>
        )}

        {mode === 'gcd-lcm' && !gcdLcmCalculation.ok && (
          <p role="alert">
            {getGcdLcmErrorMessage(ui, gcdLcmCalculation.error, gcdLcmCalculation.detail)}
          </p>
        )}

        <div className="stack" style={{ gap: '0.5rem' }}>
          <span className="meta">{ui.presetsHeading}</span>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePresetId === preset.id ? 'btn primary' : 'btn'}
                onClick={() => handlePreset(preset.mode, preset.input)}
              >
                {ui[preset.labelKey]}
              </button>
            ))}
          </div>
        </div>

        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}
        >
          <label className="check">
            <input
              type="checkbox"
              checked={showSteps}
              onChange={(e) => setShowSteps(e.target.checked)}
            />
            {ui.showStepsLabel}
          </label>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {summaryText && (
              <Copy common={common} text={summaryText}>
                {ui.copySummary}
              </Copy>
            )}
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={18} aria-hidden />
              {common.reset}
            </button>
          </div>
        </div>
      </div>

      {mode === 'factorize' && factorResult && (
        <>
          <div className="panel stack" style={{ gap: '0.75rem' }}>
            <div
              className="row"
              style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}
            >
              <strong>{ui.factorizationHeading}</strong>
              <Copy common={common} text={`${factorResult.n} = ${factorResult.exponential}`}>
                {ui.copyFactorization}
              </Copy>
            </div>

            <code
              className="output"
              dir="ltr"
              style={{ fontSize: '1.3rem', fontWeight: 700, wordBreak: 'break-word' }}
            >
              {factorResult.exponential} = {factorResult.formattedN}
            </code>

            <div className="pair">
              <div className="stack" style={{ gap: '0.25rem', minWidth: 0 }}>
                <span className="meta">{ui.expandedLabel}</span>
                <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {factorResult.expanded}
                </code>
              </div>
              <div className="stack" style={{ gap: '0.25rem', minWidth: 0 }}>
                <span className="meta">{ui.caretNotationLabel}</span>
                <code className="output" dir="ltr" style={{ wordBreak: 'break-word' }}>
                  {factorResult.caret}
                </code>
              </div>
            </div>
          </div>

          <div className="split">
            <div className="panel stack" style={{ gap: '0.6rem', minWidth: 0 }}>
              <div className="stat">
                <span className="meta">{ui.classificationLabel}</span>
                <strong>
                  {factorResult.isPrime ? ui.typePrime : ui.typeComposite} ·{' '}
                  {factorResult.aliquotType === 'perfect'
                    ? ui.aliquotPerfect
                    : factorResult.aliquotType === 'abundant'
                      ? ui.aliquotAbundant
                      : ui.aliquotDeficient}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.divisorCountLabel}</span>
                <strong dir="ltr">{formatBigInt(factorResult.divisorCount)}</strong>
              </div>
            </div>

            <div className="panel stack" style={{ gap: '0.6rem', minWidth: 0 }}>
              <div className="stat">
                <span className="meta">{ui.totientLabel}</span>
                <strong dir="ltr">{formatBigInt(factorResult.eulerTotient)}</strong>
              </div>
              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.sumOfDivisorsLabel}</span>
                  <strong dir="ltr">{formatBigInt(factorResult.sumOfDivisors)}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.properDivisorSumLabel}</span>
                  <strong dir="ltr">{formatBigInt(factorResult.properDivisorSum)}</strong>
                </div>
              </div>
            </div>
          </div>

          <div className="panel stack" style={{ gap: '0.6rem' }}>
            <div
              className="row"
              style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}
            >
              <strong>
                {ui.divisorsHeading} ({formatBigInt(factorResult.divisorCount)})
              </strong>
              {divisorsText && (
                <Copy common={common} text={divisorsText}>
                  {ui.copyDivisors}
                </Copy>
              )}
            </div>

            {factorResult.divisorsTruncated && (
              <p className="meta" style={{ margin: 0 }}>
                {ui.divisorsTruncatedPrefix} {factorResult.divisors.length}{' '}
                {ui.divisorsTruncatedSuffix} {formatBigInt(factorResult.divisorCount)}.
              </p>
            )}

            {factorResult.divisors.length > 0 && (
              <pre
                className="output"
                dir="ltr"
                style={{
                  margin: 0,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  maxHeight: '12rem',
                  overflowY: 'auto',
                }}
              >
                {divisorsText}
              </pre>
            )}
          </div>

          {showSteps && (
            <div className="panel stack">
              <strong>{ui.ladderHeading}</strong>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colStep}</th>
                      <th>{ui.colDividend}</th>
                      <th>{ui.colDivisor}</th>
                      <th>{ui.colQuotient}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {factorResult.divisionSteps.map((step, idx) => (
                      <tr key={idx}>
                        <td dir="ltr">{idx + 1}</td>
                        <td dir="ltr">{formatBigInt(step.dividend)}</td>
                        <td dir="ltr">
                          <strong>{formatBigInt(step.divisor)}</strong>
                        </td>
                        <td dir="ltr">{formatBigInt(step.quotient)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {mode === 'gcd-lcm' && gcdLcmResult && (
        <>
          <div className="split">
            <div className="panel stack" style={{ gap: '0.5rem', minWidth: 0 }}>
              <div className="stat">
                <span className="meta">{ui.gcdLabel}</span>
                <strong dir="ltr" style={{ fontSize: '1.35rem', wordBreak: 'break-all' }}>
                  {formatBigInt(gcdLcmResult.gcd)}
                </strong>
              </div>
              {gcdLcmResult.factorGcdExpression && (
                <span className="meta" dir="ltr">
                  {ui.primeFormulaPrefix} {gcdLcmResult.factorGcdExpression}
                </span>
              )}
              <div className="actions">
                <Copy common={common} text={gcdLcmResult.gcd.toString()}>
                  {common.copy}
                </Copy>
              </div>
            </div>

            <div className="panel stack" style={{ gap: '0.5rem', minWidth: 0 }}>
              <div className="stat">
                <span className="meta">{ui.lcmLabel}</span>
                <strong dir="ltr" style={{ fontSize: '1.35rem', wordBreak: 'break-all' }}>
                  {formatBigInt(gcdLcmResult.lcm)}
                </strong>
              </div>
              {gcdLcmResult.factorLcmExpression && (
                <span className="meta" dir="ltr">
                  {ui.primeFormulaPrefix} {gcdLcmResult.factorLcmExpression}
                </span>
              )}
              <div className="actions">
                <Copy common={common} text={gcdLcmResult.lcm.toString()}>
                  {common.copy}
                </Copy>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="pair">
              <div className="stat">
                <span className="meta">{ui.coprimeStatusLabel}</span>
                <strong>{gcdLcmResult.isCoprime ? ui.coprimeYes : ui.coprimeNo}</strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.numbersCountLabel}</span>
                <strong dir="ltr">{gcdLcmResult.values.length}</strong>
              </div>
            </div>
          </div>

          <div className="panel stack">
            <div
              className="row"
              style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
            >
              <strong>{ui.perNumberHeading}</strong>
              <span className="meta">{ui.exactBigIntNote}</span>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colNumber}</th>
                    <th>{ui.colFactorization}</th>
                    <th>{ui.colType}</th>
                  </tr>
                </thead>
                <tbody>
                  {gcdLcmResult.items.map((item, idx) => (
                    <tr key={idx}>
                      <td dir="ltr" style={{ wordBreak: 'break-all' }}>
                        {item.formattedValue}
                      </td>
                      <td dir="ltr" style={{ wordBreak: 'break-word' }}>
                        {item.tooLargeToFactor ? ui.tooLargeToFactor : item.exponential}
                      </td>
                      <td>
                        {item.isOne
                          ? ui.typeUnit
                          : item.tooLargeToFactor
                            ? ui.exactBigIntNote
                            : item.isPrime
                              ? ui.typePrime
                              : ui.typeComposite}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {showSteps && (
            <div className="panel stack">
              <strong>{ui.euclideanHeading}</strong>
              {gcdLcmResult.euclideanStages.map((stage, sIdx) => (
                <div key={sIdx} className="stack" style={{ gap: '0.5rem' }}>
                  <div
                    className="row"
                    style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
                  >
                    <strong dir="ltr">
                      {ui.stageLabel} {sIdx + 1}: ({formatBigInt(stage.left)},{' '}
                      {formatBigInt(stage.right)})
                    </strong>
                    <span className="meta" dir="ltr">
                      {ui.stageResultPrefix} {ui.gcdShort} = {formatBigInt(stage.gcd)} · {ui.lcmShort} ={' '}
                      {formatBigInt(stage.lcm)}
                    </span>
                  </div>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colStep}</th>
                          <th>{ui.colDivisionStep}</th>
                          <th>{ui.colRemainder}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stage.steps.map((step, i) => (
                          <tr key={i}>
                            <td dir="ltr">{i + 1}</td>
                            <td dir="ltr" style={{ whiteSpace: 'nowrap' }}>
                              {formatBigInt(step.a)} = {formatBigInt(step.quotient)} ×{' '}
                              {formatBigInt(step.b)} + {formatBigInt(step.remainder)}
                            </td>
                            <td dir="ltr">
                              <strong>{formatBigInt(step.remainder)}</strong>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
