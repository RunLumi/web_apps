import { useCallback, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowDown,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUp,
  IconInfoCircle,
  IconPlayerPlay,
  IconRefresh,
  IconTable,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  MAX_FILE_BYTES,
  buildDemoBundle,
  formatCompactBytes,
  formatRatio,
  generateExportOutput,
  inspectColumnarBytes,
  profileColumn,
  type CellValue,
  type DemoDatasetId,
  type ExportFormat,
  type InspectedMetadata,
  type InspectErrorCode,
  type ParquetMetadata,
  type SchemaTreeNode,
  type TabularDataset,
  type TabularRow,
} from './columnarInspector';

type WorkspaceTab = 'data' | 'schema' | 'rowgroups' | 'profiler' | 'export';
type SortDirection = 'asc' | 'desc';

interface DuckDbRowTable {
  toArray(): Array<Record<string, unknown>>;
  schema?: { fields?: Array<{ name: string }> };
}

interface DuckDbConnection {
  query(sql: string): Promise<DuckDbRowTable>;
  close(): Promise<void>;
}

interface DuckDbInstance {
  instantiate(mainModule: string, pthreadWorker?: string): Promise<void>;
  registerFileBuffer(name: string, buffer: Uint8Array): Promise<void>;
  connect(): Promise<DuckDbConnection>;
  terminate(): Promise<void>;
}

interface DuckDbBundle {
  mainModule: string;
  mainWorker: string | null;
  pthreadWorker: string | null;
}

interface DuckDbModuleLike {
  getJsDelivrBundles(): Record<string, unknown>;
  selectBundle(bundles: Record<string, unknown>): Promise<DuckDbBundle>;
  VoidLogger: new () => unknown;
  AsyncDuckDB: new (logger: unknown, worker: Worker) => DuckDbInstance;
}

function interpolate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [key, value] of Object.entries(vars)) {
    out = out.replaceAll(`{${key}}`, String(value));
  }
  return out;
}

function normalizeDuckValue(val: unknown): CellValue {
  if (val === null || val === undefined) return null;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return Number.isFinite(val) ? val : String(val);
  if (typeof val === 'bigint') return val.toString();
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string') return val;
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

function flattenSchemaTree(nodes: readonly SchemaTreeNode[]): SchemaTreeNode[] {
  const out: SchemaTreeNode[] = [];
  const walk = (list: readonly SchemaTreeNode[]) => {
    for (const node of list) {
      out.push(node);
      if (node.children.length > 0) walk(node.children);
    }
  };
  walk(nodes);
  return out;
}

function compareCells(a: CellValue, b: CellValue): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b);
  return String(a).localeCompare(String(b), undefined, { numeric: true });
}

function formatCell(lang: AppProps['lang'], val: CellValue, nullLabel: string): string {
  if (val === null || val === undefined) return nullLabel;
  if (typeof val === 'number') return formatNumber(lang, val, { maximumFractionDigits: 4 });
  if (typeof val === 'boolean') return String(val);
  return val;
}

