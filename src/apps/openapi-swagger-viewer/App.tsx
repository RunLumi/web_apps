import { useMemo, useRef, useState, type ChangeEvent, type CSSProperties } from 'react';
import {
  IconAlertTriangle,
  IconArrowsExchange,
  IconChevronDown,
  IconChevronRight,
  IconCircleCheck,
  IconCode,
  IconInfoCircle,
  IconListDetails,
  IconLock,
  IconRefresh,
  IconShieldCheck,
  IconStack2,
  IconTerminal2,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  HTTP_METHODS,
  MAX_INPUT_BYTES,
  SAMPLE_OPENAPI_YAML,
  generateSnippet,
  parseOpenApiSpec,
  parseSpecText,
  stringifyJson,
  stringifyYaml,
  synthesizeSample,
  utf8ByteLength,
  type HttpMethod,
  type LintCode,
  type LintIssue,
  type LintSeverity,
  type ParseSpecError,
  type ParsedEndpoint,
  type ParsedSchemaEntry,
  type SchemaTreeNode,
  type SnippetLang,
  type SpecVersionKind,
} from './openapi';

type TabId = 'explorer' | 'converter' | 'schemas' | 'linter';
type TargetFormat = 'yaml' | 'json';

const METHOD_COLORS: Record<HttpMethod, { bg: string; fg: string; border: string }> = {
  get: { bg: '#0284c7', fg: '#ffffff', border: '#0369a1' },
  post: { bg: '#059669', fg: '#ffffff', border: '#047857' },
  put: { bg: '#d97706', fg: '#ffffff', border: '#b45309' },
  patch: { bg: '#7c3aed', fg: '#ffffff', border: '#6d28d9' },
  delete: { bg: '#dc2626', fg: '#ffffff', border: '#b91c1c' },
  head: { bg: '#475569', fg: '#ffffff', border: '#334155' },
  options: { bg: '#64748b', fg: '#ffffff', border: '#475569' },
};

const SEVERITY_COLORS: Record<LintSeverity, string> = {
  error: '#dc2626',
  warning: '#d97706',
  info: '#0284c7',
};

function fillTemplate(template: string, values: Record<string, string>): string {
  let out = template;
  for (const [k, v] of Object.entries(values)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out;
}

function getVersionLabel(
  kind: SpecVersionKind,
  raw: string,
  ui: Record<string, string>,
): string {
  switch (kind) {
    case 'openapi-3.1':
      return fillTemplate(ui.versionOpenapi, { version: raw || '3.1' });
    case 'openapi-3.0':
      return fillTemplate(ui.versionOpenapi, { version: raw || '3.0' });
    case 'swagger-2.0':
      return fillTemplate(ui.versionSwagger, { version: raw || '2.0' });
    default:
      return ui.versionUnknown;
  }
}

function getErrorText(error: ParseSpecError, ui: Record<string, string>): string {
  switch (error.code) {
    case 'empty':
      return ui.errorEmpty;
    case 'limit':
      return ui.errorLimit;
    case 'not-object':
      return ui.errorNotObject;
    case 'max-depth':
      return ui.errorMaxDepth;
    default:
      return fillTemplate(ui.errorSyntax, { detail: error.message });
  }
}

function getLintTitle(code: LintCode, ui: Record<string, string>): string {
  switch (code) {
    case 'missing-title':
      return ui.lintMissingTitle;
    case 'missing-version':
      return ui.lintMissingVersion;
    case 'missing-operation-id':
      return ui.lintMissingOperationId;
    case 'missing-summary':
      return ui.lintMissingSummary;
    case 'missing-response-description':
      return ui.lintMissingRespDesc;
    case 'unresolved-ref':
      return ui.lintUnresolvedRef;
    case 'unused-schema':
      return ui.lintUnusedSchema;
    case 'missing-path-param':
      return ui.lintMissingPathParam;
    case 'deprecated-endpoint':
      return ui.lintDeprecated;
    default:
      return code;
  }
}

function getLintDetail(issue: LintIssue, ui: Record<string, string>): string {
  switch (issue.code) {
    case 'missing-title':
      return ui.lintMissingTitleDesc;
    case 'missing-version':
      return ui.lintMissingVersionDesc;
    case 'missing-operation-id':
      return ui.lintMissingOperationIdDesc;
    case 'missing-summary':
      return ui.lintMissingSummaryDesc;
    case 'missing-response-description':
      return fillTemplate(ui.lintMissingRespDescDetail, { detail: issue.detail });
    case 'unresolved-ref':
      return fillTemplate(ui.lintUnresolvedRefDetail, { detail: issue.detail });
    case 'unused-schema':
      return fillTemplate(ui.lintUnusedSchemaDetail, { detail: issue.detail });
    case 'missing-path-param':
      return fillTemplate(ui.lintMissingPathParamDetail, { detail: issue.detail });
    case 'deprecated-endpoint':
      return ui.lintDeprecatedDesc;
    default:
      return issue.detail;
  }
}

function getSeverityLabel(severity: LintSeverity, ui: Record<string, string>): string {
  switch (severity) {
    case 'error':
      return ui.severityError;
    case 'warning':
      return ui.severityWarning;
    default:
      return ui.severityInfo;
  }
}

function statusBadgeStyle(status: string): CSSProperties {
  const code = Number(status);
  let bg = '#475569';
  if (code >= 200 && code < 300) bg = '#059669';
  else if (code >= 300 && code < 400) bg = '#0284c7';
  else if (code >= 400 && code < 500) bg = '#d97706';
  else if (code >= 500) bg = '#dc2626';
  return {
    display: 'inline-block',
    padding: '0.12rem 0.45rem',
    borderRadius: '4px',
    backgroundColor: bg,
    color: '#ffffff',
    fontSize: '0.78rem',
    fontWeight: 700,
    fontFamily: 'monospace',
  };
}

function MethodBadge({ method }: { method: HttpMethod }) {
  const colors = METHOD_COLORS[method];
  return (
    <span
      dir="ltr"
      style={{
        display: 'inline-block',
        minWidth: '4.1rem',
        textAlign: 'center',
        padding: '0.2rem 0.5rem',
        borderRadius: '5px',
        backgroundColor: colors.bg,
        color: colors.fg,
        border: `1px solid ${colors.border}`,
        fontSize: '0.76rem',
        fontWeight: 700,
        letterSpacing: '0.03em',
        fontFamily: 'monospace',
        flexShrink: 0,
      }}
    >
      {method.toUpperCase()}
    </span>
  );
}

function MethodsBreakdownBar({
  methodCounts,
  total,
  lang,
  ui,
}: {
  methodCounts: Record<HttpMethod, number>;
  total: number;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  if (total === 0) return null;
  const active = HTTP_METHODS.filter((m) => methodCounts[m] > 0);
  const barWidth = 420;
  let offset = 0;

  return (
    <div className="panel stack">
      <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
        <strong>{ui.methodsChartHeading}</strong>
        <span className="meta">
          {fillTemplate(ui.methodsChartTotal, { count: formatNumber(lang, total) })}
        </span>
      </div>
      <svg
        role="img"
        aria-label={ui.methodsChartAria}
        viewBox={`0 0 ${barWidth} 18`}
        width="100%"
        height="18"
        preserveAspectRatio="none"
        style={{
          display: 'block',
          width: '100%',
          height: '16px',
          borderRadius: '999px',
          overflow: 'hidden',
          border: '1px solid var(--line)',
        }}
      >
        {active.map((method) => {
          const width = (methodCounts[method] / total) * barWidth;
          const x = offset;
          offset += width;
          return (
            <rect
              key={method}
              x={x}
              y={0}
              width={width}
              height={18}
              fill={METHOD_COLORS[method].bg}
            />
          );
        })}
      </svg>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.45rem 0.9rem',
          fontSize: '0.84rem',
        }}
      >
        {active.map((method) => {
          const count = methodCounts[method];
          const fraction = count / total;
          return (
            <span
              key={method}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <span
                aria-hidden="true"
                style={{
                  display: 'inline-block',
                  width: '10px',
                  height: '10px',
                  borderRadius: '2px',
                  backgroundColor: METHOD_COLORS[method].bg,
                  flexShrink: 0,
                }}
              />
              <code dir="ltr" style={{ fontWeight: 700 }}>
                {method.toUpperCase()}
              </code>
              <strong dir="ltr">
                {formatNumber(lang, count)} ({formatPercent(lang, fraction)})
              </strong>
            </span>
          );
        })}
      </div>
    </div>
  );
}

