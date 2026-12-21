import { useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import {
  IconArrowDown,
  IconArrowUp,
  IconBraces,
  IconChevronLeft,
  IconChevronRight,
  IconCode,
  IconDownload,
  IconEye,
  IconFileCode,
  IconPlayerPlay,
  IconRefresh,
  IconSearch,
  IconTable,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  MAX_DB_BYTES,
  SAMPLE_DB_NAME,
  buildSampleSqliteDb,
  bytesToHex,
  compareSqliteValues,
  computeColumnStats,
  executeReadOnlyQuery,
  exportSchemaDdl,
  exportToCsv,
  exportToJson,
  exportToSqlInserts,
  formatBlobPreview,
  formatCellText,
  parseSqliteDatabase,
  type SqlQueryErrorCode,
  type SqlQueryResult,
  type SqliteDatabase,
  type SqliteParseErrorCode,
  type SqliteSchemaObject,
  type SqliteValue,
} from './sqliteReader';

type TabId = 'browse' | 'query' | 'schema' | 'stats';
type SortState = { colIdx: number; dir: 'asc' | 'desc' } | null;

const SCOPED_CSS = `
.sqb-root {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-width: 0;
}
.sqb-notice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 8px;
  background: var(--soft);
  border: 1px solid var(--border);
  color: var(--navy);
  font-size: 14px;
}
.sqb-notice-text {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1 1 240px;
}
.sqb-drop-compact {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border: 1px dashed var(--blue);
  border-radius: 8px;
  background: #fff;
  transition: background-color 0.15s;
}
.sqb-drop-compact.over {
  background: var(--soft);
}
.sqb-file-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1 1 200px;
}
.sqb-file-name {
  font-family: var(--mono);
  font-size: 14px;
  font-weight: 600;
  color: var(--navy);
  overflow-wrap: anywhere;
}
.sqb-metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(136px, 1fr));
  gap: 10px;
}
.sqb-metric {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 10px 12px;
  min-width: 0;
}
.sqb-metric-label {
  display: block;
  font-size: 12px;
  color: var(--slate);
  margin-bottom: 2px;
}
.sqb-metric-val {
  display: block;
  font-family: var(--mono);
  font-size: 14px;
  font-weight: 600;
  color: var(--navy);
  overflow-wrap: anywhere;
}
.sqb-grid {
  display: grid;
  grid-template-columns: minmax(220px, 260px) minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}
@media (max-width: 900px) {
  .sqb-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
.sqb-sidebar {
  background: #f9f7f2;
  border: 1px solid var(--rule);
  border-radius: 8px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.sqb-group-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--slate);
  margin-bottom: 6px;
}
.sqb-obj-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.sqb-obj-item {
  display: flex;
  align-items: stretch;
  gap: 4px;
}
.sqb-obj-btn {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--navy);
  text-align: start;
  cursor: pointer;
  font-size: 13px;
  font-family: var(--mono);
  transition: background-color 0.12s, border-color 0.12s;
}
.sqb-obj-btn:hover {
  background: #fff;
  border-color: var(--border);
}
.sqb-obj-btn[aria-current="true"] {
  background: var(--soft);
  border-color: var(--blue);
  color: var(--blue);
  font-weight: 600;
}
.sqb-obj-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.sqb-obj-count {
  font-size: 11px;
  color: var(--slate);
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 1px 7px;
  flex-shrink: 0;
}
.sqb-icon-mini {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  flex-shrink: 0;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--slate);
  cursor: pointer;
}
.sqb-icon-mini:hover {
  background: #fff;
  border-color: var(--border);
  color: var(--blue);
}
.sqb-main {
  background: #f9f7f2;
  border: 1px solid var(--rule);
  border-radius: 8px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.sqb-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  border-bottom: 1px solid var(--border);
  padding-bottom: 10px;
}
.sqb-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  min-height: 40px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: #fff;
  color: var(--navy);
  font-size: 14px;
  font-weight: 540;
  cursor: pointer;
}
.sqb-tab[aria-selected="true"] {
  background: var(--blue);
  border-color: var(--blue);
  color: #fff;
}
.sqb-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.sqb-search-wrap {
  position: relative;
  flex: 1 1 200px;
  min-width: 0;
}
.sqb-search-wrap input {
  padding-inline-start: 34px !important;
}
.sqb-search-icon {
  position: absolute;
  inset-inline-start: 10px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--slate);
  pointer-events: none;
}
.sqb-pagesize {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--slate);
  flex-shrink: 0;
}
.sqb-pagesize select {
  width: auto !important;
  min-width: 72px;
  padding: 8px 10px !important;
}
.sqb-data-scroll {
  width: 100%;
  overflow-x: auto;
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 8px;
}
.sqb-data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.sqb-data-table th {
  position: sticky;
  top: 0;
  background: var(--soft);
  border-bottom: 1px solid var(--strong);
  padding: 8px 10px;
  white-space: nowrap;
  text-align: start;
}
.sqb-data-table td {
  padding: 7px 10px;
  border-bottom: 1px solid var(--border);
  vertical-align: top;
  max-width: 280px;
  overflow-wrap: anywhere;
  font-family: var(--mono);
  font-size: 12.5px;
}
.sqb-data-table tr:last-child td {
  border-bottom: none;
}
.sqb-sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: none;
  border: 0;
  padding: 0;
  color: var(--navy);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.sqb-sort-btn:hover {
  color: var(--blue);
}
.sqb-col-meta {
  display: block;
  font-family: var(--mono);
  font-size: 10.5px;
  font-weight: 400;
  color: var(--slate);
  margin-top: 2px;
}
.sqb-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 6px;
  border-radius: 4px;
  font-family: var(--mono);
  font-size: 11px;
  line-height: 1.5;
  border: 1px solid var(--border);
  background: #f3f5f8;
  color: var(--slate);
}
.sqb-pill-null {
  font-style: italic;
  color: var(--slate);
  background: #f4f5f7;
}
.sqb-pill-pk {
  color: var(--blue);
  background: var(--soft);
  border-color: var(--blue);
  font-weight: 600;
  margin-inline-start: 4px;
}
.sqb-pill-blob {
  color: #5b21b6;
  background: #f5f3ff;
  border-color: #ddd6fe;
  cursor: pointer;
}
.sqb-pill-blob:hover {
  border-color: #7c3aed;
}
.sqb-cell-long {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  max-width: 300px;
}
.sqb-pagination {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.sqb-export-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--border);
}
.sqb-pre {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 12px 14px;
  margin: 0;
  font-family: var(--mono);
  font-size: 13px;
  line-height: 1.55;
  overflow-x: auto;
  min-height: 100px !important;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.sqb-details summary {
  cursor: pointer;
  font-size: 13px;
  font-weight: 560;
  color: var(--blue);
  user-select: none;
}
.sqb-blob-panel {
  background: #fff;
  border: 1px solid var(--blue);
  border-radius: 8px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sqb-btn-sm {
  min-height: 36px !important;
  padding: 6px 12px !important;
  font-size: 13px;
}
.sqb-actions-tight {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.sqb-alert {
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid var(--risk);
  background: #fef2f2;
  color: var(--risk);
  font-size: 14px;
}
`;

function parseErrorText(
  code: SqliteParseErrorCode,
  ui: Record<string, string>,
): string {
  switch (code) {
    case 'empty-file':
      return ui.errorEmptyFile;
    case 'file-too-large':
      return ui.errorFileTooLarge;
    case 'too-short':
      return ui.errorTooShort;
    case 'invalid-magic':
      return ui.errorInvalidMagic;
    case 'invalid-page-size':
      return ui.errorInvalidPageSize;
    case 'invalid-encoding':
      return ui.errorInvalidEncoding;
    case 'corrupt-schema':
      return ui.errorCorruptSchema;
    case 'corrupt-page':
      return ui.errorCorruptPage;
    default:
      return ui.errorCorruptPage;
  }
}

function queryErrorText(
  code: SqlQueryErrorCode,
  detail: string | undefined,
  ui: Record<string, string>,
): string {
  switch (code) {
    case 'empty':
      return ui.queryErrorEmpty;
    case 'unsupported-statement':
      return detail ? `${ui.queryErrorUnsupported} (${detail})` : ui.queryErrorUnsupported;
    case 'syntax-error':
      return detail ? `${ui.queryErrorSyntax} (${detail})` : ui.queryErrorSyntax;
    case 'table-not-found':
      return detail ? `${ui.queryErrorTable} ${detail}` : ui.queryErrorTable;
    case 'column-not-found':
      return detail ? `${ui.queryErrorColumn} ${detail}` : ui.queryErrorColumn;
    case 'limit-error':
      return ui.queryErrorLimit;
    default:
      return ui.queryErrorSyntax;
  }
}

function triggerBinaryDownload(bytes: Uint8Array, fileName: string): void {
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/x-sqlite3' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

function triggerTextDownload(text: string, fileName: string, mime: string): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

function formatHexDump(bytes: Uint8Array, limit = 256): string {
  const slice = bytes.subarray(0, limit);
  const lines: string[] = [];
  for (let i = 0; i < slice.length; i += 16) {
    const chunk = slice.subarray(i, i + 16);
    const offset = i.toString(16).toUpperCase().padStart(4, '0');
    const hexParts: string[] = [];
    for (let j = 0; j < chunk.length; j++) {
      hexParts.push(chunk[j].toString(16).toUpperCase().padStart(2, '0'));
    }
    let ascii = '';
    for (let j = 0; j < chunk.length; j++) {
      const code = chunk[j];
      ascii += code >= 32 && code <= 126 ? String.fromCharCode(code) : '.';
    }
    lines.push(`${offset}  ${hexParts.join(' ').padEnd(47, ' ')}  ${ascii}`);
  }
  return lines.join('\n');
}

function buildSampleDatabaseState(): SqliteDatabase | null {
  const bytes = buildSampleSqliteDb();
  const parsed = parseSqliteDatabase(bytes, SAMPLE_DB_NAME);
  return parsed.ok ? parsed.database : null;
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialDb = useMemo(() => buildSampleDatabaseState(), []);
  const [database, setDatabase] = useState<SqliteDatabase | null>(initialDb);
  const [isSample, setIsSample] = useState<boolean>(initialDb !== null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const initialObjName =
    initialDb?.tables.find((t) => t.name === 'tasks')?.name ?? initialDb?.tables[0]?.name ?? '';
  const [selectedName, setSelectedName] = useState<string>(initialObjName);
  const [activeTab, setActiveTab] = useState<TabId>('browse');

  // Browse state
  const [filterText, setFilterText] = useState<string>('');
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState<number>(1);
  const [sortState, setSortState] = useState<SortState>(null);

  // SQL Query state
  const [queryText, setQueryText] = useState<string>(
    initialObjName ? `SELECT * FROM "${initialObjName}" ORDER BY "id" ASC LIMIT 50;` : '',
  );
  const [queryResult, setQueryResult] = useState<SqlQueryResult | null>(() => {
    if (!initialDb || !initialObjName) return null;
    return executeReadOnlyQuery(
      initialDb,
      `SELECT * FROM "${initialObjName}" ORDER BY "id" ASC LIMIT 50;`,
    );
  });

  // Schema view mode
  const [schemaMode, setSchemaMode] = useState<'selected' | 'all'>('selected');

  // BLOB preview modal/drawer
  const [activeBlob, setActiveBlob] = useState<{ label: string; bytes: Uint8Array } | null>(null);

  const selectedObject: SqliteSchemaObject | null = useMemo(() => {
    if (!database || !selectedName) return null;
    return database.schema.find((o) => o.name === selectedName) ?? null;
  }, [database, selectedName]);

  const activeTableData = useMemo(() => {
    if (!database || !selectedObject || selectedObject.type !== 'table') return null;
    return database.tableData[selectedObject.name] ?? null;
  }, [database, selectedObject]);

  const loadSample = () => {
    const sample = buildSampleDatabaseState();
    setParseError(null);
    setActiveBlob(null);
    setDatabase(sample);
    setIsSample(true);
    const defaultTbl = sample?.tables.find((t) => t.name === 'tasks')?.name ?? sample?.tables[0]?.name ?? '';
    setSelectedName(defaultTbl);
    setActiveTab('browse');
    setFilterText('');
    setPage(1);
    setSortState(null);
    if (sample && defaultTbl) {
      const starter = `SELECT * FROM "${defaultTbl}" ORDER BY "id" ASC LIMIT 50;`;
      setQueryText(starter);
      setQueryResult(executeReadOnlyQuery(sample, starter));
    } else {
      setQueryText('');
      setQueryResult(null);
    }
  };

  const handleDownloadSample = () => {
    triggerBinaryDownload(buildSampleSqliteDb(), SAMPLE_DB_NAME);
  };

  const closeDatabase = () => {
    setDatabase(null);
    setIsSample(false);
    setSelectedName('');
    setFilterText('');
    setPage(1);
    setSortState(null);
    setQueryResult(null);
    setActiveBlob(null);
    setParseError(null);
  };

  const handleFile = async (file: File) => {
    setParseError(null);
    setActiveBlob(null);
    if (file.size === 0) {
      setParseError(ui.errorEmptyFile);
      return;
    }
    if (file.size > MAX_DB_BYTES) {
      setParseError(ui.errorFileTooLarge);
      return;
    }
    try {
      const buf = await file.arrayBuffer();
      const parsed = parseSqliteDatabase(new Uint8Array(buf), file.name);
      if (!parsed.ok) {
        setParseError(parseErrorText(parsed.code, ui));
        return;
      }
      const db = parsed.database;
      setDatabase(db);
      setIsSample(false);
      const firstTable = db.tables.find((t) => !t.isInternal) ?? db.tables[0] ?? db.schema[0] ?? null;
      const firstName = firstTable?.name ?? '';
      setSelectedName(firstName);
      setFilterText('');
      setPage(1);
      setSortState(null);
      setActiveTab(firstTable?.type === 'table' ? 'browse' : 'schema');
      setSchemaMode('selected');
      if (firstTable?.type === 'table') {
        const starter = `SELECT * FROM "${firstTable.name.replace(/"/g, '""')}" LIMIT 50;`;
        setQueryText(starter);
        setQueryResult(executeReadOnlyQuery(db, starter));
      } else {
        setQueryText('');
        setQueryResult(null);
      }
    } catch {
      setParseError(ui.errorCorruptPage);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const selectSchemaObject = (obj: SqliteSchemaObject, jumpToTab?: TabId) => {
    setSelectedName(obj.name);
    setActiveBlob(null);
    setFilterText('');
    setPage(1);
    setSortState(null);
    if (jumpToTab) {
      setActiveTab(jumpToTab);
      if (jumpToTab === 'schema') setSchemaMode('selected');
      return;
    }
    if (obj.type === 'table') {
      if (activeTab === 'schema') setActiveTab('browse');
      if (database) {
        const safeTbl = obj.name.replace(/"/g, '""');
        const starter = `SELECT * FROM "${safeTbl}" LIMIT 50;`;
        setQueryText(starter);
        setQueryResult(executeReadOnlyQuery(database, starter));
      }
    } else {
      setActiveTab('schema');
      setSchemaMode('selected');
    }
  };

  // Filtered + sorted rows for Browse tab
  const filteredRows = useMemo(() => {
    if (!activeTableData) return [];
    const q = filterText.trim().toLowerCase();
    const base = !q
      ? activeTableData.rows
      : activeTableData.rows.filter((row) =>
          row.some((val) => {
            if (val === null) return 'null'.includes(q);
            return formatCellText(val).toLowerCase().includes(q);
          }),
        );
    if (!sortState) return base;
    return [...base].sort((a, b) => {
      const cmp = compareSqliteValues(a[sortState.colIdx] ?? null, b[sortState.colIdx] ?? null);
      return sortState.dir === 'desc' ? -cmp : cmp;
    });
  }, [activeTableData, filterText, sortState]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * pageSize;
  const pageRows = filteredRows.slice(pageStart, pageStart + pageSize);

  const columnStats = useMemo(() => {
    if (!activeTableData) return [];
    return computeColumnStats(activeTableData.columns, activeTableData.rows);
  }, [activeTableData]);

  const allDdl = useMemo(() => {
    if (!database) return '';
    return exportSchemaDdl(database.schema);
  }, [database]);

  const runQuery = (overrideSql?: string) => {
    if (!database) return;
    const sql = overrideSql ?? queryText;
    setActiveBlob(null);
    setQueryResult(executeReadOnlyQuery(database, sql));
  };

  const handleQueryKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      runQuery();
    }
  };

  const toggleSort = (colIdx: number) => {
    setPage(1);
    setSortState((prev) => {
      if (!prev || prev.colIdx !== colIdx) return { colIdx, dir: 'asc' };
      if (prev.dir === 'asc') return { colIdx, dir: 'desc' };
      return null;
    });
  };

  const renderCellValue = (val: SqliteValue, colLabel: string) => {
    if (val === null) {
      return <span className="sqb-pill sqb-pill-null">{ui.nullBadge}</span>;
    }
    if (val instanceof Uint8Array) {
      return (
        <button
          type="button"
          className="sqb-pill sqb-pill-blob"
          onClick={() => setActiveBlob({ label: colLabel, bytes: val })}
        >
          {formatBlobPreview(val, 6)}
        </button>
      );
    }
    const text = String(val);
    if (text.length > 140) {
      return (
        <span className="sqb-cell-long" title={text}>
          {text}
        </span>
      );
    }
    return text;
  };

  const renderExportButtons = (tableName: string, cols: string[], rows: SqliteValue[][]) => {
    const safeName = tableName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'export';
    const disabled = cols.length === 0 || rows.length === 0;
    return (
      <div className="sqb-export-bar">
        <span className="meta">{ui.exportLabel}</span>
        <button
          type="button"
          className="btn sqb-btn-sm"
          disabled={disabled}
          onClick={() => triggerTextDownload(exportToCsv(cols, rows), `${safeName}.csv`, 'text/csv')}
        >
          <IconDownload size={15} aria-hidden />
          {ui.exportCsv}
        </button>
        <button
          type="button"
          className="btn sqb-btn-sm"
          disabled={disabled}
          onClick={() =>
            triggerTextDownload(exportToJson(cols, rows), `${safeName}.json`, 'application/json')
          }
        >
          <IconDownload size={15} aria-hidden />
          {ui.exportJson}
        </button>
        <button
          type="button"
          className="btn sqb-btn-sm"
          disabled={disabled}
          onClick={() =>
            triggerTextDownload(
              exportToSqlInserts(tableName, cols, rows),
              `${safeName}-inserts.sql`,
              'application/sql',
            )
          }
        >
          <IconDownload size={15} aria-hidden />
          {ui.exportSql}
        </button>
      </div>
    );
  };

  const journalModeLabel = (mode: SqliteDatabase['header']['journalMode']): string => {
    if (mode === 'wal') return ui.journalWal;
    if (mode === 'rollback') return ui.journalRollback;
    return ui.journalUnknown;
  };

  const renderSchemaGroup = (
    title: string,
    items: SqliteSchemaObject[],
    showRowCount: boolean,
  ) => (
    <div>
      <div className="sqb-group-title">
        <span>{title}</span>
        <span dir="ltr">{formatNumber(lang, items.length)}</span>
      </div>
      {items.length === 0 ? (
        <p className="meta" style={{ margin: 0 }}>
          {ui.noneInGroup}
        </p>
      ) : (
        <ul className="sqb-obj-list">
          {items.map((obj) => {
            const rowCount =
              showRowCount && database ? database.tableData[obj.name]?.rows.length ?? 0 : 0;
            return (
              <li key={`${obj.type}-${obj.name}`} className="sqb-obj-item">
                <button
                  type="button"
                  className="sqb-obj-btn"
                  aria-current={selectedName === obj.name ? 'true' : undefined}
                  onClick={() => selectSchemaObject(obj)}
                >
                  <span className="sqb-obj-name" dir="ltr">
                    {obj.name}
                    {obj.isInternal ? ` (${ui.internalBadge})` : ''}
                  </span>
                  {showRowCount && (
                    <span className="sqb-obj-count" dir="ltr">
                      {formatNumber(lang, rowCount)}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  className="sqb-icon-mini"
                  aria-label={`${ui.viewDdlQuick}: ${obj.name}`}
                  title={ui.viewDdlQuick}
                  onClick={() => selectSchemaObject(obj, 'schema')}
                >
                  <IconCode size={15} aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  const hiddenFileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept=".db,.sqlite,.sqlite3,.db3,application/x-sqlite3,application/octet-stream"
      style={{ display: 'none' }}
      onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) void handleFile(file);
        e.target.value = '';
      }}
    />
  );

  const starterTableName =
    selectedObject?.type === 'table'
      ? selectedObject.name
      : database?.tables[0]?.name ?? 'tasks';
  const starterFirstCol =
    (database?.tableData[starterTableName]?.columns[0]?.name ?? 'id').replace(/"/g, '""');
  const starterNullableCol =
    (
      database?.tableData[starterTableName]?.columns.find((c) => !c.notNull && !c.primaryKey)
        ?.name ?? starterFirstCol
    ).replace(/"/g, '""');

  return (
    <div className="sqb-root" dir={dir}>
      <style>{SCOPED_CSS}</style>
      {hiddenFileInput}

      {parseError && (
        <div role="alert" className="sqb-alert">
          {parseError}
        </div>
      )}

      {!database ? (
        <div
          className={`drop ${isDragging ? 'over' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <IconTable size={36} aria-hidden />
          <h2>{ui.emptyTitle}</h2>
          <p className="meta" style={{ maxWidth: '52ch', margin: 0 }}>
            {ui.emptySubtitle}
          </p>
          <div className="sqb-actions-tight" style={{ justifyContent: 'center' }}>
            <button
              type="button"
              className="btn primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={18} aria-hidden />
              {ui.openFileButton}
            </button>
            <button type="button" className="btn" onClick={loadSample}>
              <IconRefresh size={18} aria-hidden />
              {ui.loadSampleButton}
            </button>
            <button type="button" className="btn" onClick={handleDownloadSample}>
              <IconDownload size={18} aria-hidden />
              {ui.downloadSampleButton}
            </button>
          </div>
          <p className="meta" style={{ margin: 0 }}>
            {ui.dropHint}
          </p>
        </div>
      ) : (
        <>
          {isSample && (
            <div className="sqb-notice" role="status">
              <div className="sqb-notice-text">
                <IconEye size={18} aria-hidden />
                <span>{ui.sampleNotice}</span>
              </div>
              <button type="button" className="btn sqb-btn-sm" onClick={handleDownloadSample}>
                <IconDownload size={15} aria-hidden />
                {ui.downloadSampleButton}
              </button>
            </div>
          )}

          <div
            className={`sqb-drop-compact ${isDragging ? 'over' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <div className="sqb-file-meta">
              <span className="meta">{ui.fileLabel}</span>
              <span className="sqb-file-name" dir="ltr">
                {database.fileName}
              </span>
            </div>
            <div className="sqb-actions-tight">
              <button
                type="button"
                className="btn primary sqb-btn-sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={16} aria-hidden />
                {ui.openFileButton}
              </button>
              <button type="button" className="btn sqb-btn-sm" onClick={loadSample}>
                <IconRefresh size={16} aria-hidden />
                {ui.loadSampleButton}
              </button>
              <button type="button" className="btn sqb-btn-sm" onClick={closeDatabase}>
                <IconX size={16} aria-hidden />
                {ui.closeDbButton}
              </button>
            </div>
          </div>

          <section className="panel stack" aria-label={ui.headerHeading} style={{ gap: 12 }}>
            <div className="sqb-metrics">
              <div className="sqb-metric">
                <span className="sqb-metric-label">{ui.statFileSize}</span>
                <span className="sqb-metric-val" dir="ltr">
                  {formatBytes(lang, database.header.fileSizeBytes)}
                </span>
              </div>
              <div className="sqb-metric">
                <span className="sqb-metric-label">{ui.statPageSize}</span>
                <span className="sqb-metric-val" dir="ltr">
                  {formatNumber(lang, database.header.pageSize)} B
                </span>
              </div>
              <div className="sqb-metric">
                <span className="sqb-metric-label">{ui.statTotalPages}</span>
                <span className="sqb-metric-val" dir="ltr">
                  {formatNumber(lang, database.header.databaseSizePages)}
                </span>
              </div>
              <div className="sqb-metric">
                <span className="sqb-metric-label">{ui.statFreelist}</span>
                <span className="sqb-metric-val" dir="ltr">
                  {formatNumber(lang, database.header.freelistPageCount)}
                </span>
              </div>
              <div className="sqb-metric">
                <span className="sqb-metric-label">{ui.statEncoding}</span>
                <span className="sqb-metric-val" dir="ltr">
                  {database.header.encoding}
                </span>
              </div>
              <div className="sqb-metric">
                <span className="sqb-metric-label">{ui.statObjects}</span>
                <span className="sqb-metric-val" dir="ltr">
                  {formatNumber(lang, database.tables.length)} /{' '}
                  {formatNumber(lang, database.views.length)} /{' '}
                  {formatNumber(lang, database.indexes.length)}
                </span>
              </div>
              <div className="sqb-metric">
                <span className="sqb-metric-label">{ui.statAppId}</span>
                <span className="sqb-metric-val" dir="ltr">
                  {database.header.applicationIdHex}
                </span>
              </div>
              <div className="sqb-metric">
                <span className="sqb-metric-label">{ui.statJournalMode}</span>
                <span className="sqb-metric-val">{journalModeLabel(database.header.journalMode)}</span>
              </div>
            </div>

            <details className="sqb-details">
              <summary>{ui.headerToggleDetails}</summary>
              <div className="sqb-data-scroll" style={{ marginTop: 10 }}>
                <table className="sqb-data-table">
                  <thead>
                    <tr>
                      <th scope="col">{ui.headerColField}</th>
                      <th scope="col">{ui.headerColValue}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>{ui.statUserVersion}</td>
                      <td dir="ltr">{formatNumber(lang, database.header.userVersion)}</td>
                    </tr>
                    <tr>
                      <td>{ui.hdrWriteRead}</td>
                      <td dir="ltr">
                        {database.header.writeVersion} / {database.header.readVersion}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.hdrReserved}</td>
                      <td dir="ltr">{formatNumber(lang, database.header.reservedSpace)}</td>
                    </tr>
                    <tr>
                      <td>{ui.hdrPayloadFractions}</td>
                      <td dir="ltr">
                        {database.header.maxPayloadFraction} / {database.header.minPayloadFraction} /{' '}
                        {database.header.leafPayloadFraction}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.hdrChangeCounter}</td>
                      <td dir="ltr">{formatNumber(lang, database.header.fileChangeCounter)}</td>
                    </tr>
                    <tr>
                      <td>{ui.hdrFirstFreelist}</td>
                      <td dir="ltr">{formatNumber(lang, database.header.firstFreelistTrunkPage)}</td>
                    </tr>
                    <tr>
                      <td>{ui.hdrSchemaCookie}</td>
                      <td dir="ltr">{formatNumber(lang, database.header.schemaCookie)}</td>
                    </tr>
                    <tr>
                      <td>{ui.hdrSchemaFormat}</td>
                      <td dir="ltr">{formatNumber(lang, database.header.schemaFormat)}</td>
                    </tr>
                    <tr>
                      <td>{ui.hdrCacheSize}</td>
                      <td dir="ltr">{formatNumber(lang, database.header.defaultCacheSize)}</td>
                    </tr>
                    <tr>
                      <td>{ui.hdrLargestRoot}</td>
                      <td dir="ltr">{formatNumber(lang, database.header.largestRootBtreePage)}</td>
                    </tr>
                    <tr>
                      <td>{ui.hdrIncrementalVacuum}</td>
                      <td dir="ltr">{formatNumber(lang, database.header.incrementalVacuumMode)}</td>
                    </tr>
                    <tr>
                      <td>{ui.hdrVersionValidFor}</td>
                      <td dir="ltr">{formatNumber(lang, database.header.versionValidFor)}</td>
                    </tr>
                    <tr>
                      <td>{ui.hdrSqliteVersion}</td>
                      <td dir="ltr">{database.header.sqliteVersion}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </details>

            {database.warnings.length > 0 && (
              <p className="meta" role="status" style={{ margin: 0, color: 'var(--risk)' }}>
                {ui.warningPrefix} {database.warnings.join(' · ')}
              </p>
            )}
          </section>

          <div className="sqb-grid">
            <aside className="sqb-sidebar" aria-label={ui.sidebarHeading}>
              <div className="row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ fontSize: 16, margin: 0 }}>{ui.sidebarHeading}</h2>
              </div>

              {renderSchemaGroup(ui.groupTables, database.tables, true)}
              {renderSchemaGroup(ui.groupViews, database.views, false)}
              {renderSchemaGroup(ui.groupIndexes, database.indexes, false)}
              {database.triggers.length > 0 &&
                renderSchemaGroup(ui.groupTriggers, database.triggers, false)}

              <Download
                common={common}
                text={allDdl}
                name={`${database.fileName.replace(/\.[^.]+$/, '')}-schema.sql`}
                type="application/sql"
              />
            </aside>

            <section className="sqb-main">
              <div className="sqb-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  className="sqb-tab"
                  aria-selected={activeTab === 'browse'}
                  onClick={() => setActiveTab('browse')}
                >
                  <IconTable size={16} aria-hidden />
                  {ui.tabBrowse}
                </button>
                <button
                  type="button"
                  role="tab"
                  className="sqb-tab"
                  aria-selected={activeTab === 'query'}
                  onClick={() => setActiveTab('query')}
                >
                  <IconPlayerPlay size={16} aria-hidden />
                  {ui.tabQuery}
                </button>
                <button
                  type="button"
                  role="tab"
                  className="sqb-tab"
                  aria-selected={activeTab === 'schema'}
                  onClick={() => setActiveTab('schema')}
                >
                  <IconFileCode size={16} aria-hidden />
                  {ui.tabSchema}
                </button>
                <button
                  type="button"
                  role="tab"
                  className="sqb-tab"
                  aria-selected={activeTab === 'stats'}
                  onClick={() => setActiveTab('stats')}
                >
                  <IconBraces size={16} aria-hidden />
                  {ui.tabStats}
                </button>
              </div>

              {activeBlob && (
                <div className="sqb-blob-panel" role="region" aria-label={activeBlob.label}>
                  <div className="sqb-toolbar" style={{ justifyContent: 'space-between' }}>
                    <strong dir="ltr">
                      {activeBlob.label} —{' '}
                      {ui.blobDetailTitle.replace('{bytes}', formatNumber(lang, activeBlob.bytes.length))}
                    </strong>
                    <div className="sqb-actions-tight">
                      <Copy common={common} text={bytesToHex(activeBlob.bytes)} />
                      <button
                        type="button"
                        className="btn sqb-btn-sm"
                        onClick={() => setActiveBlob(null)}
                      >
                        {ui.blobDialogClose}
                      </button>
                    </div>
                  </div>
                  <pre className="sqb-pre" dir="ltr">
                    {formatHexDump(activeBlob.bytes, 256)}
                  </pre>
                  {activeBlob.bytes.length > 256 && (
                    <span className="meta">{ui.blobTruncatedNote}</span>
                  )}
                </div>
              )}

              {activeTab === 'browse' && (
                <div className="stack" style={{ gap: 12 }}>
                  {!activeTableData || !selectedObject ? (
                    <p className="meta">{ui.noTableSelected}</p>
                  ) : (
                    <>
                      <div className="sqb-toolbar" style={{ justifyContent: 'space-between' }}>
                        <div className="sqb-actions-tight">
                          <h3 style={{ margin: 0, fontFamily: 'var(--mono)' }} dir="ltr">
                            {selectedObject.name}
                          </h3>
                          <span className="sqb-pill" dir="ltr">
                            {ui.rowsCountBadge.replace(
                              '{count}',
                              formatNumber(lang, activeTableData.rows.length),
                            )}
                          </span>
                          {activeTableData.overflowPagesRead > 0 && (
                            <span className="sqb-pill" dir="ltr">
                              {ui.overflowBadge.replace(
                                '{count}',
                                formatNumber(lang, activeTableData.overflowPagesRead),
                              )}
                            </span>
                          )}
                          {selectedObject.withoutRowid && (
                            <span className="sqb-pill">{ui.withoutRowidBadge}</span>
                          )}
                          {selectedObject.strict && (
                            <span className="sqb-pill">{ui.strictBadge}</span>
                          )}
                        </div>
                        <span className="meta">{ui.sortHint}</span>
                      </div>

                      {activeTableData.truncated && (
                        <p className="sqb-alert" role="status" style={{ margin: 0 }}>
                          {ui.truncatedWarning}
                        </p>
                      )}

                      <div className="sqb-toolbar">
                        <div className="sqb-search-wrap">
                          <IconSearch size={16} className="sqb-search-icon" aria-hidden />
                          <input
                            type="search"
                            value={filterText}
                            placeholder={ui.searchPlaceholder}
                            aria-label={ui.searchPlaceholder}
                            onChange={(e) => {
                              setFilterText(e.target.value);
                              setPage(1);
                            }}
                          />
                        </div>
                        {filterText && (
                          <button
                            type="button"
                            className="btn sqb-btn-sm"
                            onClick={() => {
                              setFilterText('');
                              setPage(1);
                            }}
                          >
                            {ui.clearFilter}
                          </button>
                        )}
                        <label className="sqb-pagesize">
                          <span>{ui.pageSizeLabel}</span>
                          <select
                            value={pageSize}
                            onChange={(e) => {
                              setPageSize(Number(e.target.value));
                              setPage(1);
                            }}
                          >
                            <option value={25}>25</option>
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                          </select>
                        </label>
                      </div>

                      {activeTableData.rows.length === 0 ? (
                        <p className="meta">{ui.emptyTable}</p>
                      ) : filteredRows.length === 0 ? (
                        <p className="meta">{ui.noMatchingRows}</p>
                      ) : (
                        <>
                          <div className="sqb-data-scroll">
                            <table className="sqb-data-table">
                              <thead>
                                <tr>
                                  {activeTableData.columns.map((col, colIdx) => {
                                    const activeDir =
                                      sortState?.colIdx === colIdx ? sortState.dir : null;
                                    return (
                                      <th
                                        key={col.name}
                                        scope="col"
                                        aria-sort={
                                          activeDir === 'asc'
                                            ? 'ascending'
                                            : activeDir === 'desc'
                                              ? 'descending'
                                              : 'none'
                                        }
                                      >
                                        <button
                                          type="button"
                                          className="sqb-sort-btn"
                                          onClick={() => toggleSort(colIdx)}
                                        >
                                          <span dir="ltr">{col.name}</span>
                                          {col.primaryKey && (
                                            <span className="sqb-pill sqb-pill-pk">
                                              {ui.pkBadge}
                                            </span>
                                          )}
                                          {activeDir === 'asc' && (
                                            <IconArrowUp size={14} aria-hidden />
                                          )}
                                          {activeDir === 'desc' && (
                                            <IconArrowDown size={14} aria-hidden />
                                          )}
                                        </button>
                                        {col.declaredType && (
                                          <span className="sqb-col-meta" dir="ltr">
                                            {col.declaredType}
                                          </span>
                                        )}
                                      </th>
                                    );
                                  })}
                                </tr>
                              </thead>
                              <tbody>
                                {pageRows.map((row, rIdx) => (
                                  <tr key={`${pageStart + rIdx}`}>
                                    {activeTableData.columns.map((col, cIdx) => (
                                      <td key={col.name}>
                                        {renderCellValue(row[cIdx] ?? null, col.name)}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          <div className="sqb-pagination">
                            <span className="meta">
                              {ui.showingRows
                                .replace('{start}', formatNumber(lang, pageStart + 1))
                                .replace(
                                  '{end}',
                                  formatNumber(lang, Math.min(pageStart + pageSize, filteredRows.length)),
                                )
                                .replace('{total}', formatNumber(lang, filteredRows.length))}
                            </span>
                            <div className="sqb-actions-tight">
                              <button
                                type="button"
                                className="btn sqb-btn-sm"
                                disabled={safePage <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                              >
                                <IconChevronLeft size={16} aria-hidden />
                                {ui.prevPage}
                              </button>
                              <span className="meta">
                                {ui.pageOf
                                  .replace('{page}', formatNumber(lang, safePage))
                                  .replace('{total}', formatNumber(lang, totalPages))}
                              </span>
                              <button
                                type="button"
                                className="btn sqb-btn-sm"
                                disabled={safePage >= totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                              >
                                {ui.nextPage}
                                <IconChevronRight size={16} aria-hidden />
                              </button>
                            </div>
                          </div>

                          {renderExportButtons(
                            activeTableData.name,
                            activeTableData.columns.map((c) => c.name),
                            filteredRows,
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>
              )}

              {activeTab === 'query' && (
                <div className="stack" style={{ gap: 12 }}>
                  <div className="sqb-actions-tight">
                    <button
                      type="button"
                      className="btn sqb-btn-sm"
                      onClick={() => {
                        const q = `SELECT * FROM "${starterTableName.replace(/"/g, '""')}" LIMIT 50;`;
                        setQueryText(q);
                        runQuery(q);
                      }}
                    >
                      {ui.presetSelectAll}
                    </button>
                    <button
                      type="button"
                      className="btn sqb-btn-sm"
                      onClick={() => {
                        const q =
                          starterTableName === 'tasks'
                            ? `SELECT id, title, est_hours AS hours FROM tasks WHERE status = 'done' AND priority <= 2 ORDER BY est_hours DESC LIMIT 2;`
                            : `SELECT * FROM "${starterTableName.replace(/"/g, '""')}" ORDER BY "${starterFirstCol}" DESC LIMIT 25;`;
                        setQueryText(q);
                        runQuery(q);
                      }}
                    >
                      {ui.presetFilter}
                    </button>
                    <button
                      type="button"
                      className="btn sqb-btn-sm"
                      onClick={() => {
                        const q = `SELECT COUNT(*) AS total FROM "${starterTableName.replace(/"/g, '""')}";`;
                        setQueryText(q);
                        runQuery(q);
                      }}
                    >
                      {ui.presetCount}
                    </button>
                    <button
                      type="button"
                      className="btn sqb-btn-sm"
                      onClick={() => {
                        const q = `SELECT * FROM "${starterTableName.replace(/"/g, '""')}" WHERE "${starterNullableCol}" IS NOT NULL LIMIT 25;`;
                        setQueryText(q);
                        runQuery(q);
                      }}
                    >
                      {ui.presetNonNull}
                    </button>
                  </div>

                  <label htmlFor="sqb-sql-input">
                    {ui.queryLabel}
                    <textarea
                      id="sqb-sql-input"
                      dir="ltr"
                      rows={4}
                      spellCheck={false}
                      placeholder={ui.queryPlaceholder}
                      value={queryText}
                      onChange={(e) => setQueryText(e.target.value)}
                      onKeyDown={handleQueryKeyDown}
                      style={{ minHeight: 112 }}
                    />
                  </label>

                  <div className="sqb-toolbar" style={{ justifyContent: 'space-between' }}>
                    <button
                      type="button"
                      className="btn primary sqb-btn-sm"
                      onClick={() => runQuery()}
                    >
                      <IconPlayerPlay size={16} aria-hidden />
                      {ui.runQueryButton}
                    </button>
                    {queryResult && queryResult.ok && (
                      <span className="meta" role="status">
                        {ui.queryStatus
                          .replace('{count}', formatNumber(lang, queryResult.rowCount))
                          .replace(
                            '{ms}',
                            formatNumber(lang, queryResult.elapsedMs, {
                              maximumFractionDigits: 2,
                            }),
                          )}
                      </span>
                    )}
                  </div>

                  <p className="meta" style={{ margin: 0 }}>
                    {ui.queryHint}
                  </p>

                  {queryResult && !queryResult.ok && (
                    <div role="alert" className="sqb-alert">
                      {queryErrorText(queryResult.code, queryResult.detail, ui)}
                    </div>
                  )}

                  {queryResult && queryResult.ok && (
                    <>
                      {queryResult.rows.length === 0 ? (
                        <p className="meta">{ui.queryEmptyResult}</p>
                      ) : (
                        <>
                          <div className="sqb-data-scroll">
                            <table className="sqb-data-table">
                              <thead>
                                <tr>
                                  {queryResult.columns.map((col, idx) => (
                                    <th key={`${col}-${idx}`} scope="col" dir="ltr">
                                      {col}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {queryResult.rows.map((row, rIdx) => (
                                  <tr key={rIdx}>
                                    {queryResult.columns.map((col, cIdx) => (
                                      <td key={`${col}-${cIdx}`}>
                                        {renderCellValue(row[cIdx] ?? null, col)}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          {renderExportButtons(
                            queryResult.tableName,
                            queryResult.columns,
                            queryResult.rows,
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>
              )}

              {activeTab === 'schema' && (
                <div className="stack" style={{ gap: 12 }}>
                  <div className="sqb-actions-tight">
                    <button
                      type="button"
                      className="btn sqb-btn-sm"
                      aria-pressed={schemaMode === 'selected'}
                      onClick={() => setSchemaMode('selected')}
                    >
                      {ui.schemaModeSelected}
                    </button>
                    <button
                      type="button"
                      className="btn sqb-btn-sm"
                      aria-pressed={schemaMode === 'all'}
                      onClick={() => setSchemaMode('all')}
                    >
                      {ui.schemaModeAll}
                    </button>
                  </div>

                  {schemaMode === 'all' ? (
                    <>
                      <pre className="sqb-pre" dir="ltr">
                        {allDdl}
                      </pre>
                      <div className="sqb-actions-tight">
                        <Copy common={common} text={allDdl} />
                        <Download
                          common={common}
                          text={allDdl}
                          name={`${database.fileName.replace(/\.[^.]+$/, '')}-schema.sql`}
                          type="application/sql"
                        />
                      </div>
                    </>
                  ) : !selectedObject ? (
                    <p className="meta">{ui.noTableSelected}</p>
                  ) : (
                    <>
                      <div className="sqb-metrics">
                        <div className="sqb-metric">
                          <span className="sqb-metric-label">{ui.schemaMetaType}</span>
                          <span className="sqb-metric-val" dir="ltr">
                            {selectedObject.type}
                          </span>
                        </div>
                        <div className="sqb-metric">
                          <span className="sqb-metric-label">{ui.schemaMetaRootPage}</span>
                          <span className="sqb-metric-val" dir="ltr">
                            {formatNumber(lang, selectedObject.rootPage)}
                          </span>
                        </div>
                        <div className="sqb-metric">
                          <span className="sqb-metric-label">{ui.schemaMetaTable}</span>
                          <span className="sqb-metric-val" dir="ltr">
                            {selectedObject.tableName}
                          </span>
                        </div>
                      </div>

                      {selectedObject.sql ? (
                        <>
                          <pre className="sqb-pre" dir="ltr">
                            {selectedObject.sql.endsWith(';')
                              ? selectedObject.sql
                              : `${selectedObject.sql};`}
                          </pre>
                          <div className="sqb-actions-tight">
                            <Copy common={common} text={selectedObject.sql} />
                          </div>
                        </>
                      ) : (
                        <p className="meta">{ui.schemaNoSql}</p>
                      )}

                      {selectedObject.type === 'table' && selectedObject.columns.length > 0 && (
                        <>
                          <h3 style={{ margin: '6px 0 0', fontSize: 15 }}>{ui.columnsHeading}</h3>
                          <div className="sqb-data-scroll">
                            <table className="sqb-data-table">
                              <thead>
                                <tr>
                                  <th scope="col">{ui.colName}</th>
                                  <th scope="col">{ui.colType}</th>
                                  <th scope="col">{ui.colConstraints}</th>
                                  <th scope="col">{ui.colDefault}</th>
                                  <th scope="col">{ui.colForeignKey}</th>
                                </tr>
                              </thead>
                              <tbody>
                                {selectedObject.columns.map((col) => (
                                  <tr key={col.name}>
                                    <td dir="ltr">{col.name}</td>
                                    <td dir="ltr">{col.declaredType || '—'}</td>
                                    <td>
                                      <div className="sqb-actions-tight" style={{ gap: 4 }}>
                                        {col.primaryKey && (
                                          <span className="sqb-pill sqb-pill-pk">
                                            {ui.pkBadge}
                                          </span>
                                        )}
                                        {col.isRowidAlias && (
                                          <span className="sqb-pill">{ui.rowidAliasBadge}</span>
                                        )}
                                        {col.notNull && (
                                          <span className="sqb-pill">{ui.notNullBadge}</span>
                                        )}
                                        {!col.primaryKey && !col.isRowidAlias && !col.notNull && '—'}
                                      </div>
                                    </td>
                                    <td dir="ltr">{col.defaultValue ?? '—'}</td>
                                    <td dir="ltr">
                                      {col.foreignKey
                                        ? `${col.foreignKey.table}(${col.foreignKey.column})`
                                        : '—'}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}

              {activeTab === 'stats' && (
                <div className="stack" style={{ gap: 12 }}>
                  {!activeTableData || activeTableData.rows.length === 0 ? (
                    <p className="meta">{ui.statsNoRows}</p>
                  ) : (
                    <div className="sqb-data-scroll">
                      <table className="sqb-data-table">
                        <thead>
                          <tr>
                            <th scope="col">{ui.statsColName}</th>
                            <th scope="col">{ui.statsColType}</th>
                            <th scope="col">{ui.statsColNulls}</th>
                            <th scope="col">{ui.statsColNonNull}</th>
                            <th scope="col">{ui.statsColDistinct}</th>
                            <th scope="col">{ui.statsColMin}</th>
                            <th scope="col">{ui.statsColMax}</th>
                            <th scope="col">{ui.statsColAvg}</th>
                            <th scope="col">{ui.statsColBlobs}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {columnStats.map((st) => (
                            <tr key={st.name}>
                              <td dir="ltr">{st.name}</td>
                              <td dir="ltr">{st.declaredType || '—'}</td>
                              <td dir="ltr">
                                {formatNumber(lang, st.nullCount)} (
                                {formatPercent(lang, st.nullFraction)})
                              </td>
                              <td dir="ltr">{formatPercent(lang, st.nonNullFraction)}</td>
                              <td dir="ltr">{formatNumber(lang, st.distinctCount)}</td>
                              <td dir="ltr">
                                {st.min !== null
                                  ? formatNumber(lang, st.min, { maximumFractionDigits: 2 })
                                  : '—'}
                              </td>
                              <td dir="ltr">
                                {st.max !== null
                                  ? formatNumber(lang, st.max, { maximumFractionDigits: 2 })
                                  : '—'}
                              </td>
                              <td dir="ltr">
                                {st.avg !== null
                                  ? formatNumber(lang, st.avg, { maximumFractionDigits: 2 })
                                  : '—'}
                              </td>
                              <td dir="ltr">{formatNumber(lang, st.blobCount)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>

          <p className="meta" style={{ margin: 0 }}>
            {ui.privacyNote}
          </p>
        </>
      )}
    </div>
  );
}
