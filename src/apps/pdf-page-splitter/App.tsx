import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconFileDownload,
  IconFileTypePdf,
  IconInfoCircle,
  IconRefresh,
  IconScissors,
  IconSparkles,
  IconStack2,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildDefaultRangeExpression,
  buildSplitPlan,
  buildStoredZip,
  buildZipArchiveName,
  formatPlanSummaryText,
  isLargePdfFile,
  MAX_EVERY_N,
  MAX_OUTPUT_FILES,
  MAX_TOTAL_OUTPUT_PAGES,
  sanitizeFilenameStem,
  type FilenamePattern,
  type SplitGroup,
  type SplitMode,
  type SplitPlanError,
} from './splitter';
import {
  extractSingleGroupPdf,
  generateDemoPdf,
  inspectPdf,
  PdfProcessingError,
  splitPdfByGroups,
} from './pdf';

const GROUP_COLORS = [
  '#2563eb', // cobalt
  '#0d9488', // teal
  '#7c3aed', // violet
  '#d97706', // amber
  '#16a34a', // emerald
  '#e11d48', // rose
  '#0284c7', // sky
  '#ea580c', // orange
] as const;

const MAX_MAP_TILES = 120;
const EVERY_N_PRESETS = [1, 2, 3, 4, 5, 10] as const;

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
  }
  return ui.errorPdfFailed;
}

