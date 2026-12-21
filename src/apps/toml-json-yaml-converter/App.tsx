import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCheck,
  IconInfoCircle,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  MAX_INPUT_BYTES,
  PRESET_CONFIGS,
  convert,
  type IndentOption,
  type Mode,
  type PresetId,
  type TomlParseError,
  type TomlStyle,
  type TomlWarning,
  type TypeCounts,
  type YamlQuoteStyle,
} from './toml';

type TypeSegment = {
  key: keyof TypeCounts;
  labelKey: string;
  color: string;
  count: number;
};

const TYPE_SEGMENT_DEFS: ReadonlyArray<{
  key: keyof TypeCounts;
  labelKey: string;
  color: string;
}> = [
  { key: 'string', labelKey: 'typeString', color: '#2563eb' },
  { key: 'number', labelKey: 'typeNumber', color: '#0891b2' },
  { key: 'boolean', labelKey: 'typeBoolean', color: '#7c3aed' },
  { key: 'date', labelKey: 'typeDate', color: '#db2777' },
  { key: 'array', labelKey: 'typeArray', color: '#d97706' },
  { key: 'table', labelKey: 'typeTable', color: '#059669' },
  { key: 'null', labelKey: 'typeNull', color: '#64748b' },
];

function fillTemplate(template: string, values: Record<string, string>): string {
  let out = template;
  for (const [k, v] of Object.entries(values)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out;
}

function getErrorText(error: TomlParseError, ui: Record<string, string>): string {
  switch (error.code) {
    case 'limit':
      return ui.errorLimit;
    case 'unterminated-string':
      return fillTemplate(ui.errorUnterminatedString, { detail: error.message });
    case 'unterminated-array':
      return fillTemplate(ui.errorUnterminatedArray, { detail: error.message });
    case 'unterminated-inline-table':
      return fillTemplate(ui.errorUnterminatedInlineTable, { detail: error.message });
    case 'invalid-key':
      return fillTemplate(ui.errorInvalidKey, { detail: error.message });
    case 'invalid-table':
      return fillTemplate(ui.errorInvalidTable, { detail: error.message });
    case 'duplicate-key':
      return fillTemplate(ui.errorDuplicateKey, { detail: error.message });
    case 'redefine-table':
      return fillTemplate(ui.errorRedefineTable, { detail: error.message });
    case 'inline-table-mutate':
      return fillTemplate(ui.errorInlineTableMutate, { detail: error.message });
    case 'invalid-number':
      return fillTemplate(ui.errorInvalidNumber, { detail: error.message });
    case 'invalid-date':
      return fillTemplate(ui.errorInvalidDate, { detail: error.message });
    case 'invalid-escape':
      return fillTemplate(ui.errorInvalidEscape, { detail: error.message });
    case 'missing-equals':
      return fillTemplate(ui.errorMissingEquals, { detail: error.message });
    case 'missing-bracket':
      return fillTemplate(ui.errorMissingBracket, { detail: error.message });
    case 'max-depth':
      return ui.errorMaxDepth;
    case 'invalid-json':
      return fillTemplate(ui.errorInvalidJson, { detail: error.message });
    case 'root-not-object':
      return ui.errorRootNotObject;
    case 'syntax':
    default:
      return fillTemplate(ui.errorSyntax, { detail: error.message });
  }
}

function getWarningLabel(code: TomlWarning['code'], ui: Record<string, string>): string {
  switch (code) {
    case 'non-finite-float':
      return ui.warnNonFinite;
    case 'json-null-omitted':
      return ui.warnJsonNull;
    case 'comments-stripped':
      return ui.warnCommentsStripped;
    default:
      return code;
  }
}

function getWarningDesc(warning: TomlWarning, ui: Record<string, string>): string {
  switch (warning.code) {
    case 'non-finite-float':
      return fillTemplate(ui.warnNonFiniteDesc, { detail: warning.detail });
    case 'json-null-omitted':
      return fillTemplate(ui.warnJsonNullDesc, { detail: warning.detail });
    case 'comments-stripped':
      return fillTemplate(ui.warnCommentsStrippedDesc, { detail: warning.detail });
    default:
      return warning.detail;
  }
}

function formatByteDelta(lang: AppProps['lang'], delta: number, ratio: number): string {
  const sign = delta > 0 ? '+' : '';
  return `${sign}${formatNumber(lang, delta)} B (${sign}${formatPercent(lang, ratio)})`;
}

function StructureBar({
  counts,
  lang,
  ui,
}: {
  counts: TypeCounts;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const segments: TypeSegment[] = TYPE_SEGMENT_DEFS.map((def) => ({
    ...def,
    count: counts[def.key],
  }));
  const total = segments.reduce((sum, seg) => sum + seg.count, 0);
  if (total === 0) return null;

  const barWidth = 360;
  let offset = 0;

  return (
    <div className="stack">
      <div className="row">
        <strong>{ui.typeMixHeading}</strong>
        <span className="meta">{formatNumber(lang, total)}</span>
      </div>
      <svg
        role="img"
        aria-label={ui.typeMixAria}
        viewBox={`0 0 ${barWidth} 16`}
        width="100%"
        height="16"
        preserveAspectRatio="none"
        style={{
          display: 'block',
          width: '100%',
          height: '14px',
          borderRadius: '999px',
          overflow: 'hidden',
          border: '1px solid var(--line)',
        }}
      >
        {segments.map((seg) => {
          if (seg.count <= 0) return null;
          const width = (seg.count / total) * barWidth;
          const x = offset;
          offset += width;
          return <rect key={seg.key} x={x} y={0} width={width} height={16} fill={seg.color} />;
        })}
      </svg>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.45rem 0.9rem',
          fontSize: '0.82rem',
        }}
      >
        {segments.map((seg) => {
          if (seg.count <= 0) return null;
          const fraction = seg.count / total;
          return (
            <span
              key={seg.key}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <span
                aria-hidden="true"
                style={{
                  display: 'inline-block',
                  width: '10px',
                  height: '10px',
                  borderRadius: '2px',
                  backgroundColor: seg.color,
                  flexShrink: 0,
                }}
              />
              <span>{ui[seg.labelKey]}</span>
              <strong dir="ltr">
                {formatNumber(lang, seg.count)} ({formatPercent(lang, fraction)})
              </strong>
            </span>
          );
        })}
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<Mode>('toml-to-json');
  const [input, setInput] = useState<string>(PRESET_CONFIGS.cargo);
  const [activePreset, setActivePreset] = useState<PresetId | ''>('cargo');

  const [indent, setIndent] = useState<IndentOption>(2);
  const [minifyJson, setMinifyJson] = useState<boolean>(false);
  const [sortKeys, setSortKeys] = useState<boolean>(false);
  const [tomlStyle, setTomlStyle] = useState<TomlStyle>('tables');
  const [yamlQuoteStyle, setYamlQuoteStyle] = useState<YamlQuoteStyle>('auto');

  const [uploadedName, setUploadedName] = useState<string>('');
  const [fileError, setFileError] = useState<'' | 'limit' | 'read'>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const result = useMemo(
    () =>
      convert(input, {
        mode,
        indent,
        minifyJson,
        sortKeys,
        tomlStyle,
        yamlQuoteStyle,
      }),
    [input, mode, indent, minifyJson, sortKeys, tomlStyle, yamlQuoteStyle],
  );

  const handleLoadPreset = (presetId: PresetId) => {
    if (mode === 'json-to-toml') {
      setMode('toml-to-json');
    }
    setInput(PRESET_CONFIGS[presetId]);
    setActivePreset(presetId);
    setUploadedName('');
    setFileError('');
  };

  const handleSwap = () => {
    if (!result.ok || !result.output) return;
    if (mode === 'toml-to-json') {
      setInput(result.output);
      setMode('json-to-toml');
    } else if (mode === 'json-to-toml') {
      setInput(result.output);
      setMode('toml-to-json');
    } else {
      return;
    }
    setActivePreset('');
    setUploadedName('');
    setFileError('');
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError('');
    if (file.size > MAX_INPUT_BYTES) {
      setFileError('limit');
      setUploadedName(file.name);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setInput(content);
      setUploadedName(file.name);
      setActivePreset('');
      if (file.name.toLowerCase().endsWith('.json')) {
        setMode('json-to-toml');
      } else if (mode === 'json-to-toml') {
        setMode('toml-to-json');
      }
    };
    reader.onerror = () => {
      setFileError('read');
      setUploadedName('');
    };
    reader.readAsText(file, 'utf-8');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClear = () => {
    setInput('');
    setActivePreset('');
    setUploadedName('');
    setFileError('');
  };

  const outputText = result.ok ? result.output : '';
  const outputFilename =
    mode === 'toml-to-json'
      ? 'converted.json'
      : mode === 'toml-to-yaml'
        ? 'converted.yaml'
        : 'converted.toml';
  const outputMime =
    mode === 'toml-to-json'
      ? 'application/json'
      : mode === 'toml-to-yaml'
        ? 'application/x-yaml'
        : 'application/toml';
  const outputHeading =
    mode === 'toml-to-json'
      ? ui.outputJsonHeading
      : mode === 'toml-to-yaml'
        ? ui.outputYamlHeading
        : ui.outputTomlHeading;
  const warnings = result.warnings;
  const hasContent = input.trim().length > 0;
  const canSwap = result.ok && Boolean(result.output) && mode !== 'toml-to-yaml';

  return (
    <div className="split">
      <div className="stack">
        <div className="actions" role="tablist" aria-label={ui.modeLabel}>
          <button
            type="button"
            role="tab"
            className={mode === 'toml-to-json' ? 'btn primary' : 'btn'}
            aria-selected={mode === 'toml-to-json'}
            onClick={() => setMode('toml-to-json')}
          >
            {ui.modeTomlToJson}
          </button>
          <button
            type="button"
            role="tab"
            className={mode === 'toml-to-yaml' ? 'btn primary' : 'btn'}
            aria-selected={mode === 'toml-to-yaml'}
            onClick={() => setMode('toml-to-yaml')}
          >
            {ui.modeTomlToYaml}
          </button>
          <button
            type="button"
            role="tab"
            className={mode === 'json-to-toml' ? 'btn primary' : 'btn'}
            aria-selected={mode === 'json-to-toml'}
            onClick={() => setMode('json-to-toml')}
          >
            {ui.modeJsonToToml}
          </button>
          <button type="button" className="btn" disabled={!canSwap} onClick={handleSwap}>
            <IconArrowsExchange size={18} aria-hidden />
            {ui.swapOutput}
          </button>
        </div>

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            {(['cargo', 'pyproject', 'hugo', 'wrangler'] as PresetId[]).map((id) => {
              const label =
                id === 'cargo'
                  ? ui.presetCargo
                  : id === 'pyproject'
                    ? ui.presetPyproject
                    : id === 'hugo'
                      ? ui.presetHugo
                      : ui.presetWrangler;
              return (
                <button
                  key={id}
                  type="button"
                  className={activePreset === id && mode !== 'json-to-toml' ? 'btn primary' : 'btn'}
                  onClick={() => handleLoadPreset(id)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="stack">
          <div className="row">
            <label htmlFor="toml-converter-input">
              {mode === 'json-to-toml' ? ui.jsonInputLabel : ui.tomlInputLabel}
            </label>
            <div className="actions">
              <input
                ref={fileInputRef}
                type="file"
                accept=".toml,.json,application/toml,application/json,text/plain"
                onChange={handleFileChange}
                style={{
                  position: 'absolute',
                  width: '1px',
                  height: '1px',
                  overflow: 'hidden',
                  clip: 'rect(0 0 0 0)',
                  whiteSpace: 'nowrap',
                }}
              />
              <button
                type="button"
                className="btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={17} aria-hidden />
                {ui.uploadFile}
              </button>
              <button type="button" className="btn" disabled={!input} onClick={handleClear}>
                <IconTrash size={17} aria-hidden />
                {ui.clearInput}
              </button>
            </div>
          </div>

          <textarea
            id="toml-converter-input"
            dir="ltr"
            rows={15}
            spellCheck={false}
            placeholder={mode === 'json-to-toml' ? ui.jsonPlaceholder : ui.tomlPlaceholder}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setActivePreset('');
            }}
          />

          <p className="meta">{ui.fileLimitNote}</p>
          {uploadedName && !fileError && (
            <p className="meta">
              {ui.uploadedFileLabel}: <strong dir="ltr">{uploadedName}</strong>
            </p>
          )}
          {fileError === 'limit' && <p role="alert">{ui.errorFileLimit}</p>}
          {fileError === 'read' && <p role="alert">{ui.errorFileRead}</p>}
        </div>

        <div className="panel stack">
          <div className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
            <IconAdjustments size={18} aria-hidden />
            <strong>{ui.optionsHeading}</strong>
          </div>

          <div className="pair">
            <label>
              {ui.indentLabel}
              <select
                value={String(indent)}
                onChange={(e) => setIndent(Number(e.target.value) as IndentOption)}
              >
                <option value="2">{ui.indent2}</option>
                <option value="4">{ui.indent4}</option>
              </select>
            </label>

            {mode === 'toml-to-yaml' && (
              <label>
                {ui.yamlQuoteLabel}
                <select
                  value={yamlQuoteStyle}
                  onChange={(e) => setYamlQuoteStyle(e.target.value as YamlQuoteStyle)}
                >
                  <option value="auto">{ui.yamlQuoteAuto}</option>
                  <option value="single">{ui.yamlQuoteSingle}</option>
                  <option value="double">{ui.yamlQuoteDouble}</option>
                </select>
              </label>
            )}

            {mode === 'json-to-toml' && (
              <label>
                {ui.tomlStyleLabel}
                <select
                  value={tomlStyle}
                  onChange={(e) => setTomlStyle(e.target.value as TomlStyle)}
                >
                  <option value="tables">{ui.tomlStyleTables}</option>
                  <option value="dotted">{ui.tomlStyleDotted}</option>
                </select>
              </label>
            )}

            {mode === 'toml-to-json' && (
              <label className="check" style={{ alignSelf: 'end', paddingBottom: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={minifyJson}
                  onChange={(e) => setMinifyJson(e.target.checked)}
                />
                {ui.minifyJsonLabel}
              </label>
            )}
          </div>

          <div className="stack">
            <label className="check">
              <input
                type="checkbox"
                checked={sortKeys}
                onChange={(e) => setSortKeys(e.target.checked)}
              />
              {ui.sortKeysLabel}
            </label>

            {mode !== 'json-to-toml' && <p className="meta">{ui.stripCommentsNote}</p>}
          </div>
        </div>

        <p className="meta">{ui.privacyNote}</p>
      </div>

      <div className="panel stack" aria-live="polite">
        <div className="pair">
          <div className="stat">
            <span>{ui.statKeys}</span>
            <strong>{result.ok && hasContent ? formatNumber(lang, result.stats.keys) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statTables}</span>
            <strong>
              {result.ok && hasContent ? formatNumber(lang, result.stats.tables) : '—'}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statArrayItems}</span>
            <strong>
              {result.ok && hasContent ? formatNumber(lang, result.stats.arrayItems) : '—'}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statDepth}</span>
            <strong>
              {result.ok && hasContent ? formatNumber(lang, result.stats.maxDepth) : '—'}
            </strong>
          </div>
        </div>

        {result.ok && hasContent && (
          <div className="stat">
            <span>{ui.statSizeDelta}</span>
            <strong dir="ltr">
              {formatByteDelta(lang, result.stats.byteDelta, result.stats.byteDeltaRatio)}
            </strong>
            <span className="meta" dir="ltr">
              {fillTemplate(ui.statBytesDetail, {
                input: formatNumber(lang, result.stats.inputBytes),
                output: formatNumber(lang, result.stats.outputBytes),
              })}
              {result.stats.comments > 0
                ? ' · ' +
                  fillTemplate(ui.statComments, {
                    count: formatNumber(lang, result.stats.comments),
                  })
                : ''}
            </span>
          </div>
        )}

        {result.ok && hasContent && (
          <StructureBar counts={result.stats.typeCounts} lang={lang} ui={ui} />
        )}

        <div className="stack">
          <div className="row">
            <h2>{outputHeading}</h2>
          </div>

          {!result.ok ? (
            <div className="stack" role="alert">
              <div className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                <IconAlertTriangle size={18} aria-hidden />
                <strong>
                  {ui.errorHeading} —{' '}
                  {fillTemplate(ui.errorLocation, {
                    line: formatNumber(lang, result.error.line),
                    col: formatNumber(lang, result.error.col),
                  })}
                </strong>
              </div>
              <p>{getErrorText(result.error, ui)}</p>
              {result.error.snippet && (
                <pre dir="ltr" style={{ overflowX: 'auto' }}>
                  {result.error.snippet}
                </pre>
              )}
            </div>
          ) : !hasContent ? (
            <p className="meta">{ui.emptyOutputPrompt}</p>
          ) : (
            <pre dir="ltr" className="output" style={{ overflowX: 'auto', maxHeight: '420px' }}>
              {outputText}
            </pre>
          )}

          <div className="actions">
            <Copy common={common} text={outputText} />
            <Download common={common} text={outputText} name={outputFilename} type={outputMime} />
          </div>
        </div>

        <div className="stack">
          <div className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
            {warnings.length > 0 ? (
              <IconAlertTriangle size={18} aria-hidden />
            ) : (
              <IconCheck size={18} aria-hidden />
            )}
            <h3>{ui.warningsHeading}</h3>
          </div>

          {warnings.length === 0 ? (
            <p className="meta">{ui.allClearNote}</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{ui.tableLocation}</th>
                    <th scope="col">{ui.tableCheck}</th>
                    <th scope="col">{ui.tableDetail}</th>
                  </tr>
                </thead>
                <tbody>
                  {warnings.map((w, i) => (
                    <tr key={`${w.code}-${w.line}-${w.col}-${i}`}>
                      <td>
                        <code dir="ltr">
                          {formatNumber(lang, w.line)}:{formatNumber(lang, w.col)}
                        </code>
                      </td>
                      <td>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                          }}
                        >
                          {w.code === 'comments-stripped' ? (
                            <IconInfoCircle size={15} aria-hidden />
                          ) : (
                            <IconAlertTriangle size={15} aria-hidden />
                          )}
                          <strong>{getWarningLabel(w.code, ui)}</strong>
                        </span>
                      </td>
                      <td>{getWarningDesc(w, ui)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
