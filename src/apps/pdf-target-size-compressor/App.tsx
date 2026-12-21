import {
  useCallback,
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
  IconContrast,
  IconDownload,
  IconFileTypePdf,
  IconFileUpload,
  IconPalette,
  IconPhoto,
  IconPlayerPlay,
  IconRestore,
  IconSparkles,
  IconTrash,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_MIN_QUALITY,
  estimatePdfTargetPlan,
  formatPageSelectionLabel,
  MAX_PDF_BYTES,
  MIN_QUALITY_FLOOR,
  parsePageRange,
  parseTargetBytes,
  PRESET_TARGETS,
  sanitizeOutputFilename,
  type ColorMode,
  type CompressionAttemptLog,
  type CompressionPhase,
  type FeasibilityLevel,
  type TargetPreset,
  type TargetUnit,
} from './compressPdf';
import {
  compressPdfToTargetSize,
  generateSamplePdfBytes,
  inspectPdfMetadata,
  PdfOperationError,
  type CompressionProgress,
  type CompressionResult,
} from './pdfOps';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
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

function phaseLabel(phase: CompressionPhase, ui: Record<string, string>): string {
  switch (phase) {
    case 'initial':
      return ui.phaseInitial;
    case 'binary-search':
      return ui.phaseBinarySearch;
    case 'dpi-step':
      return ui.phaseDpiStep;
    case 'grayscale-fallback':
      return ui.phaseGrayscaleFallback;
    case 'floor':
      return ui.phaseFloor;
  }
}

