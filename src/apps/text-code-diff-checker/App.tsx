import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
} from 'react';
import {
  IconAlertTriangle,
  IconArrowDown,
  IconArrowUp,
  IconArrowsLeftRight,
  IconCheck,
  IconCode,
  IconDownload,
  IconLayoutColumns,
  IconListDetails,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_DIFF_OPTIONS,
  DIFF_PRESETS,
  MAX_CHARS,
  MAX_FILE_BYTES,
  MAX_LINES,
  buildDisplayItems,
  buildMinimapSegments,
  computeDiff,
  generateUnifiedPatch,
  type ContextMode,
  type DiffOptions,
  type InlineSpan,
  type PresetId,
  type SideBySideRow,
  type UnifiedRow,
} from './diff';

type ViewMode = 'split' | 'unified' | 'patch';

const BG_ADD = 'rgba(22, 163, 74, 0.14)';
const BG_REMOVE = 'rgba(220, 38, 38, 0.14)';
const BG_MODIFY_LEFT = 'rgba(220, 38, 38, 0.09)';
const BG_MODIFY_RIGHT = 'rgba(22, 163, 74, 0.09)';
const BG_INLINE_ADD = 'rgba(22, 163, 74, 0.30)';
const BG_INLINE_REMOVE = 'rgba(220, 38, 38, 0.30)';
const BG_FOLD = 'rgba(148, 163, 184, 0.14)';
const COLOR_ADD = '#16a34a';
const COLOR_REMOVE = '#dc2626';
const COLOR_MODIFY = '#d97706';
const COLOR_ACTIVE_HUNK = '#2563eb';

const HIDDEN_INPUT_STYLE: CSSProperties = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
};

const CODE_CELL_STYLE: CSSProperties = {
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  fontSize: '0.84rem',
  lineHeight: 1.5,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
  verticalAlign: 'top',
  padding: '0.2rem 0.5rem',
};

const LINE_NO_STYLE: CSSProperties = {
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  fontSize: '0.78rem',
  lineHeight: 1.5,
  opacity: 0.7,
  textAlign: 'right',
  verticalAlign: 'top',
  padding: '0.2rem 0.45rem',
  userSelect: 'none',
  width: '2.8rem',
  minWidth: '2.4rem',
  whiteSpace: 'nowrap',
};

const MARKER_STYLE: CSSProperties = {
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  fontSize: '0.82rem',
  fontWeight: 700,
  lineHeight: 1.5,
  textAlign: 'center',
  verticalAlign: 'top',
  padding: '0.2rem 0.3rem',
  userSelect: 'none',
  width: '1.6rem',
  minWidth: '1.5rem',
};

function getPresetLabel(id: PresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'json-config':
      return ui.presetJsonConfig;
    case 'ts-refactor':
      return ui.presetTsRefactor;
    case 'api-response':
      return ui.presetApiResponse;
    case 'prose-edit':
      return ui.presetProseEdit;
  }
}

function formatTemplate(template: string, values: Record<string, string>): string {
  let out = template;
  for (const [key, value] of Object.entries(values)) {
    out = out.replaceAll(`{${key}}`, value);
  }
  return out;
}

function formatCount(lang: AppProps['lang'], n: number): string {
  return formatNumber(lang, n);
}

function renderInlineSpans(spans: readonly InlineSpan[] | null, text: string | null) {
  if (text === null) return null;
  if (!spans || spans.length === 0) return text;
  return spans.map((span, idx) => {
    if (span.kind === 'add') {
      return (
        <span
          key={idx}
          style={{
            backgroundColor: BG_INLINE_ADD,
            borderBottom: `2px solid ${COLOR_ADD}`,
            borderRadius: '2px',
            padding: '0 1px',
          }}
        >
          {span.text}
        </span>
      );
    }
    if (span.kind === 'remove') {
      return (
        <span
          key={idx}
          style={{
            backgroundColor: BG_INLINE_REMOVE,
            borderBottom: `2px solid ${COLOR_REMOVE}`,
            borderRadius: '2px',
            padding: '0 1px',
          }}
        >
          {span.text}
        </span>
      );
    }
    return <span key={idx}>{span.text}</span>;
  });
}

