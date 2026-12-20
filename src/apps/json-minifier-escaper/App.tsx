import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_OPTIONS,
  MAX_INPUT_BYTES,
  SAMPLE_ARRAY_JSON,
  SAMPLE_ESCAPED,
  SAMPLE_JSON,
  SAMPLE_NDJSON,
  processJson,
  utf8ByteLength,
  type IndentOption,
  type JsonErrorCode,
  type NdjsonDirection,
  type OperationMode,
  type SyntaxTipCode,
} from './jsonutil';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : '',
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [input, setInput] = useState(SAMPLE_JSON);
  const [mode, setMode] = useState<OperationMode>(DEFAULT_OPTIONS.mode);
  const [indent, setIndent] = useState<IndentOption>(DEFAULT_OPTIONS.indent);
  const [sortKeys, setSortKeys] = useState(DEFAULT_OPTIONS.transforms.sortKeys);
  const [removeNulls, setRemoveNulls] = useState(DEFAULT_OPTIONS.transforms.removeNulls);
  const [removeEmpty, setRemoveEmpty] = useState(DEFAULT_OPTIONS.transforms.removeEmpty);
  const [escapeUnicode, setEscapeUnicode] = useState(DEFAULT_OPTIONS.escapeUnicode);
  const [omitOuterQuotes, setOmitOuterQuotes] = useState(DEFAULT_OPTIONS.omitOuterQuotes);
  const [autoPrettifyUnescape, setAutoPrettifyUnescape] = useState(
    DEFAULT_OPTIONS.autoPrettifyUnescape,
  );
  const [ndjsonDirection, setNdjsonDirection] = useState<NdjsonDirection>(
    DEFAULT_OPTIONS.ndjsonDirection,
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const result = useMemo(
    () =>
      processJson(input, {
        mode,
        indent,
        transforms: {
          sortKeys,
          removeNulls,
          removeEmpty,
        },
        escapeUnicode,
        omitOuterQuotes,
        autoPrettifyUnescape,
        ndjsonDirection,
      }),
    [
      input,
      mode,
      indent,
      sortKeys,
      removeNulls,
      removeEmpty,
      escapeUnicode,
      omitOuterQuotes,
      autoPrettifyUnescape,
      ndjsonDirection,
    ],
  );

  const tabs: { id: OperationMode; label: string }[] = [
    { id: 'minify', label: ui.tabMinify },
    { id: 'prettify', label: ui.tabPrettify },
    { id: 'escape', label: ui.tabEscape },
    { id: 'unescape', label: ui.tabUnescape },
    { id: 'ndjson', label: ui.tabNdjson },
  ];

  const indentOptions: { id: IndentOption; label: string }[] = [
    { id: '2', label: ui.indent2 },
    { id: '4', label: ui.indent4 },
    { id: 'tab', label: ui.indentTab },
  ];

  const errorMessage = (code: Exclude<JsonErrorCode, 'empty'>): string => {
    switch (code) {
      case 'tooLarge':
        return ui.errorTooLarge;
      case 'maxDepth':
        return ui.errorMaxDepth;
      case 'invalidJson':
        return ui.errorInvalidJson;
      case 'invalidEscape':
        return ui.errorInvalidEscape;
      case 'notJsonArray':
        return ui.errorNotJsonArray;
      case 'invalidNdjsonLine':
        return ui.errorInvalidNdjsonLine;
      default:
        return ui.errorInvalidJson;
    }
  };

  const tipMessage = (tip: SyntaxTipCode): string => {
    switch (tip) {
      case 'trailingComma':
        return ui.tipTrailingComma;
      case 'singleQuotes':
        return ui.tipSingleQuotes;
      case 'unquotedKey':
        return ui.tipUnquotedKey;
      case 'unclosedString':
        return ui.tipUnclosedString;
      case 'commentsNotAllowed':
        return ui.tipCommentsNotAllowed;
      case 'jsKeyword':
        return ui.tipJsKeyword;
      case 'unescapedControlChar':
        return ui.tipUnescapedControlChar;
      case 'invalidEscape':
        return ui.tipInvalidEscape;
      case 'unexpectedEnd':
        return ui.tipUnexpectedEnd;
      case 'generic':
      default:
        return ui.tipGeneric;
    }
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size > MAX_INPUT_BYTES * 2) {
      setUploadError(ui.errorFileTooLarge);
      return;
    }

    try {
      const content = await file.text();
      if (utf8ByteLength(content) > MAX_INPUT_BYTES) {
        setUploadError(ui.errorTooLarge);
        return;
      }
      setUploadError(null);
      setInput(content);
    } catch {
      setUploadError(ui.errorFileRead);
    }
  };

  const handleLoadSample = () => {
    setUploadError(null);
    setInput(SAMPLE_JSON);
    if (mode === 'unescape' || mode === 'ndjson') {
      setMode('minify');
    }
  };

  const handleLoadEscaped = () => {
    setUploadError(null);
    setInput(SAMPLE_ESCAPED);
    setMode('unescape');
  };

  const handleSwapOutput = () => {
    if (!result.ok || !result.output) return;
    setUploadError(null);
    setInput(result.output);
  };

  const stats = result.ok
    ? result.stats
    : {
        inputBytes: utf8ByteLength(input),
        outputBytes: 0,
        deltaBytes: 0,
        savedFraction: 0,
        depth: 0,
        keyCount: 0,
      };

  const deltaPercentText = result.ok
    ? formatNumber(
        lang,
        stats.inputBytes > 0 ? (stats.outputBytes - stats.inputBytes) / stats.inputBytes : 0,
        {
          style: 'percent',
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
          signDisplay: 'exceptZero',
        },
      )
    : '—';

  const deltaHintText = !result.ok
    ? ui.statDelta
    : stats.deltaBytes > 0
      ? formatTemplate(ui.deltaSaved, { bytes: formatNumber(lang, stats.deltaBytes) })
      : stats.deltaBytes < 0
        ? formatTemplate(ui.deltaAdded, { bytes: formatNumber(lang, Math.abs(stats.deltaBytes)) })
        : ui.deltaSame;

  const contextNotes: string[] = [];
  if (result.ok) {
    if (mode === 'escape') {
      contextNotes.push(result.escapeSource === 'json' ? ui.noteEscapedJson : ui.noteEscapedRaw);
    } else if (mode === 'unescape') {
      if (result.alreadyUnescaped) {
        contextNotes.push(ui.noteAlreadyUnescaped);
      } else if (result.resultKind === 'json') {
        contextNotes.push(
          formatTemplate(ui.noteUnwrappedJson, { count: result.unwrapPasses ?? 0 }),
        );
      } else {
        contextNotes.push(
          formatTemplate(ui.noteUnwrappedText, { count: result.unwrapPasses ?? 0 }),
        );
      }
      if (result.assumedOuterQuotes) {
        contextNotes.push(ui.noteAssumedQuotes);
      }
    } else if (mode === 'ndjson') {
      contextNotes.push(formatTemplate(ui.noteNdjsonCount, { count: result.ndjsonCount ?? 0 }));
    }
  }

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="row">
            <h2>{ui.inputHeading}</h2>
            <div className="actions">
              <button type="button" className="btn" onClick={handleLoadSample}>
                {ui.loadSample}
              </button>
              <button type="button" className="btn" onClick={handleLoadEscaped}>
                {ui.loadEscaped}
              </button>
              <button type="button" className="btn" onClick={handleUploadClick}>
                {ui.uploadFile}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setUploadError(null);
                  setInput('');
                }}
              >
                {ui.clearInput}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.ndjson,.jsonl,.txt,application/json,text/plain"
                hidden
                aria-label={ui.uploadFile}
                onChange={handleFileChange}
              />
            </div>
          </div>

          <p className="meta">{ui.privacyNotice}</p>

          <label htmlFor="json-minifier-input">
            {ui.inputLabel}
            <textarea
              id="json-minifier-input"
              dir="ltr"
              rows={13}
              spellCheck={false}
              placeholder={ui.inputPlaceholder}
              value={input}
              onChange={(e) => {
                setUploadError(null);
                setInput(e.target.value);
              }}
            />
          </label>

          {uploadError && (
            <p role="alert" className="meta">
              {uploadError}
            </p>
          )}
        </div>

        <div className="panel stack">
          <h2>{ui.transformsHeading}</h2>
          <label className="check">
            <input
              type="checkbox"
              checked={sortKeys}
              onChange={(e) => setSortKeys(e.target.checked)}
            />
            <span>{ui.sortKeysToggle}</span>
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={removeNulls}
              onChange={(e) => setRemoveNulls(e.target.checked)}
            />
            <span>{ui.removeNullsToggle}</span>
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={removeEmpty}
              onChange={(e) => setRemoveEmpty(e.target.checked)}
            />
            <span>{ui.removeEmptyToggle}</span>
          </label>
        </div>
      </div>

      <div className="panel stack">
        <div className="pair">
          <div className="stat">
            <strong>{formatNumber(lang, stats.inputBytes)}</strong>
            <span>{ui.statInputBytes}</span>
          </div>
          <div className="stat">
            <strong>{result.ok ? formatNumber(lang, stats.outputBytes) : '—'}</strong>
            <span>{ui.statOutputBytes}</span>
          </div>
          <div className="stat">
            <strong dir="ltr">{deltaPercentText}</strong>
            <span>
              {ui.statDelta} · {deltaHintText}
            </span>
          </div>
          <div className="stat">
            <strong dir="ltr">
              {result.ok
                ? `${formatNumber(lang, stats.depth)} / ${formatNumber(lang, stats.keyCount)}`
                : '—'}
            </strong>
            <span>{ui.statDepthKeys}</span>
          </div>
        </div>

        <div className="actions" role="tablist" aria-label={ui.tabsLabel}>
          {tabs.map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={active ? 'btn primary' : 'btn'}
                onClick={() => setMode(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {mode === 'prettify' && (
          <div className="actions" role="group" aria-label={ui.indentLabel}>
            <span className="meta">{ui.indentLabel}:</span>
            {indentOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={indent === opt.id ? 'btn primary' : 'btn'}
                aria-pressed={indent === opt.id}
                onClick={() => setIndent(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {mode === 'escape' && (
          <div className="stack">
            <label className="check">
              <input
                type="checkbox"
                checked={escapeUnicode}
                onChange={(e) => setEscapeUnicode(e.target.checked)}
              />
              <span>{ui.escapeUnicodeToggle}</span>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={omitOuterQuotes}
                onChange={(e) => setOmitOuterQuotes(e.target.checked)}
              />
              <span>{ui.omitOuterQuotesToggle}</span>
            </label>
          </div>
        )}

        {mode === 'unescape' && (
          <div className="stack">
            <label className="check">
              <input
                type="checkbox"
                checked={autoPrettifyUnescape}
                onChange={(e) => setAutoPrettifyUnescape(e.target.checked)}
              />
              <span>{ui.autoPrettifyToggle}</span>
            </label>
            {autoPrettifyUnescape && (
              <div className="actions" role="group" aria-label={ui.indentLabel}>
                <span className="meta">{ui.indentLabel}:</span>
                {indentOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={indent === opt.id ? 'btn primary' : 'btn'}
                    aria-pressed={indent === opt.id}
                    onClick={() => setIndent(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {mode === 'ndjson' && (
          <div className="stack">
            <div className="actions" role="group" aria-label={ui.ndjsonDirectionLabel}>
              <button
                type="button"
                className={ndjsonDirection === 'to-ndjson' ? 'btn primary' : 'btn'}
                aria-pressed={ndjsonDirection === 'to-ndjson'}
                onClick={() => setNdjsonDirection('to-ndjson')}
              >
                {ui.ndjsonToLines}
              </button>
              <button
                type="button"
                className={ndjsonDirection === 'from-ndjson' ? 'btn primary' : 'btn'}
                aria-pressed={ndjsonDirection === 'from-ndjson'}
                onClick={() => setNdjsonDirection('from-ndjson')}
              >
                {ui.ndjsonFromLines}
              </button>
            </div>
            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setUploadError(null);
                  setInput(SAMPLE_ARRAY_JSON);
                  setNdjsonDirection('to-ndjson');
                }}
              >
                {ui.loadArraySample}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setUploadError(null);
                  setInput(SAMPLE_NDJSON);
                  setNdjsonDirection('from-ndjson');
                }}
              >
                {ui.loadNdjsonSample}
              </button>
            </div>
            {ndjsonDirection === 'from-ndjson' && (
              <div className="actions" role="group" aria-label={ui.indentLabel}>
                <span className="meta">{ui.indentLabel}:</span>
                {indentOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={indent === opt.id ? 'btn primary' : 'btn'}
                    aria-pressed={indent === opt.id}
                    onClick={() => setIndent(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="row">
          <h2>{ui.outputHeading}</h2>
          <div className="actions">
            <button
              type="button"
              className="btn"
              disabled={!result.ok || !result.output}
              onClick={handleSwapOutput}
            >
              {ui.swapToInput}
            </button>
          </div>
        </div>

        <div aria-live="polite" className="stack">
          {result.ok ? (
            <>
              {contextNotes.length > 0 && (
                <p className="meta">{contextNotes.join(' · ')}</p>
              )}
              <pre
                className="output"
                dir="ltr"
                style={{ maxHeight: '28rem', overflow: 'auto', margin: 0 }}
              >
                {result.output}
              </pre>
            </>
          ) : result.error === 'empty' ? (
            <p className="meta">{ui.emptyPrompt}</p>
          ) : (
            <div role="alert" className="stack">
              <p>
                <strong>{errorMessage(result.error)}</strong>
              </p>
              {result.detail && (
                <>
                  <p className="meta">
                    {formatTemplate(ui.errorLineColumn, {
                      line: result.detail.line,
                      col: result.detail.column,
                    })}
                  </p>
                  <pre className="output" dir="ltr" style={{ overflow: 'auto', margin: 0 }}>
                    {`${result.detail.snippet}\n${result.detail.caret}`}
                  </pre>
                  <p className="meta">
                    <strong>{ui.tipLabel}:</strong> {tipMessage(result.detail.tip)}
                  </p>
                  <p className="meta" dir="ltr">
                    {result.detail.rawMessage}
                  </p>
                </>
              )}
            </div>
          )}
        </div>

        <div className="actions">
          <Copy common={common} text={result.ok ? result.output : ''} />
          <Download
            common={common}
            text={result.ok ? result.output : ''}
            name={result.ok ? result.fileName : 'output.json'}
            type={result.ok ? result.mimeType : 'application/json'}
          />
        </div>
      </div>
    </div>
  );
}
