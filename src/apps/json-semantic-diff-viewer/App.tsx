import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCheck,
  IconCode,
  IconColumns,
  IconDownload,
  IconFileCode,
  IconInfoCircle,
  IconListDetails,
  IconRefresh,
  IconTable,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  COMMON_IDENTITY_KEYS,
  DIFF_PRESETS,
  MAX_INPUT_CHARS,
  PRESET_ORDER,
  diffJsonStrings,
  formatCompactValue,
  formatJsonText,
  type ArrayMatchMode,
  type DiffEntry,
  type DiffError,
  type DiffKind,
  type DiffOptions,
  type DiffSummary,
  type DiffWarning,
  type PresetId,
} from './semanticDiff';

type OutputView = 'tree' | 'canonical' | 'patch' | 'distribution';
type DiffFilter = 'all-changes' | DiffKind | 'ignored';

const PRESET_LABEL_KEYS: Readonly<Record<PresetId, string>> = {
  'reordered-api': 'presetReorderedApi',
  'config-drift': 'presetConfigDrift',
  'array-reorder': 'presetArrayReorder',
  'type-precision': 'presetTypePrecision',
};

const KIND_COLOR: Readonly<Record<DiffKind, string>> = {
  added: '#16a34a',
  removed: '#dc2626',
  modified: '#d97706',
  'type-changed': '#7c3aed',
  moved: '#0284c7',
  unchanged: '#64748b',
};

const KIND_LABEL_KEYS: Readonly<Record<DiffKind, string>> = {
  added: 'kindAdded',
  removed: 'kindRemoved',
  modified: 'kindModified',
  'type-changed': 'kindTypeChanged',
  moved: 'kindMoved',
  unchanged: 'kindUnchanged',
};

const DEFAULT_PRESET: PresetId = 'array-reorder';

function interpolate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [key, value] of Object.entries(vars)) {
    out = out.replaceAll(`{${key}}`, String(value));
  }
  return out;
}