function HealthGauge({
  score,
  lang,
  ui,
}: {
  score: number;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  const color = clamped >= 85 ? '#059669' : clamped >= 65 ? '#d97706' : '#dc2626';
  const barWidth = 300;
  const fillWidth = (clamped / 100) * barWidth;

  return (
    <div className="stack">
      <div className="row">
        <strong>{ui.healthGaugeLabel}</strong>
        <strong dir="ltr" style={{ color }}>
          {formatNumber(lang, clamped)} / 100
        </strong>
      </div>
      <svg
        role="img"
        aria-label={fillTemplate(ui.healthGaugeAria, { score: formatNumber(lang, clamped) })}
        viewBox={`0 0 ${barWidth} 14`}
        width="100%"
        height="14"
        preserveAspectRatio="none"
        style={{
          display: 'block',
          width: '100%',
          height: '14px',
          borderRadius: '999px',
          overflow: 'hidden',
          border: '1px solid var(--line)',
          backgroundColor: 'var(--bg)',
        }}
      >
        <rect x={0} y={0} width={barWidth} height={14} fill="transparent" />
        <rect x={0} y={0} width={fillWidth} height={14} fill={color} />
      </svg>
    </div>
  );
}

function SchemaTreeView({
  node,
  ui,
  depth = 0,
}: {
  node: SchemaTreeNode;
  ui: Record<string, string>;
  depth?: number;
}) {
  return (
    <div
      style={{
        paddingInlineStart: depth > 0 ? '1rem' : '0',
        borderInlineStart: depth > 0 ? '2px solid var(--line)' : 'none',
        marginTop: depth > 0 ? '0.3rem' : '0',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'baseline',
          gap: '0.35rem 0.55rem',
          fontSize: '0.88rem',
        }}
      >
        <code dir="ltr" style={{ fontWeight: 700 }}>
          {node.name}
        </code>
        <span className="meta" dir="ltr">
          {node.typeLabel}
        </span>
        {node.required && (
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              color: '#dc2626',
              border: '1px solid #dc2626',
              borderRadius: '4px',
              padding: '0 0.3rem',
            }}
          >
            {ui.requiredBadge}
          </span>
        )}
        {node.ref && (
          <code dir="ltr" className="meta" style={{ fontSize: '0.76rem' }}>
            $ref: {node.ref}
          </code>
        )}
        {node.circular && (
          <span className="meta" style={{ color: '#d97706', fontWeight: 600 }}>
            {ui.cycleBadge}
          </span>
        )}
        {node.unresolved && (
          <span style={{ color: '#dc2626', fontWeight: 600, fontSize: '0.78rem' }}>
            {ui.unresolvedBadge}
          </span>
        )}
        {node.enumValues.length > 0 && (
          <span className="meta" dir="ltr">
            [{node.enumValues.join(' | ')}]
          </span>
        )}
      </div>
      {node.description && (
        <p className="meta" style={{ margin: '0.15rem 0 0.25rem 0', fontSize: '0.82rem' }}>
          {node.description}
        </p>
      )}
      {node.children.map((child, idx) => (
        <SchemaTreeView key={`${child.name}-${idx}`} node={child} ui={ui} depth={depth + 1} />
      ))}
    </div>
  );
}