function feasibilityMeta(
  level: FeasibilityLevel,
  ui: Record<string, string>,
): { label: string; color: string; bg: string } {
  switch (level) {
    case 'easy':
      return { label: ui.feasibilityEasy, color: '#0f6a45', bg: '#ecfdf3' };
    case 'moderate':
      return { label: ui.feasibilityModerate, color: '#1d4ed8', bg: '#eff6ff' };
    case 'tight':
      return { label: ui.feasibilityTight, color: '#b45309', bg: '#fffbeb' };
    case 'extreme':
      return { label: ui.feasibilityExtreme, color: '#b91c1c', bg: '#fef2f2' };
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pdfBytesRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  const [filename, setFilename] = useState<string>('');
  const [fileSize, setFileSize] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [pageSizePt, setPageSizePt] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [firstPageThumb, setFirstPageThumb] = useState<string>('');

  const [activePresetId, setActivePresetId] = useState<string>('1mb');
  const [customValue, setCustomValue] = useState<string>('1');
  const [customUnit, setCustomUnit] = useState<TargetUnit>('mb');
  const [colorMode, setColorMode] = useState<ColorMode>('color');
  const [allowGrayFallback, setAllowGrayFallback] = useState<boolean>(true);
  const [minQualityPct, setMinQualityPct] = useState<number>(Math.round(DEFAULT_MIN_QUALITY * 100));
  const [pageRangeInput, setPageRangeInput] = useState<string>('');

  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [busyMode, setBusyMode] = useState<'idle' | 'inspecting' | 'sample' | 'compressing'>('idle');
  const [progress, setProgress] = useState<CompressionProgress | null>(null);
  const [result, setResult] = useState<CompressionResult | null>(null);
  const [liveAttempts, setLiveAttempts] = useState<CompressionAttemptLog[]>([]);
  const [previewIdx, setPreviewIdx] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');

  const isBusy = busyMode !== 'idle';

  const parsedTarget = useMemo(
    () => parseTargetBytes(Number(customValue), customUnit),
    [customValue, customUnit],
  );

  const targetErrorText = useMemo(() => {
    if (!parsedTarget.error) return '';
    if (parsedTarget.error === 'tooSmall') return ui.targetErrorTooSmall;
    if (parsedTarget.error === 'tooLarge') return ui.targetErrorTooLarge;
    return ui.targetErrorInvalid;
  }, [parsedTarget.error, ui]);

  const parsedRange = useMemo(
    () => (totalPages > 0 ? parsePageRange(pageRangeInput, totalPages) : null),
    [pageRangeInput, totalPages],
  );

  const rangeErrorText = useMemo(() => {
    if (!parsedRange || !parsedRange.error) return '';
    if (parsedRange.error === 'syntax') {
      return formatTemplate(ui.pageRangeErrorSyntax, { token: parsedRange.badToken });
    }
    if (parsedRange.error === 'range') {
      return formatTemplate(ui.pageRangeErrorRange, {
        token: parsedRange.badToken,
        max: totalPages,
      });
    }
    return ui.pageRangeErrorEmpty;
  }, [parsedRange, totalPages, ui]);

  const minQuality = Math.max(MIN_QUALITY_FLOOR, Math.min(0.85, minQualityPct / 100));

  const plan = useMemo(() => {
    if (totalPages <= 0 || fileSize <= 0 || parsedTarget.error) return null;
    const count =
      parsedRange && !parsedRange.error && parsedRange.pages.length > 0
        ? parsedRange.pages.length
        : totalPages;
    return estimatePdfTargetPlan({
      originalBytes: fileSize,
      targetBytes: parsedTarget.bytes,
      pageCount: count,
      colorMode,
      minQuality,
      allowGrayscaleFallback: allowGrayFallback,
    });
  }, [totalPages, fileSize, parsedTarget, parsedRange, colorMode, minQuality, allowGrayFallback]);

  const loadPdfBytes = useCallback(
    async (rawBytes: Uint8Array<ArrayBuffer>, docName: string, isSample = false) => {
      setErrorMsg('');
      setStatusMsg('');
      setResult(null);
      setLiveAttempts([]);
      setPreviewIdx(0);
      setBusyMode(isSample ? 'sample' : 'inspecting');

      try {
        const meta = await inspectPdfMetadata(rawBytes);
        pdfBytesRef.current = new Uint8Array(rawBytes);
        setFilename(docName);
        setFileSize(rawBytes.byteLength);
        setTotalPages(meta.pageCount);
        setPageSizePt({ w: Math.round(meta.widthPt), h: Math.round(meta.heightPt) });
        setFirstPageThumb(meta.firstPageThumbUrl);
        setPageRangeInput('');
        setStatusMsg(
          isSample
            ? formatTemplate(ui.statusSampleLoaded, { size: formatBytes(lang, rawBytes.byteLength) })
            : formatTemplate(ui.statusReady, {
                pages: meta.pageCount,
                size: formatBytes(lang, rawBytes.byteLength),
              }),
        );
      } catch (err) {
        setErrorMsg(mapPdfError(err, ui));
      } finally {
        setBusyMode('idle');
      }
    },
    [lang, ui],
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
      const lower = file.name.toLowerCase();
      if (file.type && file.type !== 'application/pdf' && !lower.endsWith('.pdf')) {
        setErrorMsg(ui.errorNotPdf);
        return;
      }
      const buffer = await file.arrayBuffer();
      await loadPdfBytes(new Uint8Array(buffer), file.name, false);
    },
    [loadPdfBytes, ui],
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
    try {
      const sample = await generateSamplePdfBytes();
      await loadPdfBytes(sample.bytes, sample.filename, true);
    } catch (err) {
      setErrorMsg(mapPdfError(err, ui));
      setBusyMode('idle');
    }
  };

  const handleClearFile = () => {
    pdfBytesRef.current = null;
    setFilename('');
    setFileSize(0);
    setTotalPages(0);
    setPageSizePt({ w: 0, h: 0 });
    setFirstPageThumb('');
    setPageRangeInput('');
    setResult(null);
    setLiveAttempts([]);
    setProgress(null);
    setPreviewIdx(0);
    setErrorMsg('');
    setStatusMsg('');
  };

  const handleSelectPreset = (preset: TargetPreset) => {
    setActivePresetId(preset.id);
    setCustomValue(String(preset.value));
    setCustomUnit(preset.unit);
  };

  const handleCustomValueChange = (val: string) => {
    setCustomValue(val);
    const match = PRESET_TARGETS.find(
      (p) => p.unit === customUnit && String(p.value) === val.trim(),
    );
    setActivePresetId(match ? match.id : 'custom');
  };

  const handleCustomUnitChange = (unit: TargetUnit) => {
    setCustomUnit(unit);
    const match = PRESET_TARGETS.find(
      (p) => p.unit === unit && String(p.value) === customValue.trim(),
    );
    setActivePresetId(match ? match.id : 'custom');
  };

  const handleResetOptions = () => {
    setActivePresetId('1mb');
    setCustomValue('1');
    setCustomUnit('mb');
    setColorMode('color');
    setAllowGrayFallback(true);
    setMinQualityPct(Math.round(DEFAULT_MIN_QUALITY * 100));
    setPageRangeInput('');
    setErrorMsg('');
    setStatusMsg(ui.statusReset);
  };

  const handleCompress = async () => {
    if (!pdfBytesRef.current || parsedTarget.error || !parsedRange || parsedRange.error) return;
    setErrorMsg('');
    setStatusMsg('');
    setResult(null);
    setLiveAttempts([]);
    setPreviewIdx(0);
    setBusyMode('compressing');
    setProgress(null);

    try {
      const outName = sanitizeOutputFilename(filename, parsedTarget.bytes, colorMode);
      const compressed = await compressPdfToTargetSize({
        sourceBytes: pdfBytesRef.current,
        pageNumbers: parsedRange.pages,
        targetBytes: parsedTarget.bytes,
        colorMode,
        minQuality,
        allowGrayscaleFallback: colorMode === 'color' && allowGrayFallback,
        outputTitle: outName,
        onProgress: (p) => {
          setProgress(p);
          setLiveAttempts(p.completedAttempts);
        },
      });
      setResult(compressed);
      setLiveAttempts(compressed.summary.attempts);
      setPreviewIdx(0);

      if (compressed.summary.withinTarget) {
        setStatusMsg(
          formatTemplate(ui.statusCompressedHit, {
            size: formatBytes(lang, compressed.summary.outputBytes),
            saved: formatPercent(lang, compressed.summary.savingsFraction),
            target: formatBytes(lang, compressed.summary.targetBytes),
          }),
        );
      } else {
        setStatusMsg(
          formatTemplate(ui.statusCompressedOver, {
            size: formatBytes(lang, compressed.summary.outputBytes),
            target: formatBytes(lang, compressed.summary.targetBytes),
          }),
        );
      }
    } catch (err) {
      setErrorMsg(mapPdfError(err, ui));
    } finally {
      setBusyMode('idle');
      setProgress(null);
    }
  };

  const handleDownload = () => {
    if (!result) return;
    const outMode: ColorMode = result.summary.selectedGrayscale ? 'grayscale' : 'color';
    const outName = sanitizeOutputFilename(filename, result.summary.targetBytes, outMode);
    const blob = new Blob([new Uint8Array(result.bytes)], { type: 'application/pdf' });
    triggerBlobDownload(blob, outName);
    setStatusMsg(
      formatTemplate(ui.statusDownloaded, {
        filename: outName,
        size: formatBytes(lang, result.bytes.byteLength),
      }),
    );
  };

  const canCompress = Boolean(
    pdfBytesRef.current &&
      totalPages > 0 &&
      !parsedTarget.error &&
      parsedRange &&
      !parsedRange.error &&
      parsedRange.pages.length > 0 &&
      !isBusy,
  );

  const summary = result?.summary ?? null;
  const activePreview =
    result && result.previews.length > 0
      ? result.previews[Math.min(previewIdx, result.previews.length - 1)]
      : null;

  const progressPhaseText = progress
    ? progress.phaseLabel === 'rendering'
      ? formatTemplate(ui.progressPhaseRendering, {
          done: progress.donePages,
          total: progress.totalPages,
        })
      : progress.phaseLabel === 'encoding'
        ? formatTemplate(ui.progressPhaseEncoding, {
            done: progress.donePages,
            total: progress.totalPages,
          })
        : ui.progressPhaseBuilding
    : '';

  const chartMaxBytes = summary
    ? Math.max(summary.originalBytes, summary.targetBytes, summary.outputBytes, 1) * 1.12
    : 1;
  const chartTrackX = 112;
  const chartTrackW = 246;
  const origBarW = summary ? Math.max(4, (summary.originalBytes / chartMaxBytes) * chartTrackW) : 0;
  const targetBarW = summary ? Math.max(4, (summary.targetBytes / chartMaxBytes) * chartTrackW) : 0;
  const achievedBarW = summary ? Math.max(4, (summary.outputBytes / chartMaxBytes) * chartTrackW) : 0;
  const markerX = chartTrackX + targetBarW;

  const displayedTrace: CompressionAttemptLog[] = summary ? summary.attempts : liveAttempts;
  const fMeta = plan ? feasibilityMeta(plan.feasibility, ui) : null;

  return (
    <div className="stack" dir={dir}>
      {/* Upload & Sample Loader Dropzone */}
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
            {firstPageThumb ? (
              <img
                src={firstPageThumb}
                alt={filename || ui.dropTitle}
                style={{
                  width: '44px',
                  height: '58px',
                  objectFit: 'cover',
                  borderRadius: '4px',
                  border: '1px solid var(--border)',
                  flexShrink: 0,
                  background: '#ffffff',
                }}
              />
            ) : (
              <IconFileTypePdf
                size={34}
                aria-hidden
                style={{ color: 'var(--blue)', flexShrink: 0 }}
              />
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, color: 'var(--navy)', overflowWrap: 'anywhere' }}>
                {filename || ui.dropTitle}
              </div>
              <div className="meta">
                {totalPages > 0
                  ? [
                      formatTemplate(ui.fileSummaryPages, { count: totalPages }),
                      formatBytes(lang, fileSize),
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

        {(busyMode === 'sample' || busyMode === 'inspecting' || progress) && (
          <div style={{ marginTop: '14px' }} role="status" aria-live="polite">
            <div className="row" style={{ marginBottom: '6px', fontSize: '13px', flexWrap: 'wrap', gap: '8px' }}>
              <span>
                {busyMode === 'sample'
                  ? ui.loadingSample
                  : busyMode === 'inspecting'
                    ? ui.inspectingPdf
                    : progress
                      ? `${formatTemplate(ui.progressAttempt, {
                          attempt: progress.attempt,
                          max: progress.maxAttempts,
                          dpi: progress.step.dpi,
                          quality: formatNumber(lang, progress.step.quality, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          }),
                          mode: progress.step.grayscale ? ui.modeLabelGray : ui.modeLabelColor,
                        })} — ${progressPhaseText}`
                      : ''}
              </span>
              {progress && (
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatPercent(
                    lang,
                    progress.totalPages > 0 ? progress.donePages / progress.totalPages : 0,
                  )}
                </strong>
              )}
            </div>
            <progress
              value={progress ? progress.donePages : undefined}
              max={progress ? Math.max(1, progress.totalPages) : undefined}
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

      {/* Main Split Workspace */}
      <div className="split">
        {/* Left: Target Budget & Optimization Settings */}
        <div className="panel stack">
          <div
            className="field-title"
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <IconAdjustments size={18} aria-hidden />
            {ui.settingsHeading}
          </div>

          {/* Preset Target Chips */}
          <div className="stack" style={{ gap: '8px' }}>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--navy)' }}>
              {ui.targetPresetHeading}
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: '8px',
              }}
            >
              {PRESET_TARGETS.map((preset) => {
                const active = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    disabled={isBusy}
                    onClick={() => handleSelectPreset(preset)}
                    style={{
                      padding: '9px 8px',
                      borderRadius: '8px',
                      border: active ? '2px solid var(--blue)' : '1px solid var(--border)',
                      background: active ? 'var(--soft)' : '#ffffff',
                      color: active ? 'var(--blue)' : 'var(--navy)',
                      fontWeight: 600,
                      fontSize: '13px',
                      cursor: isBusy ? 'not-allowed' : 'pointer',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Target Input */}
          <div className="pair">
            <label style={{ display: 'grid', gap: '6px' }}>
              <span style={{ fontSize: '13px', fontWeight: 600 }}>{ui.targetCustomLabel}</span>
              <input
                type="number"
                inputMode="decimal"
                min={customUnit === 'kb' ? 25 : 0.025}
                max={customUnit === 'kb' ? 100000 : 100}
                step={customUnit === 'kb' ? 25 : 0.1}
                value={customValue}
                disabled={isBusy}
                onChange={(e) => handleCustomValueChange(e.target.value)}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              />
            </label>
            <label style={{ display: 'grid', gap: '6px' }}>
              <span style={{ fontSize: '13px', fontWeight: 600 }}>{ui.targetUnitLabel}</span>
              <select
                value={customUnit}
                disabled={isBusy}
                onChange={(e) => handleCustomUnitChange(e.target.value as TargetUnit)}
              >
                <option value="kb">{ui.unitKb}</option>
                <option value="mb">{ui.unitMb}</option>
              </select>
            </label>
          </div>

          {targetErrorText ? (
            <div role="alert" style={{ fontSize: '12px', color: 'var(--risk)', fontWeight: 500 }}>
              {targetErrorText}
            </div>
          ) : (
            <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatTemplate(ui.targetBytesNote, {
                bytes: formatNumber(lang, parsedTarget.bytes),
              })}
            </div>
          )}

          {/* Color Mode Selector */}
          <div className="stack" style={{ gap: '8px' }}>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--navy)' }}>
              {ui.modeHeading}
            </div>
            <div className="pair">
              <button
                type="button"
                aria-pressed={colorMode === 'color'}
                disabled={isBusy}
                onClick={() => setColorMode('color')}
                style={{
                  textAlign: 'start',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: colorMode === 'color' ? '2px solid var(--blue)' : '1px solid var(--border)',
                  background: colorMode === 'color' ? 'var(--soft)' : '#ffffff',
                  cursor: isBusy ? 'not-allowed' : 'pointer',
                  display: 'grid',
                  gap: '4px',
                }}
              >
                <span
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontWeight: 600,
                    fontSize: '13px',
                    color: colorMode === 'color' ? 'var(--blue)' : 'var(--navy)',
                  }}
                >
                  <IconPalette size={16} aria-hidden />
                  {ui.modeColorTitle}
                </span>
                <span style={{ fontSize: '12px', color: 'var(--slate)', lineHeight: 1.35 }}>
                  {ui.modeColorDesc}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={colorMode === 'grayscale'}
                disabled={isBusy}
                onClick={() => setColorMode('grayscale')}
                style={{
                  textAlign: 'start',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border:
                    colorMode === 'grayscale' ? '2px solid var(--blue)' : '1px solid var(--border)',
                  background: colorMode === 'grayscale' ? 'var(--soft)' : '#ffffff',
                  cursor: isBusy ? 'not-allowed' : 'pointer',
                  display: 'grid',
                  gap: '4px',
                }}
              >
                <span
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontWeight: 600,
                    fontSize: '13px',
                    color: colorMode === 'grayscale' ? 'var(--blue)' : 'var(--navy)',
                  }}
                >
                  <IconContrast size={16} aria-hidden />
                  {ui.modeGrayTitle}
                </span>
                <span style={{ fontSize: '12px', color: 'var(--slate)', lineHeight: 1.35 }}>
                  {ui.modeGrayDesc}
                </span>
              </button>
            </div>

            {colorMode === 'color' && (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                  fontSize: '13px',
                  color: 'var(--slate)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={allowGrayFallback}
                  disabled={isBusy}
                  onChange={(e) => setAllowGrayFallback(e.target.checked)}
                  style={{ marginTop: '3px', width: 'auto' }}
                />
                <span>{ui.allowGrayFallbackLabel}</span>
              </label>
            )}
          </div>

          {/* Minimum JPEG Quality Floor */}
          <div>
            <Range
              label={ui.minQualityLabel}
              value={minQualityPct}
              min={25}
              max={85}
              step={5}
              unit="%"
              onChange={(v) => setMinQualityPct(v)}
            />
            <div className="meta" style={{ marginTop: '4px' }}>
              {ui.minQualityHint}
            </div>
          </div>

          {/* Optional Page Range */}
          <label style={{ display: 'grid', gap: '6px' }}>
            <span style={{ fontSize: '13px', fontWeight: 600 }}>{ui.pageRangeLabel}</span>
            <input
              type="text"
              value={pageRangeInput}
              disabled={isBusy || totalPages === 0}
              placeholder={ui.pageRangePlaceholder}
              onChange={(e) => setPageRangeInput(e.target.value)}
            />
            {rangeErrorText ? (
              <span role="alert" style={{ fontSize: '12px', color: 'var(--risk)', fontWeight: 500 }}>
                {rangeErrorText}
              </span>
            ) : (
              parsedRange &&
              !parsedRange.error &&
              totalPages > 0 && (
                <span className="meta">
                  {formatTemplate(ui.pageRangeSelected, {
                    range: formatPageSelectionLabel(parsedRange.pages),
                    count: parsedRange.pages.length,
                  })}
                </span>
              )
            )}
          </label>

          {/* Pre-flight Estimate */}
          {plan && fMeta && (
            <div
              style={{
                padding: '12px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--soft)',
                display: 'grid',
                gap: '6px',
              }}
            >
              <div className="row" style={{ gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--navy)' }}>
                  {ui.planHeading}
                </span>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '999px',
                    color: fMeta.color,
                    background: fMeta.bg,
                  }}
                >
                  {fMeta.label}
                </span>
              </div>
              <div
                className="meta"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '6px 14px',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <span>
                  {formatTemplate(ui.planPerPage, {
                    size: formatBytes(lang, plan.bytesPerPageBudget),
                  })}
                </span>
                {plan.alreadyUnderTarget ? (
                  <span>{ui.planAlreadyUnder}</span>
                ) : (
                  <span>
                    {formatTemplate(ui.planRatio, {
                      ratio: formatNumber(lang, plan.compressionRatioNeeded, {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 2,
                      }),
                    })}
                  </span>
                )}
                <span>
                  {formatTemplate(ui.planStart, {
                    dpi: plan.initialStep.dpi,
                    quality: formatNumber(lang, plan.initialStep.quality, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                  })}
                </span>
              </div>
            </div>
          )}

          {/* Primary Actions */}
          <div className="actions" style={{ marginTop: '4px' }}>
            <button
              type="button"
              className="btn primary"
              disabled={!canCompress}
              onClick={handleCompress}
            >
              <IconPlayerPlay size={18} aria-hidden />
              {busyMode === 'compressing' ? ui.compressingBtn : ui.compressBtn}
            </button>
            <button
              type="button"
              className="btn"
              disabled={isBusy}
              onClick={handleResetOptions}
            >
              <IconRestore size={18} aria-hidden />
              {ui.resetBtn}
            </button>
          </div>
        </div>

        {/* Right: Results, KPI Cards & Target Budget SVG Bar Chart */}
        <div className="stack">
          {!summary ? (
            <div className="panel stack" style={{ justifyContent: 'center', minHeight: '280px' }}>
              <div style={{ fontWeight: 700, fontSize: '18px', color: 'var(--navy)' }}>
                {ui.emptyTitle}
              </div>
              <p className="meta" style={{ margin: 0, lineHeight: 1.55 }}>
                {ui.emptyBody}
              </p>
              <ul
                style={{
                  margin: '4px 0 0',
                  paddingInlineStart: '18px',
                  display: 'grid',
                  gap: '8px',
                  fontSize: '13px',
                  color: 'var(--slate)',
                }}
              >
                <li>{ui.emptyBullet1}</li>
                <li>{ui.emptyBullet2}</li>
                <li>{ui.emptyBullet3}</li>
              </ul>
            </div>
          ) : (
            <div className="panel stack">
              {/* Hit / Over-Budget Banner */}
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '8px',
                  border: `1px solid ${summary.withinTarget ? '#86efac' : '#fca5a5'}`,
                  background: summary.withinTarget ? '#f0fdf4' : '#fef2f2',
                  display: 'grid',
                  gap: '4px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontWeight: 700,
                    fontSize: '15px',
                    color: summary.withinTarget ? '#166534' : '#991b1b',
                  }}
                >
                  {summary.withinTarget ? (
                    <IconCheck size={18} aria-hidden />
                  ) : (
                    <IconAlertTriangle size={18} aria-hidden />
                  )}
                  <span>
                    {summary.withinTarget
                      ? formatTemplate(ui.resultHitTitle, {
                          target: formatBytes(lang, summary.targetBytes),
                        })
                      : formatTemplate(ui.resultOverTitle, {
                          target: formatBytes(lang, summary.targetBytes),
                          over: formatBytes(lang, Math.abs(summary.headroomBytes)),
                        })}
                  </span>
                </div>
                <div
                  style={{
                    fontSize: '13px',
                    color: summary.withinTarget ? '#166534' : '#991b1b',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {summary.withinTarget
                    ? formatTemplate(ui.resultHitSub, {
                        headroom: formatBytes(lang, summary.headroomBytes),
                        dpi: summary.selectedDpi,
                        quality: formatNumber(lang, summary.selectedQuality, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        }),
                        mode: summary.selectedGrayscale ? ui.modeLabelGray : ui.modeLabelColor,
                      })
                    : formatTemplate(ui.resultOverSub, {
                        dpi: summary.selectedDpi,
                        quality: formatNumber(lang, summary.selectedQuality, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        }),
                        mode: summary.selectedGrayscale ? ui.modeLabelGray : ui.modeLabelColor,
                      })}
                </div>
              </div>

              {summary.rawSavingsFraction < 0 && (
                <div className="meta" style={{ color: '#b45309', fontWeight: 500 }}>
                  {ui.resultGrewNote}
                </div>
              )}

              {/* 4 KPI Summary Stats */}
              <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}>
                <div className="stat">
                  <span className="meta">{ui.statOriginal}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatBytes(lang, summary.originalBytes)}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statOutput}</span>
                  <strong
                    style={{
                      fontVariantNumeric: 'tabular-nums',
                      color: summary.withinTarget ? '#166534' : '#991b1b',
                    }}
                  >
                    {formatBytes(lang, summary.outputBytes)}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statSaved}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--blue)' }}>
                    {formatPercent(lang, summary.savingsFraction)}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statUtilization}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatPercent(lang, summary.budgetUtilization)}
                  </strong>
                </div>
              </div>

              <div
                className="meta"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '6px 16px',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <span>
                  {ui.statProfile}:{' '}
                  <strong>
                    {formatTemplate(ui.statProfileValue, {
                      dpi: summary.selectedDpi,
                      quality: formatNumber(lang, summary.selectedQuality, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }),
                    })}{' '}
                    ({summary.selectedGrayscale ? ui.modeLabelGray : ui.modeLabelColor})
                  </strong>
                </span>
                <span>
                  {summary.withinTarget ? ui.statHeadroom : ui.statOverage}:{' '}
                  <strong>{formatBytes(lang, Math.abs(summary.headroomBytes))}</strong>
                </span>
              </div>

              {/* Target Budget SVG Bar Chart (role="img", no title element, LTR tabular-nums) */}
              <div style={{ display: 'grid', gap: '6px' }}>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--navy)' }}>
                  {ui.chartHeading}
                </div>
                <svg
                  viewBox="0 0 460 132"
                  role="img"
                  aria-label={formatTemplate(ui.chartAria, {
                    original: formatBytes(lang, summary.originalBytes),
                    target: formatBytes(lang, summary.targetBytes),
                    output: formatBytes(lang, summary.outputBytes),
                  })}
                  style={{
                    width: '100%',
                    height: 'auto',
                    display: 'block',
                    direction: 'ltr',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {/* Background track bars */}
                  <rect x={chartTrackX} y={18} width={chartTrackW} height={22} rx={5} fill="#eef2f6" />
                  <rect x={chartTrackX} y={54} width={chartTrackW} height={22} rx={5} fill="#eef2f6" />
                  <rect x={chartTrackX} y={90} width={chartTrackW} height={22} rx={5} fill="#eef2f6" />

                  {/* Original bar */}
                  <text
                    x={chartTrackX - 8}
                    y={33}
                    textAnchor="end"
                    fontSize="12"
                    fontWeight="600"
                    fill="#334155"
                  >
                    {ui.chartOriginal}
                  </text>
                  <rect x={chartTrackX} y={18} width={origBarW} height={22} rx={5} fill="#64748b" />
                  <text x={chartTrackX + chartTrackW + 8} y={33} fontSize="11.5" fontWeight="600" fill="#1e293b">
                    {formatBytes(lang, summary.originalBytes)}
                  </text>

                  {/* Target Limit bar */}
                  <text
                    x={chartTrackX - 8}
                    y={69}
                    textAnchor="end"
                    fontSize="12"
                    fontWeight="600"
                    fill="#1d4ed8"
                  >
                    {ui.chartTarget}
                  </text>
                  <rect x={chartTrackX} y={54} width={targetBarW} height={22} rx={5} fill="#93c5fd" />
                  <text x={chartTrackX + chartTrackW + 8} y={69} fontSize="11.5" fontWeight="600" fill="#1d4ed8">
                    {formatBytes(lang, summary.targetBytes)}
                  </text>

                  {/* Achieved Output bar */}
                  <text
                    x={chartTrackX - 8}
                    y={105}
                    textAnchor="end"
                    fontSize="12"
                    fontWeight="600"
                    fill={summary.withinTarget ? '#15803d' : '#b91c1c'}
                  >
                    {ui.chartAchieved}
                  </text>
                  <rect
                    x={chartTrackX}
                    y={90}
                    width={achievedBarW}
                    height={22}
                    rx={5}
                    fill={summary.withinTarget ? '#16a34a' : '#dc2626'}
                  />
                  <text
                    x={chartTrackX + chartTrackW + 8}
                    y={105}
                    fontSize="11.5"
                    fontWeight="700"
                    fill={summary.withinTarget ? '#166534' : '#991b1b'}
                  >
                    {formatBytes(lang, summary.outputBytes)}
                  </text>

                  {/* Dashed limit marker across all rows */}
                  <line
                    x1={markerX}
                    y1={12}
                    x2={markerX}
                    y2={118}
                    stroke="#1d4ed8"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                  <text x={markerX} y={10} textAnchor="middle" fontSize="10" fontWeight="700" fill="#1d4ed8">
                    {ui.chartTargetMarker}
                  </text>
                </svg>
              </div>

              {/* Download Button */}
              <div className="actions">
                <button type="button" className="btn primary" onClick={handleDownload}>
                  <IconDownload size={18} aria-hidden />
                  {ui.downloadBtn} ({formatBytes(lang, result!.bytes.byteLength)})
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Adaptive Optimization Trace Table */}
      {displayedTrace.length > 0 && (
        <div className="panel stack">
          <div
            className="field-title"
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <IconArrowsLeftRight size={18} aria-hidden />
            {ui.traceHeading}
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colAttempt}</th>
                  <th>{ui.colPhase}</th>
                  <th>{ui.colDpi}</th>
                  <th>{ui.colQuality}</th>
                  <th>{ui.colMode}</th>
                  <th>{ui.colOutput}</th>
                  <th>{ui.colDelta}</th>
                  <th>{ui.colStatus}</th>
                </tr>
              </thead>
              <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                {displayedTrace.map((row) => (
                  <tr
                    key={row.attempt}
                    style={{
                      background: row.selected ? '#eff6ff' : undefined,
                      fontWeight: row.selected ? 600 : undefined,
                    }}
                  >
                    <td>{row.attempt}</td>
                    <td>{phaseLabel(row.phase, ui)}</td>
                    <td>{row.dpi}</td>
                    <td>
                      {formatNumber(lang, row.quality, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td>{row.grayscale ? ui.modeLabelGray : ui.modeLabelColor}</td>
                    <td>{formatBytes(lang, row.outputBytes)}</td>
                    <td style={{ color: row.withinTarget ? '#166534' : '#991b1b' }}>
                      {row.withinTarget ? '−' : '+'}
                      {formatBytes(lang, Math.abs(row.deltaFromTarget))}
                    </td>
                    <td>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '2px 8px',
                          borderRadius: '999px',
                          fontSize: '12px',
                          fontWeight: 600,
                          color: row.selected
                            ? '#1d4ed8'
                            : row.withinTarget
                              ? '#166534'
                              : '#991b1b',
                          background: row.selected
                            ? '#dbeafe'
                            : row.withinTarget
                              ? '#dcfce7'
                              : '#fee2e2',
                        }}
                      >
                        {row.selected
                          ? ui.statusSelected
                          : row.withinTarget
                            ? ui.statusUnder
                            : ui.statusOver}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Side-by-Side Page Quality Preview */}
      {activePreview && summary && (
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '10px' }}>
            <div
              className="field-title"
              style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}
            >
              <IconPhoto size={18} aria-hidden />
              {ui.previewHeading}
            </div>
            <div className="actions" style={{ margin: 0, alignItems: 'center' }}>
              <button
                type="button"
                className="btn"
                disabled={previewIdx <= 0}
                onClick={() => setPreviewIdx((i) => Math.max(0, i - 1))}
              >
                {ui.prevPage}
              </button>
              <button
                type="button"
                className="btn"
                disabled={previewIdx >= result!.previews.length - 1}
                onClick={() =>
                  setPreviewIdx((i) => Math.min(result!.previews.length - 1, i + 1))
                }
              >
                {ui.nextPage}
              </button>
            </div>
          </div>

          <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatTemplate(ui.previewPageMeta, {
              page: activePreview.pageNumber,
              total: result!.previews.length,
              w: activePreview.widthPx,
              h: activePreview.heightPx,
              size: formatBytes(lang, activePreview.encodedBytes),
            })}
          </div>

          <div className="pair" style={{ gap: '14px' }}>
            <figure style={{ margin: 0, display: 'grid', gap: '6px' }}>
              <figcaption style={{ fontSize: '12px', fontWeight: 600, color: 'var(--navy)' }}>
                {ui.previewOriginalLabel}
              </figcaption>
              <div
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  background: '#ffffff',
                }}
              >
                {activePreview.originalDataUrl && (
                  <img
                    src={activePreview.originalDataUrl}
                    alt={`${ui.previewOriginalLabel} — ${activePreview.pageNumber}`}
                    style={{ width: '100%', height: 'auto', display: 'block' }}
                  />
                )}
              </div>
            </figure>

            <figure style={{ margin: 0, display: 'grid', gap: '6px' }}>
              <figcaption style={{ fontSize: '12px', fontWeight: 600, color: 'var(--blue)' }}>
                {formatTemplate(ui.previewCompressedLabel, {
                  dpi: summary.selectedDpi,
                  quality: formatNumber(lang, summary.selectedQuality, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  }),
                })}
              </figcaption>
              <div
                style={{
                  border: '2px solid var(--blue)',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  background: '#ffffff',
                }}
              >
                <img
                  src={activePreview.compressedDataUrl}
                  alt={`${ui.previewCompressedLabel} — ${activePreview.pageNumber}`}
                  style={{ width: '100%', height: 'auto', display: 'block' }}
                />
              </div>
            </figure>
          </div>
        </div>
      )}

      {/* Per-Page Output Breakdown Table */}
      {summary && summary.pages.length > 0 && (
        <div className="panel stack">
          <div className="field-title">{ui.pageTableHeading}</div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colPage}</th>
                  <th>{ui.colDimensions}</th>
                  <th>{ui.colPageBytes}</th>
                  <th>{ui.colShare}</th>
                </tr>
              </thead>
              <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                {summary.pages.map((p) => (
                  <tr key={p.pageNumber}>
                    <td>{p.pageNumber}</td>
                    <td>
                      {p.widthPx} × {p.heightPx}
                    </td>
                    <td>{formatBytes(lang, p.encodedBytes)}</td>
                    <td>{formatPercent(lang, p.shareOfOutput)}</td>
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