function mapPlanError(
  error: SplitPlanError,
  ui: Record<string, string>,
  totalPages: number,
): string {
  switch (error.code) {
    case 'emptyInput':
      return ui.errorEmptyInput;
    case 'invalidSyntax':
      return formatTemplate(ui.errorInvalidSyntax, { token: error.token ?? '' });
    case 'outOfRange':
      return formatTemplate(ui.errorOutOfRange, {
        page: error.page ?? error.token ?? '',
        total: error.totalPages ?? totalPages,
      });
    case 'invalidStep':
      return formatTemplate(ui.errorInvalidStep, { max: error.max ?? MAX_EVERY_N });
    case 'invalidBreak':
      return formatTemplate(ui.errorInvalidBreak, {
        max: Math.max(1, (error.totalPages ?? totalPages) - 1),
      });
    case 'tooManyPages':
      return formatTemplate(ui.errorTooManyPages, { max: error.max ?? MAX_TOTAL_OUTPUT_PAGES });
    case 'tooManyOutputs':
      return formatTemplate(ui.errorTooManyOutputs, { max: error.max ?? MAX_OUTPUT_FILES });
    case 'noPages':
    default:
      return ui.errorNoPages;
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

function PagePartitionMapSvg({
  totalPages,
  groups,
  pageAssignments,
  ariaLabel,
  ui,
}: {
  totalPages: number;
  groups: readonly SplitGroup[];
  pageAssignments: readonly (readonly number[])[];
  ariaLabel: string;
  ui: Record<string, string>;
}) {
  if (totalPages <= MAX_MAP_TILES) {
    const cols = Math.min(totalPages, totalPages <= 10 ? totalPages : 12);
    const rows = Math.ceil(totalPages / cols);
    const tileW = 40;
    const tileH = 30;
    const gap = 6;
    const pad = 8;
    const width = pad * 2 + cols * tileW + (cols - 1) * gap;
    const height = pad * 2 + rows * tileH + (rows - 1) * gap;

    return (
      <svg
        role="img"
        aria-label={ariaLabel}
        viewBox={`0 0 ${width} ${height}`}
        style={{
          width: '100%',
          height: 'auto',
          maxHeight: '260px',
          display: 'block',
          direction: 'ltr',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {Array.from({ length: totalPages }, (_, idx) => {
          const page = idx + 1;
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          const x = pad + col * (tileW + gap);
          const y = pad + row * (tileH + gap);
          const assigned = pageAssignments[page] ?? [];
          const isOmitted = assigned.length === 0;
          const isDuplicated = assigned.length > 1;
          const primaryGroup = !isOmitted ? groups[assigned[0]] : undefined;
          const fill = primaryGroup
            ? GROUP_COLORS[primaryGroup.colorIndex % GROUP_COLORS.length]
            : 'transparent';

          const tooltip = isOmitted
            ? formatTemplate(ui.pageTooltipOmitted, { page })
            : isDuplicated
              ? formatTemplate(ui.pageTooltipMulti, {
                  page,
                  files: assigned.map((gIdx) => groups[gIdx]?.label ?? `#${gIdx + 1}`).join(', '),
                })
              : formatTemplate(ui.pageTooltipSingle, {
                  page,
                  file: primaryGroup?.label ?? '#1',
                });

          return (
            <g key={page}>
              <title>{tooltip}</title>
              <rect
                x={x}
                y={y}
                width={tileW}
                height={tileH}
                rx={6}
                fill={fill}
                fillOpacity={isOmitted ? 0 : 0.92}
                stroke={isOmitted ? '#94a3b8' : isDuplicated ? '#0f172a' : fill}
                strokeWidth={isDuplicated ? 2 : 1.25}
                strokeDasharray={isOmitted ? '3 3' : undefined}
              />
              {isDuplicated && (
                <circle
                  cx={x + tileW - 7}
                  cy={y + 7}
                  r={3.5}
                  fill="#ffffff"
                  stroke="#0f172a"
                  strokeWidth={1}
                />
              )}
              <text
                x={x + tileW / 2}
                y={y + tileH / 2 + 4}
                textAnchor="middle"
                fontSize={12}
                fontWeight={600}
                fill={isOmitted ? '#64748b' : '#ffffff'}
              >
                {page}
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  // Compact proportional stacked bar for > 120 pages
  const barW = 560;
  const barH = 38;
  const pad = 6;
  const totalAssigned = groups.reduce((acc, g) => acc + g.pageCount, 0) || 1;
  let cursor = pad;

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${barW + pad * 2} ${barH + pad * 2}`}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        direction: 'ltr',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <rect
        x={pad}
        y={pad}
        width={barW}
        height={barH}
        rx={8}
        fill="#e2e8f0"
        fillOpacity={0.5}
      />
      {groups.map((group) => {
        const segW = Math.max(1.5, (group.pageCount / totalAssigned) * barW);
        const x = cursor;
        cursor += segW;
        const fill = GROUP_COLORS[group.colorIndex % GROUP_COLORS.length];
        return (
          <g key={group.index}>
            <title>{`${group.filename} (${group.rangeText})`}</title>
            <rect x={x} y={pad} width={Math.max(0.5, segW - 1)} height={barH} rx={3} fill={fill} />
          </g>
        );
      })}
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
  const [totalPages, setTotalPages] = useState(0);
  const [hasMixedSizes, setHasMixedSizes] = useState(false);
  const [pageDims, setPageDims] = useState<{ width: number; height: number } | null>(null);

  const [mode, setMode] = useState<SplitMode>('ranges');
  const [rangesInput, setRangesInput] = useState('1-3, 4-6, 7-end');
  const [everyNInput, setEveryNInput] = useState('2');
  const [breakPageInput, setBreakPageInput] = useState(4);
  const [prefixInput, setPrefixInput] = useState('report');
  const [filenamePattern, setFilenamePattern] = useState<FilenamePattern>('partRange');

  const [loadingPdf, setLoadingPdf] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [splittingAll, setSplittingAll] = useState(false);
  const [splitProgress, setSplitProgress] = useState<{ done: number; total: number } | null>(null);
  const [downloadingIndex, setDownloadingIndex] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);

  const [pdfError, setPdfError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const parsedEveryN = useMemo(() => {
    const trimmed = everyNInput.trim();
    if (!/^\d+$/.test(trimmed)) return Number.NaN;
    return Number(trimmed);
  }, [everyNInput]);

  const effectiveBaseName = prefixInput.trim() || fileName || 'document.pdf';

  const plan = useMemo(() => {
    if (totalPages < 1) return null;
    return buildSplitPlan({
      mode,
      totalPages,
      rangesInput,
      everyN: parsedEveryN,
      splitAfterPage: breakPageInput,
      baseName: effectiveBaseName,
      filenamePattern,
    });
  }, [mode, totalPages, rangesInput, parsedEveryN, breakPageInput, effectiveBaseName, filenamePattern]);

  const samplePlan = useMemo(
    () =>
      buildSplitPlan({
        mode: 'ranges',
        totalPages: 8,
        rangesInput: '1-3, 4-6, 7-8',
        baseName: 'demo-report.pdf',
        filenamePattern: 'partRange',
      }),
    [],
  );

  const zipArchiveName = useMemo(() => {
    if (!plan || !plan.ok) return '';
    return buildZipArchiveName(effectiveBaseName, plan.groups.length);
  }, [plan, effectiveBaseName]);

  const planSummaryText = useMemo(() => {
    if (!plan || !plan.ok) return '';
    return formatPlanSummaryText(plan.groups);
  }, [plan]);

  function applyLoadedPdf(
    name: string,
    size: number,
    bytes: Uint8Array,
    pageCount: number,
    mixedSizes: boolean,
    width: number,
    height: number,
    isDemo: boolean,
  ) {
    setFileName(name);
    setFileSize(size);
    setPdfBytes(bytes);
    setTotalPages(pageCount);
    setHasMixedSizes(mixedSizes);
    setPageDims({ width, height });
    setPrefixInput(sanitizeFilenameStem(name));
    setRangesInput(buildDefaultRangeExpression(pageCount));
    setEveryNInput(String(pageCount <= 4 ? 1 : 2));
    setBreakPageInput(Math.max(1, Math.ceil(pageCount / 2)));
    setPdfError('');
    setStatusMessage(isDemo ? ui.demoLoadedStatus : '');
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
      const info = await inspectPdf(bytes);
      applyLoadedPdf(
        file.name,
        file.size,
        bytes,
        info.pageCount,
        info.hasMixedSizes,
        info.firstWidth,
        info.firstHeight,
        false,
      );
    } catch (err) {
      setFileName('');
      setFileSize(0);
      setPdfBytes(null);
      setTotalPages(0);
      setHasMixedSizes(false);
      setPageDims(null);
      setPdfError(mapPdfError(err, ui));
    } finally {
      setLoadingPdf(false);
    }
  }

  async function handleLoadDemo() {
    if (loadingPdf || loadingDemo || splittingAll) return;
    setPdfError('');
    setStatusMessage('');
    setLoadingDemo(true);
    try {
      const demo = await generateDemoPdf(8);
      const info = await inspectPdf(demo.bytes);
      applyLoadedPdf(
        demo.filename,
        demo.bytes.byteLength,
        demo.bytes,
        info.pageCount,
        info.hasMixedSizes,
        info.firstWidth,
        info.firstHeight,
        true,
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
    setTotalPages(0);
    setHasMixedSizes(false);
    setPageDims(null);
    setPdfError('');
    setStatusMessage('');
    setSplitProgress(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function handleResetPlan() {
    if (totalPages < 1) return;
    setMode('ranges');
    setRangesInput(buildDefaultRangeExpression(totalPages));
    setEveryNInput(String(totalPages <= 4 ? 1 : 2));
    setBreakPageInput(Math.max(1, Math.ceil(totalPages / 2)));
    setPrefixInput(sanitizeFilenameStem(fileName));
    setFilenamePattern('partRange');
    setStatusMessage('');
    setPdfError('');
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

  function applyPreset(expression: string) {
    setMode('ranges');
    setRangesInput(expression);
    setStatusMessage('');
  }

  async function handleSplitAllZip() {
    if (!pdfBytes || !plan || !plan.ok || splittingAll) return;

    setPdfError('');
    setStatusMessage('');
    setSplittingAll(true);
    setSplitProgress({ done: 0, total: plan.groups.length });

    try {
      const results = await splitPdfByGroups(pdfBytes, plan.groups, (done, total) => {
        setSplitProgress({ done, total });
      });

      const zipEntries = results.map((item) => ({
        name: item.group.filename,
        data: item.bytes,
      }));
      const zipBytes = buildStoredZip(zipEntries);
      triggerBlobDownload(zipBytes, zipArchiveName, 'application/zip');

      setStatusMessage(
        formatTemplate(ui.zipReadySuccess, {
          files: plan.groups.length,
          pages: plan.stats.totalOutputPages,
          filename: zipArchiveName,
        }),
      );
    } catch (err) {
      setPdfError(mapPdfError(err, ui));
    } finally {
      setSplittingAll(false);
      setSplitProgress(null);
    }
  }

  async function handleDownloadSingle(group: SplitGroup) {
    if (!pdfBytes || splittingAll || downloadingIndex !== null) return;
    setPdfError('');
    setStatusMessage('');
    setDownloadingIndex(group.index);
    try {
      const outBytes = await extractSingleGroupPdf(pdfBytes, group.pages);
      triggerBlobDownload(outBytes, group.filename, 'application/pdf');
      setStatusMessage(
        formatTemplate(ui.singleDownloadSuccess, {
          filename: group.filename,
          pages: group.pageCount,
        }),
      );
    } catch (err) {
      setPdfError(mapPdfError(err, ui));
    } finally {
      setDownloadingIndex(null);
    }
  }

  const formattedSize = fileSize
    ? formatFileSize(fileSize, localeCode, {
        b: ui.unitBytes,
        kb: ui.unitKb,
        mb: ui.unitMb,
      })
    : '';

  const largeFile = fileSize > 0 && isLargePdfFile(fileSize);
  const busy = loadingPdf || loadingDemo || splittingAll;
  const midPage = Math.max(1, Math.ceil(totalPages / 2));

  const modeOptions: ReadonlyArray<{ id: SplitMode; label: string }> = [
    { id: 'ranges', label: ui.modeRanges },
    { id: 'everyN', label: ui.modeEveryN },
    { id: 'burst', label: ui.modeBurst },
    { id: 'half', label: ui.modeHalf },
  ];

  return (
    <div className="split" dir={dir}>
      <div className="stack">
        {/* Source document panel */}
        <section
          className="panel stack"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            borderStyle: 'dashed',
            borderWidth: '1.5px',
            borderColor: dragging ? 'var(--accent, #2563eb)' : undefined,
          }}
        >
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconFileTypePdf size={20} aria-hidden="true" />
              {ui.sourceSectionTitle}
            </h2>
            {pdfBytes && (
              <button type="button" className="btn" disabled={busy} onClick={handleClearFile}>
                <IconTrash size={16} aria-hidden="true" />
                {ui.removeFile}
              </button>
            )}
          </div>

          <label htmlFor="splitter-file-input" style={{ fontWeight: 600 }}>
            {ui.uploadLabel}
          </label>
          <p className="meta" style={{ margin: 0 }}>
            {ui.dropHint}
          </p>

          <input
            ref={fileInputRef}
            id="splitter-file-input"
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

          {fileName && totalPages > 0 && (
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
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'flex-start' }}>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formattedSize}
                </span>
                {pageDims && (
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatTemplate(ui.pageSizeMeta, {
                      width: pageDims.width,
                      height: pageDims.height,
                    })}
                  </span>
                )}
                {hasMixedSizes && (
                  <span
                    className="meta"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      fontWeight: 600,
                    }}
                  >
                    <IconInfoCircle size={15} aria-hidden="true" />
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
        </section>

        {/* Split Mode controls */}
        {totalPages > 0 && (
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconScissors size={20} aria-hidden="true" />
                {ui.modeSectionTitle}
              </h2>
              <button type="button" className="btn" disabled={busy} onClick={handleResetPlan}>
                <IconRefresh size={16} aria-hidden="true" />
                {ui.resetBtn}
              </button>
            </div>

            <div
              role="group"
              aria-label={ui.modeSectionTitle}
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
                gap: '0.45rem',
              }}
            >
              {modeOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={mode === opt.id ? 'btn primary' : 'btn'}
                  aria-pressed={mode === opt.id}
                  onClick={() => {
                    setMode(opt.id);
                    setStatusMessage('');
                  }}
                  style={{ justifyContent: 'center' }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {mode === 'ranges' && (
              <div className="stack" style={{ gap: '0.6rem' }}>
                <label htmlFor="splitter-ranges-input">
                  {ui.rangesLabel}
                  <input
                    id="splitter-ranges-input"
                    type="text"
                    dir="ltr"
                    value={rangesInput}
                    placeholder={ui.rangesPlaceholder}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(e) => {
                      setRangesInput(e.target.value);
                      setStatusMessage('');
                    }}
                  />
                </label>

                <p className="meta" style={{ margin: 0 }}>
                  {ui.rangesSyntaxHint}
                </p>

                <div className="stack" style={{ gap: '0.35rem' }}>
                  <span className="meta">{ui.presetsLabel}</span>
                  <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                    <button
                      type="button"
                      className="btn"
                      disabled={totalPages < 2}
                      onClick={() => applyPreset(`1-${midPage}, ${midPage + 1}-${totalPages}`)}
                    >
                      {ui.presetHalves}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={totalPages < 2}
                      onClick={() => applyPreset(`1, 2-${totalPages}`)}
                    >
                      {ui.presetCoverBody}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={totalPages < 2}
                      onClick={() => applyPreset('odd, even')}
                    >
                      {ui.presetOddEven}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={totalPages < 4}
                      onClick={() =>
                        applyPreset(
                          totalPages >= 6
                            ? `1-2, ${Math.min(5, totalPages)}; 3-4, ${Math.min(6, totalPages)}-end`
                            : `1, 3; 2, 4-end`,
                        )
                      }
                    >
                      {ui.presetGrouped}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {mode === 'everyN' && (
              <div className="stack" style={{ gap: '0.6rem' }}>
                <label htmlFor="splitter-every-n-input">
                  {ui.everyNLabel}
                  <input
                    id="splitter-every-n-input"
                    type="number"
                    min={1}
                    max={MAX_EVERY_N}
                    step={1}
                    dir="ltr"
                    value={everyNInput}
                    onChange={(e) => {
                      setEveryNInput(e.target.value);
                      setStatusMessage('');
                    }}
                  />
                </label>

                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                  {EVERY_N_PRESETS.map((step) => (
                    <button
                      key={step}
                      type="button"
                      className={parsedEveryN === step ? 'btn primary' : 'btn'}
                      aria-pressed={parsedEveryN === step}
                      onClick={() => {
                        setEveryNInput(String(step));
                        setStatusMessage('');
                      }}
                    >
                      {step}
                    </button>
                  ))}
                </div>

                {Number.isInteger(parsedEveryN) && parsedEveryN >= 1 && (
                  <p className="meta" style={{ margin: 0 }}>
                    {formatTemplate(ui.everyNHint, { n: parsedEveryN })}{' '}
                    {formatTemplate(ui.everyNResultPreview, {
                      files: formatNumber(lang, Math.ceil(totalPages / parsedEveryN)),
                      pages: formatNumber(lang, totalPages),
                    })}
                  </p>
                )}
              </div>
            )}

            {mode === 'burst' && (
              <p className="meta" style={{ margin: 0 }}>
                {formatTemplate(ui.burstHint, { total: formatNumber(lang, totalPages) })}
              </p>
            )}

            {mode === 'half' && (
              <div className="stack" style={{ gap: '0.6rem' }}>
                {totalPages < 2 ? (
                  <p role="alert" style={{ margin: 0 }}>
                    {ui.breakSinglePageNote}
                  </p>
                ) : (
                  <>
                    <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                      <label htmlFor="splitter-break-range" style={{ fontWeight: 600 }}>
                        {ui.breakLabel}:{' '}
                        <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {breakPageInput}
                        </strong>
                      </label>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setBreakPageInput(midPage);
                          setStatusMessage('');
                        }}
                      >
                        {formatTemplate(ui.breakMiddleBtn, { page: midPage })}
                      </button>
                    </div>
                    <input
                      id="splitter-break-range"
                      type="range"
                      min={1}
                      max={totalPages - 1}
                      step={1}
                      value={Math.min(totalPages - 1, Math.max(1, breakPageInput))}
                      onChange={(e) => {
                        setBreakPageInput(Number(e.target.value));
                        setStatusMessage('');
                      }}
                    />
                    <p className="meta" style={{ margin: 0, fontVariantNumeric: 'tabular-nums' }}>
                      {formatTemplate(ui.breakSummary, {
                        first: Math.min(totalPages - 1, Math.max(1, breakPageInput)),
                        firstCount: Math.min(totalPages - 1, Math.max(1, breakPageInput)),
                        secondStart: Math.min(totalPages - 1, Math.max(1, breakPageInput)) + 1,
                        total: totalPages,
                        secondCount:
                          totalPages - Math.min(totalPages - 1, Math.max(1, breakPageInput)),
                      })}
                    </p>
                  </>
                )}
              </div>
            )}
          </section>
        )}

        {/* Output Naming Panel */}
        {totalPages > 0 && (
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAdjustments size={20} aria-hidden="true" />
              {ui.namingSectionTitle}
            </h2>

            <label htmlFor="splitter-prefix-input">
              {ui.prefixLabel}
              <input
                id="splitter-prefix-input"
                type="text"
                dir="ltr"
                value={prefixInput}
                placeholder={ui.prefixPlaceholder}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => setPrefixInput(e.target.value)}
              />
            </label>

            <label htmlFor="splitter-pattern-select">
              {ui.patternLabel}
              <select
                id="splitter-pattern-select"
                value={filenamePattern}
                onChange={(e) => setFilenamePattern(e.target.value as FilenamePattern)}
              >
                <option value="partRange">{ui.patternPartRange}</option>
                <option value="range">{ui.patternRange}</option>
                <option value="part">{ui.patternPart}</option>
                <option value="page">{ui.patternPage}</option>
              </select>
            </label>

            {zipArchiveName && (
              <div className="stack" style={{ gap: '0.25rem' }}>
                <span className="meta">{ui.zipNameLabel}</span>
                <code className="output" dir="ltr" style={{ wordBreak: 'break-word' }}>
                  {zipArchiveName}
                </code>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Right Column: Live Split Plan Preview */}
      <section className="panel stack" aria-live="polite">
        <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <IconStack2 size={20} aria-hidden="true" />
          {ui.previewSectionTitle}
        </h2>

        {pdfError && (
          <p role="alert" style={{ margin: 0, display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
            <IconAlertTriangle size={18} aria-hidden="true" />
            <span>{pdfError}</span>
          </p>
        )}

        {!pdfBytes || totalPages < 1 ? (
          <div className="stack" style={{ gap: '0.85rem' }}>
            <div className="stack" style={{ gap: '0.3rem' }}>
              <h3 style={{ margin: 0 }}>{ui.emptyTitle}</h3>
              <p className="meta" style={{ margin: 0 }}>
                {ui.emptyDescription}
              </p>
            </div>

            {samplePlan.ok && (
              <div
                className="stack"
                style={{
                  gap: '0.5rem',
                  padding: '0.75rem',
                  borderRadius: '0.6rem',
                  border: '1px dashed var(--border, rgba(148,163,184,0.45))',
                }}
              >
                <span className="meta">{ui.sampleMapLabel}</span>
                <PagePartitionMapSvg
                  totalPages={8}
                  groups={samplePlan.groups}
                  pageAssignments={samplePlan.pageAssignments}
                  ariaLabel={ui.sampleMapAria}
                  ui={ui}
                />
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  {samplePlan.groups.map((group) => (
                    <span
                      key={group.index}
                      className="meta"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: '0.65rem',
                          height: '0.65rem',
                          borderRadius: '999px',
                          backgroundColor: GROUP_COLORS[group.colorIndex % GROUP_COLORS.length],
                          display: 'inline-block',
                        }}
                      />
                      <span>
                        {formatTemplate(ui.partBadge, { n: group.index + 1 })}: {group.rangeText}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Stats */}
            <div className="pair">
              <div className="stat">
                <span>{ui.statSourcePages}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, totalPages)}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statOutputFiles}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {plan && plan.ok ? formatNumber(lang, plan.stats.totalOutputFiles) : '0'}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statCoverage}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {plan && plan.ok ? formatPercent(lang, plan.stats.coverageFraction) : '0%'}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statPagesPerFile}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {plan && plan.ok
                    ? plan.stats.minPagesPerFile === plan.stats.maxPagesPerFile
                      ? formatNumber(lang, plan.stats.minPagesPerFile)
                      : `${formatNumber(lang, plan.stats.minPagesPerFile)}–${formatNumber(lang, plan.stats.maxPagesPerFile)}`
                    : '0'}
                </strong>
              </div>
            </div>

            {plan && !plan.ok && (
              <p role="alert" style={{ margin: 0, display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                <IconAlertTriangle size={18} aria-hidden="true" />
                <span>{mapPlanError(plan.error, ui, totalPages)}</span>
              </p>
            )}

            {plan && plan.ok && (
              <>
                {/* Visual Page Map Strip */}
                <div className="stack" style={{ gap: '0.45rem' }}>
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                    <span style={{ fontWeight: 600 }}>{ui.pageMapTitle}</span>
                    {totalPages > MAX_MAP_TILES && (
                      <span className="meta">
                        {formatTemplate(ui.pageMapCompactNote, {
                          total: formatNumber(lang, totalPages),
                          files: formatNumber(lang, plan.groups.length),
                        })}
                      </span>
                    )}
                  </div>

                  <PagePartitionMapSvg
                    totalPages={totalPages}
                    groups={plan.groups}
                    pageAssignments={plan.pageAssignments}
                    ariaLabel={formatTemplate(ui.pageMapAria, {
                      total: totalPages,
                      files: plan.groups.length,
                    })}
                    ui={ui}
                  />

                  <div className="actions" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
                    {plan.stats.omittedPages > 0 && (
                      <span
                        className="meta"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: '0.7rem',
                            height: '0.7rem',
                            borderRadius: '3px',
                            border: '1.5px dashed #94a3b8',
                            display: 'inline-block',
                          }}
                        />
                        {ui.pageMapLegendOmitted}
                      </span>
                    )}
                    {plan.stats.duplicatedPages > 0 && (
                      <span
                        className="meta"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: '0.7rem',
                            height: '0.7rem',
                            borderRadius: '999px',
                            border: '1.5px solid #0f172a',
                            backgroundColor: '#e2e8f0',
                            display: 'inline-block',
                          }}
                        />
                        {ui.pageMapLegendDuplicated}
                      </span>
                    )}
                  </div>
                </div>

                {/* Omitted / duplicated notices */}
                {plan.stats.omittedPages > 0 && (
                  <p className="meta" role="status" style={{ margin: 0, display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                    <IconInfoCircle size={16} aria-hidden="true" />
                    <span>
                      {formatTemplate(ui.warningOmitted, {
                        count: formatNumber(lang, plan.stats.omittedPages),
                      })}
                    </span>
                  </p>
                )}

                {plan.stats.duplicatedPages > 0 && (
                  <p className="meta" role="status" style={{ margin: 0, display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                    <IconInfoCircle size={16} aria-hidden="true" />
                    <span>
                      {formatTemplate(ui.warningDuplicated, {
                        count: formatNumber(lang, plan.stats.duplicatedPages),
                      })}
                    </span>
                  </p>
                )}

                {/* Progress bar during multi-file split */}
                {splittingAll && splitProgress && (
                  <div className="stack" style={{ gap: '0.3rem' }}>
                    <span className="meta" role="status" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatTemplate(ui.splittingProgress, {
                        done: splitProgress.done,
                        total: splitProgress.total,
                      })}
                    </span>
                    <progress
                      value={splitProgress.done}
                      max={Math.max(1, splitProgress.total)}
                      style={{ width: '100%' }}
                    />
                  </div>
                )}

                {statusMessage && !splittingAll && (
                  <p
                    className="meta"
                    role="status"
                    style={{ margin: 0, display: 'flex', gap: '0.35rem', alignItems: 'center' }}
                  >
                    <IconCheck size={16} aria-hidden="true" />
                    <span>{statusMessage}</span>
                  </p>
                )}

                {/* Primary Actions */}
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn primary"
                    disabled={busy}
                    onClick={() => void handleSplitAllZip()}
                  >
                    <IconFileDownload size={18} aria-hidden="true" />
                    {splittingAll && splitProgress
                      ? formatTemplate(ui.splittingProgress, {
                          done: splitProgress.done,
                          total: splitProgress.total,
                        })
                      : ui.splitAllZipBtn}
                  </button>

                  <Copy text={planSummaryText} common={common}>
                    {ui.copyPlanLabel}
                  </Copy>
                </div>

                {/* Output files list */}
                <div className="stack" style={{ gap: '0.45rem' }}>
                  <h3 style={{ margin: 0 }}>
                    {formatTemplate(ui.outputListTitle, {
                      count: formatNumber(lang, plan.groups.length),
                    })}
                  </h3>

                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colFile}</th>
                          <th>{ui.colRange}</th>
                          <th>{ui.colCount}</th>
                          <th>{ui.colAction}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {plan.groups.map((group) => {
                          const color = GROUP_COLORS[group.colorIndex % GROUP_COLORS.length];
                          const isSavingThis = downloadingIndex === group.index;
                          return (
                            <tr key={group.index}>
                              <td>
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.4rem',
                                    wordBreak: 'break-word',
                                  }}
                                >
                                  <span
                                    aria-hidden="true"
                                    style={{
                                      width: '0.65rem',
                                      height: '0.65rem',
                                      borderRadius: '999px',
                                      backgroundColor: color,
                                      flexShrink: 0,
                                    }}
                                  />
                                  <code dir="ltr" style={{ fontSize: '0.88em' }}>
                                    {group.filename}
                                  </code>
                                </span>
                              </td>
                              <td style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                                <span dir="ltr">{group.rangeText}</span>
                              </td>
                              <td style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                                {formatTemplate(ui.pageCountShort, {
                                  count: formatNumber(lang, group.pageCount),
                                })}
                              </td>
                              <td style={{ whiteSpace: 'nowrap' }}>
                                <button
                                  type="button"
                                  className="btn"
                                  disabled={busy || downloadingIndex !== null}
                                  aria-label={formatTemplate(ui.downloadSingleAria, {
                                    filename: group.filename,
                                  })}
                                  onClick={() => void handleDownloadSingle(group)}
                                  style={{ paddingBlock: '0.28rem', paddingInline: '0.6rem' }}
                                >
                                  <IconDownload size={15} aria-hidden="true" />
                                  {isSavingThis ? ui.downloadingSingle : ui.downloadSingleBtn}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </>
        )}

        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyNote}
        </p>
      </section>
    </div>
  );
}