function downloadBlob(filename: string, text: string, mime = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function formatDiffError(error: DiffError, ui: Record<string, string>): string {
  const map: Record<DiffError['code'], string> = {
    'left-empty': ui.errLeftEmpty,
    'right-empty': ui.errRightEmpty,
    'left-too-large': ui.errLeftTooLarge,
    'right-too-large': ui.errRightTooLarge,
    'left-invalid-json': ui.errLeftInvalidJson,
    'right-invalid-json': ui.errRightInvalidJson,
    'max-depth': ui.errMaxDepth,
    'max-nodes': ui.errMaxNodes,
    'invalid-epsilon': ui.errInvalidEpsilon,
    'too-many-ignore-patterns': ui.errTooManyIgnorePatterns,
    'invalid-ignore-pattern': ui.errInvalidIgnorePattern,
    'invalid-identity-key': ui.errInvalidIdentityKey,
  };
  let message = interpolate(map[error.code] ?? ui.errLeftInvalidJson, {
    detail: error.detail ?? '',
  });
  if (error.line !== undefined && error.column !== undefined) {
    message += interpolate(ui.errLocationSuffix, {
      line: error.line,
      column: error.column,
    });
  }
  return message;
}

function formatWarning(warning: DiffWarning, ui: Record<string, string>): string {
  const template =
    warning.code === 'identity-fallback' ? ui.warnIdentityFallback : ui.warnMultisetPatch;
  return interpolate(template, { path: warning.path });
}

function formatRatio(lang: AppProps['lang'], fraction: number): string {
  return formatPercent(lang, fraction);
}

function cloneOptions(options: DiffOptions): DiffOptions {
  return { ...options };
}

function DistributionBar({
  summary,
  ui,
  lang,
}: {
  summary: DiffSummary;
  ui: Record<string, string>;
  lang: AppProps['lang'];
}) {
  const segments: { kind: DiffKind; count: number; color: string; label: string }[] = [
    { kind: 'added', count: summary.added, color: KIND_COLOR.added, label: ui.kindAdded },
    { kind: 'removed', count: summary.removed, color: KIND_COLOR.removed, label: ui.kindRemoved },
    { kind: 'modified', count: summary.modified, color: KIND_COLOR.modified, label: ui.kindModified },
    {
      kind: 'type-changed',
      count: summary.typeChanged,
      color: KIND_COLOR['type-changed'],
      label: ui.kindTypeChanged,
    },
    { kind: 'moved', count: summary.moved, color: KIND_COLOR.moved, label: ui.kindMoved },
    {
      kind: 'unchanged',
      count: summary.unchanged,
      color: KIND_COLOR.unchanged,
      label: ui.kindUnchanged,
    },
  ];

  const total = Math.max(summary.totalCompared, 1);
  const width = 640;
  const height = 28;
  let offsetX = 0;

  return (
    <div className="stack">
      <div className="row">
        <strong>{ui.chartHeading}</strong>
        <span className="meta">
          {interpolate(ui.chartTotalLabel, { total: summary.totalCompared })}
        </span>
      </div>

      <svg
        role="img"
        aria-label={ui.chartAriaLabel}
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height={height}
        preserveAspectRatio="none"
        style={{
          display: 'block',
          borderRadius: '6px',
          overflow: 'hidden',
          background: 'rgba(100,116,139,0.18)',
        }}
      >
        {segments.map((seg) => {
          if (seg.count <= 0) return null;
          const segWidth = (seg.count / total) * width;
          const x = offsetX;
          offsetX += segWidth;
          return (
            <rect
              key={seg.kind}
              x={x}
              y={0}
              width={segWidth}
              height={height}
              fill={seg.color}
            />
          );
        })}
      </svg>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>{ui.colKind}</th>
              <th>{ui.statChanges}</th>
              <th>{ui.statSimilarity}</th>
            </tr>
          </thead>
          <tbody>
            {segments.map((seg) => (
              <tr key={seg.kind}>
                <td>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        display: 'inline-block',
                        width: '0.65rem',
                        height: '0.65rem',
                        borderRadius: '2px',
                        backgroundColor: seg.color,
                        flexShrink: 0,
                      }}
                    />
                    <span>{seg.label}</span>
                  </span>
                </td>
                <td>{seg.count}</td>
                <td>{formatRatio(lang, summary.totalCompared > 0 ? seg.count / summary.totalCompared : 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="meta">
        {interpolate(ui.chartIgnoredNote, { count: summary.ignored })}
      </p>
    </div>
  );
}

function renderEntryMeta(entry: DiffEntry, ui: Record<string, string>): string | null {
  if (entry.kind === 'moved' && entry.leftIndex !== undefined && entry.rightIndex !== undefined) {
    return interpolate(ui.movedFromTo, {
      from: entry.leftIndex,
      to: entry.rightIndex,
    });
  }
  if (entry.kind === 'type-changed' && entry.leftType && entry.rightType) {
    return interpolate(ui.typeTransition, {
      from: entry.leftType,
      to: entry.rightType,
    });
  }
  return null;
}

export default function App({ lang, ui, common }: AppProps) {
  const initialPreset = DIFF_PRESETS[DEFAULT_PRESET];
  const [activePreset, setActivePreset] = useState<PresetId | null>(DEFAULT_PRESET);
  const [leftText, setLeftText] = useState<string>(initialPreset.left);
  const [rightText, setRightText] = useState<string>(initialPreset.right);
  const [options, setOptions] = useState<DiffOptions>(() => cloneOptions(initialPreset.options));
  const [epsilonText, setEpsilonText] = useState<string>(String(initialPreset.options.numericEpsilon));
  const [activeView, setActiveView] = useState<OutputView>('tree');
  const [activeFilter, setActiveFilter] = useState<DiffFilter>('all-changes');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [actionError, setActionError] = useState<string>('');

  const leftFileRef = useRef<HTMLInputElement>(null);
  const rightFileRef = useRef<HTMLInputElement>(null);

  const parsedEpsilon = useMemo(() => {
    const trimmed = epsilonText.trim();
    if (trimmed === '') return 0;
    const num = Number(trimmed);
    return num;
  }, [epsilonText]);

  const effectiveOptions: DiffOptions = useMemo(
    () => ({
      ...options,
      numericEpsilon: parsedEpsilon,
    }),
    [options, parsedEpsilon],
  );

  const result = useMemo(
    () => diffJsonStrings(leftText, rightText, effectiveOptions),
    [leftText, rightText, effectiveOptions],
  );

  const patchJson = useMemo(() => {
    if (!result.ok) return '';
    return JSON.stringify(result.patch, null, 2);
  }, [result]);

  const filteredEntries = useMemo(() => {
    if (!result.ok) return [];
    if (activeFilter === 'all-changes') {
      return result.entries.filter((e) => e.kind !== 'unchanged');
    }
    if (activeFilter === 'ignored') {
      return [];
    }
    return result.entries.filter((e) => e.kind === activeFilter);
  }, [result, activeFilter]);

  const applyPreset = (id: PresetId) => {
    const preset = DIFF_PRESETS[id];
    setActivePreset(id);
    setLeftText(preset.left);
    setRightText(preset.right);
    setOptions(cloneOptions(preset.options));
    setEpsilonText(String(preset.options.numericEpsilon));
    setActiveFilter('all-changes');
    setStatusMessage('');
    setActionError('');
  };

  const resetCurrent = () => {
    applyPreset(DEFAULT_PRESET);
  };

  const swapSides = () => {
    setActivePreset(null);
    setLeftText(rightText);
    setRightText(leftText);
    setActionError('');
    setStatusMessage(ui.statusSwapped);
  };

  const formatBoth = () => {
    const fmtLeft = formatJsonText(leftText, false);
    const fmtRight = formatJsonText(rightText, false);
    if (!fmtLeft.ok || !fmtRight.ok) {
      setStatusMessage('');
      setActionError(ui.errFormatFailed);
      return;
    }
    setLeftText(fmtLeft.formatted);
    setRightText(fmtRight.formatted);
    setActionError('');
    setStatusMessage(ui.statusFormatted);
  };

  const clearInputs = () => {
    setActivePreset(null);
    setLeftText('');
    setRightText('');
    setActionError('');
    setStatusMessage(ui.statusCleared);
  };

  const updateOption = <K extends keyof DiffOptions>(key: K, value: DiffOptions[K]) => {
    setActivePreset(null);
    setActionError('');
    setOptions((prev) => {
      if (key === 'ignoreArrayOrder') {
        const checked = Boolean(value);
        return {
          ...prev,
          ignoreArrayOrder: checked,
          arrayMatchMode: checked
            ? 'multiset'
            : prev.arrayMatchMode === 'multiset'
              ? 'index'
              : prev.arrayMatchMode,
        };
      }
      if (key === 'arrayMatchMode') {
        const mode = value as ArrayMatchMode;
        return {
          ...prev,
          arrayMatchMode: mode,
          ignoreArrayOrder: mode === 'multiset',
        };
      }
      return { ...prev, [key]: value };
    });
  };

  const handleFileUpload = (side: 'left' | 'right', event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_INPUT_CHARS * 4) {
      setStatusMessage('');
      setActionError(ui.errFileTooLarge);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (content.length > MAX_INPUT_CHARS) {
        setStatusMessage('');
        setActionError(ui.errFileTooLarge);
        return;
      }
      setActivePreset(null);
      if (side === 'left') setLeftText(content);
      else setRightText(content);
      setActionError('');
      setStatusMessage(interpolate(ui.statusLoadedFile, { name: file.name }));
    };
    reader.onerror = () => {
      setStatusMessage('');
      setActionError(ui.errFileRead);
    };
    reader.readAsText(file, 'utf-8');
  };

  const verdictText = !result.ok
    ? ui.verdictError
    : result.summary.identical
      ? ui.verdictIdentical
      : ui.verdictDifferent;

  const changesText = !result.ok ? '—' : String(result.summary.totalChanges);
  const similarityText = !result.ok ? '—' : formatRatio(lang, result.summary.similarity);
  const keyOrderText = !result.ok ? '—' : String(result.summary.keyOrderDifferences);

  return (
    <div className="stack">
      <div className="stack">
        <div className="row">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            <button type="button" className="btn" onClick={swapSides}>
              <IconArrowsExchange size={17} aria-hidden />
              {ui.swapSides}
            </button>
            <button type="button" className="btn" onClick={formatBoth}>
              <IconCode size={17} aria-hidden />
              {ui.formatBoth}
            </button>
            <button type="button" className="btn" onClick={clearInputs}>
              <IconTrash size={17} aria-hidden />
              {ui.clearInputs}
            </button>
            <button type="button" className="btn" onClick={resetCurrent}>
              <IconRefresh size={17} aria-hidden />
              {ui.resetPreset}
            </button>
          </div>
        </div>

        <div className="actions" role="group" aria-label={ui.presetsLabel}>
          {PRESET_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              className={activePreset === id ? 'btn primary' : 'btn'}
              aria-pressed={activePreset === id}
              onClick={() => applyPreset(id)}
            >
              {ui[PRESET_LABEL_KEYS[id]]}
            </button>
          ))}
        </div>
      </div>

      <div className="pair">
        <div className="stack">
          <div className="row">
            <label htmlFor="json-diff-left">
              <strong>{ui.inputLeftLabel}</strong>
            </label>
            <button
              type="button"
              className="btn"
              onClick={() => leftFileRef.current?.click()}
            >
              <IconUpload size={16} aria-hidden />
              {ui.uploadLeft}
            </button>
            <input
              ref={leftFileRef}
              type="file"
              accept=".json,application/json,text/plain"
              hidden
              onChange={(e) => handleFileUpload('left', e)}
            />
          </div>
          <textarea
            id="json-diff-left"
            rows={12}
            dir="ltr"
            spellCheck={false}
            placeholder={ui.inputPlaceholder}
            value={leftText}
            aria-invalid={!result.ok && result.error.side === 'left'}
            onChange={(e) => {
              setActivePreset(null);
              setLeftText(e.target.value);
            }}
            style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.88rem' }}
          />
        </div>

        <div className="stack">
          <div className="row">
            <label htmlFor="json-diff-right">
              <strong>{ui.inputRightLabel}</strong>
            </label>
            <button
              type="button"
              className="btn"
              onClick={() => rightFileRef.current?.click()}
            >
              <IconUpload size={16} aria-hidden />
              {ui.uploadRight}
            </button>
            <input
              ref={rightFileRef}
              type="file"
              accept=".json,application/json,text/plain"
              hidden
              onChange={(e) => handleFileUpload('right', e)}
            />
          </div>
          <textarea
            id="json-diff-right"
            rows={12}
            dir="ltr"
            spellCheck={false}
            placeholder={ui.inputPlaceholder}
            value={rightText}
            aria-invalid={!result.ok && result.error.side === 'right'}
            onChange={(e) => {
              setActivePreset(null);
              setRightText(e.target.value);
            }}
            style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.88rem' }}
          />
        </div>
      </div>

      {actionError && <p role="alert">{actionError}</p>}
      {statusMessage && (
        <p className="meta" role="status" aria-live="polite">
          {statusMessage}
        </p>
      )}

      <div className="panel stack">
        <div className="row">
          <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
            <IconAdjustments size={19} aria-hidden />
            {ui.optionsHeading}
          </h2>
        </div>

        <div className="pair">
          <div className="stack">
            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
              <input
                type="checkbox"
                style={{ width: 'auto', flexShrink: 0 }}
                checked={options.ignoreKeyOrder}
                onChange={(e) => updateOption('ignoreKeyOrder', e.target.checked)}
              />
              <span>{ui.optIgnoreKeyOrder}</span>
            </label>
            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
              <input
                type="checkbox"
                style={{ width: 'auto', flexShrink: 0 }}
                checked={options.ignoreArrayOrder}
                onChange={(e) => updateOption('ignoreArrayOrder', e.target.checked)}
              />
              <span>{ui.optIgnoreArrayOrder}</span>
            </label>
            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
              <input
                type="checkbox"
                style={{ width: 'auto', flexShrink: 0 }}
                checked={options.treatNullAsMissing}
                onChange={(e) => updateOption('treatNullAsMissing', e.target.checked)}
              />
              <span>{ui.optTreatNullAsMissing}</span>
            </label>
            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
              <input
                type="checkbox"
                style={{ width: 'auto', flexShrink: 0 }}
                checked={options.caseInsensitiveStrings}
                onChange={(e) => updateOption('caseInsensitiveStrings', e.target.checked)}
              />
              <span>{ui.optCaseInsensitive}</span>
            </label>
          </div>

          <div className="stack">
            <div className="pair">
              <label>
                {ui.arrayModeLabel}
                <select
                  value={options.arrayMatchMode}
                  onChange={(e) => updateOption('arrayMatchMode', e.target.value as ArrayMatchMode)}
                >
                  <option value="index">{ui.arrayModeIndex}</option>
                  <option value="identity">{ui.arrayModeIdentity}</option>
                  <option value="multiset">{ui.arrayModeMultiset}</option>
                </select>
              </label>

              <label>
                {ui.epsilonLabel}
                <input
                  type="text"
                  dir="ltr"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder={ui.epsilonPlaceholder}
                  value={epsilonText}
                  aria-invalid={!result.ok && result.error.code === 'invalid-epsilon'}
                  onChange={(e) => {
                    setActivePreset(null);
                    setEpsilonText(e.target.value);
                  }}
                />
              </label>
            </div>

            {options.arrayMatchMode === 'identity' && (
              <div className="stack">
                <label>
                  {ui.identityKeyLabel}
                  <input
                    type="text"
                    dir="ltr"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={ui.identityKeyPlaceholder}
                    value={options.identityKey}
                    aria-invalid={!result.ok && result.error.code === 'invalid-identity-key'}
                    onChange={(e) => updateOption('identityKey', e.target.value)}
                  />
                </label>
                <div className="actions">
                  {COMMON_IDENTITY_KEYS.map((key) => (
                    <button
                      key={key}
                      type="button"
                      className={options.identityKey === key ? 'btn primary' : 'btn'}
                      aria-pressed={options.identityKey === key}
                      onClick={() => updateOption('identityKey', key)}
                    >
                      {key}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <label>
              {ui.ignorePathsLabel}
              <input
                type="text"
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                placeholder={ui.ignorePathsPlaceholder}
                value={options.ignorePaths}
                aria-invalid={
                  !result.ok &&
                  (result.error.code === 'invalid-ignore-pattern' ||
                    result.error.code === 'too-many-ignore-patterns')
                }
                onChange={(e) => updateOption('ignorePaths', e.target.value)}
              />
            </label>
          </div>
        </div>
      </div>

      <div className="pair" aria-live="polite">
        <div className="stat">
          <span className="meta">{ui.statVerdict}</span>
          <strong>{verdictText}</strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statChanges}</span>
          <strong>{changesText}</strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statSimilarity}</span>
          <strong>{similarityText}</strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statKeyOrder}</span>
          <strong>{keyOrderText}</strong>
        </div>
      </div>

      {!result.ok ? (
        <div className="panel stack" role="alert">
          <div className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
            <IconAlertTriangle size={20} aria-hidden />
            <strong>{formatDiffError(result.error, ui)}</strong>
          </div>
        </div>
      ) : (
        <div className="panel stack">
          {result.summary.keyOrderDifferences > 0 && options.ignoreKeyOrder && (
            <p className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconInfoCircle size={17} aria-hidden />
              {interpolate(ui.reorderedKeysHint, {
                count: result.summary.keyOrderDifferences,
              })}
            </p>
          )}

          {result.warnings.length > 0 && (
            <div className="stack" role="status">
              {result.warnings.map((w, idx) => (
                <p
                  key={`${w.code}-${w.path}-${idx}`}
                  className="meta"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
                >
                  <IconAlertTriangle size={17} aria-hidden />
                  {formatWarning(w, ui)}
                </p>
              ))}
            </div>
          )}

          <div className="actions" role="tablist" aria-label={ui.viewTabsLabel}>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'tree'}
              className={activeView === 'tree' ? 'btn primary' : 'btn'}
              onClick={() => setActiveView('tree')}
            >
              <IconTable size={17} aria-hidden />
              {ui.viewTree}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'canonical'}
              className={activeView === 'canonical' ? 'btn primary' : 'btn'}
              onClick={() => setActiveView('canonical')}
            >
              <IconColumns size={17} aria-hidden />
              {ui.viewCanonical}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'patch'}
              className={activeView === 'patch' ? 'btn primary' : 'btn'}
              onClick={() => setActiveView('patch')}
            >
              <IconFileCode size={17} aria-hidden />
              {ui.viewPatch}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'distribution'}
              className={activeView === 'distribution' ? 'btn primary' : 'btn'}
              onClick={() => setActiveView('distribution')}
            >
              <IconListDetails size={17} aria-hidden />
              {ui.viewDistribution}
            </button>
          </div>

          {activeView === 'tree' && (
            <div className="stack">
              <div className="actions" role="group" aria-label={ui.filterLabel}>
                {(
                  [
                    ['all-changes', `${ui.filterAll} (${result.summary.totalChanges})`],
                    ['added', `${ui.filterAdded} (${result.summary.added})`],
                    ['removed', `${ui.filterRemoved} (${result.summary.removed})`],
                    ['modified', `${ui.filterModified} (${result.summary.modified})`],
                    ['type-changed', `${ui.filterTypeChanged} (${result.summary.typeChanged})`],
                    ['moved', `${ui.filterMoved} (${result.summary.moved})`],
                    ['unchanged', `${ui.filterUnchanged} (${result.summary.unchanged})`],
                    ['ignored', `${ui.filterIgnored} (${result.summary.ignored})`],
                  ] as [DiffFilter, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={activeFilter === key ? 'btn primary' : 'btn'}
                    aria-pressed={activeFilter === key}
                    onClick={() => setActiveFilter(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {activeFilter === 'ignored' ? (
                result.ignoredPaths.length === 0 ? (
                  <p className="meta">{ui.noIgnoredPaths}</p>
                ) : (
                  <div className="stack">
                    <strong>
                      {interpolate(ui.ignoredListHeading, { count: result.ignoredPaths.length })}
                    </strong>
                    <ul style={{ margin: 0, paddingInlineStart: '1.25rem' }}>
                      {result.ignoredPaths.map((p, idx) => (
                        <li key={`${p}-${idx}`}>
                          <code className="output" dir="ltr">
                            {p}
                          </code>
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              ) : result.summary.identical && activeFilter === 'all-changes' ? (
                <p style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                  <IconCheck size={18} aria-hidden />
                  {ui.zeroSemanticDiffsNote}
                </p>
              ) : filteredEntries.length === 0 ? (
                <p className="meta">{ui.noMatchingEntries}</p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colKind}</th>
                        <th>{ui.colPath}</th>
                        <th>{ui.colLeft}</th>
                        <th>{ui.colRight}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEntries.map((entry) => {
                        const detail = renderEntryMeta(entry, ui);
                        return (
                          <tr key={entry.id}>
                            <td>
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  fontWeight: 600,
                                  color: KIND_COLOR[entry.kind],
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {ui[KIND_LABEL_KEYS[entry.kind]]}
                              </span>
                              {detail && (
                                <div className="meta" style={{ whiteSpace: 'nowrap' }}>
                                  {detail}
                                </div>
                              )}
                            </td>
                            <td>
                              <div className="stack" style={{ gap: '0.2rem' }}>
                                <code className="output" dir="ltr">
                                  {entry.path}
                                </code>
                                <span className="meta" dir="ltr" style={{ fontSize: '0.78rem' }}>
                                  {entry.pointer || '/'}
                                </span>
                              </div>
                            </td>
                            <td>
                              {entry.hasLeft ? (
                                <code className="output" dir="ltr">
                                  {formatCompactValue(entry.leftValue)}
                                </code>
                              ) : (
                                <span className="meta">—</span>
                              )}
                            </td>
                            <td>
                              {entry.hasRight ? (
                                <code className="output" dir="ltr">
                                  {formatCompactValue(entry.rightValue)}
                                </code>
                              ) : (
                                <span className="meta">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeView === 'canonical' && (
            <div className="stack">
              <p className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                {result.canonicalLeft === result.canonicalRight ? (
                  <>
                    <IconCheck size={17} aria-hidden />
                    {ui.canonicalIdenticalBadge}
                  </>
                ) : (
                  <>
                    <IconInfoCircle size={17} aria-hidden />
                    {ui.canonicalDifferentBadge}
                  </>
                )}
              </p>

              <div className="pair">
                <div className="stack">
                  <div className="row">
                    <strong>{ui.canonicalLeftHeading}</strong>
                    <div className="actions">
                      <Copy common={common} text={result.canonicalLeft} />
                      <button
                        type="button"
                        className="btn"
                        onClick={() => downloadBlob('canonical-a.json', result.canonicalLeft)}
                      >
                        <IconDownload size={16} aria-hidden />
                        {ui.downloadCanonicalLeft}
                      </button>
                    </div>
                  </div>
                  <pre
                    className="output"
                    dir="ltr"
                    style={{ overflowX: 'auto', maxHeight: '420px', maxWidth: '100%' }}
                  >
                    {result.canonicalLeft}
                  </pre>
                </div>

                <div className="stack">
                  <div className="row">
                    <strong>{ui.canonicalRightHeading}</strong>
                    <div className="actions">
                      <Copy common={common} text={result.canonicalRight} />
                      <button
                        type="button"
                        className="btn"
                        onClick={() => downloadBlob('canonical-b.json', result.canonicalRight)}
                      >
                        <IconDownload size={16} aria-hidden />
                        {ui.downloadCanonicalRight}
                      </button>
                    </div>
                  </div>
                  <pre
                    className="output"
                    dir="ltr"
                    style={{ overflowX: 'auto', maxHeight: '420px', maxWidth: '100%' }}
                  >
                    {result.canonicalRight}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {activeView === 'patch' && (
            <div className="stack">
              <div className="row">
                <strong>
                  {interpolate(ui.patchHeading, { count: result.patch.length })}
                </strong>
                <div className="actions">
                  <Copy common={common} text={patchJson}>
                    {ui.copyPatch}
                  </Copy>
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => downloadBlob('diff.patch.json', patchJson)}
                  >
                    <IconDownload size={17} aria-hidden />
                    {ui.downloadPatch}
                  </button>
                </div>
              </div>

              {result.patch.length === 0 && (
                <p className="meta">{ui.patchEmptyNote}</p>
              )}

              <pre
                className="output"
                dir="ltr"
                style={{ overflowX: 'auto', maxHeight: '420px', maxWidth: '100%' }}
              >
                {patchJson}
              </pre>
            </div>
          )}

          {activeView === 'distribution' && (
            <DistributionBar summary={result.summary} ui={ui} lang={lang} />
          )}

          <p className="meta">{ui.privacyNote}</p>
        </div>
      )}
    </div>
  );
}
