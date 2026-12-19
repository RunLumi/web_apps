import { useMemo, useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  CURRENCY_CODES,
  spellNumber,
  type CaseMode,
  type CurrencyCode,
  type SpellError,
  type SpellMode,
  type SpellWarning,
} from './words';

const DEFAULT_INPUT = '1234.56';
const PRESETS: readonly string[] = ['1234.56', '100.00', '1000000', '42', '999999999.99'];

const MODES: readonly SpellMode[] = ['check', 'currency', 'cardinal', 'ordinal'];
const CASES: readonly CaseMode[] = ['sentence', 'title', 'lower', 'upper'];

function getModeLabel(mode: SpellMode, ui: Record<string, string>): string {
  switch (mode) {
    case 'check':
      return ui.modeCheck;
    case 'currency':
      return ui.modeCurrency;
    case 'cardinal':
      return ui.modeCardinal;
    case 'ordinal':
      return ui.modeOrdinal;
  }
}

function getCurrencyLabel(code: CurrencyCode, ui: Record<string, string>): string {
  switch (code) {
    case 'USD':
      return ui.currencyUSD;
    case 'EUR':
      return ui.currencyEUR;
    case 'GBP':
      return ui.currencyGBP;
    case 'CAD':
      return ui.currencyCAD;
    case 'AUD':
      return ui.currencyAUD;
  }
}

function getCaseLabel(casing: CaseMode, ui: Record<string, string>): string {
  switch (casing) {
    case 'sentence':
      return ui.caseSentence;
    case 'title':
      return ui.caseTitle;
    case 'lower':
      return ui.caseLower;
    case 'upper':
      return ui.caseUpper;
  }
}

function getErrorMessage(error: SpellError, ui: Record<string, string>): string {
  switch (error) {
    case 'empty':
      return ui.errorEmpty;
    case 'invalid':
      return ui.errorInvalid;
    case 'too_large':
      return ui.errorTooLarge;
  }
}

