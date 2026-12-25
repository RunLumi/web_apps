import { useMemo, useState } from 'react';
import { IconRestore } from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  COMBINATORICS_PRESETS,
  DEFAULT_N,
  DEFAULT_R,
  MAX_N,
  MIN_N,
  calculateCombinatorics,
  localizeBigInt,
  localizeFormatted,
  parseAndValidateInputs,
  resultStatusLine,
  type FormattedBigInt,
  type StepBreakdown,
  type ValidationErrorCode,
  type ValidationField,
} from './combinatorics';

type ModeKey =
  | 'combinations'
  | 'permutations'
  | 'combinationsWithRepetition'
  | 'permutationsWithRepetition';

type ModeConfig = {
  key: ModeKey;
  titleKey: string;
  notationKey: string;
  ruleKey: string;
  stepHeadingKey: string;
};

const MODES: readonly ModeConfig[] = [
  {
    key: 'combinations',
    titleKey: 'modeCombTitle',
    notationKey: 'modeCombNotation',
    ruleKey: 'modeCombRule',
    stepHeadingKey: 'stepCombHeading',
  },
  {
    key: 'permutations',
    titleKey: 'modePermTitle',
    notationKey: 'modePermNotation',
    ruleKey: 'modePermRule',
    stepHeadingKey: 'stepPermHeading',
  },
  {
    key: 'combinationsWithRepetition',
    titleKey: 'modeCombRepTitle',
    notationKey: 'modeCombRepNotation',
    ruleKey: 'modeCombRepRule',
    stepHeadingKey: 'stepCombRepHeading',
  },
  {
    key: 'permutationsWithRepetition',
    titleKey: 'modePermRepTitle',
    notationKey: 'modePermRepNotation',
    ruleKey: 'modePermRepRule',
    stepHeadingKey: 'stepPermRepHeading',
  },
];

function getErrorMessage(
  ui: Record<string, string>,
  code: ValidationErrorCode,
  field: ValidationField,
): string {
  const prefix = field === 'n' ? ui.errFieldN : ui.errFieldR;
  let detail: string;
  switch (code) {
    case 'empty':
      detail = ui.errEmpty;
      break;
    case 'invalid_number':
      detail = ui.errInvalidNumber;
      break;
    case 'not_integer':
      detail = ui.errNotInteger;
      break;
    case 'n_negative':
      detail = ui.errNNegative;
      break;
    case 'n_too_large':
      detail = ui.errNTooLarge;
      break;
    case 'r_negative':
      detail = ui.errRNegative;
      break;
    case 'r_greater_than_n':
      detail = ui.errRGreaterThanN;
      break;
  }
  return `${prefix} ${detail}`;
}

function StepCard({
  title,
  step,
  data,
  code,
  ui,
}: {
  title: string;
  step: StepBreakdown;
  data: FormattedBigInt;
  code: string;
  ui: Record<string, string>;
}) {
  return (
    <div className="panel stack" style={{ gap: '0.5rem' }}>
      <strong>{title}</strong>
      <div className="stack" style={{ gap: '0.35rem' }}>
        <span className="meta">{ui.stepFormulaLabel}</span>
        <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {step.formula}
        </code>
      </div>
      <div className="stack" style={{ gap: '0.35rem' }}>
        <span className="meta">{ui.stepSubstitutedLabel}</span>
        <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {step.substituted}
        </code>
      </div>
      <div className="stack" style={{ gap: '0.35rem' }}>
        <span className="meta">{ui.stepReducedLabel}</span>
        <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {step.reducedExpression}
        </code>
      </div>
      {step.denominatorValue !== null && (
        <div className="pair" style={{ gap: '0.5rem' }}>
          <div className="stat">
            <span className="meta">{ui.stepNumeratorLabel}</span>
            <strong dir="ltr" style={{ wordBreak: 'break-all' }}>
              {localizeBigInt(step.numeratorValue, code).display}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.stepDenominatorLabel}</span>
            <strong dir="ltr" style={{ wordBreak: 'break-all' }}>
              {localizeBigInt(step.denominatorValue, code).display}
            </strong>
          </div>
        </div>
      )}
      <div className="stat">
        <span className="meta">{ui.stepFinalLabel}</span>
        <strong dir="ltr" style={{ wordBreak: 'break-all' }}>
          {localizeFormatted(data, code).display}
        </strong>
      </div>
    </div>
  );
}

