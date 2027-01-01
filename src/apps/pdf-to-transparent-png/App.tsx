import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconEye,
  IconFileTypePdf,
  IconPalette,
  IconPhoto,
  IconRestore,
  IconScissors,
  IconSparkles,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BACKDROP_PRESETS,
  DEFAULT_DPI,
  DEFAULT_EXTRACT_OPTIONS,
  DPI_OPTIONS,
  estimateEffectiveResolution,
  EXTRACT_MODES,
  MAX_FEATHER,
  MAX_PDF_BYTES,
  MAX_TOLERANCE,
  MAX_TRIM_PADDING,
  MIN_FEATHER,
  MIN_TOLERANCE,
  MIN_TRIM_PADDING,
  normalizeHexColor,
  parsePageRange,
  processPagePixels,
  RECOLOR_SWATCHES,
  rgbToHex,
  sanitizeZipFilename,
  type BackdropPreset,
  type DpiOption,
  type ExtractMode,
  type ExtractOptions,
  type ProcessedPageResult,
} from './transparentPng';
import {
  exportPagesAsZip,
  exportSinglePagePng,
  generateSamplePdfBytes,
  inspectPdfBytes,
  PdfOpsError,
  renderPreviewPage,
  SAMPLE_PDF_FILENAME,
  type LoadedPdfSummary,
  type RenderedPageBuffer,
} from './pdfOps';
// A linked file, not <style>: it is cached and a stricter style-src can't block it.
// ?url keeps these rules, including any print rules, off every other tool page.
import stylesheetUrl from './App.css?url&no-inline';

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

function downloadBytes(bytes: Uint8Array, filename: string, mimeType: string): void {
  const blob = new Blob([new Uint8Array(bytes)], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function mapOpsError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof PdfOpsError) {
    if (err.code === 'encrypted') return ui.errorEncrypted;
    if (err.code === 'corrupt') return ui.errorCorrupt;
    if (err.code === 'canvas') return ui.errorCanvas;
  }
  return ui.errorFailed;
}

