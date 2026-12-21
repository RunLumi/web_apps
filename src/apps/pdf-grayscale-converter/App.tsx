import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsLeftRight,
  IconCheck,
  IconContrast,
  IconDownload,
  IconFileTypePdf,
  IconFileUpload,
  IconPalette,
  IconPhoto,
  IconRestore,
  IconSparkles,
  IconTrash,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  aggregatePageMetrics,
  convertImageToGrayscale,
  DEFAULT_COLOR_COST_PER_PAGE,
  DEFAULT_OPTIONS,
  DPI_OPTIONS,
  GRAYSCALE_MODES,
  isBinaryMode,
  MAX_PDF_BYTES,
  parsePageRange,
  sanitizeOptions,
  sanitizeOutputFilename,
  type DpiOption,
  type GrayscaleMode,
  type GrayscaleOptions,
  type OutputFormat,
  type PageMetrics,
} from './grayscalePdf';
import {
  convertBuffersToPdfBytes,
  generateSampleColorPdfBytes,
  inspectPdfMetadata,
  PdfOperationError,
  pixelBufferToDataUrl,
  renderPdfPagesToColorBuffers,
  type RenderedColorPage,
} from './pdfOps';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function getModeMeta(
  mode: GrayscaleMode,
  ui: Record<string, string>,
): { name: string; desc: string } {
  switch (mode) {
    case 'ink-saver':
      return { name: ui.modeInkSaverName, desc: ui.modeInkSaverDesc };
    case 'luminance':
      return { name: ui.modeLuminanceName, desc: ui.modeLuminanceDesc };
    case 'rec601':
      return { name: ui.modeRec601Name, desc: ui.modeRec601Desc };
    case 'high-contrast-bw':
      return { name: ui.modeHighContrastName, desc: ui.modeHighContrastDesc };
    case 'adaptive-bw':
      return { name: ui.modeAdaptiveName, desc: ui.modeAdaptiveDesc };
    case 'channel-red':
      return { name: ui.modeChannelRedName, desc: ui.modeChannelRedDesc };
    case 'channel-green':
      return { name: ui.modeChannelGreenName, desc: ui.modeChannelGreenDesc };
    case 'channel-blue':
      return { name: ui.modeChannelBlueName, desc: ui.modeChannelBlueDesc };
  }
}

