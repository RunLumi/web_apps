import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IconAlertTriangle,
  IconChevronDown,
  IconChevronRight,
  IconCircleCheck,
  IconCode,
  IconFileCode,
  IconFileText,
  IconHash,
  IconInfoCircle,
  IconListDetails,
  IconTable,
  IconTrash,
  IconTypography,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  analyzeOutline,
  DEFAULT_MAX_HEADING_LENGTH,
  DEFAULT_PRESET,
  generateJsonOutline,
  generateMarkdownToc,
  MAX_INPUT_LENGTH,
  SAMPLE_PRESETS,
  type AuditIssue,
  type AuditSeverity,
  type HeadingSource,
  type HeadingTreeNode,
  type HiddenReason,
  type InputFormat,
  type OutlineErrorCode,
  type SamplePreset,
  type SlugStyle,
} from './outline';

type OutputTab = 'tree' | 'table' | 'toc' | 'json';
type SeverityFilter = 'all' | AuditSeverity;

const PRESET_LABEL_KEYS: Record<SamplePreset['id'], string> = {
  'clean-blog': 'presetCleanBlog',
  'broken-a11y': 'presetBrokenA11y',
  'saas-docs': 'presetSaasDocs',
  'markdown-draft': 'presetMarkdownDraft',
};

const ERROR_KEYS: Record<OutlineErrorCode, string> = {
  INPUT_TOO_LONG: 'errorInputTooLong',
  TOO_MANY_HEADINGS: 'errorTooManyHeadings',
};

const LEVEL_COLORS: readonly string[] = [
  '#2563eb',
  '#0891b2',
  '#059669',
  '#d97706',
  '#dc2626',
  '#7c3aed',
];

function interpolate(template: string, values: Record<string, string>): string {
  let out = template;
  for (const [key, value] of Object.entries(values)) {
    out = out.replaceAll(`{${key}}`, value);
  }
  return out;
}

function formatMissingLevels(levels: number[]): string {
  return levels.map((lvl) => `H${lvl}`).join(', ');
}

function formatHiddenReason(reason: HiddenReason, ui: Record<string, string>): string {
  if (reason === 'aria-hidden') return ui.reasonAriaHidden;
  if (reason === 'hidden-attr') return ui.reasonHiddenAttr;
  if (reason === 'inline-style') return ui.reasonInlineStyle;
  return '';
}

function formatSourceLabel(source: HeadingSource, ui: Record<string, string>): string {
  if (source === 'aria') return ui.sourceAria;
  if (source === 'markdown') return ui.sourceMarkdown;
  return ui.sourceHtml;
}

function formatIssueMessage(
  issue: AuditIssue,
  maxHeadingLength: number,
  lang: AppProps['lang'],
  ui: Record<string, string>,
): string {
  switch (issue.rule) {
    case 'missing-h1':
      return ui.issueMissingH1;
    case 'multiple-h1':
      return interpolate(ui.issueMultipleH1, {
        count: formatNumber(lang, issue.count ?? 2),
      });
    case 'first-not-h1':
      return interpolate(ui.issueFirstNotH1, {
        level: formatNumber(lang, issue.level ?? 2),
      });
    case 'skipped-level':
      return interpolate(ui.issueSkippedLevel, {
        fromLevel: formatNumber(lang, issue.fromLevel ?? 1),
        toLevel: formatNumber(lang, issue.toLevel ?? 3),
        missing: formatMissingLevels(issue.missingLevels ?? []),
      });
    case 'empty-heading':
      return interpolate(ui.issueEmptyHeading, {
        level: formatNumber(lang, issue.level ?? 2),
      });
    case 'long-heading':
      return interpolate(ui.issueLongHeading, {
        level: formatNumber(lang, issue.level ?? 2),
        charLength: formatNumber(lang, issue.charLength ?? 0),
        limit: formatNumber(lang, maxHeadingLength),
      });
    case 'duplicate-heading':
      return interpolate(
        issue.duplicateScope === 'cross-level' ? ui.issueDuplicateCross : ui.issueDuplicateSame,
        {
          level: formatNumber(lang, issue.level ?? 2),
          text: issue.headingText,
        },
      );
    case 'missing-id':
      return interpolate(ui.issueMissingId, {
        level: formatNumber(lang, issue.level ?? 2),
      });
    case 'hidden-heading':
      return interpolate(ui.issueHiddenHeading, {
        reason: formatHiddenReason(issue.hiddenReason ?? null, ui),
      });
  }
}