function getBackdropLabel(preset: BackdropPreset, ui: Record<string, string>): string {
  switch (preset) {
    case 'checker-light':
      return ui.backdropCheckerLight;
    case 'checker-dark':
      return ui.backdropCheckerDark;
    case 'solid-black':
      return ui.backdropBlack;
    case 'solid-white':
      return ui.backdropWhite;
    case 'vivid-teal':
      return ui.backdropTeal;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadTokenRef = useRef<number>(0);

  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfName, setPdfName] = useState<string>('');
  const [pdfSummary, setPdfSummary] = useState<LoadedPdfSummary | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageRangeInput, setPageRangeInput] = useState<string>('');

  const [options, setOptions] = useState<ExtractOptions>(DEFAULT_EXTRACT_OPTIONS);
  const [keyHexDraft, setKeyHexDraft] = useState<string>(DEFAULT_EXTRACT_OPTIONS.keyColor);
  const [dpi, setDpi] = useState<DpiOption>(DEFAULT_DPI);
  const [backdrop, setBackdrop] = useState<BackdropPreset>('checker-light');
  const [eyedropperActive, setEyedropperActive] = useState<boolean>(false);

  const [renderedBuffer, setRenderedBuffer] = useState<RenderedPageBuffer | null>(null);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [exportState, setExportState] = useState<{
    kind: 'idle' | 'png' | 'zip';
    current: number;
    total: number;
  }>({ kind: 'idle', current: 0, total: 0 });

  const totalPages = pdfSummary?.pageCount ?? 0;

  const parsedRange = useMemo(() => {
    if (totalPages < 1) return { pages: [] as number[], error: null };
    return parsePageRange(pageRangeInput, totalPages);
  }, [pageRangeInput, totalPages]);

  const rangeErrorText = useMemo(() => {
    if (!parsedRange.error || totalPages < 1) return null;
    if (parsedRange.error === 'syntax') return ui.errorRangeSyntax;
    if (parsedRange.error === 'out-of-range') {
      return formatTemplate(ui.errorRangeBounds, { total: totalPages });
    }
    return ui.errorRangeEmpty;
  }, [parsedRange.error, totalPages, ui]);

  const activePageInfo = useMemo(() => {
    if (!pdfSummary) return null;
    return pdfSummary.pages.find((p) => p.pageNumber === currentPage) ?? pdfSummary.pages[0] ?? null;
  }, [pdfSummary, currentPage]);

  const effectiveRes = useMemo(() => {
    if (!activePageInfo) return null;
    return estimateEffectiveResolution(dpi, activePageInfo.widthPt, activePageInfo.heightPt);
  }, [activePageInfo, dpi]);

  const loadPdfData = useCallback(
    async (rawBytes: Uint8Array, name: string) => {
      const token = ++loadTokenRef.current;
      setErrorMessage(null);
      setStatusMessage(null);
      setEyedropperActive(false);

      if (rawBytes.byteLength > MAX_PDF_BYTES) {
        setErrorMessage(ui.errorFileSize);
        return;
      }

      setIsLoadingDoc(true);
      try {
        const cloned = new Uint8Array(rawBytes);
        const summary = await inspectPdfBytes(cloned);
        if (loadTokenRef.current !== token) return;
        setPdfBytes(cloned);
        setPdfName(name);
        setPdfSummary(summary);
        setCurrentPage(1);
        setPageRangeInput('');
        setRenderedBuffer(null);
      } catch (err) {
        if (loadTokenRef.current !== token) return;
        setErrorMessage(mapOpsError(err, ui));
      } finally {
        if (loadTokenRef.current === token) {
          setIsLoadingDoc(false);
        }
      }
    },
    [ui],
  );

  const handleFileSelected = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setErrorMessage(null);
      setStatusMessage(null);
      if (!isLikelyPdf(file)) {
        setErrorMessage(ui.errorFileType);
        return;
      }
      if (file.size > MAX_PDF_BYTES) {
        setErrorMessage(ui.errorFileSize);
        return;
      }
      try {
        const buffer = await file.arrayBuffer();
        await loadPdfData(new Uint8Array(buffer), file.name);
      } catch {
        setErrorMessage(ui.errorFailed);
      }
    },
    [loadPdfData, ui],
  );

  const handleInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      void handleFileSelected(file);
    },
    [handleFileSelected],
  );

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();
      setIsDragging(false);
      const file = event.dataTransfer.files?.[0];
      void handleFileSelected(file);
    },
    [handleFileSelected],
  );

  const handleLoadSample = useCallback(async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsLoadingDoc(true);
    try {
      const sampleBytes = await generateSamplePdfBytes();
      await loadPdfData(sampleBytes, SAMPLE_PDF_FILENAME);
    } catch (err) {
      setErrorMessage(mapOpsError(err, ui));
      setIsLoadingDoc(false);
    }
  }, [loadPdfData, ui]);

  const handleClearPdf = useCallback(() => {
    loadTokenRef.current += 1;
    setPdfBytes(null);
    setPdfName('');
    setPdfSummary(null);
    setCurrentPage(1);
    setPageRangeInput('');
    setRenderedBuffer(null);
    setEyedropperActive(false);
    setErrorMessage(null);
    setStatusMessage(null);
  }, []);

  const handleResetSettings = useCallback(() => {
    setOptions(DEFAULT_EXTRACT_OPTIONS);
    setKeyHexDraft(DEFAULT_EXTRACT_OPTIONS.keyColor);
    setDpi(DEFAULT_DPI);
    setBackdrop('checker-light');
    setEyedropperActive(false);
    setStatusMessage(null);
  }, []);

  // Re-render page preview whenever the source PDF, current page, or canvas mode changes.
  const transparentCanvas = options.mode === 'native';
  useEffect(() => {
    if (!pdfBytes || totalPages < 1) {
      setRenderedBuffer(null);
      return;
    }

    const cancelledState = { cancelled: false };
    setIsRendering(true);
    setErrorMessage(null);

    void renderPreviewPage(pdfBytes, currentPage, transparentCanvas)
      .then((buf) => {
        if (!cancelledState.cancelled) {
          setRenderedBuffer(buf);
        }
      })
      .catch((err) => {
        if (!cancelledState.cancelled) {
          setErrorMessage(mapOpsError(err, ui));
        }
      })
      .finally(() => {
        if (!cancelledState.cancelled) {
          setIsRendering(false);
        }
      });

    return () => {
      cancelledState.cancelled = true;
    };
  }, [pdfBytes, currentPage, totalPages, transparentCanvas, ui]);

  // Compute live extracted pixels & metrics instantaneously from cached preview buffer.
  const previewResult = useMemo<ProcessedPageResult | null>(() => {
    if (!renderedBuffer) return null;
    return processPagePixels(
      renderedBuffer.imageData.data,
      renderedBuffer.widthPx,
      renderedBuffer.heightPx,
      options,
    );
  }, [renderedBuffer, options]);

  // Paint the processed preview pixels onto the visible canvas.
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !previewResult) return;
    canvas.width = previewResult.outputWidth;
    canvas.height = previewResult.outputHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const copy = new Uint8ClampedArray(previewResult.pixels);
    const imgData = new ImageData(copy, previewResult.outputWidth, previewResult.outputHeight);
    ctx.putImageData(imgData, 0, 0);
  }, [previewResult]);

  // Click-to-sample eyedropper maps canvas click back onto the uncropped original rendered buffer.
  const handleCanvasClick = useCallback(
    (event: ReactMouseEvent<HTMLCanvasElement>) => {
      if (!eyedropperActive || !renderedBuffer || !previewResult) return;
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const relX = (event.clientX - rect.left) / rect.width;
      const relY = (event.clientY - rect.top) / rect.height;

      const outX = Math.max(
        0,
        Math.min(previewResult.outputWidth - 1, Math.floor(relX * previewResult.outputWidth)),
      );
      const outY = Math.max(
        0,
        Math.min(previewResult.outputHeight - 1, Math.floor(relY * previewResult.outputHeight)),
      );

      const srcX = Math.max(
        0,
        Math.min(renderedBuffer.widthPx - 1, previewResult.trimmedBounds.x + outX),
      );
      const srcY = Math.max(
        0,
        Math.min(renderedBuffer.heightPx - 1, previewResult.trimmedBounds.y + outY),
      );

      const offset = (srcY * renderedBuffer.widthPx + srcX) * 4;
      const r = renderedBuffer.imageData.data[offset];
      const g = renderedBuffer.imageData.data[offset + 1];
      const b = renderedBuffer.imageData.data[offset + 2];
      const hex = rgbToHex(r, g, b);

      setOptions((prev) => ({ ...prev, mode: 'knockout', keyColor: hex }));
      setKeyHexDraft(hex);
      setEyedropperActive(false);
    },
    [eyedropperActive, renderedBuffer, previewResult],
  );

  const handleModeChange = useCallback((mode: ExtractMode) => {
    setOptions((prev) => ({ ...prev, mode }));
    if (mode !== 'knockout') {
      setEyedropperActive(false);
    }
  }, []);

  const handleKeyHexInput = useCallback((raw: string) => {
    setKeyHexDraft(raw);
    const cleaned = raw.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(cleaned) || /^[0-9a-fA-F]{6}$/.test(cleaned)) {
      const normalized = normalizeHexColor(raw);
      setOptions((prev) => ({ ...prev, keyColor: normalized }));
    }
  }, []);

  const handleKeyHexBlur = useCallback(() => {
    const normalized = normalizeHexColor(keyHexDraft, options.keyColor);
    setKeyHexDraft(normalized);
    setOptions((prev) => ({ ...prev, keyColor: normalized }));
  }, [keyHexDraft, options.keyColor]);

  const handleExportActivePng = useCallback(async () => {
    if (!pdfBytes || totalPages < 1) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setExportState({ kind: 'png', current: 1, total: 1 });
    try {
      const result = await exportSinglePagePng(
        pdfBytes,
        pdfName,
        currentPage,
        totalPages,
        dpi,
        options,
      );
      downloadBytes(result.bytes, result.filename, 'image/png');
      setStatusMessage(
        formatTemplate(ui.exportDonePng, {
          filename: result.filename,
          size: formatBytes(lang, result.bytes.byteLength),
        }),
      );
    } catch (err) {
      setErrorMessage(mapOpsError(err, ui));
    } finally {
      setExportState({ kind: 'idle', current: 0, total: 0 });
    }
  }, [pdfBytes, pdfName, currentPage, totalPages, dpi, options, ui, lang]);

  const handleExportAllZip = useCallback(async () => {
    if (!pdfBytes || totalPages < 1 || parsedRange.error || parsedRange.pages.length === 0) return;
    setErrorMessage(null);
    setStatusMessage(null);
    const pages = parsedRange.pages;
    setExportState({ kind: 'zip', current: 0, total: pages.length });
    try {
      const result = await exportPagesAsZip(
        pdfBytes,
        pdfName,
        pages,
        totalPages,
        dpi,
        options,
        (current, total) => setExportState({ kind: 'zip', current, total }),
      );
      const zipName = sanitizeZipFilename(pdfName);
      downloadBytes(result.bytes, zipName, 'application/zip');
      setStatusMessage(
        formatTemplate(ui.exportDoneZip, {
          filename: zipName,
          count: formatNumber(lang, result.fileCount),
          size: formatBytes(lang, result.totalBytes),
        }),
      );
    } catch (err) {
      setErrorMessage(mapOpsError(err, ui));
    } finally {
      setExportState({ kind: 'idle', current: 0, total: 0 });
    }
  }, [pdfBytes, pdfName, totalPages, parsedRange, dpi, options, ui, lang]);

  const isExporting = exportState.kind !== 'idle';
  const scaledOutputDims = useMemo(() => {
    if (!previewResult || !effectiveRes) return null;
    if (!previewResult.wasTrimmed) {
      return { width: effectiveRes.widthPx, height: effectiveRes.heightPx };
    }
    const rx = previewResult.outputWidth / previewResult.sourceWidth;
    const ry = previewResult.outputHeight / previewResult.sourceHeight;
    return {
      width: Math.max(1, Math.round(effectiveRes.widthPx * rx)),
      height: Math.max(1, Math.round(effectiveRes.heightPx * ry)),
    };
  }, [previewResult, effectiveRes]);

  const PrevIcon = dir === 'rtl' ? IconChevronRight : IconChevronLeft;
  const NextIcon = dir === 'rtl' ? IconChevronLeft : IconChevronRight;

  return (
    <div className="stack ptp-root" dir={dir}>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="ptp-file-input"
        onChange={handleInputChange}
        aria-label={ui.choosePdf}
      />

      {errorMessage && (
        <div className="panel ptp-alert" role="alert">
          <IconAlertTriangle size={18} aria-hidden />
          <span>{errorMessage}</span>
        </div>
      )}

      {statusMessage && (
        <div className="panel ptp-status" role="status" aria-live="polite">
          <IconCheck size={18} aria-hidden />
          <span>{statusMessage}</span>
        </div>
      )}

      {!pdfBytes || !pdfSummary ? (
        <section className="panel stack ptp-empty">
          <div
            className={`ptp-dropzone ${isDragging ? 'is-dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={handleDrop}
          >
            <div className="ptp-drop-icon" aria-hidden>
              <IconFileTypePdf size={36} />
            </div>
            <p className="ptp-drop-title">{ui.dropTitle}</p>
            <p className="meta">{ui.dropHint}</p>
            <div className="actions ptp-drop-actions">
              <button
                type="button"
                className="btn primary"
                disabled={isLoadingDoc}
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={18} aria-hidden />
                {ui.choosePdf}
              </button>
              <button
                type="button"
                className="btn"
                disabled={isLoadingDoc}
                onClick={() => void handleLoadSample()}
              >
                <IconSparkles size={18} aria-hidden />
                {ui.loadSample}
              </button>
            </div>
          </div>

          <div className="ptp-sample-strip">
            <span className="ptp-badge">{ui.sampleBadge}</span>
            <span className="meta">{ui.sampleHint}</span>
          </div>
          <p className="meta ptp-privacy">{ui.privacyNote}</p>
        </section>
      ) : (
        <>
          {/* File summary & page navigation bar */}
          <section className="panel ptp-topbar">
            <div className="ptp-file-meta">
              <IconFileTypePdf size={22} aria-hidden className="ptp-file-icon" />
              <div className="ptp-file-text">
                <strong className="ptp-file-name" dir="ltr">
                  {pdfName}
                </strong>
                <span className="meta">
                  {formatBytes(lang, pdfBytes.byteLength)} ·{' '}
                  {formatTemplate(ui.pageOf, {
                    current: formatNumber(lang, currentPage),
                    total: formatNumber(lang, totalPages),
                  })}
                </span>
              </div>
            </div>

            <div className="actions ptp-topbar-actions">
              {totalPages > 1 && (
                <div className="ptp-pager" role="group" aria-label={ui.pageNavLabel}>
                  <button
                    type="button"
                    className="btn"
                    disabled={currentPage <= 1}
                    aria-label={ui.prevPage}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    <PrevIcon size={17} aria-hidden />
                  </button>
                  <span className="ptp-pager-text">
                    {formatTemplate(ui.pageOf, {
                      current: formatNumber(lang, currentPage),
                      total: formatNumber(lang, totalPages),
                    })}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    disabled={currentPage >= totalPages}
                    aria-label={ui.nextPage}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <NextIcon size={17} aria-hidden />
                  </button>
                </div>
              )}

              <button
                type="button"
                className="btn"
                disabled={isExporting || isLoadingDoc}
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={17} aria-hidden />
                {ui.replacePdf}
              </button>
              <button
                type="button"
                className="btn"
                disabled={isExporting}
                onClick={handleClearPdf}
                aria-label={common.reset}
              >
                <IconX size={17} aria-hidden />
              </button>
            </div>
          </section>

          {/* Main split workspace */}
          <div className="split ptp-workspace">
            {/* Controls column */}
            <aside className="panel stack ptp-controls">
              <div className="row ptp-section-head">
                <span className="ptp-section-label">
                  <IconAdjustments size={17} aria-hidden />
                  {ui.modeHeading}
                </span>
                <button
                  type="button"
                  className="btn ptp-reset-btn"
                  onClick={handleResetSettings}
                >
                  <IconRestore size={15} aria-hidden />
                  {ui.resetControls}
                </button>
              </div>

              <div className="ptp-mode-grid" role="radiogroup" aria-label={ui.modeHeading}>
                {EXTRACT_MODES.map((mode) => {
                  const active = options.mode === mode;
                  const title = mode === 'native' ? ui.modeNative : ui.modeKnockout;
                  const desc = mode === 'native' ? ui.modeNativeDesc : ui.modeKnockoutDesc;
                  return (
                    <button
                      key={mode}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`ptp-mode-card ${active ? 'is-active' : ''}`}
                      onClick={() => handleModeChange(mode)}
                    >
                      <strong>{title}</strong>
                      <span className="meta">{desc}</span>
                    </button>
                  );
                })}
              </div>

              {options.mode === 'knockout' && (
                <div className="stack ptp-subpanel">
                  <div className="ptp-color-row">
                    <label className="ptp-field-label" htmlFor="ptp-key-color">
                      {ui.keyColorLabel}
                    </label>
                    <div className="ptp-color-inputs">
                      <input
                        id="ptp-key-color"
                        type="color"
                        className="ptp-color-swatch"
                        value={options.keyColor}
                        onChange={(e) => {
                          const normalized = normalizeHexColor(e.target.value);
                          setOptions((prev) => ({ ...prev, keyColor: normalized }));
                          setKeyHexDraft(normalized);
                        }}
                      />
                      <input
                        type="text"
                        dir="ltr"
                        className="ptp-hex-input"
                        value={keyHexDraft}
                        aria-label={ui.keyColorHex}
                        maxLength={7}
                        onChange={(e) => handleKeyHexInput(e.target.value)}
                        onBlur={handleKeyHexBlur}
                      />
                      <button
                        type="button"
                        className={`btn ptp-pick-btn ${eyedropperActive ? 'primary' : ''}`}
                        onClick={() => setEyedropperActive((prev) => !prev)}
                      >
                        <IconEye size={16} aria-hidden />
                        {eyedropperActive ? ui.eyedropperActive : ui.eyedropperStart}
                      </button>
                    </div>
                    {eyedropperActive && <span className="meta">{ui.eyedropperHint}</span>}
                  </div>

                  <Range
                    label={ui.toleranceLabel}
                    value={options.tolerance}
                    min={MIN_TOLERANCE}
                    max={MAX_TOLERANCE}
                    onChange={(val) => setOptions((prev) => ({ ...prev, tolerance: val }))}
                  />
                  <Range
                    label={ui.featherLabel}
                    value={options.feather}
                    min={MIN_FEATHER}
                    max={MAX_FEATHER}
                    onChange={(val) => setOptions((prev) => ({ ...prev, feather: val }))}
                  />

                  <label className="ptp-check">
                    <input
                      type="checkbox"
                      checked={options.decontaminate}
                      onChange={(e) =>
                        setOptions((prev) => ({ ...prev, decontaminate: e.target.checked }))
                      }
                    />
                    <span>
                      <strong>{ui.decontaminateLabel}</strong>
                      <span className="meta">{ui.decontaminateHint}</span>
                    </span>
                  </label>
                </div>
              )}

              {/* Ink Recolor */}
              <div className="stack ptp-divider-top">
                <span className="ptp-section-label">
                  <IconPalette size={17} aria-hidden />
                  {ui.recolorHeading}
                </span>
                <label className="ptp-check">
                  <input
                    type="checkbox"
                    checked={options.recolorEnabled}
                    onChange={(e) =>
                      setOptions((prev) => ({ ...prev, recolorEnabled: e.target.checked }))
                    }
                  />
                  <span>
                    <strong>{ui.recolorToggle}</strong>
                    <span className="meta">{ui.recolorHint}</span>
                  </span>
                </label>

                {options.recolorEnabled && (
                  <div className="ptp-swatch-row">
                    <input
                      type="color"
                      className="ptp-color-swatch"
                      aria-label={ui.recolorColorLabel}
                      value={options.recolorColor}
                      onChange={(e) =>
                        setOptions((prev) => ({
                          ...prev,
                          recolorColor: normalizeHexColor(e.target.value),
                        }))
                      }
                    />
                    {RECOLOR_SWATCHES.map((swatch) => {
                      const active = options.recolorColor === swatch;
                      return (
                        <button
                          key={swatch}
                          type="button"
                          className={`ptp-dot-swatch ${active ? 'is-active' : ''}`}
                          style={{ backgroundColor: swatch }}
                          aria-label={swatch}
                          aria-pressed={active}
                          onClick={() =>
                            setOptions((prev) => ({ ...prev, recolorColor: swatch }))
                          }
                        />
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Auto-Trim */}
              <div className="stack ptp-divider-top">
                <span className="ptp-section-label">
                  <IconScissors size={17} aria-hidden />
                  {ui.trimHeading}
                </span>
                <label className="ptp-check">
                  <input
                    type="checkbox"
                    checked={options.autoTrim}
                    onChange={(e) =>
                      setOptions((prev) => ({ ...prev, autoTrim: e.target.checked }))
                    }
                  />
                  <span>
                    <strong>{ui.autoTrimToggle}</strong>
                  </span>
                </label>
                {options.autoTrim && (
                  <Range
                    label={ui.trimPaddingLabel}
                    value={options.trimPaddingPx}
                    min={MIN_TRIM_PADDING}
                    max={MAX_TRIM_PADDING}
                    unit=" px"
                    onChange={(val) => setOptions((prev) => ({ ...prev, trimPaddingPx: val }))}
                  />
                )}
              </div>

              {/* Output DPI & Batch Page Range */}
              <div className="stack ptp-divider-top">
                <span className="ptp-field-label">{ui.dpiLabel}</span>
                <div className="ptp-dpi-grid" role="group" aria-label={ui.dpiLabel}>
                  {DPI_OPTIONS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className={`btn ptp-dpi-btn ${dpi === option ? 'primary' : ''}`}
                      onClick={() => setDpi(option)}
                    >
                      {option}
                    </button>
                  ))}
                </div>
                {effectiveRes?.capped && (
                  <span className="meta">
                    {formatTemplate(ui.dpiCappedNote, {
                      dpi: effectiveRes.effectiveDpi,
                      width: formatNumber(lang, effectiveRes.widthPx),
                      height: formatNumber(lang, effectiveRes.heightPx),
                    })}
                  </span>
                )}

                {totalPages > 1 && (
                  <div className="stack ptp-range-field">
                    <label className="ptp-field-label" htmlFor="ptp-page-range">
                      {ui.pageRangeLabel}
                    </label>
                    <input
                      id="ptp-page-range"
                      type="text"
                      dir="ltr"
                      className="ptp-text-input"
                      placeholder={ui.pageRangePlaceholder}
                      value={pageRangeInput}
                      onChange={(e) => setPageRangeInput(e.target.value)}
                    />
                    {rangeErrorText ? (
                      <span className="ptp-inline-error" role="alert">
                        {rangeErrorText}
                      </span>
                    ) : (
                      <span className="meta">
                        {formatTemplate(ui.pageRangeHint, { total: formatNumber(lang, totalPages) })}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Export buttons */}
              <div className="stack ptp-export-group ptp-divider-top">
                <button
                  type="button"
                  className="btn primary"
                  disabled={isExporting || isRendering || !previewResult}
                  onClick={() => void handleExportActivePng()}
                >
                  <IconDownload size={18} aria-hidden />
                  {exportState.kind === 'png' ? ui.exportingPng : ui.downloadPng}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={
                    isExporting ||
                    isRendering ||
                    Boolean(parsedRange.error) ||
                    parsedRange.pages.length === 0
                  }
                  onClick={() => void handleExportAllZip()}
                >
                  <IconPhoto size={18} aria-hidden />
                  {exportState.kind === 'zip'
                    ? formatTemplate(ui.exportingZip, {
                        current: formatNumber(lang, exportState.current),
                        total: formatNumber(lang, exportState.total),
                      })
                    : ui.downloadZip}
                </button>
                <span className="meta ptp-privacy">{ui.privacyNote}</span>
              </div>
            </aside>

            {/* Preview & KPI column */}
            <section className="stack ptp-preview-col">
              <div className="panel stack">
                <div className="row ptp-preview-header">
                  <strong className="ptp-section-label">
                    <IconPhoto size={17} aria-hidden />
                    {ui.previewHeading}
                  </strong>
                  <div className="ptp-backdrops" role="group" aria-label={ui.backdropHeading}>
                    {BACKDROP_PRESETS.map((preset) => {
                      const active = backdrop === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          className={`ptp-backdrop-btn ${active ? 'is-active' : ''}`}
                          onClick={() => setBackdrop(preset)}
                          aria-pressed={active}
                        >
                          <span className={`ptp-backdrop-chip is-${preset}`} aria-hidden />
                          <span>{getBackdropLabel(preset, ui)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {eyedropperActive && (
                  <div className="ptp-eyedropper-banner" role="status">
                    <IconEye size={16} aria-hidden />
                    <span>{ui.previewEyedropperBadge}</span>
                  </div>
                )}

                {previewResult?.stats.isEmpty && (
                  <div className="ptp-warning-banner" role="alert">
                    <IconAlertTriangle size={16} aria-hidden />
                    <span>{ui.previewEmptyWarning}</span>
                  </div>
                )}

                <div
                  className={`ptp-stage is-${backdrop} ${eyedropperActive ? 'is-sampling' : ''}`}
                >
                  {isRendering && !previewResult ? (
                    <span className="ptp-loading">{ui.previewLoading}</span>
                  ) : (
                    <canvas
                      ref={previewCanvasRef}
                      className={`ptp-canvas ${options.autoTrim && previewResult?.wasTrimmed ? 'is-trimmed' : ''}`}
                      onClick={handleCanvasClick}
                    />
                  )}
                </div>
              </div>

              {/* Transparency & Trim KPI Metrics */}
              <div className="ptp-kpi-grid">
                <div className="panel stat">
                  <span className="meta">{ui.metricTransparent}</span>
                  <strong>
                    {previewResult ? formatPercent(lang, previewResult.stats.transparentShare) : '—'}
                  </strong>
                </div>

                <div className="panel stat">
                  <span className="meta">{ui.metricOutputSize}</span>
                  <strong dir="ltr">
                    {scaledOutputDims
                      ? `${formatNumber(lang, scaledOutputDims.width)} × ${formatNumber(lang, scaledOutputDims.height)} px`
                      : '—'}
                  </strong>
                  {effectiveRes && (
                    <span className="meta">
                      {formatTemplate(ui.metricSourceSize, {
                        width: formatNumber(lang, effectiveRes.widthPx),
                        height: formatNumber(lang, effectiveRes.heightPx),
                      })}
                    </span>
                  )}
                </div>

                <div className="panel stat">
                  <span className="meta">{ui.metricTrimSaved}</span>
                  <strong>
                    {previewResult ? formatPercent(lang, previewResult.areaReductionShare) : '—'}
                  </strong>
                  <span className="meta">
                    {previewResult?.wasTrimmed ? ui.metricTrimActive : ui.metricTrimOff}
                  </span>
                </div>

                <div className="panel stat">
                  <span className="meta">{ui.metricExportCount}</span>
                  <strong>
                    {parsedRange.pages.length === 1
                      ? formatTemplate(ui.metricSinglePageDpi, { dpi })
                      : formatTemplate(ui.metricPagesDpi, {
                          count: formatNumber(lang, parsedRange.pages.length),
                          dpi,
                        })}
                  </strong>
                </div>
              </div>
            </section>
          </div>
        </>
      )}

      <link rel="stylesheet" href={stylesheetUrl} />
    </div>
  );
}
