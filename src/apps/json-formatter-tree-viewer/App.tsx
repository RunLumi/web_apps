import { useEffect, useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconArrowsExchange,
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconCode,
  IconCopy,
  IconSparkles,
  IconWand,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_OPTIONS,
  JSON_PRESETS,
  collectExpandablePaths,
  evaluateJsonPath,
  filterJsonTree,
  formatJsonInput,
  type IndentMode,
  type JsonErrorHintCode,
  type JsonTreeNode,
  type JsonValueType,
  type PresetId,
} from './jsonTool';

type ViewMode = 'code' | 'tree';

const MAX_JSONPATH_DISPLAY = 100;

function formatHintMessage(hintCode: JsonErrorHintCode, ui: Record<string, string>): string {
  switch (hintCode) {
    case 'empty':
      return ui.hintEmpty;
    case 'too-large':
      return ui.hintTooLarge;
    case 'max-depth':
      return ui.hintMaxDepth;
    case 'trailing-comma':
      return ui.hintTrailingComma;
    case 'single-quotes':
      return ui.hintSingleQuotes;
    case 'comment':
      return ui.hintComment;
    case 'unquoted-key':
      return ui.hintUnquotedKey;
    case 'unclosed-string':
      return ui.hintUnclosedString;
    case 'unclosed-brace':
      return ui.hintUnclosedBrace;
    case 'unclosed-bracket':
      return ui.hintUnclosedBracket;
    case 'unexpected-comma':
      return ui.hintUnexpectedComma;
    case 'missing-comma':
      return ui.hintMissingComma;
    case 'missing-colon':
      return ui.hintMissingColon;
    case 'invalid-escape':
      return ui.hintInvalidEscape;
    case 'invalid-number':
      return ui.hintInvalidNumber;
    case 'unexpected-token':
    default:
      return ui.hintUnexpectedToken;
  }
}

function formatLocationText(
  lang: AppProps['lang'],
  template: string,
  line: number,
  column: number,
  offset: number,
): string {
  return template
    .replace('{line}', formatNumber(lang, line))
    .replace('{col}', formatNumber(lang, column))
    .replace('{offset}', formatNumber(lang, offset));
}

function typeColor(type: JsonValueType): string {
  switch (type) {
    case 'string':
      return '#15803d';
    case 'number':
      return '#1d4ed8';
    case 'boolean':
      return '#b45309';
    case 'null':
      return '#b91c1c';
    case 'array':
      return '#6d28d9';
    case 'object':
    default:
      return 'var(--accent)';
  }
}

function formatNodePrimitive(node: JsonTreeNode): string {
  if (node.type === 'string') return JSON.stringify(node.value);
  if (node.type === 'null') return 'null';
  return String(node.value);
}

