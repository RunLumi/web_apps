import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  IconAlertTriangle,
  IconChevronLeft,
  IconChevronRight,
  IconCircleCheck,
  IconDownload,
  IconFileDownload,
  IconInfoCircle,
  IconLayoutGrid,
  IconPhoto,
  IconPlayerPause,
  IconPlayerPlay,
  IconRestore,
  IconSparkles,
  IconUpload,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  applyGlobalDelay,
  applySpeedMultiplier,
  BOUNDS,
  buildDelayChartData,
  buildDemoGifBytes,
  buildEditedGifFilename,
  buildFramePngFilename,
  buildFramesZipFilename,
  buildSpriteSheetFilename,
  buildStoredZip,
  computeSpriteSheetLayout,
  computeTimingSummary,
  createTimelineFromDecoded,
  decimateFrames,
  decodeGifFrames,
  encodeGifFrames,
  GifDecodeError,
  isAcceptedGifFile,
  isDelayBrowserClamped,
  moveFrame,
  resetTimeline,
  resolvePlaybackSequence,
  sanitizeFilenameStem,
  setFrameDelayOverride,
  SPEED_PRESETS,
  toggleFrameKept,
  type DecodedGif,
  type TimelineFrame,
  type ZipEntry,
} from './gifStudio';

type StatusMessage = {
  kind: 'ok' | 'info' | 'error';
  text: string;
};

type ThumbnailAsset = {
  sourceIndex: number;
  dataUrl: string;
};

function interpolate(template: string, params: Record<string, string>): string {
  let out = template;
  for (const [k, v] of Object.entries(params)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out;
}

function frameRgbaToCanvas(rgba: Uint8Array, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const imgData = new ImageData(new Uint8ClampedArray(rgba), width, height);
    ctx.putImageData(imgData, 0, 0);
  }
  return canvas;
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } catch {
      resolve(null);
    }
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
}

function waitNextFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 16);
  });
}

const CHECKERBOARD_BG =
  'repeating-conic-gradient(rgba(148,163,184,0.18) 0% 25%, rgba(15,23,42,0.06) 0% 50%) 50% / 16px 16px';

