import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_JSON,
  DEFAULT_OPTIONS,
  formatJsonInput,
  generateCode,
  type CodegenErrorCode,
  type TargetLang,
} from './codegen';

function formatLocation(template: string, line?: number, column?: number): string {
  if (line === undefined || column === undefined) return '';
  return template.replace('{line}', String(line)).replace('{col}', String(column));
}

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState(DEFAULT_JSON);
  const [rootName, setRootName] = useState(DEFAULT_OPTIONS.rootName);
  const [target, setTarget] = useState<TargetLang>(DEFAULT_OPTIONS.target);
  const [omitEmpty, setOmitEmpty] = useState(DEFAULT_OPTIONS.omitEmpty);
  const [pubFields, setPubFields] = useState(DEFAULT_OPTIONS.pubFields);
  const [inlineNested, setInlineNested] = useState(DEFAULT_OPTIONS.inlineNested);
  const [useAny, setUseAny] = useState(DEFAULT_OPTIONS.useAny);

  const result = useMemo(
    () =>
      generateCode(source, {
        target,
        rootName,
        omitEmpty,
        pubFields,
        inlineNested,
        useAny,
      }),
    [source, target, rootName, omitEmpty, pubFields, inlineNested, useAny],
  );

  const errorMessages: Record<Exclude<CodegenErrorCode, 'empty'>, string> = {
    tooLarge: ui.errorTooLarge,
    maxDepth: ui.errorMaxDepth,
    invalidJson: ui.errorInvalidJson,
  };

  const handleFormat = () => {
    const formatted = formatJsonInput(source);
    if (formatted.ok) {
      setSource(formatted.code);
    }
  };

  const handleLoadSample = () => {
    setSource(DEFAULT_JSON);
    setRootName(DEFAULT_OPTIONS.rootName);
  };

  const targets: { id: TargetLang; label: string }[] = [
    { id: 'go', label: ui.targetGo },
    { id: 'rust', label: ui.targetRust },
  ];

  const locationText =
    !result.ok && result.error === 'invalidJson'
      ? formatLocation(ui.errorLineColumn, result.line, result.column)
      : '';

  const fallbackFileName = target === 'go' ? 'schema.go' : 'schema.rs';

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.inputHeading}</h2>
          <div className="actions">
            <button type="button" className="btn" onClick={handleFormat} disabled={!source.trim()}>
              {ui.formatJson}
            </button>
            <button type="button" className="btn" onClick={handleLoadSample}>
              {ui.loadSample}
            </button>
            <button type="button" className="btn" onClick={() => setSource('')}>
              {ui.clear}
            </button>
          </div>
        </div>

        <textarea
          id="json-to-go-rust-input"
          aria-label={ui.jsonInputAria}
          dir="ltr"
          rows={15}
          spellCheck={false}
          placeholder={ui.inputPlaceholder}
          value={source}
          onChange={(e) => setSource(e.target.value)}
        />

        <div className="pair">
          <label htmlFor="json-to-go-rust-root">
            {ui.rootNameLabel}
            <input
              id="json-to-go-rust-root"
              type="text"
              dir="ltr"
              aria-label={ui.rootNameAria}
              placeholder={ui.rootNamePlaceholder}
              value={rootName}
              onChange={(e) => setRootName(e.target.value)}
            />
          </label>
          <div className="stack">
            <span>{ui.targetLabel}</span>
            <div className="actions" role="tablist" aria-label={ui.targetLabel}>
              {targets.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  className={target === item.id ? 'btn primary' : 'btn'}
                  aria-selected={target === item.id}
                  onClick={() => setTarget(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="stack">
          <h2>{ui.optionsHeading}</h2>
          <label className="check">
            <input
              type="checkbox"
              checked={omitEmpty}
              disabled={target !== 'go'}
              onChange={(e) => setOmitEmpty(e.target.checked)}
            />
            {ui.omitEmptyToggle}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={inlineNested}
              disabled={target !== 'go'}
              onChange={(e) => setInlineNested(e.target.checked)}
            />
            {ui.inlineToggle}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={useAny}
              disabled={target !== 'go'}
              onChange={(e) => setUseAny(e.target.checked)}
            />
            {ui.useAnyToggle}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={pubFields}
              disabled={target !== 'rust'}
              onChange={(e) => setPubFields(e.target.checked)}
            />
            {ui.pubFieldsToggle}
          </label>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.outputHeading}</h2>
        <div aria-live="polite" className="stack">
          {result.ok ? (
            <>
              <p className="meta">
                {ui.statStructs}: <strong>{formatNumber(lang, result.stats.structCount)}</strong> ·{' '}
                {ui.statFields}: <strong>{formatNumber(lang, result.stats.fieldCount)}</strong> ·{' '}
                {ui.statNullable}: <strong>{formatNumber(lang, result.stats.nullableCount)}</strong>{' '}
                · {ui.statOptional}:{' '}
                <strong>{formatNumber(lang, result.stats.optionalCount)}</strong>
              </p>
              <pre className="output" dir="ltr">
                {result.code}
              </pre>
            </>
          ) : result.error === 'empty' ? (
            <p className="meta">{ui.emptyPrompt}</p>
          ) : (
            <div role="alert" className="stack">
              <p>{errorMessages[result.error]}</p>
              {locationText && <p className="meta">{locationText}</p>}
              {result.detail && (
                <code className="output" dir="ltr">
                  {result.detail}
                </code>
              )}
            </div>
          )}
        </div>
        <div className="actions">
          <Download
            common={common}
            text={result.ok ? result.code : ''}
            name={result.ok ? result.fileName : fallbackFileName}
            type="text/plain"
          />
          <Copy common={common} text={result.ok ? result.code : ''} />
        </div>
      </div>
    </div>
  );
}