function collectParentIndices(nodes: HeadingTreeNode[]): number[] {
  const indices: number[] = [];
  const walk = (list: HeadingTreeNode[]) => {
    for (const node of list) {
      if (node.children.length > 0) {
        indices.push(node.heading.index);
        walk(node.children);
      }
    }
  };
  walk(nodes);
  return indices;
}

function LevelDistributionChart({
  counts,
  lang,
  ariaLabel,
}: {
  counts: readonly [number, number, number, number, number, number];
  lang: AppProps['lang'];
  ariaLabel: string;
}) {
  const maxVal = Math.max(1, ...counts);
  const width = 480;
  const height = 180;
  const padTop = 28;
  const padBottom = 34;
  const padSide = 24;
  const plotW = width - padSide * 2;
  const plotH = height - padTop - padBottom;
  const slotW = plotW / 6;
  const barW = Math.min(48, slotW * 0.62);

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <svg
        role="img"
        aria-label={ariaLabel}
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', maxWidth: '560px', height: 'auto', display: 'block' }}
      >
        <line
          x1={padSide}
          y1={padTop + plotH}
          x2={width - padSide}
          y2={padTop + plotH}
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeWidth="1"
        />
        {counts.map((count, idx) => {
          const barH = count === 0 ? 2 : Math.max(8, (count / maxVal) * plotH);
          const x = padSide + idx * slotW + (slotW - barW) / 2;
          const y = padTop + plotH - barH;
          const color = LEVEL_COLORS[idx];
          return (
            <g key={idx}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx="4"
                fill={color}
                fillOpacity={count === 0 ? 0.18 : 0.88}
              />
              <text
                x={x + barW / 2}
                y={y - 6}
                textAnchor="middle"
                fill="currentColor"
                fontSize="13"
                fontWeight="700"
              >
                {formatNumber(lang, count)}
              </text>
              <text
                x={x + barW / 2}
                y={padTop + plotH + 20}
                textAnchor="middle"
                fill="currentColor"
                fillOpacity="0.8"
                fontSize="13"
                fontWeight="600"
              >
                {`H${idx + 1}`}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function scoreColor(score: number | null): string {
  if (score === null) return 'inherit';
  if (score >= 90) return '#059669';
  if (score >= 70) return '#d97706';
  return '#dc2626';
}

export default function App({ lang, ui, common }: AppProps) {
  const [format, setFormat] = useState<InputFormat>(DEFAULT_PRESET.format);
  const [input, setInput] = useState<string>(DEFAULT_PRESET.content);
  const [includeHiddenInAudit, setIncludeHiddenInAudit] = useState<boolean>(true);
  const [maxHeadingLength, setMaxHeadingLength] = useState<number>(DEFAULT_MAX_HEADING_LENGTH);
  const [slugStyle, setSlugStyle] = useState<SlugStyle>('github');
  const [useExistingIds, setUseExistingIds] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<OutputTab>('tree');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');
  const [collapsedNodes, setCollapsedNodes] = useState<Set<number>>(() => new Set());
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const response = useMemo(
    () =>
      analyzeOutline(input, {
        format,
        includeHiddenInAudit,
        maxHeadingLength,
      }),
    [input, format, includeHiddenInAudit, maxHeadingLength],
  );

  const result = response.ok ? response.data : null;
  const parseError = !response.ok ? ui[ERROR_KEYS[response.error]] : null;
  const activeError = fileError ?? parseError;

  const tocOutput = useMemo(
    () =>
      result && !result.isEmpty
        ? generateMarkdownToc(result.headings, {
            slugStyle,
            useExistingIds,
            includeHidden: includeHiddenInAudit,
            untitledLabel: ui.untitledHeading,
          })
        : '',
    [result, slugStyle, useExistingIds, includeHiddenInAudit, ui.untitledHeading],
  );

  const jsonOutput = useMemo(
    () => (result && !result.isEmpty ? generateJsonOutline(result) : ''),
    [result],
  );

  const summaryOutput = useMemo(() => {
    if (!result || result.isEmpty) return '';
    const lines = [
      `${ui.statScore}: ${result.score === null ? ui.statScoreEmpty : `${formatNumber(lang, result.score)}/100`}`,
      `${ui.statTotalHeadings}: ${formatNumber(lang, result.stats.totalHeadings)}`,
      `${ui.statH1Count}: ${formatNumber(lang, result.stats.h1Count)}`,
      `${ui.statIssues}: ${formatNumber(lang, result.severityCounts.error)} / ${formatNumber(lang, result.severityCounts.warning)} / ${formatNumber(lang, result.severityCounts.info)}`,
      '',
      ...result.headings.map((h) => {
        const indent = '  '.repeat(h.level - 1);
        const text = h.text || ui.untitledHeading;
        const idPart = h.id ? ` #${h.id}` : '';
        return `${indent}H${h.level}: ${text}${idPart}`;
      }),
    ];
    return lines.join('\n');
  }, [result, lang, ui]);

  const filteredIssues = useMemo(() => {
    if (!result) return [];
    if (severityFilter === 'all') return result.issues;
    return result.issues.filter((i) => i.severity === severityFilter);
  }, [result, severityFilter]);

  const handleLoadPreset = (preset: SamplePreset) => {
    setFileError(null);
    setFormat(preset.format);
    setInput(preset.content);
    setCollapsedNodes(new Set());
  };

  const handleClear = () => {
    setFileError(null);
    setInput('');
    setCollapsedNodes(new Set());
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_INPUT_LENGTH) {
      setFileError(ui.errorFileTooLarge);
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (content.length > MAX_INPUT_LENGTH) {
        setFileError(ui.errorInputTooLong);
        return;
      }
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.md') || lower.endsWith('.markdown') || lower.endsWith('.mdx')) {
        setFormat('markdown');
      } else {
        setFormat('html');
      }
      setInput(content);
      setCollapsedNodes(new Set());
    };
    reader.onerror = () => {
      setFileError(ui.errorFileRead);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const toggleNode = (index: number) => {
    setCollapsedNodes((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const expandAll = () => setCollapsedNodes(new Set());
  const collapseAll = () => {
    if (!result) return;
    setCollapsedNodes(new Set(collectParentIndices(result.tree)));
  };

  const renderTreeNodes = (nodes: HeadingTreeNode[]) => (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '0.4rem' }}>
      {nodes.map((node) => {
        const h = node.heading;
        const hasChildren = node.children.length > 0;
        const isCollapsed = collapsedNodes.has(h.index);
        const levelColor = LEVEL_COLORS[h.level - 1];
        const borderTint = node.hasError
          ? '#dc2626'
          : node.hasWarning
            ? '#d97706'
            : 'rgba(128, 128, 128, 0.28)';

        return (
          <li key={h.index}>
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.45rem',
                padding: '0.5rem 0.65rem',
                borderRadius: '0.5rem',
                border: `1px solid ${borderTint}`,
                backgroundColor: node.hasError
                  ? 'rgba(220, 38, 38, 0.06)'
                  : node.hasWarning
                    ? 'rgba(217, 119, 6, 0.06)'
                    : 'transparent',
                opacity: h.isHidden ? 0.68 : 1,
                flexWrap: 'wrap',
              }}
            >
              {hasChildren ? (
                <button
                  type="button"
                  className="btn"
                  aria-expanded={!isCollapsed}
                  aria-label={h.text || ui.untitledHeading}
                  onClick={() => toggleNode(h.index)}
                  style={{
                    padding: '0.15rem 0.3rem',
                    minHeight: 'auto',
                    lineHeight: 1,
                    flexShrink: 0,
                  }}
                >
                  {isCollapsed ? (
                    <IconChevronRight size={15} aria-hidden />
                  ) : (
                    <IconChevronDown size={15} aria-hidden />
                  )}
                </button>
              ) : (
                <span style={{ width: '1.65rem', flexShrink: 0 }} aria-hidden />
              )}

              <span
                dir="ltr"
                style={{
                  display: 'inline-block',
                  padding: '0.1rem 0.45rem',
                  borderRadius: '0.35rem',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  color: '#fff',
                  backgroundColor: levelColor,
                  flexShrink: 0,
                }}
              >
                {`H${h.level}`}
              </span>

              <span
                style={{
                  flex: '1 1 12rem',
                  minWidth: 0,
                  overflowWrap: 'anywhere',
                  fontWeight: h.level <= 2 ? 600 : 400,
                  fontStyle: h.text ? 'normal' : 'italic',
                }}
              >
                {h.text || ui.untitledHeading}
              </span>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  flexWrap: 'wrap',
                }}
              >
                {h.id && (
                  <code className="output" dir="ltr" style={{ fontSize: '0.78rem', padding: '0.08rem 0.35rem' }}>
                    {`#${h.id}`}
                  </code>
                )}
                {h.source === 'aria' && (
                  <span
                    className="meta"
                    style={{
                      fontSize: '0.75rem',
                      padding: '0.08rem 0.4rem',
                      borderRadius: '0.35rem',
                      border: '1px solid rgba(8, 145, 178, 0.5)',
                    }}
                  >
                    {ui.badgeAria}
                  </span>
                )}
                {h.isHidden && (
                  <span
                    className="meta"
                    style={{
                      fontSize: '0.75rem',
                      padding: '0.08rem 0.4rem',
                      borderRadius: '0.35rem',
                      border: '1px solid rgba(128, 128, 128, 0.45)',
                    }}
                  >
                    {ui.badgeHidden}
                  </span>
                )}
                {h.missingLevels.length > 0 && (
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      color: '#dc2626',
                      padding: '0.08rem 0.4rem',
                      borderRadius: '0.35rem',
                      border: '1px solid rgba(220, 38, 38, 0.5)',
                    }}
                  >
                    {interpolate(ui.badgeSkip, { missing: formatMissingLevels(h.missingLevels) })}
                  </span>
                )}
                {h.text.length === 0 && (
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      color: '#dc2626',
                    }}
                  >
                    {ui.badgeEmpty}
                  </span>
                )}
                {h.charLength > maxHeadingLength && (
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      color: '#d97706',
                    }}
                  >
                    {interpolate(ui.badgeLong, { len: formatNumber(lang, h.charLength) })}
                  </span>
                )}
                <span className="meta" style={{ fontSize: '0.78rem' }}>
                  {interpolate(ui.auditLine, { line: formatNumber(lang, h.line) })}
                </span>
              </div>
            </div>

            {hasChildren && !isCollapsed && (
              <div style={{ marginInlineStart: '1.35rem', marginTop: '0.4rem' }}>
                {renderTreeNodes(node.children)}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );

  const idCoverageRatio =
    result && result.stats.totalHeadings > 0
      ? result.stats.withIdCount / result.stats.totalHeadings
      : 0;

  return (
    <div className="stack">
      <div className="split">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconTypography size={20} aria-hidden />
              {ui.inputHeading}
            </h2>
            <span className="meta">
              {ui.charCountLabel}: {formatNumber(lang, input.length)} /{' '}
              {formatNumber(lang, MAX_INPUT_LENGTH)}
            </span>
          </div>

          <div className="actions" role="tablist" aria-label={ui.formatLabel}>
            <button
              type="button"
              role="tab"
              aria-selected={format === 'html'}
              className={format === 'html' ? 'btn primary' : 'btn'}
              onClick={() => setFormat('html')}
            >
              <IconFileCode size={17} aria-hidden />
              {ui.formatHtml}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={format === 'markdown'}
              className={format === 'markdown' ? 'btn primary' : 'btn'}
              onClick={() => setFormat('markdown')}
            >
              <IconFileText size={17} aria-hidden />
              {ui.formatMarkdown}
            </button>
          </div>

          <label>
            <span className="meta">{ui.formatLabel}</span>
            <textarea
              rows={11}
              dir="ltr"
              spellCheck={false}
              placeholder={
                format === 'html' ? ui.inputPlaceholderHtml : ui.inputPlaceholderMarkdown
              }
              value={input}
              onChange={(e) => {
                setFileError(null);
                setInput(e.target.value);
              }}
              style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.88rem' }}
            />
          </label>

          <div className="actions">
            <input
              ref={fileInputRef}
              type="file"
              accept=".html,.htm,.xhtml,.md,.markdown,.mdx,.txt"
              onChange={handleFileChange}
              style={{ display: 'none' }}
              aria-label={ui.uploadFile}
            />
            <button
              type="button"
              className="btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={17} aria-hidden />
              {ui.uploadFile}
            </button>
            <Copy common={common} text={summaryOutput}>
              {ui.copySummary}
            </Copy>
            <button
              type="button"
              className="btn"
              disabled={!input}
              onClick={handleClear}
            >
              <IconTrash size={17} aria-hidden />
              {ui.clear}
            </button>
          </div>

          <div className="stack" style={{ gap: '0.4rem' }}>
            <span className="meta">{ui.presetsHeading}</span>
            <div className="actions">
              {SAMPLE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="btn"
                  onClick={() => handleLoadPreset(preset)}
                >
                  {ui[PRESET_LABEL_KEYS[preset.id]]}
                </button>
              ))}
            </div>
          </div>

          {activeError && <p role="alert">{activeError}</p>}
        </div>

        <div className="panel stack">
          <h2>{ui.optionsHeading}</h2>

          <label className="check">
            <input
              type="checkbox"
              checked={includeHiddenInAudit}
              onChange={(e) => setIncludeHiddenInAudit(e.target.checked)}
            />
            {ui.includeHiddenLabel}
          </label>

          <label className="check">
            <input
              type="checkbox"
              checked={useExistingIds}
              onChange={(e) => setUseExistingIds(e.target.checked)}
            />
            {ui.useExistingIdsLabel}
          </label>

          <Range
            label={ui.maxLengthLabel}
            value={maxHeadingLength}
            min={30}
            max={140}
            step={5}
            unit={` ${ui.charsUnit}`}
            onChange={setMaxHeadingLength}
          />

          <label>
            {ui.slugStyleLabel}
            <select
              value={slugStyle}
              onChange={(e) => setSlugStyle(e.target.value as SlugStyle)}
            >
              <option value="github">{ui.slugGithub}</option>
              <option value="ascii">{ui.slugAscii}</option>
            </select>
          </label>

          {result && !result.isEmpty && (
            <div className="stack" style={{ gap: '0.4rem', marginTop: '0.4rem' }}>
              <h3>{ui.chartHeading}</h3>
              <LevelDistributionChart
                counts={result.levelCounts}
                lang={lang}
                ariaLabel={ui.chartAriaLabel}
              />
            </div>
          )}
        </div>
      </div>

      {result && (
        <div className="panel stack" aria-live="polite">
          <h2>{ui.summaryHeading}</h2>
          <div className="pair">
            <div className="stat">
              <span>{ui.statScore}</span>
              <strong style={{ color: scoreColor(result.score) }}>
                {result.score === null
                  ? ui.statScoreEmpty
                  : `${formatNumber(lang, result.score)} / ${formatNumber(lang, 100)}`}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statTotalHeadings}</span>
              <strong>{formatNumber(lang, result.stats.totalHeadings)}</strong>
            </div>
          </div>
          <div className="pair">
            <div className="stat">
              <span>{ui.statH1Count}</span>
              <strong>{formatNumber(lang, result.stats.h1Count)}</strong>
            </div>
            <div className="stat">
              <span>{ui.statIssues}</span>
              <strong>
                {formatNumber(lang, result.severityCounts.error)} /{' '}
                {formatNumber(lang, result.severityCounts.warning)} /{' '}
                {formatNumber(lang, result.severityCounts.info)}
              </strong>
            </div>
          </div>
          <div className="pair">
            <div className="stat">
              <span>{ui.statWithIds}</span>
              <strong>
                {formatNumber(lang, result.stats.withIdCount)} /{' '}
                {formatNumber(lang, result.stats.totalHeadings)}{' '}
                {result.stats.totalHeadings > 0
                  ? `(${formatPercent(lang, idCoverageRatio)})`
                  : ''}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statHidden}</span>
              <strong>
                {interpolate(ui.statHiddenFormat, {
                  hidden: formatNumber(lang, result.stats.hiddenHeadings),
                  aria: formatNumber(lang, result.stats.ariaHeadings),
                })}
              </strong>
            </div>
          </div>
        </div>
      )}

      {result && !result.isEmpty && (
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.auditHeading}</h2>
            <div className="actions">
              {(
                [
                  ['all', ui.filterAll, result.issues.length],
                  ['error', ui.severityError, result.severityCounts.error],
                  ['warning', ui.severityWarning, result.severityCounts.warning],
                  ['info', ui.severityInfo, result.severityCounts.info],
                ] as const
              ).map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  className={severityFilter === key ? 'btn primary' : 'btn'}
                  onClick={() => setSeverityFilter(key)}
                >
                  {label} ({formatNumber(lang, count)})
                </button>
              ))}
            </div>
          </div>

          {result.issues.length === 0 ? (
            <p style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#059669' }}>
              <IconCircleCheck size={19} aria-hidden />
              <strong>{ui.auditClean}</strong>
            </p>
          ) : filteredIssues.length === 0 ? (
            <p className="meta">{ui.noMatchingIssues}</p>
          ) : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '0.45rem' }}>
              {filteredIssues.map((issue) => {
                const isError = issue.severity === 'error';
                const isWarning = issue.severity === 'warning';
                const accent = isError ? '#dc2626' : isWarning ? '#d97706' : '#0891b2';
                const SeverityIcon = isError || isWarning ? IconAlertTriangle : IconInfoCircle;
                return (
                  <li
                    key={issue.key}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.55rem',
                      padding: '0.55rem 0.7rem',
                      borderRadius: '0.5rem',
                      border: `1px solid ${accent}66`,
                      backgroundColor: isError
                        ? 'rgba(220, 38, 38, 0.06)'
                        : isWarning
                          ? 'rgba(217, 119, 6, 0.06)'
                          : 'rgba(8, 145, 178, 0.06)',
                      flexWrap: 'wrap',
                    }}
                  >
                    <SeverityIcon size={18} style={{ color: accent, flexShrink: 0, marginTop: '0.1rem' }} aria-hidden />
                    <div style={{ flex: '1 1 14rem', minWidth: 0, overflowWrap: 'anywhere' }}>
                      <span>{formatIssueMessage(issue, maxHeadingLength, lang, ui)}</span>
                      {issue.headingText &&
                        issue.rule !== 'duplicate-heading' && (
                          <span className="meta" style={{ display: 'block', marginTop: '0.15rem' }}>
                            {issue.headingText}
                          </span>
                        )}
                    </div>
                    <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexShrink: 0 }}>
                      {issue.line !== null && (
                        <span className="meta">
                          {interpolate(ui.auditLine, { line: formatNumber(lang, issue.line) })}
                        </span>
                      )}
                      {issue.penalty > 0 && (
                        <strong style={{ fontSize: '0.82rem', color: accent }}>
                          {interpolate(ui.auditPenalty, { penalty: formatNumber(lang, issue.penalty) })}
                        </strong>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {result && result.isEmpty && (
        <div className="panel">
          <p className="meta">{ui.emptyPrompt}</p>
        </div>
      )}

      {result && !result.isEmpty && (
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.viewsHeading}</h2>
            <div className="actions" role="tablist" aria-label={ui.viewsHeading}>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'tree'}
                className={activeTab === 'tree' ? 'btn primary' : 'btn'}
                onClick={() => setActiveTab('tree')}
              >
                <IconListDetails size={17} aria-hidden />
                {ui.tabTree}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'table'}
                className={activeTab === 'table' ? 'btn primary' : 'btn'}
                onClick={() => setActiveTab('table')}
              >
                <IconTable size={17} aria-hidden />
                {ui.tabTable}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'toc'}
                className={activeTab === 'toc' ? 'btn primary' : 'btn'}
                onClick={() => setActiveTab('toc')}
              >
                <IconHash size={17} aria-hidden />
                {ui.tabToc}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'json'}
                className={activeTab === 'json' ? 'btn primary' : 'btn'}
                onClick={() => setActiveTab('json')}
              >
                <IconCode size={17} aria-hidden />
                {ui.tabJson}
              </button>
            </div>
          </div>

          {result.headings.length === 0 ? (
            <p className="meta">{ui.noHeadingsFound}</p>
          ) : (
            <>
              {activeTab === 'tree' && (
                <div className="stack" style={{ gap: '0.6rem' }}>
                  <div className="actions">
                    <button type="button" className="btn" onClick={expandAll}>
                      {ui.expandAll}
                    </button>
                    <button type="button" className="btn" onClick={collapseAll}>
                      {ui.collapseAll}
                    </button>
                  </div>
                  {renderTreeNodes(result.tree)}
                </div>
              )}

              {activeTab === 'table' && (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colOrder}</th>
                        <th>{ui.colLevel}</th>
                        <th>{ui.colText}</th>
                        <th>{ui.colId}</th>
                        <th>{ui.colSource}</th>
                        <th>{ui.colLine}</th>
                        <th>{ui.colLength}</th>
                        <th>{ui.colStatus}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.headings.map((h) => {
                        const hasErr =
                          h.missingLevels.length > 0 || h.text.length === 0;
                        const hasWarn = h.charLength > maxHeadingLength;
                        return (
                          <tr key={h.index}>
                            <td>{formatNumber(lang, h.index + 1)}</td>
                            <td>
                              <span
                                dir="ltr"
                                style={{
                                  display: 'inline-block',
                                  padding: '0.08rem 0.4rem',
                                  borderRadius: '0.3rem',
                                  fontSize: '0.8rem',
                                  fontWeight: 700,
                                  color: '#fff',
                                  backgroundColor: LEVEL_COLORS[h.level - 1],
                                }}
                              >
                                {`H${h.level}`}
                              </span>
                            </td>
                            <td style={{ overflowWrap: 'anywhere', minWidth: '10rem' }}>
                              {h.text || <em>{ui.untitledHeading}</em>}
                            </td>
                            <td>
                              {h.id ? (
                                <code className="output" dir="ltr">
                                  {`#${h.id}`}
                                </code>
                              ) : (
                                <span className="meta">—</span>
                              )}
                            </td>
                            <td>{formatSourceLabel(h.source, ui)}</td>
                            <td>{formatNumber(lang, h.line)}</td>
                            <td>{formatNumber(lang, h.charLength)}</td>
                            <td>
                              {hasErr ? (
                                <strong style={{ color: '#dc2626' }}>
                                  {h.missingLevels.length > 0
                                    ? interpolate(ui.badgeSkip, {
                                        missing: formatMissingLevels(h.missingLevels),
                                      })
                                    : ui.badgeEmpty}
                                </strong>
                              ) : h.isHidden ? (
                                <span className="meta">{ui.badgeHidden}</span>
                              ) : hasWarn ? (
                                <strong style={{ color: '#d97706' }}>
                                  {ui.severityWarning}
                                </strong>
                              ) : (
                                <span style={{ color: '#059669' }}>{ui.statusOk}</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'toc' && (
                <div className="stack" style={{ gap: '0.6rem' }}>
                  <div className="actions">
                    <Copy common={common} text={tocOutput}>
                      {ui.copyToc}
                    </Copy>
                    <Download
                      common={common}
                      text={tocOutput}
                      name="table-of-contents.md"
                      type="text/markdown"
                    />
                  </div>
                  {tocOutput ? (
                    <pre
                      dir="ltr"
                      className="output"
                      style={{
                        margin: 0,
                        padding: '0.85rem',
                        overflowX: 'auto',
                        whiteSpace: 'pre',
                        fontSize: '0.86rem',
                      }}
                    >
                      {tocOutput}
                    </pre>
                  ) : (
                    <p className="meta">{ui.tocEmpty}</p>
                  )}
                </div>
              )}

              {activeTab === 'json' && (
                <div className="stack" style={{ gap: '0.6rem' }}>
                  <div className="actions">
                    <Copy common={common} text={jsonOutput}>
                      {ui.copyJson}
                    </Copy>
                    <Download
                      common={common}
                      text={jsonOutput}
                      name="heading-outline.json"
                      type="application/json"
                    />
                  </div>
                  <pre
                    dir="ltr"
                    className="output"
                    style={{
                      margin: 0,
                      padding: '0.85rem',
                      overflowX: 'auto',
                      maxHeight: '28rem',
                      whiteSpace: 'pre',
                      fontSize: '0.84rem',
                    }}
                  >
                    {jsonOutput}
                  </pre>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
