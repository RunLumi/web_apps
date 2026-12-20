import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconCheck,
  IconCopy,
  IconDownload,
  IconLock,
  IconLockOpen,
  IconPhotoUp,
  IconRestore,
  IconShieldCheck,
  IconSparkles,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  ACCEPTED_FILE_TYPES,
  buildExportFilename,
  BUILTIN_SAMPLE_NAME,
  BUILTIN_SAMPLE_SVG,
  calculateExportGeometry,
  formatByteSize,
  formatDimensions,
  formatScaleFactor,
  getCanvasMimeType,
  getFormatExtension,
  getLockedDimension,
  MAX_CANVAS_SIDE,
  MAX_PADDING,
  MAX_QUALITY_PCT,
  MIN_DIMENSION,
  MIN_PADDING,
  MIN_QUALITY_PCT,
  parseAndSanitizeSvg,
  resolveBackgroundColor,
  SCALE_PRESETS,
  validateSvgFileMeta,
  type BackgroundMode,
  type ExportFormat,
  type ScaleMode,
  type SvgDimensionSource,
} from './raster';

type ExportState = {
  blob: Blob;
  url: string;
  bytes: number;
  filename: string;
  width: number;
  height: number;
};

const PREVIEW_MAX_SIDE = 960;
const CHECKERBOARD_STYLE = {
  backgroundImage:
    'linear-gradient(45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.22) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.22) 75%)',
  backgroundSize: '20px 20px',
  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
} as const;

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Invalid Data URL result'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('Read failed'));
    reader.readAsDataURL(blob);
  });
}

function loadSvgImage(normalizedSvg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([normalizedSvg], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(svgUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(svgUrl);
      reject(new Error('SVG load failed'));
    };
    img.src = svgUrl;
  });
}

