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
  PRESET_YAML,
  convert,
  type Direction,
  type IndentOption,
  type PresetId,
  type QuoteStyle,
  type TypeCounts,
  type YamlParseError,
  type YamlWarning,
} from './yaml';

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
  { key: 'null', labelKey: 'typeNull', color: '#64748b' },
  { key: 'array', labelKey: 'typeArray', color: '#d97706' },
  { key: 'object', labelKey: 'typeObject', color: '#059669' },
];

function fillTemplate(template: string, values: Record<string, string>): string {
  let out = template;
  for (const [k, v] of Object.entries(values)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out;
}

function getErrorText(error: YamlParseError, ui: Record<string, string>): string {
  switch (error.code) {
    case 'limit':
      return ui.errorLimit;
    case 'syntax':
      return fillTemplate(ui.errorSyntax, { detail: error.message });
    case 'unexpected-indent':
      return fillTemplate(ui.errorUnexpectedIndent, { detail: error.message });
    case 'unterminated-quote':
      return fillTemplate(ui.errorUnterminatedQuote, { detail: error.message });
    case 'unterminated-flow':
      return fillTemplate(ui.errorUnterminatedFlow, { detail: error.message });
    case 'unknown-alias':
      return fillTemplate(ui.errorUnknownAlias, { detail: error.message });
    case 'invalid-anchor':
      return fillTemplate(ui.errorInvalidAnchor, { detail: error.message });
    case 'max-depth':
      return ui.errorMaxDepth;
    case 'alias-limit':
      return ui.errorAliasLimit;
    case 'invalid-json':
      return fillTemplate(ui.errorInvalidJson, { detail: error.message });
    case 'invalid-escape':
      return fillTemplate(ui.errorInvalidEscape, { detail: error.message });
    default:
      return fillTemplate(ui.errorSyntax, { detail: error.message });
  }
}

function getWarningLabel(code: YamlWarning['code'], ui: Record<string, string>): string {
  switch (code) {
    case 'tab-indent':
      return ui.warnTabIndent;
    case 'duplicate-key':
      return ui.warnDuplicateKey;
    case 'norway-gotcha':
      return ui.warnNorway;
    case 'numeric-string':
      return ui.warnNumericString;
    case 'multi-doc':
      return ui.warnMultiDoc;
    default:
      return code;
  }
}

function getWarningDesc(warning: YamlWarning, ui: Record<string, string>): string {
  switch (warning.code) {
    case 'tab-indent':
      return ui.warnTabIndentDesc;
    case 'duplicate-key':
      return fillTemplate(ui.warnDuplicateKeyDesc, { detail: warning.detail });
    case 'norway-gotcha':
      return fillTemplate(ui.warnNorwayDesc, { detail: warning.detail });
    case 'numeric-string':
      return fillTemplate(ui.warnNumericStringDesc, { detail: warning.detail });
    case 'multi-doc':
      return fillTemplate(ui.warnMultiDocDesc, { detail: warning.detail });
    default:
      return warning.detail;
  }
}

function formatByteDelta(lang: AppProps['lang'], delta: number, ratio: number): string {
  const sign = delta > 0 ? '+' : '';
  return `${sign}${formatNumber(lang, delta)} B (${sign}${formatPercent(lang, ratio)})`;
}

function TypeMixBar({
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
          const pct = seg.count / total;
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
                {formatNumber(lang, seg.count)} ({formatPercent(lang, pct)})
              </strong>
            </span>
          );
        })}
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [direction, setDirection] = useState<Direction>('yaml-to-json');
  const [input, setInput] = useState<string>(PRESET_YAML.docker);
  const [activePreset, setActivePreset] = useState<PresetId | ''>('docker');

  const [indent, setIndent] = useState<IndentOption>(2);
  const [quoteStyle, setQuoteStyle] = useState<QuoteStyle>('auto');
  const [flowThreshold, setFlowThreshold] = useState<number>(3);
  const [sortKeys, setSortKeys] = useState<boolean>(false);
  const [minifyJson, setMinifyJson] = useState<boolean>(false);
  const [stripComments, setStripComments] = useState<boolean>(false);
  const [docStartMarker, setDocStartMarker] = useState<boolean>(false);

  const [uploadedName, setUploadedName] = useState<string>('');
  const [fileError, setFileError] = useState<'' | 'limit' | 'read'>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const result = useMemo(
    () =>
      convert(input, {
        direction,
        indent,
        quoteStyle,
        flowThreshold,
        sortKeys,
        minifyJson,
        stripComments,
        docStartMarker,
      }),
    [direction, input, indent, quoteStyle, flowThreshold, sortKeys, minifyJson, stripComments, docStartMarker],
  );

  const handleLoadPreset = (presetId: PresetId) => {
    setDirection('yaml-to-json');
    setInput(PRESET_YAML[presetId]);
    setActivePreset(presetId);
    setUploadedName('');
    setFileError('');
  };

  const handleSwap = () => {
    if (!result.ok || !result.output) return;
    const nextDir: Direction = direction === 'yaml-to-json' ? 'json-to-yaml' : 'yaml-to-json';
    setInput(result.output);
    setDirection(nextDir);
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
        setDirection('json-to-yaml');
      } else {
        setDirection('yaml-to-json');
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
  const outputFilename = direction === 'yaml-to-json' ? 'converted.json' : 'converted.yaml';
  const outputMime = direction === 'yaml-to-json' ? 'application/json' : 'application/x-yaml';
  const warnings = result.warnings;
  const hasContent = input.trim().length > 0;
  const canSwap = result.ok && Boolean(result.output);

  return (
    <div className="split">
      <div className="stack">
        <div className="actions" role="tablist" aria-label={ui.directionLabel}>
          <button
            type="button"
            role="tab"
            className={direction === 'yaml-to-json' ? 'btn primary' : 'btn'}
            aria-selected={direction === 'yaml-to-json'}
            onClick={() => setDirection('yaml-to-json')}
          >
            {ui.dirYamlToJson}
          </button>
          <button
            type="button"
            role="tab"
            className={direction === 'json-to-yaml' ? 'btn primary' : 'btn'}
            aria-selected={direction === 'json-to-yaml'}
            onClick={() => setDirection('json-to-yaml')}
          >
            {ui.dirJsonToYaml}
          </button>
          <button type="button" className="btn" disabled={!canSwap} onClick={handleSwap}>
            <IconArrowsExchange size={18} aria-hidden />
            {ui.swapDirection}
          </button>
        </div>

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            {(['k8s', 'gha', 'docker', 'openapi'] as PresetId[]).map((id) => {
              const label =
                id === 'k8s'
                  ? ui.presetK8s
                  : id === 'gha'
                    ? ui.presetGha
                    : id === 'docker'
                      ? ui.presetDocker
                      : ui.presetOpenapi;
              return (
                <button
                  key={id}
                  type="button"
                  className={activePreset === id && direction === 'yaml-to-json' ? 'btn primary' : 'btn'}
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
            <label htmlFor="yaml-json-input">
              {direction === 'yaml-to-json' ? ui.yamlInputLabel : ui.jsonInputLabel}
            </label>
            <div className="actions">
              <input
                ref={fileInputRef}
                type="file"
                accept=".yaml,.yml,.json,text/yaml,application/json,text/plain"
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
            id="yaml-json-input"
            dir="ltr"
            rows={14}
            spellCheck={false}
            placeholder={direction === 'yaml-to-json' ? ui.yamlPlaceholder : ui.jsonPlaceholder}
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
                onChange={(e) => {
                  const raw = e.target.value;
                  setIndent(raw === 'tab' ? 'tab' : (Number(raw) as IndentOption));
                }}
              >
                <option value="2">{ui.indent2}</option>
                <option value="4">{ui.indent4}</option>
                <option value="tab">{ui.indentTab}</option>
              </select>
            </label>

            {direction === 'json-to-yaml' ? (
              <label>
                {ui.quoteStyleLabel}
                <select
                  value={quoteStyle}
                  onChange={(e) => setQuoteStyle(e.target.value as QuoteStyle)}
                >
                  <option value="auto">{ui.quoteAuto}</option>
                  <option value="always-single">{ui.quoteSingle}</option>
                  <option value="always-double">{ui.quoteDouble}</option>
                </select>
              </label>
            ) : (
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

          {direction === 'json-to-yaml' && (
            <div className="pair">
              <label>
                {ui.flowThresholdLabel}
                <select
                  value={String(flowThreshold)}
                  onChange={(e) => setFlowThreshold(Number(e.target.value))}
                >
                  <option value="0">{ui.flowOff}</option>
                  <option value="3">{ui.flowUpTo3}</option>
                  <option value="5">{ui.flowUpTo5}</option>
                  <option value="8">{ui.flowUpTo8}</option>
                </select>
              </label>
            </div>
          )}

          <div className="stack">
            <label className="check">
              <input
                type="checkbox"
                checked={sortKeys}
                onChange={(e) => setSortKeys(e.target.checked)}
              />
              {ui.sortKeysLabel}
            </label>

            {direction === 'yaml-to-json' ? (
              <label className="check">
                <input
                  type="checkbox"
                  checked={stripComments}
                  onChange={(e) => setStripComments(e.target.checked)}
                />
                {ui.stripCommentsLabel}
              </label>
            ) : (
              <label className="check">
                <input
                  type="checkbox"
                  checked={docStartMarker}
                  onChange={(e) => setDocStartMarker(e.target.checked)}
                />
                {ui.docStartMarkerLabel}
              </label>
            )}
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
            <span>{ui.statDepth}</span>
            <strong>
              {result.ok && hasContent ? formatNumber(lang, result.stats.maxDepth) : '—'}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statArrayItems}</span>
            <strong>
              {result.ok && hasContent ? formatNumber(lang, result.stats.arrayItems) : '—'}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statWarnings}</span>
            <strong>{formatNumber(lang, warnings.length)}</strong>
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
              {result.isMultiDoc
                ? ' · ' +
                  fillTemplate(ui.statMultiDoc, {
                    count: formatNumber(lang, result.documentCount),
                  })
                : ''}
              {result.commentCount > 0
                ? ' · ' +
                  fillTemplate(ui.statComments, {
                    count: formatNumber(lang, result.commentCount),
                  })
                : ''}
            </span>
          </div>
        )}

        {result.ok && hasContent && (
          <TypeMixBar counts={result.stats.typeCounts} lang={lang} ui={ui} />
        )}

        <div className="stack">
          <div className="row">
            <h2>{direction === 'yaml-to-json' ? ui.outputJsonHeading : ui.outputYamlHeading}</h2>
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
                          {w.code === 'multi-doc' ? (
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
