import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconCopy,
  IconDownload,
  IconInfoCircle,
  IconPlus,
  IconRefresh,
  IconTable,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  LARGE_TEXTAREA_THRESHOLD,
  MAX_FILE_BYTES,
  MAX_FILTER_RULES,
  PRESET_DATA,
  buildInitialColumns,
  exportTable,
  getDelimiterNameKey,
  parseCsv,
  runPipeline,
  type ColumnConfig,
  type ColumnType,
  type DedupeKeep,
  type DelimiterChoice,
  type ExportFormat,
  type FilterCombinator,
  type FilterOperator,
  type FilterRule,
  type ParseErrorCode,
  type PresetId,
  type SortDir,
  type SortKey,
  type SortType,
} from './csvPipe';

const MAX_COPY_CHARS = 500_000;

const FILTER_OPERATORS: readonly FilterOperator[] = [
  'contains',
  'notContains',
  'equals',
  'notEquals',
  'startsWith',
  'endsWith',
  'gt',
  'gte',
  'lt',
  'lte',
  'isEmpty',
  'notEmpty',
  'regex',
];

function interpolate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

function formatFileSize(lang: AppProps['lang'], bytes: number, ui: Record<string, string>): string {
  if (bytes >= 1024 * 1024) {
    return `${formatNumber(lang, bytes / (1024 * 1024), {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    })} ${ui.unitMB}`;
  }
  return `${formatNumber(lang, Math.max(0.1, bytes / 1024), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} ${ui.unitKB}`;
}

function operatorLabel(op: FilterOperator, ui: Record<string, string>): string {
  switch (op) {
    case 'contains':
      return ui.opContains;
    case 'notContains':
      return ui.opNotContains;
    case 'equals':
      return ui.opEquals;
    case 'notEquals':
      return ui.opNotEquals;
    case 'startsWith':
      return ui.opStartsWith;
    case 'endsWith':
      return ui.opEndsWith;
    case 'gt':
      return ui.opGt;
    case 'gte':
      return ui.opGte;
    case 'lt':
      return ui.opLt;
    case 'lte':
      return ui.opLte;
    case 'isEmpty':
      return ui.opIsEmpty;
    case 'notEmpty':
      return ui.opNotEmpty;
    case 'regex':
      return ui.opRegex;
  }
}

function typeLabel(t: ColumnType, ui: Record<string, string>): string {
  switch (t) {
    case 'number':
      return ui.typeNumber;
    case 'date':
      return ui.typeDate;
    case 'text':
      return ui.typeText;
  }
}

function parseErrorText(code: ParseErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'empty':
      return ui.errorEmpty;
    case 'limit-bytes':
      return ui.errorLimitBytes;
    case 'limit-rows':
      return ui.errorLimitRows;
    case 'limit-columns':
      return ui.errorLimitColumns;
    case 'unclosed-quote':
      return ui.errorUnclosedQuote;
    case 'no-columns':
      return ui.errorNoColumns;
  }
}

