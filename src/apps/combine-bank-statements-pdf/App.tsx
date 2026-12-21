import { Fragment, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowDown,
  IconArrowUp,
  IconCalendar,
  IconCircleCheck,
  IconFileDownload,
  IconFilePlus,
  IconFileTypePdf,
  IconInfoCircle,
  IconRefresh,
  IconShieldLock,
  IconSparkles,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildPacketFilename,
  buildPacketPlan,
  formatPacketSummaryText,
  formatPageRange,
  inferTaxYear,
  isLargePacket,
  isValidDateOverride,
  MAX_STATEMENT_FILES,
  MAX_TOTAL_PACKET_PAGES,
  moveItem,
  parseStatementDate,
  resolveEffectiveDate,
  sortStatements,
  type DetectedDate,
  type PacketOptions,
  type PlannedStatement,
  type SortDirection,
} from './statements';
import {
  buildCombinedPacketPdf,
  generateSampleBankStatements,
  inspectPdf,
  PdfProcessingError,
} from './pdf';

type StatementItem = {
  id: string;
  filename: string;
  sizeBytes: number;
  pageCount: number;
  bytes: Uint8Array;
  detectedDate: DetectedDate | null;
  labelOverride: string;
  dateOverride: string;
};

const SEGMENT_COLORS = [
  '#0f766e', // teal
  '#1d4ed8', // royal blue
  '#4338ca', // indigo
  '#0369a1', // sky
  '#047857', // emerald
  '#6d28d9', // violet
  '#b45309', // amber
  '#be123c', // rose
] as const;

const COVER_COLOR = '#0f294a';
const BLANK_COLOR = '#cbd5e1';

const DEFAULT_OPTIONS: PacketOptions = {
  includeCoverPage: true,
  addPageNumbers: true,
  duplexPadding: false,
  stampStatementLabel: true,
  accountName: '',
  taxYear: '',
  headerText: '',
  footerPrefix: 'Page',
};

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

type PacketSegment = {
  key: string;
  pages: number;
  label: string;
  fill: string;
  dashed: boolean;
  startPage: number;
  endPage: number;
};

