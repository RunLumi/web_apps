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
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconFileTypePdf,
  IconPhoto,
  IconRestore,
  IconSparkles,
  IconUpload,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  clamp,
  contrastRatio,
  DEFAULT_INVERT_OPTIONS,
  DPI_OPTIONS,
  estimateEffectiveResolution,
  INVERT_PRESETS,
  MAX_BRIGHTNESS,
  MAX_CONTRAST,
  MAX_JPEG_QUALITY,
  MAX_PDF_BYTES,
  MAX_STRENGTH,
  MIN_BRIGHTNESS,
  MIN_CONTRAST,
  MIN_JPEG_QUALITY,
  MIN_STRENGTH,
  normalizeHexColor,
  OUTPUT_FORMATS,
  parsePageRange,
  resolvePresetColors,
  sanitizeOutputFilename,
  sanitizePngFilename,
  transformImageData,
  type DpiOption,
  type InvertMode,
  type InvertOptions,
  type OutputFormat,
  type TransformMetrics,
  type WcagGrade,
} from './invertPdf';
import {
  exportActivePagePng,
  exportInvertedPdf,
  generateSamplePdfBytes,
  inspectPdfBytes,
  PdfOpsError,
  renderPreviewPage,
  SAMPLE_PDF_FILENAME,
  type LoadedPdfSummary,
  type RenderedPageBuffer,
} from './pdfOps';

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

function getPresetLabel(mode: InvertMode, ui: Record<string, string>): string {
  switch (mode) {
    case 'smart-dark':
      return ui.modeSmartDark;
    case 'classic-invert':
      return ui.modeClassicInvert;
    case 'midnight-blue':
      return ui.modeMidnightBlue;
    case 'sepia-night':
      return ui.modeSepiaNight;
    case 'custom':
      return ui.modeCustom;
  }
}

function getPresetDesc(mode: InvertMode, ui: Record<string, string>): string {
  switch (mode) {
    case 'smart-dark':
      return ui.modeSmartDarkDesc;
    case 'classic-invert':
      return ui.modeClassicInvertDesc;
    case 'midnight-blue':
      return ui.modeMidnightBlueDesc;
    case 'sepia-night':
      return ui.modeSepiaNightDesc;
    case 'custom':
      return ui.modeCustomDesc;
  }
}

function getGradeLabel(grade: WcagGrade, ui: Record<string, string>): string {
  switch (grade) {
    case 'AAA':
      return ui.gradeAaa;
    case 'AA':
      return ui.gradeAa;
    case 'A':
      return ui.gradeA;
    case 'low':
      return ui.gradeLow;
  }
}

interface ExportSummaryState {
  filename: string;
  sizeBytes: number;
  pageCount: number;
  format: OutputFormat;
}

