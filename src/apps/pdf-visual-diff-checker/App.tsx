import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsLeftRight,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconCode,
  IconColumns,
  IconDownload,
  IconEye,
  IconEyeOff,
  IconFileText,
  IconFileTypePdf,
  IconPhoto,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  PdfDiffError,
  generateSamplePdfPairBytes,
  renderPdfToPages,
  type RenderedPdfDocument,
  type RenderedPdfPage,
} from './pdfOps';
import {
  DEFAULT_THRESHOLD,
  DPI_OPTIONS,
  MAX_COMPARE_PAGES,
  MAX_PDF_BYTES,
  MAX_THRESHOLD,
  MIN_THRESHOLD,
  buildCsvReport,
  buildJsonReport,
  buildMarkdownReport,
  clamp,
  computePixelDiff,
  sanitizeReportBasename,
  summarizeBatchDiff,
  type BoundingBox,
  type DiffViewMode,
  type DpiOption,
  type PageDiffStatus,
  type PageSummaryInput,
  type PixelDiffResult,
  type RegionKind,
} from './visualDiff';

type LoadedSource = {
  fileName: string;
  bytes: Uint8Array;
  sizeBytes: number;
  isSample: boolean;
  rendered: RenderedPdfDocument;
};

type ComputedPageDiff = {
  pageNumber: number;
  pageA: RenderedPdfPage | null;
  pageB: RenderedPdfPage | null;
  diff: PixelDiffResult | null;
  heatmapDataUrl: string;
  overlayDataUrl: string;
  summary: PageSummaryInput;
};

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function isLikelyPdf(file: File): boolean {
  const mime = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  return mime === 'application/pdf' || name.endsWith('.pdf');
}

function rgbaToDataUrl(pixels: Uint8ClampedArray, width: number, height: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const imageData = new ImageData(new Uint8ClampedArray(pixels), width, height);
  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/png');
}

function triggerDownload(content: BlobPart, fileName: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = fileName;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function mapPdfError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof PdfDiffError) {
    if (err.code === 'encrypted') return ui.errorEncrypted;
    if (err.code === 'corrupt') return ui.errorCorrupt;
    if (err.code === 'empty') return ui.errorEmpty;
    if (err.code === 'tooLarge') return ui.errorTooLarge;
    if (err.code === 'renderFailed') return ui.errorRenderFailed;
  }
  return ui.errorGeneric;
}

function statusBadgeColors(status: PageDiffStatus): { bg: string; fg: string; bar: string } {
  switch (status) {
    case 'identical':
      return { bg: 'rgba(16, 185, 129, 0.14)', fg: '#047857', bar: '#10b981' };
    case 'minor':
      return { bg: 'rgba(245, 158, 11, 0.16)', fg: '#b45309', bar: '#f59e0b' };
    case 'changed':
      return { bg: 'rgba(225, 29, 72, 0.14)', fg: '#be123c', bar: '#e11d48' };
    case 'added':
      return { bg: 'rgba(29, 78, 216, 0.14)', fg: '#1d4ed8', bar: '#2563eb' };
    case 'removed':
    default:
      return { bg: 'rgba(100, 116, 139, 0.18)', fg: '#334155', bar: '#64748b' };
  }
}

function statusLabel(status: PageDiffStatus, ui: Record<string, string>): string {
  switch (status) {
    case 'identical':
      return ui.statusIdentical;
    case 'minor':
      return ui.statusMinor;
    case 'changed':
      return ui.statusChanged;
    case 'added':
      return ui.statusAdded;
    case 'removed':
    default:
      return ui.statusRemoved;
  }
}

function regionKindColor(kind: RegionKind): { stroke: string; fill: string } {
  switch (kind) {
    case 'added':
      return { stroke: '#1d4ed8', fill: 'rgba(29, 78, 216, 0.12)' };
    case 'removed':
      return { stroke: '#e11d48', fill: 'rgba(225, 29, 72, 0.12)' };
    case 'modified':
    default:
      return { stroke: '#a21caf', fill: 'rgba(192, 38, 211, 0.12)' };
  }
}