function CompressionBarChart({
  metadata,
  lang,
  ui,
}: {
  metadata: ParquetMetadata;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const items = metadata.columnSummaries.slice(0, 18);
  if (items.length === 0) {
    return <p className="meta">{ui.noCompressionData}</p>;
  }
  const maxBytes = Math.max(1, ...items.map((c) => Math.max(c.uncompressedBytes, c.compressedBytes)));
  const rowH = 38;
  const topPad = 28;
  const labelW = 148;
  const chartW = 360;
  const valueW = 92;
  const totalW = labelW + chartW + valueW;
  const totalH = topPad + items.length * rowH + 14;

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg
        role="img"
        aria-label={ui.compressionChartAria}
        viewBox={`0 0 ${totalW} ${totalH}`}
        style={{
          width: '100%',
          maxWidth: `${totalW}px`,
          height: 'auto',
          display: 'block',
          direction: 'ltr',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <g style={{ fontSize: '11px', fill: 'currentColor' }}>
          <rect x={labelW} y={4} width={10} height={10} rx={2} fill="#94a3b8" />
          <text x={labelW + 15} y={13} opacity={0.8}>
            {ui.legendUncompressed}
          </text>
          <rect x={labelW + 135} y={4} width={10} height={10} rx={2} fill="#2563eb" />
          <text x={labelW + 150} y={13} opacity={0.8}>
            {ui.legendCompressed}
          </text>
        </g>

        {items.map((col, idx) => {
          const y = topPad + idx * rowH;
          const uncompW = Math.max(2, (col.uncompressedBytes / maxBytes) * chartW);
          const compW = Math.max(2, (col.compressedBytes / maxBytes) * chartW);
          const shortName = col.path.length > 20 ? `${col.path.slice(0, 19)}…` : col.path;
          return (
            <g key={col.path}>
              <text
                x={labelW - 10}
                y={y + 18}
                textAnchor="end"
                fill="currentColor"
                style={{ fontSize: '12px', fontWeight: 500 }}
              >
                {shortName}
              </text>
              <rect
                x={labelW}
                y={y + 4}
                width={uncompW}
                height={10}
                rx={3}
                fill="#94a3b8"
                opacity={0.75}
              />
              <rect
                x={labelW}
                y={y + 17}
                width={compW}
                height={10}
                rx={3}
                fill="#2563eb"
              />
              <text
                x={labelW + chartW + 8}
                y={y + 14}
                fill="currentColor"
                opacity={0.85}
                style={{ fontSize: '11px' }}
              >
                {formatRatio(col.compressionRatio)}
              </text>
              <text
                x={labelW + chartW + 8}
                y={y + 27}
                fill="currentColor"
                opacity={0.65}
                style={{ fontSize: '10px' }}
              >
                {formatPercent(lang, Math.max(0, Math.min(1, col.savingsFraction)))}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function HistogramChart({
  bins,
  lang,
  ariaLabel,
}: {
  bins: Array<{ start: number; end: number; count: number }>;
  lang: AppProps['lang'];
  ariaLabel: string;
}) {
  if (bins.length === 0) return null;
  const maxCount = Math.max(1, ...bins.map((b) => b.count));
  const width = 460;
  const height = 160;
  const padL = 34;
  const padR = 14;
  const padT = 14;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const barGap = 4;
  const barW = Math.max(8, (plotW - barGap * (bins.length - 1)) / bins.length);

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg
        role="img"
        aria-label={ariaLabel}
        viewBox={`0 0 ${width} ${height}`}
        style={{
          width: '100%',
          maxWidth: `${width}px`,
          height: 'auto',
          display: 'block',
          direction: 'ltr',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="currentColor" opacity={0.25} />
        <text x={padL - 6} y={padT + 8} textAnchor="end" fill="currentColor" opacity={0.65} style={{ fontSize: '10px' }}>
          {formatNumber(lang, maxCount)}
        </text>
        <text x={padL - 6} y={padT + plotH} textAnchor="end" fill="currentColor" opacity={0.65} style={{ fontSize: '10px' }}>
          0
        </text>
        {bins.map((bin, idx) => {
          const h = Math.max(bin.count > 0 ? 3 : 0, (bin.count / maxCount) * plotH);
          const x = padL + idx * (barW + barGap);
          const y = padT + plotH - h;
          return (
            <g key={idx}>
              <rect x={x} y={y} width={barW} height={h} rx={3} fill="#2563eb" opacity={0.88} />
              {bin.count > 0 && (
                <text
                  x={x + barW / 2}
                  y={Math.max(padT + 9, y - 3)}
                  textAnchor="middle"
                  fill="currentColor"
                  opacity={0.75}
                  style={{ fontSize: '9px' }}
                >
                  {formatNumber(lang, bin.count)}
                </text>
              )}
              {(idx === 0 || idx === bins.length - 1 || idx === Math.floor(bins.length / 2)) && (
                <text
                  x={x + barW / 2}
                  y={padT + plotH + 16}
                  textAnchor="middle"
                  fill="currentColor"
                  opacity={0.7}
                  style={{ fontSize: '9px' }}
                >
                  {formatNumber(lang, bin.start, { maximumFractionDigits: 1 })}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const initialDemo = useMemo(() => buildDemoBundle('ecommerce'), []);

  const [metadata, setMetadata] = useState<InspectedMetadata | null>(initialDemo.metadata);
  const [dataset, setDataset] = useState<TabularDataset | null>(initialDemo.dataset);
  const [rawBytes, setRawBytes] = useState<Uint8Array | null>(initialDemo.parquetBytes);
  const [activeDemo, setActiveDemo] = useState<DemoDatasetId | null>('ecommerce');
  const [errorCode, setErrorCode] = useState<InspectErrorCode | 'read' | null>(null);
  const [errorDetail, setErrorDetail] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('data');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortCol, setSortCol] = useState<string>('');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(0);

  const [profileCol, setProfileCol] = useState<string>(initialDemo.dataset.columns[5] ?? '');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('sql-ddl');
  const [exportTableName, setExportTableName] = useState('orders_data');

  const [sqlQuery, setSqlQuery] = useState('SELECT * FROM parquet_file LIMIT 200');
  const [duckStatus, setDuckStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [duckMessage, setDuckMessage] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const errorLabelMap: Record<InspectErrorCode | 'read', string> = {
    empty: ui.errEmpty,
    'too-large': ui.errTooLarge,
    'unrecognized-format': ui.errUnrecognized,
    'truncated-footer': ui.errTruncatedFooter,
    'invalid-footer-length': ui.errInvalidFooterLength,
    'invalid-thrift': ui.errInvalidThrift,
    'invalid-arrow': ui.errInvalidArrow,
    read: ui.errFileRead,
  };

  const resetViewState = useCallback((cols: string[]) => {
    setSearchQuery('');
    setSortCol('');
    setSortDir('asc');
    setPage(0);
    setProfileCol(cols[0] ?? '');
    setDuckStatus('idle');
    setDuckMessage('');
  }, []);

  const loadDemo = useCallback(
    (id: DemoDatasetId) => {
      const bundle = buildDemoBundle(id);
      setMetadata(bundle.metadata);
      setDataset(bundle.dataset);
      setRawBytes(bundle.parquetBytes);
      setActiveDemo(id);
      setErrorCode(null);
      setErrorDetail('');
      setExportTableName(id === 'ecommerce' ? 'orders_data' : id === 'webvitals' ? 'web_vitals' : 'saas_mrr_events');
      resetViewState(bundle.dataset.columns);
      const defaultNumeric = bundle.dataset.columns.find((c) => typeof bundle.dataset.rows[0]?.[c] === 'number');
      if (defaultNumeric) setProfileCol(defaultNumeric);
    },
    [resetViewState],
  );

  const handleClear = useCallback(() => {
    setMetadata(null);
    setDataset(null);
    setRawBytes(null);
    setActiveDemo(null);
    setErrorCode(null);
    setErrorDetail('');
    resetViewState([]);
  }, [resetViewState]);

  const inspectFileBuffer = useCallback(
    (bytes: Uint8Array, fileName: string) => {
      setErrorCode(null);
      setErrorDetail('');
      const result = inspectColumnarBytes(bytes, fileName);
      if (!result.ok) {
        setErrorCode(result.error);
        setErrorDetail(result.detail ?? '');
        setMetadata(null);
        setDataset(null);
        setRawBytes(null);
        setActiveDemo(null);
        return;
      }
      setMetadata(result.metadata);
      setRawBytes(new Uint8Array(bytes));
      setDataset(null);
      setActiveDemo(null);
      const leafCols =
        result.metadata.format === 'parquet'
          ? result.metadata.leafColumns.map((c) => c.path)
          : result.metadata.fields.map((f) => f.name);
      resetViewState(leafCols);
      const sanitizedBase = fileName.replace(/\.(parquet|arrow|ipc|feather|arrows)$/i, '').replace(/[^a-zA-Z0-9_]+/g, '_');
      if (sanitizedBase) setExportTableName(sanitizedBase);
      setActiveTab('schema');
    },
    [resetViewState],
  );

  const processFile = useCallback(
    async (file: File) => {
      if (file.size === 0) {
        setErrorCode('empty');
        setErrorDetail('');
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setErrorCode('too-large');
        setErrorDetail('');
        return;
      }
      try {
        const buffer = await file.arrayBuffer();
        inspectFileBuffer(new Uint8Array(buffer), file.name);
      } catch {
        setErrorCode('read');
        setErrorDetail('');
      }
    },
    [inspectFileBuffer],
  );

  const onFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void processFile(file);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const runDuckDbQuery = useCallback(async () => {
    if (!rawBytes || metadata?.format !== 'parquet') return;
    setDuckStatus('loading');
    setDuckMessage('');
    const state: { db: DuckDbInstance | null; conn: DuckDbConnection | null } = {
      db: null,
      conn: null,
    };
    try {
      const duckdb = (await import('@duckdb/duckdb-wasm')) as unknown as DuckDbModuleLike;
      const bundles = duckdb.getJsDelivrBundles();
      const bundle = await duckdb.selectBundle(bundles);
      if (!bundle.mainWorker) {
        throw new Error('DuckDB worker unavailable');
      }
      const worker = new Worker(bundle.mainWorker);
      const logger = new duckdb.VoidLogger();
      const db = new duckdb.AsyncDuckDB(logger, worker);
      state.db = db;
      await db.instantiate(bundle.mainModule, bundle.pthreadWorker ?? undefined);
      await db.registerFileBuffer('input.parquet', new Uint8Array(rawBytes));
      const conn = await db.connect();
      state.conn = conn;
      const safeSql = sqlQuery.trim()
        ? sqlQuery.replaceAll('parquet_file', "'input.parquet'")
        : "SELECT * FROM 'input.parquet' LIMIT 200";
      const table = await conn.query(safeSql);
      const rawRows = table.toArray();
      const schemaFields = table.schema?.fields?.map((f) => f.name) ?? [];
      const columns =
        schemaFields.length > 0
          ? schemaFields
          : rawRows.length > 0
            ? Object.keys(rawRows[0])
            : [];
      const normalizedRows: TabularRow[] = rawRows.map((row) => {
        const out: TabularRow = {};
        for (const col of columns) {
          out[col] = normalizeDuckValue(row[col]);
        }
        return out;
      });
      setDataset({ columns, rows: normalizedRows, source: 'duckdb' });
      if (columns.length > 0) setProfileCol(columns[0]);
      setPage(0);
      setActiveTab('data');
      setDuckStatus('ready');
      setDuckMessage(
        interpolate(ui.duckdbSuccess, { count: formatNumber(lang, normalizedRows.length) }),
      );
    } catch {
      setDuckStatus('error');
      setDuckMessage(ui.duckdbFallbackError);
    } finally {
      try {
        await state.conn?.close();
      } catch {
        // ignore cleanup error
      }
      try {
        await state.db?.terminate();
      } catch {
        // ignore cleanup error
      }
    }
  }, [rawBytes, metadata, sqlQuery, lang, ui.duckdbFallbackError, ui.duckdbSuccess]);

  const downloadDemoBinary = useCallback(() => {
    if (!rawBytes || !metadata) return;
    const blob = new Blob([new Uint8Array(rawBytes)], { type: 'application/octet-stream' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = metadata.fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }, [rawBytes, metadata]);

  // Data Grid filtering, sorting & pagination
  const filteredRows = useMemo(() => {
    if (!dataset) return [] as TabularRow[];
    const q = searchQuery.trim().toLowerCase();
    const base = q
      ? dataset.rows.filter((row) =>
          dataset.columns.some((col) => {
            const v = row[col];
            return v !== null && v !== undefined && String(v).toLowerCase().includes(q);
          }),
        )
      : dataset.rows;
    if (!sortCol || !dataset.columns.includes(sortCol)) return base;
    const factor = sortDir === 'asc' ? 1 : -1;
    return [...base].sort((a, b) => compareCells(a[sortCol] ?? null, b[sortCol] ?? null) * factor);
  }, [dataset, searchQuery, sortCol, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = filteredRows.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const toggleSort = (col: string) => {
    if (sortCol === col) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(col);
      setSortDir('asc');
    }
    setPage(0);
  };

  // Schema rows flattened
  const flatSchema = useMemo(
    () => (metadata ? flattenSchemaTree(metadata.schemaTree) : []),
    [metadata],
  );

  // Column profiler
  const selectedProfile = useMemo(() => {
    if (!dataset || dataset.columns.length === 0) return null;
    const col = dataset.columns.includes(profileCol) ? profileCol : dataset.columns[0];
    return profileColumn(dataset.rows, col, 8);
  }, [dataset, profileCol]);

  const allProfiles = useMemo(() => {
    if (!dataset) return [];
    return dataset.columns.map((col) => profileColumn(dataset.rows, col, 8));
  }, [dataset]);

  // Exporter
  const exportBundle = useMemo(
    () => generateExportOutput(exportFormat, metadata, dataset, exportTableName),
    [exportFormat, metadata, dataset, exportTableName],
  );

  const exportFileName = useMemo(() => {
    const base = exportTableName.trim().replace(/[^a-zA-Z0-9_-]+/g, '_') || 'columnar_export';
    return `${base}.${exportBundle.extension}`;
  }, [exportTableName, exportBundle.extension]);

  const formatBadgeLabel = metadata
    ? metadata.format === 'parquet'
      ? ui.formatParquet
      : metadata.format === 'arrow-file'
        ? ui.formatArrowFile
        : ui.formatArrowStream
    : ui.noneLoaded;

  const rowCountLabel = metadata
    ? metadata.format === 'parquet'
      ? formatNumber(lang, metadata.numRows)
      : dataset
        ? formatNumber(lang, dataset.rows.length)
        : ui.notDecoded
    : '-';

  const columnCountLabel = metadata
    ? metadata.format === 'parquet'
      ? formatNumber(lang, metadata.leafColumns.length)
      : formatNumber(lang, metadata.fields.length)
    : '-';

  const groupOrBatchLabel = metadata
    ? metadata.format === 'parquet'
      ? formatNumber(lang, metadata.rowGroups.length)
      : formatNumber(lang, metadata.recordBatchCount)
    : '-';

  const savingsLabel =
    metadata && metadata.format === 'parquet' && metadata.totalUncompressedBytes > 0
      ? `${formatPercent(lang, Math.max(0, Math.min(1, metadata.overallSavingsFraction)))} (${formatRatio(metadata.overallCompressionRatio)})`
      : '-';

  const tabs: Array<{ id: WorkspaceTab; label: string }> = [
    { id: 'data', label: ui.tabData },
    { id: 'schema', label: ui.tabSchema },
    { id: 'rowgroups', label: ui.tabRowGroups },
    { id: 'profiler', label: ui.tabProfiler },
    { id: 'export', label: ui.tabExport },
  ];

  const isParquet = metadata?.format === 'parquet';

  return (
    <div className="stack" dir={dir}>
      {/* Dropzone & Controls */}
      <div
        className="panel stack"
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        style={
          dragOver
            ? { outline: '2px dashed #2563eb', outlineOffset: '2px' }
            : undefined
        }
      >
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <div className="stack" style={{ gap: '0.2rem' }}>
            <h2 style={{ margin: 0 }}>{ui.dropHeading}</h2>
            <p className="meta" style={{ margin: 0 }}>
              {ui.dropSubheading}
            </p>
          </div>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <input
              ref={fileInputRef}
              type="file"
              accept=".parquet,.arrow,.ipc,.feather,.arrows,application/octet-stream"
              hidden
              onChange={onFileInputChange}
            />
            <button
              type="button"
              className="btn primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={18} aria-hidden />
              {ui.chooseFile}
            </button>
            {rawBytes && metadata?.format === 'parquet' && (
              <button type="button" className="btn" onClick={downloadDemoBinary}>
                <IconTable size={18} aria-hidden />
                {ui.downloadBinary}
              </button>
            )}
            <button
              type="button"
              className="btn"
              disabled={!metadata && !dataset}
              onClick={handleClear}
            >
              <IconTrash size={18} aria-hidden />
              {ui.clear}
            </button>
          </div>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <span className="meta">{ui.demoLabel}</span>
          <button
            type="button"
            className={activeDemo === 'ecommerce' ? 'btn primary' : 'btn'}
            onClick={() => loadDemo('ecommerce')}
          >
            {ui.demoEcommerce}
          </button>
          <button
            type="button"
            className={activeDemo === 'webvitals' ? 'btn primary' : 'btn'}
            onClick={() => loadDemo('webvitals')}
          >
            {ui.demoWebVitals}
          </button>
          <button
            type="button"
            className={activeDemo === 'saas' ? 'btn primary' : 'btn'}
            onClick={() => loadDemo('saas')}
          >
            {ui.demoSaas}
          </button>
        </div>

        {errorCode && (
          <div role="alert" className="panel" style={{ borderColor: '#dc2626' }}>
            <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAlertTriangle size={18} aria-hidden />
              <span>
                {errorLabelMap[errorCode]}
                {errorDetail ? ` (${errorDetail})` : ''}
              </span>
            </p>
          </div>
        )}
      </div>

      {/* KPI Strip */}
      {metadata && (
        <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
          <div className="stat">
            <span>{ui.statFormat}</span>
            <strong>{formatBadgeLabel}</strong>
          </div>
          <div className="stat">
            <span>{ui.statFileSize}</span>
            <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatCompactBytes(metadata.fileSize)}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statRows}</span>
            <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {rowCountLabel}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statColumns}</span>
            <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {columnCountLabel}
            </strong>
          </div>
          <div className="stat">
            <span>{isParquet ? ui.statRowGroups : ui.statBatches}</span>
            <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {groupOrBatchLabel}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statCompression}</span>
            <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {savingsLabel}
            </strong>
          </div>
        </div>
      )}

      {/* Optional Lazy DuckDB-WASM Runner for uploaded Parquet files */}
      {metadata?.format === 'parquet' && activeDemo === null && (
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconInfoCircle size={18} aria-hidden />
              <strong>{ui.duckdbHeading}</strong>
            </div>
            <button
              type="button"
              className="btn primary"
              disabled={duckStatus === 'loading'}
              onClick={() => void runDuckDbQuery()}
            >
              {duckStatus === 'loading' ? (
                <IconRefresh size={18} aria-hidden />
              ) : (
                <IconPlayerPlay size={18} aria-hidden />
              )}
              {duckStatus === 'loading' ? ui.duckdbLoading : ui.duckdbButton}
            </button>
          </div>
          <p className="meta" style={{ margin: 0 }}>
            {ui.duckdbHint}
          </p>
          <label>
            {ui.duckdbSqlLabel}
            <textarea
              rows={2}
              dir="ltr"
              spellCheck={false}
              value={sqlQuery}
              onChange={(e) => setSqlQuery(e.target.value)}
            />
          </label>
          {duckMessage && (
            <p
              role={duckStatus === 'error' ? 'alert' : 'status'}
              className={duckStatus === 'error' ? undefined : 'meta'}
              style={{ margin: 0 }}
            >
              {duckMessage}
            </p>
          )}
        </div>
      )}

      {/* Workspace Tabs */}
      {metadata && (
        <div className="stack">
          <div
            role="tablist"
            aria-label={ui.tabsAria}
            className="actions"
            style={{ flexWrap: 'wrap' }}
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={activeTab === tab.id}
                aria-controls={`panel-${tab.id}`}
                className={activeTab === tab.id ? 'btn primary' : 'btn'}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab 1: Data Grid */}
          {activeTab === 'data' && (
            <div
              role="tabpanel"
              id="panel-data"
              aria-labelledby="tab-data"
              className="panel stack"
            >
              {!dataset ? (
                <div className="stack">
                  <p className="meta" style={{ margin: 0 }}>
                    {metadata.format === 'parquet'
                      ? ui.noRowsParquetHint
                      : ui.noRowsArrowHint}
                  </p>
                  <div className="actions">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setActiveTab('schema')}
                    >
                      {ui.inspectSchemaBtn}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => loadDemo('ecommerce')}
                    >
                      {ui.demoEcommerce}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {dataset.source === 'demo' && (
                    <p className="meta" style={{ margin: 0 }}>
                      {interpolate(ui.demoNotice, {
                        rows: formatNumber(lang, dataset.rows.length),
                      })}
                    </p>
                  )}
                  <div className="pair">
                    <label>
                      {ui.searchLabel}
                      <input
                        type="search"
                        placeholder={ui.searchPlaceholder}
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setPage(0);
                        }}
                      />
                    </label>
                    <label>
                      {ui.pageSizeLabel}
                      <select
                        value={String(pageSize)}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setPage(0);
                        }}
                      >
                        <option value="10">10</option>
                        <option value="25">25</option>
                        <option value="50">50</option>
                      </select>
                    </label>
                  </div>

                  <div className="table-scroll">
                    <table dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      <thead>
                        <tr>
                          <th>#</th>
                          {dataset.columns.map((col) => {
                            const active = sortCol === col;
                            return (
                              <th key={col}>
                                <button
                                  type="button"
                                  className="btn"
                                  style={{
                                    padding: '0.2rem 0.45rem',
                                    minHeight: 'auto',
                                    fontSize: '0.85em',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.25rem',
                                  }}
                                  onClick={() => toggleSort(col)}
                                >
                                  <span>{col}</span>
                                  {active &&
                                    (sortDir === 'asc' ? (
                                      <IconArrowUp size={14} aria-hidden />
                                    ) : (
                                      <IconArrowDown size={14} aria-hidden />
                                    ))}
                                </button>
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody>
                        {pageRows.length === 0 ? (
                          <tr>
                            <td colSpan={dataset.columns.length + 1} className="meta">
                              {ui.noMatchingRows}
                            </td>
                          </tr>
                        ) : (
                          pageRows.map((row, idx) => (
                            <tr key={safePage * pageSize + idx}>
                              <td className="meta">
                                {formatNumber(lang, safePage * pageSize + idx + 1)}
                              </td>
                              {dataset.columns.map((col) => {
                                const val = row[col] ?? null;
                                return (
                                  <td key={col}>
                                    {val === null ? (
                                      <span className="meta">{ui.nullToken}</span>
                                    ) : (
                                      formatCell(lang, val, ui.nullToken)
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span className="meta">
                      {interpolate(ui.paginationStatus, {
                        shown: formatNumber(lang, pageRows.length),
                        total: formatNumber(lang, filteredRows.length),
                        page: formatNumber(lang, safePage + 1),
                        pages: formatNumber(lang, totalPages),
                      })}
                    </span>
                    <div className="actions">
                      <button
                        type="button"
                        className="btn"
                        aria-label={ui.prevPage}
                        disabled={safePage === 0}
                        onClick={() => setPage((p) => Math.max(0, p - 1))}
                      >
                        <IconArrowLeft size={16} aria-hidden />
                        {ui.prevPage}
                      </button>
                      <button
                        type="button"
                        className="btn"
                        aria-label={ui.nextPage}
                        disabled={safePage >= totalPages - 1}
                        onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                      >
                        {ui.nextPage}
                        <IconArrowRight size={16} aria-hidden />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Tab 2: Schema Tree */}
          {activeTab === 'schema' && (
            <div
              role="tabpanel"
              id="panel-schema"
              aria-labelledby="tab-schema"
              className="stack"
            >
              <div className="panel stack">
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <h3 style={{ margin: 0 }}>{ui.schemaHeading}</h3>
                  <span className="meta" dir="ltr">
                    {metadata.fileName}
                  </span>
                </div>

                <div className="pair">
                  <div className="stat">
                    <span>{ui.metaVersion}</span>
                    <strong dir="ltr">{metadata.version}</strong>
                  </div>
                  {metadata.format === 'parquet' ? (
                    <>
                      <div className="stat">
                        <span>{ui.metaFooterBytes}</span>
                        <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatNumber(lang, metadata.footerLength)} B
                        </strong>
                      </div>
                      <div className="stat">
                        <span>{ui.metaCreatedBy}</span>
                        <strong dir="ltr">{metadata.createdBy ?? '-'}</strong>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="stat">
                        <span>{ui.metaEndianness}</span>
                        <strong dir="ltr">{metadata.endianness}</strong>
                      </div>
                      <div className="stat">
                        <span>{ui.metaMessages}</span>
                        <strong dir="ltr">{formatNumber(lang, metadata.messages.length)}</strong>
                      </div>
                    </>
                  )}
                </div>

                {flatSchema.length === 0 ? (
                  <p className="meta">{ui.noSchemaFields}</p>
                ) : (
                  <div className="table-scroll">
                    <table dir="ltr">
                      <thead>
                        <tr>
                          <th>{ui.colFieldName}</th>
                          <th>{ui.colPhysicalType}</th>
                          <th>{ui.colLogicalType}</th>
                          <th>{ui.colRepetition}</th>
                          <th>{ui.colCodecs}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {flatSchema.map((node, i) => (
                          <tr key={`${node.path}-${i}`}>
                            <td style={{ paddingInlineStart: `${0.75 + node.depth * 1.1}rem` }}>
                              <code className="output" dir="ltr" style={{ padding: '0.05rem 0.3rem', display: 'inline' }}>
                                {node.isGroup ? `${node.name} {}` : node.name}
                              </code>
                            </td>
                            <td>{node.physicalType ?? (node.isGroup ? 'GROUP' : '-')}</td>
                            <td>{node.logicalType ?? '-'}</td>
                            <td>{node.repetition ?? '-'}</td>
                            <td>{node.codecs.length > 0 ? node.codecs.join(', ') : '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Key-Value Metadata / Arrow Messages */}
              {metadata.format === 'parquet' && metadata.keyValueMetadata.length > 0 && (
                <div className="panel stack">
                  <h3 style={{ margin: 0 }}>{ui.kvMetadataHeading}</h3>
                  <div className="table-scroll">
                    <table dir="ltr">
                      <thead>
                        <tr>
                          <th>{ui.colKey}</th>
                          <th>{ui.colValue}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {metadata.keyValueMetadata.map((kv, i) => (
                          <tr key={`${kv.key}-${i}`}>
                            <td>
                              <code className="output" dir="ltr" style={{ padding: '0.05rem 0.3rem', display: 'inline' }}>
                                {kv.key}
                              </code>
                            </td>
                            <td>{kv.value}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {metadata.format !== 'parquet' && metadata.messages.length > 0 && (
                <div className="panel stack">
                  <h3 style={{ margin: 0 }}>{ui.arrowMessagesHeading}</h3>
                  <div className="table-scroll">
                    <table dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>{ui.colMessageType}</th>
                          <th>{ui.colOffset}</th>
                          <th>{ui.colMetaBytes}</th>
                          <th>{ui.colBodyBytes}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {metadata.messages.map((m) => (
                          <tr key={m.index}>
                            <td>{m.index}</td>
                            <td>{m.headerType}</td>
                            <td>{formatCompactBytes(m.offset)}</td>
                            <td>{formatCompactBytes(m.metaDataLength)}</td>
                            <td>{formatCompactBytes(m.bodyLength)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Row Groups & Compression */}
          {activeTab === 'rowgroups' && (
            <div
              role="tabpanel"
              id="panel-rowgroups"
              aria-labelledby="tab-rowgroups"
              className="stack"
            >
              {metadata.format !== 'parquet' ? (
                <div className="panel stack">
                  <h3 style={{ margin: 0 }}>{ui.arrowStorageHeading}</h3>
                  <div className="pair">
                    <div className="stat">
                      <span>{ui.statBatches}</span>
                      <strong dir="ltr">{formatNumber(lang, metadata.recordBatchCount)}</strong>
                    </div>
                    <div className="stat">
                      <span>{ui.metaDictionaryBatches}</span>
                      <strong dir="ltr">{formatNumber(lang, metadata.dictionaryBatchCount)}</strong>
                    </div>
                    <div className="stat">
                      <span>{ui.colMetaBytes}</span>
                      <strong dir="ltr">{formatCompactBytes(metadata.totalMetaBytes)}</strong>
                    </div>
                    <div className="stat">
                      <span>{ui.colBodyBytes}</span>
                      <strong dir="ltr">{formatCompactBytes(metadata.totalBodyBytes)}</strong>
                    </div>
                  </div>
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.arrowNoCompressionNote}
                  </p>
                </div>
              ) : (
                <>
                  <div className="panel stack">
                    <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                      <h3 style={{ margin: 0 }}>{ui.compressionChartHeading}</h3>
                      <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatCompactBytes(metadata.totalCompressedBytes)} /{' '}
                        {formatCompactBytes(metadata.totalUncompressedBytes)}
                      </span>
                    </div>
                    <CompressionBarChart metadata={metadata} lang={lang} ui={ui} />
                  </div>

                  <div className="panel stack">
                    <h3 style={{ margin: 0 }}>{ui.rowGroupTableHeading}</h3>
                    {metadata.rowGroups.length === 0 ? (
                      <p className="meta">{ui.noRowGroups}</p>
                    ) : (
                      <div className="table-scroll">
                        <table dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          <thead>
                            <tr>
                              <th>{ui.colOrdinal}</th>
                              <th>{ui.statRows}</th>
                              <th>{ui.legendUncompressed}</th>
                              <th>{ui.legendCompressed}</th>
                              <th>{ui.colRatio}</th>
                              <th>{ui.colSavings}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {metadata.rowGroups.map((rg) => {
                              const ratio =
                                rg.totalCompressedSize > 0
                                  ? rg.totalByteSize / rg.totalCompressedSize
                                  : 1;
                              const savings =
                                rg.totalByteSize > 0
                                  ? Math.max(0, Math.min(1, 1 - rg.totalCompressedSize / rg.totalByteSize))
                                  : 0;
                              return (
                                <tr key={rg.ordinal}>
                                  <td>#{rg.ordinal}</td>
                                  <td>{formatNumber(lang, rg.numRows)}</td>
                                  <td>{formatCompactBytes(rg.totalByteSize)}</td>
                                  <td>{formatCompactBytes(rg.totalCompressedSize)}</td>
                                  <td>{formatRatio(ratio)}</td>
                                  <td>{formatPercent(lang, savings)}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {metadata.columnSummaries.length > 0 && (
                    <div className="panel stack">
                      <h3 style={{ margin: 0 }}>{ui.columnChunkHeading}</h3>
                      <div className="table-scroll">
                        <table dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          <thead>
                            <tr>
                              <th>{ui.colFieldName}</th>
                              <th>{ui.colCodecs}</th>
                              <th>{ui.legendUncompressed}</th>
                              <th>{ui.legendCompressed}</th>
                              <th>{ui.colRatio}</th>
                              <th>{ui.colValues}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {metadata.columnSummaries.map((c) => (
                              <tr key={c.path}>
                                <td>{c.path}</td>
                                <td>{c.codecs.join(', ')}</td>
                                <td>{formatCompactBytes(c.uncompressedBytes)}</td>
                                <td>{formatCompactBytes(c.compressedBytes)}</td>
                                <td>{formatRatio(c.compressionRatio)}</td>
                                <td>{formatNumber(lang, c.numValues)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Tab 4: Column Profiler */}
          {activeTab === 'profiler' && (
            <div
              role="tabpanel"
              id="panel-profiler"
              aria-labelledby="tab-profiler"
              className="stack"
            >
              {!dataset || !selectedProfile ? (
                <div className="panel">
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.profilerNeedsRows}
                  </p>
                </div>
              ) : (
                <>
                  <div className="panel stack">
                    <div className="pair">
                      <label>
                        {ui.profileColumnLabel}
                        <select
                          value={selectedProfile.name}
                          onChange={(e) => setProfileCol(e.target.value)}
                        >
                          {dataset.columns.map((col) => (
                            <option key={col} value={col}>
                              {col}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="stat">
                        <span>{ui.profInferredType}</span>
                        <strong dir="ltr">{selectedProfile.inferredType}</strong>
                      </div>
                    </div>

                    <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))' }}>
                      <div className="stat">
                        <span>{ui.profNulls}</span>
                        <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatNumber(lang, selectedProfile.nullCount)} (
                          {formatPercent(lang, selectedProfile.nullFraction)})
                        </strong>
                      </div>
                      <div className="stat">
                        <span>{ui.profDistinct}</span>
                        <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatNumber(lang, selectedProfile.distinctCount)}
                        </strong>
                      </div>
                      {selectedProfile.numericStats && (
                        <>
                          <div className="stat">
                            <span>{ui.profMin}</span>
                            <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {formatNumber(lang, selectedProfile.numericStats.min, { maximumFractionDigits: 3 })}
                            </strong>
                          </div>
                          <div className="stat">
                            <span>{ui.profMax}</span>
                            <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {formatNumber(lang, selectedProfile.numericStats.max, { maximumFractionDigits: 3 })}
                            </strong>
                          </div>
                          <div className="stat">
                            <span>{ui.profMean}</span>
                            <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {formatNumber(lang, selectedProfile.numericStats.mean, { maximumFractionDigits: 3 })}
                            </strong>
                          </div>
                          <div className="stat">
                            <span>{ui.profMedian}</span>
                            <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {formatNumber(lang, selectedProfile.numericStats.median, { maximumFractionDigits: 3 })}
                            </strong>
                          </div>
                          <div className="stat">
                            <span>{ui.profStdDev}</span>
                            <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {formatNumber(lang, selectedProfile.numericStats.stdDev, { maximumFractionDigits: 3 })}
                            </strong>
                          </div>
                        </>
                      )}
                      {!selectedProfile.numericStats && selectedProfile.stringStats && (
                        <>
                          <div className="stat">
                            <span>{ui.profMinLen}</span>
                            <strong dir="ltr">{formatNumber(lang, selectedProfile.stringStats.minLength)}</strong>
                          </div>
                          <div className="stat">
                            <span>{ui.profMaxLen}</span>
                            <strong dir="ltr">{formatNumber(lang, selectedProfile.stringStats.maxLength)}</strong>
                          </div>
                          <div className="stat">
                            <span>{ui.profAvgLen}</span>
                            <strong dir="ltr">
                              {formatNumber(lang, selectedProfile.stringStats.avgLength, { maximumFractionDigits: 1 })}
                            </strong>
                          </div>
                        </>
                      )}
                    </div>

                    {selectedProfile.numericStats && (
                      <div className="stack">
                        <h3 style={{ margin: 0 }}>{ui.histogramHeading}</h3>
                        <HistogramChart
                          bins={selectedProfile.numericStats.histogram}
                          lang={lang}
                          ariaLabel={interpolate(ui.histogramAria, { col: selectedProfile.name })}
                        />
                      </div>
                    )}

                    {selectedProfile.topValues.length > 0 && (
                      <div className="stack">
                        <h3 style={{ margin: 0 }}>{ui.topValuesHeading}</h3>
                        <div className="table-scroll">
                          <table dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                            <thead>
                              <tr>
                                <th>{ui.colValue}</th>
                                <th>{ui.colCount}</th>
                                <th>{ui.colShare}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {selectedProfile.topValues.map((tv) => (
                                <tr key={tv.value}>
                                  <td>{tv.value}</td>
                                  <td>{formatNumber(lang, tv.count)}</td>
                                  <td>{formatPercent(lang, tv.fraction)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="panel stack">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <IconAdjustments size={18} aria-hidden />
                      <h3 style={{ margin: 0 }}>{ui.allColumnsSummaryHeading}</h3>
                    </div>
                    <div className="table-scroll">
                      <table dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        <thead>
                          <tr>
                            <th>{ui.colFieldName}</th>
                            <th>{ui.profInferredType}</th>
                            <th>{ui.profNulls}</th>
                            <th>{ui.profDistinct}</th>
                            <th>{ui.profMin}</th>
                            <th>{ui.profMax}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {allProfiles.map((p) => (
                            <tr key={p.name}>
                              <td>{p.name}</td>
                              <td>{p.inferredType}</td>
                              <td>{formatPercent(lang, p.nullFraction)}</td>
                              <td>{formatNumber(lang, p.distinctCount)}</td>
                              <td>
                                {p.numericStats
                                  ? formatNumber(lang, p.numericStats.min, { maximumFractionDigits: 2 })
                                  : p.stringStats
                                    ? `${p.stringStats.minLength} ${ui.charsUnit}`
                                    : '-'}
                              </td>
                              <td>
                                {p.numericStats
                                  ? formatNumber(lang, p.numericStats.max, { maximumFractionDigits: 2 })
                                  : p.stringStats
                                    ? `${p.stringStats.maxLength} ${ui.charsUnit}`
                                    : '-'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Tab 5: Export */}
          {activeTab === 'export' && (
            <div
              role="tabpanel"
              id="panel-export"
              aria-labelledby="tab-export"
              className="panel stack"
            >
              <div className="pair">
                <label>
                  {ui.exportFormatLabel}
                  <select
                    value={exportFormat}
                    onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
                  >
                    <option value="sql-ddl">{ui.exportSqlDdl}</option>
                    <option value="json-schema">{ui.exportJsonSchema}</option>
                    <option value="markdown">{ui.exportMarkdown}</option>
                    <option value="csv">{ui.exportCsv}</option>
                    <option value="json">{ui.exportJson}</option>
                  </select>
                </label>
                <label>
                  {ui.exportTableNameLabel}
                  <input
                    type="text"
                    dir="ltr"
                    value={exportTableName}
                    onChange={(e) => setExportTableName(e.target.value)}
                  />
                </label>
              </div>

              {(exportFormat === 'csv' || exportFormat === 'json') && !dataset ? (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.exportNeedsRows}
                </p>
              ) : (
                <pre dir="ltr" className="output">
                  {exportBundle.output}
                </pre>
              )}

              <div className="actions">
                <Copy common={common} text={exportBundle.output} />
                <Download
                  common={common}
                  text={exportBundle.output}
                  name={exportFileName}
                  type={exportBundle.mimeType}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {!metadata && !errorCode && (
        <div className="panel">
          <p className="meta" style={{ margin: 0 }}>
            {ui.emptyState}
          </p>
        </div>
      )}
    </div>
  );
}