function PacketTimelineSvg({
  coverPageNumber,
  coverPaddingPage,
  entries,
  totalPages,
  ariaLabel,
  ui,
}: {
  coverPageNumber: number | null;
  coverPaddingPage: number | null;
  entries: readonly PlannedStatement[];
  totalPages: number;
  ariaLabel: string;
  ui: Record<string, string>;
}) {
  const segments: PacketSegment[] = [];
  if (coverPageNumber !== null) {
    segments.push({
      key: 'cover',
      pages: 1,
      label: 'C',
      fill: COVER_COLOR,
      dashed: false,
      startPage: coverPageNumber,
      endPage: coverPageNumber,
    });
  }
  if (coverPaddingPage !== null) {
    segments.push({
      key: 'cover-blank',
      pages: 1,
      label: '',
      fill: 'transparent',
      dashed: true,
      startPage: coverPaddingPage,
      endPage: coverPaddingPage,
    });
  }
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    segments.push({
      key: entry.id,
      pages: entry.sourcePages,
      label: `#${entry.order}`,
      fill: SEGMENT_COLORS[i % SEGMENT_COLORS.length],
      dashed: false,
      startPage: entry.startPage,
      endPage: entry.endPage,
    });
    if (entry.hasBlankPaddingAfter && entry.paddingPage !== null) {
      segments.push({
        key: `${entry.id}-blank`,
        pages: 1,
        label: '',
        fill: 'transparent',
        dashed: true,
        startPage: entry.paddingPage,
        endPage: entry.paddingPage,
      });
    }
  }

  const safeTotal = Math.max(1, totalPages);
  const svgW = 560;
  const svgH = 66;
  const padX = 6;
  const barY = 10;
  const barH = 34;
  const usableW = svgW - padX * 2;
  const gap = segments.length > 24 ? 1 : 3;
  const totalGaps = Math.max(0, segments.length - 1) * gap;
  const scaleW = Math.max(40, usableW - totalGaps);

  const rects: Array<PacketSegment & { x: number; w: number }> = [];
  let cursorX = padX;
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    const isLast = i === segments.length - 1;
    const rawW = (seg.pages / safeTotal) * scaleW;
    const w = isLast ? Math.max(2, padX + usableW - cursorX) : Math.max(3, rawW);
    rects.push({ ...seg, x: cursorX, w });
    cursorX += w + gap;
  }

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${svgW} ${svgH}`}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        direction: 'ltr',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {rects.map((seg) => {
        const rangeText = formatPageRange(seg.startPage, seg.endPage);
        const showLabel = seg.w >= 26 && seg.label !== '';
        const showRange = seg.w >= 34;
        return (
          <g key={seg.key}>
            <rect
              x={seg.x}
              y={barY}
              width={seg.w}
              height={barH}
              rx={5}
              fill={seg.fill}
              fillOpacity={seg.dashed ? 0 : 0.94}
              stroke={seg.dashed ? BLANK_COLOR : seg.fill}
              strokeWidth={seg.dashed ? 1.5 : 0.75}
              strokeDasharray={seg.dashed ? '4 3' : undefined}
            />
            {showLabel && (
              <text
                x={seg.x + seg.w / 2}
                y={barY + barH / 2 + 4}
                textAnchor="middle"
                fontSize={11}
                fontWeight={700}
                fill="#ffffff"
              >
                {seg.label}
              </text>
            )}
            {showRange && (
              <text
                x={seg.x + seg.w / 2}
                y={barY + barH + 15}
                textAnchor="middle"
                fontSize={9.5}
                fill="currentColor"
                opacity={0.7}
              >
                {seg.startPage === seg.endPage
                  ? formatTemplate(ui.pageBadgeSingle, { page: seg.startPage })
                  : formatTemplate(ui.pageBadgeRange, { range: rangeText })}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const locale = getLocale(lang);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const idCounterRef = useRef(1);

  const [items, setItems] = useState<StatementItem[]>([]);
  const [sortDirection, setSortDirection] = useState<SortDirection>('oldest-first');
  const [options, setOptions] = useState<PacketOptions>(DEFAULT_OPTIONS);
  const [dragActive, setDragActive] = useState(false);
  const [busyMode, setBusyMode] = useState<'idle' | 'reading' | 'samples' | 'building'>('idle');
  const [progress, setProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const sizeUnits = useMemo(
    () => ({ b: ui.unitBytes, kb: ui.unitKb, mb: ui.unitMb }),
    [ui.unitBytes, ui.unitKb, ui.unitMb],
  );

  const totalBytes = useMemo(() => {
    const sizes: number[] = items.map((item) => item.sizeBytes);
    return sizes.reduce((acc, size) => acc + size, 0);
  }, [items]);

  const orderedItems = useMemo(
    () => sortStatements(items, sortDirection),
    [items, sortDirection],
  );

  const plan = useMemo(
    () =>
      buildPacketPlan(
        orderedItems.map((item) => ({
          id: item.id,
          filename: item.filename,
          pageCount: item.pageCount,
          labelOverride: item.labelOverride,
          dateOverride: item.dateOverride,
          detectedDate: item.detectedDate,
        })),
        {
          includeCoverPage: options.includeCoverPage,
          duplexPadding: options.duplexPadding,
        },
      ),
    [orderedItems, options.includeCoverPage, options.duplexPadding],
  );

  const itemById = useMemo(() => {
    const map = new Map<string, StatementItem>();
    for (const item of items) {
      map.set(item.id, item);
    }
    return map;
  }, [items]);

  const invalidDateIds = useMemo(() => {
    const bad = new Set<string>();
    for (const item of items) {
      if (!isValidDateOverride(item.dateOverride)) {
        bad.add(item.id);
      }
    }
    return bad;
  }, [items]);

  const outputFilename = useMemo(
    () => buildPacketFilename(options.accountName, options.taxYear, plan.statementCount),
    [options.accountName, options.taxYear, plan.statementCount],
  );

  const tocSummaryText = useMemo(
    () =>
      plan.statementCount > 0
        ? formatPacketSummaryText(plan, {
            accountName: options.accountName,
            taxYear: options.taxYear,
          })
        : '',
    [plan, options.accountName, options.taxYear],
  );

  const largeWarning = isLargePacket(totalBytes);
  const exceedsPageLimit = plan.totalOutputPages > MAX_TOTAL_PACKET_PAGES;

  function nextId(): string {
    const val = idCounterRef.current;
    idCounterRef.current += 1;
    return `stmt-${val}`;
  }

  function mapPdfError(err: unknown, filename: string): string {
    if (err instanceof PdfProcessingError) {
      if (err.code === 'encrypted') return formatTemplate(ui.errorEncrypted, { name: filename });
      if (err.code === 'corrupt' || err.code === 'empty') {
        return formatTemplate(ui.errorCorrupt, { name: filename });
      }
      if (err.code === 'tooManyPages') {
        return formatTemplate(ui.errorTooManyPages, { max: MAX_TOTAL_PACKET_PAGES });
      }
    }
    return formatTemplate(ui.errorCorrupt, { name: filename });
  }

  async function ingestFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setErrorMessage('');
    setStatusMessage('');
    setBusyMode('reading');

    const added: StatementItem[] = [];
    const errors: string[] = [];

    try {
      const remainingSlots = Math.max(0, MAX_STATEMENT_FILES - items.length);
      if (remainingSlots === 0) {
        setErrorMessage(formatTemplate(ui.errorTooManyFiles, { max: MAX_STATEMENT_FILES }));
        return;
      }

      const candidates = files.slice(0, remainingSlots);
      if (files.length > remainingSlots) {
        errors.push(formatTemplate(ui.errorTooManyFiles, { max: MAX_STATEMENT_FILES }));
      }

      for (const file of candidates) {
        if (!isLikelyPdfFile(file)) {
          errors.push(formatTemplate(ui.errorNotPdf, { name: file.name }));
          continue;
        }
        try {
          const buffer = await file.arrayBuffer();
          const bytes = new Uint8Array(buffer);
          const info = await inspectPdf(bytes);
          added.push({
            id: nextId(),
            filename: file.name,
            sizeBytes: bytes.byteLength,
            pageCount: info.pageCount,
            bytes,
            detectedDate: parseStatementDate(file.name),
            labelOverride: '',
            dateOverride: '',
          });
        } catch (err) {
          errors.push(mapPdfError(err, file.name));
        }
      }

      if (added.length > 0) {
        setItems((prev) => {
          const merged = [...prev, ...added];
          return sortDirection === 'manual' ? merged : sortStatements(merged, sortDirection);
        });
        setStatusMessage(formatTemplate(ui.filesAddedStatus, { count: added.length }));
        if (!options.taxYear) {
          const samplePlan = buildPacketPlan(added, { includeCoverPage: false, duplexPadding: false });
          const inferred = inferTaxYear(samplePlan.entries);
          if (inferred) {
            setOptions((prev) => (prev.taxYear ? prev : { ...prev, taxYear: inferred }));
          }
        }
      }

      if (errors.length > 0) {
        setErrorMessage(errors.join(' '));
      }
    } finally {
      setBusyMode('idle');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  async function handleLoadSamples() {
    setErrorMessage('');
    setStatusMessage('');
    setBusyMode('samples');
    try {
      const samples = await generateSampleBankStatements();
      const loaded: StatementItem[] = samples.map((sample) => ({
        id: nextId(),
        filename: sample.filename,
        sizeBytes: sample.bytes.byteLength,
        pageCount: sample.pageCount,
        bytes: sample.bytes,
        detectedDate: parseStatementDate(sample.filename),
        labelOverride: '',
        dateOverride: '',
      }));
      setSortDirection('oldest-first');
      setItems(sortStatements(loaded, 'oldest-first'));
      setOptions((prev) => ({
        ...prev,
        taxYear: prev.taxYear || '2026',
      }));
      setStatusMessage(ui.samplesLoadedStatus);
    } catch {
      setErrorMessage(ui.errorBuildFailed);
    } finally {
      setBusyMode('idle');
    }
  }

  function handleSortChange(next: SortDirection) {
    setSortDirection(next);
    if (next !== 'manual') {
      setItems((prev) => sortStatements(prev, next));
    }
  }

  function handleMove(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= orderedItems.length) return;
    const reordered = moveItem(orderedItems, index, target);
    setSortDirection('manual');
    setItems(reordered);
  }

  function handleRemove(id: string) {
    setItems((prev) => prev.filter((item) => item.id !== id));
    setStatusMessage('');
  }

  function handleClearAll() {
    setItems([]);
    setStatusMessage('');
    setErrorMessage('');
    setProgress({ done: 0, total: 0 });
  }

  function handleUpdateItem(id: string, patch: Partial<Pick<StatementItem, 'labelOverride' | 'dateOverride'>>) {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void ingestFiles(e.dataTransfer.files);
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      void ingestFiles(e.target.files);
    }
  }

  async function handleBuildPacket() {
    if (plan.statementCount === 0) {
      setErrorMessage(ui.errorNoStatements);
      return;
    }
    if (exceedsPageLimit) {
      setErrorMessage(formatTemplate(ui.errorTooManyPages, { max: MAX_TOTAL_PACKET_PAGES }));
      return;
    }

    setErrorMessage('');
    setStatusMessage('');
    setBusyMode('building');
    setProgress({ done: 0, total: plan.statementCount + (options.includeCoverPage ? 1 : 0) });

    try {
      const mergedBytes = await buildCombinedPacketPdf(
        orderedItems.map((item) => ({ id: item.id, bytes: item.bytes })),
        plan,
        options,
        (done, total) => setProgress({ done, total }),
      );
      triggerBlobDownload(mergedBytes, outputFilename, 'application/pdf');
      setStatusMessage(
        formatTemplate(ui.packetReadySuccess, {
          filename: outputFilename,
          statements: plan.statementCount,
          pages: plan.totalOutputPages,
        }),
      );
    } catch (err) {
      if (err instanceof PdfProcessingError && err.code === 'tooManyPages') {
        setErrorMessage(formatTemplate(ui.errorTooManyPages, { max: MAX_TOTAL_PACKET_PAGES }));
      } else {
        setErrorMessage(ui.errorBuildFailed);
      }
    } finally {
      setBusyMode('idle');
    }
  }

  const isBusy = busyMode !== 'idle';

  return (
    <div className="stack" dir={locale.dir}>
      {/* Privacy guarantee banner */}
      <div
        className="panel"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '0.75rem',
          borderInlineStart: '4px solid #0f766e',
        }}
      >
        <IconShieldLock size={22} aria-hidden="true" style={{ color: '#0f766e', flexShrink: 0 }} />
        <div style={{ minWidth: 0, flex: '1 1 220px' }}>
          <strong style={{ display: 'block' }}>{ui.privacyBadge}</strong>
          <span className="meta">{ui.privacyDetail}</span>
        </div>
      </div>

      {/* Main split layout */}
      <div className="split">
        {/* Left column: Upload & Options */}
        <div className="stack">
          <section className="panel stack">
            <div className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
              <IconFileTypePdf size={20} aria-hidden="true" />
              <strong>{ui.sourceSectionTitle}</strong>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setDragActive(false);
              }}
              onDrop={handleDrop}
              style={{
                border: dragActive ? '2px solid #0f766e' : '2px dashed var(--line, #cbd5e1)',
                borderRadius: '10px',
                padding: '1.25rem',
                textAlign: 'center',
                background: dragActive ? 'rgba(15, 118, 110, 0.08)' : 'transparent',
                transition: 'border-color 140ms ease, background 140ms ease',
              }}
            >
              <IconUpload size={26} aria-hidden="true" style={{ opacity: 0.72, marginBottom: '0.35rem' }} />
              <p style={{ margin: '0 0 0.75rem', fontSize: '0.92rem' }}>{ui.dropHint}</p>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                multiple
                aria-label={ui.uploadLabel}
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />

              <div className="actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={isBusy}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <IconFilePlus size={18} aria-hidden="true" />
                  {items.length > 0 ? ui.addMoreBtn : ui.chooseFilesBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={isBusy}
                  onClick={() => void handleLoadSamples()}
                >
                  <IconSparkles size={18} aria-hidden="true" />
                  {busyMode === 'samples' ? ui.generatingSamples : ui.loadSamplesBtn}
                </button>
                {items.length > 0 && (
                  <button
                    type="button"
                    className="btn"
                    disabled={isBusy}
                    onClick={handleClearAll}
                  >
                    <IconTrash size={18} aria-hidden="true" />
                    {ui.clearAllBtn}
                  </button>
                )}
              </div>
            </div>

            {busyMode === 'reading' && (
              <div className="meta" aria-live="polite">
                {ui.readingFiles}
              </div>
            )}

            {largeWarning && (
              <div
                role="alert"
                className="row"
                style={{
                  gap: '0.5rem',
                  alignItems: 'flex-start',
                  padding: '0.65rem 0.75rem',
                  borderRadius: '8px',
                  background: 'rgba(217, 119, 6, 0.12)',
                }}
              >
                <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{ui.largePacketWarning}</span>
              </div>
            )}
          </section>

          {/* Tax & Accountant Packet Options */}
          <section className="panel stack">
            <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
                <IconAdjustments size={20} aria-hidden="true" />
                <strong>{ui.optionsSectionTitle}</strong>
              </span>
              <button
                type="button"
                className="btn"
                onClick={() => setOptions(DEFAULT_OPTIONS)}
                disabled={isBusy}
              >
                <IconRefresh size={16} aria-hidden="true" />
                {ui.resetOptionsBtn}
              </button>
            </div>

            <div className="pair">
              <label className="stack" style={{ gap: '0.25rem' }}>
                <span>{ui.accountNameLabel}</span>
                <input
                  type="text"
                  value={options.accountName}
                  placeholder={ui.accountNamePlaceholder}
                  onChange={(e) => setOptions((prev) => ({ ...prev, accountName: e.target.value }))}
                />
              </label>
              <label className="stack" style={{ gap: '0.25rem' }}>
                <span>{ui.taxYearLabel}</span>
                <input
                  type="text"
                  value={options.taxYear}
                  placeholder={ui.taxYearPlaceholder}
                  maxLength={16}
                  onChange={(e) => setOptions((prev) => ({ ...prev, taxYear: e.target.value }))}
                />
              </label>
            </div>

            <div className="stack" style={{ gap: '0.65rem' }}>
              <label className="row" style={{ alignItems: 'flex-start', gap: '0.6rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={options.includeCoverPage}
                  onChange={(e) => setOptions((prev) => ({ ...prev, includeCoverPage: e.target.checked }))}
                  style={{ marginTop: '0.25rem' }}
                />
                <span>
                  <strong style={{ display: 'block' }}>{ui.toggleCoverLabel}</strong>
                  <span className="meta">{ui.toggleCoverHint}</span>
                </span>
              </label>

              <label className="row" style={{ alignItems: 'flex-start', gap: '0.6rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={options.addPageNumbers}
                  onChange={(e) => setOptions((prev) => ({ ...prev, addPageNumbers: e.target.checked }))}
                  style={{ marginTop: '0.25rem' }}
                />
                <span>
                  <strong style={{ display: 'block' }}>{ui.togglePageNumbersLabel}</strong>
                  <span className="meta">{ui.togglePageNumbersHint}</span>
                </span>
              </label>

              <label className="row" style={{ alignItems: 'flex-start', gap: '0.6rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={options.duplexPadding}
                  onChange={(e) => setOptions((prev) => ({ ...prev, duplexPadding: e.target.checked }))}
                  style={{ marginTop: '0.25rem' }}
                />
                <span>
                  <strong style={{ display: 'block' }}>{ui.toggleDuplexLabel}</strong>
                  <span className="meta">{ui.toggleDuplexHint}</span>
                </span>
              </label>

              <label className="row" style={{ alignItems: 'flex-start', gap: '0.6rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={options.stampStatementLabel}
                  onChange={(e) => setOptions((prev) => ({ ...prev, stampStatementLabel: e.target.checked }))}
                  style={{ marginTop: '0.25rem' }}
                />
                <span>
                  <strong style={{ display: 'block' }}>{ui.toggleStampLabel}</strong>
                  <span className="meta">{ui.toggleStampHint}</span>
                </span>
              </label>
            </div>

            {options.addPageNumbers && (
              <div className="pair">
                <label className="stack" style={{ gap: '0.25rem' }}>
                  <span>{ui.headerTextLabel}</span>
                  <input
                    type="text"
                    value={options.headerText}
                    placeholder={ui.headerTextPlaceholder}
                    onChange={(e) => setOptions((prev) => ({ ...prev, headerText: e.target.value }))}
                  />
                </label>
                <label className="stack" style={{ gap: '0.25rem' }}>
                  <span>{ui.footerPrefixLabel}</span>
                  <input
                    type="text"
                    value={options.footerPrefix}
                    placeholder={ui.footerPrefixPlaceholder}
                    maxLength={24}
                    onChange={(e) => setOptions((prev) => ({ ...prev, footerPrefix: e.target.value }))}
                  />
                </label>
              </div>
            )}
          </section>
        </div>

        {/* Right column: Preview, stats, visual map, download */}
        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <span className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
              <IconFileDownload size={20} aria-hidden="true" />
              <strong>{ui.previewSectionTitle}</strong>
            </span>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="row"
              style={{
                gap: '0.5rem',
                alignItems: 'flex-start',
                padding: '0.7rem 0.85rem',
                borderRadius: '8px',
                background: 'rgba(220, 38, 38, 0.1)',
                color: '#991b1b',
              }}
            >
              <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{errorMessage}</span>
            </div>
          )}

          {statusMessage && (
            <div
              aria-live="polite"
              className="row"
              style={{
                gap: '0.5rem',
                alignItems: 'flex-start',
                padding: '0.7rem 0.85rem',
                borderRadius: '8px',
                background: 'rgba(15, 118, 110, 0.1)',
                color: '#0f766e',
              }}
            >
              <IconCircleCheck size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{statusMessage}</span>
            </div>
          )}

          {plan.statementCount === 0 ? (
            <div
              className="stack"
              style={{
                alignItems: 'center',
                textAlign: 'center',
                padding: '2.25rem 1rem',
                border: '1px dashed var(--line, #cbd5e1)',
                borderRadius: '10px',
              }}
            >
              <IconFileTypePdf size={36} aria-hidden="true" style={{ opacity: 0.45 }} />
              <strong>{ui.emptyTitle}</strong>
              <p className="meta" style={{ maxWidth: '42ch', margin: 0 }}>
                {ui.emptyDescription}
              </p>
              <button
                type="button"
                className="btn primary"
                disabled={isBusy}
                onClick={() => void handleLoadSamples()}
              >
                <IconSparkles size={18} aria-hidden="true" />
                {busyMode === 'samples' ? ui.generatingSamples : ui.loadSamplesBtn}
              </button>
            </div>
          ) : (
            <div className="stack">
              {/* Summary stats */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                  gap: '0.65rem',
                }}
              >
                <div className="stat">
                  <span className="meta">{ui.statStatements}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, plan.statementCount)}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statSourcePages}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, plan.totalSourcePages)}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statBlankPages}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, plan.totalBlankPages)}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statTotalPages}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, plan.totalOutputPages)}
                  </strong>
                </div>
              </div>

              {plan.dateRangeLabel && (
                <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
                  <IconCalendar size={16} aria-hidden="true" />
                  <span className="meta">{ui.statDateSpan}:</span>
                  <strong style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>{plan.dateRangeLabel}</strong>
                </div>
              )}

              {/* Audit alerts */}
              {plan.missingMonths.length > 0 && (
                <div
                  role="alert"
                  className="row"
                  style={{
                    gap: '0.5rem',
                    alignItems: 'flex-start',
                    padding: '0.65rem 0.75rem',
                    borderRadius: '8px',
                    background: 'rgba(217, 119, 6, 0.12)',
                  }}
                >
                  <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ display: 'block' }}>
                      {formatTemplate(ui.missingMonthsTitle, { count: plan.missingMonths.length })}
                    </strong>
                    <span>
                      {formatTemplate(ui.missingMonthsBody, {
                        months: plan.missingMonths.map((g) => g.isoMonth).join(', '),
                      })}
                    </span>
                  </div>
                </div>
              )}

              {plan.undatedCount > 0 && (
                <div
                  className="row"
                  style={{
                    gap: '0.5rem',
                    alignItems: 'flex-start',
                    padding: '0.65rem 0.75rem',
                    borderRadius: '8px',
                    background: 'rgba(59, 130, 246, 0.1)',
                  }}
                >
                  <IconInfoCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{formatTemplate(ui.undatedNotice, { count: plan.undatedCount })}</span>
                </div>
              )}

              {/* Visual Packet Layout Map */}
              <div className="stack" style={{ gap: '0.45rem' }}>
                <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <strong>{ui.packetMapTitle}</strong>
                  <div className="row meta" style={{ gap: '0.75rem', flexWrap: 'wrap' }}>
                    {options.includeCoverPage && (
                      <span className="row" style={{ alignItems: 'center', gap: '0.3rem' }}>
                        <span
                          aria-hidden="true"
                          style={{
                            width: '10px',
                            height: '10px',
                            borderRadius: '2px',
                            background: COVER_COLOR,
                            display: 'inline-block',
                          }}
                        />
                        {ui.legendCover}
                      </span>
                    )}
                    <span className="row" style={{ alignItems: 'center', gap: '0.3rem' }}>
                      <span
                        aria-hidden="true"
                        style={{
                          width: '10px',
                          height: '10px',
                          borderRadius: '2px',
                          background: SEGMENT_COLORS[0],
                          display: 'inline-block',
                        }}
                      />
                      {ui.legendStatement}
                    </span>
                    {plan.totalBlankPages > 0 && (
                      <span className="row" style={{ alignItems: 'center', gap: '0.3rem' }}>
                        <span
                          aria-hidden="true"
                          style={{
                            width: '10px',
                            height: '10px',
                            borderRadius: '2px',
                            border: `1.5px dashed ${BLANK_COLOR}`,
                            display: 'inline-block',
                          }}
                        />
                        {ui.legendBlank}
                      </span>
                    )}
                  </div>
                </div>

                <PacketTimelineSvg
                  coverPageNumber={plan.coverPageNumber}
                  coverPaddingPage={plan.coverPaddingPage}
                  entries={plan.entries}
                  totalPages={plan.totalOutputPages}
                  ariaLabel={formatTemplate(ui.packetMapAria, {
                    total: plan.totalOutputPages,
                    statements: plan.statementCount,
                    blanks: plan.totalBlankPages,
                  })}
                  ui={ui}
                />
              </div>

              {/* Output filename preview */}
              <div className="stack" style={{ gap: '0.25rem' }}>
                <span className="meta">{ui.outputFilenameLabel}</span>
                <code className="output" dir="ltr" style={{ display: 'block', wordBreak: 'break-all' }}>
                  {outputFilename}
                </code>
              </div>

              {exceedsPageLimit && (
                <div role="alert" style={{ color: '#991b1b', fontSize: '0.9rem' }}>
                  {formatTemplate(ui.errorTooManyPages, { max: MAX_TOTAL_PACKET_PAGES })}
                </div>
              )}

              {/* Primary actions */}
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={isBusy || exceedsPageLimit}
                  onClick={() => void handleBuildPacket()}
                >
                  <IconFileDownload size={18} aria-hidden="true" />
                  {busyMode === 'building'
                    ? formatTemplate(ui.buildingProgress, { done: progress.done, total: progress.total })
                    : ui.buildPacketBtn}
                </button>
                <Copy text={tocSummaryText} common={common}>
                  {ui.copyTocLabel}
                </Copy>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Statement Order & Editable Table */}
      {plan.statementCount > 0 && (
        <section className="panel stack">
          <div
            className="row"
            style={{
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.75rem',
            }}
          >
            <strong>{ui.sortSectionTitle}</strong>
            <div className="actions" role="group" aria-label={ui.sortLabel} style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className={sortDirection === 'oldest-first' ? 'btn primary' : 'btn'}
                aria-pressed={sortDirection === 'oldest-first'}
                onClick={() => handleSortChange('oldest-first')}
              >
                {ui.sortOldestBtn}
              </button>
              <button
                type="button"
                className={sortDirection === 'newest-first' ? 'btn primary' : 'btn'}
                aria-pressed={sortDirection === 'newest-first'}
                onClick={() => handleSortChange('newest-first')}
              >
                {ui.sortNewestBtn}
              </button>
              <button
                type="button"
                className={sortDirection === 'manual' ? 'btn primary' : 'btn'}
                aria-pressed={sortDirection === 'manual'}
                onClick={() => handleSortChange('manual')}
              >
                {ui.sortManualBtn}
              </button>
            </div>
          </div>

          <p className="meta" style={{ margin: 0 }}>
            {ui.sortTip}
          </p>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colOrder}</th>
                  <th>{ui.colFile}</th>
                  <th>{ui.colPeriod}</th>
                  <th>{ui.colPages}</th>
                  <th>{ui.colPacketRange}</th>
                  <th>{ui.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {plan.coverPageNumber !== null && (
                  <tr style={{ background: 'rgba(15, 41, 74, 0.05)' }}>
                    <td>—</td>
                    <td>
                      <strong>{ui.coverRowTitle}</strong>
                    </td>
                    <td>—</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatTemplate(ui.pageCountShort, { count: 1 })}
                    </td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatTemplate(ui.pageBadgeSingle, { page: plan.coverPageNumber })}
                    </td>
                    <td>—</td>
                  </tr>
                )}

                {plan.coverPaddingPage !== null && (
                  <tr style={{ opacity: 0.72 }}>
                    <td>—</td>
                    <td>
                      <em>{ui.duplexBlankRow}</em>
                    </td>
                    <td>—</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatTemplate(ui.pageCountShort, { count: 1 })}
                    </td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatTemplate(ui.pageBadgeSingle, { page: plan.coverPaddingPage })}
                    </td>
                    <td>—</td>
                  </tr>
                )}

                {plan.entries.map((entry, idx) => {
                  const source = itemById.get(entry.id);
                  if (!source) return null;
                  const effective = resolveEffectiveDate(
                    source.filename,
                    source.dateOverride,
                    source.detectedDate,
                  );
                  const hasManualOverride = source.dateOverride.trim().length > 0;
                  const invalidOverride = invalidDateIds.has(entry.id);
                  const badgeText = invalidOverride
                    ? ui.dateBadgeMissing
                    : hasManualOverride
                      ? ui.dateBadgeManual
                      : effective
                        ? ui.dateBadgeAuto
                        : ui.dateBadgeMissing;

                  return (
                    <Fragment key={entry.id}>
                      <tr>
                        <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                          <strong>{entry.order}</strong>
                        </td>
                        <td style={{ minWidth: '210px' }}>
                          <div className="stack" style={{ gap: '0.3rem' }}>
                            <span className="meta" dir="ltr" style={{ wordBreak: 'break-all' }}>
                              {source.filename} · {formatFileSize(source.sizeBytes, locale.code, sizeUnits)}
                            </span>
                            <input
                              type="text"
                              value={source.labelOverride}
                              placeholder={ui.labelPlaceholder}
                              aria-label={`${ui.labelPlaceholder} — ${source.filename}`}
                              onChange={(e) => handleUpdateItem(entry.id, { labelOverride: e.target.value })}
                            />
                          </div>
                        </td>
                        <td style={{ minWidth: '165px' }}>
                          <div className="stack" style={{ gap: '0.3rem' }}>
                            <input
                              type="text"
                              dir="ltr"
                              value={source.dateOverride}
                              placeholder={effective ? effective.label : ui.datePlaceholder}
                              aria-label={`${ui.colPeriod} — ${source.filename}`}
                              onChange={(e) => handleUpdateItem(entry.id, { dateOverride: e.target.value })}
                            />
                            <span className="meta">
                              {badgeText}
                              {effective ? ` · ${effective.label}` : ''}
                            </span>
                            {invalidOverride && (
                              <span role="alert" style={{ color: '#991b1b', fontSize: '0.8rem' }}>
                                {ui.dateOverrideInvalid}
                              </span>
                            )}
                          </div>
                        </td>
                        <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatTemplate(ui.pageCountShort, { count: entry.sourcePages })}
                        </td>
                        <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                          <strong>
                            {entry.startPage === entry.endPage
                              ? formatTemplate(ui.pageBadgeSingle, { page: entry.startPage })
                              : formatTemplate(ui.pageBadgeRange, {
                                  range: formatPageRange(entry.startPage, entry.endPage),
                                })}
                          </strong>
                        </td>
                        <td>
                          <div className="actions" style={{ gap: '0.35rem', flexWrap: 'nowrap' }}>
                            <button
                              type="button"
                              className="btn"
                              disabled={idx === 0 || isBusy}
                              aria-label={formatTemplate(ui.moveUpAria, { name: source.filename })}
                              onClick={() => handleMove(idx, -1)}
                            >
                              <IconArrowUp size={16} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="btn"
                              disabled={idx === plan.entries.length - 1 || isBusy}
                              aria-label={formatTemplate(ui.moveDownAria, { name: source.filename })}
                              onClick={() => handleMove(idx, 1)}
                            >
                              <IconArrowDown size={16} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="btn"
                              disabled={isBusy}
                              aria-label={formatTemplate(ui.removeAria, { name: source.filename })}
                              onClick={() => handleRemove(entry.id)}
                            >
                              <IconTrash size={16} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {entry.hasBlankPaddingAfter && entry.paddingPage !== null && (
                        <tr style={{ opacity: 0.72 }}>
                          <td>—</td>
                          <td>
                            <em>{ui.duplexBlankRow}</em>
                          </td>
                          <td>—</td>
                          <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {formatTemplate(ui.pageCountShort, { count: 1 })}
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {formatTemplate(ui.pageBadgeSingle, { page: entry.paddingPage })}
                          </td>
                          <td>—</td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
