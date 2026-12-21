import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCheck,
  IconCircleCheck,
  IconFileDownload,
  IconFileTypePdf,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildDefaultOutputFilename,
  buildDeletePlan,
  buildPartitionSegments,
  DEFAULT_DEMO_FILENAME,
  formatDeleteRanges,
  formatDeleteSummaryText,
  invertSelection,
  isLargePdfFile,
  normalizeSelection,
  parseDeleteRanges,
  SAMPLE_DEMO_PAGES,
  sanitizeOutputFilename,
  selectBlankHintPages,
  selectEvenPages,
  selectFirstPage,
  selectLastPage,
  selectOddPages,
  togglePageSelection,
  type PageInfo,
  type PartitionSegment,
  type RangeParseError,
} from './pageDelete';
import {
  deletePdfPages,
  generateDemoTenPagePdf,
  inspectPdfForDeletion,
  PdfProcessingError,
} from './pdf';

const MAX_INTERACTIVE_STRIP_PAGES = 60;
const INITIAL_GRID_LIMIT = 120;
const INITIAL_MAPPING_LIMIT = 60;
const INITIAL_SAMPLE_RANGE = '2, 4-6, 9-end';
const INITIAL_SAMPLE_DELETED: readonly number[] = [2, 4, 5, 6, 9, 10];

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function formatFileSize(
  bytes: number,
  localeCode: string,
  units: { b: string; kb: string; mb: string },
): string {
  const fmt = new Intl.NumberFormat(localeCode, { maximumFractionDigits: 1 });
  if (bytes < 1024) return `${fmt.format(bytes)} ${units.b}`;
  if (bytes < 1024 * 1024) return `${fmt.format(bytes / 1024)} ${units.kb}`;
  return `${fmt.format(bytes / (1024 * 1024))} ${units.mb}`;
}

function isLikelyPdfFile(file: File): boolean {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  return type === 'application/pdf' || name.endsWith('.pdf');
}

function mapPdfError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof PdfProcessingError) {
    if (err.code === 'encrypted') return ui.errorEncrypted;
    if (err.code === 'corrupt') return ui.errorCorrupt;
    if (err.code === 'emptyOutput') return ui.errorCannotDeleteAll;
  }
  return ui.errorPdfFailed;
}

function mapRangeError(error: RangeParseError, ui: Record<string, string>): string {
  switch (error.code) {
    case 'reversedRange':
      return formatTemplate(ui.errorReversedRange, {
        token: error.token,
        start: error.start ?? 0,
        end: error.end ?? 0,
      });
    case 'outOfRange':
      return formatTemplate(ui.errorOutOfRange, {
        token: error.token,
        page: error.page ?? 0,
        total: error.totalPages,
      });
    case 'invalidSyntax':
    default:
      return formatTemplate(ui.errorInvalidSyntax, { token: error.token });
  }
}

