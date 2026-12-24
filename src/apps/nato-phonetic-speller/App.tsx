import { useMemo, useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  NATO_DIGITS,
  NATO_LETTERS,
  NATO_REFERENCE,
  decodeNato,
  encodeNato,
  type DecodedToken,
  type EncodedChar,
  type Separator,
} from './nato';

type Mode = 'encode' | 'decode';
type RefFilter = 'all' | 'letters' | 'digits';

const DEFAULT_ENCODE = 'LUMI-42';
const DEFAULT_DECODE = 'Lima Uniform Mike India Dash Four Two';

const ENCODE_PRESETS = ['LUMI-42', 'SOS', 'ABC-908', 'HELLO WORLD'] as const;
const DECODE_PRESETS = [
  'Lima Uniform Mike India Dash Four Two',
  'Sierra Oscar Sierra',
  'Alfa Bravo Charlie Dash Niner Zero Ait',
] as const;

const MAX_BREAKDOWN_ITEMS = 120;

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<Mode>('encode');
  const [input, setInput] = useState(DEFAULT_ENCODE);
  const [useRadioDigits, setUseRadioDigits] = useState(false);
  const [showMorse, setShowMorse] = useState(false);
  const [uppercase, setUppercase] = useState(false);
  const [skipPunctuation, setSkipPunctuation] = useState(false);
  const [separator, setSeparator] = useState<Separator>('space');
  const [showReference, setShowReference] = useState(true);
  const [refFilter, setRefFilter] = useState<RefFilter>('all');

  const switchMode = (nextMode: Mode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    if (nextMode === 'decode') {
      if (input === DEFAULT_ENCODE) {
        setInput(DEFAULT_DECODE);
      } else if (input.trim()) {
        try {
          setInput(encodeNato(input, { useRadioDigits, separator: 'space' }).output);
        } catch {
          setInput(DEFAULT_DECODE);
        }
      }
    } else if (input === DEFAULT_DECODE) {
      setInput(DEFAULT_ENCODE);
    } else if (input.trim()) {
      try {
        setInput(decodeNato(input).text);
      } catch {
        setInput(DEFAULT_ENCODE);
      }
    }
  };

  const encoded = useMemo(() => {
    if (mode !== 'encode') return { result: null, error: false };
    try {
      return {
        result: encodeNato(input, {
          useRadioDigits,
          separator,
          uppercase,
          skipPunctuation,
        }),
        error: false,
      };
    } catch {
      return { result: null, error: true };
    }
  }, [mode, input, useRadioDigits, separator, uppercase, skipPunctuation]);

  const decoded = useMemo(() => {
    if (mode !== 'decode') return { result: null, error: false };
    try {
      return { result: decodeNato(input), error: false };
    } catch {
      return { result: null, error: true };
    }
  }, [mode, input]);

  const hasError = mode === 'encode' ? encoded.error : decoded.error;
  const primaryOutput =
    mode === 'encode' ? encoded.result?.output ?? '' : decoded.result?.text ?? '';
  const morseOutput = mode === 'encode' ? encoded.result?.morseOutput ?? '' : '';
  const unknownItems =
    mode === 'encode' ? (encoded.result?.unknownChars ?? []) : (decoded.result?.unknownTokens ?? []);

  const totalBreakdownItems =
    mode === 'encode'
      ? encoded.result?.groups.reduce((sum, g) => sum + g.length, 0) ?? 0
      : decoded.result?.groups.reduce((sum, g) => sum + g.length, 0) ?? 0;

  const visibleEncodeGroups = useMemo<EncodedChar[][]>(() => {
    if (mode !== 'encode' || !encoded.result) return [];
    const out: EncodedChar[][] = [];
    let count = 0;
    for (const group of encoded.result.groups) {
      if (count >= MAX_BREAKDOWN_ITEMS) break;
      const slice = group.slice(0, MAX_BREAKDOWN_ITEMS - count);
      out.push(slice);
      count += slice.length;
    }
    return out;
  }, [mode, encoded.result]);

  const visibleDecodeGroups = useMemo<DecodedToken[][]>(() => {
    if (mode !== 'decode' || !decoded.result) return [];
    const out: DecodedToken[][] = [];
    let count = 0;
    for (const group of decoded.result.groups) {
      if (count >= MAX_BREAKDOWN_ITEMS) break;
      const slice = group.slice(0, MAX_BREAKDOWN_ITEMS - count);
      out.push(slice);
      count += slice.length;
    }
    return out;
  }, [mode, decoded.result]);

  const referenceRows =
    refFilter === 'letters'
      ? NATO_LETTERS
      : refFilter === 'digits'
        ? NATO_DIGITS
        : NATO_REFERENCE;

  const sampleForMode = mode === 'encode' ? DEFAULT_ENCODE : DEFAULT_DECODE;
  const presets = mode === 'encode' ? ENCODE_PRESETS : DECODE_PRESETS;

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <div className="actions" role="group" aria-label={ui.modeLabel}>
            <button
              type="button"
              className={mode === 'encode' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'encode'}
              onClick={() => switchMode('encode')}
            >
              {ui.modeEncode}
            </button>
            <button
              type="button"
              className={mode === 'decode' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'decode'}
              onClick={() => switchMode('decode')}
            >
              {ui.modeDecode}
            </button>
          </div>

          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.inputHeading}</h2>
            <button
              type="button"
              className="btn"
              onClick={() => setInput(input ? '' : sampleForMode)}
            >
              {input ? ui.clear : ui.loadExample}
            </button>
          </div>

          <textarea
            aria-label={ui.inputHeading}
            rows={4}
            spellCheck={false}
            dir="ltr"
            placeholder={mode === 'encode' ? ui.placeholderEncode : ui.placeholderDecode}
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />

          <div className="actions" role="group" aria-label={ui.presetsLabel}>
            <span className="meta" style={{ alignSelf: 'center' }}>
              {ui.presetsLabel}:
            </span>
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                className="btn"
                dir="ltr"
                onClick={() => setInput(preset)}
              >
                {preset}
              </button>
            ))}
          </div>

          {mode === 'encode' && (
            <div className="panel stack">
              <h3>{ui.optionsHeading}</h3>

              <div className="pair" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={useRadioDigits}
                    onChange={(e) => setUseRadioDigits(e.target.checked)}
                  />
                  {ui.radioDigitsLabel}
                </label>

                <label className="check">
                  <input
                    type="checkbox"
                    checked={showMorse}
                    onChange={(e) => setShowMorse(e.target.checked)}
                  />
                  {ui.showMorseLabel}
                </label>

                <label className="check">
                  <input
                    type="checkbox"
                    checked={uppercase}
                    onChange={(e) => setUppercase(e.target.checked)}
                  />
                  {ui.uppercaseLabel}
                </label>

                <label className="check">
                  <input
                    type="checkbox"
                    checked={skipPunctuation}
                    onChange={(e) => setSkipPunctuation(e.target.checked)}
                  />
                  {ui.skipPunctuationLabel}
                </label>
              </div>

              <div className="actions" role="group" aria-label={ui.separatorLabel}>
                <span className="meta" style={{ alignSelf: 'center' }}>
                  {ui.separatorLabel}:
                </span>
                {(['space', 'hyphen', 'newline'] as const).map((sep) => (
                  <button
                    key={sep}
                    type="button"
                    className={separator === sep ? 'btn primary' : 'btn'}
                    aria-pressed={separator === sep}
                    onClick={() => setSeparator(sep)}
                  >
                    {sep === 'space'
                      ? ui.separatorSpace
                      : sep === 'hyphen'
                        ? ui.separatorHyphen
                        : ui.separatorNewline}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="panel stack">
          <h2>{ui.outputHeading}</h2>

          <div aria-live="polite">
            {hasError ? (
              <p role="alert">{ui.errorLimit}</p>
            ) : !input.trim() ? (
              <p className="meta">{ui.emptyPrompt}</p>
            ) : mode === 'encode' && encoded.result ? (
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
                <div className="stat">
                  <span className="meta">{ui.charactersLabel}:</span>{' '}
                  <strong>{formatNumber(lang, encoded.result.charCount)}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.wordsLabel}:</span>{' '}
                  <strong>{formatNumber(lang, encoded.result.wordCount)}</strong>
                </div>
                {encoded.result.unknownCount > 0 && (
                  <div className="stat">
                    <span className="meta">{ui.unknownLabel}:</span>{' '}
                    <strong>{formatNumber(lang, encoded.result.unknownCount)}</strong>
                  </div>
                )}
              </div>
            ) : mode === 'decode' && decoded.result ? (
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
                <div className="stat">
                  <span className="meta">{ui.tokensLabel}:</span>{' '}
                  <strong>{formatNumber(lang, decoded.result.recognizedCount)}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.wordsLabel}:</span>{' '}
                  <strong>{formatNumber(lang, decoded.result.groups.length)}</strong>
                </div>
                {decoded.result.unknownTokens.length > 0 && (
                  <div className="stat">
                    <span className="meta">{ui.unknownLabel}:</span>{' '}
                    <strong>{formatNumber(lang, decoded.result.unknownTokens.length)}</strong>
                  </div>
                )}
              </div>
            ) : null}
          </div>

          {!hasError && primaryOutput && (
            <>
              <pre
                dir="ltr"
                style={{
                  margin: 0,
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'anywhere',
                }}
              >
                <code className="output" dir="ltr">
                  {primaryOutput}
                </code>
              </pre>

              <div className="actions">
                <Copy common={common} text={primaryOutput} />
              </div>
            </>
          )}

          {mode === 'encode' && showMorse && !hasError && morseOutput && (
            <div className="stack">
              <h3>{ui.morseHeading}</h3>
              <pre
                dir="ltr"
                style={{
                  margin: 0,
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'anywhere',
                }}
              >
                <code className="output" dir="ltr">
                  {morseOutput}
                </code>
              </pre>
              <div className="actions">
                <Copy common={common} text={morseOutput}>
                  {ui.morseHeading}
                </Copy>
              </div>
            </div>
          )}

          {!hasError && unknownItems.length > 0 && (
            <p role="alert" className="meta" style={{ margin: 0, overflowWrap: 'anywhere' }}>
              {ui.unknownWarning}{' '}
              <strong dir="ltr">{unknownItems.join(mode === 'encode' ? ' ' : ', ')}</strong>
            </p>
          )}

          {!hasError && totalBreakdownItems > 0 && (
            <div className="stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h3>{ui.breakdownHeading}</h3>
                <span className="meta">{ui.breakdownHint}</span>
              </div>

              <div className="stack" dir="ltr" style={{ gap: '0.75rem' }}>
                {mode === 'encode'
                  ? visibleEncodeGroups.map((group, gi) => (
                      <div
                        key={gi}
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '0.45rem',
                          padding: '0.5rem',
                          border: '1px solid color-mix(in srgb, currentColor 18%, transparent)',
                          borderRadius: '0.5rem',
                        }}
                      >
                        {group.map((item, ci) => (
                          <div
                            key={`${gi}-${ci}`}
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              minWidth: '4.1rem',
                              padding: '0.4rem 0.55rem',
                              border: '1px solid color-mix(in srgb, currentColor 20%, transparent)',
                              borderRadius: '0.4rem',
                              gap: '0.15rem',
                            }}
                          >
                            <strong style={{ fontSize: '1.1rem', lineHeight: 1.1 }}>
                              {item.char}
                            </strong>
                            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                              {item.word}
                            </span>
                            {item.pronunciation && (
                              <span
                                className="meta"
                                style={{ fontSize: '0.68rem', margin: 0, lineHeight: 1.1 }}
                              >
                                {item.pronunciation}
                              </span>
                            )}
                            {showMorse && item.morse && (
                              <code
                                dir="ltr"
                                style={{ fontSize: '0.75rem', lineHeight: 1.1 }}
                              >
                                {item.morse}
                              </code>
                            )}
                          </div>
                        ))}
                      </div>
                    ))
                  : visibleDecodeGroups.map((group, gi) => (
                      <div
                        key={gi}
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '0.45rem',
                          padding: '0.5rem',
                          border: '1px solid color-mix(in srgb, currentColor 18%, transparent)',
                          borderRadius: '0.5rem',
                        }}
                      >
                        {group.map((item, ci) => (
                          <div
                            key={`${gi}-${ci}`}
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              minWidth: '4.1rem',
                              padding: '0.4rem 0.55rem',
                              border: '1px solid color-mix(in srgb, currentColor 20%, transparent)',
                              borderRadius: '0.4rem',
                              gap: '0.15rem',
                            }}
                          >
                            <strong style={{ fontSize: '1.1rem', lineHeight: 1.1 }}>
                              {item.recognized ? item.char : '?'}
                            </strong>
                            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                              {item.token}
                            </span>
                            {!item.recognized && (
                              <span
                                className="meta"
                                style={{ fontSize: '0.68rem', margin: 0, lineHeight: 1.1 }}
                              >
                                {ui.unknownTokenBadge}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
              </div>

              {totalBreakdownItems > MAX_BREAKDOWN_ITEMS && (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.breakdownTruncated} {formatNumber(lang, MAX_BREAKDOWN_ITEMS)}{' '}
                  {ui.breakdownOf} {formatNumber(lang, totalBreakdownItems)}{' '}
                  {ui.breakdownItems}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <section className="panel stack" aria-labelledby="nato-ref-heading">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <div className="stack" style={{ gap: '0.2rem' }}>
            <h2 id="nato-ref-heading">{ui.referenceHeading}</h2>
            <span className="meta">{ui.referenceHint}</span>
          </div>
          <button
            type="button"
            className="btn"
            aria-expanded={showReference}
            onClick={() => setShowReference((prev) => !prev)}
          >
            {showReference ? ui.hideReference : ui.showReference}
          </button>
        </div>

        {showReference && (
          <>
            <div className="actions" role="group" aria-label={ui.referenceHeading}>
              {(['all', 'letters', 'digits'] as const).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  className={refFilter === filter ? 'btn primary' : 'btn'}
                  aria-pressed={refFilter === filter}
                  onClick={() => setRefFilter(filter)}
                >
                  {filter === 'all'
                    ? ui.filterAll
                    : filter === 'letters'
                      ? ui.filterLetters
                      : ui.filterDigits}
                </button>
              ))}
            </div>

            <div className="table-scroll">
              <table dir="ltr">
                <thead>
                  <tr>
                    <th scope="col">{ui.colChar}</th>
                    <th scope="col">{ui.colWord}</th>
                    <th scope="col">{ui.colRadio}</th>
                    <th scope="col">{ui.colPronunciation}</th>
                    <th scope="col">{ui.colMorse}</th>
                  </tr>
                </thead>
                <tbody>
                  {referenceRows.map((entry) => (
                    <tr key={entry.char}>
                      <td>
                        <strong>{entry.char}</strong>
                      </td>
                      <td>{entry.word}</td>
                      <td>
                        {entry.radioWord !== entry.word ? (
                          <strong>{entry.radioWord}</strong>
                        ) : (
                          entry.radioWord
                        )}
                      </td>
                      <td>{entry.pronunciation}</td>
                      <td>
                        <code dir="ltr">{entry.morse}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