export default function App({ lang, ui }: AppProps) {
  const dir = getLocale(lang).dir;
  const uid = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [decoded, setDecoded] = useState<DecodedGif | null>(null);
  const [thumbnails, setThumbnails] = useState<ThumbnailAsset[]>([]);
  const [sourceName, setSourceName] = useState<string>(ui.demoFileStem);
  const [isDemoSource, setIsDemoSource] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [timeline, setTimeline] = useState<TimelineFrame[]>([]);
  const [speed, setSpeed] = useState<number>(1);
  const [reverse, setReverse] = useState<boolean>(false);
  const [boomerang, setBoomerang] = useState<boolean>(false);
  const [loopCountRaw, setLoopCountRaw] = useState<string>('0');
  const [globalDelayRaw, setGlobalDelayRaw] = useState<string>('100');
  const [spriteCols, setSpriteCols] = useState<number>(BOUNDS.defaultSpriteCols);

  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [playIndex, setPlayIndex] = useState<number>(0);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [status, setStatus] = useState<StatusMessage | null>(null);
  const [errorAlert, setErrorAlert] = useState<string | null>(null);

  const sequence = useMemo(
    () => resolvePlaybackSequence(timeline, { speed, reverse, boomerang }),
    [boomerang, reverse, speed, timeline],
  );

  const keptSourceCount = useMemo(() => timeline.filter((f) => f.kept).length, [timeline]);

  const summary = useMemo(() => {
    if (!decoded) return null;
    return computeTimingSummary(sequence, decoded.frames, keptSourceCount);
  }, [decoded, keptSourceCount, sequence]);

  const chartData = useMemo(() => buildDelayChartData(sequence), [sequence]);

  const spriteLayout = useMemo(() => {
    if (!decoded || sequence.length === 0) return null;
    return computeSpriteSheetLayout(
      sequence.length,
      decoded.width,
      decoded.height,
      spriteCols,
      8,
    );
  }, [decoded, sequence.length, spriteCols]);

  const sourceStem = useMemo(() => sanitizeFilenameStem(sourceName), [sourceName]);

  const parsedLoopCount = Number(loopCountRaw);
  const loopCountValid =
    loopCountRaw.trim() !== '' &&
    Number.isInteger(parsedLoopCount) &&
    parsedLoopCount >= BOUNDS.minLoopCount &&
    parsedLoopCount <= BOUNDS.maxLoopCount;

  const parsedGlobalDelay = Number(globalDelayRaw);
  const globalDelayValid =
    globalDelayRaw.trim() !== '' &&
    Number.isFinite(parsedGlobalDelay) &&
    parsedGlobalDelay >= BOUNDS.minDelayOverrideMs &&
    parsedGlobalDelay <= BOUNDS.maxDelayOverrideMs;

  // Keep playIndex in bounds whenever sequence shrinks
  useEffect(() => {
    if (sequence.length === 0) {
      setPlayIndex(0);
      return;
    }
    setPlayIndex((prev) => (prev >= sequence.length ? 0 : prev));
  }, [sequence.length]);

  // Build crisp thumbnail data URLs when a GIF is decoded
  useEffect(() => {
    if (!decoded) {
      setThumbnails([]);
      return;
    }
    const next: ThumbnailAsset[] = decoded.frames.map((frame) => {
      const c = frameRgbaToCanvas(frame.rgba, decoded.width, decoded.height);
      return {
        sourceIndex: frame.index,
        dataUrl: c.toDataURL('image/png'),
      };
    });
    setThumbnails(next);
  }, [decoded]);

  const thumbnailMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const t of thumbnails) {
      map.set(t.sourceIndex, t.dataUrl);
    }
    return map;
  }, [thumbnails]);

  // Draw active preview frame on canvas
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !decoded || sequence.length === 0) return;
    const safeIdx = playIndex < sequence.length ? playIndex : 0;
    const active = sequence[safeIdx];
    if (!active) return;
    const srcFrame = decoded.frames[active.sourceIndex];
    if (!srcFrame) return;

    if (canvas.width !== decoded.width || canvas.height !== decoded.height) {
      canvas.width = decoded.width;
      canvas.height = decoded.height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const imgData = new ImageData(new Uint8ClampedArray(srcFrame.rgba), decoded.width, decoded.height);
    ctx.putImageData(imgData, 0, 0);
  }, [decoded, playIndex, sequence]);

  // Animated playback timer using exact resolved frame delays
  useEffect(() => {
    if (!decoded || !isPlaying || sequence.length <= 1) return;
    const safeIdx = playIndex < sequence.length ? playIndex : 0;
    const active = sequence[safeIdx];
    const delayMs = active ? Math.max(10, active.delayMs) : 100;
    const timerId = window.setTimeout(() => {
      setPlayIndex((prev) => (prev + 1) % sequence.length);
    }, delayMs);
    return () => window.clearTimeout(timerId);
  }, [decoded, isPlaying, playIndex, sequence]);

  const applyDecodedGif = useCallback(
    (gif: DecodedGif, name: string, demo: boolean) => {
      setDecoded(gif);
      setSourceName(name);
      setIsDemoSource(demo);
      setTimeline(createTimelineFromDecoded(gif));
      setSpeed(1);
      setReverse(false);
      setBoomerang(false);
      setLoopCountRaw(String(gif.loopCount));
      setGlobalDelayRaw(String(gif.frames[0]?.delayMs || 100));
      setPlayIndex(0);
      setIsPlaying(true);
      setErrorAlert(null);

      const delays: number[] = gif.frames.map((f) => f.delayMs);
      const totalMs = delays.reduce((sum, d) => sum + d, 0);

      setStatus({
        kind: 'ok',
        text: demo
          ? interpolate(ui.statusLoadedDemo, {
              width: formatNumber(lang, gif.width),
              height: formatNumber(lang, gif.height),
              count: formatNumber(lang, gif.frames.length),
              duration: formatNumber(lang, totalMs),
            })
          : interpolate(ui.statusLoadedFile, {
              name,
              version: gif.version,
              width: formatNumber(lang, gif.width),
              height: formatNumber(lang, gif.height),
              count: formatNumber(lang, gif.frames.length),
            }),
      });
    },
    [lang, ui.statusLoadedDemo, ui.statusLoadedFile],
  );

  const handleLoadDemo = useCallback(() => {
    try {
      const demoBytes = buildDemoGifBytes();
      const gif = decodeGifFrames(demoBytes);
      applyDecodedGif(gif, `${ui.demoFileStem}.gif`, true);
    } catch {
      setErrorAlert(ui.errorInvalidGif);
    }
  }, [applyDecodedGif, ui.demoFileStem, ui.errorInvalidGif]);

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setErrorAlert(null);
      setStatus(null);

      if (!isAcceptedGifFile(file.type, file.name)) {
        setErrorAlert(ui.errorUnsupportedFile);
        return;
      }
      if (file.size > BOUNDS.maxFileSizeBytes) {
        setErrorAlert(ui.errorFileTooLarge);
        return;
      }

      try {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const gif = decodeGifFrames(bytes);
        applyDecodedGif(gif, file.name, false);
      } catch (err) {
        if (err instanceof GifDecodeError) {
          if (err.code === 'DIMENSIONS_TOO_LARGE') {
            setErrorAlert(ui.errorDimensionsTooLarge);
            return;
          }
          if (err.code === 'TOO_MANY_FRAMES') {
            setErrorAlert(ui.errorTooManyFrames);
            return;
          }
        }
        setErrorAlert(ui.errorInvalidGif);
      }
    },
    [
      applyDecodedGif,
      ui.errorDimensionsTooLarge,
      ui.errorFileTooLarge,
      ui.errorInvalidGif,
      ui.errorTooManyFrames,
      ui.errorUnsupportedFile,
    ],
  );

  const handleStep = useCallback(
    (delta: number) => {
      if (sequence.length === 0) return;
      setIsPlaying(false);
      setPlayIndex((prev) => (prev + delta + sequence.length) % sequence.length);
    },
    [sequence.length],
  );

  const handleApplyGlobalDelay = useCallback(() => {
    if (!globalDelayValid) {
      setErrorAlert(ui.errorInvalidGlobalDelay);
      return;
    }
    setErrorAlert(null);
    const rounded = Math.round(parsedGlobalDelay / 10) * 10;
    setTimeline((prev) => applyGlobalDelay(prev, rounded));
    setStatus({
      kind: 'ok',
      text: interpolate(ui.statusGlobalDelayApplied, { delay: formatNumber(lang, rounded) }),
    });
  }, [globalDelayValid, lang, parsedGlobalDelay, ui.errorInvalidGlobalDelay, ui.statusGlobalDelayApplied]);

  const handleDecimate = useCallback(() => {
    setErrorAlert(null);
    setTimeline((prev) => {
      const next = decimateFrames(prev, 2);
      const kept = next.filter((f) => f.kept).length;
      setStatus({
        kind: 'info',
        text: interpolate(ui.statusDecimated, { kept: formatNumber(lang, kept) }),
      });
      return next;
    });
  }, [lang, ui.statusDecimated]);

  const handleResetTimeline = useCallback(() => {
    if (!decoded) return;
    setErrorAlert(null);
    setTimeline(resetTimeline(decoded));
    setSpeed(1);
    setReverse(false);
    setBoomerang(false);
    setLoopCountRaw(String(decoded.loopCount));
    setPlayIndex(0);
    setStatus({ kind: 'info', text: ui.statusReset });
  }, [decoded, ui.statusReset]);

  const handleDownloadEditedGif = useCallback(async () => {
    if (!decoded || sequence.length === 0) {
      setErrorAlert(ui.errorNoFramesKept);
      return;
    }
    if (!loopCountValid) {
      setErrorAlert(ui.errorInvalidLoopCount);
      return;
    }

    setErrorAlert(null);
    setIsBusy(true);
    setStatus({ kind: 'info', text: ui.exportingGifStatus });
    await waitNextFrame();

    try {
      const encodeInputs = sequence.map((step) => ({
        width: decoded.width,
        height: decoded.height,
        rgba: decoded.frames[step.sourceIndex].rgba,
        delayMs: step.delayMs,
      }));
      const gifBytes = encodeGifFrames(encodeInputs, {
        loopCount: parsedLoopCount,
        maxColors: 256,
      });
      const filename = buildEditedGifFilename(sourceStem, { speed, reverse, boomerang });
      const blob = new Blob([new Uint8Array(gifBytes)], { type: 'image/gif' });
      triggerBlobDownload(blob, filename);
      setStatus({
        kind: 'ok',
        text: interpolate(ui.statusGifExported, {
          name: filename,
          size: formatBytes(lang, blob.size),
          count: formatNumber(lang, sequence.length),
        }),
      });
    } catch {
      setErrorAlert(ui.errorExportFailed);
    } finally {
      setIsBusy(false);
    }
  }, [
    boomerang,
    decoded,
    lang,
    loopCountValid,
    parsedLoopCount,
    reverse,
    sequence,
    sourceStem,
    speed,
    ui.errorExportFailed,
    ui.errorInvalidLoopCount,
    ui.errorNoFramesKept,
    ui.exportingGifStatus,
    ui.statusGifExported,
  ]);

  const handleDownloadSpriteSheet = useCallback(async () => {
    if (!decoded || sequence.length === 0 || !spriteLayout) {
      setErrorAlert(ui.errorNoFramesKept);
      return;
    }

    setErrorAlert(null);
    setIsBusy(true);
    setStatus({ kind: 'info', text: ui.exportingSpriteStatus });
    await waitNextFrame();

    try {
      const sheetCanvas = document.createElement('canvas');
      sheetCanvas.width = spriteLayout.width;
      sheetCanvas.height = spriteLayout.height;
      const ctx = sheetCanvas.getContext('2d');
      if (!ctx) throw new Error('no-ctx');

      ctx.clearRect(0, 0, sheetCanvas.width, sheetCanvas.height);

      for (const cell of spriteLayout.cells) {
        const step = sequence[cell.index];
        if (!step) continue;
        const srcFrame = decoded.frames[step.sourceIndex];
        if (!srcFrame) continue;
        const tileCanvas = frameRgbaToCanvas(srcFrame.rgba, decoded.width, decoded.height);
        ctx.drawImage(tileCanvas, cell.x, cell.y, cell.width, cell.height);
      }

      const blob = await canvasToPngBlob(sheetCanvas);
      if (!blob) throw new Error('no-blob');

      const filename = buildSpriteSheetFilename(sourceStem, spriteLayout.cols, sequence.length);
      triggerBlobDownload(blob, filename);
      setStatus({
        kind: 'ok',
        text: interpolate(ui.statusSpriteExported, {
          name: filename,
          width: formatNumber(lang, spriteLayout.width),
          height: formatNumber(lang, spriteLayout.height),
          size: formatBytes(lang, blob.size),
        }),
      });
    } catch {
      setErrorAlert(ui.errorExportFailed);
    } finally {
      setIsBusy(false);
    }
  }, [
    decoded,
    lang,
    sequence,
    sourceStem,
    spriteLayout,
    ui.errorExportFailed,
    ui.errorNoFramesKept,
    ui.exportingSpriteStatus,
    ui.statusSpriteExported,
  ]);

  const handleDownloadAllZip = useCallback(async () => {
    if (!decoded || sequence.length === 0) {
      setErrorAlert(ui.errorNoFramesKept);
      return;
    }

    setErrorAlert(null);
    setIsBusy(true);
    setStatus({
      kind: 'info',
      text: interpolate(ui.exportingZipStatus, { count: formatNumber(lang, sequence.length) }),
    });
    await waitNextFrame();

    try {
      const entries: ZipEntry[] = [];
      for (let i = 0; i < sequence.length; i++) {
        const step = sequence[i];
        const srcFrame = decoded.frames[step.sourceIndex];
        if (!srcFrame) continue;
        const tileCanvas = frameRgbaToCanvas(srcFrame.rgba, decoded.width, decoded.height);
        const blob = await canvasToPngBlob(tileCanvas);
        if (!blob) continue;
        const arrBuf = await blob.arrayBuffer();
        entries.push({
          name: buildFramePngFilename(sourceStem, i),
          data: new Uint8Array(arrBuf),
        });
      }

      if (entries.length === 0) throw new Error('empty-zip');

      const zipBytes = buildStoredZip(entries);
      const filename = buildFramesZipFilename(sourceStem, entries.length);
      const zipBlob = new Blob([new Uint8Array(zipBytes)], { type: 'application/zip' });
      triggerBlobDownload(zipBlob, filename);

      setStatus({
        kind: 'ok',
        text: interpolate(ui.statusZipExported, {
          name: filename,
          count: formatNumber(lang, entries.length),
          size: formatBytes(lang, zipBlob.size),
        }),
      });
    } catch {
      setErrorAlert(ui.errorExportFailed);
    } finally {
      setIsBusy(false);
    }
  }, [
    decoded,
    lang,
    sequence,
    sourceStem,
    ui.errorExportFailed,
    ui.errorNoFramesKept,
    ui.exportingZipStatus,
    ui.statusZipExported,
  ]);

  const handleDownloadSinglePng = useCallback(
    async (sourceIndex: number) => {
      if (!decoded) return;
      const frame = decoded.frames[sourceIndex];
      if (!frame) return;
      const tileCanvas = frameRgbaToCanvas(frame.rgba, decoded.width, decoded.height);
      const blob = await canvasToPngBlob(tileCanvas);
      if (!blob) {
        setErrorAlert(ui.errorExportFailed);
        return;
      }
      const filename = buildFramePngFilename(sourceStem, sourceIndex);
      triggerBlobDownload(blob, filename);
      setStatus({
        kind: 'ok',
        text: interpolate(ui.statusSinglePng, { name: filename }),
      });
    },
    [decoded, sourceStem, ui.errorExportFailed, ui.statusSinglePng],
  );

  const activeStep = sequence.length > 0 ? sequence[Math.min(playIndex, sequence.length - 1)] : null;

  return (
    <div className="stack" dir={dir} style={{ gap: '1.25rem' }}>
      {/* Local Dropzone + Demo trigger */}
      <section
        className="panel"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const dropped = e.dataTransfer.files?.[0];
          void handleFile(dropped);
        }}
        style={{
          borderStyle: 'dashed',
          borderWidth: 2,
          borderColor: isDragging ? 'var(--accent, #0ea5e9)' : undefined,
          textAlign: 'center',
          padding: '1.25rem',
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/gif,.gif"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            void handleFile(f);
            e.currentTarget.value = '';
          }}
        />
        <div className="stack" style={{ alignItems: 'center', gap: '0.6rem' }}>
          <IconUpload size={26} aria-hidden />
          <strong style={{ fontSize: '1rem' }}>{ui.dropzoneTitle}</strong>
          <p className="meta" style={{ margin: 0, maxWidth: '58ch' }}>
            {ui.dropzoneHint}
          </p>
          <div className="actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconPhoto size={18} aria-hidden />
              {ui.chooseGifBtn}
            </button>
            <button type="button" className="btn" onClick={handleLoadDemo}>
              <IconSparkles size={18} aria-hidden />
              {ui.loadDemoBtn}
            </button>
          </div>
          <p className="meta" style={{ margin: 0, fontSize: '0.8rem' }}>
            {ui.localPrivacyNote}
          </p>
        </div>
      </section>

      {/* Error & Status Alerts */}
      {errorAlert && (
        <div
          role="alert"
          className="panel"
          style={{
            borderColor: '#ef4444',
            backgroundColor: 'rgba(239, 68, 68, 0.08)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            padding: '0.75rem 1rem',
          }}
        >
          <IconAlertTriangle size={18} aria-hidden style={{ color: '#ef4444', flexShrink: 0 }} />
          <span>{errorAlert}</span>
        </div>
      )}

      {status && !errorAlert && (
        <div
          role="status"
          aria-live="polite"
          className="panel"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            padding: '0.75rem 1rem',
          }}
        >
          {status.kind === 'ok' ? (
            <IconCircleCheck size={18} aria-hidden style={{ color: '#10b981', flexShrink: 0 }} />
          ) : (
            <IconInfoCircle size={18} aria-hidden style={{ flexShrink: 0 }} />
          )}
          <span>{status.text}</span>
        </div>
      )}

      {/* Empty state before loading any GIF */}
      {!decoded && (
        <section className="panel" style={{ textAlign: 'center', padding: '2rem 1rem' }}>
          <div className="stack" style={{ alignItems: 'center', gap: '0.75rem' }}>
            <IconSparkles size={32} aria-hidden />
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{ui.emptyTitle}</h2>
            <p className="meta" style={{ margin: 0, maxWidth: '54ch' }}>
              {ui.emptyBody}
            </p>
            <button type="button" className="btn primary" onClick={handleLoadDemo}>
              <IconSparkles size={18} aria-hidden />
              {ui.loadDemoBtn}
            </button>
          </div>
        </section>
      )}

      {/* Main Editor Workspace */}
      {decoded && summary && (
        <>
          {/* <20ms Browser Clamp Warning */}
          {summary.hasClampedFrames && (
            <div
              role="alert"
              className="panel"
              style={{
                borderColor: '#f59e0b',
                backgroundColor: 'rgba(245, 158, 11, 0.1)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.65rem',
                padding: '0.85rem 1rem',
              }}
            >
              <IconAlertTriangle
                size={20}
                aria-hidden
                style={{ color: '#d97706', flexShrink: 0, marginTop: 2 }}
              />
              <div className="stack" style={{ gap: '0.2rem' }}>
                <strong>
                  {interpolate(ui.clampWarningTitle, {
                    count: formatNumber(lang, summary.clampedFrameCount),
                  })}
                </strong>
                <span className="meta" style={{ margin: 0 }}>
                  {interpolate(ui.clampWarningBody, {
                    browserMs: formatNumber(lang, summary.browserEffectiveDurationMs),
                  })}
                </span>
              </div>
            </div>
          )}

          {/* Live Preview + Controls Split */}
          <div className="split">
            {/* Left: Live Player & Stats */}
            <section className="panel stack" style={{ gap: '0.9rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.previewHeading}</h2>
                <div className="row" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
                  {isDemoSource && (
                    <span
                      className="meta"
                      style={{
                        border: '1px solid currentColor',
                        borderRadius: 999,
                        padding: '0.1rem 0.55rem',
                        fontSize: '0.75rem',
                      }}
                    >
                      {ui.demoBadge}
                    </span>
                  )}
                  <span
                    className="meta"
                    dir="ltr"
                    style={{
                      border: '1px solid rgba(148,163,184,0.45)',
                      borderRadius: 999,
                      padding: '0.1rem 0.55rem',
                      fontSize: '0.75rem',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {interpolate(ui.speedBadge, {
                      speed: formatNumber(lang, speed, { maximumFractionDigits: 2 }),
                    })}
                  </span>
                </div>
              </div>

              {/* Preview Stage */}
              <div
                style={{
                  background: CHECKERBOARD_BG,
                  border: '1px solid rgba(148,163,184,0.35)',
                  borderRadius: 10,
                  minHeight: 220,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0.75rem',
                  overflow: 'hidden',
                }}
              >
                {sequence.length > 0 ? (
                  <canvas
                    ref={previewCanvasRef}
                    aria-label={ui.previewCanvasAria}
                    style={{
                      maxWidth: '100%',
                      maxHeight: 340,
                      width: decoded.width <= 260 ? `${Math.min(320, decoded.width * 2)}px` : 'auto',
                      height: 'auto',
                      objectFit: 'contain',
                      borderRadius: 4,
                    }}
                  />
                ) : (
                  <span className="meta">{ui.errorNoFramesKept}</span>
                )}
              </div>

              {/* Transport Controls */}
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn primary"
                    disabled={sequence.length === 0}
                    onClick={() => setIsPlaying((p) => !p)}
                  >
                    {isPlaying ? (
                      <IconPlayerPause size={18} aria-hidden />
                    ) : (
                      <IconPlayerPlay size={18} aria-hidden />
                    )}
                    {isPlaying ? ui.pauseBtn : ui.playBtn}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={sequence.length === 0}
                    onClick={() => handleStep(-1)}
                  >
                    <IconChevronLeft size={18} aria-hidden />
                    {ui.prevFrameBtn}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={sequence.length === 0}
                    onClick={() => handleStep(1)}
                  >
                    {ui.nextFrameBtn}
                    <IconChevronRight size={18} aria-hidden />
                  </button>
                </div>

                <div className="row" style={{ gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '0.9rem' }}>
                    {interpolate(ui.frameCounterLabel, {
                      current: formatNumber(lang, sequence.length > 0 ? Math.min(playIndex + 1, sequence.length) : 0),
                      total: formatNumber(lang, sequence.length),
                    })}
                  </strong>
                  {activeStep && (
                    <span
                      className="meta"
                      dir="ltr"
                      style={{ fontSize: '0.8rem', fontVariantNumeric: 'tabular-nums' }}
                    >
                      {interpolate(ui.sourceFrameBadge, {
                        index: formatNumber(lang, activeStep.sourceIndex + 1),
                      })}
                      {' · '}
                      {formatNumber(lang, activeStep.delayMs)} {ui.msUnit}
                    </span>
                  )}
                  {activeStep?.isBoomerangMirror && (
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        color: '#7c3aed',
                        background: 'rgba(139,92,246,0.14)',
                        borderRadius: 4,
                        padding: '0.05rem 0.35rem',
                      }}
                    >
                      {ui.mirrorTag}
                    </span>
                  )}
                </div>
              </div>

              {/* 4 Compact Timing Stats */}
              <div className="pair" style={{ gap: '0.65rem' }}>
                <div className="stat">
                  <span className="meta">{ui.statResolution}</span>
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {decoded.width}×{decoded.height} {ui.pxUnit}
                  </strong>
                  <span className="meta" dir="ltr">
                    {decoded.version}
                  </span>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statFrames}</span>
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, summary.outputFrameCount)}
                  </strong>
                  <span className="meta">
                    {interpolate(ui.statFramesMeta, {
                      kept: formatNumber(lang, summary.keptSourceCount),
                      orig: formatNumber(lang, summary.originalFrameCount),
                    })}
                  </span>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statDuration}</span>
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, summary.outputDurationMs)} {ui.msUnit}
                  </strong>
                  <span className="meta">
                    {interpolate(ui.statDurationMeta, {
                      origMs: formatNumber(lang, summary.originalDurationMs),
                      ratio: formatPercent(lang, summary.durationRatio),
                    })}
                  </span>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statFps}</span>
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, summary.effectiveFps, {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}{' '}
                    {ui.fpsUnit}
                  </strong>
                  <span className="meta">
                    {interpolate(ui.statFpsMeta, {
                      avgMs: formatNumber(lang, Math.round(summary.avgDelayMs)),
                    })}
                  </span>
                </div>
              </div>
            </section>

            {/* Right: Speed, Timeline & Export Controls */}
            <section className="panel stack" style={{ gap: '0.9rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.controlsHeading}</h2>

              {/* Speed Preset Chips */}
              <div className="stack" style={{ gap: '0.45rem' }}>
                <span className="meta">{ui.speedPresetsLabel}</span>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  {SPEED_PRESETS.map((preset) => {
                    const active = Math.abs(speed - preset) < 0.001;
                    return (
                      <button
                        key={preset}
                        type="button"
                        className={active ? 'btn primary' : 'btn'}
                        aria-pressed={active}
                        onClick={() => setSpeed(preset)}
                      >
                        <span dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatNumber(lang, preset, { maximumFractionDigits: 2 })}×
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Fine Speed Slider */}
              <Range
                label={ui.customSpeedLabel}
                value={speed}
                min={BOUNDS.minSpeed}
                max={BOUNDS.maxSpeed}
                step={0.05}
                unit="×"
                onChange={(val) => setSpeed(Math.round(val * 100) / 100)}
              />

              {/* Reverse & Ping-Pong Toggles */}
              <div className="pair" style={{ gap: '0.5rem' }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    cursor: 'pointer',
                    padding: '0.55rem 0.7rem',
                    border: '1px solid rgba(148,163,184,0.35)',
                    borderRadius: 8,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={reverse}
                    onChange={(e) => setReverse(e.target.checked)}
                  />
                  <span>{ui.reverseToggle}</span>
                </label>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    cursor: 'pointer',
                    padding: '0.55rem 0.7rem',
                    border: '1px solid rgba(148,163,184,0.35)',
                    borderRadius: 8,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={boomerang}
                    onChange={(e) => setBoomerang(e.target.checked)}
                  />
                  <span>{ui.boomerangToggle}</span>
                </label>
              </div>

              {/* Loop Count + Global Delay */}
              <div className="pair" style={{ gap: '0.65rem' }}>
                <label htmlFor={`${uid}-loop`} className="stack" style={{ gap: '0.25rem' }}>
                  <span className="meta">
                    {ui.loopCountLabel} (
                    {loopCountValid
                      ? parsedLoopCount === 0
                        ? ui.loopInfiniteHint
                        : interpolate(ui.loopTimesHint, {
                            count: formatNumber(lang, parsedLoopCount),
                          })
                      : ui.loopInfiniteHint}
                    )
                  </span>
                  <input
                    id={`${uid}-loop`}
                    type="number"
                    min={BOUNDS.minLoopCount}
                    max={BOUNDS.maxLoopCount}
                    step={1}
                    value={loopCountRaw}
                    onChange={(e) => setLoopCountRaw(e.target.value)}
                  />
                </label>

                <div className="stack" style={{ gap: '0.25rem' }}>
                  <label htmlFor={`${uid}-global-delay`} className="meta">
                    {ui.globalDelayLabel}
                  </label>
                  <div className="row" style={{ gap: '0.4rem' }}>
                    <input
                      id={`${uid}-global-delay`}
                      type="number"
                      min={BOUNDS.minDelayOverrideMs}
                      max={BOUNDS.maxDelayOverrideMs}
                      step={10}
                      value={globalDelayRaw}
                      onChange={(e) => setGlobalDelayRaw(e.target.value)}
                      style={{ flex: 1, minWidth: 80 }}
                    />
                    <button type="button" className="btn" onClick={handleApplyGlobalDelay}>
                      {ui.applyGlobalDelayBtn}
                    </button>
                  </div>
                </div>
              </div>

              {/* Decimate & Reset Actions */}
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  disabled={keptSourceCount <= 1}
                  onClick={handleDecimate}
                >
                  {ui.decimateBtn}
                </button>
                <button type="button" className="btn" onClick={handleResetTimeline}>
                  <IconRestore size={17} aria-hidden />
                  {ui.resetEditsBtn}
                </button>
              </div>

              {/* Export Studio */}
              <hr style={{ border: 0, borderTop: '1px solid rgba(148,163,184,0.28)', margin: '0.25rem 0' }} />
              <div className="stack" style={{ gap: '0.65rem' }}>
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                  <h3 style={{ margin: 0, fontSize: '0.98rem' }}>{ui.exportHeading}</h3>
                  {spriteLayout && (
                    <span className="meta" dir="ltr" style={{ fontSize: '0.8rem' }}>
                      {interpolate(ui.spriteSizeMeta, {
                        cols: formatNumber(lang, spriteLayout.cols),
                        rows: formatNumber(lang, spriteLayout.rows),
                        width: formatNumber(lang, spriteLayout.width),
                        height: formatNumber(lang, spriteLayout.height),
                      })}
                    </span>
                  )}
                </div>

                <Range
                  label={ui.spriteColsLabel}
                  value={spriteCols}
                  min={BOUNDS.minSpriteCols}
                  max={BOUNDS.maxSpriteCols}
                  step={1}
                  onChange={setSpriteCols}
                />

                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn primary"
                    disabled={isBusy || sequence.length === 0}
                    onClick={() => void handleDownloadEditedGif()}
                  >
                    <IconDownload size={18} aria-hidden />
                    {ui.downloadGifBtn}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={isBusy || sequence.length === 0}
                    onClick={() => void handleDownloadSpriteSheet()}
                  >
                    <IconLayoutGrid size={18} aria-hidden />
                    {ui.downloadSpriteBtn}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={isBusy || sequence.length === 0}
                    onClick={() => void handleDownloadAllZip()}
                  >
                    <IconFileDownload size={18} aria-hidden />
                    {ui.downloadZipBtn}
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* Frame Delay SVG Timeline Chart */}
          <section className="panel stack" style={{ gap: '0.65rem' }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.chartHeading}</h2>
              <div className="row" style={{ gap: '0.85rem', flexWrap: 'wrap', fontSize: '0.8rem' }}>
                <span className="row" style={{ gap: '0.3rem', alignItems: 'center' }}>
                  <span
                    aria-hidden
                    style={{
                      display: 'inline-block',
                      width: 10,
                      height: 10,
                      borderRadius: 2,
                      background: '#0ea5e9',
                    }}
                  />
                  {ui.chartLegendNormal}
                </span>
                <span className="row" style={{ gap: '0.3rem', alignItems: 'center' }}>
                  <span
                    aria-hidden
                    style={{
                      display: 'inline-block',
                      width: 10,
                      height: 10,
                      borderRadius: 2,
                      background: '#8b5cf6',
                    }}
                  />
                  {ui.chartLegendMirror}
                </span>
                <span className="row" style={{ gap: '0.3rem', alignItems: 'center' }}>
                  <span
                    aria-hidden
                    style={{
                      display: 'inline-block',
                      width: 10,
                      height: 10,
                      borderRadius: 2,
                      background: '#f59e0b',
                    }}
                  />
                  {ui.chartLegendClamped}
                </span>
              </div>
            </div>

            <div style={{ width: '100%', overflowX: 'auto' }}>
              <svg
                role="img"
                aria-label={ui.chartAria}
                viewBox={`0 0 ${chartData.width} ${chartData.height}`}
                style={{
                  direction: 'ltr',
                  fontVariantNumeric: 'tabular-nums',
                  width: '100%',
                  maxWidth: '100%',
                  height: 'auto',
                  display: 'block',
                }}
              >
                {/* Horizontal grid ticks */}
                {chartData.ticks.map((tick) => (
                  <g key={tick.valueMs}>
                    <line
                      x1={chartData.plotX}
                      x2={chartData.plotX + chartData.plotW}
                      y1={tick.y}
                      y2={tick.y}
                      stroke="rgba(148, 163, 184, 0.25)"
                      strokeWidth={1}
                    />
                    <text
                      x={chartData.plotX - 8}
                      y={tick.y + 4}
                      textAnchor="end"
                      fontSize={10}
                      fill="currentColor"
                      opacity={0.7}
                    >
                      {tick.valueMs}
                    </text>
                  </g>
                ))}

                {/* Frame delay bars */}
                {chartData.bars.map((bar) => {
                  const isActive = activeStep?.outputIndex === bar.outputIndex;
                  const fill = bar.isClamped
                    ? '#f59e0b'
                    : bar.isBoomerangMirror
                      ? '#8b5cf6'
                      : '#0ea5e9';
                  return (
                    <g key={`${bar.outputIndex}-${bar.sourceIndex}`}>
                      <rect
                        x={bar.x}
                        y={bar.y}
                        width={bar.width}
                        height={bar.height}
                        rx={Math.min(3, bar.width / 2)}
                        fill={fill}
                        opacity={isActive ? 1 : 0.78}
                        stroke={isActive ? 'currentColor' : 'none'}
                        strokeWidth={isActive ? 1.5 : 0}
                      />
                    </g>
                  );
                })}

                {/* 20ms browser clamp threshold dashed line */}
                {chartData.clampY >= chartData.plotY &&
                  chartData.clampY <= chartData.plotY + chartData.plotH && (
                    <g>
                      <line
                        x1={chartData.plotX}
                        x2={chartData.plotX + chartData.plotW}
                        y1={chartData.clampY}
                        y2={chartData.clampY}
                        stroke="#f59e0b"
                        strokeWidth={1.5}
                        strokeDasharray="5 4"
                      />
                      <text
                        x={chartData.plotX + chartData.plotW - 4}
                        y={Math.max(chartData.plotY + 10, chartData.clampY - 4)}
                        textAnchor="end"
                        fontSize={10}
                        fontWeight={600}
                        fill="#d97706"
                      >
                        {ui.chartClampLineLabel}
                      </text>
                    </g>
                  )}

                {/* Baseline frame indices */}
                <text
                  x={chartData.plotX}
                  y={chartData.height - 10}
                  fontSize={10}
                  fill="currentColor"
                  opacity={0.7}
                >
                  #1
                </text>
                {chartData.bars.length > 1 && (
                  <text
                    x={chartData.plotX + chartData.plotW}
                    y={chartData.height - 10}
                    textAnchor="end"
                    fontSize={10}
                    fill="currentColor"
                    opacity={0.7}
                  >
                    #{chartData.bars.length}
                  </text>
                )}
              </svg>
            </div>
          </section>

          {/* Frame Strip Grid */}
          <section className="panel stack" style={{ gap: '0.85rem' }}>
            <div className="stack" style={{ gap: '0.2rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
                {interpolate(ui.framesHeading, { count: formatNumber(lang, timeline.length) })}
              </h2>
              <p className="meta" style={{ margin: 0 }}>
                {ui.framesSubheading}
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))',
                gap: '0.75rem',
              }}
            >
              {timeline.map((item, idx) => {
                const srcFrame = decoded.frames[item.sourceIndex];
                const rawDelay = item.overrideDelayMs !== null ? item.overrideDelayMs : item.delayMs;
                const scaledDelay = applySpeedMultiplier(rawDelay, speed);
                const clamped = isDelayBrowserClamped(scaledDelay);
                const thumbUrl = thumbnailMap.get(item.sourceIndex);
                const isActive = activeStep?.sourceIndex === item.sourceIndex && item.kept;

                return (
                  <article
                    key={item.id}
                    className="panel stack"
                    style={{
                      padding: '0.6rem',
                      gap: '0.45rem',
                      opacity: item.kept ? 1 : 0.52,
                      borderColor: clamped && item.kept
                        ? '#f59e0b'
                        : isActive
                          ? 'var(--accent, #0ea5e9)'
                          : undefined,
                    }}
                  >
                    {/* Header row */}
                    <div className="row" style={{ alignItems: 'center', gap: '0.35rem' }}>
                      <strong dir="ltr" style={{ fontSize: '0.85rem', fontVariantNumeric: 'tabular-nums' }}>
                        {interpolate(ui.frameNumberLabel, {
                          index: formatNumber(lang, item.sourceIndex + 1),
                        })}
                      </strong>
                      <div className="row" style={{ gap: '0.25rem', alignItems: 'center' }}>
                        {!item.kept && (
                          <span
                            className="meta"
                            style={{
                              fontSize: '0.68rem',
                              border: '1px solid rgba(148,163,184,0.4)',
                              borderRadius: 4,
                              padding: '0.05rem 0.3rem',
                            }}
                          >
                            {ui.droppedTag}
                          </span>
                        )}
                        {clamped && item.kept && (
                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              color: '#b45309',
                              background: 'rgba(245,158,11,0.18)',
                              borderRadius: 4,
                              padding: '0.05rem 0.3rem',
                            }}
                          >
                            {ui.clampFrameBadge}
                          </span>
                        )}
                        <span className="meta" dir="ltr" style={{ fontSize: '0.7rem' }}>
                          {interpolate(ui.disposalLabel, {
                            mode: String(srcFrame?.disposal ?? 0),
                          })}
                        </span>
                      </div>
                    </div>

                    {/* Thumbnail */}
                    <div
                      style={{
                        background: CHECKERBOARD_BG,
                        borderRadius: 6,
                        aspectRatio: `${decoded.width} / ${decoded.height}`,
                        maxHeight: 120,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                      }}
                    >
                      {thumbUrl && (
                        <img
                          src={thumbUrl}
                          alt={interpolate(ui.frameNumberLabel, {
                            index: formatNumber(lang, item.sourceIndex + 1),
                          })}
                          style={{
                            maxWidth: '100%',
                            maxHeight: '100%',
                            objectFit: 'contain',
                            display: 'block',
                          }}
                        />
                      )}
                    </div>

                    {/* Delay override input */}
                    <label className="stack" style={{ gap: '0.15rem' }}>
                      <span className="meta" style={{ fontSize: '0.72rem' }}>
                        {ui.delayInputLabel}
                        {Math.abs(speed - 1) > 0.001 && (
                          <span dir="ltr" style={{ marginInlineStart: '0.3rem' }}>
                            → {scaledDelay} {ui.msUnit}
                          </span>
                        )}
                      </span>
                      <input
                        type="number"
                        aria-label={interpolate(ui.delayInputAria, {
                          index: formatNumber(lang, item.sourceIndex + 1),
                        })}
                        min={BOUNDS.minDelayOverrideMs}
                        max={BOUNDS.maxDelayOverrideMs}
                        step={10}
                        value={rawDelay}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
                          if (!Number.isFinite(parsed)) return;
                          setTimeline((prev) => setFrameDelayOverride(prev, idx, parsed));
                        }}
                        style={{ width: '100%', fontVariantNumeric: 'tabular-nums' }}
                      />
                    </label>

                    {/* Reorder + Keep/Skip + PNG */}
                    <div className="row" style={{ gap: '0.25rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn"
                        disabled={idx === 0}
                        aria-label={interpolate(ui.moveLeftAria, {
                          index: formatNumber(lang, item.sourceIndex + 1),
                        })}
                        onClick={() => setTimeline((prev) => moveFrame(prev, idx, -1))}
                        style={{ padding: '0.25rem 0.4rem' }}
                      >
                        <IconChevronLeft size={15} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={idx === timeline.length - 1}
                        aria-label={interpolate(ui.moveRightAria, {
                          index: formatNumber(lang, item.sourceIndex + 1),
                        })}
                        onClick={() => setTimeline((prev) => moveFrame(prev, idx, 1))}
                        style={{ padding: '0.25rem 0.4rem' }}
                      >
                        <IconChevronRight size={15} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className={item.kept ? 'btn primary' : 'btn'}
                        aria-pressed={item.kept}
                        aria-label={interpolate(ui.keepToggleAria, {
                          index: formatNumber(lang, item.sourceIndex + 1),
                        })}
                        onClick={() => setTimeline((prev) => toggleFrameKept(prev, idx))}
                        style={{ padding: '0.25rem 0.45rem', fontSize: '0.75rem', flex: 1 }}
                      >
                        {item.kept ? ui.keepBtn : ui.skipBtn}
                      </button>
                      <button
                        type="button"
                        className="btn"
                        aria-label={interpolate(ui.downloadFramePngAria, {
                          index: formatNumber(lang, item.sourceIndex + 1),
                        })}
                        onClick={() => void handleDownloadSinglePng(item.sourceIndex)}
                        style={{ padding: '0.25rem 0.45rem', fontSize: '0.75rem' }}
                      >
                        {ui.downloadFramePngBtn}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
