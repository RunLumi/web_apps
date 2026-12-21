import { useEffect, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCode,
  IconFileCode,
  IconInfoCircle,
  IconListDetails,
  IconRefresh,
  IconTable,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_FORMAT_OPTIONS,
  GRAPHQL_PRESETS,
  processGraphQL,
  type AnalysisWarning,
  type DepthBucket,
  type FormatOptions,
  type GraphQLErrorCode,
  type PresetId,
  type SchemaFieldInfo,
  type SchemaSummary,
  type SchemaTypeInfo,
  type SchemaTypeKind,
} from './graphql';

type OutputMode = 'format' | 'minify' | 'schema';

type SchemaFilter =
  | 'all'
  | 'queries'
  | 'mutations'
  | 'subscriptions'
  | 'object'
  | 'input'
  | 'enum'
  | 'interface'
  | 'union'
  | 'scalar';

function formatErrorText(
  code: GraphQLErrorCode,
  detail: string | undefined,
  ui: Record<string, string>,
): string {
  const safeDetail = detail ?? '';
  switch (code) {
    case 'empty':
      return ui.errEmpty;
    case 'too_large':
      return ui.errTooLarge;
    case 'too_many_tokens':
      return ui.errTooManyTokens;
    case 'max_depth':
      return ui.errMaxDepth;
    case 'unterminated_string':
      return ui.errUnterminatedString;
    case 'unterminated_block_string':
      return ui.errUnterminatedBlockString;
    case 'invalid_char':
      return ui.errInvalidChar.replace('{detail}', safeDetail);
    case 'invalid_number':
      return ui.errInvalidNumber;
    case 'invalid_escape':
      return ui.errInvalidEscape;
    case 'expected_token':
      return ui.errExpectedToken.replace('{detail}', safeDetail);
    case 'unexpected_token':
      return ui.errUnexpectedToken.replace('{detail}', safeDetail);
    case 'expected_name':
      return ui.errExpectedName;
    case 'expected_type':
      return ui.errExpectedType;
    case 'expected_value':
      return ui.errExpectedValue;
    case 'expected_selection':
      return ui.errExpectedSelection;
  }
}

function formatWarningText(warning: AnalysisWarning, ui: Record<string, string>): string {
  switch (warning.code) {
    case 'circular_fragment':
      return ui.warnCircularFragment.replace('{subject}', warning.subject);
    case 'undefined_fragment':
      return ui.warnUndefinedFragment.replace('{subject}', warning.subject);
    case 'unused_fragment':
      return ui.warnUnusedFragment.replace('{subject}', warning.subject);
    case 'unused_variable':
      return ui.warnUnusedVariable
        .replace('{subject}', warning.subject)
        .replace('{detail}', warning.detail ?? '');
    case 'undeclared_variable':
      return ui.warnUndeclaredVariable
        .replace('{subject}', warning.subject)
        .replace('{detail}', warning.detail ?? '');
    case 'deep_query':
      return ui.warnDeepQuery.replace('{subject}', warning.subject);
    case 'high_alias_count':
      return ui.warnHighAliases.replace('{subject}', warning.subject);
  }
}

function kindBadgeLabel(kind: SchemaTypeKind, ui: Record<string, string>): string {
  switch (kind) {
    case 'object':
      return ui.schemaKindObject;
    case 'input':
      return ui.schemaKindInput;
    case 'enum':
      return ui.schemaKindEnum;
    case 'interface':
      return ui.schemaKindInterface;
    case 'union':
      return ui.schemaKindUnion;
    case 'scalar':
      return ui.schemaKindScalar;
  }
}

function kindBadgeColor(kind: SchemaTypeKind): { bg: string; fg: string } {
  switch (kind) {
    case 'object':
      return { bg: 'rgba(37, 99, 235, 0.14)', fg: '#1d4ed8' };
    case 'input':
      return { bg: 'rgba(124, 58, 237, 0.14)', fg: '#6d28d9' };
    case 'enum':
      return { bg: 'rgba(217, 119, 6, 0.14)', fg: '#b45309' };
    case 'interface':
      return { bg: 'rgba(13, 148, 136, 0.14)', fg: '#0f766e' };
    case 'union':
      return { bg: 'rgba(219, 39, 119, 0.14)', fg: '#be185d' };
    case 'scalar':
      return { bg: 'rgba(71, 85, 105, 0.16)', fg: '#334155' };
  }
}