function mapPdfError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof PdfOperationError) {
    if (err.code === 'empty') return ui.errorEmpty;
    if (err.code === 'tooLarge') return ui.errorTooLarge;
    if (err.code === 'notPdf') return ui.errorNotPdf;
    if (err.code === 'encrypted') return ui.errorEncrypted;
    if (err.code === 'tooManyPages') return ui.errorTooManyPages;
    if (err.code === 'canvas') return ui.errorCanvas;
    if (err.code === 'export') return ui.errorExport;
  }
  return ui.errorCorrupt;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function triggerDataUrlDownload(dataUrl: string, filename: string): void {
  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = filename;
  anchor.click();
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const isRtl = dir === 'rtl';

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pdfBytesRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const sliderBoxRef = useRef<HTMLDivElement | null>(null);

  const [filename, setFilename] = useState<string>('');
  const [fileSize, setFileSize] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [pageSizePt, setPageSizePt] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [renderedDpi, setRenderedDpi] = useState<DpiOption>(144);
  const [renderedPages, setRenderedPages] = useState<RenderedColorPage[]>([]);

  const [options, setOptions] = useState<GrayscaleOptions>(DEFAULT_OPTIONS);
  const [dpi, setDpi] = useState<DpiOption>(144);
  const [format, setFormat] = useState<OutputFormat>('jpeg');
  const [jpegQuality, setJpegQuality] = useState<number>(88);
  const [costPerPage, setCostPerPage] = useState<number>(DEFAULT_COLOR_COST_PER_PAGE);
  const [pageRangeInput, setPageRangeInput] = useState<string>('');
  const [activePageNum, setActivePageNum] = useState<number>(1);
  const [splitPos, setSplitPos] = useState<number>(50);
  const [metricsScope, setMetricsScope] = useState<'active' | 'all'>('all');

  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [busyMode, setBusyMode] = useState<'idle' | 'sample' | 'rendering' | 'exporting'>('idle');
  const [progress, setProgress] = useState<{ done: number; total: number; label: string } | null>(
    null,
  );
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [allMetrics, setAllMetrics] = useState<PageMetrics[]>([]);

  const isBusy = busyMode !== 'idle';

  const parsedRange = useMemo(
    () => (totalPages > 0 ? parsePageRange(pageRangeInput, totalPages) : null),
    [pageRangeInput, totalPages],
  );

  const activeColorPage = useMemo(() => {
    if (renderedPages.length === 0) return null;
    return renderedPages.find((p) => p.pageNumber === activePageNum) ?? renderedPages[0];
  }, [renderedPages, activePageNum]);

  // Keep active conversion instantaneous for smooth slider dragging.
  const activeConverted = useMemo(() => {
    if (!activeColorPage) return null;
    try {
      const converted = convertImageToGrayscale(
        {
          data: activeColorPage.pixels,
          width: activeColorPage.widthPx,
          height: activeColorPage.heightPx,
        },
        options,
        costPerPage,
      );
      const dataUrl = pixelBufferToDataUrl(converted.output, 'png', 1);
      return {
        ...converted,
        dataUrl,
        pageNumber: activeColorPage.pageNumber,
      };
    } catch {
      return null;
    }
  }, [activeColorPage, options, costPerPage]);

  // Compute aggregate per-page metrics slightly debounced so sliders stay responsive.
  useEffect(() => {
    if (renderedPages.length === 0) {
      setAllMetrics([]);
      return;
    }

    const cancelledState = { cancelled: false };
    const timer = setTimeout(() => {
      const selectedSet =
        parsedRange && !parsedRange.error ? new Set(parsedRange.pages) : null;
      const targetPages = selectedSet
        ? renderedPages.filter((p) => selectedSet.has(p.pageNumber))
        : renderedPages;

      const computed: PageMetrics[] = [];
      for (const page of targetPages) {
        if (cancelledState.cancelled) return;
        try {
          const res = convertImageToGrayscale(
            { data: page.pixels, width: page.widthPx, height: page.heightPx },
            options,
            costPerPage,
          );
          computed.push({
            pageNumber: page.pageNumber,
            ink: res.ink,
            histogram: res.histogram,
            sourceWidthPx: page.widthPx,
            sourceHeightPx: page.heightPx,
          });
        } catch {
          // Skip invalid page buffer safely.
        }
      }

      if (!cancelledState.cancelled) {
        setAllMetrics(computed);
      }
    }, 120);

    return () => {
      cancelledState.cancelled = true;
      clearTimeout(timer);
    };
  }, [renderedPages, parsedRange, options, costPerPage]);

  const aggregate = useMemo(() => aggregatePageMetrics(allMetrics), [allMetrics]);

  const showActiveMetrics = metricsScope === 'active' || allMetrics.length === 0;
  const displayedInk = useMemo(() => {
    if (showActiveMetrics && activeConverted) {
      return {
        colorTotal: activeConverted.ink.colorCmyk.total,
        grayK: activeConverted.ink.grayK,
        savedPercent: activeConverted.ink.savedPercent,
        colorCost100: activeConverted.ink.colorCostPer100,
        grayCost100: activeConverted.ink.grayCostPer100,
        savings100: activeConverted.ink.savingsPer100,
        cmyk: activeConverted.ink.colorCmyk,
        pureWhite: activeConverted.histogram.pureWhiteShare,
        pureBlack: activeConverted.histogram.pureBlackShare,
      };
    }
    const cList: number[] = allMetrics.map((m) => m.ink.colorCmyk.c);
    const mList: number[] = allMetrics.map((m) => m.ink.colorCmyk.m);
    const yList: number[] = allMetrics.map((m) => m.ink.colorCmyk.y);
    const kList: number[] = allMetrics.map((m) => m.ink.colorCmyk.k);
    const denom = Math.max(1, allMetrics.length);

    return {
      colorTotal: aggregate.avgColorInk,
      grayK: aggregate.avgGrayInk,
      savedPercent: aggregate.avgSavedPercent,
      colorCost100: aggregate.totalColorCostPer100,
      grayCost100: aggregate.totalGrayCostPer100,
      savings100: aggregate.totalSavingsPer100,
      cmyk: {
        c: cList.reduce((a, v) => a + v, 0) / denom,
        m: mList.reduce((a, v) => a + v, 0) / denom,
        y: yList.reduce((a, v) => a + v, 0) / denom,
        k: kList.reduce((a, v) => a + v, 0) / denom,
        total: aggregate.avgColorInk,
      },
      pureWhite: aggregate.pureWhiteShare,
      pureBlack: aggregate.pureBlackShare,
    };
  }, [showActiveMetrics, activeConverted, allMetrics, aggregate]);

  const loadPdfBytes = useCallback(
    async (
      rawBytes: Uint8Array<ArrayBuffer>,
      docName: string,
      targetDpi: DpiOption,
      sampleNotice = false,
    ) => {
      setErrorMsg('');
      setStatusMsg('');
      setBusyMode(sampleNotice ? 'sample' : 'rendering');
      setProgress({ done: 0, total: 1, label: sampleNotice ? ui.loadingSample : ui.renderingPages });

      try {
        const meta = await inspectPdfMetadata(rawBytes);
        const allPageNums = Array.from({ length: meta.pageCount }, (_, i) => i + 1);
        const rendered = await renderPdfPagesToColorBuffers(
          rawBytes,
          allPageNums,
          targetDpi,
          (done, total, pageNum) => {
            setProgress({
              done,
              total,
              label: formatTemplate(ui.renderingPages, { done, total, page: pageNum }),
            });
          },
        );

        pdfBytesRef.current = new Uint8Array(rawBytes);
        setFilename(docName);
        setFileSize(rawBytes.byteLength);
        setTotalPages(meta.pageCount);
        setPageSizePt({ w: Math.round(meta.widthPt), h: Math.round(meta.heightPt) });
        setRenderedDpi(targetDpi);
        setRenderedPages(rendered);
        setActivePageNum(rendered[0]?.pageNumber ?? 1);
        setPageRangeInput('');
        setStatusMsg(
          sampleNotice
            ? ui.statusSampleLoaded
            : formatTemplate(ui.statusReady, { pages: meta.pageCount }),
        );
      } catch (err) {
        setErrorMsg(mapPdfError(err, ui));
      } finally {
        setBusyMode('idle');
        setProgress(null);
      }
    },
    [ui],
  );

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (file.size === 0) {
        setErrorMsg(ui.errorEmpty);
        return;
      }
      if (file.size > MAX_PDF_BYTES) {
        setErrorMsg(ui.errorTooLarge);
        return;
      }
      const lowerName = file.name.toLowerCase();
      if (file.type && file.type !== 'application/pdf' && !lowerName.endsWith('.pdf')) {
        setErrorMsg(ui.errorNotPdf);
        return;
      }
      const arrayBuffer = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      await loadPdfBytes(bytes, file.name, dpi, false);
    },
    [dpi, loadPdfBytes, ui],
  );

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    void handleFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  const handleLoadSample = async () => {
    setErrorMsg('');
    setBusyMode('sample');
    setProgress({ done: 0, total: 1, label: ui.loadingSample });
    try {
      const sample = await generateSampleColorPdfBytes();
      await loadPdfBytes(sample.bytes, sample.filename, dpi, true);
    } catch (err) {
      setErrorMsg(mapPdfError(err, ui));
      setBusyMode('idle');
      setProgress(null);
    }
  };

  const handleReRenderAtDpi = async () => {
    if (!pdfBytesRef.current || totalPages <= 0) return;
    setErrorMsg('');
    setBusyMode('rendering');
    const pageNums = Array.from({ length: totalPages }, (_, i) => i + 1);
    try {
      const rendered = await renderPdfPagesToColorBuffers(
        pdfBytesRef.current,
        pageNums,
        dpi,
        (done, total, pageNum) => {
          setProgress({
            done,
            total,
            label: formatTemplate(ui.renderingPages, { done, total, page: pageNum }),
          });
        },
      );
      setRenderedPages(rendered);
      setRenderedDpi(dpi);
      setStatusMsg(formatTemplate(ui.statusDpiApplied, { dpi }));
    } catch (err) {
      setErrorMsg(mapPdfError(err, ui));
    } finally {
      setBusyMode('idle');
      setProgress(null);
    }
  };

  const handleClearFile = () => {
    pdfBytesRef.current = null;
    setFilename('');
    setFileSize(0);
    setTotalPages(0);
    setRenderedPages([]);
    setAllMetrics([]);
    setPageRangeInput('');
    setActivePageNum(1);
    setErrorMsg('');
    setStatusMsg('');
  };

  const handleResetOptions = () => {
    setOptions(DEFAULT_OPTIONS);
    setFormat('jpeg');
    setJpegQuality(88);
    setCostPerPage(DEFAULT_COLOR_COST_PER_PAGE);
    setStatusMsg(ui.statusReset);
  };

  const handleDownloadPdf = async () => {
    if (!pdfBytesRef.current || !parsedRange || parsedRange.error || parsedRange.pages.length === 0) {
      return;
    }
    setErrorMsg('');
    setBusyMode('exporting');
    const targetNumbers = parsedRange.pages;
    setProgress({
      done: 0,
      total: targetNumbers.length,
      label: formatTemplate(ui.rebuildingPdf, { done: 0, total: targetNumbers.length }),
    });

    try {
      // Reuse already rendered pages when DPI matches; otherwise render fresh at chosen DPI.
      const sourcePages =
        renderedDpi === dpi &&
        targetNumbers.every((n) => renderedPages.some((p) => p.pageNumber === n))
          ? targetNumbers
              .map((n) => renderedPages.find((p) => p.pageNumber === n))
              .filter((p): p is RenderedColorPage => Boolean(p))
          : await renderPdfPagesToColorBuffers(
              pdfBytesRef.current,
              targetNumbers,
              dpi,
              (done, total, pageNum) => {
                setProgress({
                  done,
                  total,
                  label: formatTemplate(ui.renderingPages, { done, total, page: pageNum }),
                });
              },
            );

      const exportInputs = sourcePages.map((page) => {
        const converted = convertImageToGrayscale(
          { data: page.pixels, width: page.widthPx, height: page.heightPx },
          options,
          costPerPage,
        );
        return {
          pageNumber: page.pageNumber,
          widthPt: page.widthPt,
          heightPt: page.heightPt,
          pixelBuffer: converted.output,
        };
      });

      const outName = sanitizeOutputFilename(filename, options.mode);
      const pdfBytes = await convertBuffersToPdfBytes(
        exportInputs,
        format,
        jpegQuality / 100,
        outName,
        (done, total) => {
          setProgress({
            done,
            total,
            label: formatTemplate(ui.rebuildingPdf, { done, total }),
          });
        },
      );

      const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
      triggerBlobDownload(blob, outName);
      setStatusMsg(
        formatTemplate(ui.statusExported, {
          filename: outName,
          size: formatBytes(lang, pdfBytes.byteLength),
        }),
      );
    } catch (err) {
      setErrorMsg(mapPdfError(err, ui));
    } finally {
      setBusyMode('idle');
      setProgress(null);
    }
  };

  const handleDownloadActivePng = () => {
    if (!activeConverted || !activeColorPage) return;
    const base = sanitizeOutputFilename(filename, options.mode).replace(/\.pdf$/i, '');
    const pngName = `${base}-p${activeColorPage.pageNumber}.png`;
    triggerDataUrlDownload(activeConverted.dataUrl, pngName);
    setStatusMsg(formatTemplate(ui.statusPageExported, { page: activeColorPage.pageNumber }));
  };

  const updateSplitFromPointer = (clientX: number) => {
    const box = sliderBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    if (rect.width <= 0) return;
    const rawPct = ((clientX - rect.left) / rect.width) * 100;
    const logicalPct = isRtl ? 100 - rawPct : rawPct;
    setSplitPos(Math.round(Math.min(100, Math.max(0, logicalPct))));
  };

  const handleSliderPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSplitFromPointer(e.clientX);
  };

  const handleSliderPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1 && e.pointerType === 'mouse') return;
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    updateSplitFromPointer(e.clientX);
  };

  const updateOption = <K extends keyof GrayscaleOptions>(key: K, value: GrayscaleOptions[K]) => {
    setOptions((prev) => sanitizeOptions({ ...prev, [key]: value }));
  };

  const formatMoney = (amount: number) =>
    formatTemplate(ui.costCurrencyFormat, {
      amount: formatNumber(lang, amount, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    });

  const formatPctNum = (val: number) =>
    `${formatNumber(lang, val, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

  const activeIndex = renderedPages.findIndex((p) => p.pageNumber === activeColorPage?.pageNumber);
  const canDownloadPdf = Boolean(
    renderedPages.length > 0 && parsedRange && !parsedRange.error && !isBusy,
  );

  // SVG Ink chart geometry
  const inkBarMax = Math.max(100, displayedInk.colorTotal, displayedInk.grayK);
  const chartTrackW = 300;
  const cWidth = (displayedInk.cmyk.c / inkBarMax) * chartTrackW;
  const mWidth = (displayedInk.cmyk.m / inkBarMax) * chartTrackW;
  const yWidth = (displayedInk.cmyk.y / inkBarMax) * chartTrackW;
  const kWidth = (displayedInk.cmyk.k / inkBarMax) * chartTrackW;
  const outKWidth = (displayedInk.grayK / inkBarMax) * chartTrackW;

  const activeHistogram = activeConverted?.histogram ?? null;

  return (
    <div className="stack" dir={dir}>
      {/* Upload & Sample Loader Bar */}
      <div
        className="panel"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        style={{
          borderStyle: 'dashed',
          borderWidth: 2,
          borderColor: isDragging ? 'var(--blue)' : 'var(--strong)',
          background: isDragging ? 'var(--soft)' : undefined,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <IconFileTypePdf size={32} aria-hidden style={{ color: 'var(--blue)', flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, color: 'var(--navy)', overflowWrap: 'anywhere' }}>
                {filename || ui.dropTitle}
              </div>
              <div className="meta">
                {totalPages > 0
                  ? [
                      formatTemplate(ui.fileSummaryPages, { count: totalPages }),
                      formatTemplate(ui.fileSummarySize, { size: formatBytes(lang, fileSize) }),
                      formatTemplate(ui.fileSummaryDims, { w: pageSizePt.w, h: pageSizePt.h }),
                    ].join(' · ')
                  : ui.dropHint}
              </div>
            </div>
          </div>

          <div className="actions" style={{ margin: 0 }}>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleInputChange}
              style={{ display: 'none' }}
              aria-label={ui.choosePdf}
            />
            <button
              type="button"
              className="file-btn"
              disabled={isBusy}
              onClick={() => fileInputRef.current?.click()}
            >
              <IconFileUpload size={18} aria-hidden />
              {ui.choosePdf}
            </button>
            <button
              type="button"
              className="btn"
              disabled={isBusy}
              onClick={handleLoadSample}
            >
              <IconSparkles size={18} aria-hidden />
              {ui.loadSample}
            </button>
            {totalPages > 0 && (
              <button
                type="button"
                className="btn"
                disabled={isBusy}
                onClick={handleClearFile}
                aria-label={ui.clearFile}
              >
                <IconTrash size={18} aria-hidden />
                {ui.clearFile}
              </button>
            )}
          </div>
        </div>

        {progress && (
          <div style={{ marginTop: '14px' }} role="status" aria-live="polite">
            <div className="row" style={{ marginBottom: '6px', fontSize: '13px' }}>
              <span>{progress.label}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {progress.total > 0
                  ? formatPercent(lang, progress.done / progress.total)
                  : formatPercent(lang, 0)}
              </strong>
            </div>
            <progress
              value={progress.done}
              max={Math.max(1, progress.total)}
              style={{ width: '100%', height: '8px', accentColor: 'var(--blue)' }}
            />
          </div>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="panel"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            borderColor: 'var(--risk)',
            color: 'var(--risk)',
            background: '#fff5f5',
          }}
        >
          <IconAlertTriangle size={20} aria-hidden style={{ flexShrink: 0 }} />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && !errorMsg && (
        <div
          role="status"
          aria-live="polite"
          className="meta"
          style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--navy)' }}
        >
          <IconCheck size={16} aria-hidden style={{ color: 'var(--blue)', flexShrink: 0 }} />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Mode Cards */}
      <div>
        <div
          className="field-title"
          style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}
        >
          <IconContrast size={18} aria-hidden />
          {ui.modesHeading}
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            gap: '10px',
          }}
        >
          {GRAYSCALE_MODES.map((modeId) => {
            const info = getModeMeta(modeId, ui);
            const active = options.mode === modeId;
            return (
              <button
                key={modeId}
                type="button"
                aria-pressed={active}
                onClick={() => updateOption('mode', modeId)}
                style={{
                  textAlign: 'start',
                  padding: '12px 14px',
                  borderRadius: '8px',
                  border: active ? '2px solid var(--blue)' : '1px solid var(--border)',
                  background: active ? 'var(--soft)' : '#ffffff',
                  cursor: 'pointer',
                  display: 'grid',
                  gap: '4px',
                  minWidth: 0,
                }}
              >
                <span style={{ fontWeight: 600, fontSize: '14px', color: active ? 'var(--blue)' : 'var(--navy)' }}>
                  {info.name}
                </span>
                <span style={{ fontSize: '12px', lineHeight: 1.4, color: 'var(--slate)' }}>
                  {info.desc}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="split">
        {/* Left: Tone & Export Controls */}
        <div className="stack">
          <div className="panel stack">
            <div
              className="field-title"
              style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
            >
              <IconAdjustments size={18} aria-hidden />
              {ui.controlsHeading}
            </div>

            {options.mode === 'high-contrast-bw' && (
              <Range
                label={ui.labelThreshold}
                value={options.threshold}
                min={60}
                max={220}
                step={1}
                onChange={(v) => updateOption('threshold', v)}
              />
            )}

            {options.mode === 'adaptive-bw' && (
              <>
                <Range
                  label={ui.labelAdaptiveBlock}
                  value={options.adaptiveBlockSize}
                  min={7}
                  max={41}
                  step={2}
                  unit=" px"
                  onChange={(v) => updateOption('adaptiveBlockSize', v)}
                />
                <Range
                  label={ui.labelAdaptiveSensitivity}
                  value={options.adaptiveSensitivity}
                  min={0.02}
                  max={0.35}
                  step={0.01}
                  onChange={(v) => updateOption('adaptiveSensitivity', v)}
                />
              </>
            )}

            <Range
              label={ui.labelContrast}
              value={options.contrast}
              min={-50}
              max={80}
              step={1}
              onChange={(v) => updateOption('contrast', v)}
            />

            <Range
              label={ui.labelGamma}
              value={options.gamma}
              min={0.5}
              max={2.2}
              step={0.05}
              onChange={(v) => updateOption('gamma', v)}
            />

            {!isBinaryMode(options.mode) && (
              <div>
                <Range
                  label={ui.labelWhiteClip}
                  value={options.whiteClip}
                  min={160}
                  max={255}
                  step={1}
                  onChange={(v) => updateOption('whiteClip', v)}
                />
                <div className="meta" style={{ marginTop: '4px' }}>
                  {ui.labelWhiteClipHint}
                </div>
              </div>
            )}

            <label>
              <span>{ui.labelPageRange}</span>
              <input
                type="text"
                dir="ltr"
                value={pageRangeInput}
                placeholder={ui.placeholderPageRange}
                onChange={(e) => setPageRangeInput(e.target.value)}
                disabled={totalPages === 0}
              />
            </label>
            {parsedRange && parsedRange.error && (
              <p role="alert" style={{ margin: 0, fontSize: '13px' }}>
                {parsedRange.error === 'syntax'
                  ? formatTemplate(ui.pageRangeErrorSyntax, {
                      token: parsedRange.invalidToken ?? '',
                    })
                  : parsedRange.error === 'outOfRange'
                    ? formatTemplate(ui.pageRangeErrorRange, {
                        token: parsedRange.invalidToken ?? '',
                        max: totalPages,
                      })
                    : ui.pageRangeErrorEmpty}
              </p>
            )}
            {parsedRange && !parsedRange.error && totalPages > 0 && (
              <div className="meta" style={{ marginTop: '-10px' }}>
                {formatTemplate(ui.pageRangeSelected, {
                  range: parsedRange.normalized,
                  count: parsedRange.pages.length,
                })}
              </div>
            )}

            <div className="pair">
              <label>
                <span>{ui.labelDpi}</span>
                <select
                  value={dpi}
                  onChange={(e) => setDpi(Number(e.target.value) as DpiOption)}
                >
                  {DPI_OPTIONS.map((d) => {
                    const note =
                      d === 96
                        ? ui.dpiNote96
                        : d === 144
                          ? ui.dpiNote144
                          : d === 200
                            ? ui.dpiNote200
                            : ui.dpiNote300;
                    return (
                      <option key={d} value={d}>
                        {d} DPI — {note}
                      </option>
                    );
                  })}
                </select>
              </label>

              <label>
                <span>{ui.labelFormat}</span>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as OutputFormat)}
                >
                  <option value="jpeg">{ui.formatJpeg}</option>
                  <option value="png">{ui.formatPng}</option>
                </select>
              </label>
            </div>

            {totalPages > 0 && dpi !== renderedDpi && (
              <button
                type="button"
                className="btn"
                disabled={isBusy}
                onClick={handleReRenderAtDpi}
              >
                <IconPhoto size={18} aria-hidden />
                {formatTemplate(ui.applyDpiBtn, { dpi })}
              </button>
            )}

            {format === 'jpeg' && (
              <Range
                label={ui.labelJpegQuality}
                value={jpegQuality}
                min={55}
                max={98}
                step={1}
                unit="%"
                onChange={setJpegQuality}
              />
            )}

            <label>
              <span>{ui.labelCostPerPage}</span>
              <input
                type="number"
                dir="ltr"
                min={0.01}
                max={5}
                step={0.01}
                value={costPerPage}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val)) {
                    setCostPerPage(Math.min(5, Math.max(0.01, val)));
                  }
                }}
              />
              <span className="meta">{ui.costHelper}</span>
            </label>

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={!canDownloadPdf}
                onClick={handleDownloadPdf}
              >
                <IconDownload size={18} aria-hidden />
                {ui.downloadPdf}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!activeConverted || isBusy}
                onClick={handleDownloadActivePng}
              >
                <IconPhoto size={18} aria-hidden />
                {ui.downloadPagePng}
              </button>
              <button type="button" className="btn" onClick={handleResetOptions}>
                <IconRestore size={18} aria-hidden />
                {ui.resetControls || common.reset}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Before/After Split Preview & Analytics */}
        <div className="stack">
          <div className="panel stack">
            <div className="row" style={{ gap: '10px', flexWrap: 'wrap' }}>
              <span
                className="field-title"
                style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                <IconArrowsLeftRight size={18} aria-hidden />
                {ui.previewHeading}
              </span>
              {activeColorPage && (
                <span className="meta">
                  {formatTemplate(ui.activePageResolution, {
                    w: activeColorPage.widthPx,
                    h: activeColorPage.heightPx,
                    dpi: renderedDpi,
                  })}
                </span>
              )}
            </div>

            {!activeColorPage || !activeConverted ? (
              <div
                className="preview"
                style={{ padding: '36px 24px', textAlign: 'center', gap: '12px' }}
              >
                <IconPalette size={38} aria-hidden style={{ color: 'var(--blue)', opacity: 0.7 }} />
                <div style={{ fontWeight: 600, color: 'var(--navy)', fontSize: '16px' }}>
                  {ui.emptyPreviewTitle}
                </div>
                <p style={{ maxWidth: '46ch', color: 'var(--slate)', margin: 0 }}>
                  {ui.emptyPreviewBody}
                </p>
                <button
                  type="button"
                  className="btn primary"
                  disabled={isBusy}
                  onClick={handleLoadSample}
                >
                  <IconSparkles size={18} aria-hidden />
                  {ui.loadSample}
                </button>
              </div>
            ) : (
              <>
                {renderedPages.length > 1 && (
                  <div className="row" style={{ gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn"
                      style={{ minHeight: '38px', padding: '6px 12px' }}
                      disabled={activeIndex <= 0}
                      onClick={() => {
                        if (activeIndex > 0) {
                          setActivePageNum(renderedPages[activeIndex - 1].pageNumber);
                        }
                      }}
                    >
                      {ui.prevPage}
                    </button>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatTemplate(ui.pageIndicator, {
                        current: activeColorPage.pageNumber,
                        total: renderedPages.length,
                      })}
                    </span>
                    <button
                      type="button"
                      className="btn"
                      style={{ minHeight: '38px', padding: '6px 12px' }}
                      disabled={activeIndex >= renderedPages.length - 1}
                      onClick={() => {
                        if (activeIndex < renderedPages.length - 1) {
                          setActivePageNum(renderedPages[activeIndex + 1].pageNumber);
                        }
                      }}
                    >
                      {ui.nextPage}
                    </button>
                  </div>
                )}

                <div
                  ref={sliderBoxRef}
                  onPointerDown={handleSliderPointerDown}
                  onPointerMove={handleSliderPointerMove}
                  style={{
                    position: 'relative',
                    width: '100%',
                    maxWidth: '520px',
                    margin: '0 auto',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    border: '1px solid var(--border)',
                    background: '#ffffff',
                    touchAction: 'none',
                    userSelect: 'none',
                    cursor: 'ew-resize',
                    aspectRatio: `${activeColorPage.widthPx} / ${activeColorPage.heightPx}`,
                  }}
                >
                  <img
                    src={activeColorPage.colorDataUrl}
                    alt={ui.beforeLabel}
                    draggable={false}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      display: 'block',
                      pointerEvents: 'none',
                    }}
                  />
                  <img
                    src={activeConverted.dataUrl}
                    alt={ui.afterLabel}
                    draggable={false}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      display: 'block',
                      pointerEvents: 'none',
                      clipPath: isRtl
                        ? `inset(0 ${splitPos}% 0 0)`
                        : `inset(0 0 0 ${splitPos}%)`,
                    }}
                  />

                  {/* Corner Badges */}
                  <span
                    style={{
                      position: 'absolute',
                      top: '10px',
                      insetInlineStart: '10px',
                      padding: '3px 8px',
                      borderRadius: '4px',
                      fontSize: '11px',
                      fontWeight: 600,
                      background: 'rgba(16, 42, 67, 0.82)',
                      color: '#ffffff',
                      pointerEvents: 'none',
                    }}
                  >
                    {ui.beforeLabel}
                  </span>
                  <span
                    style={{
                      position: 'absolute',
                      top: '10px',
                      insetInlineEnd: '10px',
                      padding: '3px 8px',
                      borderRadius: '4px',
                      fontSize: '11px',
                      fontWeight: 600,
                      background: 'rgba(29, 78, 216, 0.9)',
                      color: '#ffffff',
                      pointerEvents: 'none',
                    }}
                  >
                    {ui.afterLabel}
                  </span>

                  {/* Divider Line & Handle */}
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      insetInlineStart: `${splitPos}%`,
                      width: '2px',
                      background: 'var(--blue)',
                      transform: isRtl ? 'translateX(50%)' : 'translateX(-50%)',
                      pointerEvents: 'none',
                    }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        width: '32px',
                        height: '32px',
                        borderRadius: '999px',
                        background: 'var(--blue)',
                        color: '#ffffff',
                        display: 'grid',
                        placeItems: 'center',
                        boxShadow: '0 2px 6px rgba(16, 42, 67, 0.3)',
                      }}
                    >
                      <IconArrowsLeftRight size={16} aria-hidden />
                    </div>
                  </div>
                </div>

                <Range
                  label={ui.splitSliderLabel}
                  value={splitPos}
                  min={0}
                  max={100}
                  step={1}
                  unit="%"
                  onChange={setSplitPos}
                />
              </>
            )}
          </div>

          {/* Ink & Toner Coverage Analytics */}
          {activeConverted && (
            <div className="panel stack">
              <div className="row" style={{ gap: '8px', flexWrap: 'wrap' }}>
                <span className="field-title">{ui.analyticsHeading}</span>
                {allMetrics.length > 1 && (
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="btn"
                      aria-pressed={metricsScope === 'active'}
                      style={{ minHeight: '34px', padding: '4px 10px', fontSize: '12px' }}
                      onClick={() => setMetricsScope('active')}
                    >
                      {ui.toggleActiveScope}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      aria-pressed={metricsScope === 'all'}
                      style={{ minHeight: '34px', padding: '4px 10px', fontSize: '12px' }}
                      onClick={() => setMetricsScope('all')}
                    >
                      {ui.toggleAllScope}
                    </button>
                  </div>
                )}
              </div>

              <div className="meta" style={{ marginTop: '-10px' }}>
                {showActiveMetrics
                  ? formatTemplate(ui.scopeActivePage, { page: activeConverted.pageNumber })
                  : formatTemplate(ui.scopeAllPages, { count: allMetrics.length })}
              </div>

              <div>
                <div className="meta">{ui.statInkSavedLabel}</div>
                <span className="stat" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatPercent(lang, displayedInk.savedPercent)}
                </span>
              </div>

              <div className="pair">
                <div
                  style={{
                    background: '#ffffff',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    padding: '12px',
                  }}
                >
                  <div className="meta">{ui.statColorCoverageLabel}</div>
                  <div style={{ fontSize: '20px', fontWeight: 650, color: 'var(--navy)', fontVariantNumeric: 'tabular-nums' }}>
                    {formatPctNum(displayedInk.colorTotal)}
                  </div>
                </div>
                <div
                  style={{
                    background: '#ffffff',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    padding: '12px',
                  }}
                >
                  <div className="meta">{ui.statGrayCoverageLabel}</div>
                  <div style={{ fontSize: '20px', fontWeight: 650, color: 'var(--blue)', fontVariantNumeric: 'tabular-nums' }}>
                    {formatPctNum(displayedInk.grayK)}
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))',
                  gap: '10px',
                }}
              >
                <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: '8px', padding: '10px' }}>
                  <div className="meta">{ui.statCost100Color}</div>
                  <div style={{ fontWeight: 650, color: 'var(--navy)', fontVariantNumeric: 'tabular-nums' }}>
                    {formatMoney(displayedInk.colorCost100)}
                  </div>
                </div>
                <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: '8px', padding: '10px' }}>
                  <div className="meta">{ui.statCost100Gray}</div>
                  <div style={{ fontWeight: 650, color: 'var(--navy)', fontVariantNumeric: 'tabular-nums' }}>
                    {formatMoney(displayedInk.grayCost100)}
                  </div>
                </div>
                <div style={{ background: 'var(--soft)', border: '1px solid var(--blue)', borderRadius: '8px', padding: '10px' }}>
                  <div className="meta">{ui.statCost100Saved}</div>
                  <div style={{ fontWeight: 700, color: 'var(--blue)', fontVariantNumeric: 'tabular-nums' }}>
                    {formatMoney(displayedInk.savings100)}
                  </div>
                </div>
              </div>

              {/* CMYK vs Pure K-Only SVG Chart */}
              <div>
                <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--navy)', marginBottom: '8px' }}>
                  {ui.inkChartTitle}
                </div>
                <svg
                  role="img"
                  aria-label={formatTemplate(ui.inkChartAria, {
                    color: formatNumber(lang, displayedInk.colorTotal, { maximumFractionDigits: 1 }),
                    gray: formatNumber(lang, displayedInk.grayK, { maximumFractionDigits: 1 }),
                  })}
                  viewBox="0 0 460 92"
                  style={{
                    width: '100%',
                    height: 'auto',
                    display: 'block',
                    direction: 'ltr',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {/* Color CMYK row */}
                  <text x="0" y="25" fontSize="11.5" fontWeight="600" fill="#102a43">
                    {ui.inkChartBeforeRow}
                  </text>
                  <rect x="98" y="10" width={chartTrackW} height="22" rx="4" fill="#e6ecf2" />
                  <rect x="98" y="10" width={Math.max(0, cWidth)} height="22" fill="#06b6d4" />
                  <rect x={98 + cWidth} y="10" width={Math.max(0, mWidth)} height="22" fill="#ec4899" />
                  <rect x={98 + cWidth + mWidth} y="10" width={Math.max(0, yWidth)} height="22" fill="#eab308" />
                  <rect
                    x={98 + cWidth + mWidth + yWidth}
                    y="10"
                    width={Math.max(0, kWidth)}
                    height="22"
                    fill="#1e293b"
                  />
                  <text x="406" y="25" fontSize="11.5" fontWeight="600" fill="#102a43">
                    {formatPctNum(displayedInk.colorTotal)}
                  </text>

                  {/* Pure K-only row */}
                  <text x="0" y="65" fontSize="11.5" fontWeight="600" fill="#102a43">
                    {ui.inkChartAfterRow}
                  </text>
                  <rect x="98" y="50" width={chartTrackW} height="22" rx="4" fill="#e6ecf2" />
                  <rect x="98" y="50" width={Math.max(0, outKWidth)} height="22" rx="4" fill="#1d4ed8" />
                  <text x="406" y="65" fontSize="11.5" fontWeight="600" fill="#1d4ed8">
                    {formatPctNum(displayedInk.grayK)}
                  </text>
                </svg>
                <div
                  className="meta"
                  style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginTop: '6px' }}
                >
                  <span>
                    <span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: '#06b6d4', marginInlineEnd: 5 }} />
                    {ui.channelC}: {formatPctNum(displayedInk.cmyk.c)}
                  </span>
                  <span>
                    <span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: '#ec4899', marginInlineEnd: 5 }} />
                    {ui.channelM}: {formatPctNum(displayedInk.cmyk.m)}
                  </span>
                  <span>
                    <span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: '#eab308', marginInlineEnd: 5 }} />
                    {ui.channelY}: {formatPctNum(displayedInk.cmyk.y)}
                  </span>
                  <span>
                    <span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: '#1e293b', marginInlineEnd: 5 }} />
                    {ui.channelK}: {formatPctNum(displayedInk.cmyk.k)}
                  </span>
                </div>
              </div>

              {/* 16-Bucket Luminance Histogram SVG */}
              {activeHistogram && (
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--navy)', marginBottom: '8px' }}>
                    {ui.histChartTitle}
                  </div>
                  <svg
                    role="img"
                    aria-label={ui.histChartAria}
                    viewBox="0 0 460 142"
                    style={{
                      width: '100%',
                      height: 'auto',
                      display: 'block',
                      direction: 'ltr',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    <line x1="12" y1="118" x2="448" y2="118" stroke="#cbd5e1" strokeWidth="1" />
                    {activeHistogram.colorBins.map((cVal, idx) => {
                      const gVal = activeHistogram.grayBins[idx] ?? 0;
                      const maxVal = Math.max(1, activeHistogram.maxCount);
                      const slotW = 436 / 16;
                      const xBase = 12 + idx * slotW + 2;
                      const barW = slotW - 4;
                      const cH = (cVal / maxVal) * 102;
                      const gH = (gVal / maxVal) * 102;
                      return (
                        <g key={idx}>
                          <rect
                            x={xBase}
                            y={118 - cH}
                            width={barW}
                            height={Math.max(0, cH)}
                            rx="2"
                            fill="#93c5fd"
                            opacity="0.7"
                          />
                          <rect
                            x={xBase + barW * 0.22}
                            y={118 - gH}
                            width={barW * 0.56}
                            height={Math.max(0, gH)}
                            rx="2"
                            fill="#102a43"
                            opacity="0.88"
                          />
                        </g>
                      );
                    })}
                    <text x="12" y="135" fontSize="10.5" fill="#475569">
                      {ui.histAxisDark}
                    </text>
                    <text x="230" y="135" fontSize="10.5" fill="#475569" textAnchor="middle">
                      {ui.histAxisMid}
                    </text>
                    <text x="448" y="135" fontSize="10.5" fill="#475569" textAnchor="end">
                      {ui.histAxisLight}
                    </text>
                  </svg>
                  <div
                    className="meta"
                    style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginTop: '6px' }}
                  >
                    <span>
                      <span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: '#93c5fd', marginInlineEnd: 5 }} />
                      {ui.histLegendBefore}
                    </span>
                    <span>
                      <span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: '#102a43', marginInlineEnd: 5 }} />
                      {ui.histLegendAfter}
                    </span>
                    <span>
                      {formatTemplate(ui.chipPureWhite, {
                        pct: formatPercent(lang, displayedInk.pureWhite),
                      })}
                    </span>
                    <span>
                      {formatTemplate(ui.chipPureBlack, {
                        pct: formatPercent(lang, displayedInk.pureBlack),
                      })}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Per-Page Breakdown Table */}
      {allMetrics.length > 0 && (
        <div className="panel stack">
          <div className="field-title">{ui.tableHeading}</div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colPage}</th>
                  <th>{ui.colColorInk}</th>
                  <th>{ui.colGrayInk}</th>
                  <th>{ui.colSaved}</th>
                  <th>{ui.colWhite}</th>
                </tr>
              </thead>
              <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                {allMetrics.map((m) => (
                  <tr
                    key={m.pageNumber}
                    style={{
                      background:
                        m.pageNumber === activeColorPage?.pageNumber ? 'var(--soft)' : undefined,
                      cursor: 'pointer',
                    }}
                    onClick={() => setActivePageNum(m.pageNumber)}
                  >
                    <td>{m.pageNumber}</td>
                    <td>{formatPctNum(m.ink.colorCmyk.total)}</td>
                    <td>{formatPctNum(m.ink.grayK)}</td>
                    <td style={{ color: 'var(--blue)', fontWeight: 600 }}>
                      {formatPercent(lang, m.ink.savedPercent)}
                    </td>
                    <td>{formatPercent(lang, m.histogram.pureWhiteShare)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