function PipelineFunnelSvg({
  lang,
  ui,
  rawRows,
  afterFilterRows,
  afterDedupeRows,
  exportedRows,
}: {
  lang: AppProps['lang'];
  ui: Record<string, string>;
  rawRows: number;
  afterFilterRows: number;
  afterDedupeRows: number;
  exportedRows: number;
}) {
  const maxVal = Math.max(rawRows, 1);
  const stages = [
    { label: ui.funnelRaw, count: rawRows, color: '#64748b' },
    { label: ui.funnelFiltered, count: afterFilterRows, color: '#2563eb' },
    { label: ui.funnelDeduped, count: afterDedupeRows, color: '#7c3aed' },
    { label: ui.funnelExported, count: exportedRows, color: '#059669' },
  ];

  const barX = 160;
  const maxBarW = 360;

  return (
    <svg
      viewBox="0 0 640 156"
      role="img"
      aria-label={ui.funnelAriaLabel}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {stages.map((stage, idx) => {
        const y = 14 + idx * 34;
        const fraction = rawRows > 0 ? stage.count / maxVal : 0;
        const barW = stage.count > 0 ? Math.max(6, Math.round(fraction * maxBarW)) : 0;
        return (
          <g key={idx}>
            <text
              x="148"
              y={y + 15}
              textAnchor="end"
              fontSize="13"
              fill="currentColor"
              opacity="0.85"
            >
              {stage.label}
            </text>
            <rect
              x={barX}
              y={y}
              width={maxBarW}
              height="22"
              rx="6"
              fill="currentColor"
              opacity="0.09"
            />
            {barW > 0 && (
              <rect
                x={barX}
                y={y}
                width={barW}
                height="22"
                rx="6"
                fill={stage.color}
              />
            )}
            <text
              x={barX + maxBarW + 12}
              y={y + 15}
              fontSize="13"
              fontWeight="600"
              fill="currentColor"
            >
              {formatNumber(lang, stage.count)} ({formatPercent(lang, fraction)})
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState<string>(PRESET_DATA.crm);
  const [loadedFileName, setLoadedFileName] = useState<string>('');
  const [loadedFileSize, setLoadedFileSize] = useState<number>(0);
  const [delimiter, setDelimiter] = useState<DelimiterChoice>('auto');
  const [hasHeader, setHasHeader] = useState<boolean>(true);
  const [trimCells, setTrimCells] = useState<boolean>(true);
  const [skipEmptyRows, setSkipEmptyRows] = useState<boolean>(true);
  const [fileError, setFileError] = useState<'size' | 'read' | ''>('');

  const [columns, setColumns] = useState<ColumnConfig[]>([]);
  const [filterCombinator, setFilterCombinator] = useState<FilterCombinator>('AND');
  const [filters, setFilters] = useState<FilterRule[]>([]);
  const [dedupeEnabled, setDedupeEnabled] = useState<boolean>(false);
  const [dedupeAllColumns, setDedupeAllColumns] = useState<boolean>(false);
  const [dedupeKeyCols, setDedupeKeyCols] = useState<number[]>([]);
  const [dedupeKeep, setDedupeKeep] = useState<DedupeKeep>('first');
  const [dedupeCaseInsensitive, setDedupeCaseInsensitive] = useState<boolean>(true);

  const [primarySortCol, setPrimarySortCol] = useState<number>(-1);
  const [primarySortType, setPrimarySortType] = useState<SortType>('auto');
  const [primarySortDir, setPrimarySortDir] = useState<SortDir>('asc');

  const [secondarySortCol, setSecondarySortCol] = useState<number>(-1);
  const [secondarySortType, setSecondarySortType] = useState<SortType>('auto');
  const [secondarySortDir, setSecondarySortDir] = useState<SortDir>('asc');

  const [exportFormat, setExportFormat] = useState<ExportFormat>('csv');
  const [formulaSafe, setFormulaSafe] = useState<boolean>(true);
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState<number>(1);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'large' | 'failed'>('idle');

  const ruleCounterRef = useRef(1);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const parsed = useMemo(() => {
    if (!source.trim()) return null;
    return parseCsv(source, {
      delimiter,
      hasHeader,
      trimCells,
      skipEmptyRows,
    });
  }, [source, delimiter, hasHeader, trimCells, skipEmptyRows]);

  // Reset/re-sync columns when parsed schema changes
  const schemaSignature = useMemo(() => {
    if (!parsed?.ok) return '';
    return parsed.table.headers.join('\u001f');
  }, [parsed]);

  useEffect(() => {
    if (!parsed?.ok) {
      setColumns([]);
      setFilters([]);
      setDedupeKeyCols([]);
      setPrimarySortCol(-1);
      setSecondarySortCol(-1);
      return;
    }
    const headers = parsed.table.headers;
    setColumns((prev) => {
      const sameLength = prev.length === headers.length;
      const sameNames =
        sameLength &&
        prev.every((col) => col.sourceIndex < headers.length && headers[col.sourceIndex] === col.sourceName);
      if (sameNames) return prev;
      return buildInitialColumns(headers);
    });
    setFilters((prev) => prev.filter((r) => r.columnIndex >= 0 && r.columnIndex < headers.length));
    setDedupeKeyCols((prev) => {
      const valid = prev.filter((i) => i >= 0 && i < headers.length);
      if (valid.length > 0) return valid;
      return headers.length > 0 ? [0] : [];
    });
    setPrimarySortCol((prev) => (prev >= 0 && prev < headers.length ? prev : -1));
    setSecondarySortCol((prev) => (prev >= 0 && prev < headers.length ? prev : -1));
    setPage(1);
  }, [schemaSignature]);

  useEffect(() => {
    setPage(1);
  }, [
    filterCombinator,
    filters,
    dedupeEnabled,
    dedupeAllColumns,
    dedupeKeyCols,
    dedupeKeep,
    dedupeCaseInsensitive,
    primarySortCol,
    primarySortType,
    primarySortDir,
    secondarySortCol,
    secondarySortType,
    secondarySortDir,
    pageSize,
  ]);

  useEffect(() => {
    if (copyStatus !== 'copied') return;
    const id = setTimeout(() => setCopyStatus('idle'), 2000);
    return () => clearTimeout(id);
  }, [copyStatus]);

  const pipelineResult = useMemo(() => {
    if (!parsed?.ok) return null;
    const activeColumns =
      columns.length === parsed.table.headers.length
        ? columns
        : buildInitialColumns(parsed.table.headers);

    const primarySort: SortKey | null =
      primarySortCol >= 0
        ? { columnIndex: primarySortCol, type: primarySortType, dir: primarySortDir }
        : null;
    const secondarySort: SortKey | null =
      secondarySortCol >= 0
        ? { columnIndex: secondarySortCol, type: secondarySortType, dir: secondarySortDir }
        : null;

    return runPipeline(parsed.table, {
      columns: activeColumns,
      filterCombinator,
      filters,
      dedupe: {
        enabled: dedupeEnabled,
        allColumns: dedupeAllColumns,
        keyColumns: dedupeKeyCols,
        keep: dedupeKeep,
        caseInsensitive: dedupeCaseInsensitive,
      },
      primarySort,
      secondarySort,
    });
  }, [
    parsed,
    columns,
    filterCombinator,
    filters,
    dedupeEnabled,
    dedupeAllColumns,
    dedupeKeyCols,
    dedupeKeep,
    dedupeCaseInsensitive,
    primarySortCol,
    primarySortType,
    primarySortDir,
    secondarySortCol,
    secondarySortType,
    secondarySortDir,
  ]);

  const activeColumns = useMemo(() => {
    if (!parsed?.ok) return [];
    return columns.length === parsed.table.headers.length
      ? columns
      : buildInitialColumns(parsed.table.headers);
  }, [parsed, columns]);

  const isLargeSource = source.length > LARGE_TEXTAREA_THRESHOLD;

  const totalPages = pipelineResult
    ? Math.max(1, Math.ceil(pipelineResult.outputRows.length / pageSize))
    : 1;
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * pageSize;
  const pageRows = pipelineResult
    ? pipelineResult.outputRows.slice(pageStart, pageStart + pageSize)
    : [];

  const handleLoadPreset = (presetId: PresetId) => {
    setFileError('');
    setLoadedFileName('');
    setLoadedFileSize(0);
    setDelimiter('auto');
    setHasHeader(true);
    setFilters([]);
    setDedupeEnabled(false);
    setDedupeAllColumns(false);
    setPrimarySortCol(-1);
    setSecondarySortCol(-1);
    setSource(PRESET_DATA[presetId]);
    setCopyStatus('idle');
    setPage(1);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileError('');

    if (file.size > MAX_FILE_BYTES) {
      setFileError('size');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLoadedFileName(file.name);
        setLoadedFileSize(file.size);
        setSource(reader.result);
        setCopyStatus('idle');
        setPage(1);
      } else {
        setFileError('read');
      }
    };
    reader.onerror = () => setFileError('read');
    reader.readAsText(file, 'utf-8');
  };

  const handleClear = () => {
    setFileError('');
    setLoadedFileName('');
    setLoadedFileSize(0);
    setSource('');
    setColumns([]);
    setFilters([]);
    setDedupeEnabled(false);
    setDedupeKeyCols([]);
    setPrimarySortCol(-1);
    setSecondarySortCol(-1);
    setCopyStatus('idle');
    setPage(1);
  };

  const moveColumn = (idx: number, delta: -1 | 1) => {
    setColumns((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = prev.slice();
      const tmp = next[idx];
      next[idx] = next[target];
      next[target] = tmp;
      return next;
    });
  };

  const toggleColumnVisibility = (idx: number) => {
    setColumns((prev) =>
      prev.map((col, i) => (i === idx ? { ...col, visible: !col.visible } : col)),
    );
  };

  const renameColumn = (idx: number, nextName: string) => {
    setColumns((prev) =>
      prev.map((col, i) => (i === idx ? { ...col, outputName: nextName } : col)),
    );
  };

  const addFilterRule = () => {
    if (!parsed?.ok || filters.length >= MAX_FILTER_RULES) return;
    const id = `rule-${ruleCounterRef.current++}`;
    setFilters((prev) => [
      ...prev,
      {
        id,
        columnIndex: 0,
        operator: 'contains',
        value: '',
        caseSensitive: false,
      },
    ]);
  };

  const updateFilterRule = (id: string, patch: Partial<FilterRule>) => {
    setFilters((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeFilterRule = (id: string) => {
    setFilters((prev) => prev.filter((r) => r.id !== id));
  };

  const toggleDedupeKey = (colIdx: number) => {
    setDedupeKeyCols((prev) =>
      prev.includes(colIdx) ? prev.filter((i) => i !== colIdx) : [...prev, colIdx].sort((a, b) => a - b),
    );
  };

  const handleDownload = () => {
    if (!pipelineResult || pipelineResult.outputHeaders.length === 0) return;
    const exported = exportTable(
      pipelineResult.outputHeaders,
      pipelineResult.outputRows,
      exportFormat,
      { formulaSafe },
    );
    const baseName = loadedFileName
      ? loadedFileName.replace(/\.[^.]+$/, '')
      : 'cleaned-data';
    const safeName = baseName.replace(/[^\p{L}\p{N}_-]+/gu, '_') || 'cleaned-data';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([exported.content], { type: `${exported.mimeType};charset=utf-8` }),
    );
    a.download = `${safeName}.${exported.extension}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
  };

  const handleCopy = async () => {
    if (!pipelineResult || pipelineResult.outputHeaders.length === 0) return;
    const exported = exportTable(
      pipelineResult.outputHeaders,
      pipelineResult.outputRows,
      exportFormat,
      { formulaSafe },
    );
    if (exported.content.length > MAX_COPY_CHARS) {
      setCopyStatus('large');
      return;
    }
    try {
      await navigator.clipboard.writeText(exported.content);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
  };

  const formatExtLabel =
    exportFormat === 'csv' ? '.csv' : exportFormat === 'tsv' ? '.tsv' : '.json';

  return (
    <div className="stack">
      {/* Section 1: Source Data & Parse Options */}
      <div className="split">
        <div className="panel stack">
          <div className="row">
            <h2>{ui.sourceHeading}</h2>
            <div className="actions">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
                hidden
                onChange={handleFileChange}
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
                disabled={!source}
                onClick={handleClear}
              >
                <IconX size={18} aria-hidden />
                {ui.clearData}
              </button>
            </div>
          </div>

          <div className="actions" aria-label={ui.presetLabel}>
            <span className="meta">{ui.presetLabel}:</span>
            <button type="button" className="btn" onClick={() => handleLoadPreset('crm')}>
              {ui.presetCrm}
            </button>
            <button type="button" className="btn" onClick={() => handleLoadPreset('ecommerce')}>
              {ui.presetEcommerce}
            </button>
            <button type="button" className="btn" onClick={() => handleLoadPreset('serverLog')}>
              {ui.presetServerLog}
            </button>
          </div>

          {fileError && (
            <p role="alert" className="row">
              <IconAlertTriangle size={18} aria-hidden />
              <span>{fileError === 'size' ? ui.errorFileSize : ui.errorFileRead}</span>
            </p>
          )}

          {isLargeSource ? (
            <div className="panel stack">
              <p className="row">
                <IconInfoCircle size={18} aria-hidden />
                <span>
                  {interpolate(ui.largeFileNotice, {
                    name: loadedFileName || ui.pastedFileLabel,
                    size: formatFileSize(lang, loadedFileSize || source.length, ui),
                    rows: formatNumber(lang, parsed?.ok ? parsed.table.rawRowCount : 0),
                  })}
                </span>
              </p>
            </div>
          ) : (
            <textarea
              aria-label={ui.sourceInputLabel}
              dir="ltr"
              spellCheck={false}
              rows={8}
              placeholder={ui.sourcePlaceholder}
              value={source}
              onChange={(e) => {
                setFileError('');
                setLoadedFileName('');
                setLoadedFileSize(0);
                setSource(e.target.value);
                setCopyStatus('idle');
              }}
            />
          )}

          <p className="meta">{ui.privacyNote}</p>
        </div>

        <div className="panel stack">
          <div className="row">
            <h2>{ui.parseOptionsHeading}</h2>
            <IconAdjustments size={18} aria-hidden />
          </div>

          <label>
            {ui.delimiterLabel}
            <select
              value={delimiter}
              onChange={(e) => setDelimiter(e.target.value as DelimiterChoice)}
            >
              <option value="auto">{ui.delimAuto}</option>
              <option value=",">{ui.delimComma}</option>
              <option value=";">{ui.delimSemicolon}</option>
              <option value={'\t'}>{ui.delimTab}</option>
              <option value="|">{ui.delimPipe}</option>
            </select>
          </label>

          <div className="stack">
            <label className="check">
              <input
                type="checkbox"
                checked={hasHeader}
                onChange={(e) => setHasHeader(e.target.checked)}
              />
              {ui.hasHeader}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={trimCells}
                onChange={(e) => setTrimCells(e.target.checked)}
              />
              {ui.trimCells}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={skipEmptyRows}
                onChange={(e) => setSkipEmptyRows(e.target.checked)}
              />
              {ui.skipEmptyRows}
            </label>
          </div>

          {parsed?.ok && (
            <div className="stack">
              <p className="meta">
                {interpolate(ui.detectedDelimMeta, {
                  delim: ui[getDelimiterNameKey(parsed.table.delimiter)],
                })}
              </p>
              {parsed.table.raggedRows > 0 && (
                <p className="meta">
                  {interpolate(ui.raggedWarning, {
                    count: formatNumber(lang, parsed.table.raggedRows),
                  })}
                </p>
              )}
            </div>
          )}

          {!parsed ? (
            <p className="meta">{ui.errorEmpty}</p>
          ) : (
            !parsed.ok && (
              <p role="alert" className="row">
                <IconAlertTriangle size={18} aria-hidden />
                <span>{parseErrorText(parsed.error, ui)}</span>
              </p>
            )
          )}
        </div>
      </div>

      {/* Main Pipeline Workspace */}
      {parsed?.ok && pipelineResult && (
        <>
          {/* Section 2: Pipeline Funnel SVG */}
          <div className="panel stack">
            <div className="row">
              <h2>{ui.funnelHeading}</h2>
              <div className="actions">
                <span className="meta">
                  {interpolate(ui.droppedFilterMeta, {
                    count: formatNumber(lang, pipelineResult.droppedByFilter),
                  })}
                </span>
                <span className="meta">
                  {interpolate(ui.droppedDedupeMeta, {
                    count: formatNumber(lang, pipelineResult.droppedByDedupe),
                  })}
                </span>
              </div>
            </div>
            <PipelineFunnelSvg
              lang={lang}
              ui={ui}
              rawRows={pipelineResult.rawRows}
              afterFilterRows={pipelineResult.afterFilterRows}
              afterDedupeRows={pipelineResult.afterDedupeRows}
              exportedRows={pipelineResult.exportedRows}
            />
          </div>

          {/* Section 3: Column Manager & Live Quality Profiler */}
          <div className="panel stack">
            <div className="row">
              <h2>{ui.columnsHeading}</h2>
              <button
                type="button"
                className="btn"
                onClick={() => setColumns(buildInitialColumns(parsed.table.headers))}
              >
                <IconRefresh size={18} aria-hidden />
                {ui.resetColumns}
              </button>
            </div>

            {pipelineResult.outputHeaders.length === 0 && (
              <p role="alert" className="row">
                <IconAlertTriangle size={18} aria-hidden />
                <span>{ui.noVisibleColumnsWarning}</span>
              </p>
            )}

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colShow}</th>
                    <th>{ui.colOrder}</th>
                    <th>{ui.colOutputName}</th>
                    <th>{ui.colType}</th>
                    <th>{ui.colDistinct}</th>
                    <th>{ui.colUniquePct}</th>
                    <th>{ui.colBlanks}</th>
                    <th>{ui.colMinMax}</th>
                  </tr>
                </thead>
                <tbody>
                  {activeColumns.map((col, idx) => {
                    const profile = pipelineResult.profiles[col.sourceIndex];
                    return (
                      <tr key={col.sourceIndex}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={interpolate(ui.toggleColAria, { name: col.sourceName })}
                            checked={col.visible}
                            onChange={() => toggleColumnVisibility(idx)}
                          />
                        </td>
                        <td>
                          <div className="actions">
                            <button
                              type="button"
                              className="btn"
                              disabled={idx === 0}
                              aria-label={interpolate(ui.moveLeftAria, { name: col.sourceName })}
                              onClick={() => moveColumn(idx, -1)}
                            >
                              <IconArrowLeft size={16} aria-hidden />
                            </button>
                            <button
                              type="button"
                              className="btn"
                              disabled={idx === activeColumns.length - 1}
                              aria-label={interpolate(ui.moveRightAria, { name: col.sourceName })}
                              onClick={() => moveColumn(idx, 1)}
                            >
                              <IconArrowRight size={16} aria-hidden />
                            </button>
                          </div>
                        </td>
                        <td>
                          <div className="stack">
                            <input
                              type="text"
                              dir="ltr"
                              aria-label={interpolate(ui.renameColAria, { name: col.sourceName })}
                              value={col.outputName}
                              onChange={(e) => renameColumn(idx, e.target.value)}
                            />
                            <span className="meta">
                              {interpolate(ui.colSourceName, { name: col.sourceName })}
                            </span>
                          </div>
                        </td>
                        <td>{profile ? typeLabel(profile.detectedType, ui) : ui.dashEmpty}</td>
                        <td>{profile ? formatNumber(lang, profile.distinctCount) : ui.dashEmpty}</td>
                        <td>{profile ? formatPercent(lang, profile.uniqueRatio) : ui.dashEmpty}</td>
                        <td>{profile ? formatNumber(lang, profile.blankCount) : ui.dashEmpty}</td>
                        <td dir="ltr">
                          {profile && profile.nonEmptyCount > 0
                            ? `${profile.minValue} / ${profile.maxValue}`
                            : ui.dashEmpty}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 4: Composable Filter Rules */}
          <div className="panel stack">
            <div className="row">
              <h2>{ui.filtersHeading}</h2>
              <div className="actions">
                <label>
                  <span className="meta">{ui.combinatorLabel} </span>
                  <select
                    aria-label={ui.combinatorLabel}
                    value={filterCombinator}
                    onChange={(e) => setFilterCombinator(e.target.value as FilterCombinator)}
                  >
                    <option value="AND">{ui.combinatorAnd}</option>
                    <option value="OR">{ui.combinatorOr}</option>
                  </select>
                </label>
                <button
                  type="button"
                  className="btn"
                  disabled={filters.length >= MAX_FILTER_RULES}
                  onClick={addFilterRule}
                >
                  <IconPlus size={18} aria-hidden />
                  {ui.addRule}
                </button>
              </div>
            </div>

            {filters.length >= MAX_FILTER_RULES && (
              <p className="meta">
                {interpolate(ui.maxRulesHint, { max: formatNumber(lang, MAX_FILTER_RULES) })}
              </p>
            )}

            {pipelineResult.invalidRegexRuleIds.length > 0 && (
              <p role="alert" className="row">
                <IconAlertTriangle size={18} aria-hidden />
                <span>{ui.invalidRegexAlert}</span>
              </p>
            )}

            {filters.length === 0 ? (
              <p className="meta">{ui.noFiltersHint}</p>
            ) : (
              <div className="stack">
                {filters.map((rule) => {
                  const hideValue = rule.operator === 'isEmpty' || rule.operator === 'notEmpty';
                  const isNumericOp =
                    rule.operator === 'gt' ||
                    rule.operator === 'gte' ||
                    rule.operator === 'lt' ||
                    rule.operator === 'lte';
                  const isInvalidRegex = pipelineResult.invalidRegexRuleIds.includes(rule.id);

                  return (
                    <div
                      key={rule.id}
                      className="pair"
                      aria-invalid={isInvalidRegex ? true : undefined}
                    >
                      <select
                        aria-label={ui.ruleColumnAria}
                        value={String(rule.columnIndex)}
                        onChange={(e) =>
                          updateFilterRule(rule.id, { columnIndex: Number(e.target.value) })
                        }
                      >
                        {parsed.table.headers.map((header, hIdx) => (
                          <option key={hIdx} value={String(hIdx)}>
                            {header}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label={ui.ruleOperatorAria}
                        value={rule.operator}
                        onChange={(e) =>
                          updateFilterRule(rule.id, {
                            operator: e.target.value as FilterOperator,
                          })
                        }
                      >
                        {FILTER_OPERATORS.map((op) => (
                          <option key={op} value={op}>
                            {operatorLabel(op, ui)}
                          </option>
                        ))}
                      </select>

                      {!hideValue && (
                        <input
                          type="text"
                          dir="ltr"
                          aria-label={ui.ruleValueAria}
                          placeholder={ui.ruleValuePlaceholder}
                          value={rule.value}
                          onChange={(e) =>
                            updateFilterRule(rule.id, { value: e.target.value })
                          }
                        />
                      )}

                      <div className="actions">
                        {!hideValue && !isNumericOp && (
                          <label className="check">
                            <input
                              type="checkbox"
                              checked={rule.caseSensitive}
                              onChange={(e) =>
                                updateFilterRule(rule.id, { caseSensitive: e.target.checked })
                              }
                            />
                            {ui.ruleCaseSensitive}
                          </label>
                        )}
                        <button
                          type="button"
                          className="btn"
                          aria-label={ui.removeRuleAria}
                          onClick={() => removeFilterRule(rule.id)}
                        >
                          <IconTrash size={16} aria-hidden />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 5: Composite Deduplication & Smart Sort */}
          <div className="split">
            <div className="panel stack">
              <div className="row">
                <h2>{ui.dedupeHeading}</h2>
                <span className="meta">
                  {interpolate(ui.dedupeResultBadge, {
                    count: formatNumber(lang, pipelineResult.droppedByDedupe),
                  })}
                </span>
              </div>

              <label className="check">
                <input
                  type="checkbox"
                  checked={dedupeEnabled}
                  onChange={(e) => setDedupeEnabled(e.target.checked)}
                />
                {ui.dedupeEnabled}
              </label>

              <div className="pair">
                <label>
                  {ui.dedupeKeepLabel}
                  <select
                    disabled={!dedupeEnabled}
                    value={dedupeKeep}
                    onChange={(e) => setDedupeKeep(e.target.value as DedupeKeep)}
                  >
                    <option value="first">{ui.dedupeKeepFirst}</option>
                    <option value="last">{ui.dedupeKeepLast}</option>
                  </select>
                </label>

                <div className="stack">
                  <label className="check">
                    <input
                      type="checkbox"
                      disabled={!dedupeEnabled}
                      checked={dedupeAllColumns}
                      onChange={(e) => setDedupeAllColumns(e.target.checked)}
                    />
                    {ui.dedupeScopeAll}
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      disabled={!dedupeEnabled}
                      checked={dedupeCaseInsensitive}
                      onChange={(e) => setDedupeCaseInsensitive(e.target.checked)}
                    />
                    {ui.dedupeCaseInsensitive}
                  </label>
                </div>
              </div>

              {dedupeEnabled && !dedupeAllColumns && (
                <div className="stack">
                  <span className="meta">{ui.dedupeKeyColumnsLabel}</span>
                  <div className="actions">
                    {parsed.table.headers.map((header, idx) => (
                      <label key={idx} className="check">
                        <input
                          type="checkbox"
                          checked={dedupeKeyCols.includes(idx)}
                          onChange={() => toggleDedupeKey(idx)}
                        />
                        {header}
                      </label>
                    ))}
                  </div>
                  {dedupeKeyCols.length === 0 && (
                    <p role="alert" className="meta">
                      {ui.dedupeNoKeysWarning}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="panel stack">
              <h2>{ui.sortHeading}</h2>

              <div className="pair">
                <label>
                  {ui.primarySortLabel}
                  <select
                    value={String(primarySortCol)}
                    onChange={(e) => setPrimarySortCol(Number(e.target.value))}
                  >
                    <option value="-1">{ui.sortNone}</option>
                    {parsed.table.headers.map((header, idx) => (
                      <option key={idx} value={String(idx)}>
                        {header}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  {ui.sortTypeLabel}
                  <select
                    disabled={primarySortCol < 0}
                    value={primarySortType}
                    onChange={(e) => setPrimarySortType(e.target.value as SortType)}
                  >
                    <option value="auto">{ui.sortTypeAuto}</option>
                    <option value="text">{ui.sortTypeText}</option>
                    <option value="number">{ui.sortTypeNumber}</option>
                    <option value="date">{ui.sortTypeDate}</option>
                  </select>
                </label>

                <label>
                  {ui.sortDirLabel}
                  <select
                    disabled={primarySortCol < 0}
                    value={primarySortDir}
                    onChange={(e) => setPrimarySortDir(e.target.value as SortDir)}
                  >
                    <option value="asc">{ui.sortAsc}</option>
                    <option value="desc">{ui.sortDesc}</option>
                  </select>
                </label>
              </div>

              <div className="pair">
                <label>
                  {ui.secondarySortLabel}
                  <select
                    value={String(secondarySortCol)}
                    onChange={(e) => setSecondarySortCol(Number(e.target.value))}
                  >
                    <option value="-1">{ui.sortNone}</option>
                    {parsed.table.headers.map((header, idx) => (
                      <option key={idx} value={String(idx)}>
                        {header}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  {ui.sortTypeLabel}
                  <select
                    disabled={secondarySortCol < 0}
                    value={secondarySortType}
                    onChange={(e) => setSecondarySortType(e.target.value as SortType)}
                  >
                    <option value="auto">{ui.sortTypeAuto}</option>
                    <option value="text">{ui.sortTypeText}</option>
                    <option value="number">{ui.sortTypeNumber}</option>
                    <option value="date">{ui.sortTypeDate}</option>
                  </select>
                </label>

                <label>
                  {ui.sortDirLabel}
                  <select
                    disabled={secondarySortCol < 0}
                    value={secondarySortDir}
                    onChange={(e) => setSecondarySortDir(e.target.value as SortDir)}
                  >
                    <option value="asc">{ui.sortAsc}</option>
                    <option value="desc">{ui.sortDesc}</option>
                  </select>
                </label>
              </div>
            </div>
          </div>

          {/* Section 6: Output Preview & Export */}
          <div className="panel stack">
            <div className="row">
              <div className="actions">
                <IconTable size={20} aria-hidden />
                <h2>{ui.outputHeading}</h2>
              </div>

              <div className="actions">
                <select
                  aria-label={ui.exportFormatLabel}
                  value={exportFormat}
                  onChange={(e) => {
                    setExportFormat(e.target.value as ExportFormat);
                    setCopyStatus('idle');
                  }}
                >
                  <option value="csv">{ui.formatCsv}</option>
                  <option value="tsv">{ui.formatTsv}</option>
                  <option value="json">{ui.formatJson}</option>
                </select>

                <button
                  type="button"
                  className="btn"
                  disabled={pipelineResult.outputHeaders.length === 0}
                  aria-live="polite"
                  onClick={handleCopy}
                >
                  {copyStatus === 'copied' ? (
                    <IconCheck size={18} aria-hidden />
                  ) : (
                    <IconCopy size={18} aria-hidden />
                  )}
                  {copyStatus === 'copied' ? ui.copiedDone : ui.copyOutput}
                </button>

                <button
                  type="button"
                  className="btn primary"
                  disabled={pipelineResult.outputHeaders.length === 0}
                  onClick={handleDownload}
                >
                  <IconDownload size={18} aria-hidden />
                  {interpolate(ui.downloadExport, { ext: formatExtLabel })}
                </button>
              </div>
            </div>

            <div className="row">
              <label className="check">
                <input
                  type="checkbox"
                  checked={formulaSafe}
                  disabled={exportFormat === 'json'}
                  onChange={(e) => setFormulaSafe(e.target.checked)}
                />
                {ui.formulaSafeLabel}
              </label>

              <label className="actions">
                <span className="meta">{ui.pageSizeLabel}</span>
                <select
                  aria-label={ui.pageSizeLabel}
                  value={String(pageSize)}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                >
                  <option value="25">25</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                </select>
              </label>
            </div>

            {copyStatus === 'large' && (
              <p role="alert" className="meta">
                {ui.copyDisabledLarge}
              </p>
            )}
            {copyStatus === 'failed' && (
              <p role="alert" className="meta">
                {common.copyManually}
              </p>
            )}

            <div className="row">
              <span className="meta">
                {interpolate(ui.paginationStatus, {
                  page: formatNumber(lang, safePage),
                  pages: formatNumber(lang, totalPages),
                  total: formatNumber(lang, pipelineResult.outputRows.length),
                })}
              </span>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <IconArrowLeft size={16} aria-hidden />
                  {ui.prevPage}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  {ui.nextPage}
                  <IconArrowRight size={16} aria-hidden />
                </button>
              </div>
            </div>

            {pipelineResult.outputHeaders.length === 0 ? (
              <p className="meta">{ui.noVisibleColumnsWarning}</p>
            ) : pageRows.length === 0 ? (
              <p className="meta">{ui.emptyTableHint}</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.rowIndexHeader}</th>
                      {pipelineResult.outputHeaders.map((header, idx) => (
                        <th key={idx}>{header}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((row, rowIdx) => (
                      <tr key={pageStart + rowIdx}>
                        <td>{formatNumber(lang, pageStart + rowIdx + 1)}</td>
                        {row.map((cell, colIdx) => (
                          <td key={colIdx} dir="ltr">
                            {cell === '' ? <span className="meta">{ui.dashEmpty}</span> : cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