function ExactDigitsDetails({
  formatted,
  ui,
  common,
  lang,
}: {
  formatted: FormattedBigInt;
  ui: Record<string, string>;
  common: AppProps['common'];
  lang: AppProps['lang'];
}) {
  if (!formatted.isScientific) return null;
  const shown = localizeFormatted(formatted, getLocale(lang).code);
  return (
    <details>
      <summary className="meta" style={{ cursor: 'pointer' }}>
        {ui.showExactDigits} ({formatNumber(lang, formatted.digits)} {ui.digitsUnit})
      </summary>
      <div className="stack" style={{ gap: '0.5rem', marginTop: '0.5rem' }}>
        <pre
          className="output"
          dir="ltr"
          style={{
            margin: 0,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-all',
            maxHeight: '10rem',
            overflowY: 'auto',
          }}
        >
          {shown.exact}
        </pre>
        <div className="actions">
          <Copy common={common} text={formatted.raw.toString()}>
            {ui.copyExactInteger}
          </Copy>
        </div>
      </div>
    </details>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const code = getLocale(lang).code;
  const [nInput, setNInput] = useState(String(DEFAULT_N));
  const [rInput, setRInput] = useState(String(DEFAULT_R));
  const [showSteps, setShowSteps] = useState(true);

  const calculation = useMemo(() => {
    const parsed = parseAndValidateInputs(nInput, rInput);
    if (!parsed.ok) return parsed;
    return calculateCombinatorics(parsed.value.n, parsed.value.r);
  }, [nInput, rInput]);

  const result = calculation.ok ? calculation.value : null;

  const activePresetId = result
    ? COMBINATORICS_PRESETS.find((p) => p.n === result.n && p.r === result.r)?.id
    : undefined;

  const summaryText = useMemo(() => {
    if (!result) return '';
    const line = (label: string, data: FormattedBigInt) => {
      const shown = localizeFormatted(data, code);
      return `${label}: ${shown.exact} (${ui.oddsLabel}: 1 ${ui.oddsJoin} ${shown.display}, ${shown.oddsPercent})`;
    };
    const factorial = (label: string, data: FormattedBigInt) =>
      `${label} = ${localizeFormatted(data, code).display} (${formatNumber(lang, data.digits)} ${ui.digitsUnit})`;
    return [
      `n = ${result.n}, r = ${result.r}`,
      line(ui.modeCombNotation, result.combinations),
      line(ui.modePermNotation, result.permutations),
      line(ui.modeCombRepNotation, result.combinationsWithRepetition),
      line(ui.modePermRepNotation, result.permutationsWithRepetition),
      factorial(`${result.n}!`, result.nFactorial),
      factorial(`${result.r}!`, result.rFactorial),
      factorial(`(${result.n} - ${result.r})!`, result.nMinusRFactorial),
    ].join('\n');
  }, [result, ui, code, lang]);

  function handlePreset(n: number, r: number) {
    setNInput(String(n));
    setRInput(String(r));
  }

  function handleReset() {
    setNInput(String(DEFAULT_N));
    setRInput(String(DEFAULT_R));
    setShowSteps(true);
  }

  const factorialRows = result
    ? [
        { id: 'n', label: `${result.n}!`, data: result.nFactorial },
        { id: 'r', label: `${result.r}!`, data: result.rFactorial },
        { id: 'diff', label: `(${result.n} − ${result.r})! = ${result.nMinusR}!`, data: result.nMinusRFactorial },
      ]
    : [];

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      <div className="panel stack">
        <div className="pair">
          <label>
            {ui.inputNLabel}
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={nInput}
              placeholder={ui.inputNPlaceholder}
              onChange={(e) => setNInput(e.target.value)}
            />
            <span className="meta" dir="ltr">
              {MIN_N}–{MAX_N}
            </span>
          </label>
          <label>
            {ui.inputRLabel}
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={rInput}
              placeholder={ui.inputRPlaceholder}
              onChange={(e) => setRInput(e.target.value)}
            />
            <span className="meta" dir="ltr">
              0 ≤ r ≤ n
            </span>
          </label>
        </div>

        {!calculation.ok && (
          <p role="alert">{getErrorMessage(ui, calculation.error, calculation.field)}</p>
        )}

        <div className="stack" style={{ gap: '0.5rem' }}>
          <span className="meta">{ui.presetsHeading}</span>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {COMBINATORICS_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePresetId === preset.id ? 'btn primary' : 'btn'}
                onClick={() => handlePreset(preset.n, preset.r)}
              >
                {ui[preset.labelKey]}
                <span className="meta" dir="ltr" style={{ opacity: 0.85 }}>
                  {' '}
                  ({preset.n}, {preset.r})
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <label className="check">
            <input
              type="checkbox"
              checked={showSteps}
              onChange={(e) => setShowSteps(e.target.checked)}
            />
            {ui.showStepsLabel}
          </label>

          <div className="actions">
            {result && (
              <Copy common={common} text={summaryText}>
                {ui.copyAllResults}
              </Copy>
            )}
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={18} aria-hidden />
              {common.reset}
            </button>
          </div>
        </div>
      </div>

      {/* Always mounted, so screen readers announce each new result. */}
      <p className="meta" role="status" dir="ltr" style={{ margin: 0, wordBreak: 'break-word' }}>
        {result ? resultStatusLine(result, code) : ''}
      </p>

      {result && (
        <>
          <div className="split">
            {MODES.map((mode) => {
              const data = result[mode.key];
              const shown = localizeFormatted(data, code);
              return (
                <div key={mode.key} className="panel stack" style={{ gap: '0.6rem', minWidth: 0 }}>
                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <div className="stack" style={{ gap: '0.15rem', minWidth: 0 }}>
                      <strong>{ui[mode.titleKey]}</strong>
                      <span className="meta">{ui[mode.ruleKey]}</span>
                    </div>
                    <code dir="ltr" className="meta">
                      {ui[mode.notationKey]}
                    </code>
                  </div>

                  <div className="stat" style={{ minWidth: 0 }}>
                    <span className="meta">{ui.resultValueLabel}</span>
                    <strong
                      dir="ltr"
                      style={{
                        fontSize: '1.25rem',
                        wordBreak: 'break-all',
                      }}
                    >
                      {shown.display}
                    </strong>
                    {data.isScientific && (
                      <span className="meta">
                        {ui.scientificNote} · {formatNumber(lang, data.digits)} {ui.digitsUnit}
                      </span>
                    )}
                  </div>

                  <div className="stack" style={{ gap: '0.2rem' }}>
                    <span className="meta">{ui.oddsLabel}</span>
                    <span dir="ltr" style={{ fontWeight: 600, wordBreak: 'break-all' }}>
                      1 {ui.oddsJoin} {shown.display} ({shown.oddsPercent})
                    </span>
                  </div>

                  <ExactDigitsDetails formatted={data} ui={ui} common={common} lang={lang} />

                  <div className="actions">
                    <Copy common={common} text={data.raw.toString()}>
                      {ui.copyResult}
                    </Copy>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="panel stack">
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong>{ui.factorialsHeading}</strong>
              <span className="meta">{ui.exactBigIntBadge}</span>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colExpression}</th>
                    <th>{ui.colValue}</th>
                    <th>{ui.colDigits}</th>
                    <th>{ui.colCopy}</th>
                  </tr>
                </thead>
                <tbody>
                  {factorialRows.map((row) => (
                    <tr key={row.id}>
                      <td dir="ltr" style={{ whiteSpace: 'nowrap' }}>
                        {row.label}
                      </td>
                      <td dir="ltr" style={{ wordBreak: 'break-all' }}>
                        {localizeFormatted(row.data, code).display}
                      </td>
                      <td dir="ltr">{formatNumber(lang, row.data.digits)}</td>
                      <td>
                        <Copy common={common} text={row.data.raw.toString()}>
                          {common.copy}
                        </Copy>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="stack" style={{ gap: '0.5rem' }}>
              {factorialRows.map(
                (row) =>
                  row.data.isScientific && (
                    <div key={row.id} className="stack" style={{ gap: '0.2rem' }}>
                      <span className="meta" dir="ltr">
                        {row.label}
                      </span>
                      <ExactDigitsDetails formatted={row.data} ui={ui} common={common} lang={lang} />
                    </div>
                  ),
              )}
            </div>
          </div>

          {showSteps && (
            <div className="stack" style={{ gap: '0.75rem' }}>
              <strong>{ui.stepsHeading}</strong>
              <div className="split">
                {MODES.map((mode) => (
                  <StepCard
                    key={mode.key}
                    title={ui[mode.stepHeadingKey]}
                    step={result.steps[mode.key]}
                    data={result[mode.key]}
                    code={code}
                    ui={ui}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