export default function App({ ui, common }: AppProps) {
  const [rawSvg, setRawSvg] = useState<string>(BUILTIN_SAMPLE_SVG);
  const [sourceName, setSourceName] = useState<string>(BUILTIN_SAMPLE_NAME);
  const [isSample, setIsSample] = useState<boolean>(true);
  const [over, setOver] = useState<boolean>(false);
  const [fileError, setFileError] = useState<string>('');
  const [renderError, setRenderError] = useState<string>('');

  const [scaleMode, setScaleMode] = useState<ScaleMode>('preset');
  const [scalePreset, setScalePreset] = useState<number>(2);
  const [targetWidth, setTargetWidth] = useState<number>(512);
  const [targetHeight, setTargetHeight] = useState<number>(512);
  const [aspectLocked, setAspectLocked] = useState<boolean>(true);
  const [padding, setPadding] = useState<number>(0);

  const [format, setFormat] = useState<ExportFormat>('png');
  const [qualityPct, setQualityPct] = useState<number>(92);
  const [bgMode, setBgMode] = useState<BackgroundMode>('transparent');
  const [bgColor, setBgColor] = useState<string>('#FFFFFF');

  const [exportState, setExportState] = useState<ExportState | null>(null);
  const [isRendering, setIsRendering] = useState<boolean>(false);

  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [manualDataUrl, setManualDataUrl] = useState<string>('');

  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const parsedResult = useMemo(() => parseAndSanitizeSvg(rawSvg), [rawSvg]);
  const svgInfo = parsedResult.ok ? parsedResult.value : null;

  const parseError = useMemo(() => {
    if (parsedResult.ok) return '';
    if (parsedResult.error === 'empty') return ui.errorSvgEmpty;
    if (parsedResult.error === 'too_large') return ui.errorFileTooLarge;
    if (parsedResult.error === 'missing_svg_root') return ui.errorMissingRoot;
    return ui.errorInvalidMarkup;
  }, [parsedResult, ui.errorFileTooLarge, ui.errorInvalidMarkup, ui.errorMissingRoot, ui.errorSvgEmpty]);

  const geometryResult = useMemo(() => {
    if (!svgInfo) return null;
    return calculateExportGeometry({
      sourceWidth: svgInfo.width,
      sourceHeight: svgInfo.height,
      scaleMode,
      scalePreset,
      targetWidth,
      targetHeight,
      padding,
      maxSide: MAX_CANVAS_SIDE,
    });
  }, [svgInfo, scaleMode, scalePreset, targetWidth, targetHeight, padding]);

  const geometry = geometryResult && geometryResult.ok ? geometryResult.value : null;

  const geometryError = useMemo(() => {
    if (!geometryResult || geometryResult.ok) return '';
    if (geometryResult.error === 'padding_exceeds_max') return ui.errorPaddingTooLarge;
    if (geometryResult.error === 'invalid_source') return ui.errorInvalidSource;
    return ui.errorInvalidTarget;
  }, [geometryResult, ui.errorInvalidSource, ui.errorInvalidTarget, ui.errorPaddingTooLarge]);

  const resolvedBackground = useMemo(
    () => resolveBackgroundColor(format, bgMode, bgColor),
    [format, bgMode, bgColor],
  );

  // Reset copy feedback when export parameters produce a new output
  useEffect(() => {
    setCopyState('idle');
    setManualDataUrl('');
  }, [exportState]);

  useEffect(() => {
    if (copyState !== 'copied') return;
    const timer = window.setTimeout(() => setCopyState('idle'), 2000);
    return () => window.clearTimeout(timer);
  }, [copyState]);

  // Debounced safe SVG Blob rasterization onto Canvas & encoded Blob generation
  useEffect(() => {
    if (!svgInfo || !geometry) {
      setExportState(null);
      setIsRendering(false);
      setRenderError('');
      const canvas = previewRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    let cancelled = false;
    let objectUrl = '';
    setIsRendering(true);
    setRenderError('');

    const timer = window.setTimeout(async () => {
      try {
        const img = await loadSvgImage(svgInfo.normalizedSvg);
        if (cancelled) return;

        const outCanvas = document.createElement('canvas');
        outCanvas.width = geometry.canvasWidth;
        outCanvas.height = geometry.canvasHeight;
        const ctx = outCanvas.getContext('2d');
        if (!ctx) {
          throw new Error('Canvas 2D unavailable');
        }

        if (resolvedBackground !== null) {
          ctx.fillStyle = resolvedBackground;
          ctx.fillRect(0, 0, geometry.canvasWidth, geometry.canvasHeight);
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, geometry.drawX, geometry.drawY, geometry.drawWidth, geometry.drawHeight);

        // Draw crisp scaled preview reflecting padding, fill color, and exact aspect ratio
        const previewCanvas = previewRef.current;
        if (previewCanvas) {
          const previewScale = Math.min(
            1,
            PREVIEW_MAX_SIDE / Math.max(geometry.canvasWidth, geometry.canvasHeight),
          );
          const pW = Math.max(1, Math.round(geometry.canvasWidth * previewScale));
          const pH = Math.max(1, Math.round(geometry.canvasHeight * previewScale));
          if (previewCanvas.width !== pW || previewCanvas.height !== pH) {
            previewCanvas.width = pW;
            previewCanvas.height = pH;
          }
          const pCtx = previewCanvas.getContext('2d');
          if (pCtx) {
            pCtx.clearRect(0, 0, pW, pH);
            pCtx.imageSmoothingEnabled = true;
            pCtx.imageSmoothingQuality = 'high';
            pCtx.drawImage(outCanvas, 0, 0, pW, pH);
          }
        }

        const mime = getCanvasMimeType(format);
        const quality = format === 'png' ? undefined : qualityPct / 100;
        const blob = await new Promise<Blob | null>((resolve) =>
          outCanvas.toBlob(resolve, mime, quality),
        );

        outCanvas.width = 0;
        outCanvas.height = 0;

        if (cancelled) return;
        if (!blob) {
          setExportState(null);
          setRenderError(ui.errorRender);
          setIsRendering(false);
          return;
        }

        objectUrl = URL.createObjectURL(blob);
        setExportState({
          blob,
          url: objectUrl,
          bytes: blob.size,
          filename: buildExportFilename(
            sourceName,
            geometry.canvasWidth,
            geometry.canvasHeight,
            format,
          ),
          width: geometry.canvasWidth,
          height: geometry.canvasHeight,
        });
        setIsRendering(false);
      } catch {
        if (!cancelled) {
          setExportState(null);
          setRenderError(ui.errorRender);
          setIsRendering(false);
        }
      }
    }, 140);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [svgInfo, geometry, resolvedBackground, format, qualityPct, sourceName, ui.errorRender]);

  const applyNewMarkup = useCallback((markup: string, name: string, sample: boolean) => {
    setFileError('');
    setRenderError('');
    setRawSvg(markup);
    setSourceName(name);
    setIsSample(sample);
    const parsed = parseAndSanitizeSvg(markup);
    if (parsed.ok) {
      setTargetWidth(Math.max(MIN_DIMENSION, Math.min(MAX_CANVAS_SIDE, Math.round(parsed.value.width))));
      setTargetHeight(
        Math.max(MIN_DIMENSION, Math.min(MAX_CANVAS_SIDE, Math.round(parsed.value.height))),
      );
    }
  }, []);

  const handleFile = useCallback(
    async (file: File) => {
      setFileError('');
      const meta = validateSvgFileMeta(file.name, file.type, file.size);
      if (!meta.ok) {
        if (meta.error === 'invalid_type') setFileError(ui.errorFileType);
        else if (meta.error === 'empty') setFileError(ui.errorFileEmpty);
        else setFileError(ui.errorFileTooLarge);
        return;
      }
      try {
        const text = await file.text();
        applyNewMarkup(text, file.name, false);
      } catch {
        setFileError(ui.errorRender);
      }
    },
    [applyNewMarkup, ui.errorFileEmpty, ui.errorFileTooLarge, ui.errorFileType, ui.errorRender],
  );

  const handleLoadSample = useCallback(() => {
    applyNewMarkup(BUILTIN_SAMPLE_SVG, BUILTIN_SAMPLE_NAME, true);
  }, [applyNewMarkup]);

  const handleClear = useCallback(() => {
    setFileError('');
    setRenderError('');
    setRawSvg('');
    setSourceName('');
    setIsSample(false);
    setExportState(null);
  }, []);

  const handleReset = useCallback(() => {
    applyNewMarkup(BUILTIN_SAMPLE_SVG, BUILTIN_SAMPLE_NAME, true);
    setScaleMode('preset');
    setScalePreset(2);
    setTargetWidth(512);
    setTargetHeight(512);
    setAspectLocked(true);
    setPadding(0);
    setFormat('png');
    setQualityPct(92);
    setBgMode('transparent');
    setBgColor('#FFFFFF');
  }, [applyNewMarkup]);

  const handleScaleModeChange = (nextMode: ScaleMode) => {
    setScaleMode(nextMode);
    if (nextMode === 'custom' && svgInfo) {
      setTargetWidth(
        Math.max(
          MIN_DIMENSION,
          Math.min(MAX_CANVAS_SIDE, Math.round(svgInfo.width * scalePreset)),
        ),
      );
      setTargetHeight(
        Math.max(
          MIN_DIMENSION,
          Math.min(MAX_CANVAS_SIDE, Math.round(svgInfo.height * scalePreset)),
        ),
      );
    }
  };

  const handleCustomWidthChange = (rawValue: string) => {
    const num = Number(rawValue);
    if (!Number.isFinite(num) || num <= 0) {
      setTargetWidth(0);
      return;
    }
    const clamped = Math.min(MAX_CANVAS_SIDE, Math.round(num));
    if (aspectLocked && svgInfo) {
      const next = getLockedDimension('width', clamped, svgInfo.width, svgInfo.height);
      setTargetWidth(next.width);
      setTargetHeight(next.height);
    } else {
      setTargetWidth(clamped);
    }
  };

  const handleCustomHeightChange = (rawValue: string) => {
    const num = Number(rawValue);
    if (!Number.isFinite(num) || num <= 0) {
      setTargetHeight(0);
      return;
    }
    const clamped = Math.min(MAX_CANVAS_SIDE, Math.round(num));
    if (aspectLocked && svgInfo) {
      const next = getLockedDimension('height', clamped, svgInfo.width, svgInfo.height);
      setTargetWidth(next.width);
      setTargetHeight(next.height);
    } else {
      setTargetHeight(clamped);
    }
  };

  const handleCopyDataUrl = async () => {
    if (!exportState) return;
    try {
      const dataUrl = await blobToDataUrl(exportState.blob);
      try {
        await navigator.clipboard.writeText(dataUrl);
        setCopyState('copied');
        setManualDataUrl('');
      } catch {
        setManualDataUrl(dataUrl);
        setCopyState('failed');
      }
    } catch {
      setRenderError(ui.errorRender);
    }
  };

  const totalRemoved = svgInfo
    ? svgInfo.sanitize.removedScripts +
      svgInfo.sanitize.removedForeignObjects +
      svgInfo.sanitize.removedEventHandlers +
      svgInfo.sanitize.removedUnsafeUrls
    : 0;
  const externalRefCount = svgInfo ? svgInfo.sanitize.externalRefs.length : 0;

  const dimSourceLabelMap: Record<SvgDimensionSource, string> = {
    explicit: ui.dimExplicit,
    viewBox: ui.dimViewBox,
    mixed: ui.dimMixed,
    missing: ui.dimMissing,
  };

  const formatBadge =
    format === 'jpeg' ? ui.badgeJpeg : format === 'webp' ? ui.badgeWebp : ui.badgePng;
  const displayError = fileError || parseError || geometryError || renderError;
  const activeFilename = !rawSvg.trim()
    ? ui.dropPrompt
    : isSample
      ? ui.sampleLoaded
      : sourceName || ui.markupLabel;

  const sanitizerSummary = useMemo(() => {
    if (!svgInfo) return '';
    if (totalRemoved === 0 && externalRefCount === 0) return ui.sanitizerClean;
    const parts: string[] = [];
    if (totalRemoved > 0) {
      parts.push(ui.sanitizerFlagged.replace('{count}', String(totalRemoved)));
    }
    if (externalRefCount > 0) {
      parts.push(ui.sanitizerExternalSuffix.replace('{count}', String(externalRefCount)));
    }
    return parts.join(' · ');
  }, [svgInfo, totalRemoved, externalRefCount, ui.sanitizerClean, ui.sanitizerExternalSuffix, ui.sanitizerFlagged]);

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <h2>{ui.sourceHeading}</h2>
          <div
            className={'drop' + (over ? ' over' : '')}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              if (e.dataTransfer.files.length) void handleFile(e.dataTransfer.files[0]);
            }}
          >
            <IconPhotoUp size={32} color="var(--blue)" aria-hidden />
            <p>{activeFilename}</p>
            <div className="actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
              <label>
                <span className="file-btn">
                  {ui.chooseFile}
                  <input
                    type="file"
                    accept={ACCEPTED_FILE_TYPES.join(',')}
                    onChange={(e) => {
                      if (e.target.files?.length) void handleFile(e.target.files[0]);
                      e.target.value = '';
                    }}
                  />
                </span>
              </label>
              <button type="button" className="btn" onClick={handleLoadSample}>
                <IconSparkles size={17} aria-hidden />
                {ui.loadSample}
              </button>
              <button type="button" className="btn" onClick={handleClear} disabled={!rawSvg}>
                {ui.clearSource}
              </button>
            </div>
            <span className="meta">{ui.formatsHint}</span>
          </div>

          <label>
            {ui.markupLabel}
            <textarea
              dir="ltr"
              rows={7}
              spellCheck={false}
              value={rawSvg}
              placeholder={ui.pastePlaceholder}
              onChange={(e) => {
                setFileError('');
                setRenderError('');
                setRawSvg(e.target.value);
                setIsSample(false);
                if (!sourceName || sourceName === BUILTIN_SAMPLE_NAME) {
                  setSourceName('pasted-vector.svg');
                }
              }}
              style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12 }}
            />
          </label>

          {svgInfo?.dimensionSource === 'missing' && (
            <p className="meta" role="status">
              {ui.dimensionSourceNote}
            </p>
          )}

          {svgInfo && (totalRemoved > 0 || externalRefCount > 0) && (
            <div className="stack" role="status" style={{ padding: 12, borderRadius: 10, border: '1px solid var(--line, rgba(148,163,184,0.4))' }}>
              <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
                <IconShieldCheck size={18} color="var(--blue)" aria-hidden />
                <strong>{ui.sanitizeHeading}</strong>
              </div>
              {totalRemoved > 0 && (
                <div className="stack" style={{ gap: 4 }}>
                  <span className="meta">{ui.sanitizeRemovedSummary}</span>
                  <ul className="meta" style={{ margin: 0, paddingInlineStart: 18 }}>
                    {svgInfo.sanitize.removedScripts > 0 && (
                      <li>{`${svgInfo.sanitize.removedScripts} ${ui.sanitizeScripts}`}</li>
                    )}
                    {svgInfo.sanitize.removedForeignObjects > 0 && (
                      <li>{`${svgInfo.sanitize.removedForeignObjects} ${ui.sanitizeForeignObjects}`}</li>
                    )}
                    {svgInfo.sanitize.removedEventHandlers > 0 && (
                      <li>{`${svgInfo.sanitize.removedEventHandlers} ${ui.sanitizeHandlers}`}</li>
                    )}
                    {svgInfo.sanitize.removedUnsafeUrls > 0 && (
                      <li>{`${svgInfo.sanitize.removedUnsafeUrls} ${ui.sanitizeUnsafeUrls}`}</li>
                    )}
                  </ul>
                </div>
              )}
              {externalRefCount > 0 && (
                <div className="stack" style={{ gap: 4 }}>
                  <span className="meta">{ui.externalRefsHeading}</span>
                  <ul className="meta" style={{ margin: 0, paddingInlineStart: 18 }}>
                    {svgInfo.sanitize.externalRefs.map((ref) => (
                      <li key={ref} dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                        <code className="output" dir="ltr">
                          {ref}
                        </code>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="panel stack">
          <h2>{ui.scaleHeading}</h2>
          <label>
            {ui.scaleMode}
            <select
              value={scaleMode}
              onChange={(e) => handleScaleModeChange(e.target.value as ScaleMode)}
            >
              <option value="preset">{ui.scaleModePreset}</option>
              <option value="custom">{ui.scaleModeCustom}</option>
            </select>
          </label>

          {scaleMode === 'preset' ? (
            <div className="stack" style={{ gap: 6 }}>
              <span className="meta">{ui.presetScaleLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                {SCALE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={scalePreset === preset ? 'btn primary' : 'btn'}
                    aria-pressed={scalePreset === preset}
                    onClick={() => setScalePreset(preset)}
                  >
                    {`${preset}×`}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="stack">
              <div className="pair">
                <label>
                  {ui.customWidth}
                  <input
                    type="number"
                    min={MIN_DIMENSION}
                    max={MAX_CANVAS_SIDE}
                    step={1}
                    value={targetWidth || ''}
                    onChange={(e) => handleCustomWidthChange(e.target.value)}
                  />
                </label>
                <label>
                  {ui.customHeight}
                  <input
                    type="number"
                    min={MIN_DIMENSION}
                    max={MAX_CANVAS_SIDE}
                    step={1}
                    value={targetHeight || ''}
                    onChange={(e) => handleCustomHeightChange(e.target.value)}
                  />
                </label>
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  aria-pressed={aspectLocked}
                  onClick={() => setAspectLocked((prev) => !prev)}
                >
                  {aspectLocked ? (
                    <IconLock size={17} aria-hidden />
                  ) : (
                    <IconLockOpen size={17} aria-hidden />
                  )}
                  {ui.lockAspect}
                </button>
              </div>
            </div>
          )}

          <Range
            label={ui.paddingLabel}
            min={MIN_PADDING}
            max={MAX_PADDING}
            step={1}
            value={padding}
            unit={ui.pxUnit}
            onChange={setPadding}
          />

          {geometry?.wasClamped && (
            <p className="meta" role="status">
              {ui.clampedNotice}
            </p>
          )}
        </div>

        <div className="panel stack">
          <h2>{ui.exportHeading}</h2>
          <div className="pair">
            <label>
              {ui.formatLabel}
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as ExportFormat)}
              >
                <option value="png">{ui.formatPng}</option>
                <option value="jpeg">{ui.formatJpeg}</option>
                <option value="webp">{ui.formatWebp}</option>
              </select>
            </label>
            <label>
              {ui.backgroundLabel}
              <select
                value={format === 'jpeg' ? 'solid' : bgMode}
                disabled={format === 'jpeg'}
                onChange={(e) => setBgMode(e.target.value as BackgroundMode)}
              >
                <option value="transparent">{ui.backgroundTransparent}</option>
                <option value="solid">{ui.backgroundSolid}</option>
              </select>
            </label>
          </div>

          {format !== 'png' && (
            <Range
              label={ui.qualityLabel}
              min={MIN_QUALITY_PCT}
              max={MAX_QUALITY_PCT}
              step={1}
              value={qualityPct}
              unit={ui.percentUnit}
              onChange={setQualityPct}
            />
          )}

          {(format === 'jpeg' || bgMode === 'solid') && (
            <label>
              {ui.backgroundColor}
              <div className="row">
                <input
                  type="color"
                  aria-label={ui.backgroundColor}
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value.toUpperCase())}
                />
                <code className="output" dir="ltr">
                  {bgColor.toUpperCase()}
                </code>
              </div>
            </label>
          )}

          {format === 'jpeg' && <p className="meta">{ui.jpegBackgroundNote}</p>}
        </div>
      </div>

      <div className="stack panel" aria-live="polite">
        <h2>{ui.previewHeading}</h2>
        {displayError && <p role="alert">{displayError}</p>}

        {svgInfo && geometry ? (
          <>
            <div
              style={{
                ...CHECKERBOARD_STYLE,
                width: '100%',
                maxWidth: 480,
                marginInline: 'auto',
                borderRadius: 12,
                overflow: 'hidden',
                border: '1px solid var(--line, rgba(148,163,184,0.35))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 12,
                minHeight: 220,
              }}
            >
              <canvas
                ref={previewRef}
                role="img"
                aria-label={ui.previewAriaLabel}
                style={{
                  display: 'block',
                  maxWidth: '100%',
                  maxHeight: 360,
                  width: 'auto',
                  height: 'auto',
                }}
              />
            </div>

            <div className="pair">
              <div className="stat">
                <span>{ui.statSourceSize}</span>
                <strong dir="ltr">{formatDimensions(svgInfo.width, svgInfo.height)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statOutputSize}</span>
                <strong dir="ltr">
                  {formatDimensions(geometry.canvasWidth, geometry.canvasHeight)}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statFileSize}</span>
                <strong dir="ltr">
                  {isRendering || !exportState ? ui.encodingLabel : formatByteSize(exportState.bytes)}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statFormatScale}</span>
                <strong dir="ltr">
                  {`${formatBadge} · ${formatScaleFactor(geometry.effectiveScaleX, geometry.effectiveScaleY)}`}
                </strong>
              </div>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {exportState && !isRendering ? (
                <a
                  href={exportState.url}
                  download={exportState.filename}
                  className="btn primary"
                >
                  <IconDownload size={18} aria-hidden />
                  {`${ui.downloadLabel} .${getFormatExtension(format)}`}
                </a>
              ) : (
                <button type="button" className="btn primary" disabled>
                  <IconDownload size={18} aria-hidden />
                  {ui.encodingLabel}
                </button>
              )}
              <button
                type="button"
                className="btn"
                disabled={!exportState || isRendering}
                aria-live="polite"
                onClick={() => void handleCopyDataUrl()}
              >
                {copyState === 'copied' ? (
                  <IconCheck size={18} aria-hidden />
                ) : (
                  <IconCopy size={18} aria-hidden />
                )}
                {copyState === 'copied' ? common.copied : ui.copyDataUrl}
              </button>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRestore size={18} aria-hidden />
                {common.reset}
              </button>
            </div>

            {copyState === 'failed' && manualDataUrl && (
              <label>
                {common.copyManually}
                <textarea
                  readOnly
                  dir="ltr"
                  rows={3}
                  value={manualDataUrl}
                  onFocus={(e) => e.target.select()}
                />
              </label>
            )}

            <div className="stack">
              <h3>{ui.specHeading}</h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.specMetric}</th>
                      <th>{ui.specValue}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>{ui.specDimSource}</td>
                      <td>{dimSourceLabelMap[svgInfo.dimensionSource]}</td>
                    </tr>
                    <tr>
                      <td>{ui.specContentBox}</td>
                      <td dir="ltr">{formatDimensions(geometry.drawWidth, geometry.drawHeight)}</td>
                    </tr>
                    <tr>
                      <td>{ui.specPadding}</td>
                      <td dir="ltr">{`${geometry.padding}${ui.pxUnit}`}</td>
                    </tr>
                    <tr>
                      <td>{ui.specEffectiveScale}</td>
                      <td dir="ltr">
                        {formatScaleFactor(geometry.effectiveScaleX, geometry.effectiveScaleY)}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.specBackground}</td>
                      <td dir="ltr">
                        {resolvedBackground === null ? (
                          ui.backgroundTransparent
                        ) : (
                          <code className="output" dir="ltr">
                            {resolvedBackground}
                          </code>
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.specSanitizer}</td>
                      <td>{sanitizerSummary}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <div className="preview stack" style={{ alignItems: 'center', textAlign: 'center' }}>
            <p>{ui.emptyPrompt}</p>
            <button type="button" className="btn primary" onClick={handleLoadSample}>
              <IconSparkles size={17} aria-hidden />
              {ui.loadSample}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
