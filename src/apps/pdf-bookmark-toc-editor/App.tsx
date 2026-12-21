import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowDown,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUp,
  IconBookmark,
  IconCheck,
  IconCopy,
  IconDownload,
  IconFileDownload,
  IconFileTypePdf,
  IconInfoCircle,
  IconListDetails,
  IconPlus,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  addOutlineItem,
  applyPageOffset,
  buildDefaultOutputFilename,
  buildTocLayout,
  canIndentItem,
  canOutdentItem,
  computeSizeDelta,
  createOutlineItem,
  DEFAULT_DEMO_FILENAME,
  DEFAULT_DEMO_PAGE_COUNT,
  detectNonWinAnsiChars,
  duplicateOutlineItem,
  exportOutlineJson,
  importOutlineJson,
  indentOutlineItem,
  isLargePdfFile,
  LEVEL_COLORS,
  MAX_OUTLINE_ITEMS,
  moveOutlineItem,
  normalizeOutlineLevels,
  outdentOutlineItem,
  parseBulkOutline,
  removeOutlineItem,
  SAMPLE_OUTLINE_ITEMS,
  sanitizeOutputFilename,
  serializeOutlineToMarkdown,
  serializeOutlineToText,
  summarizeOutline,
  updateOutlineItem,
  type OutlineItem,
} from './outline';
import {
  exportBookmarkedPdf,
  generateDemoHandbookPdf,
  inspectPdfOutline,
  PdfProcessingError,
} from './pdf';

type EditorTab = 'tree' | 'bulk' | 'toc' | 'map';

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

function triggerTextDownload(text: string, filename: string, mimeType: string) {
  const blob = new Blob([text], { type: `${mimeType};charset=utf-8` });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function mapPdfError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof PdfProcessingError) {
    if (err.code === 'encrypted') return ui.errorEncrypted;
    if (err.code === 'corrupt') return ui.errorCorrupt;
  }
  return ui.errorPdfFailed;
}

function cloneSampleItems(): OutlineItem[] {
  return SAMPLE_OUTLINE_ITEMS.map((item) => ({ ...item }));
}

