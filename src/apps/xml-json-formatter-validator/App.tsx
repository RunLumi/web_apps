import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCheck,
  IconCode,
  IconFileCode,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_JSON_SAMPLE,
  MAX_FILE_BYTES,
  XML_PRESETS,
  formatXml,
  jsonToXml,
  xmlToJson,
  type XmlError,
  type XmlErrorCode,
  type XmlPresetId,
  type XmlStats,
} from './xml';

type Mode = 'xml-to-json' | 'json-to-xml' | 'format-xml';
type PrefixChoice = '@' | '_' | '';
type IndentChoice = 0 | 2 | 4;
type FormatStyle = 'pretty' | 'minify';

const CHART_WIDTH = 360;
const CHART_HEIGHT = 24;

const CHART_COLORS = {
  elements: '#2563eb',
  attributes: '#0d9488',
  text: '#7c3aed',
  commentsCdata: '#d97706',
  pi: '#64748b',
} as const;

function getErrorMessage(code: XmlErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'empty':
      return ui.errEmpty;
    case 'size-limit':
      return ui.errSizeLimit;
    case 'depth-limit':
      return ui.errDepthLimit;
    case 'unexpected-eof':
      return ui.errUnexpectedEof;
    case 'invalid-declaration':
      return ui.errInvalidDeclaration;
    case 'invalid-pi':
      return ui.errInvalidPi;
    case 'invalid-comment':
      return ui.errInvalidComment;
    case 'invalid-cdata':
      return ui.errInvalidCdata;
    case 'invalid-doctype':
      return ui.errInvalidDoctype;
    case 'invalid-tag-name':
      return ui.errInvalidTagName;
    case 'mismatched-tag':
      return ui.errMismatchedTag;
    case 'unclosed-tag':
      return ui.errUnclosedTag;
    case 'unexpected-close-tag':
      return ui.errUnexpectedCloseTag;
    case 'multiple-roots':
      return ui.errMultipleRoots;
    case 'missing-root':
      return ui.errMissingRoot;
    case 'content-outside-root':
      return ui.errContentOutsideRoot;
    case 'duplicate-attribute':
      return ui.errDuplicateAttribute;
    case 'unquoted-attribute':
      return ui.errUnquotedAttribute;
    case 'missing-attribute-value':
      return ui.errMissingAttributeValue;
    case 'invalid-attribute-name':
      return ui.errInvalidAttributeName;
    case 'invalid-attribute-value':
      return ui.errInvalidAttributeValue;
    case 'expected-tag-end':
      return ui.errExpectedTagEnd;
    case 'invalid-entity':
      return ui.errInvalidEntity;
    case 'invalid-char':
      return ui.errInvalidChar;
    case 'invalid-json':
      return ui.errInvalidJson;
    case 'invalid-json-root':
      return ui.errInvalidJsonRoot;
    case 'invalid-option-name':
      return ui.errInvalidOptionName;
    default:
      return ui.errInvalidTagName;
  }
}

function formatErrorLocation(
  error: XmlError,
  lang: AppProps['lang'],
  template: string,
): string {
  return template
    .replace('{line}', formatNumber(lang, error.line))
    .replace('{column}', formatNumber(lang, error.column));
}

function formatDeltaLabel(lang: AppProps['lang'], ratio: number): string {
  const pct = formatPercent(lang, Math.abs(ratio));
  if (Math.abs(ratio) < 0.0005) return formatPercent(lang, 0);
  return ratio > 0 ? `+${pct}` : `-${pct}`;
}

function getPresetLabel(id: XmlPresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'soap':
      return ui.presetSoap;
    case 'rss':
      return ui.presetRss;
    case 'maven':
      return ui.presetMaven;
    case 'svg':
      return ui.presetSvg;
    default:
      return ui.presetSoap;
  }
}

interface NodeMixChartProps {
  stats: XmlStats;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}