function riskBadgeStyle(level: 'low' | 'moderate' | 'high'): { bg: string; fg: string } {
  if (level === 'high') return { bg: 'rgba(220, 38, 38, 0.14)', fg: '#b91c1c' };
  if (level === 'moderate') return { bg: 'rgba(217, 119, 6, 0.16)', fg: '#b45309' };
  return { bg: 'rgba(22, 163, 74, 0.14)', fg: '#15803d' };
}

function DepthBreakdownChart({
  buckets,
  lang,
  ui,
}: {
  buckets: DepthBucket[];
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  if (buckets.length === 0) {
    return <p className="meta">{ui.depthChartEmpty}</p>;
  }

  const maxFields = Math.max(1, ...buckets.map((b) => b.fields));
  const barHeight = 22;
  const rowGap = 10;
  const padTop = 10;
  const labelWidth = 68;
  const valueWidth = 76;
  const chartWidth = 420;
  const barMaxWidth = chartWidth - labelWidth - valueWidth - 16;
  const svgHeight = padTop * 2 + buckets.length * barHeight + Math.max(0, buckets.length - 1) * rowGap;

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <svg
        role="img"
        aria-label={ui.depthChartAria}
        viewBox={`0 0 ${chartWidth} ${svgHeight}`}
        style={{ width: '100%', maxWidth: `${chartWidth}px`, height: 'auto', display: 'block' }}
      >
        {buckets.map((bucket, idx) => {
          const y = padTop + idx * (barHeight + rowGap);
          const w = Math.max(6, Math.round((bucket.fields / maxFields) * barMaxWidth));
          const fill = bucket.depth >= 6 ? '#dc2626' : bucket.depth >= 4 ? '#d97706' : 'var(--accent)';
          const levelText = ui.depthLevelLabel.replace('{depth}', formatNumber(lang, bucket.depth));
          const countText = ui.depthFieldsCount.replace('{count}', formatNumber(lang, bucket.fields));
          return (
            <g key={bucket.depth}>
              <text
                x={0}
                y={y + barHeight / 2 + 4}
                fontSize={12}
                fill="currentColor"
                style={{ opacity: 0.85 }}
              >
                {levelText}
              </text>
              <rect
                x={labelWidth}
                y={y}
                width={barMaxWidth}
                height={barHeight}
                rx={6}
                fill="currentColor"
                style={{ opacity: 0.08 }}
              />
              <rect
                x={labelWidth}
                y={y}
                width={w}
                height={barHeight}
                rx={6}
                fill={fill}
              />
              <text
                x={labelWidth + barMaxWidth + 10}
                y={y + barHeight / 2 + 4}
                fontSize={12}
                fill="currentColor"
                fontWeight={600}
              >
                {countText}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function SchemaFieldList({
  fields,
  ui,
}: {
  fields: SchemaFieldInfo[];
  ui: Record<string, string>;
}) {
  if (fields.length === 0) {
    return <p className="meta">{ui.schemaNoFields}</p>;
  }
  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      {fields.map((field) => (
        <div
          key={field.name}
          style={{
            padding: '0.55rem 0.7rem',
            borderRadius: '8px',
            border: '1px solid var(--border, rgba(128,128,128,0.22))',
            background: 'var(--bg, transparent)',
          }}
        >
          <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <code dir="ltr" style={{ fontWeight: 600, fontSize: '0.9rem' }}>
              {field.name}
              {field.args.length > 0 && (
                <span style={{ fontWeight: 400, opacity: 0.82 }}>
                  (
                  {field.args
                    .map((a) => `${a.name}: ${a.type}${a.defaultValue ? ` = ${a.defaultValue}` : ''}`)
                    .join(', ')}
                  )
                </span>
              )}
              <span style={{ opacity: 0.65 }}>: </span>
              <span style={{ color: 'var(--accent)' }}>{field.type}</span>
            </code>
            {field.isDeprecated && (
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  padding: '0.12rem 0.45rem',
                  borderRadius: '999px',
                  background: 'rgba(217, 119, 6, 0.16)',
                  color: '#b45309',
                }}
              >
                {ui.schemaDeprecatedBadge}
              </span>
            )}
          </div>
          {field.description && (
            <p className="meta" style={{ margin: '0.25rem 0 0', fontSize: '0.82rem' }}>
              {field.description}
            </p>
          )}
          {field.isDeprecated && field.deprecationReason && (
            <p className="meta" style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: '#b45309' }}>
              {field.deprecationReason}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

function SchemaExplorerView({
  schema,
  lang,
  ui,
}: {
  schema: SchemaSummary;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const [filter, setFilter] = useState<SchemaFilter>('all');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  const normalizedQuery = search.trim().toLowerCase();

  const matchesSearch = (text: string): boolean => {
    if (!normalizedQuery) return true;
    return text.toLowerCase().includes(normalizedQuery);
  };

  const operationCards = useMemo(() => {
    if (filter === 'queries') {
      return schema.queries.filter(
        (f) =>
          matchesSearch(f.name) ||
          matchesSearch(f.type) ||
          matchesSearch(f.description ?? '') ||
          f.args.some((a) => matchesSearch(a.name) || matchesSearch(a.type)),
      );
    }
    if (filter === 'mutations') {
      return schema.mutations.filter(
        (f) =>
          matchesSearch(f.name) ||
          matchesSearch(f.type) ||
          matchesSearch(f.description ?? '') ||
          f.args.some((a) => matchesSearch(a.name) || matchesSearch(a.type)),
      );
    }
    if (filter === 'subscriptions') {
      return schema.subscriptions.filter(
        (f) =>
          matchesSearch(f.name) ||
          matchesSearch(f.type) ||
          matchesSearch(f.description ?? '') ||
          f.args.some((a) => matchesSearch(a.name) || matchesSearch(a.type)),
      );
    }
    return null;
  }, [schema, filter, normalizedQuery]);

  const filteredTypes = useMemo(() => {
    if (operationCards !== null) return [];
    return schema.types.filter((t) => {
      if (filter !== 'all' && t.kind !== filter) return false;
      if (!normalizedQuery) return true;
      if (matchesSearch(t.name) || matchesSearch(t.description ?? '')) return true;
      if (t.unionMembers.some(matchesSearch)) return true;
      if (t.enumValues.some((v) => matchesSearch(v.name) || matchesSearch(v.description ?? ''))) return true;
      if (
        t.fields.some(
          (f) =>
            matchesSearch(f.name) ||
            matchesSearch(f.type) ||
            matchesSearch(f.description ?? '') ||
            f.args.some((a) => matchesSearch(a.name) || matchesSearch(a.type)),
        )
      ) {
        return true;
      }
      return false;
    });
  }, [schema, filter, normalizedQuery, operationCards]);

  if (schema.totalTypes === 0) {
    return (
      <div className="panel">
        <p className="meta" style={{ margin: 0 }}>
          {ui.schemaEmpty}
        </p>
      </div>
    );
  }

  const filterButtons: Array<{ id: SchemaFilter; label: string; count: number }> = [
    { id: 'all', label: ui.schemaFilterAll, count: schema.totalTypes },
    { id: 'queries', label: ui.schemaFilterQueries, count: schema.queries.length },
    { id: 'mutations', label: ui.schemaFilterMutations, count: schema.mutations.length },
    { id: 'subscriptions', label: ui.schemaFilterSubscriptions, count: schema.subscriptions.length },
    { id: 'object', label: ui.schemaFilterObjects, count: schema.objectCount },
    { id: 'input', label: ui.schemaFilterInputs, count: schema.inputCount },
    { id: 'enum', label: ui.schemaFilterEnums, count: schema.enumCount },
    { id: 'interface', label: ui.schemaFilterInterfaces, count: schema.interfaceCount },
    { id: 'union', label: ui.schemaFilterUnions, count: schema.unionCount },
    { id: 'scalar', label: ui.schemaFilterScalars, count: schema.scalarCount },
  ];

  const statsLine = ui.schemaStatsSummary
    .replace('{types}', formatNumber(lang, schema.totalTypes))
    .replace('{queries}', formatNumber(lang, schema.queries.length))
    .replace('{mutations}', formatNumber(lang, schema.mutations.length))
    .replace('{deprecated}', formatNumber(lang, schema.deprecatedCount));

  return (
    <div className="stack" style={{ gap: '0.85rem' }}>
      <p className="meta" style={{ margin: 0 }}>
        {statsLine}
      </p>

      <label className="stack" style={{ gap: '0.3rem' }}>
        <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{ui.schemaSearchLabel}</span>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={ui.schemaSearchPlaceholder}
          style={{ width: '100%' }}
        />
      </label>

      <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
        {filterButtons.map((btn) => (
          <button
            key={btn.id}
            type="button"
            className={filter === btn.id ? 'btn primary' : 'btn'}
            style={{ fontSize: '0.82rem', padding: '0.35rem 0.65rem' }}
            onClick={() => setFilter(btn.id)}
          >
            {btn.label} ({formatNumber(lang, btn.count)})
          </button>
        ))}
      </div>

      {operationCards !== null ? (
        operationCards.length === 0 ? (
          <p className="meta">{ui.schemaNoMatches}</p>
        ) : (
          <SchemaFieldList fields={operationCards} ui={ui} />
        )
      ) : filteredTypes.length === 0 ? (
        <p className="meta">{ui.schemaNoMatches}</p>
      ) : (
        <div className="stack" style={{ gap: '0.65rem' }}>
          {filteredTypes.map((typeItem: SchemaTypeInfo, idx) => {
            const cardKey = `${typeItem.kind}:${typeItem.name}:${idx}`;
            const isOpen = expanded === null ? idx < 4 : expanded === cardKey;
            const badge = kindBadgeColor(typeItem.kind);
            return (
              <div
                key={cardKey}
                className="panel"
                style={{ padding: '0.75rem 0.9rem', display: 'grid', gap: '0.55rem' }}
              >
                <button
                  type="button"
                  onClick={() => setExpanded(isOpen ? '__none__' : cardKey)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    margin: 0,
                    width: '100%',
                    textAlign: 'start',
                    cursor: 'pointer',
                    color: 'inherit',
                  }}
                  aria-expanded={isOpen}
                >
                  <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '0.15rem 0.5rem',
                        borderRadius: '999px',
                        background: badge.bg,
                        color: badge.fg,
                        textTransform: 'uppercase',
                      }}
                    >
                      {kindBadgeLabel(typeItem.kind, ui)}
                    </span>
                    <strong dir="ltr" style={{ fontSize: '1rem' }}>
                      {typeItem.name}
                    </strong>
                    {typeItem.isExtension && (
                      <span className="meta" style={{ fontSize: '0.75rem' }}>
                        ({ui.schemaExtensionBadge})
                      </span>
                    )}
                    {typeItem.isRootType && (
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 600,
                          padding: '0.1rem 0.4rem',
                          borderRadius: '999px',
                          background: 'rgba(22, 163, 74, 0.14)',
                          color: '#15803d',
                        }}
                      >
                        {ui.schemaRootBadge}
                      </span>
                    )}
                    {typeItem.implements.length > 0 && (
                      <span className="meta" dir="ltr" style={{ fontSize: '0.8rem' }}>
                        {ui.schemaImplements} {typeItem.implements.join(' & ')}
                      </span>
                    )}
                  </div>
                </button>

                {typeItem.description && (
                  <p className="meta" style={{ margin: 0, fontSize: '0.85rem' }}>
                    {typeItem.description}
                  </p>
                )}

                {isOpen && (
                  <>
                    {(typeItem.kind === 'object' ||
                      typeItem.kind === 'interface' ||
                      typeItem.kind === 'input') && <SchemaFieldList fields={typeItem.fields} ui={ui} />}

                    {typeItem.kind === 'enum' && (
                      <div className="stack" style={{ gap: '0.35rem' }}>
                        {typeItem.enumValues.map((val) => (
                          <div key={val.name} className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                            <code dir="ltr" style={{ fontWeight: 600 }}>
                              {val.name}
                            </code>
                            {val.isDeprecated && (
                              <span
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 600,
                                  padding: '0.1rem 0.45rem',
                                  borderRadius: '999px',
                                  background: 'rgba(217, 119, 6, 0.16)',
                                  color: '#b45309',
                                }}
                              >
                                {ui.schemaDeprecatedBadge}
                              </span>
                            )}
                            {val.deprecationReason && (
                              <span className="meta" style={{ fontSize: '0.8rem', color: '#b45309' }}>
                                {val.deprecationReason}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {typeItem.kind === 'union' && (
                      <div className="stack" style={{ gap: '0.3rem' }}>
                        <span className="meta" style={{ fontSize: '0.8rem' }}>
                          {ui.schemaUnionOf}
                        </span>
                        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
                          {typeItem.unionMembers.map((member) => (
                            <code
                              key={member}
                              dir="ltr"
                              style={{
                                padding: '0.2rem 0.5rem',
                                borderRadius: '6px',
                                border: '1px solid var(--border, rgba(128,128,128,0.25))',
                                fontSize: '0.85rem',
                              }}
                            >
                              {member}
                            </code>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [input, setInput] = useState<string>(GRAPHQL_PRESETS.orderQuery);
  const [mode, setMode] = useState<OutputMode>('format');
  const [options, setOptions] = useState<FormatOptions>(DEFAULT_FORMAT_OPTIONS);
  const [variablesDraft, setVariablesDraft] = useState<string>('');

  const result = useMemo(() => {
    if (!input.trim()) return null;
    return processGraphQL(input, options);
  }, [input, options]);

  const generatedVarsJson = result && result.ok ? result.variablesStub.json : '';

  useEffect(() => {
    setVariablesDraft(generatedVarsJson);
  }, [generatedVarsJson]);

  const variablesDraftValid = useMemo(() => {
    if (!variablesDraft.trim()) return true;
    try {
      JSON.parse(variablesDraft);
      return true;
    } catch {
      return false;
    }
  }, [variablesDraft]);

  const loadPreset = (id: PresetId) => {
    setInput(GRAPHQL_PRESETS[id]);
    if (id === 'blogSchema') {
      setMode('schema');
    } else if (mode === 'schema') {
      setMode('format');
    }
  };

  const applyFormattedToInput = () => {
    if (result && result.ok) {
      setInput(result.formatted);
    }
  };

  const activeOutputText =
    result && result.ok ? (mode === 'minify' ? result.minified : result.formatted) : '';

  const presetItems: Array<{ id: PresetId; label: string }> = [
    { id: 'orderQuery', label: ui.presetOrderQuery },
    { id: 'createMutation', label: ui.presetCreateMutation },
    { id: 'blogSchema', label: ui.presetBlogSchema },
    { id: 'complexityDemo', label: ui.presetComplexityDemo },
  ];

  return (
    <div className="stack" style={{ gap: '1rem' }}>
      <div className="panel stack" style={{ gap: '0.75rem' }}>
        <div className="row" style={{ gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <strong style={{ fontSize: '0.9rem' }}>{ui.presetsLabel}</strong>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            {presetItems.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                onClick={() => loadPreset(preset.id)}
              >
                <IconFileCode size={16} aria-hidden />
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div
          className="row"
          style={{ gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <div className="actions" role="tablist" aria-label={ui.modeLabel} style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'format'}
              className={mode === 'format' ? 'btn primary' : 'btn'}
              onClick={() => setMode('format')}
            >
              <IconCode size={16} aria-hidden />
              {ui.modeFormat}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'minify'}
              className={mode === 'minify' ? 'btn primary' : 'btn'}
              onClick={() => setMode('minify')}
            >
              <IconRefresh size={16} aria-hidden />
              {ui.modeMinify}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'schema'}
              className={mode === 'schema' ? 'btn primary' : 'btn'}
              onClick={() => setMode('schema')}
            >
              <IconListDetails size={16} aria-hidden />
              {ui.modeSchema}
            </button>
          </div>

          <span className="meta" style={{ fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <IconInfoCircle size={15} aria-hidden />
            {ui.privacyNote}
          </span>
        </div>
      </div>

      <div className="split" style={{ alignItems: 'start', gap: '1rem' }}>
        <section className="panel stack" style={{ gap: '0.75rem', minWidth: 0 }}>
          <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
            <label htmlFor="gql-input" style={{ fontWeight: 700 }}>
              {ui.inputLabel}
            </label>
            <div className="actions" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
              {result && result.ok && (
                <button type="button" className="btn" onClick={applyFormattedToInput}>
                  <IconCode size={16} aria-hidden />
                  {ui.applyFormattedButton}
                </button>
              )}
              <button
                type="button"
                className="btn"
                onClick={() => setInput('')}
                disabled={!input}
              >
                <IconTrash size={16} aria-hidden />
                {ui.clearButton}
              </button>
            </div>
          </div>

          <textarea
            id="gql-input"
            dir="ltr"
            spellCheck={false}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={ui.inputPlaceholder}
            rows={16}
            style={{
              width: '100%',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: '0.86rem',
              lineHeight: 1.5,
              resize: 'vertical',
            }}
          />

          <div
            className="stack"
            style={{
              gap: '0.55rem',
              paddingTop: '0.5rem',
              borderTop: '1px solid var(--border, rgba(128,128,128,0.2))',
            }}
          >
            <div className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
              <IconAdjustments size={16} aria-hidden />
              <strong style={{ fontSize: '0.88rem' }}>{ui.optionsHeading}</strong>
            </div>

            <div className="row" style={{ gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.85rem' }}>
                <span>{ui.indentLabel}</span>
                <select
                  value={options.indentSize}
                  onChange={(e) =>
                    setOptions((prev) => ({
                      ...prev,
                      indentSize: Number(e.target.value) === 4 ? 4 : 2,
                    }))
                  }
                >
                  <option value={2}>{ui.indent2}</option>
                  <option value={4}>{ui.indent4}</option>
                </select>
              </label>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}>
                <input
                  type="checkbox"
                  checked={options.preserveComments}
                  onChange={(e) => setOptions((prev) => ({ ...prev, preserveComments: e.target.checked }))}
                />
                {ui.preserveCommentsLabel}
              </label>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}>
                <input
                  type="checkbox"
                  checked={options.sortFields}
                  onChange={(e) => setOptions((prev) => ({ ...prev, sortFields: e.target.checked }))}
                />
                {ui.sortFieldsLabel}
              </label>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}>
                <input
                  type="checkbox"
                  checked={options.sortArguments}
                  onChange={(e) => setOptions((prev) => ({ ...prev, sortArguments: e.target.checked }))}
                />
                {ui.sortArgsLabel}
              </label>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}>
                <input
                  type="checkbox"
                  checked={options.sortFragments}
                  onChange={(e) => setOptions((prev) => ({ ...prev, sortFragments: e.target.checked }))}
                />
                {ui.sortFragmentsLabel}
              </label>
            </div>
          </div>
        </section>

        <section className="panel stack" style={{ gap: '0.85rem', minWidth: 0 }}>
          {!result && (
            <p className="meta" style={{ margin: 0 }}>
              {ui.emptyState}
            </p>
          )}

          {result && !result.ok && (
            <div role="alert" className="stack" style={{ gap: '0.6rem' }}>
              <div className="row" style={{ gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    padding: '0.2rem 0.6rem',
                    borderRadius: '999px',
                    background: 'rgba(220, 38, 38, 0.14)',
                    color: '#b91c1c',
                  }}
                >
                  <IconX size={15} aria-hidden />
                  {ui.invalidBadge}
                </span>
                <strong>{ui.errorHeading}</strong>
              </div>

              <p style={{ margin: 0, fontWeight: 600 }}>
                {ui.errorLocation
                  .replace('{line}', formatNumber(lang, result.error.line))
                  .replace('{col}', formatNumber(lang, result.error.column))
                  .replace('{offset}', formatNumber(lang, result.error.offset))}
              </p>

              <p style={{ margin: 0, color: '#b91c1c' }}>
                {formatErrorText(result.error.code, result.error.detail, ui)}
              </p>

              {result.error.snippet && (
                <pre
                  dir="ltr"
                  className="output"
                  style={{
                    margin: 0,
                    overflowX: 'auto',
                    fontSize: '0.85rem',
                    lineHeight: 1.45,
                  }}
                >
                  {`${result.error.snippet}\n${result.error.caretLine}`}
                </pre>
              )}
            </div>
          )}

          {result && result.ok && (
            <>
              <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
                <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      padding: '0.2rem 0.6rem',
                      borderRadius: '999px',
                      background: 'rgba(22, 163, 74, 0.14)',
                      color: '#15803d',
                    }}
                  >
                    <IconCheck size={15} aria-hidden />
                    {ui.validBadge}
                  </span>
                  <strong>
                    {mode === 'format'
                      ? ui.outputHeadingFormatted
                      : mode === 'minify'
                        ? ui.outputHeadingMinified
                        : ui.outputHeadingSchema}
                  </strong>
                </div>

                <span className="meta" style={{ fontSize: '0.8rem' }}>
                  {ui.tokensCount
                    .replace('{tokens}', formatNumber(lang, result.tokenCount))
                    .replace('{comments}', formatNumber(lang, result.commentCount))}
                </span>
              </div>

              {mode === 'minify' && (
                <p className="meta" style={{ margin: 0, fontSize: '0.86rem' }}>
                  {ui.savingsBanner
                    .replace('{saved}', formatNumber(lang, result.analysis.savingsBytes))
                    .replace('{pct}', formatPercent(lang, result.analysis.savingsFraction))
                    .replace('{from}', formatNumber(lang, result.analysis.formattedBytes))
                    .replace('{to}', formatNumber(lang, result.analysis.minifiedBytes))}
                </p>
              )}

              {mode === 'schema' ? (
                <SchemaExplorerView schema={result.schema} lang={lang} ui={ui} />
              ) : (
                <>
                  <pre
                    dir="ltr"
                    className="output"
                    style={{
                      margin: 0,
                      maxHeight: '420px',
                      overflow: 'auto',
                      whiteSpace: mode === 'minify' ? 'pre-wrap' : 'pre',
                      wordBreak: mode === 'minify' ? 'break-all' : 'normal',
                      fontSize: '0.85rem',
                      lineHeight: 1.5,
                    }}
                  >
                    {activeOutputText}
                  </pre>

                  <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                    <Copy text={activeOutputText} common={common}>
                      {mode === 'minify' ? ui.copyMinified : ui.copyFormatted}
                    </Copy>
                    <Copy text={mode === 'minify' ? result.formatted : result.minified} common={common}>
                      {mode === 'minify' ? ui.copyFormatted : ui.copyMinified}
                    </Copy>
                    <Download
                      common={common}
                      text={activeOutputText}
                      name={ui.downloadFilename}
                      type="application/graphql"
                    />
                  </div>
                </>
              )}
            </>
          )}
        </section>
      </div>

      {result && result.ok && (
        <>
          <section className="panel stack" style={{ gap: '0.85rem' }}>
            <div className="row" style={{ gap: '0.6rem', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '0.95rem' }}>{ui.warningsHeading}</strong>
              {result.analysis.hasExecutable && (
                <span
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    padding: '0.2rem 0.65rem',
                    borderRadius: '999px',
                    background: riskBadgeStyle(result.analysis.riskLevel).bg,
                    color: riskBadgeStyle(result.analysis.riskLevel).fg,
                  }}
                >
                  {ui.riskLabel}:{' '}
                  {result.analysis.riskLevel === 'high'
                    ? ui.riskHigh
                    : result.analysis.riskLevel === 'moderate'
                      ? ui.riskModerate
                      : ui.riskLow}
                </span>
              )}
            </div>

            <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: '0.65rem' }}>
              <div className="stat">
                <span>{ui.statDepth}</span>
                <strong>{formatNumber(lang, result.analysis.maxDepth)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statFields}</span>
                <strong>{formatNumber(lang, result.analysis.totalFields)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statAliases}</span>
                <strong>{formatNumber(lang, result.analysis.aliasCount)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statFragments}</span>
                <strong>{formatNumber(lang, result.analysis.fragmentCount)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statScore}</span>
                <strong>{formatNumber(lang, result.analysis.complexityScore)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statFormattedBytes}</span>
                <strong>{formatNumber(lang, result.analysis.formattedBytes)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statMinifiedBytes}</span>
                <strong>{formatNumber(lang, result.analysis.minifiedBytes)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statSavings}</span>
                <strong>
                  {formatNumber(lang, result.analysis.savingsBytes)} ({formatPercent(lang, result.analysis.savingsFraction)})
                </strong>
              </div>
            </div>

            {result.analysis.warnings.length === 0 ? (
              <p className="meta" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#15803d' }}>
                <IconCheck size={16} aria-hidden />
                {ui.noWarnings}
              </p>
            ) : (
              <ul style={{ margin: 0, paddingInlineStart: '1.25rem', display: 'grid', gap: '0.35rem' }}>
                {result.analysis.warnings.map((w, idx) => (
                  <li key={`${w.code}-${w.subject}-${idx}`} style={{ color: '#b45309', fontSize: '0.88rem' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      <IconAlertTriangle size={15} aria-hidden />
                      {formatWarningText(w, ui)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="split" style={{ alignItems: 'start', gap: '1rem' }}>
            <section className="panel stack" style={{ gap: '0.7rem', minWidth: 0 }}>
              <div className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
                <IconTable size={16} aria-hidden />
                <strong>{ui.depthChartHeading}</strong>
              </div>
              <DepthBreakdownChart buckets={result.analysis.depthBreakdown} lang={lang} ui={ui} />

              {result.analysis.operations.length > 0 && (
                <>
                  <strong style={{ fontSize: '0.88rem', marginTop: '0.25rem' }}>{ui.operationsHeading}</strong>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colOperation}</th>
                          <th>{ui.colType}</th>
                          <th>{ui.colDepth}</th>
                          <th>{ui.colFields}</th>
                          <th>{ui.colAliases}</th>
                          <th>{ui.colScore}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.analysis.operations.map((op) => (
                          <tr key={op.name}>
                            <td>
                              <code dir="ltr">{op.name}</code>
                            </td>
                            <td>
                              <code dir="ltr">{op.type}</code>
                            </td>
                            <td>{formatNumber(lang, op.depth)}</td>
                            <td>{formatNumber(lang, op.fieldCount)}</td>
                            <td>{formatNumber(lang, op.aliasCount)}</td>
                            <td>{formatNumber(lang, op.score)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>

            <section className="panel stack" style={{ gap: '0.7rem', minWidth: 0 }}>
              <div className="row" style={{ gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                <strong>{ui.variablesHeading}</strong>
                {result.variablesStub.count > 0 && (
                  <span className="meta" style={{ fontSize: '0.8rem' }}>
                    {ui.variablesCount.replace('{count}', formatNumber(lang, result.variablesStub.count))}
                  </span>
                )}
              </div>

              {result.variablesStub.count === 0 ? (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.variablesEmpty}
                </p>
              ) : (
                <>
                  <p className="meta" style={{ margin: 0, fontSize: '0.83rem' }}>
                    {ui.variablesHint}
                  </p>
                  <textarea
                    dir="ltr"
                    spellCheck={false}
                    aria-label={ui.variablesHeading}
                    value={variablesDraft}
                    onChange={(e) => setVariablesDraft(e.target.value)}
                    rows={8}
                    style={{
                      width: '100%',
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                      fontSize: '0.85rem',
                      lineHeight: 1.5,
                      resize: 'vertical',
                    }}
                  />
                  {!variablesDraftValid && (
                    <p role="alert" style={{ margin: 0, fontSize: '0.82rem', color: '#b91c1c' }}>
                      {ui.variablesInvalidJson}
                    </p>
                  )}
                  <div className="actions" style={{ gap: '0.45rem', flexWrap: 'wrap' }}>
                    <Copy text={variablesDraft} common={common}>
                      {ui.copyVariables}
                    </Copy>
                  </div>
                </>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