function triggerBlobDownload(bytes: Uint8Array, filename: string, mimeType: string) {
  const safeBytes = new Uint8Array(bytes.slice());
  const blob = new Blob([safeBytes], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function PartitionStripSvg({
  pages,
  deletedSet,
  segments,
  keptCount,
  deletedCount,
  onTogglePage,
  ui,
}: {
  pages: readonly PageInfo[];
  deletedSet: ReadonlySet<number>;
  segments: readonly PartitionSegment[];
  keptCount: number;
  deletedCount: number;
  onTogglePage: (pageNumber: number) => void;
  ui: Record<string, string>;
}) {
  const totalPages = pages.length;
  const vbW = 680;
  const vbH = 88;
  const padX = 10;
  const stripY = 16;
  const stripH = 44;
  const innerW = vbW - padX * 2;
  const interactive = totalPages <= MAX_INTERACTIVE_STRIP_PAGES;

  const ariaLabel = formatTemplate(ui.partitionAriaLabel, {
    kept: keptCount,
    deleted: deletedCount,
    total: totalPages,
  });

  if (!interactive) {
    return (
      <svg
        role="img"
        aria-label={ariaLabel}
        viewBox={`0 0 ${vbW} ${vbH}`}
        style={{
          width: '100%',
          height: 'auto',
          display: 'block',
          direction: 'ltr',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <rect
          x={0}
          y={0}
          width={vbW}
          height={vbH}
          rx={10}
          fill="#f8fafc"
          stroke="#e2e8f0"
          strokeWidth={1}
        />
        {segments.map((seg) => {
          const x = padX + ((seg.start - 1) / totalPages) * innerW;
          const w = Math.max(2, (seg.count / totalPages) * innerW);
          const isDeleted = seg.status === 'deleted';
          return (
            <rect
              key={`${seg.start}-${seg.end}`}
              x={x}
              y={stripY}
              width={w}
              height={stripH}
              fill={isDeleted ? '#f43f5e' : '#10b981'}
              fillOpacity={isDeleted ? 0.85 : 0.9}
              stroke="#ffffff"
              strokeWidth={0.75}
            />
          );
        })}
        <text x={padX} y={76} fontSize={10.5} fontWeight={600} fill="#475569">
          1
        </text>
        <text
          x={vbW - padX}
          y={76}
          textAnchor="end"
          fontSize={10.5}
          fontWeight={600}
          fill="#475569"
        >
          {totalPages}
        </text>
      </svg>
    );
  }

  const gap = totalPages > 30 ? 2 : 4;
  const cellW = Math.max(6, (innerW - gap * (totalPages - 1)) / totalPages);
  const showNumber = cellW >= 18;

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${vbW} ${vbH}`}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        direction: 'ltr',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <rect
        x={0}
        y={0}
        width={vbW}
        height={vbH}
        rx={10}
        fill="#f8fafc"
        stroke="#e2e8f0"
        strokeWidth={1}
      />
      {pages.map((page, index) => {
        const isDeleted = deletedSet.has(page.pageNumber);
        const x = padX + index * (cellW + gap);
        const fill = isDeleted ? '#ffe4e6' : '#d1fae5';
        const stroke = isDeleted ? '#e11d48' : '#059669';
        const textFill = isDeleted ? '#9f1239' : '#065f46';
        return (
          <g
            key={page.pageNumber}
            style={{ cursor: 'pointer' }}
            onClick={() => onTogglePage(page.pageNumber)}
          >
            <rect
              x={x}
              y={stripY}
              width={cellW}
              height={stripH}
              rx={Math.min(6, cellW / 4)}
              fill={fill}
              stroke={stroke}
              strokeWidth={1.4}
            />
            {isDeleted && (
              <line
                x1={x + 4}
                y1={stripY + stripH - 4}
                x2={x + cellW - 4}
                y2={stripY + 4}
                stroke="#be123c"
                strokeWidth={1.8}
                strokeOpacity={0.65}
              />
            )}
            {showNumber && (
              <text
                x={x + cellW / 2}
                y={stripY + stripH / 2 + 4.5}
                textAnchor="middle"
                fontSize={cellW >= 34 ? 13 : 10}
                fontWeight={700}
                fill={textFill}
              >
                {page.pageNumber}
              </text>
            )}
            {page.isLikelyBlank && (
              <circle
                cx={x + cellW / 2}
                cy={stripY + stripH + 12}
                r={3.5}
                fill="#f59e0b"
              />
            )}
          </g>
        );
      })}
      {!showNumber && (
        <>
          <text x={padX} y={78} fontSize={10} fontWeight={600} fill="#475569">
            1
          </text>
          <text
            x={vbW - padX}
            y={78}
            textAnchor="end"
            fontSize={10}
            fontWeight={600}
            fill="#475569"
          >
            {totalPages}
          </text>
        </>
      )}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const localeCode = getLocale(lang).code;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfPages, setPdfPages] = useState<PageInfo[]>([]);
  const [hasMixedSizes, setHasMixedSizes] = useState(false);

  const [selectedToDelete, setSelectedToDelete] = useState<number[]>([...INITIAL_SAMPLE_DELETED]);
  const [rangeInput, setRangeInput] = useState(INITIAL_SAMPLE_RANGE);
  const [rangeError, setRangeError] = useState<RangeParseError | null>(null);

  const [outputFilename, setOutputFilename] = useState(
    buildDefaultOutputFilename(DEFAULT_DEMO_FILENAME),
  );
  const [preserveMetadata, setPreserveMetadata] = useState(true);

  const [showAllGrid, setShowAllGrid] = useState(false);
  const [showAllMapping, setShowAllMapping] = useState(false);

  const [dragging, setDragging] = useState(false);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const activePages: readonly PageInfo[] = pdfPages.length > 0 ? pdfPages : SAMPLE_DEMO_PAGES;
  const totalPages = activePages.length;
  const isRealPdfLoaded = Boolean(pdfBytes) && pdfPages.length > 0;

  const blankHintPages = useMemo(() => selectBlankHintPages(activePages), [activePages]);

  const plan = useMemo(
    () => buildDeletePlan(selectedToDelete, totalPages),
    [selectedToDelete, totalPages],
  );

  const deletedSet = useMemo(() => new Set<number>(plan.deletedPages), [plan.deletedPages]);

  const partitionSegments = useMemo(
    () => buildPartitionSegments(plan.deletedPages, totalPages),
    [plan.deletedPages, totalPages],
  );

  const resolvedOutputName = useMemo(
    () => sanitizeOutputFilename(outputFilename, fileName || DEFAULT_DEMO_FILENAME),
    [outputFilename, fileName],
  );

  const summaryText = useMemo(
    () =>
      formatDeleteSummaryText(
        fileName || ui.sampleDocLabel,
        resolvedOutputName,
        plan,
      ),
    [fileName, ui.sampleDocLabel, resolvedOutputName, plan],
  );

  const formattedFileSize = fileSize
    ? formatFileSize(fileSize, localeCode, {
        b: ui.unitBytes,
        kb: ui.unitKb,
        mb: ui.unitMb,
      })
    : '';

  const largeFile = fileSize > 0 && isLargePdfFile(fileSize);
  const busy = loadingPdf || loadingDemo || exporting;
  const canExport =
    isRealPdfLoaded && !busy && !rangeError && !plan.stats.wouldRemoveAll && plan.keptPages.length > 0;

  function applySelection(nextPages: readonly number[], pageTotal: number) {
    const normalized = normalizeSelection(nextPages, pageTotal);
    setSelectedToDelete(normalized);
    setRangeInput(formatDeleteRanges(normalized, pageTotal));
    setRangeError(null);
    setStatusMessage('');
  }

  function handleRangeInputChange(value: string) {
    setRangeInput(value);
    setStatusMessage('');
    const parsed = parseDeleteRanges(value, totalPages);
    if (parsed.ok) {
      setSelectedToDelete(parsed.pages);
      setRangeError(null);
    } else {
      setRangeError(parsed.error);
    }
  }

  function handleTogglePage(pageNumber: number) {
    const next = togglePageSelection(selectedToDelete, pageNumber, totalPages);
    applySelection(next, totalPages);
  }

  async function loadPdfFile(file: File) {
    setPdfError('');
    setStatusMessage('');

    if (!isLikelyPdfFile(file)) {
      setPdfError(ui.errorNotPdf);
      return;
    }

    setLoadingPdf(true);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const inspection = await inspectPdfForDeletion(bytes);
      setFileName(file.name);
      setFileSize(file.size);
      setPdfBytes(bytes);
      setPdfPages(inspection.pages);
      setHasMixedSizes(inspection.hasMixedSizes);
      setOutputFilename(buildDefaultOutputFilename(file.name));
      setSelectedToDelete([]);
      setRangeInput('');
      setRangeError(null);
      setShowAllGrid(false);
      setShowAllMapping(false);
    } catch (err) {
      setFileName('');
      setFileSize(0);
      setPdfBytes(null);
      setPdfPages([]);
      setHasMixedSizes(false);
      setPdfError(mapPdfError(err, ui));
    } finally {
      setLoadingPdf(false);
    }
  }

  async function handleLoadDemo() {
    if (busy) return;
    setPdfError('');
    setStatusMessage('');
    setLoadingDemo(true);
    try {
      const demo = await generateDemoTenPagePdf();
      const inspection = await inspectPdfForDeletion(demo.bytes);
      setFileName(demo.filename);
      setFileSize(demo.bytes.byteLength);
      setPdfBytes(demo.bytes);
      setPdfPages(inspection.pages);
      setHasMixedSizes(inspection.hasMixedSizes);
      setOutputFilename(buildDefaultOutputFilename(demo.filename));
      setSelectedToDelete([...INITIAL_SAMPLE_DELETED]);
      setRangeInput(INITIAL_SAMPLE_RANGE);
      setRangeError(null);
      setShowAllGrid(false);
      setShowAllMapping(false);
      setStatusMessage(
        formatTemplate(ui.demoLoadedStatus, { filename: demo.filename }),
      );
    } catch (err) {
      setPdfError(mapPdfError(err, ui));
    } finally {
      setLoadingDemo(false);
    }
  }

  function handleClearFile() {
    setFileName('');
    setFileSize(0);
    setPdfBytes(null);
    setPdfPages([]);
    setHasMixedSizes(false);
    setOutputFilename(buildDefaultOutputFilename(DEFAULT_DEMO_FILENAME));
    setSelectedToDelete([...INITIAL_SAMPLE_DELETED]);
    setRangeInput(INITIAL_SAMPLE_RANGE);
    setRangeError(null);
    setPdfError('');
    setStatusMessage('');
    setShowAllGrid(false);
    setShowAllMapping(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleExport() {
    if (!pdfBytes || !canExport) return;
    setPdfError('');
    setStatusMessage('');
    setExporting(true);
    try {
      const result = await deletePdfPages(pdfBytes, plan.keptPages, {
        preserveMetadata,
      });
      triggerBlobDownload(result.bytes, resolvedOutputName, 'application/pdf');
      setStatusMessage(
        formatTemplate(ui.exportSuccess, {
          filename: resolvedOutputName,
          kept: formatNumber(lang, result.outputPageCount),
          deleted: formatNumber(lang, result.deletedCount),
        }),
      );
    } catch (err) {
      setPdfError(mapPdfError(err, ui));
    } finally {
      setExporting(false);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void loadPdfFile(file);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!dragging) setDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void loadPdfFile(file);
  }

  const visiblePages: readonly PageInfo[] =
    showAllGrid || totalPages <= INITIAL_GRID_LIMIT
      ? activePages
      : activePages.slice(0, INITIAL_GRID_LIMIT);

  const visibleMapping =
    showAllMapping || plan.mapping.length <= INITIAL_MAPPING_LIMIT
      ? plan.mapping
      : plan.mapping.slice(0, INITIAL_MAPPING_LIMIT);

  const keptSequencePreview = plan.keptPages.slice(0, 24).join(', ');
  const keptSequenceText =
    plan.keptPages.length > 24 ? `[${keptSequencePreview}, …]` : `[${keptSequencePreview}]`;

  return (
    <div className="split" dir={dir}>
      {/* Left column: Source, Selection & Output Controls */}
      <div className="stack">
        {/* Source PDF Panel */}
        <section
          className="panel stack"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            borderStyle: 'dashed',
            borderWidth: '1.5px',
            borderColor: dragging ? '#059669' : undefined,
          }}
        >
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconFileTypePdf size={20} aria-hidden="true" />
              {ui.sourceSectionTitle}
            </h2>
            {isRealPdfLoaded && (
              <button type="button" className="btn" disabled={busy} onClick={handleClearFile}>
                <IconTrash size={16} aria-hidden="true" />
                {ui.removeFile}
              </button>
            )}
          </div>

          <label htmlFor="delete-pdf-file-input" style={{ fontWeight: 600 }}>
            {ui.uploadLabel}
          </label>
          <p className="meta" style={{ margin: 0 }}>
            {ui.dropHint}
          </p>

          <input
            ref={fileInputRef}
            id="delete-pdf-file-input"
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
            disabled={busy}
            style={{ maxWidth: '100%' }}
          />

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={18} aria-hidden="true" />
              {loadingPdf ? ui.readingPdf : ui.chooseFile}
            </button>
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => void handleLoadDemo()}
            >
              <IconSparkles size={18} aria-hidden="true" />
              {loadingDemo ? ui.generatingDemo : ui.loadDemoBtn}
            </button>
          </div>

          {!isRealPdfLoaded && (
            <p
              className="meta"
              role="status"
              style={{
                margin: 0,
                display: 'flex',
                gap: '0.4rem',
                alignItems: 'flex-start',
                padding: '0.55rem 0.7rem',
                borderRadius: '0.5rem',
                background: 'rgba(16, 185, 129, 0.08)',
              }}
            >
              <IconInfoCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <span>{ui.sampleModeBanner}</span>
            </p>
          )}

          {isRealPdfLoaded && (
            <div
              className="stack"
              style={{
                gap: '0.35rem',
                paddingTop: '0.5rem',
                borderTop: '1px solid var(--border, rgba(148,163,184,0.3))',
              }}
            >
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong style={{ wordBreak: 'break-word' }}>
                  <span dir="ltr">{fileName}</span>
                </strong>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatTemplate(ui.fileMetaPages, { count: formatNumber(lang, totalPages) })}
                </span>
              </div>
              <div
                className="row"
                style={{ flexWrap: 'wrap', gap: '0.6rem', justifyContent: 'flex-start' }}
              >
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formattedFileSize}
                </span>
                {blankHintPages.length > 0 && (
                  <span
                    className="meta"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      fontWeight: 600,
                      color: '#b45309',
                    }}
                  >
                    <IconAlertTriangle size={14} aria-hidden="true" />
                    {formatTemplate(ui.blankHintBadge, {
                      count: formatNumber(lang, blankHintPages.length),
                    })}
                  </span>
                )}
                {hasMixedSizes && (
                  <span
                    className="meta"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontWeight: 600 }}
                  >
                    <IconInfoCircle size={14} aria-hidden="true" />
                    {ui.mixedSizesBadge}
                  </span>
                )}
              </div>
            </div>
          )}

          {largeFile && (
            <p className="meta" role="status" style={{ margin: 0, display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
              <IconAlertTriangle size={16} aria-hidden="true" />
              <span>{ui.largeFileWarning}</span>
            </p>
          )}

          {pdfError && (
            <p
              className="meta"
              role="alert"
              style={{
                margin: 0,
                display: 'flex',
                gap: '0.35rem',
                alignItems: 'center',
                color: '#be123c',
                fontWeight: 600,
              }}
            >
              <IconAlertTriangle size={16} aria-hidden="true" />
              <span>{pdfError}</span>
            </p>
          )}
        </section>

        {/* Pages to Delete Panel */}
        <section className="panel stack">
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconTrash size={20} aria-hidden="true" />
            {ui.deleteSectionTitle}
          </h2>

          <label htmlFor="delete-range-input" style={{ fontWeight: 600 }}>
            {ui.rangeLabel}
          </label>
          <input
            id="delete-range-input"
            type="text"
            dir="ltr"
            value={rangeInput}
            placeholder={ui.rangePlaceholder}
            onChange={(e) => handleRangeInputChange(e.target.value)}
            aria-invalid={Boolean(rangeError)}
            style={{
              width: '100%',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontVariantNumeric: 'tabular-nums',
            }}
          />
          <p className="meta" style={{ margin: 0 }}>
            {ui.rangeHint}
          </p>

          {rangeError ? (
            <p
              className="meta"
              role="alert"
              style={{
                margin: 0,
                display: 'flex',
                gap: '0.35rem',
                alignItems: 'center',
                color: '#be123c',
                fontWeight: 600,
              }}
            >
              <IconAlertTriangle size={16} aria-hidden="true" />
              <span>{mapRangeError(rangeError, ui)}</span>
            </p>
          ) : (
            <p
              className="meta"
              role="status"
              style={{
                margin: 0,
                fontVariantNumeric: 'tabular-nums',
                color: plan.stats.deletedCount > 0 ? '#047857' : undefined,
                fontWeight: plan.stats.deletedCount > 0 ? 600 : undefined,
              }}
            >
              {plan.stats.deletedCount > 0
                ? formatTemplate(ui.rangeMatchCount, {
                    count: formatNumber(lang, plan.stats.deletedCount),
                    total: formatNumber(lang, totalPages),
                  })
                : ui.rangeMatchNone}
            </p>
          )}

          {plan.stats.wouldRemoveAll && (
            <p
              className="meta"
              role="alert"
              style={{
                margin: 0,
                display: 'flex',
                gap: '0.4rem',
                alignItems: 'center',
                padding: '0.55rem 0.7rem',
                borderRadius: '0.5rem',
                background: 'rgba(225, 29, 72, 0.1)',
                color: '#be123c',
                fontWeight: 600,
              }}
            >
              <IconAlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
              <span>{ui.errorCannotDeleteAll}</span>
            </p>
          )}

          <div className="stack" style={{ gap: '0.45rem' }}>
            <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{ui.quickActionsLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              <button
                type="button"
                className="btn"
                onClick={() => applySelection(selectOddPages(totalPages), totalPages)}
              >
                {ui.actionDeleteOdd}
              </button>
              <button
                type="button"
                className="btn"
                disabled={totalPages < 2}
                onClick={() => applySelection(selectEvenPages(totalPages), totalPages)}
              >
                {ui.actionDeleteEven}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => applySelection(selectFirstPage(totalPages), totalPages)}
              >
                {ui.actionDeleteFirst}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => applySelection(selectLastPage(totalPages), totalPages)}
              >
                {ui.actionDeleteLast}
              </button>
              <button
                type="button"
                className="btn"
                disabled={blankHintPages.length === 0}
                onClick={() => applySelection(blankHintPages, totalPages)}
              >
                {blankHintPages.length > 0
                  ? formatTemplate(ui.actionDeleteBlankHintCount, {
                      count: formatNumber(lang, blankHintPages.length),
                    })
                  : ui.actionDeleteBlankHint}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => applySelection(invertSelection(selectedToDelete, totalPages), totalPages)}
              >
                <IconArrowsExchange size={16} aria-hidden="true" />
                {ui.actionInvert}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => applySelection([], totalPages)}
              >
                <IconRefresh size={16} aria-hidden="true" />
                {ui.actionClear}
              </button>
            </div>
          </div>
        </section>

        {/* Export Options Panel */}
        <section className="panel stack">
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconAdjustments size={20} aria-hidden="true" />
            {ui.exportSectionTitle}
          </h2>

          <label htmlFor="output-filename-input" style={{ fontWeight: 600 }}>
            {ui.outputFilenameLabel}
          </label>
          <input
            id="output-filename-input"
            type="text"
            dir="ltr"
            value={outputFilename}
            placeholder={ui.outputFilenamePlaceholder}
            onChange={(e) => setOutputFilename(e.target.value)}
            style={{ width: '100%' }}
          />
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem', justifyContent: 'flex-start' }}>
            <span className="meta">{ui.outputFilenamePreviewLabel}</span>
            <code className="output" dir="ltr" style={{ padding: '0.15rem 0.45rem', wordBreak: 'break-all' }}>
              {resolvedOutputName}
            </code>
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.55rem',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={preserveMetadata}
              onChange={(e) => setPreserveMetadata(e.target.checked)}
              style={{ marginTop: '0.2rem' }}
            />
            <span className="stack" style={{ gap: '0.15rem' }}>
              <span style={{ fontWeight: 600 }}>{ui.preserveMetadataLabel}</span>
              <span className="meta">{ui.preserveMetadataHint}</span>
            </span>
          </label>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn primary"
              disabled={!canExport}
              onClick={() => void handleExport()}
            >
              <IconFileDownload size={18} aria-hidden="true" />
              {exporting ? ui.exportingBtn : ui.exportBtn}
            </button>
            <Copy text={summaryText} common={common}>
              {ui.copySummaryLabel}
            </Copy>
          </div>

          {!isRealPdfLoaded && (
            <p className="meta" style={{ margin: 0 }}>
              {ui.exportDemoHint}
            </p>
          )}

          {statusMessage && (
            <p
              className="meta"
              role="status"
              style={{
                margin: 0,
                display: 'flex',
                gap: '0.35rem',
                alignItems: 'flex-start',
                color: '#047857',
                fontWeight: 600,
              }}
            >
              <IconCircleCheck size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <span>{statusMessage}</span>
            </p>
          )}
        </section>
      </div>

      {/* Right column: Stats, Partition Strip SVG, Visual Grid, Resulting Mapping */}
      <div className="stack">
        {/* Live Stats */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))',
            gap: '0.65rem',
          }}
        >
          <div className="stat">
            <span className="meta">{ui.statTotal}</span>
            <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatNumber(lang, plan.stats.totalPages)}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statKept}</span>
            <strong style={{ color: '#059669', fontVariantNumeric: 'tabular-nums' }}>
              {formatNumber(lang, plan.stats.keptCount)}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statDeleted}</span>
            <strong style={{ color: '#e11d48', fontVariantNumeric: 'tabular-nums' }}>
              {formatNumber(lang, plan.stats.deletedCount)}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statRemoved}</span>
            <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatPercent(lang, plan.stats.removedFraction)}
            </strong>
          </div>
        </div>

        {/* Color-Coded Partition Strip SVG */}
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0 }}>{ui.partitionTitle}</h2>
            <div
              className="row"
              style={{ flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.82rem' }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '2px',
                    background: '#10b981',
                    display: 'inline-block',
                  }}
                />
                {ui.legendKept}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '2px',
                    background: '#f43f5e',
                    display: 'inline-block',
                  }}
                />
                {ui.legendDeleted}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '999px',
                    background: '#f59e0b',
                    display: 'inline-block',
                  }}
                />
                {ui.legendBlank}
              </span>
            </div>
          </div>

          <PartitionStripSvg
            pages={activePages}
            deletedSet={deletedSet}
            segments={partitionSegments}
            keptCount={plan.stats.keptCount}
            deletedCount={plan.stats.deletedCount}
            onTogglePage={handleTogglePage}
            ui={ui}
          />

          <p className="meta" style={{ margin: 0 }}>
            {totalPages > MAX_INTERACTIVE_STRIP_PAGES
              ? formatTemplate(ui.partitionSegmentModeNote, { total: formatNumber(lang, totalPages) })
              : ui.partitionClickHint}
          </p>
        </section>

        {/* Interactive Page Grid */}
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0 }}>{ui.gridTitle}</h2>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatTemplate(ui.fileMetaPages, { count: formatNumber(lang, totalPages) })}
            </span>
          </div>
          <p className="meta" style={{ margin: 0 }}>
            {ui.gridHint}
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(108px, 1fr))',
              gap: '0.6rem',
            }}
          >
            {visiblePages.map((page) => {
              const entry = plan.mapping[page.pageNumber - 1];
              const isDeleted = deletedSet.has(page.pageNumber);
              const newPage = entry?.newPage ?? null;
              const isLandscape = page.widthPt > page.heightPt;
              const ariaLabel = isDeleted
                ? formatTemplate(ui.gridTileAriaDeleted, { page: page.pageNumber })
                : formatTemplate(ui.gridTileAriaKept, {
                    page: page.pageNumber,
                    newPage: newPage ?? 0,
                  });

              return (
                <button
                  key={page.pageNumber}
                  type="button"
                  aria-pressed={isDeleted}
                  aria-label={ariaLabel}
                  onClick={() => handleTogglePage(page.pageNumber)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.4rem',
                    padding: '0.6rem 0.5rem',
                    borderRadius: '0.65rem',
                    border: isDeleted ? '1.5px solid #e11d48' : '1.5px solid #059669',
                    background: isDeleted ? 'rgba(244, 63, 94, 0.08)' : 'rgba(16, 185, 129, 0.06)',
                    color: 'inherit',
                    cursor: 'pointer',
                    textAlign: 'center',
                    fontVariantNumeric: 'tabular-nums',
                    minWidth: 0,
                  }}
                >
                  <div
                    style={{
                      width: isLandscape ? '56px' : '42px',
                      height: isLandscape ? '40px' : '54px',
                      borderRadius: '4px',
                      border: isDeleted ? '1px dashed #be123c' : '1px solid #10b981',
                      background: isDeleted ? '#ffe4e6' : '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      position: 'relative',
                      fontWeight: 700,
                      fontSize: '0.95rem',
                      color: isDeleted ? '#9f1239' : '#065f46',
                      textDecoration: isDeleted ? 'line-through' : 'none',
                    }}
                  >
                    {page.pageNumber}
                  </div>

                  <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                    {formatTemplate(ui.gridPageLabel, { page: page.pageNumber })}
                  </span>

                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.2rem',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: isDeleted ? '#be123c' : '#047857',
                    }}
                  >
                    {isDeleted ? (
                      <IconTrash size={12} aria-hidden="true" />
                    ) : (
                      <IconCheck size={12} aria-hidden="true" />
                    )}
                    {isDeleted ? ui.gridStatusDeleted : ui.gridStatusKept}
                    {!isDeleted && newPage !== null && (
                      <span dir="ltr">
                        {formatTemplate(ui.gridNewPageBadge, { newPage })}
                      </span>
                    )}
                  </span>

                  {page.isLikelyBlank && (
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        padding: '0.1rem 0.4rem',
                        borderRadius: '999px',
                        background: 'rgba(245, 158, 11, 0.2)',
                        color: '#92400e',
                      }}
                    >
                      {ui.gridBlankTag}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {totalPages > INITIAL_GRID_LIMIT && (
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span className="meta">
                {formatTemplate(ui.gridTruncatedNote, {
                  shown: formatNumber(lang, visiblePages.length),
                  total: formatNumber(lang, totalPages),
                })}
              </span>
              <button
                type="button"
                className="btn"
                onClick={() => setShowAllGrid((prev) => !prev)}
              >
                {showAllGrid
                  ? ui.showFewerPages
                  : formatTemplate(ui.showAllPages, { total: formatNumber(lang, totalPages) })}
              </button>
            </div>
          )}
        </section>

        {/* Resulting Page Order Mapping */}
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0 }}>{ui.mappingTitle}</h2>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {plan.keptPages.length > 0
                ? formatTemplate(ui.mappingSummaryKept, {
                    kept: formatNumber(lang, plan.keptPages.length),
                    total: formatNumber(lang, totalPages),
                  })
                : ui.mappingSummaryNone}
            </span>
          </div>

          {plan.keptPages.length > 0 && (
            <pre
              dir="ltr"
              className="output"
              style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
            >
              {`${ui.mappingSummaryPrefix} ${keptSequenceText}`}
            </pre>
          )}

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colOriginalPage}</th>
                  <th>{ui.colStatus}</th>
                  <th>{ui.colNewPage}</th>
                  <th>{ui.colNotes}</th>
                </tr>
              </thead>
              <tbody>
                {visibleMapping.map((row) => {
                  const pageInfo = activePages[row.originalPage - 1];
                  const isDeleted = row.status === 'deleted';
                  return (
                    <tr
                      key={row.originalPage}
                      style={{
                        opacity: isDeleted ? 0.72 : 1,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      <td>
                        <span dir="ltr">{formatNumber(lang, row.originalPage)}</span>
                      </td>
                      <td
                        style={{
                          fontWeight: 600,
                          color: isDeleted ? '#be123c' : '#047857',
                        }}
                      >
                        {isDeleted ? ui.statusDeleted : ui.statusKept}
                      </td>
                      <td style={{ fontWeight: isDeleted ? 400 : 700 }}>
                        {row.newPage !== null ? (
                          <span dir="ltr">{formatNumber(lang, row.newPage)}</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {pageInfo?.isLikelyBlank ? ui.noteBlankHint : ui.noteNormal}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {plan.mapping.length > INITIAL_MAPPING_LIMIT && (
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span className="meta">
                {formatTemplate(ui.mappingTruncatedNote, {
                  shown: formatNumber(lang, visibleMapping.length),
                  total: formatNumber(lang, plan.mapping.length),
                })}
              </span>
              <button
                type="button"
                className="btn"
                onClick={() => setShowAllMapping((prev) => !prev)}
              >
                {showAllMapping
                  ? ui.showFewerPages
                  : formatTemplate(ui.showAllPages, {
                      total: formatNumber(lang, plan.mapping.length),
                    })}
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