function NodeMixChart({ stats, lang, ui }: NodeMixChartProps) {
  const commentsCdata = stats.comments + stats.cdataSections;
  const segments = [
    { key: 'elements', label: ui.chartElements, count: stats.elements, color: CHART_COLORS.elements },
    { key: 'attributes', label: ui.chartAttributes, count: stats.attributes, color: CHART_COLORS.attributes },
    { key: 'text', label: ui.chartText, count: stats.textNodes, color: CHART_COLORS.text },
    { key: 'commentsCdata', label: ui.chartCommentsCdata, count: commentsCdata, color: CHART_COLORS.commentsCdata },
    { key: 'pi', label: ui.chartPi, count: stats.processingInstructions, color: CHART_COLORS.pi },
  ];
  const total = segments.reduce((sum, seg) => sum + seg.count, 0);

  if (total === 0) {
    return <p className="meta">{ui.chartEmpty}</p>;
  }

  let cursor = 0;
  return (
    <div className="stack">
      <div className="row">
        <strong>{ui.chartHeading}</strong>
        <span className="meta">{formatNumber(lang, total)}</span>
      </div>
      <svg
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        width="100%"
        height={CHART_HEIGHT}
        role="img"
        aria-label={ui.chartAriaLabel}
        preserveAspectRatio="none"
        style={{ display: 'block', borderRadius: '6px', overflow: 'hidden' }}
      >
        {segments.map((seg) => {
          if (seg.count <= 0) return null;
          const width = (seg.count / total) * CHART_WIDTH;
          const x = cursor;
          cursor += width;
          return (
            <rect
              key={seg.key}
              x={x}
              y={0}
              width={width}
              height={CHART_HEIGHT}
              fill={seg.color}
            />
          );
        })}
      </svg>
      <div className="actions" style={{ gap: '0.75rem', flexWrap: 'wrap' }}>
        {segments
          .filter((seg) => seg.count > 0)
          .map((seg) => (
            <span
              key={seg.key}
              className="meta"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '2px',
                  backgroundColor: seg.color,
                  display: 'inline-block',
                  flexShrink: 0,
                }}
              />
              {seg.label}: {formatNumber(lang, seg.count)} ({formatPercent(lang, seg.count / total)})
            </span>
          ))}
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<Mode>('xml-to-json');
  const [xmlInput, setXmlInput] = useState<string>(XML_PRESETS[0].xml);
  const [jsonInput, setJsonInput] = useState<string>(DEFAULT_JSON_SAMPLE);
  const [loadedFileName, setLoadedFileName] = useState<string>('');
  const [fileError, setFileError] = useState<'' | 'limit' | 'read'>('');

  // XML -> JSON options
  const [attributePrefix, setAttributePrefix] = useState<PrefixChoice>('@');
  const [textKey, setTextKey] = useState<string>('#text');
  const [coercePrimitives, setCoercePrimitives] = useState<boolean>(true);
  const [preserveAttributeOrder, setPreserveAttributeOrder] = useState<boolean>(true);
  const [alwaysArrayRaw, setAlwaysArrayRaw] = useState<string>('');
  const [ignoreComments, setIgnoreComments] = useState<boolean>(true);
  const [stripNamespaces, setStripNamespaces] = useState<boolean>(false);
  const [jsonIndent, setJsonIndent] = useState<IndentChoice>(2);

  // JSON -> XML options
  const [rootName, setRootName] = useState<string>('root');
  const [itemName, setItemName] = useState<string>('item');
  const [includeDeclaration, setIncludeDeclaration] = useState<boolean>(true);
  const [unwrapSingleRoot, setUnwrapSingleRoot] = useState<boolean>(true);
  const [xmlIndent, setXmlIndent] = useState<IndentChoice>(2);

  // Format / Minify options
  const [formatStyle, setFormatStyle] = useState<FormatStyle>('pretty');
  const [prettyIndent, setPrettyIndent] = useState<2 | 4>(2);
  const [removeComments, setRemoveComments] = useState<boolean>(false);
  const [collapseEmptyElements, setCollapseEmptyElements] = useState<boolean>(true);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const alwaysArrayKeys = useMemo(
    () =>
      alwaysArrayRaw
        .split(',')
        .map((k) => k.trim())
        .filter((k) => k.length > 0),
    [alwaysArrayRaw],
  );

  const result = useMemo(() => {
    if (mode === 'xml-to-json') {
      if (!xmlInput.trim()) return null;
      return xmlToJson(xmlInput, {
        attributePrefix,
        textKey: textKey.trim() || '#text',
        coercePrimitives,
        preserveAttributeOrder,
        alwaysArrayKeys,
        ignoreComments,
        stripNamespaces,
        indent: jsonIndent,
      });
    }
    if (mode === 'json-to-xml') {
      if (!jsonInput.trim()) return null;
      return jsonToXml(jsonInput, {
        rootName,
        itemName,
        attributePrefix,
        textKey: textKey.trim() || '#text',
        includeDeclaration,
        unwrapSingleRoot,
        indent: xmlIndent,
      });
    }
    if (!xmlInput.trim()) return null;
    return formatXml(xmlInput, {
      mode: formatStyle,
      indent: prettyIndent,
      removeComments,
      collapseEmptyElements,
    });
  }, [
    mode,
    xmlInput,
    jsonInput,
    attributePrefix,
    textKey,
    coercePrimitives,
    preserveAttributeOrder,
    alwaysArrayKeys,
    ignoreComments,
    stripNamespaces,
    jsonIndent,
    rootName,
    itemName,
    includeDeclaration,
    unwrapSingleRoot,
    xmlIndent,
    formatStyle,
    prettyIndent,
    removeComments,
    collapseEmptyElements,
  ]);

  const activeInput = mode === 'json-to-xml' ? jsonInput : xmlInput;
  const outputText = result && result.ok ? result.output : '';
  const stats = result && result.ok ? result.stats : null;
  const activeError = result && !result.ok ? result.error : null;

  const isJsonOutput = mode === 'xml-to-json';
  const downloadName = isJsonOutput ? 'converted.json' : mode === 'json-to-xml' ? 'converted.xml' : 'formatted.xml';
  const downloadType = isJsonOutput ? 'application/json' : 'application/xml';

  const outputHeading =
    mode === 'xml-to-json'
      ? ui.outputJsonHeading
      : mode === 'json-to-xml'
        ? ui.outputXmlHeading
        : ui.outputFormattedHeading;

  const handleLoadPreset = (id: XmlPresetId) => {
    const found = XML_PRESETS.find((p) => p.id === id);
    if (!found) return;
    setXmlInput(found.xml);
    setLoadedFileName('');
    setFileError('');
    if (mode === 'json-to-xml') {
      setMode('xml-to-json');
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError('');
    if (file.size > MAX_FILE_BYTES) {
      setLoadedFileName(file.name);
      setFileError('limit');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const lower = file.name.toLowerCase();
      setLoadedFileName(file.name);
      if (lower.endsWith('.json')) {
        setJsonInput(content);
        setMode('json-to-xml');
      } else {
        setXmlInput(content);
        if (mode === 'json-to-xml') {
          setMode('xml-to-json');
        }
      }
    };
    reader.onerror = () => {
      setLoadedFileName('');
      setFileError('read');
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleSwap = () => {
    if (!outputText) return;
    if (mode === 'xml-to-json') {
      setJsonInput(outputText);
      setMode('json-to-xml');
    } else if (mode === 'json-to-xml') {
      setXmlInput(outputText);
      setMode('xml-to-json');
    } else {
      setXmlInput(outputText);
    }
  };

  const handleClear = () => {
    if (mode === 'json-to-xml') {
      setJsonInput('');
    } else {
      setXmlInput('');
    }
    setLoadedFileName('');
    setFileError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="split">
      <div className="stack">
        <div className="actions" role="tablist" aria-label={ui.modeGroupLabel}>
          <button
            type="button"
            role="tab"
            className={mode === 'xml-to-json' ? 'btn primary' : 'btn'}
            aria-selected={mode === 'xml-to-json'}
            onClick={() => setMode('xml-to-json')}
          >
            <IconCode size={18} aria-hidden />
            {ui.tabXmlToJson}
          </button>
          <button
            type="button"
            role="tab"
            className={mode === 'json-to-xml' ? 'btn primary' : 'btn'}
            aria-selected={mode === 'json-to-xml'}
            onClick={() => setMode('json-to-xml')}
          >
            <IconFileCode size={18} aria-hidden />
            {ui.tabJsonToXml}
          </button>
          <button
            type="button"
            role="tab"
            className={mode === 'format-xml' ? 'btn primary' : 'btn'}
            aria-selected={mode === 'format-xml'}
            onClick={() => setMode('format-xml')}
          >
            <IconAdjustments size={18} aria-hidden />
            {ui.tabFormatXml}
          </button>
        </div>

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            {XML_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                onClick={() => handleLoadPreset(preset.id)}
              >
                {getPresetLabel(preset.id, ui)}
              </button>
            ))}
            {mode === 'json-to-xml' && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setJsonInput(DEFAULT_JSON_SAMPLE);
                  setLoadedFileName('');
                  setFileError('');
                }}
              >
                {ui.loadSampleJson}
              </button>
            )}
          </div>
        </div>

        <div className="stack">
          <div className="row">
            <label htmlFor="xml-tool-input">
              {mode === 'json-to-xml' ? ui.jsonInputLabel : ui.xmlInputLabel}
            </label>
            <div className="actions">
              <input
                ref={fileInputRef}
                id="xml-tool-upload"
                type="file"
                accept=".xml,.json,.svg,.rss,text/xml,application/xml,application/json,image/svg+xml"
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
                <IconUpload size={18} aria-hidden />
                {ui.uploadFile}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!activeInput}
                onClick={handleClear}
              >
                <IconTrash size={18} aria-hidden />
                {ui.clear}
              </button>
            </div>
          </div>
          <textarea
            id="xml-tool-input"
            dir="ltr"
            rows={12}
            spellCheck={false}
            placeholder={
              mode === 'json-to-xml' ? ui.jsonInputPlaceholder : ui.xmlInputPlaceholder
            }
            value={activeInput}
            onChange={(e) => {
              if (mode === 'json-to-xml') {
                setJsonInput(e.target.value);
              } else {
                setXmlInput(e.target.value);
              }
            }}
            style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.88rem' }}
          />
          <p className="meta">{ui.fileLimitNote}</p>
          {loadedFileName && !fileError && (
            <p className="meta">
              {ui.uploadedFileLabel}: <strong dir="ltr">{loadedFileName}</strong>
            </p>
          )}
          {fileError === 'limit' && <p role="alert">{ui.errorFileLimit}</p>}
          {fileError === 'read' && <p role="alert">{ui.errorFileRead}</p>}
        </div>

        <div className="panel stack">
          <h3>{ui.optionsHeading}</h3>

          {mode === 'xml-to-json' && (
            <>
              <div className="pair">
                <label>
                  {ui.attributePrefixLabel}
                  <select
                    value={attributePrefix}
                    onChange={(e) => setAttributePrefix(e.target.value as PrefixChoice)}
                  >
                    <option value="@">{ui.prefixAt}</option>
                    <option value="_">{ui.prefixUnderscore}</option>
                    <option value="">{ui.prefixNone}</option>
                  </select>
                </label>
                <label>
                  {ui.textKeyLabel}
                  <input
                    type="text"
                    dir="ltr"
                    value={textKey}
                    maxLength={24}
                    onChange={(e) => setTextKey(e.target.value)}
                  />
                </label>
                <label>
                  {ui.indentLabel}
                  <select
                    value={jsonIndent}
                    onChange={(e) => setJsonIndent(Number(e.target.value) as IndentChoice)}
                  >
                    <option value={2}>{ui.indent2}</option>
                    <option value={4}>{ui.indent4}</option>
                    <option value={0}>{ui.indentMinify}</option>
                  </select>
                </label>
                <label>
                  {ui.alwaysArrayLabel}
                  <input
                    type="text"
                    dir="ltr"
                    placeholder={ui.alwaysArrayPlaceholder}
                    value={alwaysArrayRaw}
                    onChange={(e) => setAlwaysArrayRaw(e.target.value)}
                  />
                </label>
              </div>
              <div className="pair">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={coercePrimitives}
                    onChange={(e) => setCoercePrimitives(e.target.checked)}
                  />
                  {ui.coercePrimitivesLabel}
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={preserveAttributeOrder}
                    onChange={(e) => setPreserveAttributeOrder(e.target.checked)}
                  />
                  {ui.preserveAttributeOrderLabel}
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={ignoreComments}
                    onChange={(e) => setIgnoreComments(e.target.checked)}
                  />
                  {ui.ignoreCommentsLabel}
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={stripNamespaces}
                    onChange={(e) => setStripNamespaces(e.target.checked)}
                  />
                  {ui.stripNamespacesLabel}
                </label>
              </div>
            </>
          )}

          {mode === 'json-to-xml' && (
            <>
              <div className="pair">
                <label>
                  {ui.rootNameLabel}
                  <input
                    type="text"
                    dir="ltr"
                    value={rootName}
                    maxLength={64}
                    onChange={(e) => setRootName(e.target.value)}
                  />
                </label>
                <label>
                  {ui.itemNameLabel}
                  <input
                    type="text"
                    dir="ltr"
                    value={itemName}
                    maxLength={64}
                    onChange={(e) => setItemName(e.target.value)}
                  />
                </label>
                <label>
                  {ui.attributePrefixLabel}
                  <select
                    value={attributePrefix}
                    onChange={(e) => setAttributePrefix(e.target.value as PrefixChoice)}
                  >
                    <option value="@">{ui.prefixAt}</option>
                    <option value="_">{ui.prefixUnderscore}</option>
                    <option value="">{ui.prefixNone}</option>
                  </select>
                </label>
                <label>
                  {ui.indentLabel}
                  <select
                    value={xmlIndent}
                    onChange={(e) => setXmlIndent(Number(e.target.value) as IndentChoice)}
                  >
                    <option value={2}>{ui.indent2}</option>
                    <option value={4}>{ui.indent4}</option>
                    <option value={0}>{ui.indentMinify}</option>
                  </select>
                </label>
              </div>
              <div className="pair">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={includeDeclaration}
                    onChange={(e) => setIncludeDeclaration(e.target.checked)}
                  />
                  {ui.includeDeclarationLabel}
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={unwrapSingleRoot}
                    onChange={(e) => setUnwrapSingleRoot(e.target.checked)}
                  />
                  {ui.unwrapSingleRootLabel}
                </label>
              </div>
            </>
          )}

          {mode === 'format-xml' && (
            <>
              <div className="pair">
                <label>
                  {ui.formatStyleLabel}
                  <select
                    value={formatStyle}
                    onChange={(e) => setFormatStyle(e.target.value as FormatStyle)}
                  >
                    <option value="pretty">{ui.formatPretty}</option>
                    <option value="minify">{ui.formatMinify}</option>
                  </select>
                </label>
                {formatStyle === 'pretty' && (
                  <label>
                    {ui.indentLabel}
                    <select
                      value={prettyIndent}
                      onChange={(e) => setPrettyIndent(Number(e.target.value) as 2 | 4)}
                    >
                      <option value={2}>{ui.indent2}</option>
                      <option value={4}>{ui.indent4}</option>
                    </select>
                  </label>
                )}
              </div>
              <div className="pair">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={removeComments}
                    onChange={(e) => setRemoveComments(e.target.checked)}
                  />
                  {ui.removeCommentsLabel}
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={collapseEmptyElements}
                    onChange={(e) => setCollapseEmptyElements(e.target.checked)}
                  />
                  {ui.collapseEmptyLabel}
                </label>
              </div>
            </>
          )}
        </div>

        <p className="meta">{ui.privacyNote}</p>
      </div>

      <div className="panel stack" aria-live="polite">
        <div className="row">
          <h2>{outputHeading}</h2>
          {result === null ? (
            <span className="meta">{ui.statusIdle}</span>
          ) : result.ok ? (
            <span
              className="meta"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontWeight: 600,
              }}
            >
              <IconCheck size={16} aria-hidden />
              {mode === 'json-to-xml' ? ui.statusValidJson : ui.statusValid}
            </span>
          ) : (
            <span
              className="meta"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontWeight: 600,
              }}
            >
              <IconAlertTriangle size={16} aria-hidden />
              {ui.statusInvalid}
            </span>
          )}
        </div>

        <div className="pair">
          <div className="stat">
            <span>{ui.statElements}</span>
            <strong>{stats ? formatNumber(lang, stats.elements) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statAttributes}</span>
            <strong>{stats ? formatNumber(lang, stats.attributes) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statDepth}</span>
            <strong>{stats ? formatNumber(lang, stats.maxDepth) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statTextNodes}</span>
            <strong>{stats ? formatNumber(lang, stats.textNodes) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statCommentsCdata}</span>
            <strong>
              {stats ? formatNumber(lang, stats.comments + stats.cdataSections) : '—'}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statBytesDelta}</span>
            <strong dir="ltr">
              {stats
                ? `${formatNumber(lang, stats.inputBytes)} → ${formatNumber(lang, stats.outputBytes)} (${formatDeltaLabel(lang, stats.deltaRatio)})`
                : '—'}
            </strong>
          </div>
        </div>

        {stats && <NodeMixChart stats={stats} lang={lang} ui={ui} />}

        {activeError && (
          <div
            role="alert"
            className="panel stack"
            style={{ borderColor: 'currentColor' }}
          >
            <strong>{formatErrorLocation(activeError, lang, ui.errorLocation)}</strong>
            <p>{getErrorMessage(activeError.code, ui)}</p>
            {activeError.detail && (
              <p className="meta">
                {ui.errorDetailPrefix}: <code dir="ltr">{activeError.detail}</code>
              </p>
            )}
          </div>
        )}

        {result === null && <p className="meta">{ui.emptyPrompt}</p>}

        {outputText && (
          <pre
            dir="ltr"
            style={{
              overflowX: 'auto',
              maxHeight: '420px',
              margin: 0,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: '0.85rem',
            }}
          >
            {outputText}
          </pre>
        )}

        <div className="actions">
          <Copy common={common} text={outputText} />
          <Download
            common={common}
            text={outputText}
            name={downloadName}
            type={downloadType}
          />
          <button
            type="button"
            className="btn"
            disabled={!outputText}
            onClick={handleSwap}
          >
            <IconArrowsExchange size={18} aria-hidden />
            {ui.swapLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