function getPatchDownloadName(leftName: string, rightName: string): string {
  const clean = (s: string) =>
    s
      .trim()
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  const a = clean(leftName) || 'original';
  const b = clean(rightName) || 'modified';
  return `${a}-vs-${b}.patch`;
}

export default function App({ lang, ui, common }: AppProps) {
  const initialPreset = DIFF_PRESETS[0];

  const [leftText, setLeftText] = useState(initialPreset.leftText);
  const [rightText, setRightText] = useState(initialPreset.rightText);
  const [leftName, setLeftName] = useState(initialPreset.leftName);
  const [rightName, setRightName] = useState(initialPreset.rightName);
  const [activePreset, setActivePreset] = useState<PresetId | null>(initialPreset.id);

  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [contextLines, setContextLines] = useState<ContextMode>(3);
  const [collapseUnchanged, setCollapseUnchanged] = useState(false);
  const [options, setOptions] = useState<DiffOptions>(DEFAULT_DIFF_OPTIONS);
  const [activeHunk, setActiveHunk] = useState(0);

  const [fileError, setFileError] = useState<'' | 'limit' | 'read'>('');
  const leftFileRef = useRef<HTMLInputElement>(null);
  const rightFileRef = useRef<HTMLInputElement>(null);
  const hunkRowRefs = useRef<Map<number, HTMLTableRowElement>>(new Map());

  const diffResult = useMemo(
    () => computeDiff(leftText, rightText, options),
    [leftText, rightText, options],
  );

  const patchText = useMemo(() => {
    if (!diffResult.ok) return '';
    return generateUnifiedPatch(diffResult, leftName, rightName, contextLines);
  }, [diffResult, leftName, rightName, contextLines]);

  const splitDisplayItems = useMemo(() => {
    if (!diffResult.ok) return [];
    return buildDisplayItems<SideBySideRow>(diffResult.rows, contextLines, collapseUnchanged);
  }, [diffResult, contextLines, collapseUnchanged]);

  const unifiedDisplayItems = useMemo(() => {
    if (!diffResult.ok) return [];
    return buildDisplayItems<UnifiedRow>(diffResult.unifiedRows, contextLines, collapseUnchanged);
  }, [diffResult, contextLines, collapseUnchanged]);

  const minimapSegments = useMemo(() => {
    if (!diffResult.ok) return [];
    return buildMinimapSegments(diffResult.rows);
  }, [diffResult]);

  const totalHunks = diffResult.ok ? diffResult.summary.totalHunks : 0;

  useEffect(() => {
    if (totalHunks === 0) {
      setActiveHunk(0);
    } else if (activeHunk >= totalHunks) {
      setActiveHunk(0);
    }
  }, [totalHunks, activeHunk]);

  const jumpToHunk = (nextIdx: number) => {
    if (totalHunks === 0) return;
    const wrapped = ((nextIdx % totalHunks) + totalHunks) % totalHunks;
    setActiveHunk(wrapped);
    const el = hunkRowRefs.current.get(wrapped);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const applyPreset = (presetId: PresetId) => {
    const preset = DIFF_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setLeftText(preset.leftText);
    setRightText(preset.rightText);
    setLeftName(preset.leftName);
    setRightName(preset.rightName);
    setActivePreset(preset.id);
    setFileError('');
    setActiveHunk(0);
  };

  const handleSwap = () => {
    setLeftText(rightText);
    setRightText(leftText);
    setLeftName(rightName);
    setRightName(leftName);
    setActivePreset(null);
    setActiveHunk(0);
  };

  const handleClear = () => {
    setLeftText('');
    setRightText('');
    setActivePreset(null);
    setFileError('');
    setActiveHunk(0);
    if (leftFileRef.current) leftFileRef.current.value = '';
    if (rightFileRef.current) rightFileRef.current.value = '';
  };

  const handleFileUpload = (side: 'left' | 'right') => (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError('');
    if (file.size > MAX_FILE_BYTES) {
      setFileError('limit');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (side === 'left') {
        setLeftText(content);
        setLeftName(file.name);
      } else {
        setRightText(content);
        setRightName(file.name);
      }
      setActivePreset(null);
      setActiveHunk(0);
    };
    reader.onerror = () => {
      setFileError('read');
    };
    reader.readAsText(file);
  };

  const handleDownloadPatch = () => {
    if (!patchText) return;
    const blob = new Blob([patchText], { type: 'text/x-diff;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = getPatchDownloadName(leftName, rightName);
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
  };

  const setHunkRef = (hunkIndex: number, isFirstInHunk: boolean) => (el: HTMLTableRowElement | null) => {
    if (!isFirstInHunk || hunkIndex < 0) return;
    if (el) {
      hunkRowRefs.current.set(hunkIndex, el);
    } else {
      hunkRowRefs.current.delete(hunkIndex);
    }
  };

  hunkRowRefs.current.clear();

  const isBothEmpty = leftText.length === 0 && rightText.length === 0;
  const activeHunkMeta =
    diffResult.ok && totalHunks > 0 ? diffResult.hunks[Math.min(activeHunk, totalHunks - 1)] : null;
  const minimapRowCount = diffResult.ok ? Math.max(diffResult.rows.length, 1) : 1;

  const seenHunksSplit = new Set<number>();
  const seenHunksUnified = new Set<number>();

  return (
    <div className="stack">
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.presetsLabel}>
            {DIFF_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePreset === preset.id ? 'btn primary' : 'btn'}
                onClick={() => applyPreset(preset.id)}
              >
                {getPresetLabel(preset.id, ui)}
              </button>
            ))}
          </div>
        </div>

        <div className="pair">
          <div className="stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              <label htmlFor="diff-left-text">{ui.leftLabel}</label>
              <span className="meta">
                {diffResult.ok
                  ? formatTemplate(ui.linesCount, {
                      count: formatCount(lang, diffResult.summary.leftLines),
                    })
                  : ''}
              </span>
            </div>
            <input
              type="text"
              dir="ltr"
              aria-label={ui.leftNameLabel}
              value={leftName}
              onChange={(e) => setLeftName(e.target.value)}
            />
            <textarea
              id="diff-left-text"
              dir="ltr"
              rows={9}
              spellCheck={false}
              placeholder={ui.leftPlaceholder}
              value={leftText}
              onChange={(e) => {
                setLeftText(e.target.value);
                setActivePreset(null);
              }}
            />
            <input
              ref={leftFileRef}
              type="file"
              aria-label={ui.uploadLeft}
              onChange={handleFileUpload('left')}
              style={HIDDEN_INPUT_STYLE}
            />
          </div>

          <div className="stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              <label htmlFor="diff-right-text">{ui.rightLabel}</label>
              <span className="meta">
                {diffResult.ok
                  ? formatTemplate(ui.linesCount, {
                      count: formatCount(lang, diffResult.summary.rightLines),
                    })
                  : ''}
              </span>
            </div>
            <input
              type="text"
              dir="ltr"
              aria-label={ui.rightNameLabel}
              value={rightName}
              onChange={(e) => setRightName(e.target.value)}
            />
            <textarea
              id="diff-right-text"
              dir="ltr"
              rows={9}
              spellCheck={false}
              placeholder={ui.rightPlaceholder}
              value={rightText}
              onChange={(e) => {
                setRightText(e.target.value);
                setActivePreset(null);
              }}
            />
            <input
              ref={rightFileRef}
              type="file"
              aria-label={ui.uploadRight}
              onChange={handleFileUpload('right')}
              style={HIDDEN_INPUT_STYLE}
            />
          </div>
        </div>

        <div className="actions">
          <button
            type="button"
            className="btn"
            onClick={() => leftFileRef.current?.click()}
          >
            <IconUpload size={18} aria-hidden />
            {ui.uploadLeft}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => rightFileRef.current?.click()}
          >
            <IconUpload size={18} aria-hidden />
            {ui.uploadRight}
          </button>
          <button
            type="button"
            className="btn"
            onClick={handleSwap}
            disabled={isBothEmpty}
          >
            <IconArrowsLeftRight size={18} aria-hidden />
            {ui.swapSides}
          </button>
          <button
            type="button"
            className="btn"
            onClick={handleClear}
            disabled={isBothEmpty}
          >
            <IconTrash size={18} aria-hidden />
            {ui.clearBoth}
          </button>
        </div>

        {fileError === 'limit' && <p role="alert">{ui.errorFileLimit}</p>}
        {fileError === 'read' && <p role="alert">{ui.errorFileRead}</p>}

        <div className="stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
            <div className="actions" role="tablist" aria-label={ui.viewModeLabel}>
              <button
                type="button"
                role="tab"
                className={viewMode === 'split' ? 'btn primary' : 'btn'}
                aria-selected={viewMode === 'split'}
                onClick={() => setViewMode('split')}
              >
                <IconLayoutColumns size={18} aria-hidden />
                {ui.viewSplit}
              </button>
              <button
                type="button"
                role="tab"
                className={viewMode === 'unified' ? 'btn primary' : 'btn'}
                aria-selected={viewMode === 'unified'}
                onClick={() => setViewMode('unified')}
              >
                <IconListDetails size={18} aria-hidden />
                {ui.viewUnified}
              </button>
              <button
                type="button"
                role="tab"
                className={viewMode === 'patch' ? 'btn primary' : 'btn'}
                aria-selected={viewMode === 'patch'}
                onClick={() => setViewMode('patch')}
              >
                <IconCode size={18} aria-hidden />
                {ui.viewPatch}
              </button>
            </div>

            <label className="row" style={{ gap: '0.45rem' }}>
              <span>{ui.contextLabel}</span>
              <select
                value={contextLines === 'all' ? 'all' : String(contextLines)}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === 'all') {
                    setContextLines('all');
                  } else {
                    setContextLines(Number(raw) as ContextMode);
                  }
                }}
              >
                <option value="0">0</option>
                <option value="1">1</option>
                <option value="3">3</option>
                <option value="5">5</option>
                <option value="all">{ui.contextAll}</option>
              </select>
            </label>
          </div>

          <div
            className="actions"
            role="group"
            aria-label={ui.optionsHeading}
            style={{ gap: '0.9rem' }}
          >
            <label className="check">
              <input
                type="checkbox"
                checked={options.ignoreWhitespace}
                onChange={(e) =>
                  setOptions((prev) => ({ ...prev, ignoreWhitespace: e.target.checked }))
                }
              />
              {ui.ignoreWhitespace}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={options.ignoreLeadingTrailing}
                disabled={options.ignoreWhitespace}
                onChange={(e) =>
                  setOptions((prev) => ({ ...prev, ignoreLeadingTrailing: e.target.checked }))
                }
              />
              {ui.ignoreLeadingTrailing}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={options.ignoreBlankLines}
                onChange={(e) =>
                  setOptions((prev) => ({ ...prev, ignoreBlankLines: e.target.checked }))
                }
              />
              {ui.ignoreBlankLines}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={options.ignoreCase}
                onChange={(e) =>
                  setOptions((prev) => ({ ...prev, ignoreCase: e.target.checked }))
                }
              />
              {ui.ignoreCase}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={collapseUnchanged}
                disabled={contextLines === 'all'}
                onChange={(e) => setCollapseUnchanged(e.target.checked)}
              />
              {ui.collapseUnchanged}
            </label>
          </div>
        </div>

        <p className="meta">{ui.privacyNote}</p>
      </div>

      {!diffResult.ok ? (
        <div className="panel" role="alert">
          <p className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start' }}>
            <IconAlertTriangle size={18} aria-hidden />
            {diffResult.error === 'limit-chars'
              ? formatTemplate(ui.errorLimitChars, { limit: formatCount(lang, MAX_CHARS) })
              : formatTemplate(ui.errorLimitLines, { limit: formatCount(lang, MAX_LINES) })}
          </p>
        </div>
      ) : (
        <div className="panel stack" aria-live="polite">
          <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))' }}>
            <div className="stat">
              <span>{ui.statAdded}</span>
              <strong style={{ color: COLOR_ADD }}>
                {formatCount(lang, diffResult.summary.added)}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statRemoved}</span>
              <strong style={{ color: COLOR_REMOVE }}>
                {formatCount(lang, diffResult.summary.removed)}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statModified}</span>
              <strong style={{ color: COLOR_MODIFY }}>
                {formatCount(lang, diffResult.summary.modified)}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statUnchanged}</span>
              <strong>{formatCount(lang, diffResult.summary.unchanged)}</strong>
            </div>
            <div className="stat">
              <span>{ui.statSimilarity}</span>
              <strong dir="ltr">{formatPercent(lang, diffResult.summary.similarity)}</strong>
            </div>
            <div className="stat">
              <span>{ui.statHunks}</span>
              <strong>{formatCount(lang, diffResult.summary.totalHunks)}</strong>
            </div>
          </div>

          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <div className="actions" role="group" aria-label={ui.hunkNavLabel}>
              <button
                type="button"
                className="btn"
                disabled={totalHunks === 0 || viewMode === 'patch'}
                onClick={() => jumpToHunk(activeHunk - 1)}
              >
                <IconArrowUp size={18} aria-hidden />
                {ui.prevHunk}
              </button>
              <button
                type="button"
                className="btn"
                disabled={totalHunks === 0 || viewMode === 'patch'}
                onClick={() => jumpToHunk(activeHunk + 1)}
              >
                <IconArrowDown size={18} aria-hidden />
                {ui.nextHunk}
              </button>
              <span className="meta">
                {totalHunks === 0
                  ? ui.noHunks
                  : formatTemplate(ui.hunkPosition, {
                      current: formatCount(lang, activeHunk + 1),
                      total: formatCount(lang, totalHunks),
                    })}
              </span>
            </div>

            <div className="actions">
              <span className="meta">
                {ui.algorithmLabel}:{' '}
                <strong>
                  {diffResult.summary.algorithm === 'myers'
                    ? ui.algorithmMyers
                    : ui.algorithmFallback}
                </strong>
              </span>
              <Copy common={common} text={patchText}>
                {ui.copyPatch}
              </Copy>
              <button
                type="button"
                className="btn primary"
                disabled={!patchText}
                onClick={handleDownloadPatch}
              >
                <IconDownload size={18} aria-hidden />
                {ui.downloadPatch}
              </button>
            </div>
          </div>

          {diffResult.summary.truncatedFallback && (
            <p className="meta row" role="status" style={{ gap: '0.4rem', justifyContent: 'flex-start' }}>
              <IconAlertTriangle size={16} aria-hidden />
              {ui.fallbackNotice}
            </p>
          )}

          {isBothEmpty ? (
            <p className="meta">{ui.emptyBanner}</p>
          ) : diffResult.summary.totalHunks === 0 ? (
            <p className="row" role="status" style={{ gap: '0.4rem', justifyContent: 'flex-start', color: COLOR_ADD }}>
              <IconCheck size={18} aria-hidden />
              {ui.identicalBanner}
            </p>
          ) : null}

          {!isBothEmpty && viewMode !== 'patch' && (
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'stretch', minWidth: 0 }}>
              <div
                aria-label={ui.minimapLabel}
                style={{
                  flex: '0 0 14px',
                  borderRadius: '4px',
                  border: '1px solid var(--line)',
                  overflow: 'hidden',
                  display: 'flex',
                  minHeight: '140px',
                  backgroundColor: 'rgba(148, 163, 184, 0.08)',
                }}
              >
                <svg
                  role="img"
                  aria-label={formatTemplate(ui.minimapAria, {
                    total: formatCount(lang, diffResult.rows.length),
                  })}
                  viewBox="0 0 12 200"
                  preserveAspectRatio="none"
                  style={{ width: '100%', height: '100%', display: 'block' }}
                >
                  {minimapSegments.map((seg, i) => {
                    const y = seg.startFraction * 200;
                    const h = Math.max(2, (seg.endFraction - seg.startFraction) * 200);
                    const fill =
                      seg.kind === 'add'
                        ? COLOR_ADD
                        : seg.kind === 'remove'
                          ? COLOR_REMOVE
                          : COLOR_MODIFY;
                    return <rect key={i} x={0} y={y} width={12} height={h} fill={fill} />;
                  })}
                  {activeHunkMeta && (
                    <rect
                      x={0}
                      y={(activeHunkMeta.rowStart / minimapRowCount) * 200}
                      width={3}
                      height={Math.max(
                        4,
                        ((activeHunkMeta.rowEnd - activeHunkMeta.rowStart) / minimapRowCount) * 200,
                      )}
                      fill={COLOR_ACTIVE_HUNK}
                    />
                  )}
                </svg>
              </div>

              <div className="table-scroll" style={{ flex: '1 1 auto', minWidth: 0 }}>
                {viewMode === 'split' ? (
                  <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', minWidth: '580px' }}>
                    <thead>
                      <tr>
                        <th scope="col" style={{ width: '2.8rem' }}>{ui.colLineA}</th>
                        <th scope="col" style={{ width: '1.6rem' }} aria-label={ui.colMarker} />
                        <th scope="col" dir="ltr">{leftName || ui.leftLabel}</th>
                        <th scope="col" style={{ width: '2.8rem' }}>{ui.colLineB}</th>
                        <th scope="col" style={{ width: '1.6rem' }} aria-label={ui.colMarker} />
                        <th scope="col" dir="ltr">{rightName || ui.rightLabel}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {splitDisplayItems.map((item) => {
                        if (item.kind === 'fold') {
                          return (
                            <tr key={item.id} style={{ backgroundColor: BG_FOLD }}>
                              <td colSpan={6} className="meta" style={{ textAlign: 'center', padding: '0.35rem 0.5rem' }}>
                                {formatTemplate(ui.foldedRows, {
                                  count: formatCount(lang, item.count),
                                })}
                              </td>
                            </tr>
                          );
                        }

                        const row = item.row;
                        const isFirstInHunk = row.hunkIndex >= 0 && !seenHunksSplit.has(row.hunkIndex);
                        if (isFirstInHunk) seenHunksSplit.add(row.hunkIndex);
                        const isActive = row.hunkIndex >= 0 && row.hunkIndex === activeHunk;

                        const leftBg =
                          row.kind === 'remove'
                            ? BG_REMOVE
                            : row.kind === 'modify'
                              ? BG_MODIFY_LEFT
                              : undefined;
                        const rightBg =
                          row.kind === 'add'
                            ? BG_ADD
                            : row.kind === 'modify'
                              ? BG_MODIFY_RIGHT
                              : undefined;

                        const leftMarker =
                          row.kind === 'remove'
                            ? ui.markerRemove
                            : row.kind === 'modify'
                              ? ui.markerModify
                              : ui.markerEqual;
                        const rightMarker =
                          row.kind === 'add'
                            ? ui.markerAdd
                            : row.kind === 'modify'
                              ? ui.markerModify
                              : ui.markerEqual;

                        const leftAccent =
                          row.kind === 'remove'
                            ? `3px solid ${COLOR_REMOVE}`
                            : row.kind === 'modify'
                              ? `3px solid ${COLOR_MODIFY}`
                              : undefined;
                        const rightAccent =
                          row.kind === 'add'
                            ? `3px solid ${COLOR_ADD}`
                            : row.kind === 'modify'
                              ? `3px solid ${COLOR_MODIFY}`
                              : undefined;

                        return (
                          <tr
                            key={`s-${item.rowIndex}`}
                            ref={setHunkRef(row.hunkIndex, isFirstInHunk)}
                            style={
                              isActive
                                ? { boxShadow: `inset 0 0 0 1px ${COLOR_ACTIVE_HUNK}` }
                                : undefined
                            }
                          >
                            <td
                              style={{
                                ...LINE_NO_STYLE,
                                backgroundColor: leftBg,
                                borderLeft: leftAccent,
                              }}
                            >
                              {row.leftLine ?? ''}
                            </td>
                            <td
                              aria-label={
                                row.kind === 'remove'
                                  ? ui.markerRemoveAria
                                  : row.kind === 'modify'
                                    ? ui.markerModifyAria
                                    : undefined
                              }
                              style={{
                                ...MARKER_STYLE,
                                backgroundColor: leftBg,
                                color:
                                  row.kind === 'remove'
                                    ? COLOR_REMOVE
                                    : row.kind === 'modify'
                                      ? COLOR_MODIFY
                                      : undefined,
                              }}
                            >
                              {leftMarker}
                            </td>
                            <td dir="ltr" style={{ ...CODE_CELL_STYLE, backgroundColor: leftBg }}>
                              {renderInlineSpans(row.leftSpans, row.leftText)}
                            </td>
                            <td
                              style={{
                                ...LINE_NO_STYLE,
                                backgroundColor: rightBg,
                                borderLeft: rightAccent,
                              }}
                            >
                              {row.rightLine ?? ''}
                            </td>
                            <td
                              aria-label={
                                row.kind === 'add'
                                  ? ui.markerAddAria
                                  : row.kind === 'modify'
                                    ? ui.markerModifyAria
                                    : undefined
                              }
                              style={{
                                ...MARKER_STYLE,
                                backgroundColor: rightBg,
                                color:
                                  row.kind === 'add'
                                    ? COLOR_ADD
                                    : row.kind === 'modify'
                                      ? COLOR_MODIFY
                                      : undefined,
                              }}
                            >
                              {rightMarker}
                            </td>
                            <td dir="ltr" style={{ ...CODE_CELL_STYLE, backgroundColor: rightBg }}>
                              {renderInlineSpans(row.rightSpans, row.rightText)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '420px' }}>
                    <thead>
                      <tr>
                        <th scope="col" style={{ width: '2.8rem' }}>{ui.colLineA}</th>
                        <th scope="col" style={{ width: '2.8rem' }}>{ui.colLineB}</th>
                        <th scope="col" style={{ width: '1.6rem' }} aria-label={ui.colMarker} />
                        <th scope="col">{ui.colContent}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {unifiedDisplayItems.map((item) => {
                        if (item.kind === 'fold') {
                          return (
                            <tr key={item.id} style={{ backgroundColor: BG_FOLD }}>
                              <td colSpan={4} className="meta" style={{ textAlign: 'center', padding: '0.35rem 0.5rem' }}>
                                {formatTemplate(ui.foldedRows, {
                                  count: formatCount(lang, item.count),
                                })}
                              </td>
                            </tr>
                          );
                        }

                        const row = item.row;
                        const isFirstInHunk =
                          row.hunkIndex >= 0 && !seenHunksUnified.has(row.hunkIndex);
                        if (isFirstInHunk) seenHunksUnified.add(row.hunkIndex);
                        const isActive = row.hunkIndex >= 0 && row.hunkIndex === activeHunk;

                        const rowBg =
                          row.kind === 'add'
                            ? BG_ADD
                            : row.kind === 'remove'
                              ? BG_REMOVE
                              : undefined;
                        const accent =
                          row.kind === 'add'
                            ? `3px solid ${COLOR_ADD}`
                            : row.kind === 'remove'
                              ? `3px solid ${COLOR_REMOVE}`
                              : undefined;
                        const marker =
                          row.kind === 'add'
                            ? ui.markerAdd
                            : row.kind === 'remove'
                              ? ui.markerRemove
                              : ui.markerEqual;

                        return (
                          <tr
                            key={`u-${item.rowIndex}`}
                            ref={setHunkRef(row.hunkIndex, isFirstInHunk)}
                            style={{
                              backgroundColor: rowBg,
                              boxShadow: isActive
                                ? `inset 0 0 0 1px ${COLOR_ACTIVE_HUNK}`
                                : undefined,
                            }}
                          >
                            <td style={{ ...LINE_NO_STYLE, borderLeft: accent }}>
                              {row.leftLine ?? ''}
                            </td>
                            <td style={LINE_NO_STYLE}>{row.rightLine ?? ''}</td>
                            <td
                              aria-label={
                                row.kind === 'add'
                                  ? ui.markerAddAria
                                  : row.kind === 'remove'
                                    ? ui.markerRemoveAria
                                    : undefined
                              }
                              style={{
                                ...MARKER_STYLE,
                                color:
                                  row.kind === 'add'
                                    ? COLOR_ADD
                                    : row.kind === 'remove'
                                      ? COLOR_REMOVE
                                      : undefined,
                              }}
                            >
                              {marker}
                            </td>
                            <td dir="ltr" style={CODE_CELL_STYLE}>
                              {renderInlineSpans(row.spans, row.text)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {viewMode === 'patch' && (
            <div className="stack">
              <h2>{ui.patchHeading}</h2>
              {!patchText ? (
                <p className="meta">{ui.patchEmpty}</p>
              ) : (
                <pre dir="ltr" style={{ overflowX: 'auto', margin: 0 }}>
                  {patchText}
                </pre>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