function formatMatchValue(value: unknown): string {
  if (value === undefined) return 'undefined';
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

type TreeNodeRowProps = {
  node: JsonTreeNode;
  lang: AppProps['lang'];
  ui: Record<string, string>;
  expanded: Set<string>;
  directMatches: Set<string>;
  copiedPath: string | null;
  onToggle: (id: string) => void;
  onCopyPath: (path: string) => void;
};

function TreeNodeRow({
  node,
  lang,
  ui,
  expanded,
  directMatches,
  copiedPath,
  onToggle,
  onCopyPath,
}: TreeNodeRowProps) {
  const isContainer = node.type === 'object' || node.type === 'array';
  const hasChildren = Boolean(node.children && node.children.length > 0);
  const isOpen = expanded.has(node.id);
  const isMatched = directMatches.has(node.id);
  const isCopied = copiedPath === node.path;

  const keyLabel =
    node.key === null
      ? ui.treeRootLabel
      : typeof node.key === 'number'
        ? `[${node.key}]`
        : JSON.stringify(node.key);

  const countText =
    node.type === 'array'
      ? ui.treeItemsCount.replace('{count}', formatNumber(lang, node.childCount ?? 0))
      : ui.treeKeysCount.replace('{count}', formatNumber(lang, node.childCount ?? 0));

  const indentPx = Math.min(node.depth, 12) * 16;

  return (
    <li>
      <div
        dir="ltr"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.35rem',
          padding: '0.2rem 0.35rem',
          paddingInlineStart: `${indentPx + 4}px`,
          borderRadius: '6px',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '0.85rem',
          lineHeight: 1.45,
          background: isMatched
            ? 'color-mix(in srgb, var(--accent) 16%, transparent)'
            : 'transparent',
          flexWrap: 'wrap',
        }}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={() => onToggle(node.id)}
            aria-expanded={isOpen}
            aria-label={keyLabel}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '1.35rem',
              height: '1.35rem',
              padding: 0,
              border: '1px solid var(--line)',
              borderRadius: '4px',
              background: 'transparent',
              color: 'inherit',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            {isOpen ? (
              <IconChevronDown size={14} aria-hidden />
            ) : (
              <IconChevronRight size={14} aria-hidden />
            )}
          </button>
        ) : (
          <span style={{ display: 'inline-block', width: '1.35rem', flexShrink: 0 }} />
        )}

        <button
          type="button"
          onClick={() => onCopyPath(node.path)}
          title={ui.copyPathTitle.replace('{path}', node.path)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.25rem',
            padding: '0.05rem 0.25rem',
            border: 'none',
            borderRadius: '4px',
            background: isCopied
              ? 'color-mix(in srgb, var(--accent) 22%, transparent)'
              : 'transparent',
            color: 'inherit',
            fontFamily: 'inherit',
            fontSize: 'inherit',
            fontWeight: 600,
            cursor: 'pointer',
            textAlign: 'left',
          }}
        >
          <span>{keyLabel}</span>
          {isCopied ? (
            <IconCheck size={13} aria-hidden />
          ) : (
            <IconCopy size={12} aria-hidden style={{ opacity: 0.55 }} />
          )}
        </button>

        <span style={{ opacity: 0.55 }}>:</span>

        {isContainer ? (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              color: typeColor(node.type),
              fontWeight: 600,
            }}
          >
            <span>{node.type === 'array' ? '[]' : '{}'}</span>
            <span className="meta" style={{ fontWeight: 400, fontSize: '0.78rem' }}>
              {countText}
            </span>
          </span>
        ) : (
          <span
            style={{
              color: typeColor(node.type),
              wordBreak: 'break-word',
              whiteSpace: 'pre-wrap',
            }}
          >
            {formatNodePrimitive(node)}
          </span>
        )}
      </div>

      {hasChildren && isOpen && (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {node.children!.map((child) => (
            <TreeNodeRow
              key={child.id}
              node={child}
              lang={lang}
              ui={ui}
              expanded={expanded}
              directMatches={directMatches}
              copiedPath={copiedPath}
              onToggle={onToggle}
              onCopyPath={onCopyPath}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [input, setInput] = useState<string>(JSON_PRESETS['api-response'].json);
  const [indent, setIndent] = useState<IndentMode>(DEFAULT_OPTIONS.indent);
  const [sortKeys, setSortKeys] = useState<boolean>(DEFAULT_OPTIONS.sortKeys);
  const [autoFix, setAutoFix] = useState<boolean>(DEFAULT_OPTIONS.autoFix);
  const [viewMode, setViewMode] = useState<ViewMode>('code');
  const [treeQuery, setTreeQuery] = useState<string>('');
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(['$', '$.data', '$.meta']));
  const [jsonPathExpr, setJsonPathExpr] = useState<string>(
    JSON_PRESETS['api-response'].samplePath,
  );
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [copyFailedPath, setCopyFailedPath] = useState<string | null>(null);

  const result = useMemo(
    () => formatJsonInput(input, { indent, sortKeys, autoFix }),
    [input, indent, sortKeys, autoFix],
  );

  // Reset default expanded nodes cleanly when root tree changes structure
  useEffect(() => {
    if (!result.ok) return;
    setExpanded((prev) => {
      if (prev.size > 0) return prev;
      return collectExpandablePaths(result.tree, 2);
    });
  }, [result]);

  useEffect(() => {
    if (!copiedPath) return;
    const id = setTimeout(() => setCopiedPath(null), 2000);
    return () => clearTimeout(id);
  }, [copiedPath]);

  const filteredTree = useMemo(() => {
    if (!result.ok) return null;
    return filterJsonTree(result.tree, treeQuery);
  }, [result, treeQuery]);

  const effectiveExpanded = useMemo(() => {
    if (!filteredTree || !treeQuery.trim()) return expanded;
    const merged = new Set(expanded);
    for (const id of filteredTree.expandedAncestors) {
      merged.add(id);
    }
    return merged;
  }, [expanded, filteredTree, treeQuery]);

  const pathResult = useMemo(() => {
    if (!result.ok) return null;
    return evaluateJsonPath(result.value, jsonPathExpr);
  }, [result, jsonPathExpr]);

  const loadPreset = (id: PresetId) => {
    const preset = JSON_PRESETS[id];
    setInput(preset.json);
    setAutoFix(preset.defaultAutoFix);
    setJsonPathExpr(preset.samplePath);
    setTreeQuery('');
    setCopyFailedPath(null);
    const preview = formatJsonInput(preset.json, {
      indent,
      sortKeys,
      autoFix: preset.defaultAutoFix,
    });
    if (preview.ok) {
      setExpanded(collectExpandablePaths(preview.tree, 2));
    }
  };

  const handleToggleNode = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleExpandAll = () => {
    if (!result.ok) return;
    setExpanded(collectExpandablePaths(result.tree));
  };

  const handleCollapseAll = () => {
    setExpanded(new Set(['$']));
  };

  const handleCopyPath = async (path: string) => {
    setCopyFailedPath(null);
    try {
      await navigator.clipboard.writeText(path);
      setCopiedPath(path);
    } catch {
      setCopiedPath(null);
      setCopyFailedPath(path);
    }
  };

  const handleUseOutput = () => {
    if (result.ok) {
      setInput(result.formatted);
    }
  };

  const hasContent = input.trim().length > 0;
  const outputText = result.ok ? result.formatted : '';
  const visibleMatches =
    pathResult && pathResult.ok ? pathResult.matches.slice(0, MAX_JSONPATH_DISPLAY) : [];

  return (
    <div className="split">
      <div className="stack">
        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            <button type="button" className="btn" onClick={() => loadPreset('api-response')}>
              {ui.presetApi}
            </button>
            <button type="button" className="btn" onClick={() => loadPreset('config-comments')}>
              {ui.presetConfig}
            </button>
            <button type="button" className="btn" onClick={() => loadPreset('geojson')}>
              {ui.presetGeojson}
            </button>
          </div>
        </div>

        <div className="pair">
          <label>
            {ui.indentLabel}
            <select
              value={indent}
              onChange={(e) => setIndent(e.target.value as IndentMode)}
            >
              <option value="2">{ui.indent2}</option>
              <option value="4">{ui.indent4}</option>
              <option value="tab">{ui.indentTab}</option>
              <option value="minify">{ui.indentMinify}</option>
            </select>
          </label>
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
          <label className="check">
            <input
              type="checkbox"
              checked={autoFix}
              onChange={(e) => setAutoFix(e.target.checked)}
            />
            {ui.autoFixLabel}
          </label>
        </div>

        <div className="stack">
          <div className="row">
            <label htmlFor="json-tool-input">{ui.inputLabel}</label>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setInput('');
                setCopyFailedPath(null);
              }}
            >
              {ui.clear}
            </button>
          </div>
          <textarea
            id="json-tool-input"
            dir="ltr"
            rows={12}
            spellCheck={false}
            placeholder={ui.inputPlaceholder}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }}
          />
        </div>

        <div className="actions">
          <button
            type="button"
            className="btn"
            disabled={!result.ok}
            onClick={handleUseOutput}
          >
            <IconArrowsExchange size={18} aria-hidden />
            {ui.useOutputButton}
          </button>
        </div>

        <p className="meta">{ui.privacyNote}</p>
      </div>

      <div className="panel stack" aria-live="polite">
        <div className="row">
          <h2>{ui.outputHeading}</h2>
          {hasContent && (
            <strong
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                color: result.ok ? '#15803d' : '#b91c1c',
              }}
            >
              {result.ok ? (
                <IconCheck size={17} aria-hidden />
              ) : (
                <IconAlertTriangle size={17} aria-hidden />
              )}
              {result.ok ? ui.validBadge : ui.invalidBadge}
            </strong>
          )}
        </div>

        {result.autoFix.changed && (
          <p className="meta" role="status" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <IconWand size={16} aria-hidden />
            <span>
              {ui.autoFixNotice
                .replace('{comments}', formatNumber(lang, result.autoFix.removedComments))
                .replace('{commas}', formatNumber(lang, result.autoFix.removedTrailingCommas))}
            </span>
          </p>
        )}

        <div className="pair">
          <div className="stat">
            <span>{ui.statRawBytes}</span>
            <strong>{result.ok ? formatNumber(lang, result.stats.rawBytes) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statOutputBytes}</span>
            <strong>{result.ok ? formatNumber(lang, result.stats.outputBytes) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statMinifiedBytes}</span>
            <strong>{result.ok ? formatNumber(lang, result.stats.minifiedBytes) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statDepth}</span>
            <strong>{result.ok ? formatNumber(lang, result.stats.maxDepth) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statKeys}</span>
            <strong>{result.ok ? formatNumber(lang, result.stats.totalKeys) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statObjects}</span>
            <strong>{result.ok ? formatNumber(lang, result.stats.objects) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statArrays}</span>
            <strong>{result.ok ? formatNumber(lang, result.stats.arrays) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statPrimitives}</span>
            <strong>{result.ok ? formatNumber(lang, result.stats.primitives) : '—'}</strong>
          </div>
        </div>

        {!hasContent ? (
          <p className="meta">{ui.emptyPrompt}</p>
        ) : !result.ok ? (
          <div
            role="alert"
            className="stack"
            style={{
              padding: '0.9rem',
              borderRadius: 'var(--radius)',
              border: '1px solid color-mix(in srgb, #dc2626 45%, var(--line))',
              background: 'color-mix(in srgb, #dc2626 8%, transparent)',
            }}
          >
            <h3>{ui.errorHeading}</h3>
            <p style={{ margin: 0, fontWeight: 600 }}>
              {formatLocationText(
                lang,
                ui.errorLocation,
                result.error.line,
                result.error.column,
                result.error.offset,
              )}
            </p>
            {result.error.hintCode !== 'empty' && result.error.hintCode !== 'too-large' && (
              <pre
                dir="ltr"
                style={{
                  overflowX: 'auto',
                  margin: 0,
                  padding: '0.75rem',
                  borderRadius: 'var(--radius)',
                  border: '1px solid var(--line)',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                  fontSize: '0.86rem',
                  lineHeight: 1.5,
                }}
              >
                {result.error.snippet}
              </pre>
            )}
            <p style={{ margin: 0 }}>
              <strong>{ui.errorHintLabel}:</strong>{' '}
              {formatHintMessage(result.error.hintCode, ui)}
            </p>
          </div>
        ) : (
          <div className="stack">
            <div className="actions" role="tablist" aria-label={ui.viewLabel}>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'code'}
                className={viewMode === 'code' ? 'btn primary' : 'btn'}
                onClick={() => setViewMode('code')}
              >
                <IconCode size={17} aria-hidden />
                {ui.viewCode}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'tree'}
                className={viewMode === 'tree' ? 'btn primary' : 'btn'}
                onClick={() => setViewMode('tree')}
              >
                <IconSparkles size={17} aria-hidden />
                {ui.viewTree}
              </button>
            </div>

            {viewMode === 'code' ? (
              <div className="stack">
                <pre
                  dir="ltr"
                  style={{
                    overflowX: 'auto',
                    maxHeight: '420px',
                    overflowY: 'auto',
                    margin: 0,
                    padding: '0.9rem',
                    borderRadius: 'var(--radius)',
                    border: '1px solid var(--line)',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                    fontSize: '0.88rem',
                    lineHeight: 1.5,
                  }}
                >
                  {outputText}
                </pre>
                <div className="actions">
                  <Copy common={common} text={outputText} />
                  <Download
                    common={common}
                    text={outputText}
                    name={indent === 'minify' ? 'minified.json' : 'formatted.json'}
                    type="application/json"
                  />
                </div>
              </div>
            ) : (
              <div className="stack">
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <label style={{ flex: '1 1 180px', margin: 0 }}>
                    <span className="meta">{ui.treeSearchLabel}</span>
                    <input
                      type="search"
                      placeholder={ui.treeSearchPlaceholder}
                      value={treeQuery}
                      onChange={(e) => setTreeQuery(e.target.value)}
                    />
                  </label>
                  <div className="actions" style={{ alignSelf: 'flex-end' }}>
                    <button type="button" className="btn" onClick={handleExpandAll}>
                      {ui.expandAll}
                    </button>
                    <button type="button" className="btn" onClick={handleCollapseAll}>
                      {ui.collapseAll}
                    </button>
                  </div>
                </div>

                {treeQuery.trim() && filteredTree && (
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.treeMatches.replace('{count}', formatNumber(lang, filteredTree.matchCount))}
                  </p>
                )}

                {copiedPath && (
                  <p className="meta" role="status" style={{ margin: 0 }} dir="ltr">
                    {ui.copiedPathToast.replace('{path}', copiedPath)}
                  </p>
                )}

                {copyFailedPath && (
                  <label className="stack" style={{ gap: '0.25rem' }}>
                    <span className="meta">{ui.copyPathFailed}</span>
                    <input
                      type="text"
                      readOnly
                      dir="ltr"
                      value={copyFailedPath}
                      onFocus={(e) => e.target.select()}
                    />
                  </label>
                )}

                <div
                  style={{
                    overflowX: 'auto',
                    maxHeight: '420px',
                    overflowY: 'auto',
                    padding: '0.6rem',
                    borderRadius: 'var(--radius)',
                    border: '1px solid var(--line)',
                  }}
                >
                  {!filteredTree || !filteredTree.node ? (
                    <p className="meta" style={{ margin: 0 }}>
                      {ui.treeNoMatches}
                    </p>
                  ) : (
                    <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                      <TreeNodeRow
                        node={filteredTree.node}
                        lang={lang}
                        ui={ui}
                        expanded={effectiveExpanded}
                        directMatches={filteredTree.directMatches}
                        copiedPath={copiedPath}
                        onToggle={handleToggleNode}
                        onCopyPath={handleCopyPath}
                      />
                    </ul>
                  )}
                </div>
              </div>
            )}

            <div className="stack">
              <div className="row">
                <h3>{ui.jsonPathHeading}</h3>
                {pathResult && pathResult.ok && (
                  <span className="meta">
                    {ui.jsonPathCount.replace('{count}', formatNumber(lang, pathResult.count))}
                  </span>
                )}
              </div>

              <label>
                <span className="meta">{ui.jsonPathRunLabel}</span>
                <input
                  type="text"
                  dir="ltr"
                  spellCheck={false}
                  placeholder={ui.jsonPathPlaceholder}
                  value={jsonPathExpr}
                  onChange={(e) => setJsonPathExpr(e.target.value)}
                  style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }}
                />
              </label>

              {!pathResult ? null : !pathResult.ok ? (
                <p className="meta" role={pathResult.errorCode === 'invalid-path' ? 'alert' : undefined}>
                  {pathResult.errorCode === 'empty-path' ? ui.jsonPathEmpty : ui.jsonPathInvalid}
                </p>
              ) : pathResult.count === 0 ? (
                <p className="meta">{ui.jsonPathNoMatches}</p>
              ) : (
                <div className="stack">
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">{ui.jsonPathColPath}</th>
                          <th scope="col">{ui.jsonPathColValue}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleMatches.map((match) => (
                          <tr key={match.path}>
                            <td>
                              <code className="output" dir="ltr">
                                {match.path}
                              </code>
                            </td>
                            <td>
                              <code className="output" dir="ltr">
                                {formatMatchValue(match.value)}
                              </code>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {pathResult.count > MAX_JSONPATH_DISPLAY && (
                    <p className="meta">
                      {ui.jsonPathTruncated
                        .replace('{shown}', formatNumber(lang, MAX_JSONPATH_DISPLAY))
                        .replace('{total}', formatNumber(lang, pathResult.count))}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