function OutlineHierarchySvg({
  items,
  pageCount,
  pageOffset,
  ariaLabel,
  pageAxisLabel,
  legendLevelTemplate,
}: {
  items: readonly OutlineItem[];
  pageCount: number;
  pageOffset: number;
  ariaLabel: string;
  pageAxisLabel: string;
  legendLevelTemplate: string;
}) {
  const visible: OutlineItem[] = items.slice(0, 48);
  const maxPages = Math.max(1, pageCount + pageOffset);
  const width = 640;
  const labelColW = 248;
  const chartLeft = labelColW + 18;
  const chartRight = width - 22;
  const chartW = chartRight - chartLeft;
  const topPad = 36;
  const rowH = 22;
  const bottomPad = 42;
  const height = Math.max(160, topPad + visible.length * rowH + bottomPad);

  const pageToX = (page: number): number => {
    const clamped = Math.max(1, Math.min(maxPages, page + pageOffset));
    if (maxPages <= 1) return chartLeft + chartW / 2;
    return chartLeft + ((clamped - 1) / (maxPages - 1)) * chartW;
  };

  const ticks: number[] = [];
  if (maxPages <= 12) {
    for (let p = 1; p <= maxPages; p += 1) ticks.push(p);
  } else {
    const step = Math.ceil(maxPages / 8);
    for (let p = 1; p <= maxPages; p += step) ticks.push(p);
    if (ticks[ticks.length - 1] !== maxPages) ticks.push(maxPages);
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        role="img"
        aria-label={ariaLabel}
        style={{
          display: 'block',
          minWidth: 320,
          maxWidth: '100%',
          height: 'auto',
          direction: 'ltr',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <rect x={0} y={0} width={width} height={height} rx={10} fill="var(--bg, #f8fafc)" />

        {/* Vertical page gridlines */}
        {ticks.map((tick) => {
          const tx = maxPages <= 1 ? chartLeft + chartW / 2 : chartLeft + ((tick - 1) / (maxPages - 1)) * chartW;
          return (
            <g key={tick}>
              <line
                x1={tx}
                y1={topPad - 8}
                x2={tx}
                y2={height - bottomPad + 4}
                stroke="var(--line, #cbd5e1)"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <text
                x={tx}
                y={topPad - 14}
                textAnchor="middle"
                fontSize={10}
                fill="var(--muted, #64748b)"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Axis caption */}
        <text
          x={chartLeft + chartW / 2}
          y={height - bottomPad + 22}
          textAnchor="middle"
          fontSize={10.5}
          fontWeight={600}
          fill="var(--muted, #64748b)"
        >
          {pageAxisLabel}
        </text>

        {/* Legend */}
        {[0, 1, 2, 3].map((lvl) => {
          const lx = 14 + lvl * 72;
          return (
            <g key={lvl}>
              <circle cx={lx} cy={height - 12} r={4} fill={LEVEL_COLORS[lvl]} />
              <text x={lx + 8} y={height - 9} fontSize={9.5} fill="var(--muted, #64748b)">
                {formatTemplate(legendLevelTemplate, { level: lvl })}
              </text>
            </g>
          );
        })}

        {/* Rows */}
        {visible.map((item, idx) => {
          const cy = topPad + idx * rowH + rowH / 2;
          const dotX = pageToX(item.page);
          const color = LEVEL_COLORS[Math.max(0, Math.min(3, item.level))];
          const indentPx = 12 + item.level * 16;
          const maxChars = Math.max(10, Math.floor((labelColW - indentPx) / 6.1));
          const displayTitle =
            item.title.length > maxChars ? `${item.title.slice(0, maxChars - 1)}…` : item.title || '—';
          const shiftedPage = Math.max(1, Math.min(maxPages, item.page + pageOffset));

          return (
            <g key={item.id}>
              {idx % 2 === 0 && (
                <rect
                  x={6}
                  y={cy - rowH / 2}
                  width={width - 12}
                  height={rowH}
                  rx={4}
                  fill="var(--panel, #ffffff)"
                  opacity={0.7}
                />
              )}
              {item.level > 0 && (
                <line
                  x1={indentPx - 9}
                  y1={cy - rowH / 2}
                  x2={indentPx - 9}
                  y2={cy}
                  stroke={color}
                  strokeWidth={1.2}
                  opacity={0.5}
                />
              )}
              {item.level > 0 && (
                <line
                  x1={indentPx - 9}
                  y1={cy}
                  x2={indentPx - 2}
                  y2={cy}
                  stroke={color}
                  strokeWidth={1.2}
                  opacity={0.5}
                />
              )}
              <circle cx={indentPx + 2} cy={cy} r={3} fill={color} />
              <text
                x={indentPx + 10}
                y={cy + 3.5}
                fontSize={item.level === 0 ? 11 : 10}
                fontWeight={item.level === 0 ? 600 : 400}
                fill="var(--ink, #0f172a)"
              >
                {displayTitle}
              </text>
              <line
                x1={chartLeft}
                y1={cy}
                x2={dotX}
                y2={cy}
                stroke={color}
                strokeWidth={2}
                opacity={0.28}
              />
              <circle cx={dotX} cy={cy} r={item.level === 0 ? 5.5 : 4.2} fill={color} />
              <text
                x={Math.min(width - 10, dotX + 8)}
                y={cy + 3}
                fontSize={9}
                fill="var(--muted, #64748b)"
              >
                {shiftedPage}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const locale = getLocale(lang);
  const localeCode = locale.code;
  const dir = locale.dir;

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const nextIdRef = useRef<number>(100);

  const allocateId = (prefix = 'bm'): string => {
    nextIdRef.current += 1;
    return `${prefix}-${nextIdRef.current}`;
  };

  // Document state
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [filename, setFilename] = useState<string>('');
  const [pageCount, setPageCount] = useState<number>(DEFAULT_DEMO_PAGE_COUNT);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isReading, setIsReading] = useState<boolean>(false);
  const [isGeneratingDemo, setIsGeneratingDemo] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Outline state
  const [items, setItems] = useState<OutlineItem[]>(() => cloneSampleItems());
  const [activeTab, setActiveTab] = useState<EditorTab>('tree');
  const [bulkText, setBulkText] = useState<string>(() => serializeOutlineToText(SAMPLE_OUTLINE_ITEMS));

  // Export options
  const [prependTocPage, setPrependTocPage] = useState<boolean>(true);
  const [tocHeading, setTocHeading] = useState<string>(() => ui.tocHeadingDefault);
  const [openSidebarOnLoad, setOpenSidebarOnLoad] = useState<boolean>(true);
  const [docTitle, setDocTitle] = useState<string>('');
  const [outputFilename, setOutputFilename] = useState<string>(() =>
    buildDefaultOutputFilename(DEFAULT_DEMO_FILENAME),
  );

  // Feedback & metrics
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [lastExportSizes, setLastExportSizes] = useState<{ before: number; after: number } | null>(
    null,
  );
  const [lastTocOverflow, setLastTocOverflow] = useState<number>(0);

  const isSampleMode = pdfBytes === null;
  const pageOffset = prependTocPage ? 1 : 0;

  const summary = useMemo(() => summarizeOutline(items, pageCount), [items, pageCount]);
  const tocEntries = useMemo(
    () => buildTocLayout(items, pageCount, prependTocPage),
    [items, pageCount, prependTocPage],
  );
  const serializedOutline = useMemo(() => serializeOutlineToText(items), [items]);

  const unicodeTitleCount = useMemo(() => {
    const offending: OutlineItem[] = items.filter((entry) => detectNonWinAnsiChars(entry.title));
    return offending.length;
  }, [items]);

  const sizeUnits = useMemo(
    () => ({ b: ui.unitBytes, kb: ui.unitKb, mb: ui.unitMb }),
    [ui.unitBytes, ui.unitKb, ui.unitMb],
  );

  const finalPageCount = pageCount + pageOffset;
  const effectiveOutputName = sanitizeOutputFilename(outputFilename);
  const sizeDelta = lastExportSizes
    ? computeSizeDelta(lastExportSizes.before, lastExportSizes.after)
    : null;

  const isLargeFile = pdfBytes ? isLargePdfFile(pdfBytes.byteLength) : false;

  const loadPdfFromBytes = async (rawBytes: Uint8Array, incomingName: string, isDemo: boolean) => {
    setIsReading(true);
    setErrorMsg('');
    setStatusMsg('');
    setLastExportSizes(null);
    setLastTocOverflow(0);

    try {
      const inspection = await inspectPdfOutline(rawBytes);
      setPdfBytes(rawBytes);
      setFilename(incomingName);
      setPageCount(Math.max(1, inspection.pageCount));
      setOutputFilename(buildDefaultOutputFilename(incomingName));
      setDocTitle(inspection.title ?? '');

      if (isDemo) {
        setItems(cloneSampleItems());
        setBulkText(serializeOutlineToText(SAMPLE_OUTLINE_ITEMS));
        setStatusMsg(formatTemplate(ui.demoLoadedStatus, { filename: incomingName }));
      } else if (inspection.hasExistingBookmarks) {
        setItems(inspection.existingBookmarks);
        setBulkText(serializeOutlineToText(inspection.existingBookmarks));
        setStatusMsg(
          formatTemplate(ui.existingLoadedStatus, {
            filename: incomingName,
            pages: inspection.pageCount,
            count: inspection.existingBookmarks.length,
          }),
        );
      } else {
        setItems([]);
        setBulkText('');
        setStatusMsg(
          formatTemplate(ui.existingNoneStatus, {
            filename: incomingName,
            pages: inspection.pageCount,
          }),
        );
      }
    } catch (err) {
      setErrorMsg(mapPdfError(err, ui));
    } finally {
      setIsReading(false);
    }
  };

  const handleFileObject = async (file: File) => {
    if (!isLikelyPdfFile(file)) {
      setErrorMsg(ui.errorNotPdf);
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      await loadPdfFromBytes(new Uint8Array(buffer), file.name, false);
    } catch {
      setErrorMsg(ui.errorCorrupt);
    }
  };

  const handlePdfInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      await handleFileObject(file);
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await handleFileObject(file);
    }
  };

  const handleLoadDemo = async () => {
    setIsGeneratingDemo(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const demo = await generateDemoHandbookPdf();
      await loadPdfFromBytes(demo.bytes, demo.filename, true);
    } catch (err) {
      setErrorMsg(mapPdfError(err, ui));
    } finally {
      setIsGeneratingDemo(false);
    }
  };

  const handleRemoveFile = () => {
    setPdfBytes(null);
    setFilename('');
    setPageCount(DEFAULT_DEMO_PAGE_COUNT);
    setDocTitle('');
    setOutputFilename(buildDefaultOutputFilename(DEFAULT_DEMO_FILENAME));
    setItems(cloneSampleItems());
    setBulkText(serializeOutlineToText(SAMPLE_OUTLINE_ITEMS));
    setLastExportSizes(null);
    setLastTocOverflow(0);
    setErrorMsg('');
    setStatusMsg('');
  };

  const handleAddBookmark = (afterId?: string) => {
    if (items.length >= MAX_OUTLINE_ITEMS) {
      setErrorMsg(formatTemplate(ui.warningMaxItems, { max: MAX_OUTLINE_ITEMS }));
      return;
    }
    setErrorMsg('');
    const anchor = afterId ? items.find((item) => item.id === afterId) : items[items.length - 1];
    const nextPage = anchor ? anchor.page : 1;
    const nextLevel = anchor ? anchor.level : 0;
    const newItem = createOutlineItem(
      {
        id: allocateId('bm'),
        title: ui.newBookmarkDefault,
        page: nextPage,
        level: nextLevel,
        open: true,
      },
      pageCount,
    );
    setItems((prev) => addOutlineItem(prev, newItem, afterId));
  };

  const handleShiftAllPages = (delta: number) => {
    setItems((prev) => applyPageOffset(prev, delta, pageCount));
    const formattedDelta = delta > 0 ? `+${delta}` : String(delta);
    setStatusMsg(formatTemplate(ui.shiftAppliedStatus, { delta: formattedDelta }));
    setErrorMsg('');
  };

  const handleApplyBulk = (mode: 'replace' | 'append') => {
    const parsed = parseBulkOutline(bulkText, pageCount, `bulk-${nextIdRef.current}`);
    nextIdRef.current += parsed.items.length + 1;
    if (parsed.items.length === 0) {
      setErrorMsg(ui.bulkNothingParsed);
      return;
    }
    setErrorMsg('');
    if (mode === 'replace') {
      setItems(parsed.items);
    } else {
      setItems((prev) =>
        normalizeOutlineLevels([...prev, ...parsed.items].slice(0, MAX_OUTLINE_ITEMS)),
      );
    }
    if (parsed.skippedLines > 0 || parsed.clampedPages > 0) {
      setStatusMsg(
        formatTemplate(ui.bulkAppliedWithNotes, {
          count: parsed.items.length,
          skipped: parsed.skippedLines,
          clamped: parsed.clampedPages,
        }),
      );
    } else {
      setStatusMsg(formatTemplate(ui.bulkAppliedStatus, { count: parsed.items.length }));
    }
    setActiveTab('tree');
  };

  const handleImportJsonChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = await file.text();
      const result = importOutlineJson(raw, pageCount, `imp-${nextIdRef.current}`);
      if (!result.ok) {
        if (result.error === 'invalidJson') setErrorMsg(ui.importJsonErrorInvalid);
        else if (result.error === 'empty') setErrorMsg(ui.importJsonErrorEmpty);
        else setErrorMsg(ui.importJsonErrorShape);
        return;
      }
      nextIdRef.current += result.items.length + 1;
      setItems(result.items);
      setBulkText(serializeOutlineToText(result.items));
      if (result.docTitle) setDocTitle(result.docTitle);
      setErrorMsg('');
      setStatusMsg(formatTemplate(ui.importJsonSuccess, { count: result.items.length }));
      setActiveTab('tree');
    } catch {
      setErrorMsg(ui.importJsonErrorInvalid);
    }
  };

  const handleExportJson = () => {
    const json = exportOutlineJson(items, docTitle || filename || undefined);
    const base = (filename || DEFAULT_DEMO_FILENAME).replace(/\.pdf$/i, '');
    triggerTextDownload(json, `${base}-outline.json`, 'application/json');
  };

  const handleExportPdf = async () => {
    if (!pdfBytes) return;
    setIsExporting(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const result = await exportBookmarkedPdf(pdfBytes, items, {
        prependTocPage,
        tocHeading: tocHeading.trim() || ui.tocHeadingDefault,
        openSidebarOnLoad,
        docTitle: docTitle.trim() || undefined,
      });
      setLastExportSizes({ before: result.beforeBytes, after: result.afterBytes });
      setLastTocOverflow(result.tocOverflowCount);
      triggerBlobDownload(result.bytes, effectiveOutputName, 'application/pdf');
      if (result.prependedToc) {
        setStatusMsg(
          formatTemplate(ui.exportSuccessToc, {
            filename: effectiveOutputName,
            bookmarks: result.bookmarkCount,
            pages: result.finalPageCount,
          }),
        );
      } else {
        setStatusMsg(
          formatTemplate(ui.exportSuccess, {
            filename: effectiveOutputName,
            bookmarks: result.bookmarkCount,
            pages: result.finalPageCount,
          }),
        );
      }
    } catch (err) {
      setErrorMsg(mapPdfError(err, ui));
    } finally {
      setIsExporting(false);
    }
  };

  const extraTocCount = Math.max(0, tocEntries.length - 38);

  return (
    <div className="split" dir={dir}>
      {/* LEFT COLUMN: Source PDF, Export Options, Import/Export */}
      <div className="stack">
        {/* Source PDF Panel */}
        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', gap: 8 }}>
            <IconFileTypePdf size={20} aria-hidden="true" />
            <strong>{ui.sourceSectionTitle}</strong>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            style={{
              border: `1.5px dashed ${isDragging ? 'var(--accent, #0284c7)' : 'var(--line, #cbd5e1)'}`,
              borderRadius: 12,
              padding: 16,
              background: isDragging ? 'var(--accent-soft, rgba(2,132,199,0.08))' : 'var(--bg, #f8fafc)',
              display: 'grid',
              gap: 10,
            }}
          >
            <div style={{ display: 'grid', gap: 4 }}>
              <strong>{ui.uploadLabel}</strong>
              <span className="meta">{ui.dropHint}</span>
            </div>

            <div className="actions">
              <input
                ref={pdfInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={handlePdfInputChange}
                style={{ display: 'none' }}
              />
              <button
                type="button"
                className="btn primary"
                disabled={isReading || isGeneratingDemo}
                onClick={handleLoadDemo}
              >
                <IconSparkles size={17} aria-hidden="true" />
                {isGeneratingDemo ? ui.generatingDemo : ui.loadDemoBtn}
              </button>
              <button
                type="button"
                className="btn"
                disabled={isReading || isGeneratingDemo}
                onClick={() => pdfInputRef.current?.click()}
              >
                <IconUpload size={17} aria-hidden="true" />
                {isReading ? ui.readingPdf : ui.chooseFile}
              </button>
            </div>
          </div>

          {isSampleMode ? (
            <div
              className="row"
              style={{
                alignItems: 'flex-start',
                gap: 8,
                padding: '10px 12px',
                borderRadius: 10,
                background: 'var(--bg, #f1f5f9)',
                border: '1px solid var(--line, #e2e8f0)',
              }}
            >
              <IconInfoCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ display: 'grid', gap: 2 }}>
                <strong style={{ fontSize: '0.9rem' }}>{ui.sampleDocLabel}</strong>
                <span className="meta">{ui.sampleModeBanner}</span>
              </div>
            </div>
          ) : (
            <div
              className="row"
              style={{
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '10px 12px',
                borderRadius: 10,
                background: 'var(--bg, #f1f5f9)',
                border: '1px solid var(--line, #e2e8f0)',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'grid', gap: 2, minWidth: 0 }}>
                <strong
                  style={{
                    fontSize: '0.92rem',
                    overflowWrap: 'anywhere',
                    direction: 'ltr',
                    textAlign: 'start',
                  }}
                >
                  {filename}
                </strong>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatFileSize(pdfBytes.byteLength, localeCode, sizeUnits)} ·{' '}
                  {formatTemplate(ui.fileMetaPages, { count: formatNumber(lang, pageCount) })} ·{' '}
                  {formatTemplate(ui.fileMetaBookmarks, { count: formatNumber(lang, items.length) })}
                </span>
              </div>
              <button type="button" className="btn" onClick={handleRemoveFile}>
                <IconTrash size={16} aria-hidden="true" />
                {ui.removeFile}
              </button>
            </div>
          )}

          {isLargeFile && (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                padding: '8px 10px',
                borderRadius: 8,
                background: 'rgba(245, 158, 11, 0.12)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                fontSize: '0.88rem',
              }}
            >
              <IconAlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{ui.largeFileWarning}</span>
            </div>
          )}
        </section>

        {/* Export & TOC Options Panel */}
        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', gap: 8 }}>
            <IconAdjustments size={20} aria-hidden="true" />
            <strong>{ui.optionsSectionTitle}</strong>
          </div>

          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={prependTocPage}
              onChange={(e) => setPrependTocPage(e.target.checked)}
              style={{ marginTop: 3 }}
            />
            <span style={{ display: 'grid', gap: 2 }}>
              <strong>{ui.prependTocLabel}</strong>
              <span className="meta">{ui.prependTocHint}</span>
            </span>
          </label>

          {prependTocPage && (
            <label style={{ display: 'grid', gap: 4 }}>
              <span className="meta">{ui.tocHeadingLabel}</span>
              <input
                type="text"
                value={tocHeading}
                placeholder={ui.tocHeadingPlaceholder}
                onChange={(e) => setTocHeading(e.target.value)}
              />
            </label>
          )}

          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={openSidebarOnLoad}
              onChange={(e) => setOpenSidebarOnLoad(e.target.checked)}
              style={{ marginTop: 3 }}
            />
            <span style={{ display: 'grid', gap: 2 }}>
              <strong>{ui.openSidebarLabel}</strong>
              <span className="meta">{ui.openSidebarHint}</span>
            </span>
          </label>

          <label style={{ display: 'grid', gap: 4 }}>
            <span className="meta">{ui.docTitleLabel}</span>
            <input
              type="text"
              value={docTitle}
              placeholder={ui.docTitlePlaceholder}
              onChange={(e) => setDocTitle(e.target.value)}
            />
          </label>

          <label style={{ display: 'grid', gap: 4 }}>
            <span className="meta">{ui.outputFilenameLabel}</span>
            <input
              type="text"
              value={outputFilename}
              placeholder={ui.outputFilenamePlaceholder}
              onChange={(e) => setOutputFilename(e.target.value)}
              style={{ direction: 'ltr', textAlign: 'start' }}
            />
            <span className="meta">
              {ui.outputFilenamePreviewLabel}:{' '}
              <code className="output" dir="ltr" style={{ fontSize: '0.82rem', padding: '1px 5px' }}>
                {effectiveOutputName}
              </code>
            </span>
          </label>

          <button
            type="button"
            className="btn primary"
            disabled={isSampleMode || isExporting || isReading}
            onClick={handleExportPdf}
          >
            <IconFileDownload size={18} aria-hidden="true" />
            {isExporting ? ui.exportingBtn : ui.exportBtn}
          </button>

          {isSampleMode && <span className="meta">{ui.exportDemoHint}</span>}

          {/* Size Comparison */}
          <div
            style={{
              borderTop: '1px solid var(--line, #e2e8f0)',
              paddingTop: 12,
              display: 'grid',
              gap: 8,
            }}
          >
            <strong style={{ fontSize: '0.9rem' }}>{ui.sizeCompareTitle}</strong>
            <div className="pair" style={{ fontVariantNumeric: 'tabular-nums' }}>
              <div>
                <div className="meta">{ui.sizeBeforeLabel}</div>
                <strong>
                  {lastExportSizes
                    ? formatFileSize(lastExportSizes.before, localeCode, sizeUnits)
                    : pdfBytes
                      ? formatFileSize(pdfBytes.byteLength, localeCode, sizeUnits)
                      : '—'}
                </strong>
              </div>
              <div>
                <div className="meta">{ui.sizeAfterLabel}</div>
                <strong>
                  {lastExportSizes
                    ? formatFileSize(lastExportSizes.after, localeCode, sizeUnits)
                    : ui.sizePendingLabel}
                </strong>
              </div>
            </div>
            {sizeDelta && (
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {sizeDelta.direction === 'same'
                  ? ui.sizeSame
                  : formatTemplate(
                      sizeDelta.direction === 'smaller' ? ui.sizeSmaller : ui.sizeLarger,
                      { pct: formatPercent(lang, sizeDelta.fraction) },
                    )}
              </span>
            )}
            <span className="meta" style={{ fontSize: '0.78rem' }}>
              {ui.pdfSidebarSpecNote}
            </span>
          </div>
        </section>

        {/* JSON & Text Import/Export Panel */}
        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', gap: 8 }}>
            <IconListDetails size={19} aria-hidden="true" />
            <strong>{ui.importExportTitle}</strong>
          </div>

          <input
            ref={jsonInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJsonChange}
            style={{ display: 'none' }}
          />
          <div className="actions">
            <button type="button" className="btn" onClick={() => jsonInputRef.current?.click()}>
              <IconUpload size={16} aria-hidden="true" />
              {ui.importJsonBtn}
            </button>
            <button
              type="button"
              className="btn"
              disabled={items.length === 0}
              onClick={handleExportJson}
            >
              <IconDownload size={16} aria-hidden="true" />
              {ui.exportJsonBtn}
            </button>
            <Copy text={serializedOutline} common={common}>
              {ui.copyTextBtn}
            </Copy>
          </div>
        </section>
      </div>

      {/* RIGHT COLUMN: Stats, Alerts, Interactive Studio */}
      <div className="stack">
        {/* KPI Summary Strip */}
        <section className="panel">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(105px, 1fr))',
              gap: 10,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <div className="stat">
              <span className="meta">{ui.statTotal}</span>
              <strong>{formatNumber(lang, summary.total)}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statChapters}</span>
              <strong>{formatNumber(lang, summary.rootCount)}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statMaxDepth}</span>
              <strong>{formatNumber(lang, summary.maxDepth)}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statCoverage}</span>
              <strong>{formatPercent(lang, summary.coverageFraction)}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statFinalPages}</span>
              <strong>{formatNumber(lang, finalPageCount)}</strong>
            </div>
          </div>
        </section>

        {/* Status / Error Alerts */}
        {errorMsg && (
          <div
            role="alert"
            className="panel"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              borderColor: 'rgba(220, 38, 38, 0.45)',
              background: 'rgba(220, 38, 38, 0.08)',
            }}
          >
            <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && !errorMsg && (
          <div
            aria-live="polite"
            className="panel"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              borderColor: 'rgba(16, 185, 129, 0.45)',
              background: 'rgba(16, 185, 129, 0.08)',
            }}
          >
            <IconCheck size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* Validation Advisories */}
        {(summary.emptyTitleCount > 0 ||
          summary.outOfRangeCount > 0 ||
          (prependTocPage && unicodeTitleCount > 0) ||
          lastTocOverflow > 0) && (
          <div className="panel stack" style={{ gap: 8 }}>
            {prependTocPage && unicodeTitleCount > 0 && (
              <div className="row" style={{ alignItems: 'flex-start', gap: 8 }}>
                <IconInfoCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 3 }} />
                <div style={{ display: 'grid', gap: 2, fontSize: '0.88rem' }}>
                  <strong>{ui.warningUnicodeTocTitle}</strong>
                  <span className="meta">
                    {formatTemplate(ui.warningUnicodeTocBody, {
                      count: formatNumber(lang, unicodeTitleCount),
                    })}
                  </span>
                </div>
              </div>
            )}
            {summary.emptyTitleCount > 0 && (
              <div className="row" style={{ alignItems: 'flex-start', gap: 8, fontSize: '0.88rem' }}>
                <IconAlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  {formatTemplate(ui.warningEmptyTitle, {
                    count: formatNumber(lang, summary.emptyTitleCount),
                  })}
                </span>
              </div>
            )}
            {summary.outOfRangeCount > 0 && (
              <div className="row" style={{ alignItems: 'flex-start', gap: 8, fontSize: '0.88rem' }}>
                <IconAlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  {formatTemplate(ui.warningOutOfRange, {
                    count: formatNumber(lang, summary.outOfRangeCount),
                    max: formatNumber(lang, pageCount),
                  })}
                </span>
              </div>
            )}
            {lastTocOverflow > 0 && (
              <div className="row" style={{ alignItems: 'flex-start', gap: 8, fontSize: '0.88rem' }}>
                <IconInfoCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  {formatTemplate(ui.warningTocOverflow, {
                    count: formatNumber(lang, lastTocOverflow),
                  })}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Main Studio Panel */}
        <section className="panel stack">
          {/* Tabs */}
          <div className="actions" role="tablist" aria-label={ui.sourceSectionTitle}>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'tree'}
              className={activeTab === 'tree' ? 'btn primary' : 'btn'}
              onClick={() => setActiveTab('tree')}
            >
              <IconBookmark size={16} aria-hidden="true" />
              {ui.modeTree}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'bulk'}
              className={activeTab === 'bulk' ? 'btn primary' : 'btn'}
              onClick={() => {
                setBulkText(serializeOutlineToText(items));
                setActiveTab('bulk');
              }}
            >
              <IconListDetails size={16} aria-hidden="true" />
              {ui.modeBulk}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'toc'}
              className={activeTab === 'toc' ? 'btn primary' : 'btn'}
              onClick={() => setActiveTab('toc')}
            >
              <IconFileTypePdf size={16} aria-hidden="true" />
              {ui.modeTocPreview}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'map'}
              className={activeTab === 'map' ? 'btn primary' : 'btn'}
              onClick={() => setActiveTab('map')}
            >
              <IconSparkles size={16} aria-hidden="true" />
              {ui.modeHierarchy}
            </button>
          </div>

          {/* TAB 1: Interactive Tree Editor */}
          {activeTab === 'tree' && (
            <div className="stack">
              <div
                className="row"
                style={{
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <div className="actions">
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => handleAddBookmark()}
                  >
                    <IconPlus size={16} aria-hidden="true" />
                    {ui.addBookmarkBtn}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setItems(cloneSampleItems());
                      setBulkText(serializeOutlineToText(SAMPLE_OUTLINE_ITEMS));
                      setErrorMsg('');
                    }}
                  >
                    <IconRefresh size={16} aria-hidden="true" />
                    {ui.resetSampleBtn}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={items.length === 0}
                    onClick={() => {
                      setItems([]);
                      setBulkText('');
                    }}
                  >
                    <IconTrash size={16} aria-hidden="true" />
                    {ui.clearAllBtn}
                  </button>
                </div>

                <div className="row" style={{ alignItems: 'center', gap: 6 }}>
                  <span className="meta">{ui.shiftOffsetLabel}:</span>
                  <button
                    type="button"
                    className="btn"
                    disabled={items.length === 0}
                    onClick={() => handleShiftAllPages(-1)}
                    style={{ paddingInline: 10 }}
                  >
                    {ui.shiftMinusBtn}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={items.length === 0}
                    onClick={() => handleShiftAllPages(1)}
                    style={{ paddingInline: 10 }}
                  >
                    {ui.shiftPlusBtn}
                  </button>
                </div>
              </div>

              {items.length === 0 ? (
                <div
                  style={{
                    padding: 20,
                    borderRadius: 10,
                    border: '1px dashed var(--line, #cbd5e1)',
                    textAlign: 'center',
                  }}
                >
                  <span className="meta">{ui.emptyTreeNotice}</span>
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 8 }}>
                  {items.map((item, idx) => {
                    const levelColor = LEVEL_COLORS[Math.max(0, Math.min(3, item.level))];
                    const indentPx = item.level * 18;
                    const allowIndent = canIndentItem(items, item.id);
                    const allowOutdent = canOutdentItem(items, item.id);
                    const shifted = Math.min(finalPageCount, item.page + pageOffset);

                    return (
                      <div
                        key={item.id}
                        style={{
                          marginInlineStart: indentPx,
                          border: '1px solid var(--line, #e2e8f0)',
                          borderInlineStart: `4px solid ${levelColor}`,
                          borderRadius: 10,
                          padding: 10,
                          background: 'var(--bg, #f8fafc)',
                          display: 'grid',
                          gap: 8,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            flexWrap: 'wrap',
                          }}
                        >
                          <span
                            style={{
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              color: '#ffffff',
                              background: levelColor,
                              padding: '2px 7px',
                              borderRadius: 999,
                              flexShrink: 0,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {formatTemplate(ui.levelBadge, { level: item.level })}
                          </span>

                          <input
                            type="text"
                            aria-label={ui.titleColumnLabel}
                            value={item.title}
                            placeholder={ui.titlePlaceholder}
                            onChange={(e) =>
                              setItems((prev) =>
                                updateOutlineItem(prev, item.id, { title: e.target.value }, pageCount),
                              )
                            }
                            style={{
                              flex: '1 1 180px',
                              minWidth: 0,
                              fontWeight: item.level === 0 ? 600 : 400,
                            }}
                          />

                          <label
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              flexShrink: 0,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            <span className="meta" style={{ fontSize: '0.8rem' }}>
                              {ui.pageLabel}
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={pageCount}
                              aria-label={formatTemplate(ui.pageAriaLabel, {
                                title: item.title || ui.newBookmarkDefault,
                              })}
                              value={item.page}
                              onChange={(e) => {
                                const parsed = Number.parseInt(e.target.value, 10);
                                if (!Number.isFinite(parsed)) return;
                                setItems((prev) =>
                                  updateOutlineItem(prev, item.id, { page: parsed }, pageCount),
                                );
                              }}
                              style={{
                                width: 64,
                                textAlign: 'center',
                                direction: 'ltr',
                                fontVariantNumeric: 'tabular-nums',
                              }}
                            />
                            {prependTocPage && (
                              <span
                                className="meta"
                                style={{
                                  fontSize: '0.76rem',
                                  direction: 'ltr',
                                  fontVariantNumeric: 'tabular-nums',
                                }}
                              >
                                → {shifted}
                              </span>
                            )}
                          </label>
                        </div>

                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 6,
                            flexWrap: 'wrap',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn"
                              disabled={!allowOutdent}
                              title={ui.actionOutdent}
                              aria-label={ui.actionOutdent}
                              onClick={() => setItems((prev) => outdentOutlineItem(prev, item.id))}
                              style={{ padding: '4px 8px' }}
                            >
                              <IconArrowLeft size={15} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="btn"
                              disabled={!allowIndent}
                              title={ui.actionIndent}
                              aria-label={ui.actionIndent}
                              onClick={() => setItems((prev) => indentOutlineItem(prev, item.id))}
                              style={{ padding: '4px 8px' }}
                            >
                              <IconArrowRight size={15} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="btn"
                              disabled={idx === 0}
                              title={ui.actionMoveUp}
                              aria-label={ui.actionMoveUp}
                              onClick={() => setItems((prev) => moveOutlineItem(prev, item.id, 'up'))}
                              style={{ padding: '4px 8px' }}
                            >
                              <IconArrowUp size={15} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="btn"
                              disabled={idx === items.length - 1}
                              title={ui.actionMoveDown}
                              aria-label={ui.actionMoveDown}
                              onClick={() => setItems((prev) => moveOutlineItem(prev, item.id, 'down'))}
                              style={{ padding: '4px 8px' }}
                            >
                              <IconArrowDown size={15} aria-hidden="true" />
                            </button>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn"
                              title={ui.actionToggleOpen}
                              aria-label={ui.actionToggleOpen}
                              onClick={() =>
                                setItems((prev) =>
                                  updateOutlineItem(
                                    prev,
                                    item.id,
                                    { open: !(item.open ?? true) },
                                    pageCount,
                                  ),
                                )
                              }
                              style={{ padding: '4px 8px', fontSize: '0.76rem' }}
                            >
                              {item.open === false ? ui.stateCollapsed : ui.stateExpanded}
                            </button>
                            <button
                              type="button"
                              className="btn"
                              title={ui.actionAddChild}
                              aria-label={ui.actionAddChild}
                              onClick={() => handleAddBookmark(item.id)}
                              style={{ padding: '4px 8px' }}
                            >
                              <IconPlus size={15} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="btn"
                              title={ui.actionDuplicate}
                              aria-label={ui.actionDuplicate}
                              onClick={() =>
                                setItems((prev) => duplicateOutlineItem(prev, item.id, allocateId('bm')))
                              }
                              style={{ padding: '4px 8px' }}
                            >
                              <IconCopy size={15} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="btn"
                              title={ui.actionDelete}
                              aria-label={ui.actionDelete}
                              onClick={() => setItems((prev) => removeOutlineItem(prev, item.id))}
                              style={{ padding: '4px 8px' }}
                            >
                              <IconTrash size={15} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Bulk Paste Editor */}
          {activeTab === 'bulk' && (
            <div className="stack">
              <div style={{ display: 'grid', gap: 4 }}>
                <strong>{ui.bulkTitle}</strong>
                <span className="meta">{ui.bulkHint}</span>
              </div>

              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setBulkText(serializeOutlineToText(items))}
                >
                  {ui.bulkLoadCurrentBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setBulkText(serializeOutlineToMarkdown(items))}
                >
                  {ui.bulkLoadMarkdownBtn}
                </button>
              </div>

              <textarea
                rows={12}
                value={bulkText}
                placeholder={ui.bulkPlaceholder}
                onChange={(e) => setBulkText(e.target.value)}
                dir="ltr"
                style={{
                  width: '100%',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                  fontSize: '0.88rem',
                  lineHeight: 1.55,
                }}
              />

              <div className="actions">
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => handleApplyBulk('replace')}
                >
                  <IconCheck size={16} aria-hidden="true" />
                  {ui.bulkApplyReplaceBtn}
                </button>
                <button type="button" className="btn" onClick={() => handleApplyBulk('append')}>
                  <IconPlus size={16} aria-hidden="true" />
                  {ui.bulkApplyAppendBtn}
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: Printable TOC Cover Page Preview */}
          {activeTab === 'toc' && (
            <div className="stack">
              <div style={{ display: 'grid', gap: 4 }}>
                <strong>{ui.tocPreviewTitle}</strong>
                <span className="meta">
                  {prependTocPage ? ui.tocPreviewSubtitleOn : ui.tocPreviewSubtitleOff}
                </span>
              </div>

              {tocEntries.length === 0 ? (
                <div
                  style={{
                    padding: 20,
                    borderRadius: 10,
                    border: '1px dashed var(--line, #cbd5e1)',
                    textAlign: 'center',
                  }}
                >
                  <span className="meta">{ui.tocPreviewEmpty}</span>
                </div>
              ) : (
                <div
                  style={{
                    background: '#ffffff',
                    color: '#0f172a',
                    border: '1px solid #cbd5e1',
                    borderTop: '6px solid #0284c7',
                    borderRadius: 10,
                    padding: '22px 20px',
                    boxShadow: '0 8px 24px rgba(15, 23, 42, 0.06)',
                    display: 'grid',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'grid', gap: 4 }}>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        letterSpacing: '0.08em',
                        color: '#0284c7',
                      }}
                    >
                      {ui.tocPreviewKicker}
                    </span>
                    <strong style={{ fontSize: '1.35rem', color: '#0f172a' }}>
                      {tocHeading.trim() || ui.tocHeadingDefault}
                    </strong>
                    <div
                      style={{
                        borderBottom: '1px dashed rgba(2, 132, 199, 0.45)',
                        paddingBottom: 6,
                      }}
                    />
                  </div>

                  <div style={{ display: 'grid', gap: 6, fontVariantNumeric: 'tabular-nums' }}>
                    {tocEntries.slice(0, 38).map((entry) => (
                      <div
                        key={entry.id}
                        style={{
                          display: 'flex',
                          alignItems: 'baseline',
                          gap: 8,
                          paddingInlineStart: entry.level * 16,
                          paddingBlock: entry.isTopLevel ? 4 : 1,
                          paddingInlineEnd: 4,
                          borderRadius: 4,
                          background: entry.isTopLevel ? '#f1f7fc' : 'transparent',
                        }}
                      >
                        <span
                          style={{
                            fontWeight: entry.isTopLevel ? 700 : 400,
                            fontSize: entry.isTopLevel ? '0.94rem' : '0.86rem',
                            color: entry.isTopLevel ? '#0f172a' : '#334155',
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {entry.title}
                        </span>
                        <span
                          aria-hidden="true"
                          style={{
                            flex: '1 1 20px',
                            borderBottom: '1.5px dotted #94a3b8',
                            transform: 'translateY(-3px)',
                          }}
                        />
                        <strong
                          style={{
                            fontSize: entry.isTopLevel ? '0.92rem' : '0.85rem',
                            color: entry.isTopLevel ? '#0284c7' : '#0f172a',
                            flexShrink: 0,
                          }}
                        >
                          {entry.displayPage}
                        </strong>
                      </div>
                    ))}
                  </div>

                  {extraTocCount > 0 && (
                    <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                      {formatTemplate(ui.tocOverflowPreviewNote, {
                        count: formatNumber(lang, extraTocCount),
                      })}
                    </span>
                  )}

                  <div
                    style={{
                      borderTop: '1px solid #e2e8f0',
                      paddingTop: 8,
                      fontSize: '0.78rem',
                      color: '#64748b',
                    }}
                  >
                    {ui.tocPreviewFooter}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: Hierarchy & Page Distribution SVG Map */}
          {activeTab === 'map' && (
            <div className="stack">
              <div style={{ display: 'grid', gap: 4 }}>
                <strong>{ui.hierarchyTitle}</strong>
                <span className="meta">{ui.hierarchyHint}</span>
              </div>

              {items.length === 0 ? (
                <div
                  style={{
                    padding: 20,
                    borderRadius: 10,
                    border: '1px dashed var(--line, #cbd5e1)',
                    textAlign: 'center',
                  }}
                >
                  <span className="meta">{ui.hierarchyEmptyNote}</span>
                </div>
              ) : (
                <>
                  <OutlineHierarchySvg
                    items={items}
                    pageCount={pageCount}
                    pageOffset={pageOffset}
                    ariaLabel={formatTemplate(ui.hierarchySvgAria, {
                      total: formatNumber(lang, items.length),
                      pages: formatNumber(lang, finalPageCount),
                    })}
                    pageAxisLabel={formatTemplate(ui.pageAxisLabel, {
                      max: formatNumber(lang, finalPageCount),
                    })}
                    legendLevelTemplate={ui.legendLevel}
                  />
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatTemplate(ui.depthSummaryLabel, {
                      l0: formatNumber(lang, summary.levelCounts[0]),
                      l1: formatNumber(lang, summary.levelCounts[1]),
                      l2: formatNumber(lang, summary.levelCounts[2]),
                      l3: formatNumber(lang, summary.levelCounts[3]),
                    })}
                  </span>
                </>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