function EndpointCard({
  endpoint,
  expanded,
  onToggle,
  snippetLang,
  onSnippetLangChange,
  ui,
  common,
}: {
  endpoint: ParsedEndpoint;
  expanded: boolean;
  onToggle: () => void;
  snippetLang: SnippetLang;
  onSnippetLangChange: (lang: SnippetLang) => void;
  ui: Record<string, string>;
  common: AppProps['common'];
}) {
  const snippet = useMemo(
    () => (expanded ? generateSnippet(endpoint, snippetLang) : ''),
    [expanded, endpoint, snippetLang],
  );
  const methodColors = METHOD_COLORS[endpoint.method];

  return (
    <div
      className="panel stack"
      style={{
        borderInlineStart: `4px solid ${methodColors.bg}`,
        padding: '0.85rem 1rem',
        gap: '0.75rem',
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '0.55rem 0.75rem',
          width: '100%',
          background: 'transparent',
          border: 'none',
          padding: 0,
          cursor: 'pointer',
          textAlign: 'start',
          color: 'inherit',
        }}
      >
        <MethodBadge method={endpoint.method} />
        <code
          dir="ltr"
          style={{
            fontWeight: 700,
            fontSize: '0.96rem',
            textDecoration: endpoint.deprecated ? 'line-through' : 'none',
            wordBreak: 'break-word',
          }}
        >
          {endpoint.path}
        </code>
        <span style={{ flex: '1 1 180px', fontSize: '0.92rem' }}>
          {endpoint.summary || ui.noSummaryLabel}
        </span>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            marginInlineStart: 'auto',
          }}
        >
          {endpoint.deprecated && (
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                color: '#d97706',
                border: '1px solid #d97706',
                borderRadius: '4px',
                padding: '0.08rem 0.35rem',
              }}
            >
              {ui.deprecatedBadge}
            </span>
          )}
          {endpoint.security.length > 0 && (
            <span
              title={endpoint.security.map((s) => s.name).join(', ')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.2rem',
                fontSize: '0.75rem',
                color: '#059669',
                border: '1px solid #059669',
                borderRadius: '4px',
                padding: '0.08rem 0.35rem',
              }}
            >
              <IconLock size={13} aria-hidden />
              {endpoint.security[0].name}
            </span>
          )}
          {expanded ? (
            <IconChevronDown size={18} aria-hidden />
          ) : (
            <IconChevronRight size={18} aria-hidden />
          )}
        </span>
      </button>

      {expanded && (
        <div className="stack" style={{ borderTop: '1px solid var(--line)', paddingTop: '0.75rem' }}>
          {(endpoint.description || endpoint.operationId || endpoint.tags.length > 0) && (
            <div className="stack" style={{ gap: '0.35rem' }}>
              {endpoint.description && <p style={{ margin: 0 }}>{endpoint.description}</p>}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '0.5rem 1rem',
                  fontSize: '0.84rem',
                }}
              >
                {endpoint.operationId && (
                  <span className="meta">
                    {ui.operationIdLabel}: <code dir="ltr">{endpoint.operationId}</code>
                  </span>
                )}
                {endpoint.tags.length > 0 && (
                  <span className="meta">
                    {ui.tagsLabel}: <strong dir="ltr">{endpoint.tags.join(', ')}</strong>
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Parameters */}
          <div className="stack" style={{ gap: '0.35rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.96rem' }}>{ui.parametersHeading}</h3>
            {endpoint.parameters.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.noParametersNote}
              </p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{ui.colParamName}</th>
                      <th scope="col">{ui.colParamIn}</th>
                      <th scope="col">{ui.colParamType}</th>
                      <th scope="col">{ui.colParamReq}</th>
                      <th scope="col">{ui.colParamDesc}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {endpoint.parameters.map((param) => (
                      <tr key={`${param.location}:${param.name}`}>
                        <td>
                          <code dir="ltr">{param.name}</code>
                        </td>
                        <td>
                          <code dir="ltr">{param.location}</code>
                        </td>
                        <td>
                          <code dir="ltr">{param.typeLabel}</code>
                        </td>
                        <td>{param.required ? ui.requiredBadge : ui.optionalBadge}</td>
                        <td>{param.description || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Request Body */}
          {endpoint.requestBody && endpoint.requestBody.contentTypes.length > 0 && (
            <div className="stack" style={{ gap: '0.45rem' }}>
              <div className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem', flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, fontSize: '0.96rem' }}>{ui.requestBodyHeading}</h3>
                {endpoint.requestBody.required && (
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: '#dc2626',
                      border: '1px solid #dc2626',
                      borderRadius: '4px',
                      padding: '0 0.35rem',
                    }}
                  >
                    {ui.requiredBadge}
                  </span>
                )}
              </div>
              {endpoint.requestBody.description && (
                <p className="meta" style={{ margin: 0 }}>
                  {endpoint.requestBody.description}
                </p>
              )}
              {endpoint.requestBody.contentTypes.map((ct) => (
                <div key={ct.mediaType} className="stack" style={{ gap: '0.45rem' }}>
                  <code dir="ltr" className="meta">
                    {ct.mediaType}
                  </code>
                  {ct.tree && (
                    <div
                      style={{
                        border: '1px solid var(--line)',
                        borderRadius: '8px',
                        padding: '0.65rem 0.85rem',
                        overflowX: 'auto',
                      }}
                    >
                      <SchemaTreeView node={ct.tree} ui={ui} />
                    </div>
                  )}
                  {ct.sampleJson && (
                    <pre dir="ltr" className="output" style={{ overflowX: 'auto', maxHeight: '220px' }}>
                      {ct.sampleJson}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Responses */}
          <div className="stack" style={{ gap: '0.35rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.96rem' }}>{ui.responsesHeading}</h3>
            {endpoint.responses.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.noResponsesNote}
              </p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{ui.colStatus}</th>
                      <th scope="col">{ui.colParamDesc}</th>
                      <th scope="col">{ui.colSchema}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {endpoint.responses.map((resp) => (
                      <tr key={resp.status}>
                        <td>
                          <span dir="ltr" style={statusBadgeStyle(resp.status)}>
                            {resp.status}
                          </span>
                        </td>
                        <td>{resp.description || ui.missingDescriptionFallback}</td>
                        <td>
                          {resp.contentTypes.length > 0 ? (
                            <div className="stack" style={{ gap: '0.25rem' }}>
                              {resp.contentTypes.map((ct) => (
                                <div key={ct.mediaType}>
                                  <code dir="ltr">
                                    {ct.tree ? ct.tree.typeLabel : ct.mediaType}
                                  </code>
                                  {ct.ref && (
                                    <span className="meta" dir="ltr" style={{ marginInlineStart: '0.4rem' }}>
                                      ({ct.mediaType})
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="meta">{ui.noContentLabel}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Code Snippet Generator */}
          <div className="stack" style={{ gap: '0.45rem' }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconTerminal2 size={17} aria-hidden />
                <strong style={{ fontSize: '0.96rem' }}>{ui.snippetsHeading}</strong>
              </span>
              <div className="actions" role="group" aria-label={ui.snippetsHeading}>
                {(['curl', 'fetch', 'python'] as SnippetLang[]).map((sl) => (
                  <button
                    key={sl}
                    type="button"
                    className={snippetLang === sl ? 'btn primary' : 'btn'}
                    onClick={() => onSnippetLangChange(sl)}
                  >
                    {sl === 'curl'
                      ? ui.snippetCurl
                      : sl === 'fetch'
                        ? ui.snippetFetch
                        : ui.snippetPython}
                  </button>
                ))}
              </div>
            </div>
            <pre dir="ltr" className="output" style={{ overflowX: 'auto', maxHeight: '280px' }}>
              {snippet}
            </pre>
            <div className="actions">
              <Copy common={common} text={snippet}>
                {snippetLang === 'curl'
                  ? ui.copyCurl
                  : snippetLang === 'fetch'
                    ? ui.copyFetch
                    : ui.copyPython}
              </Copy>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SchemaCard({
  entry,
  expanded,
  onToggle,
  sampleJson,
  lang,
  ui,
  common,
}: {
  entry: ParsedSchemaEntry;
  expanded: boolean;
  onToggle: () => void;
  sampleJson: string;
  lang: AppProps['lang'];
  ui: Record<string, string>;
  common: AppProps['common'];
}) {
  return (
    <div className="panel stack" style={{ padding: '0.85rem 1rem', gap: '0.6rem' }}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '0.45rem 0.75rem',
          width: '100%',
          background: 'transparent',
          border: 'none',
          padding: 0,
          cursor: 'pointer',
          textAlign: 'start',
          color: 'inherit',
        }}
      >
        <code dir="ltr" style={{ fontWeight: 700, fontSize: '0.96rem' }}>
          {entry.name}
        </code>
        <span className="meta" dir="ltr">
          {entry.typeLabel}
        </span>
        <span className="meta">
          {fillTemplate(ui.schemaMetaCounts, {
            props: formatNumber(lang, entry.propertyCount),
            req: formatNumber(lang, entry.requiredCount),
          })}
        </span>
        <span style={{ marginInlineStart: 'auto', display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
          {entry.usedByCount > 0 ? (
            <span className="meta">
              {fillTemplate(ui.schemaUsedBy, { count: formatNumber(lang, entry.usedByCount) })}
            </span>
          ) : (
            <span
              style={{
                fontSize: '0.74rem',
                fontWeight: 700,
                color: '#d97706',
                border: '1px solid #d97706',
                borderRadius: '4px',
                padding: '0.06rem 0.35rem',
              }}
            >
              {ui.schemaUnusedBadge}
            </span>
          )}
          {expanded ? (
            <IconChevronDown size={18} aria-hidden />
          ) : (
            <IconChevronRight size={18} aria-hidden />
          )}
        </span>
      </button>

      {expanded && (
        <div className="stack" style={{ borderTop: '1px solid var(--line)', paddingTop: '0.75rem' }}>
          <div className="meta" dir="ltr">
            $ref: <code>{entry.ref}</code>
          </div>
          {entry.description && <p style={{ margin: 0 }}>{entry.description}</p>}
          {entry.usedByEndpoints.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
              <span className="meta">{ui.schemaReferencedIn}:</span>
              {entry.usedByEndpoints.map((ep) => (
                <code key={ep} dir="ltr" style={{ fontSize: '0.78rem' }}>
                  {ep}
                </code>
              ))}
            </div>
          )}
          <div
            style={{
              border: '1px solid var(--line)',
              borderRadius: '8px',
              padding: '0.65rem 0.85rem',
              overflowX: 'auto',
            }}
          >
            <SchemaTreeView node={entry.tree} ui={ui} />
          </div>
          {sampleJson && (
            <div className="stack" style={{ gap: '0.35rem' }}>
              <strong style={{ fontSize: '0.9rem' }}>{ui.schemaSampleHeading}</strong>
              <pre dir="ltr" className="output" style={{ overflowX: 'auto', maxHeight: '240px' }}>
                {sampleJson}
              </pre>
              <div className="actions">
                <Copy common={common} text={sampleJson}>
                  {ui.copyJson}
                </Copy>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [sourceText, setSourceText] = useState<string>(SAMPLE_OPENAPI_YAML);
  const [activeTab, setActiveTab] = useState<TabId>('explorer');

  // Explorer filters
  const [selectedTag, setSelectedTag] = useState<string>('ALL');
  const [selectedMethod, setSelectedMethod] = useState<HttpMethod | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedEndpointIds, setExpandedEndpointIds] = useState<Set<string>>(
    () => new Set(['get:/tasks', 'post:/tasks']),
  );
  const [snippetLang, setSnippetLang] = useState<SnippetLang>('curl');

  // Converter options
  const [targetFormat, setTargetFormat] = useState<TargetFormat>('json');
  const [indent, setIndent] = useState<2 | 4>(2);
  const [sortKeys, setSortKeys] = useState<boolean>(false);
  const [minifyJson, setMinifyJson] = useState<boolean>(false);

  // Schemas tab state
  const [schemaSearch, setSchemaSearch] = useState<string>('');
  const [expandedSchemas, setExpandedSchemas] = useState<Set<string>>(() => new Set(['Task']));

  // File upload state
  const [uploadedName, setUploadedName] = useState<string>('');
  const [fileError, setFileError] = useState<'' | 'limit' | 'read'>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => parseSpecText(sourceText), [sourceText]);
  const spec = useMemo(
    () => (parsed.ok ? parseOpenApiSpec(parsed.data) : null),
    [parsed],
  );

  const convertedYaml = useMemo(
    () => (parsed.ok ? stringifyYaml(parsed.data, { indent, sortKeys }) : ''),
    [parsed, indent, sortKeys],
  );
  const convertedJson = useMemo(
    () => (parsed.ok ? stringifyJson(parsed.data, { indent, minify: minifyJson, sortKeys }) : ''),
    [parsed, indent, minifyJson, sortKeys],
  );
  const activeConvertedOutput = targetFormat === 'yaml' ? convertedYaml : convertedJson;
  const convertedBytes = useMemo(
    () => (activeConvertedOutput ? utf8ByteLength(activeConvertedOutput) : 0),
    [activeConvertedOutput],
  );

  const filteredEndpoints = useMemo(() => {
    if (!spec) return [];
    const q = searchQuery.trim().toLowerCase();
    return spec.endpoints.filter((ep) => {
      if (selectedTag !== 'ALL' && !ep.tags.includes(selectedTag)) return false;
      if (selectedMethod !== 'ALL' && ep.method !== selectedMethod) return false;
      if (q) {
        const hay = `${ep.path} ${ep.summary} ${ep.operationId} ${ep.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [spec, selectedTag, selectedMethod, searchQuery]);

  const filteredSchemas = useMemo(() => {
    if (!spec) return [];
    const q = schemaSearch.trim().toLowerCase();
    if (!q) return spec.schemas;
    return spec.schemas.filter(
      (s) => s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q),
    );
  }, [spec, schemaSearch]);

  const schemaSamples = useMemo(() => {
    const map = new Map<string, string>();
    if (!parsed.ok || !spec) return map;
    for (const s of spec.schemas) {
      map.set(s.name, JSON.stringify(synthesizeSample(parsed.data, s.raw), null, 2));
    }
    return map;
  }, [parsed, spec]);

  const toggleEndpoint = (id: string) => {
    setExpandedEndpointIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSchema = (name: string) => {
    setExpandedSchemas((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const handleLoadSample = () => {
    setSourceText(SAMPLE_OPENAPI_YAML);
    setSelectedTag('ALL');
    setSelectedMethod('ALL');
    setSearchQuery('');
    setUploadedName('');
    setFileError('');
    setExpandedEndpointIds(new Set(['get:/tasks', 'post:/tasks']));
    setExpandedSchemas(new Set(['Task']));
  };

  const handleClear = () => {
    setSourceText('');
    setUploadedName('');
    setFileError('');
    setActiveTab('converter');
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
      const text = typeof reader.result === 'string' ? reader.result : '';
      setSourceText(text);
      setUploadedName(file.name);
      setSelectedTag('ALL');
      setSelectedMethod('ALL');
      setSearchQuery('');
      setExpandedEndpointIds(new Set());
      setExpandedSchemas(new Set());
      if (file.name.toLowerCase().endsWith('.json')) {
        setTargetFormat('yaml');
      } else {
        setTargetFormat('json');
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

  const handleSwapFormat = () => {
    if (!parsed.ok) return;
    const nextSource = activeConvertedOutput;
    const nextTarget: TargetFormat = targetFormat === 'yaml' ? 'json' : 'yaml';
    setSourceText(nextSource);
    setTargetFormat(nextTarget);
  };

  const byteDelta = parsed.ok ? convertedBytes - parsed.inputBytes : 0;
  const byteRatio = parsed.ok && parsed.inputBytes > 0 ? byteDelta / parsed.inputBytes : 0;
  const lintTotal = spec ? spec.lint.length : 0;

  return (
    <div className="stack">
      {/* Header Summary & Actions */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.6rem 1rem', alignItems: 'flex-start' }}>
          <div className="stack" style={{ gap: '0.25rem', flex: '1 1 240px', minWidth: 0 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
              <h2 style={{ margin: 0, wordBreak: 'break-word' }}>
                {spec?.title || ui.untitledApi}
              </h2>
              {spec && (
                <span
                  dir="ltr"
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    padding: '0.15rem 0.5rem',
                    borderRadius: '999px',
                    border: '1px solid var(--line)',
                  }}
                >
                  {getVersionLabel(spec.versionKind, spec.versionRaw, ui)}
                </span>
              )}
              {spec?.apiVersion && (
                <span className="meta" dir="ltr">
                  v{spec.apiVersion}
                </span>
              )}
            </div>
            {spec?.description && (
              <p className="meta" style={{ margin: 0 }}>
                {spec.description}
              </p>
            )}
            {spec?.primaryServerUrl && (
              <p className="meta" style={{ margin: 0 }}>
                {ui.serverLabel}: <code dir="ltr">{spec.primaryServerUrl}</code>
              </p>
            )}
          </div>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.yaml,.yml,application/json,text/yaml,text/plain"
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
              {ui.uploadSpec}
            </button>
            <button type="button" className="btn" onClick={handleLoadSample}>
              <IconRefresh size={17} aria-hidden />
              {ui.loadSample}
            </button>
            <button type="button" className="btn" disabled={!sourceText} onClick={handleClear}>
              <IconTrash size={17} aria-hidden />
              {ui.clearSpec}
            </button>
          </div>
        </div>

        {uploadedName && !fileError && (
          <p className="meta" style={{ margin: 0 }}>
            {ui.uploadedFileLabel}: <strong dir="ltr">{uploadedName}</strong>
          </p>
        )}
        {fileError === 'limit' && <p role="alert">{ui.errorFileLimit}</p>}
        {fileError === 'read' && <p role="alert">{ui.errorFileRead}</p>}

        <div className="pair">
          <div className="stat">
            <span>{ui.statEndpoints}</span>
            <strong>{spec ? formatNumber(lang, spec.stats.endpointCount) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statSchemas}</span>
            <strong>{spec ? formatNumber(lang, spec.stats.schemaCount) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statHealthScore}</span>
            <strong dir="ltr">
              {spec ? `${formatNumber(lang, spec.stats.healthScore)}/100` : '—'}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statLintIssues}</span>
            <strong>{spec ? formatNumber(lang, lintTotal) : '—'}</strong>
          </div>
        </div>
      </div>

      {/* Main Navigation Tabs */}
      <div className="actions" role="tablist" aria-label={ui.tabsAriaLabel} style={{ flexWrap: 'wrap' }}>
        <button
          type="button"
          role="tab"
          className={activeTab === 'explorer' ? 'btn primary' : 'btn'}
          aria-selected={activeTab === 'explorer'}
          onClick={() => setActiveTab('explorer')}
        >
          <IconListDetails size={17} aria-hidden />
          {ui.tabExplorer}
        </button>
        <button
          type="button"
          role="tab"
          className={activeTab === 'converter' ? 'btn primary' : 'btn'}
          aria-selected={activeTab === 'converter'}
          onClick={() => setActiveTab('converter')}
        >
          <IconArrowsExchange size={17} aria-hidden />
          {ui.tabConverter}
        </button>
        <button
          type="button"
          role="tab"
          className={activeTab === 'schemas' ? 'btn primary' : 'btn'}
          aria-selected={activeTab === 'schemas'}
          onClick={() => setActiveTab('schemas')}
        >
          <IconStack2 size={17} aria-hidden />
          {ui.tabSchemas}
        </button>
        <button
          type="button"
          role="tab"
          className={activeTab === 'linter' ? 'btn primary' : 'btn'}
          aria-selected={activeTab === 'linter'}
          onClick={() => setActiveTab('linter')}
        >
          <IconShieldCheck size={17} aria-hidden />
          {ui.tabLinter}
          {spec && lintTotal > 0 ? ` (${formatNumber(lang, lintTotal)})` : ''}
        </button>
      </div>

      {/* Parse Error Banner */}
      {!parsed.ok && activeTab !== 'converter' && (
        <div className="panel stack" role="alert">
          <div className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem', flexWrap: 'wrap' }}>
            <IconAlertTriangle size={18} aria-hidden />
            <strong>
              {ui.errorHeading} —{' '}
              {fillTemplate(ui.errorLocation, {
                line: formatNumber(lang, parsed.error.line),
                col: formatNumber(lang, parsed.error.col),
              })}
            </strong>
          </div>
          <p style={{ margin: 0 }}>{getErrorText(parsed.error, ui)}</p>
          <div className="actions">
            <button type="button" className="btn primary" onClick={() => setActiveTab('converter')}>
              <IconCode size={17} aria-hidden />
              {ui.openEditorBtn}
            </button>
          </div>
        </div>
      )}

      {/* Tab 1: Explorer */}
      {activeTab === 'explorer' && spec && (
        <div className="stack">
          <MethodsBreakdownBar
            methodCounts={spec.methodCounts}
            total={spec.stats.endpointCount}
            lang={lang}
            ui={ui}
          />

          <div className="panel stack">
            <div className="pair">
              <label>
                {ui.searchEndpointsLabel}
                <input
                  type="search"
                  placeholder={ui.searchEndpointsPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </label>
              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.methodFilterLabel}</span>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={selectedMethod === 'ALL' ? 'btn primary' : 'btn'}
                    onClick={() => setSelectedMethod('ALL')}
                  >
                    {ui.filterAll}
                  </button>
                  {(['get', 'post', 'put', 'patch', 'delete'] as HttpMethod[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={selectedMethod === m ? 'btn primary' : 'btn'}
                      onClick={() => setSelectedMethod(m)}
                    >
                      {m.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {spec.tags.length > 0 && (
              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.tagFilterLabel}</span>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={selectedTag === 'ALL' ? 'btn primary' : 'btn'}
                    onClick={() => setSelectedTag('ALL')}
                  >
                    {ui.filterAll} ({formatNumber(lang, spec.stats.endpointCount)})
                  </button>
                  {spec.tags.map((tag) => (
                    <button
                      key={tag.name}
                      type="button"
                      className={selectedTag === tag.name ? 'btn primary' : 'btn'}
                      onClick={() => setSelectedTag(tag.name)}
                    >
                      {tag.name} ({formatNumber(lang, tag.count)})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span className="meta">
                {fillTemplate(ui.showingEndpoints, {
                  shown: formatNumber(lang, filteredEndpoints.length),
                  total: formatNumber(lang, spec.stats.endpointCount),
                })}
              </span>
              <div className="actions">
                <Copy common={common} text={convertedYaml}>
                  {ui.copyYaml}
                </Copy>
                <Copy common={common} text={convertedJson}>
                  {ui.copyJson}
                </Copy>
              </div>
            </div>

            {filteredEndpoints.length === 0 ? (
              <div className="panel">
                <p className="meta" style={{ margin: 0 }}>
                  {ui.noMatchingEndpoints}
                </p>
              </div>
            ) : (
              filteredEndpoints.map((endpoint) => (
                <EndpointCard
                  key={endpoint.id}
                  endpoint={endpoint}
                  expanded={expandedEndpointIds.has(endpoint.id)}
                  onToggle={() => toggleEndpoint(endpoint.id)}
                  snippetLang={snippetLang}
                  onSnippetLangChange={setSnippetLang}
                  ui={ui}
                  common={common}
                />
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 2: JSON <-> YAML Converter */}
      {activeTab === 'converter' && (
        <div className="split">
          <div className="stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <label htmlFor="openapi-source-input">
                {ui.sourceInputLabel}
                {parsed.ok && (
                  <span className="meta" style={{ marginInlineStart: '0.45rem' }}>
                    ({parsed.format.toUpperCase()})
                  </span>
                )}
              </label>
              <button
                type="button"
                className="btn"
                disabled={!parsed.ok}
                onClick={handleSwapFormat}
              >
                <IconArrowsExchange size={16} aria-hidden />
                {ui.swapIntoEditor}
              </button>
            </div>
            <textarea
              id="openapi-source-input"
              dir="ltr"
              rows={18}
              spellCheck={false}
              placeholder={ui.sourcePlaceholder}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
            />
            <p className="meta" style={{ margin: 0 }}>
              {ui.privacyNote}
            </p>
          </div>

          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <div className="actions" role="group" aria-label={ui.targetFormatLabel}>
                <button
                  type="button"
                  className={targetFormat === 'yaml' ? 'btn primary' : 'btn'}
                  onClick={() => setTargetFormat('yaml')}
                >
                  {ui.formatYaml}
                </button>
                <button
                  type="button"
                  className={targetFormat === 'json' ? 'btn primary' : 'btn'}
                  onClick={() => setTargetFormat('json')}
                >
                  {ui.formatJson}
                </button>
              </div>
              {parsed.ok && (
                <span className="meta" dir="ltr">
                  {fillTemplate(ui.sizeComparison, {
                    input: formatNumber(lang, parsed.inputBytes),
                    output: formatNumber(lang, convertedBytes),
                    delta: `${byteDelta > 0 ? '+' : ''}${formatPercent(lang, byteRatio)}`,
                  })}
                </span>
              )}
            </div>

            <div className="pair">
              <label>
                {ui.indentLabel}
                <select
                  value={String(indent)}
                  onChange={(e) => setIndent(Number(e.target.value) === 4 ? 4 : 2)}
                >
                  <option value="2">{ui.indent2}</option>
                  <option value="4">{ui.indent4}</option>
                </select>
              </label>
              <div className="stack" style={{ gap: '0.35rem', alignSelf: 'end', paddingBottom: '0.35rem' }}>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={sortKeys}
                    onChange={(e) => setSortKeys(e.target.checked)}
                  />
                  {ui.sortKeysLabel}
                </label>
                {targetFormat === 'json' && (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={minifyJson}
                      onChange={(e) => setMinifyJson(e.target.checked)}
                    />
                    {ui.minifyJsonLabel}
                  </label>
                )}
              </div>
            </div>

            {!parsed.ok ? (
              <div className="stack" role="alert">
                <div className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                  <IconAlertTriangle size={18} aria-hidden />
                  <strong>
                    {ui.errorHeading} —{' '}
                    {fillTemplate(ui.errorLocation, {
                      line: formatNumber(lang, parsed.error.line),
                      col: formatNumber(lang, parsed.error.col),
                    })}
                  </strong>
                </div>
                <p style={{ margin: 0 }}>{getErrorText(parsed.error, ui)}</p>
              </div>
            ) : (
              <>
                {parsed.tabIndentWarning && (
                  <p className="meta" role="status" style={{ margin: 0, color: '#d97706' }}>
                    {ui.tabIndentNote}
                  </p>
                )}
                <pre dir="ltr" className="output" style={{ overflowX: 'auto', maxHeight: '420px' }}>
                  {activeConvertedOutput}
                </pre>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <Copy common={common} text={activeConvertedOutput}>
                    {targetFormat === 'yaml' ? ui.copyYaml : ui.copyJson}
                  </Copy>
                  <Download
                    common={common}
                    text={activeConvertedOutput}
                    name={targetFormat === 'yaml' ? 'openapi.yaml' : 'openapi.json'}
                    type={targetFormat === 'yaml' ? 'application/x-yaml' : 'application/json'}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Schemas ($ref) */}
      {activeTab === 'schemas' && spec && (
        <div className="stack">
          <div className="panel">
            <label>
              {ui.searchSchemasLabel}
              <input
                type="search"
                placeholder={ui.searchSchemasPlaceholder}
                value={schemaSearch}
                onChange={(e) => setSchemaSearch(e.target.value)}
              />
            </label>
          </div>
          {filteredSchemas.length === 0 ? (
            <div className="panel">
              <p className="meta" style={{ margin: 0 }}>
                {ui.noSchemasFound}
              </p>
            </div>
          ) : (
            filteredSchemas.map((entry) => (
              <SchemaCard
                key={entry.name}
                entry={entry}
                expanded={expandedSchemas.has(entry.name)}
                onToggle={() => toggleSchema(entry.name)}
                sampleJson={schemaSamples.get(entry.name) ?? ''}
                lang={lang}
                ui={ui}
                common={common}
              />
            ))
          )}
        </div>
      )}

      {/* Tab 4: Linter */}
      {activeTab === 'linter' && spec && (
        <div className="stack">
          <div className="panel stack">
            <HealthGauge score={spec.stats.healthScore} lang={lang} ui={ui} />
            <div className="pair">
              <div className="stat">
                <span>{ui.severityError}</span>
                <strong style={{ color: spec.stats.errorCount > 0 ? '#dc2626' : 'inherit' }}>
                  {formatNumber(lang, spec.stats.errorCount)}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.severityWarning}</span>
                <strong style={{ color: spec.stats.warningCount > 0 ? '#d97706' : 'inherit' }}>
                  {formatNumber(lang, spec.stats.warningCount)}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.severityInfo}</span>
                <strong>{formatNumber(lang, spec.stats.infoCount)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statDeprecated}</span>
                <strong>{formatNumber(lang, spec.stats.deprecatedCount)}</strong>
              </div>
            </div>
          </div>

          <div className="panel stack">
            <div className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
              {spec.lint.length === 0 ? (
                <IconCircleCheck size={18} aria-hidden />
              ) : (
                <IconAlertTriangle size={18} aria-hidden />
              )}
              <h3 style={{ margin: 0 }}>{ui.linterIssuesHeading}</h3>
            </div>
            {spec.lint.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.linterAllClear}
              </p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{ui.colSeverity}</th>
                      <th scope="col">{ui.colRule}</th>
                      <th scope="col">{ui.colLocation}</th>
                      <th scope="col">{ui.colParamDesc}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {spec.lint.map((issue, i) => (
                      <tr key={`${issue.code}-${issue.location}-${i}`}>
                        <td>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              color: SEVERITY_COLORS[issue.severity],
                              fontWeight: 700,
                              fontSize: '0.82rem',
                            }}
                          >
                            {issue.severity === 'info' ? (
                              <IconInfoCircle size={15} aria-hidden />
                            ) : (
                              <IconAlertTriangle size={15} aria-hidden />
                            )}
                            {getSeverityLabel(issue.severity, ui)}
                          </span>
                        </td>
                        <td>
                          <strong>{getLintTitle(issue.code, ui)}</strong>
                        </td>
                        <td>
                          <code dir="ltr">{issue.location}</code>
                        </td>
                        <td>{getLintDetail(issue, ui)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {spec.securitySchemes.length > 0 && (
            <div className="panel stack">
              <div className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                <IconLock size={18} aria-hidden />
                <h3 style={{ margin: 0 }}>{ui.securitySchemesHeading}</h3>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{ui.colParamName}</th>
                      <th scope="col">{ui.colParamType}</th>
                      <th scope="col">{ui.colScheme}</th>
                      <th scope="col">{ui.colParamDesc}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {spec.securitySchemes.map((sec) => (
                      <tr key={sec.name}>
                        <td>
                          <code dir="ltr">{sec.name}</code>
                        </td>
                        <td>
                          <code dir="ltr">{sec.type}</code>
                        </td>
                        <td>
                          <code dir="ltr">
                            {[sec.scheme, sec.bearerFormat, sec.inLocation].filter(Boolean).join(' · ') || '—'}
                          </code>
                        </td>
                        <td>{sec.description || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