export default function App({ lang, ui, common }: AppProps) {
  const isRtl = getLocale(lang).dir === 'rtl';

  const [sourceBytes, setSourceBytes] = useState<Uint8Array | null>(null);
  const [filename, setFilename] = useState('');
  const [summary, setSummary] = useState<LoadedPdfSummary | null>(null);
  const [activePage, setActivePage] = useState(1);
  const [previewBuffer, setPreviewBuffer] = useState<RenderedPageBuffer | null>(null);

  const [options, setOptions] = useState<InvertOptions>(DEFAULT_INVERT_OPTIONS);
  const [pageRangeInput, setPageRangeInput] = useState('');
  const [dpi, setDpi] = useState<DpiOption>(144);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('jpeg');
  const [jpegQualityPercent, setJpegQualityPercent] = useState(86);

  const [splitPercent, setSplitPercent] = useState(50);
  const [draggingSplit, setDraggingSplit] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const [isLoadingDoc, setIsLoadingDoc] = useState(false);
  const [isRenderingPage, setIsRenderingPage] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number; pageNumber: number } | null>(
    null,
  );
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [metrics, setMetrics] = useState<TransformMetrics | null>(null);
  const [exportSummary, setExportSummary] = useState<ExportSummaryState | null>(null);

  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const invertedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const splitBoxRef = useRef<HTMLDivElement | null>(null);
  const renderTokenRef = useRef(0);

  const pageRangeResult = useMemo(() => {
    if (!summary) return { pages: [], error: null, invalidToken: null };
    return parsePageRange(pageRangeInput, summary.pageCount);
  }, [pageRangeInput, summary]);

  const pageRangeErrorText = useMemo(() => {
    if (!summary || !pageRangeResult.error) return '';
    if (pageRangeResult.error === 'outOfBounds') {
      return formatTemplate(ui.errorRangeBounds, {
        token: pageRangeResult.invalidToken ?? '',
        max: formatNumber(lang, summary.pageCount),
      });
    }
    if (pageRangeResult.error === 'reversedRange') {
      return formatTemplate(ui.errorRangeReversed, {
        token: pageRangeResult.invalidToken ?? '',
      });
    }
    return formatTemplate(ui.errorRangeSyntax, {
      token: pageRangeResult.invalidToken ?? '',
    });
  }, [lang, pageRangeResult, summary, ui]);

  const activePageInfo = useMemo(() => {
    if (!summary) return null;
    return summary.pages.find((p) => p.pageNumber === activePage) ?? summary.pages[0] ?? null;
  }, [activePage, summary]);

  const effectiveRes = useMemo(() => {
    if (!activePageInfo) return null;
    return estimateEffectiveResolution(activePageInfo.widthPt, activePageInfo.heightPt, dpi);
  }, [activePageInfo, dpi]);

  const loadBytesIntoWorkspace = useCallback(
    async (bytes: Uint8Array, nextName: string) => {
      setErrorMsg('');
      setStatusMsg('');
      setExportSummary(null);
      setIsLoadingDoc(true);
      try {
        const cloned = new Uint8Array(bytes);
        const docSummary = await inspectPdfBytes(cloned);
        setSourceBytes(cloned);
        setFilename(nextName);
        setSummary(docSummary);
        setActivePage(1);
        setPageRangeInput('');
        setSplitPercent(50);
        setStatusMsg(
          formatTemplate(ui.statusLoaded, {
            name: nextName,
            pages: formatNumber(lang, docSummary.pageCount),
          }),
        );
      } catch (err) {
        setErrorMsg(mapOpsError(err, ui));
      } finally {
        setIsLoadingDoc(false);
      }
    },
    [lang, ui],
  );

  const handleFileSelected = useCallback(
    async (file: File | undefined | null) => {
      if (!file) return;
      if (!isLikelyPdf(file)) {
        setErrorMsg(ui.errorNotPdf);
        return;
      }
      if (file.size === 0) {
        setErrorMsg(ui.errorEmptyFile);
        return;
      }
      if (file.size > MAX_PDF_BYTES) {
        setErrorMsg(
          formatTemplate(ui.errorTooLarge, {
            max: formatBytes(lang, MAX_PDF_BYTES),
          }),
        );
        return;
      }
      try {
        const buffer = await file.arrayBuffer();
        await loadBytesIntoWorkspace(new Uint8Array(buffer), file.name);
      } catch {
        setErrorMsg(ui.errorFailed);
      }
    },
    [lang, loadBytesIntoWorkspace, ui],
  );

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    void handleFileSelected(file);
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files?.[0];
    void handleFileSelected(file);
  };

  const handleLoadSample = async () => {
    setErrorMsg('');
    setStatusMsg('');
    setIsLoadingDoc(true);
    try {
      const sampleBytes = await generateSamplePdfBytes();
      await loadBytesIntoWorkspace(sampleBytes, SAMPLE_PDF_FILENAME);
    } catch (err) {
      setErrorMsg(mapOpsError(err, ui));
      setIsLoadingDoc(false);
    }
  };

  const handleReset = () => {
    renderTokenRef.current += 1;
    setSourceBytes(null);
    setFilename('');
    setSummary(null);
    setPreviewBuffer(null);
    setActivePage(1);
    setOptions(DEFAULT_INVERT_OPTIONS);
    setPageRangeInput('');
    setDpi(144);
    setOutputFormat('jpeg');
    setJpegQualityPercent(86);
    setSplitPercent(50);
    setMetrics(null);
    setExportSummary(null);
    setErrorMsg('');
    setStatusMsg('');
    setProgress(null);
  };

  // Render active preview page whenever sourceBytes or activePage changes.
  useEffect(() => {
    if (!sourceBytes || !summary) return;
    const token = renderTokenRef.current + 1;
    renderTokenRef.current = token;
    setIsRenderingPage(true);
    setErrorMsg('');

    void renderPreviewPage(sourceBytes, activePage)
      .then((rendered) => {
        if (renderTokenRef.current !== token) return;
        setPreviewBuffer(rendered);
      })
      .catch((err) => {
        if (renderTokenRef.current !== token) return;
        setErrorMsg(mapOpsError(err, ui));
      })
      .finally(() => {
        if (renderTokenRef.current === token) {
          setIsRenderingPage(false);
        }
      });
  }, [activePage, sourceBytes, summary, ui]);

  // Paint original canvas whenever previewBuffer changes.
  useEffect(() => {
    const canvas = originalCanvasRef.current;
    if (!canvas || !previewBuffer) return;
    canvas.width = previewBuffer.widthPx;
    canvas.height = previewBuffer.heightPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.putImageData(previewBuffer.imageData, 0, 0);
  }, [previewBuffer]);

  // Transform preview pixels immediately when options or previewBuffer change.
  useEffect(() => {
    const canvas = invertedCanvasRef.current;
    if (!canvas || !previewBuffer) return;
    canvas.width = previewBuffer.widthPx;
    canvas.height = previewBuffer.heightPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const result = transformImageData(previewBuffer.imageData.data, options);
    const outData = new ImageData(
      new Uint8ClampedArray(result.pixels),
      previewBuffer.widthPx,
      previewBuffer.heightPx,
    );
    ctx.putImageData(outData, 0, 0);
    setMetrics(result.metrics);
  }, [options, previewBuffer]);

  const updateSplitFromClientX = useCallback(
    (clientX: number) => {
      const box = splitBoxRef.current;
      if (!box) return;
      const rect = box.getBoundingClientRect();
      if (rect.width <= 0) return;
      const raw = ((clientX - rect.left) / rect.width) * 100;
      const directed = isRtl ? 100 - raw : raw;
      setSplitPercent(Math.round(clamp(directed, 0, 100)));
    },
    [isRtl],
  );

  const handleSplitPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setDraggingSplit(true);
    updateSplitFromClientX(event.clientX);
  };

  const handleSplitPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingSplit) return;
    updateSplitFromClientX(event.clientX);
  };

  const handleSplitPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (draggingSplit) {
      event.currentTarget.releasePointerCapture(event.pointerId);
      setDraggingSplit(false);
    }
  };

  const handleExportPdf = async () => {
    if (!sourceBytes || !summary || pageRangeResult.error || pageRangeResult.pages.length === 0) return;
    setErrorMsg('');
    setStatusMsg('');
    setIsExporting(true);
    setProgress({ current: 0, total: pageRangeResult.pages.length, pageNumber: pageRangeResult.pages[0] });

    try {
      const quality = clamp(jpegQualityPercent / 100, MIN_JPEG_QUALITY, MAX_JPEG_QUALITY);
      const result = await exportInvertedPdf(
        sourceBytes,
        pageRangeResult.pages,
        options,
        dpi,
        outputFormat,
        quality,
        (current, total, pageNumber) => setProgress({ current, total, pageNumber }),
      );
      const outName = sanitizeOutputFilename(filename, options.mode);
      downloadBytes(result.bytes, outName, 'application/pdf');
      setExportSummary({
        filename: outName,
        sizeBytes: result.bytes.byteLength,
        pageCount: result.pageCount,
        format: outputFormat,
      });
      setStatusMsg(
        formatTemplate(ui.statusExportedPdf, {
          name: outName,
          pages: formatNumber(lang, result.pageCount),
          size: formatBytes(lang, result.bytes.byteLength),
        }),
      );
    } catch (err) {
      setErrorMsg(mapOpsError(err, ui));
    } finally {
      setIsExporting(false);
      setProgress(null);
    }
  };

  const handleExportPng = async () => {
    if (!previewBuffer) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      const pngBytes = await exportActivePagePng(previewBuffer, options);
      const outName = sanitizePngFilename(filename, activePage, options.mode);
      downloadBytes(pngBytes, outName, 'image/png');
      setStatusMsg(
        formatTemplate(ui.statusExportedPng, {
          name: outName,
          page: formatNumber(lang, activePage),
          size: formatBytes(lang, pngBytes.byteLength),
        }),
      );
    } catch (err) {
      setErrorMsg(mapOpsError(err, ui));
    }
  };

  const updateOption = <K extends keyof InvertOptions>(key: K, value: InvertOptions[K]) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  };

  const presetRatios = useMemo(() => {
    const map = new Map<InvertMode, number>();
    for (const preset of INVERT_PRESETS) {
      const resolved = resolvePresetColors({
        ...options,
        mode: preset.id,
      });
      map.set(preset.id, contrastRatio(resolved.bg, resolved.fg));
    }
    return map;
  }, [options]);

  const clipPathValue = isRtl
    ? `inset(0 0 0 ${100 - splitPercent}%)`
    : `inset(0 ${100 - splitPercent}% 0 0)`;

  const progressFraction =
    progress && progress.total > 0 ? clamp(progress.current / progress.total, 0, 1) : 0;

  return (
    <div className="stack">
      {errorMsg && (
        <div
          role="alert"
          style={{
            border: '1px solid var(--risk)',
            background: '#fef2f2',
            borderRadius: 8,
            padding: '12px 16px',
            fontWeight: 540,
          }}
        >
          {errorMsg}
        </div>
      )}

      {!summary ? (
        <div
          className={`drop${dragOver ? ' over' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
        >
          <IconFileTypePdf size={42} stroke={1.6} color="var(--blue)" aria-hidden />
          <p style={{ fontSize: 18, fontWeight: 580, color: 'var(--navy)', margin: 0 }}>
            {ui.dropTitle}
          </p>
          <p className="meta" style={{ maxWidth: '54ch', margin: 0 }}>
            {ui.dropHint}
          </p>
          <div className="actions" style={{ justifyContent: 'center', marginTop: 6 }}>
            <label className="file-btn">
              <IconUpload size={18} aria-hidden />
              {ui.uploadPdf}
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleInputChange}
                disabled={isLoadingDoc}
                aria-label={ui.uploadPdf}
              />
            </label>
            <button
              type="button"
              className="btn"
              onClick={() => void handleLoadSample()}
              disabled={isLoadingDoc}
            >
              <IconSparkles size={18} aria-hidden />
              {isLoadingDoc ? ui.loadingDoc : ui.loadSample}
            </button>
          </div>
          <p className="meta" style={{ margin: 0 }}>
            {formatTemplate(ui.maxSizeHint, { max: formatBytes(lang, MAX_PDF_BYTES) })}
          </p>
        </div>
      ) : (
        <div className="split">
          {/* Controls Column */}
          <div className="stack">
            <div className="panel stack" style={{ gap: 12 }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, color: 'var(--navy)', overflowWrap: 'anywhere' }}>
                    {filename}
                  </div>
                  <div className="meta">
                    {formatTemplate(ui.docMeta, {
                      pages: formatNumber(lang, summary.pageCount),
                      size: formatBytes(lang, sourceBytes?.byteLength ?? 0),
                    })}
                  </div>
                </div>
                <div className="actions" style={{ gap: 8 }}>
                  <label className="btn" style={{ cursor: 'pointer', position: 'relative' }}>
                    <IconUpload size={16} aria-hidden />
                    {ui.replacePdf}
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      onChange={handleInputChange}
                      disabled={isLoadingDoc || isExporting}
                      style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer', width: '100%' }}
                      aria-label={ui.replacePdf}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn"
                    onClick={handleReset}
                    disabled={isExporting}
                  >
                    <IconRestore size={16} aria-hidden />
                    {common.reset}
                  </button>
                </div>
              </div>
            </div>

            {/* Theme Presets */}
            <div className="panel stack" style={{ gap: 12 }}>
              <div className="field-title">{ui.modesHeading}</div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: 10,
                }}
              >
                {INVERT_PRESETS.map((preset) => {
                  const active = options.mode === preset.id;
                  const swatchBg = preset.id === 'custom' ? options.customBg : preset.bgHex;
                  const swatchFg = preset.id === 'custom' ? options.customFg : preset.fgHex;
                  const ratio = presetRatios.get(preset.id) ?? 1;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className="btn"
                      aria-pressed={active}
                      onClick={() => updateOption('mode', preset.id)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'stretch',
                        justifyContent: 'flex-start',
                        textAlign: 'start',
                        gap: 8,
                        padding: 12,
                        height: 'auto',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          borderRadius: 6,
                          padding: '8px 10px',
                          background: swatchBg,
                          color: swatchFg,
                          border: '1px solid rgba(16, 42, 67, 0.18)',
                          fontFamily: 'var(--mono)',
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      >
                        <span dir="ltr">{ui.swatchSampleText}</span>
                        <span dir="ltr">{formatNumber(lang, ratio, { maximumFractionDigits: 1 })}:1</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <span style={{ fontWeight: 600, fontSize: 14, color: active ? 'var(--blue)' : 'var(--navy)' }}>
                          {getPresetLabel(preset.id, ui)}
                        </span>
                        {active && <IconCheck size={16} aria-hidden />}
                      </div>
                      <span className="meta" style={{ fontSize: 12, lineHeight: 1.35 }}>
                        {getPresetDesc(preset.id, ui)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {options.mode === 'custom' && (
                <div className="pair" style={{ marginTop: 4 }}>
                  <label>
                    {ui.customBgLabel}
                    <div className="row" style={{ gap: 10, alignItems: 'center' }}>
                      <input
                        type="color"
                        value={options.customBg}
                        onChange={(e) => updateOption('customBg', normalizeHexColor(e.target.value, '#161b22'))}
                        aria-label={ui.customBgLabel}
                      />
                      <span className="meta" dir="ltr">
                        {options.customBg.toUpperCase()}
                      </span>
                    </div>
                  </label>
                  <label>
                    {ui.customFgLabel}
                    <div className="row" style={{ gap: 10, alignItems: 'center' }}>
                      <input
                        type="color"
                        value={options.customFg}
                        onChange={(e) => updateOption('customFg', normalizeHexColor(e.target.value, '#f0f6fc'))}
                        aria-label={ui.customFgLabel}
                      />
                      <span className="meta" dir="ltr">
                        {options.customFg.toUpperCase()}
                      </span>
                    </div>
                  </label>
                </div>
              )}
            </div>

            {/* Tone Adjustments */}
            <div className="panel stack" style={{ gap: 14 }}>
              <div className="field-title">{ui.adjustmentsHeading}</div>
              <Range
                label={ui.strengthLabel}
                value={options.strength}
                min={MIN_STRENGTH}
                max={MAX_STRENGTH}
                step={1}
                unit="%"
                onChange={(val) => updateOption('strength', val)}
              />
              <Range
                label={ui.contrastLabel}
                value={options.contrast}
                min={MIN_CONTRAST}
                max={MAX_CONTRAST}
                step={0.05}
                unit="x"
                onChange={(val) => updateOption('contrast', Number(val.toFixed(2)))}
              />
              <Range
                label={ui.brightnessLabel}
                value={options.brightness}
                min={MIN_BRIGHTNESS}
                max={MAX_BRIGHTNESS}
                step={1}
                onChange={(val) => updateOption('brightness', val)}
              />
              <label className="check" style={{ cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={options.preserveHue}
                  onChange={(e) => updateOption('preserveHue', e.target.checked)}
                />
                <span>
                  <span style={{ display: 'block', fontWeight: 560, color: 'var(--navy)' }}>
                    {ui.preserveHueLabel}
                  </span>
                  <span className="meta" style={{ fontSize: 12 }}>
                    {ui.preserveHueHint}
                  </span>
                </span>
              </label>
            </div>

            {/* Export Options */}
            <div className="panel stack" style={{ gap: 14 }}>
              <div className="field-title">{ui.exportHeading}</div>
              <label>
                {ui.pageRangeLabel}
                <input
                  type="text"
                  dir="ltr"
                  value={pageRangeInput}
                  onChange={(e) => setPageRangeInput(e.target.value)}
                  placeholder={ui.pageRangePlaceholder}
                  disabled={isExporting}
                />
                {pageRangeErrorText ? (
                  <span role="alert" style={{ fontSize: 13 }}>
                    {pageRangeErrorText}
                  </span>
                ) : (
                  <span className="meta" style={{ fontSize: 12 }}>
                    {formatTemplate(ui.pageRangeSummary, {
                      selected: formatNumber(lang, pageRangeResult.pages.length),
                      total: formatNumber(lang, summary.pageCount),
                    })}
                  </span>
                )}
              </label>

              <div className="pair">
                <label>
                  {ui.dpiLabel}
                  <select
                    value={dpi}
                    onChange={(e) => setDpi(Number(e.target.value) as DpiOption)}
                    disabled={isExporting}
                  >
                    {DPI_OPTIONS.map((optionDpi) => (
                      <option key={optionDpi} value={optionDpi}>
                        {formatTemplate(ui.dpiOptionFormat, {
                          dpi: formatNumber(lang, optionDpi),
                        })}
                      </option>
                    ))}
                  </select>
                  {effectiveRes && (
                    <span className="meta" dir="ltr" style={{ fontSize: 12 }}>
                      {formatNumber(lang, effectiveRes.widthPx)} × {formatNumber(lang, effectiveRes.heightPx)} px
                    </span>
                  )}
                </label>

                <label>
                  {ui.formatLabel}
                  <select
                    value={outputFormat}
                    onChange={(e) => setOutputFormat(e.target.value as OutputFormat)}
                    disabled={isExporting}
                  >
                    {OUTPUT_FORMATS.map((fmt) => (
                      <option key={fmt} value={fmt}>
                        {fmt === 'jpeg' ? ui.formatJpeg : ui.formatPng}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {outputFormat === 'jpeg' && (
                <Range
                  label={ui.jpegQualityLabel}
                  value={jpegQualityPercent}
                  min={Math.round(MIN_JPEG_QUALITY * 100)}
                  max={Math.round(MAX_JPEG_QUALITY * 100)}
                  step={1}
                  unit="%"
                  onChange={setJpegQualityPercent}
                />
              )}

              {progress && (
                <div className="stack" style={{ gap: 6 }} aria-live="polite">
                  <div className="row" style={{ justifyContent: 'space-between', fontSize: 13 }}>
                    <span>
                      {formatTemplate(ui.progressText, {
                        current: formatNumber(lang, progress.current),
                        total: formatNumber(lang, progress.total),
                        page: formatNumber(lang, progress.pageNumber),
                      })}
                    </span>
                    <strong>{formatPercent(lang, progressFraction)}</strong>
                  </div>
                  <progress
                    value={progress.current}
                    max={Math.max(1, progress.total)}
                    style={{ width: '100%', height: 10, accentColor: 'var(--blue)' }}
                  />
                </div>
              )}

              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={isExporting || Boolean(pageRangeResult.error) || pageRangeResult.pages.length === 0}
                  onClick={() => void handleExportPdf()}
                >
                  <IconDownload size={18} aria-hidden />
                  {isExporting ? ui.exportingPdf : ui.downloadPdf}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={isExporting || !previewBuffer}
                  onClick={() => void handleExportPng()}
                >
                  <IconPhoto size={18} aria-hidden />
                  {ui.downloadPagePng}
                </button>
              </div>

              {statusMsg && (
                <p className="meta" role="status" aria-live="polite" style={{ margin: 0, color: 'var(--navy)' }}>
                  {statusMsg}
                </p>
              )}

              {exportSummary && (
                <code className="output" dir="ltr" style={{ fontSize: 12 }}>
                  {exportSummary.filename} — {formatNumber(lang, exportSummary.pageCount)} p •{' '}
                  {exportSummary.format.toUpperCase()} • {formatBytes(lang, exportSummary.sizeBytes)}
                </code>
              )}
            </div>
          </div>

          {/* Preview & Metrics Column */}
          <div className="stack">
            <div className="panel stack" style={{ gap: 14 }}>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div className="field-title">{ui.previewHeading}</div>
                  <div className="meta" style={{ fontSize: 12 }}>
                    {ui.previewHint}
                  </div>
                </div>
                <div className="actions" style={{ gap: 6, alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn"
                    aria-label={ui.prevPage}
                    disabled={activePage <= 1 || isRenderingPage}
                    onClick={() => setActivePage((p) => Math.max(1, p - 1))}
                    style={{ minHeight: 38, padding: '6px 10px' }}
                  >
                    {isRtl ? <IconChevronRight size={18} aria-hidden /> : <IconChevronLeft size={18} aria-hidden />}
                  </button>
                  <span className="meta" style={{ paddingInline: 6, fontWeight: 600, color: 'var(--navy)' }}>
                    {formatTemplate(ui.pageCounter, {
                      current: formatNumber(lang, activePage),
                      total: formatNumber(lang, summary.pageCount),
                    })}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    aria-label={ui.nextPage}
                    disabled={activePage >= summary.pageCount || isRenderingPage}
                    onClick={() => setActivePage((p) => Math.min(summary.pageCount, p + 1))}
                    style={{ minHeight: 38, padding: '6px 10px' }}
                  >
                    {isRtl ? <IconChevronLeft size={18} aria-hidden /> : <IconChevronRight size={18} aria-hidden />}
                  </button>
                </div>
              </div>

              {/* Interactive Before/After Split Stage */}
              <div
                ref={splitBoxRef}
                onPointerDown={handleSplitPointerDown}
                onPointerMove={handleSplitPointerMove}
                onPointerUp={handleSplitPointerUp}
                onPointerCancel={handleSplitPointerUp}
                style={{
                  position: 'relative',
                  width: '100%',
                  borderRadius: 8,
                  overflow: 'hidden',
                  border: '1px solid var(--border)',
                  background: '#0f172a',
                  cursor: draggingSplit ? 'grabbing' : 'ew-resize',
                  touchAction: 'none',
                  userSelect: 'none',
                  aspectRatio: previewBuffer ? `${previewBuffer.widthPx} / ${previewBuffer.heightPx}` : '612 / 792',
                }}
              >
                <canvas
                  ref={invertedCanvasRef}
                  aria-label={ui.badgeInverted}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    display: 'block',
                  }}
                />
                <canvas
                  ref={originalCanvasRef}
                  aria-label={ui.badgeOriginal}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    display: 'block',
                    clipPath: clipPathValue,
                  }}
                />

                {/* Split Divider */}
                <div
                  aria-hidden
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    insetInlineStart: `${splitPercent}%`,
                    width: 2,
                    background: 'white',
                    boxShadow: '0 0 0 1px rgba(16, 42, 67, 0.45)',
                    transform: isRtl ? 'translateX(50%)' : 'translateX(-50%)',
                    pointerEvents: 'none',
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      top: '50%',
                      left: '50%',
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: 'var(--blue)',
                      color: 'white',
                      border: '2px solid white',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.35)',
                      transform: 'translate(-50%, -50%)',
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  >
                    ↔
                  </div>
                </div>

                {/* Corner Badges */}
                <span
                  style={{
                    position: 'absolute',
                    top: 10,
                    insetInlineStart: 10,
                    background: 'rgba(255, 255, 255, 0.92)',
                    color: '#102a43',
                    padding: '3px 8px',
                    borderRadius: 6,
                    fontSize: 11,
                    fontWeight: 600,
                    border: '1px solid rgba(16, 42, 67, 0.16)',
                    pointerEvents: 'none',
                  }}
                >
                  {ui.badgeOriginal}
                </span>
                <span
                  style={{
                    position: 'absolute',
                    top: 10,
                    insetInlineEnd: 10,
                    background: 'rgba(15, 23, 42, 0.88)',
                    color: '#f8fafc',
                    padding: '3px 8px',
                    borderRadius: 6,
                    fontSize: 11,
                    fontWeight: 600,
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    pointerEvents: 'none',
                  }}
                >
                  {ui.badgeInverted}
                </span>

                {isRenderingPage && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      display: 'grid',
                      placeItems: 'center',
                      background: 'rgba(15, 23, 42, 0.5)',
                      color: 'white',
                      fontWeight: 600,
                      fontSize: 14,
                    }}
                  >
                    {ui.renderingPreview}
                  </div>
                )}
              </div>

              <Range
                label={ui.splitSliderLabel}
                value={splitPercent}
                min={0}
                max={100}
                step={1}
                unit="%"
                onChange={setSplitPercent}
              />
            </div>

            {/* Reading Comfort & OLED Analytics */}
            {metrics && (
              <div className="stack" style={{ gap: 12 }}>
                <div className="field-title">{ui.metricsHeading}</div>
                <div className="pair">
                  <div className="panel" style={{ padding: 16 }}>
                    <div className="meta">{ui.metricOledLabel}</div>
                    <div className="stat" dir="ltr" style={{ fontSize: 'clamp(26px, 3vw, 38px)' }}>
                      {metrics.estimatedOledSavingsFraction >= 0 ? '−' : '+'}
                      {formatPercent(lang, Math.abs(metrics.estimatedOledSavingsFraction))}
                    </div>
                    <div className="meta" style={{ fontSize: 12 }}>
                      {metrics.estimatedOledSavingsFraction >= 0 ? ui.metricOledSavedHint : ui.metricOledHigherHint}
                    </div>
                  </div>
                  <div className="panel" style={{ padding: 16 }}>
                    <div className="meta">{ui.metricContrastLabel}</div>
                    <div className="stat" dir="ltr" style={{ fontSize: 'clamp(26px, 3vw, 38px)' }}>
                      {formatNumber(lang, metrics.paletteContrastRatio, {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })}
                      :1
                    </div>
                    <div className="meta" style={{ fontSize: 12 }}>
                      {getGradeLabel(metrics.wcagGrade, ui)}
                    </div>
                  </div>
                </div>
                <div className="pair">
                  <div className="panel" style={{ padding: 16 }}>
                    <div className="meta">{ui.metricLuminanceLabel}</div>
                    <div
                      dir="ltr"
                      style={{
                        fontSize: 22,
                        fontWeight: 600,
                        color: 'var(--navy)',
                        marginTop: 4,
                      }}
                    >
                      {formatPercent(lang, metrics.avgLuminanceBefore)} → {formatPercent(lang, metrics.avgLuminanceAfter)}
                    </div>
                    <div className="meta" style={{ fontSize: 12 }}>
                      {ui.metricLuminanceHint}
                    </div>
                  </div>
                  <div className="panel" style={{ padding: 16 }}>
                    <div className="meta">{ui.metricDarkShareLabel}</div>
                    <div
                      dir="ltr"
                      style={{
                        fontSize: 22,
                        fontWeight: 600,
                        color: 'var(--navy)',
                        marginTop: 4,
                      }}
                    >
                      {formatPercent(lang, metrics.darkPixelShareBefore)} → {formatPercent(lang, metrics.darkPixelShareAfter)}
                    </div>
                    <div className="meta" style={{ fontSize: 12 }}>
                      {ui.metricDarkShareHint}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
