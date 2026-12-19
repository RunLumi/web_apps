import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_JSON,
  DEFAULT_OPTIONS,
  PRESET_JSON,
  formatJsonInput,
  generateTypes,
  type GenerateErrorCode,
  type OutputMode,
  type PresetId,
} from './generator';

const PRESET_ROOT_NAMES: Record<PresetId, string> = {
  user: 'UserResponse',
  products: 'Products',
  config: 'AppConfig',
};

function formatLocation(template: string, line?: number, column?: number): string {
  if (line === undefined || column === undefined) return '';
  return template.replace('{line}', String(line)).replace('{col}', String(column));
}

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState(DEFAULT_JSON);
  const [rootName, setRootName] = useState(DEFAULT_OPTIONS.rootName);
  const [mode, setMode] = useState<OutputMode>(DEFAULT_OPTIONS.mode);
  const [exportTypes, setExportTypes] = useState(DEFAULT_OPTIONS.exportTypes);
  const [readonly, setReadonly] = useState(DEFAULT_OPTIONS.readonly);
  const [inlineNested, setInlineNested] = useState(DEFAULT_OPTIONS.inlineNested);
  const [optionalAll, setOptionalAll] = useState(DEFAULT_OPTIONS.optionalAll);
  const [detectIsoDates, setDetectIsoDates] = useState(DEFAULT_OPTIONS.detectIsoDates);

  const result = useMemo(
    () =>
      generateTypes(source, {
        mode,
        rootName,
        exportTypes,
        readonly,
        inlineNested,
        optionalAll,
        detectIsoDates,
      }),
    [source, mode, rootName, exportTypes, readonly, inlineNested, optionalAll, detectIsoDates],
  );

  const errorMessages: Record<Exclude<GenerateErrorCode, 'empty'>, string> = {
    tooLarge: ui.errorTooLarge,
    maxDepth: ui.errorMaxDepth,
    invalidJson: ui.errorInvalidJson,
  };

  const applyPreset = (id: PresetId) => {
    setSource(PRESET_JSON[id]);
    setRootName(PRESET_ROOT_NAMES[id]);
  };

  const handleFormat = () => {
    const formatted = formatJsonInput(source);
    if (formatted.ok) {
      setSource(formatted.code);
    }
  };

  const outputModes: { id: OutputMode; label: string }[] = [
    { id: 'ts-interface', label: ui.modeInterface },
    { id: 'ts-type', label: ui.modeType },
    { id: 'zod', label: ui.modeZod },
  ];

  const presets: { id: PresetId; label: string }[] = [
    { id: 'user', label: ui.presetUser },
    { id: 'products', label: ui.presetProducts },
    { id: 'config', label: ui.presetConfig },
  ];

  const locationText =
    !result.ok && result.error === 'invalidJson'
      ? formatLocation(ui.errorLineColumn, result.line, result.column)
      : '';

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.inputHeading}</h2>
          <div className="actions">
            <button type="button" className="btn" onClick={handleFormat} disabled={!source.trim()}>
              {ui.formatJson}
            </button>
            <button type="button" className="btn" onClick={() => setSource('')}>
              {ui.clear}
            </button>
          </div>
        </div>

        <div className="actions" role="group" aria-label={ui.presetsLabel}>
          {presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="btn"
              onClick={() => applyPreset(preset.id)}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <textarea
          id="json-to-ts-input"
          aria-label={ui.jsonInputAria}
          dir="ltr"
          rows={14}
          spellCheck={false}
          placeholder={ui.inputPlaceholder}
          value={source}
          onChange={(e) => setSource(e.target.value)}
        />

        <div className="pair">
          <label htmlFor="json-to-ts-root">
            {ui.rootNameLabel}
            <input
              id="json-to-ts-root"
              type="text"
              dir="ltr"
              aria-label={ui.rootTypeAria}
              placeholder={ui.rootNamePlaceholder}
              value={rootName}
              onChange={(e) => setRootName(e.target.value)}
            />
          </label>
          <div className="stack">
            <span>{ui.modeLabel}</span>
            <div className="actions" role="group" aria-label={ui.modeLabel}>
              {outputModes.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={mode === item.id ? 'btn primary' : 'btn'}
                  aria-pressed={mode === item.id}
                  onClick={() => setMode(item.id)}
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
              checked={exportTypes}
              onChange={(e) => setExportTypes(e.target.checked)}
            />
            {ui.exportToggle}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={readonly}
              disabled={mode === 'zod'}
              onChange={(e) => setReadonly(e.target.checked)}
            />
            {ui.readonlyToggle}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={inlineNested}
              onChange={(e) => setInlineNested(e.target.checked)}
            />
            {ui.inlineToggle}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={optionalAll}
              onChange={(e) => setOptionalAll(e.target.checked)}
            />
            {ui.optionalAllToggle}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={detectIsoDates}
              onChange={(e) => setDetectIsoDates(e.target.checked)}
            />
            {ui.detectIsoDatesToggle}
          </label>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.outputHeading}</h2>
        <div aria-live="polite" className="stack">
          {result.ok ? (
            <>
              <p className="meta">
                {ui.statTypes}: <strong>{formatNumber(lang, result.stats.typeCount)}</strong> ·{' '}
                {ui.statKeys}: <strong>{formatNumber(lang, result.stats.keyCount)}</strong> ·{' '}
                {ui.statOptional}: <strong>{formatNumber(lang, result.stats.optionalCount)}</strong> ·{' '}
                {ui.statNullable}: <strong>{formatNumber(lang, result.stats.nullableCount)}</strong>
                {detectIsoDates && (
                  <>
                    {' '}
                    · {ui.statIsoDates}:{' '}
                    <strong>{formatNumber(lang, result.stats.isoDateCount)}</strong>
                  </>
                )}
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
            name={result.ok ? result.fileName : 'schema.ts'}
            type="text/plain"
          />
          <Copy common={common} text={result.ok ? result.code : ''} />
        </div>
      </div>
    </div>
  );
}