function getWarningMessage(warning: SpellWarning, ui: Record<string, string>): string {
  switch (warning) {
    case 'rounded':
      return ui.warnRounded;
    case 'truncated':
      return ui.warnTruncated;
    case 'decimals_ignored':
      return ui.warnDecimalsIgnored;
    case 'negative_check':
      return ui.warnNegativeCheck;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [input, setInput] = useState(DEFAULT_INPUT);
  const [mode, setMode] = useState<SpellMode>('check');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [casing, setCasing] = useState<CaseMode>('sentence');
  const [useAnd, setUseAnd] = useState(false);
  const [addOnly, setAddOnly] = useState(false);
  const [addGuard, setAddGuard] = useState(false);
  const [roundDecimals, setRoundDecimals] = useState(true);

  const result = useMemo(
    () =>
      spellNumber(input, {
        mode,
        currency,
        casing,
        useAnd,
        addOnly,
        addGuard,
        roundDecimals,
      }),
    [input, mode, currency, casing, useAnd, addOnly, addGuard, roundDecimals],
  );

  const showCurrencyOptions = mode === 'check' || mode === 'currency';
  const showOnlyOption = mode === 'check' || mode === 'currency';
  const showGuardOption = mode === 'check';
  const showRoundOption = mode === 'check' || mode === 'currency';

  const outputText = result.ok ? result.text : '';
  const isEmpty = !input.trim();

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <div className="actions" role="group" aria-label={ui.modeLabel}>
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                className={mode === m ? 'btn primary' : 'btn'}
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
              >
                {getModeLabel(m, ui)}
              </button>
            ))}
          </div>

          <div className="row">
            <h2>{ui.inputHeading}</h2>
            <button
              type="button"
              className="btn"
              onClick={() => setInput(input ? '' : DEFAULT_INPUT)}
            >
              {input ? ui.clear : ui.loadExample}
            </button>
          </div>

          <label className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta" style={{ margin: 0 }}>
              {ui.inputLabel}
            </span>
            <input
              type="text"
              inputMode="decimal"
              spellCheck={false}
              dir="ltr"
              placeholder={ui.inputPlaceholder}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </label>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta" style={{ margin: 0 }}>
              {ui.presetsLabel}
            </span>
            <div className="actions" role="group" aria-label={ui.presetsLabel}>
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={input.trim() === preset ? 'btn primary' : 'btn'}
                  aria-pressed={input.trim() === preset}
                  dir="ltr"
                  onClick={() => setInput(preset)}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <section className="panel stack" aria-labelledby="ntw-options-heading">
            <h3 id="ntw-options-heading">{ui.optionsHeading}</h3>

            <div className="pair">
              {showCurrencyOptions && (
                <label className="stack" style={{ gap: '0.3rem' }}>
                  <span className="meta" style={{ margin: 0 }}>
                    {ui.currencyLabel}
                  </span>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  >
                    {CURRENCY_CODES.map((code) => (
                      <option key={code} value={code}>
                        {getCurrencyLabel(code, ui)}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="stack" style={{ gap: '0.3rem' }}>
                <span className="meta" style={{ margin: 0 }}>
                  {ui.casingLabel}
                </span>
                <select
                  value={casing}
                  onChange={(e) => setCasing(e.target.value as CaseMode)}
                >
                  {CASES.map((c) => (
                    <option key={c} value={c}>
                      {getCaseLabel(c, ui)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="check">
              <input
                type="checkbox"
                checked={useAnd}
                onChange={(e) => setUseAnd(e.target.checked)}
              />
              {ui.useAndLabel}
            </label>

            {showOnlyOption && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={addOnly}
                  onChange={(e) => setAddOnly(e.target.checked)}
                />
                {ui.addOnlyLabel}
              </label>
            )}

            {showGuardOption && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={addGuard}
                  onChange={(e) => setAddGuard(e.target.checked)}
                />
                {ui.addGuardLabel}
              </label>
            )}

            {showRoundOption && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={roundDecimals}
                  onChange={(e) => setRoundDecimals(e.target.checked)}
                />
                {ui.roundDecimalsLabel}
              </label>
            )}
          </section>
        </div>

        <div className="panel stack">
          <h2>{ui.outputHeading}</h2>

          <div aria-live="polite">
            {isEmpty ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.emptyPrompt}
              </p>
            ) : !result.ok ? (
              <p role="alert" style={{ margin: 0 }}>
                {getErrorMessage(result.error, ui)}
              </p>
            ) : (
              <div className="stack">
                <code
                  className="output"
                  dir="ltr"
                  style={{
                    display: 'block',
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere',
                    fontSize: '1.15rem',
                    lineHeight: 1.55,
                    fontFamily: 'inherit',
                    fontWeight: 600,
                  }}
                >
                  {result.text}
                </code>

                {result.warnings.length > 0 && (
                  <div className="stack" style={{ gap: '0.25rem' }}>
                    {result.warnings.map((w) => (
                      <p key={w} className="meta" role="status" style={{ margin: 0 }}>
                        {getWarningMessage(w, ui)}
                      </p>
                    ))}
                  </div>
                )}

                <div className="actions">
                  <Copy common={common} text={outputText} />
                </div>

                <div className="pair">
                  <div className="stat">
                    <span className="meta">{ui.wordsStat}</span>
                    <strong>{formatNumber(lang, result.wordCount)}</strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.charsStat}</span>
                    <strong>{formatNumber(lang, result.charCount)}</strong>
                  </div>
                  {mode === 'ordinal' && (
                    <div className="stat">
                      <span className="meta">{ui.ordinalStat}</span>
                      <strong dir="ltr">{result.ordinalShort}</strong>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {mode === 'check' && result.ok && (
        <section className="panel stack" aria-labelledby="ntw-check-preview-heading">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 id="ntw-check-preview-heading">{ui.checkPreviewHeading}</h2>
            <span className="meta" style={{ margin: 0 }}>
              {result.currencyCode}
            </span>
          </div>

          <div
            style={{
              border: '1px solid color-mix(in srgb, currentColor 24%, transparent)',
              borderRadius: '0.75rem',
              padding: '1rem 1.15rem',
              background: 'color-mix(in srgb, currentColor 3%, transparent)',
              display: 'grid',
              gap: '0.85rem',
            }}
          >
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              <strong style={{ letterSpacing: '0.06em', fontSize: '0.9rem' }}>
                {ui.checkBankName}
              </strong>
              <span className="meta" style={{ margin: 0 }}>
                {ui.checkDateLabel}: <span dir="ltr">{ui.checkDateSample}</span>
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.75rem',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div
                style={{
                  flex: '1 1 12rem',
                  minWidth: 0,
                  borderBottom: '1px solid color-mix(in srgb, currentColor 30%, transparent)',
                  paddingBottom: '0.3rem',
                }}
              >
                <span className="meta" style={{ display: 'block', fontSize: '0.72rem', margin: 0 }}>
                  {ui.checkPayToLabel}
                </span>
                <span className="meta" style={{ margin: 0 }}>
                  {ui.checkPayToPlaceholder}
                </span>
              </div>

              <div
                dir="ltr"
                style={{
                  border: '1.5px solid color-mix(in srgb, currentColor 35%, transparent)',
                  borderRadius: '0.35rem',
                  padding: '0.35rem 0.7rem',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontWeight: 700,
                  fontSize: '1.05rem',
                  maxWidth: '100%',
                  overflowWrap: 'anywhere',
                }}
              >
                {result.numericFormatted}
              </div>
            </div>

            <div
              dir="ltr"
              style={{
                borderBottom: '1px solid color-mix(in srgb, currentColor 30%, transparent)',
                paddingBottom: '0.35rem',
                fontWeight: 600,
                lineHeight: 1.5,
                overflowWrap: 'anywhere',
              }}
            >
              {result.text}
            </div>

            <div
              className="row"
              style={{ flexWrap: 'wrap', gap: '1rem', fontSize: '0.8rem' }}
            >
              <span className="meta" style={{ margin: 0 }}>
                {ui.checkMemoLabel}: {ui.checkMemoSample}
              </span>
              <span
                className="meta"
                style={{
                  margin: 0,
                  borderTop: '1px solid color-mix(in srgb, currentColor 28%, transparent)',
                  paddingTop: '0.2rem',
                  minWidth: '9rem',
                  textAlign: 'center',
                }}
              >
                {ui.checkSignatureLabel}
              </span>
            </div>
          </div>

          <p className="meta" style={{ margin: 0 }}>
            {addGuard ? `${ui.checkGuardNote} ` : ''}
            {ui.checkDisclaimer}
          </p>
        </section>
      )}
    </div>
  );
}