function regionKindLabel(kind: RegionKind, ui: Record<string, string>): string {
  switch (kind) {
    case 'added':
      return ui.regionAdded;
    case 'removed':
      return ui.regionRemoved;
    case 'modified':
    default:
      return ui.regionModified;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const isRtl = dir === 'rtl';

  const inputARef = useRef<HTMLInputElement | null>(null);
  const inputBRef = useRef<HTMLInputElement | null>(null);
  const onionFrameRef = useRef<HTMLDivElement | null>(null);

  const [sourceA, setSourceA] = useState<LoadedSource | null>(null);
  const [sourceB, setSourceB] = useState<LoadedSource | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<'A' | 'B' | null>(null);

  const [dpi, setDpi] = useState<DpiOption>(108);
  const [threshold, setThreshold] = useState<number>(DEFAULT_THRESHOLD);
  const [viewMode, setViewMode] = useState<DiffViewMode>('diff-heatmap');
  const [showBoxes, setShowBoxes] = useState<boolean>(true);
  const [onionSplit, setOnionSplit] = useState<number>(50);
  const [activePageNumber, setActivePageNumber] = useState<number>(1);
  const [activeRegionId, setActiveRegionId] = useState<number | null>(null);

  const [busyMessage, setBusyMessage] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [reportTab, setReportTab] = useState<'table' | 'markdown' | 'json'>('table');

  const isBusy = busyMessage.length > 0;

  const renderSlotBytes = useCallback(
    async (slot: 'A' | 'B', fileName: string, bytes: Uint8Array, isSample: boolean, targetDpi: DpiOption) => {
      const slotLabel = slot === 'A' ? ui.slotOriginalShort : ui.slotRevisedShort;
      const rendered = await renderPdfToPages(bytes, targetDpi, (cur, total) => {
        setBusyMessage(
          formatTemplate(ui.renderingProgress, {
            slot: slotLabel,
            current: cur,
            total,
          }),
        );
      });
      return {
        fileName,
        bytes,
        sizeBytes: bytes.byteLength,
        isSample,
        rendered,
      } satisfies LoadedSource;
    },
    [ui.renderingProgress, ui.slotOriginalShort, ui.slotRevisedShort],
  );

  const handleLoadFile = async (slot: 'A' | 'B', file: File) => {
    setErrorMessage('');
    setStatusMessage('');

    if (!isLikelyPdf(file)) {
      setErrorMessage(ui.errorNotPdf);
      return;
    }
    if (file.size === 0) {
      setErrorMessage(ui.errorEmpty);
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setErrorMessage(ui.errorTooLarge);
      return;
    }

    try {
      const raw = new Uint8Array(await file.arrayBuffer());
      const loaded = await renderSlotBytes(slot, file.name, raw, false, dpi);
      if (slot === 'A') {
        setSourceA(loaded);
      } else {
        setSourceB(loaded);
      }
      setActivePageNumber(1);
      setActiveRegionId(null);
      setStatusMessage(
        formatTemplate(ui.fileLoadedStatus, {
          name: file.name,
          pages: formatNumber(lang, loaded.rendered.renderedCount),
        }),
      );
      if (loaded.rendered.truncated) {
        setStatusMessage(
          formatTemplate(ui.truncatedNotice, {
            name: file.name,
            max: formatNumber(lang, MAX_COMPARE_PAGES),
            total: formatNumber(lang, loaded.rendered.pageCount),
          }),
        );
      }
    } catch (err) {
      setErrorMessage(mapPdfError(err, ui));
    } finally {
      setBusyMessage('');
    }
  };

  const handleInputChange = (slot: 'A' | 'B') => async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await handleLoadFile(slot, file);
  };

  const handleDrop = (slot: 'A' | 'B') => async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOverSlot(null);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await handleLoadFile(slot, file);
  };

  const handleLoadSamplePair = async () => {
    setErrorMessage('');
    setStatusMessage('');
    setBusyMessage(ui.generatingSample);
    try {
      const sample = await generateSamplePdfPairBytes();
      const loadedA = await renderSlotBytes('A', sample.fileAName, sample.bytesA, true, dpi);
      const loadedB = await renderSlotBytes('B', sample.fileBName, sample.bytesB, true, dpi);
      setSourceA(loadedA);
      setSourceB(loadedB);
      setActivePageNumber(1);
      setActiveRegionId(null);
      setViewMode('diff-heatmap');
      setStatusMessage(ui.sampleLoadedStatus);
    } catch (err) {
      setErrorMessage(mapPdfError(err, ui));
    } finally {
      setBusyMessage('');
    }
  };

  const handleChangeDpi = async (nextDpi: DpiOption) => {
    if (nextDpi === dpi) return;
    setDpi(nextDpi);
    if (!sourceA && !sourceB) return;

    setErrorMessage('');
    setStatusMessage('');
    try {
      if (sourceA) {
        const nextA = await renderSlotBytes('A', sourceA.fileName, sourceA.bytes, sourceA.isSample, nextDpi);
        setSourceA(nextA);
      }
      if (sourceB) {
        const nextB = await renderSlotBytes('B', sourceB.fileName, sourceB.bytes, sourceB.isSample, nextDpi);
        setSourceB(nextB);
      }
      setActiveRegionId(null);
      setStatusMessage(formatTemplate(ui.dpiUpdatedStatus, { dpi: nextDpi }));
    } catch (err) {
      setErrorMessage(mapPdfError(err, ui));
    } finally {
      setBusyMessage('');
    }
  };

  const handleClearAll = () => {
    setSourceA(null);
    setSourceB(null);
    setActivePageNumber(1);
    setActiveRegionId(null);
    setErrorMessage('');
    setStatusMessage('');
    setBusyMessage('');
  };

  const handleSwapDocs = () => {
    if (!sourceA && !sourceB) return;
    const prevA = sourceA;
    const prevB = sourceB;
    setSourceA(prevB);
    setSourceB(prevA);
    setActiveRegionId(null);
    setStatusMessage(ui.swappedStatus);
  };

  // Compute page-by-page pixel diffs whenever sourceA, sourceB, or threshold changes.
  const pageDiffs = useMemo<ComputedPageDiff[]>(() => {
    if (!sourceA || !sourceB) return [];
    const maxPages = Math.max(sourceA.rendered.renderedCount, sourceB.rendered.renderedCount);
    const items: ComputedPageDiff[] = [];

    for (let pageNumber = 1; pageNumber <= maxPages; pageNumber += 1) {
      const pageA = sourceA.rendered.pages[pageNumber - 1] ?? null;
      const pageB = sourceB.rendered.pages[pageNumber - 1] ?? null;

      if (pageA && pageB) {
        const diff = computePixelDiff(pageA, pageB, { threshold, mode: 'diff-heatmap' });
        const heatmapDataUrl = rgbaToDataUrl(diff.heatmapOutput, diff.width, diff.height);
        const overlayDataUrl = rgbaToDataUrl(diff.overlayOutput, diff.width, diff.height);
        items.push({
          pageNumber,
          pageA,
          pageB,
          diff,
          heatmapDataUrl,
          overlayDataUrl,
          summary: {
            pageNumber,
            status: diff.status,
            similarityFraction: diff.similarityFraction,
            changeFraction: diff.changeFraction,
            changedPixels: diff.changedPixels,
            totalPixels: diff.totalPixels,
            addedInkPixels: diff.addedInkPixels,
            removedInkPixels: diff.removedInkPixels,
            meanDelta: diff.meanDelta,
            widthA: pageA.width,
            heightA: pageA.height,
            widthB: pageB.width,
            heightB: pageB.height,
            regions: diff.regions,
          },
        });
      } else if (pageA && !pageB) {
        const totalPx = pageA.width * pageA.height;
        items.push({
          pageNumber,
          pageA,
          pageB: null,
          diff: null,
          heatmapDataUrl: pageA.dataUrl,
          overlayDataUrl: pageA.dataUrl,
          summary: {
            pageNumber,
            status: 'removed',
            similarityFraction: 0,
            changeFraction: 1,
            changedPixels: totalPx,
            totalPixels: totalPx,
            addedInkPixels: 0,
            removedInkPixels: totalPx,
            meanDelta: 0,
            widthA: pageA.width,
            heightA: pageA.height,
            widthB: null,
            heightB: null,
            regions: [],
          },
        });
      } else if (!pageA && pageB) {
        const totalPx = pageB.width * pageB.height;
        items.push({
          pageNumber,
          pageA: null,
          pageB,
          diff: null,
          heatmapDataUrl: pageB.dataUrl,
          overlayDataUrl: pageB.dataUrl,
          summary: {
            pageNumber,
            status: 'added',
            similarityFraction: 0,
            changeFraction: 1,
            changedPixels: totalPx,
            totalPixels: totalPx,
            addedInkPixels: totalPx,
            removedInkPixels: 0,
            meanDelta: 0,
            widthA: null,
            heightA: null,
            widthB: pageB.width,
            heightB: pageB.height,
            regions: [],
          },
        });
      }
    }

    return items;
  }, [sourceA, sourceB, threshold]);

  const batchSummary = useMemo(() => {
    if (!sourceA || !sourceB) return null;
    return summarizeBatchDiff(
      pageDiffs.map((item) => item.summary),
      sourceA.rendered.renderedCount,
      sourceB.rendered.renderedCount,
    );
  }, [pageDiffs, sourceA, sourceB]);

  const safeActivePageIndex = pageDiffs.length > 0 ? clamp(activePageNumber - 1, 0, pageDiffs.length - 1) : 0;
  const activeEntry = pageDiffs[safeActivePageIndex] ?? null;

  useEffect(() => {
    if (activeEntry && activeEntry.pageNumber !== activePageNumber) {
      setActivePageNumber(activeEntry.pageNumber);
    }
  }, [activeEntry, activePageNumber]);

  const reportMeta = useMemo(
    () => ({
      fileAName: sourceA?.fileName ?? ui.slotOriginal,
      fileBName: sourceB?.fileName ?? ui.slotRevised,
      dpi,
      threshold,
    }),
    [sourceA?.fileName, sourceB?.fileName, dpi, threshold, ui.slotOriginal, ui.slotRevised],
  );

  const markdownReport = useMemo(
    () => (batchSummary ? buildMarkdownReport(batchSummary, reportMeta) : ''),
    [batchSummary, reportMeta],
  );

  const jsonReport = useMemo(
    () => (batchSummary ? buildJsonReport(batchSummary, reportMeta) : ''),
    [batchSummary, reportMeta],
  );

  const csvReport = useMemo(
    () => (batchSummary ? buildCsvReport(batchSummary, reportMeta) : ''),
    [batchSummary, reportMeta],
  );

  const handleExportDiffPng = () => {
    if (!activeEntry) return;
    const base = sanitizeReportBasename(sourceA?.fileName ?? 'pdf-diff');
    const url =
      viewMode === 'overlay-red-blue' ? activeEntry.overlayDataUrl : activeEntry.heatmapDataUrl;
    if (!url) return;
    const suffix = viewMode === 'overlay-red-blue' ? 'overlay' : 'heatmap';
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${base}-p${activeEntry.pageNumber}-${suffix}.png`;
    anchor.click();
  };

  const handleDownloadJson = () => {
    if (!jsonReport) return;
    const base = sanitizeReportBasename(sourceA?.fileName ?? 'pdf-diff');
    triggerDownload(jsonReport, `${base}-diff-report.json`, 'application/json;charset=utf-8');
  };

  const handleDownloadCsv = () => {
    if (!csvReport) return;
    const base = sanitizeReportBasename(sourceA?.fileName ?? 'pdf-diff');
    triggerDownload(csvReport, `${base}-diff-summary.csv`, 'text/csv;charset=utf-8');
  };

  const renderBoundingOverlays = (regions: BoundingBox[]) => {
    if (!showBoxes || regions.length === 0) return null;
    return (
      <div
        aria-hidden
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
        }}
      >
        {regions.map((box) => {
          const isFocused = activeRegionId === box.id;
          const colors = regionKindColor(box.kind);
          return (
            <div
              key={box.id}
              style={{
                position: 'absolute',
                left: `${box.normX * 100}%`,
                top: `${box.normY * 100}%`,
                width: `${Math.max(box.normWidth * 100, 1.2)}%`,
                height: `${Math.max(box.normHeight * 100, 1.2)}%`,
                border: `${isFocused ? 2.5 : 1.5}px solid ${colors.stroke}`,
                background: isFocused ? colors.fill : 'transparent',
                borderRadius: 3,
                boxShadow: isFocused ? `0 0 0 2px rgba(255,255,255,0.85), 0 0 0 4px ${colors.stroke}` : 'none',
                transition: 'box-shadow 120ms ease, background 120ms ease',
              }}
            >
              <span
                style={{
                  position: 'absolute',
                  top: -16,
                  left: -1,
                  fontSize: 10,
                  fontWeight: 700,
                  lineHeight: 1,
                  padding: '2px 5px',
                  borderRadius: 3,
                  background: colors.stroke,
                  color: '#ffffff',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {box.id}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  const activeRegions = activeEntry?.diff?.regions ?? [];
  const PrevIcon = isRtl ? IconChevronRight : IconChevronLeft;
  const NextIcon = isRtl ? IconChevronLeft : IconChevronRight;

  const renderDropzone = (slot: 'A' | 'B', loaded: LoadedSource | null) => {
    const isOver = dragOverSlot === slot;
    const isOriginal = slot === 'A';
    const title = isOriginal ? ui.slotOriginal : ui.slotRevised;
    const hint = isOriginal ? ui.dropHintOriginal : ui.dropHintRevised;
    const inputRef = isOriginal ? inputARef : inputBRef;
    const accent = isOriginal ? '#e11d48' : '#1d4ed8';

    return (
      <div
        className="panel stack"
        onDragOver={(e) => {
          e.preventDefault();
          setDragOverSlot(slot);
        }}
        onDragLeave={() => setDragOverSlot((prev) => (prev === slot ? null : prev))}
        onDrop={handleDrop(slot)}
        style={{
          gap: 10,
          borderStyle: isOver ? 'solid' : 'dashed',
          borderWidth: 2,
          borderColor: isOver ? accent : loaded ? 'var(--border)' : 'var(--border)',
          transition: 'border-color 140ms ease',
          minWidth: 0,
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          onChange={handleInputChange(slot)}
          style={{ display: 'none' }}
          aria-label={isOriginal ? ui.uploadOriginalAria : ui.uploadRevisedAria}
        />
        <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="row" style={{ gap: 8, alignItems: 'center', minWidth: 0 }}>
            <span
              aria-hidden
              style={{
                width: 10,
                height: 10,
                borderRadius: 999,
                background: accent,
                flexShrink: 0,
              }}
            />
            <strong style={{ fontSize: '0.95rem' }}>{title}</strong>
          </span>
          {loaded && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                if (isOriginal) setSourceA(null);
                else setSourceB(null);
              }}
              aria-label={isOriginal ? ui.removeOriginalAria : ui.removeRevisedAria}
              style={{ padding: '4px 8px', fontSize: '0.8rem' }}
            >
              <IconTrash size={15} aria-hidden />
              {ui.removeFile}
            </button>
          )}
        </div>

        {loaded ? (
          <div className="stack" style={{ gap: 4 }}>
            <div className="row" style={{ gap: 6, alignItems: 'center', justifyContent: 'flex-start' }}>
              <IconFileTypePdf size={18} aria-hidden style={{ color: accent, flexShrink: 0 }} />
              <span
                dir="ltr"
                style={{
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
                title={loaded.fileName}
              >
                {loaded.fileName}
              </span>
            </div>
            <div className="meta" style={{ fontSize: '0.8rem' }}>
              {formatTemplate(ui.fileMetaLine, {
                pages: formatNumber(lang, loaded.rendered.renderedCount),
                size: formatBytes(lang, loaded.sizeBytes),
                dpi,
              })}
            </div>
          </div>
        ) : (
          <p className="meta" style={{ margin: 0, fontSize: '0.85rem' }}>
            {hint}
          </p>
        )}

        <div className="actions" style={{ marginTop: 'auto' }}>
          <button
            type="button"
            className="btn"
            disabled={isBusy}
            onClick={() => inputRef.current?.click()}
          >
            <IconUpload size={16} aria-hidden />
            {loaded ? ui.replacePdf : ui.choosePdf}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="stack" dir={dir} style={{ gap: 18 }}>
      {/* Upload Pair & Quick Sample Bar */}
      <div className="stack" style={{ gap: 12 }}>
        <div className="pair" style={{ gap: 12 }}>
          {renderDropzone('A', sourceA)}
          {renderDropzone('B', sourceB)}
        </div>

        <div className="actions" style={{ flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="btn primary"
            disabled={isBusy}
            onClick={handleLoadSamplePair}
          >
            <IconSparkles size={17} aria-hidden />
            {ui.loadSample}
          </button>
          {(sourceA || sourceB) && (
            <>
              <button type="button" className="btn" disabled={isBusy} onClick={handleSwapDocs}>
                <IconArrowsLeftRight size={17} aria-hidden />
                {ui.swapDocuments}
              </button>
              <button type="button" className="btn" disabled={isBusy} onClick={handleClearAll}>
                <IconRefresh size={17} aria-hidden />
                {common.reset}
              </button>
            </>
          )}
        </div>

        {isBusy && (
          <div className="panel row" role="status" aria-live="polite" style={{ gap: 8, padding: '10px 14px' }}>
            <IconAdjustments size={18} aria-hidden />
            <span>{busyMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            className="panel row"
            role="alert"
            style={{
              gap: 8,
              padding: '10px 14px',
              borderColor: '#e11d48',
              background: 'rgba(225, 29, 72, 0.08)',
              color: '#be123c',
              justifyContent: 'flex-start',
            }}
          >
            <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0 }} />
            <span>{errorMessage}</span>
          </div>
        )}

        {!isBusy && !errorMessage && statusMessage && (
          <div className="meta row" role="status" aria-live="polite" style={{ gap: 6, justifyContent: 'flex-start' }}>
            <IconCheck size={16} aria-hidden />
            <span>{statusMessage}</span>
          </div>
        )}
      </div>

      {/* Empty prompt when only 0 or 1 file is loaded */}
      {(!sourceA || !sourceB) && (
        <div className="panel stack" style={{ gap: 8 }}>
          <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
            <IconFileText size={20} aria-hidden />
            <strong>{ui.emptyStateTitle}</strong>
          </div>
          <p className="meta" style={{ margin: 0 }}>
            {ui.emptyStateBody}
          </p>
        </div>
      )}

      {/* Active Comparison Workspace */}
      {sourceA && sourceB && batchSummary && activeEntry && (
        <div className="stack" style={{ gap: 18 }}>
          {/* Controls Toolbar */}
          <div className="panel stack" style={{ gap: 14 }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <div
                className="actions"
                role="tablist"
                aria-label={ui.viewModeLabel}
                style={{ flexWrap: 'wrap', gap: 6 }}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'side-by-side'}
                  className={viewMode === 'side-by-side' ? 'btn primary' : 'btn'}
                  onClick={() => setViewMode('side-by-side')}
                >
                  <IconColumns size={16} aria-hidden />
                  {ui.modeSideBySide}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'onion-skin'}
                  className={viewMode === 'onion-skin' ? 'btn primary' : 'btn'}
                  onClick={() => setViewMode('onion-skin')}
                >
                  <IconArrowsLeftRight size={16} aria-hidden />
                  {ui.modeOnionSkin}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'diff-heatmap'}
                  className={viewMode === 'diff-heatmap' ? 'btn primary' : 'btn'}
                  onClick={() => setViewMode('diff-heatmap')}
                >
                  <IconPhoto size={16} aria-hidden />
                  {ui.modeHeatmap}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'overlay-red-blue'}
                  className={viewMode === 'overlay-red-blue' ? 'btn primary' : 'btn'}
                  onClick={() => setViewMode('overlay-red-blue')}
                >
                  <IconEye size={16} aria-hidden />
                  {ui.modeOverlay}
                </button>
              </div>

              <button
                type="button"
                className="btn"
                aria-pressed={showBoxes}
                onClick={() => setShowBoxes((prev) => !prev)}
              >
                {showBoxes ? <IconEye size={16} aria-hidden /> : <IconEyeOff size={16} aria-hidden />}
                {showBoxes ? ui.hideRegions : ui.showRegions}
              </button>
            </div>

            <div className="pair" style={{ gap: 16, alignItems: 'end' }}>
              <Range
                label={ui.sensitivityLabel}
                value={threshold}
                min={MIN_THRESHOLD}
                max={MAX_THRESHOLD}
                step={1}
                onChange={setThreshold}
              />

              <label className="stack" style={{ gap: 6, minWidth: 0 }}>
                <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>{ui.dpiLabel}</span>
                <select
                  value={dpi}
                  disabled={isBusy}
                  onChange={(e) => handleChangeDpi(Number(e.target.value) as DpiOption)}
                  style={{ width: '100%' }}
                >
                  {DPI_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {formatTemplate(ui.dpiOptionFormat, { dpi: opt })}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Color Legend */}
            <div className="row" style={{ flexWrap: 'wrap', gap: 14, justifyContent: 'flex-start', fontSize: '0.82rem' }}>
              {viewMode === 'overlay-red-blue' ? (
                <>
                  <span className="row" style={{ gap: 6, justifyContent: 'flex-start' }}>
                    <span style={{ width: 12, height: 12, borderRadius: 3, background: '#ff0000' }} />
                    {ui.legendOverlayA}
                  </span>
                  <span className="row" style={{ gap: 6, justifyContent: 'flex-start' }}>
                    <span style={{ width: 12, height: 12, borderRadius: 3, background: '#0000ff' }} />
                    {ui.legendOverlayB}
                  </span>
                  <span className="row" style={{ gap: 6, justifyContent: 'flex-start' }}>
                    <span style={{ width: 12, height: 12, borderRadius: 3, background: '#475569' }} />
                    {ui.legendOverlaySame}
                  </span>
                </>
              ) : (
                <>
                  <span className="row" style={{ gap: 6, justifyContent: 'flex-start' }}>
                    <span style={{ width: 12, height: 12, borderRadius: 3, background: '#e11d48' }} />
                    {ui.legendRemovedInk}
                  </span>
                  <span className="row" style={{ gap: 6, justifyContent: 'flex-start' }}>
                    <span style={{ width: 12, height: 12, borderRadius: 3, background: '#1d4ed8' }} />
                    {ui.legendAddedInk}
                  </span>
                  <span className="row" style={{ gap: 6, justifyContent: 'flex-start' }}>
                    <span style={{ width: 12, height: 12, borderRadius: 3, background: '#c026d3' }} />
                    {ui.legendShiftedInk}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* KPI Stats Row */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: 10,
            }}
          >
            <div className="panel stat">
              <span className="meta">{ui.kpiOverallSimilarity}</span>
              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatPercent(lang, batchSummary.overallSimilarityFraction)}
              </strong>
            </div>
            <div className="panel stat">
              <span className="meta">{ui.kpiPageSimilarity}</span>
              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatPercent(lang, activeEntry.summary.similarityFraction)}
              </strong>
            </div>
            <div className="panel stat">
              <span className="meta">{ui.kpiChangedPixels}</span>
              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, activeEntry.summary.changedPixels)}
              </strong>
            </div>
            <div className="panel stat">
              <span className="meta">{ui.kpiRegionsFound}</span>
              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, activeRegions.length)}
              </strong>
            </div>
          </div>

          {/* Page Thumbnail Strip */}
          <div className="panel stack" style={{ gap: 10 }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <strong>{ui.pageStripTitle}</strong>
              <div className="actions" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="btn"
                  disabled={safeActivePageIndex <= 0}
                  onClick={() => {
                    setActivePageNumber((p) => Math.max(1, p - 1));
                    setActiveRegionId(null);
                  }}
                  aria-label={ui.prevPage}
                >
                  <PrevIcon size={16} aria-hidden />
                  {ui.prevPage}
                </button>
                <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', padding: '0 4px' }}>
                  {formatTemplate(ui.pageCounter, {
                    current: activeEntry.pageNumber,
                    total: pageDiffs.length,
                  })}
                </span>
                <button
                  type="button"
                  className="btn"
                  disabled={safeActivePageIndex >= pageDiffs.length - 1}
                  onClick={() => {
                    setActivePageNumber((p) => Math.min(pageDiffs.length, p + 1));
                    setActiveRegionId(null);
                  }}
                  aria-label={ui.nextPage}
                >
                  {ui.nextPage}
                  <NextIcon size={16} aria-hidden />
                </button>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                gap: 10,
                overflowX: 'auto',
                paddingBottom: 6,
              }}
            >
              {pageDiffs.map((entry) => {
                const isSelected = entry.pageNumber === activeEntry.pageNumber;
                const badge = statusBadgeColors(entry.summary.status);
                const thumbSrc =
                  entry.diff ? entry.heatmapDataUrl : (entry.pageB?.dataUrl ?? entry.pageA?.dataUrl ?? '');
                return (
                  <button
                    key={entry.pageNumber}
                    type="button"
                    onClick={() => {
                      setActivePageNumber(entry.pageNumber);
                      setActiveRegionId(null);
                    }}
                    style={{
                      flex: '0 0 118px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                      padding: 8,
                      borderRadius: 10,
                      border: `2px solid ${isSelected ? badge.bar : 'var(--border)'}`,
                      background: isSelected ? badge.bg : 'transparent',
                      cursor: 'pointer',
                      textAlign: 'start',
                      color: 'inherit',
                    }}
                  >
                    <div
                      style={{
                        width: '100%',
                        aspectRatio: '3 / 4',
                        background: '#ffffff',
                        borderRadius: 4,
                        overflow: 'hidden',
                        border: '1px solid var(--border)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {thumbSrc && (
                        <img
                          src={thumbSrc}
                          alt={formatTemplate(ui.thumbAlt, { page: entry.pageNumber })}
                          style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                        />
                      )}
                    </div>
                    <div className="row" style={{ gap: 4, width: '100%', fontSize: '0.78rem' }}>
                      <strong>{formatTemplate(ui.pageShort, { page: entry.pageNumber })}</strong>
                      <span dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatPercent(lang, entry.summary.similarityFraction)}
                      </span>
                    </div>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '2px 6px',
                        borderRadius: 999,
                        background: badge.bg,
                        color: badge.fg,
                        alignSelf: 'flex-start',
                      }}
                    >
                      {statusLabel(entry.summary.status, ui)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Diff Canvas Stage */}
          <div className="panel stack" style={{ gap: 12 }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <div className="row" style={{ gap: 8, justifyContent: 'flex-start', flexWrap: 'wrap' }}>
                <strong>
                  {formatTemplate(ui.activePageHeading, { page: activeEntry.pageNumber })}
                </strong>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: statusBadgeColors(activeEntry.summary.status).bg,
                    color: statusBadgeColors(activeEntry.summary.status).fg,
                  }}
                >
                  {statusLabel(activeEntry.summary.status, ui)}
                </span>
                {activeEntry.diff?.dimensionMismatch && (
                  <span
                    style={{
                      fontSize: '0.75rem',
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: 'rgba(245, 158, 11, 0.16)',
                      color: '#b45309',
                    }}
                  >
                    {ui.dimensionMismatchBadge}
                  </span>
                )}
              </div>

              <div className="actions" style={{ gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="btn" onClick={handleExportDiffPng}>
                  <IconDownload size={16} aria-hidden />
                  {ui.exportPng}
                </button>
              </div>
            </div>

            {/* Missing/added page banner */}
            {!activeEntry.diff && (
              <div className="panel meta" style={{ padding: '10px 12px' }}>
                {activeEntry.summary.status === 'added' ? ui.pageAddedNotice : ui.pageRemovedNotice}
              </div>
            )}

            {/* Mode 1: Side-by-Side */}
            {viewMode === 'side-by-side' && (
              <div className="pair" style={{ gap: 12, alignItems: 'start' }}>
                <div className="stack" style={{ gap: 6, minWidth: 0 }}>
                  <span className="meta" style={{ fontWeight: 600 }}>
                    {ui.slotOriginal}
                  </span>
                  <div
                    style={{
                      position: 'relative',
                      background: '#ffffff',
                      border: '1px solid var(--border)',
                      borderRadius: 8,
                      overflow: 'hidden',
                    }}
                  >
                    {activeEntry.pageA ? (
                      <>
                        <img
                          src={activeEntry.pageA.dataUrl}
                          alt={formatTemplate(ui.originalPageAlt, { page: activeEntry.pageNumber })}
                          style={{ width: '100%', height: 'auto', display: 'block' }}
                        />
                        {renderBoundingOverlays(activeRegions)}
                      </>
                    ) : (
                      <div
                        className="meta"
                        style={{ padding: 36, textAlign: 'center', aspectRatio: '3 / 4', display: 'grid', placeItems: 'center' }}
                      >
                        {ui.missingInOriginal}
                      </div>
                    )}
                  </div>
                </div>

                <div className="stack" style={{ gap: 6, minWidth: 0 }}>
                  <span className="meta" style={{ fontWeight: 600 }}>
                    {ui.slotRevised}
                  </span>
                  <div
                    style={{
                      position: 'relative',
                      background: '#ffffff',
                      border: '1px solid var(--border)',
                      borderRadius: 8,
                      overflow: 'hidden',
                    }}
                  >
                    {activeEntry.pageB ? (
                      <>
                        <img
                          src={activeEntry.pageB.dataUrl}
                          alt={formatTemplate(ui.revisedPageAlt, { page: activeEntry.pageNumber })}
                          style={{ width: '100%', height: 'auto', display: 'block' }}
                        />
                        {renderBoundingOverlays(activeRegions)}
                      </>
                    ) : (
                      <div
                        className="meta"
                        style={{ padding: 36, textAlign: 'center', aspectRatio: '3 / 4', display: 'grid', placeItems: 'center' }}
                      >
                        {ui.missingInRevised}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Mode 2: Onion Skin Slider */}
            {viewMode === 'onion-skin' && (
              <div className="stack" style={{ gap: 10 }}>
                <Range
                  label={ui.onionSliderLabel}
                  value={onionSplit}
                  min={0}
                  max={100}
                  step={1}
                  unit="%"
                  onChange={setOnionSplit}
                />
                <div
                  ref={onionFrameRef}
                  style={{
                    position: 'relative',
                    width: '100%',
                    maxWidth: 780,
                    margin: '0 auto',
                    background: '#ffffff',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    overflow: 'hidden',
                    userSelect: 'none',
                  }}
                >
                  <img
                    src={activeEntry.pageB?.dataUrl ?? activeEntry.pageA?.dataUrl ?? ''}
                    alt={formatTemplate(ui.revisedPageAlt, { page: activeEntry.pageNumber })}
                    style={{ width: '100%', height: 'auto', display: 'block' }}
                  />
                  {activeEntry.pageA && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        clipPath: `inset(0 ${100 - onionSplit}% 0 0)`,
                        pointerEvents: 'none',
                      }}
                    >
                      <img
                        src={activeEntry.pageA.dataUrl}
                        alt={formatTemplate(ui.originalPageAlt, { page: activeEntry.pageNumber })}
                        style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                      />
                    </div>
                  )}
                  {renderBoundingOverlays(activeRegions)}
                  <div
                    aria-hidden
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: `${onionSplit}%`,
                      width: 2,
                      background: '#1d4ed8',
                      boxShadow: '0 0 0 1px rgba(255,255,255,0.85)',
                      pointerEvents: 'none',
                    }}
                  />
                  <span
                    style={{
                      position: 'absolute',
                      top: 10,
                      left: 10,
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '3px 8px',
                      borderRadius: 999,
                      background: 'rgba(225, 29, 72, 0.9)',
                      color: '#ffffff',
                    }}
                  >
                    {ui.slotOriginalShort}
                  </span>
                  <span
                    style={{
                      position: 'absolute',
                      top: 10,
                      right: 10,
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '3px 8px',
                      borderRadius: 999,
                      background: 'rgba(29, 78, 216, 0.9)',
                      color: '#ffffff',
                    }}
                  >
                    {ui.slotRevisedShort}
                  </span>
                </div>
              </div>
            )}

            {/* Mode 3 & 4: Diff Heatmap / Red-Blue Overlay */}
            {(viewMode === 'diff-heatmap' || viewMode === 'overlay-red-blue') && (
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  maxWidth: 780,
                  margin: '0 auto',
                  background: '#ffffff',
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                  overflow: 'hidden',
                }}
              >
                <img
                  src={
                    viewMode === 'overlay-red-blue'
                      ? activeEntry.overlayDataUrl
                      : activeEntry.heatmapDataUrl
                  }
                  alt={formatTemplate(ui.diffCanvasAlt, { page: activeEntry.pageNumber })}
                  style={{ width: '100%', height: 'auto', display: 'block' }}
                />
                {renderBoundingOverlays(activeRegions)}
              </div>
            )}

            {/* Detected Changed Regions Jump List */}
            {activeRegions.length > 0 ? (
              <div className="stack" style={{ gap: 8 }}>
                <strong style={{ fontSize: '0.9rem' }}>
                  {formatTemplate(ui.regionsListHeading, { count: activeRegions.length })}
                </strong>
                <div className="actions" style={{ flexWrap: 'wrap', gap: 6 }}>
                  {activeRegions.map((box) => {
                    const isFocused = activeRegionId === box.id;
                    const colors = regionKindColor(box.kind);
                    return (
                      <button
                        key={box.id}
                        type="button"
                        className="btn"
                        aria-pressed={isFocused}
                        onClick={() => {
                          setShowBoxes(true);
                          setActiveRegionId((prev) => (prev === box.id ? null : box.id));
                        }}
                        style={{
                          fontSize: '0.8rem',
                          borderColor: isFocused ? colors.stroke : undefined,
                          background: isFocused ? colors.fill : undefined,
                        }}
                      >
                        <span
                          aria-hidden
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: 999,
                            background: colors.stroke,
                          }}
                        />
                        {formatTemplate(ui.regionChipLabel, {
                          id: box.id,
                          kind: regionKindLabel(box.kind, ui),
                          pixels: formatNumber(lang, box.changedPixels),
                        })}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              activeEntry.diff && (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.noRegionsMessage}
                </p>
              )
            )}
          </div>

          {/* Page Similarity SVG Bar Chart */}
          <div className="panel stack" style={{ gap: 10 }}>
            <strong>{ui.similarityChartTitle}</strong>
            <div style={{ width: '100%', overflowX: 'auto' }}>
              <svg
                role="img"
                aria-label={ui.similarityChartAria}
                viewBox={`0 0 ${Math.max(420, pageDiffs.length * 76 + 64)} 190`}
                style={{
                  direction: 'ltr',
                  fontVariantNumeric: 'tabular-nums',
                  width: '100%',
                  minWidth: 320,
                  height: 'auto',
                  display: 'block',
                }}
              >
                {/* Reference grid lines */}
                {[0, 0.5, 1].map((tick) => {
                  const y = 148 - tick * 120;
                  return (
                    <g key={tick}>
                      <line
                        x1={44}
                        y1={y}
                        x2={Math.max(404, pageDiffs.length * 76 + 48)}
                        y2={y}
                        stroke="rgba(100,116,139,0.28)"
                        strokeWidth={1}
                        strokeDasharray={tick === 0 ? undefined : '4 3'}
                      />
                      <text
                        x={38}
                        y={y + 4}
                        textAnchor="end"
                        fontSize={11}
                        fill="currentColor"
                        opacity={0.7}
                      >
                        {Math.round(tick * 100)}%
                      </text>
                    </g>
                  );
                })}
                {pageDiffs.map((entry, idx) => {
                  const x = 60 + idx * 76;
                  const barH = Math.max(4, Math.round(entry.summary.similarityFraction * 120));
                  const y = 148 - barH;
                  const colors = statusBadgeColors(entry.summary.status);
                  const selected = entry.pageNumber === activeEntry.pageNumber;
                  return (
                    <g
                      key={entry.pageNumber}
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        setActivePageNumber(entry.pageNumber);
                        setActiveRegionId(null);
                      }}
                    >
                      <rect
                        x={x}
                        y={y}
                        width={46}
                        height={barH}
                        rx={5}
                        fill={colors.bar}
                        stroke={selected ? 'currentColor' : 'none'}
                        strokeWidth={selected ? 2 : 0}
                        opacity={selected ? 1 : 0.85}
                      />
                      <text
                        x={x + 23}
                        y={Math.max(18, y - 6)}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight={700}
                        fill="currentColor"
                      >
                        {formatPercent(lang, entry.summary.similarityFraction)}
                      </text>
                      <text
                        x={x + 23}
                        y={168}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight={selected ? 700 : 400}
                        fill="currentColor"
                      >
                        {formatTemplate(ui.pageShort, { page: entry.pageNumber })}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Batch Summary Reports & Exports */}
          <div className="panel stack" style={{ gap: 12 }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <div className="actions" style={{ gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={reportTab === 'table' ? 'btn primary' : 'btn'}
                  onClick={() => setReportTab('table')}
                >
                  <IconTable size={16} aria-hidden />
                  {ui.tabTable}
                </button>
                <button
                  type="button"
                  className={reportTab === 'markdown' ? 'btn primary' : 'btn'}
                  onClick={() => setReportTab('markdown')}
                >
                  <IconFileText size={16} aria-hidden />
                  {ui.tabMarkdown}
                </button>
                <button
                  type="button"
                  className={reportTab === 'json' ? 'btn primary' : 'btn'}
                  onClick={() => setReportTab('json')}
                >
                  <IconCode size={16} aria-hidden />
                  {ui.tabJson}
                </button>
              </div>

              <div className="actions" style={{ gap: 6, flexWrap: 'wrap' }}>
                <Copy text={markdownReport} common={common}>
                  {ui.copyMarkdown}
                </Copy>
                <button type="button" className="btn" onClick={handleDownloadCsv}>
                  <IconDownload size={16} aria-hidden />
                  {ui.downloadCsv}
                </button>
                <button type="button" className="btn primary" onClick={handleDownloadJson}>
                  <IconDownload size={16} aria-hidden />
                  {ui.downloadJson}
                </button>
              </div>
            </div>

            {reportTab === 'table' && (
              <div className="table-scroll">
                <table style={{ fontVariantNumeric: 'tabular-nums' }}>
                  <thead>
                    <tr>
                      <th>{ui.colPage}</th>
                      <th>{ui.colStatus}</th>
                      <th>{ui.colSimilarity}</th>
                      <th>{ui.colChangedPixels}</th>
                      <th>{ui.colRegions}</th>
                      <th>{ui.colAddedInk}</th>
                      <th>{ui.colRemovedInk}</th>
                      <th>{ui.colMeanDelta}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageDiffs.map((entry) => {
                      const badge = statusBadgeColors(entry.summary.status);
                      return (
                        <tr
                          key={entry.pageNumber}
                          onClick={() => {
                            setActivePageNumber(entry.pageNumber);
                            setActiveRegionId(null);
                          }}
                          style={{
                            cursor: 'pointer',
                            background:
                              entry.pageNumber === activeEntry.pageNumber ? badge.bg : undefined,
                          }}
                        >
                          <td dir="ltr">{entry.pageNumber}</td>
                          <td>
                            <span
                              style={{
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                padding: '2px 7px',
                                borderRadius: 999,
                                background: badge.bg,
                                color: badge.fg,
                              }}
                            >
                              {statusLabel(entry.summary.status, ui)}
                            </span>
                          </td>
                          <td dir="ltr">{formatPercent(lang, entry.summary.similarityFraction)}</td>
                          <td dir="ltr">{formatNumber(lang, entry.summary.changedPixels)}</td>
                          <td dir="ltr">{formatNumber(lang, entry.summary.regions.length)}</td>
                          <td dir="ltr">{formatNumber(lang, entry.summary.addedInkPixels)}</td>
                          <td dir="ltr">{formatNumber(lang, entry.summary.removedInkPixels)}</td>
                          <td dir="ltr">
                            {formatNumber(lang, entry.summary.meanDelta, { maximumFractionDigits: 2 })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {reportTab === 'markdown' && (
              <pre
                className="output"
                dir="ltr"
                style={{ maxHeight: 320, overflow: 'auto', whiteSpace: 'pre-wrap' }}
              >
                {markdownReport}
              </pre>
            )}

            {reportTab === 'json' && (
              <pre
                className="output"
                dir="ltr"
                style={{ maxHeight: 320, overflow: 'auto', whiteSpace: 'pre' }}
              >
                {jsonReport}
              </pre>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
