import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCircleCheck,
  IconDownload,
  IconInfoCircle,
  IconMovie,
  IconPlayerStop,
  IconRefresh,
  IconShieldLock,
  IconSparkles,
  IconTerminal2,
  IconUpload,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BITRATE_PRESETS_MBPS,
  DEMO_GIF_FILENAME,
  LOOP_REPEAT_PRESETS,
  MATTE_SWATCHES,
  SCALE_PRESETS,
  SPEED_PRESETS,
  buildDemoAnimatedGif,
  buildFfmpegMp4Command,
  buildFfmpegWebmCommand,
  buildOutputFileName,
  computeConvertedDurationMs,
  computeEvenDimensions,
  decodeAnimatedGif,
  estimateVideoBytes,
  formatDurationMs,
  pickVideoMimeType,
  type DecodedGif,
  type GifErrorCode,
  type VideoContainerPreference,
  type VideoFormatCandidate,
} from './gifDecoder';

type ConversionResult = {
  url: string;
  sizeBytes: number;
  mimeType: string;
  codecLabel: string;
  ext: 'mp4' | 'webm';
  fileName: string;
  durationMs: number;
  width: number;
  height: number;
};

type InitialDemoState = {
  gif: DecodedGif;
  bytes: Uint8Array;
};

function createInitialDemo(): InitialDemoState {
  const bytes = buildDemoAnimatedGif();
  const decoded = decodeAnimatedGif(bytes);
  if (!decoded.ok) {
    throw new Error(`Demo GIF failed to decode: ${decoded.error}`);
  }
  return { gif: decoded.value, bytes };
}

function errorCodeToMessage(code: GifErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'emptyFile':
      return ui.errorEmptyFile;
    case 'invalidHeader':
      return ui.errorInvalidHeader;
    case 'truncatedData':
      return ui.errorTruncatedData;
    case 'invalidLzw':
      return ui.errorInvalidLzw;
    case 'noFrames':
      return ui.errorNoFrames;
    case 'fileTooLarge':
      return ui.errorFileTooLarge;
    case 'dimensionsTooLarge':
      return ui.errorDimensionsTooLarge;
    case 'tooManyFrames':
      return ui.errorTooManyFrames;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const initialDemo = useMemo(() => createInitialDemo(), []);

  const [gif, setGif] = useState<DecodedGif>(initialDemo.gif);
  const [fileName, setFileName] = useState<string>(DEMO_GIF_FILENAME);
  const [isDemo, setIsDemo] = useState<boolean>(true);
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Output settings
  const [containerPref, setContainerPref] = useState<VideoContainerPreference>('auto');
  const [loopRepeat, setLoopRepeat] = useState<number>(3);
  const [speed, setSpeed] = useState<number>(1);
  const [bitrateMbps, setBitrateMbps] = useState<number>(2);
  const [scale, setScale] = useState<number>(1);
  const [matteColor, setMatteColor] = useState<string>(MATTE_SWATCHES[0]);

  // Codec detection (client-side only to avoid SSR mismatch)
  const [supportedCandidate, setSupportedCandidate] = useState<VideoFormatCandidate | null>(null);
  const [codecChecked, setCodecChecked] = useState<boolean>(false);

  // Conversion state
  const [isConverting, setIsConverting] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [activeFrameIdx, setActiveFrameIdx] = useState<number>(0);
  const [result, setResult] = useState<ConversionResult | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sourceUrlRef = useRef<string>('');
  const resultUrlRef = useRef<string>('');
  const activeSessionRef = useRef<{
    stop: () => void;
    cancelled: boolean;
  } | null>(null);

  useEffect(() => {
    sourceUrlRef.current = sourceUrl;
  }, [sourceUrl]);

  useEffect(() => {
    resultUrlRef.current = result?.url ?? '';
  }, [result]);

  // Initialize demo blob URL on client mount
  useEffect(() => {
    const demoBlob = new Blob([new Uint8Array(initialDemo.bytes)], { type: 'image/gif' });
    const url = URL.createObjectURL(demoBlob);
    setSourceUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [initialDemo.bytes]);

  // Detect browser MediaRecorder codec support on client
  useEffect(() => {
    if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
      setSupportedCandidate(null);
      setCodecChecked(true);
      return;
    }
    const candidate = pickVideoMimeType(
      (mime) => MediaRecorder.isTypeSupported(mime),
      containerPref,
    );
    setSupportedCandidate(candidate);
    setCodecChecked(true);
  }, [containerPref]);

  // Cleanup active recording & object URLs on unmount
  useEffect(() => {
    return () => {
      if (activeSessionRef.current) {
        activeSessionRef.current.cancelled = true;
        activeSessionRef.current.stop();
      }
      if (sourceUrlRef.current) {
        URL.revokeObjectURL(sourceUrlRef.current);
      }
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current);
      }
    };
  }, []);

  const clearResult = useCallback(() => {
    setResult((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  const stopConversion = useCallback(() => {
    if (activeSessionRef.current) {
      activeSessionRef.current.stop();
    }
  }, []);

  const loadDemo = useCallback(() => {
    if (activeSessionRef.current) {
      activeSessionRef.current.cancelled = true;
      activeSessionRef.current.stop();
    }
    setIsConverting(false);
    setProgress(0);
    setActiveFrameIdx(0);
    setErrorMsg('');
    clearResult();

    const fresh = createInitialDemo();
    const demoBlob = new Blob([new Uint8Array(fresh.bytes)], { type: 'image/gif' });
    const nextUrl = URL.createObjectURL(demoBlob);
    setSourceUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextUrl;
    });
    setGif(fresh.gif);
    setFileName(DEMO_GIF_FILENAME);
    setIsDemo(true);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [clearResult]);

  const handleFile = useCallback(
    async (file: File) => {
      if (activeSessionRef.current) {
        activeSessionRef.current.cancelled = true;
        activeSessionRef.current.stop();
      }
      setIsConverting(false);
      setProgress(0);
      setActiveFrameIdx(0);
      setErrorMsg('');
      clearResult();

      if (file.size === 0) {
        setErrorMsg(ui.errorEmptyFile);
        return;
      }

      try {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const decoded = decodeAnimatedGif(bytes);
        if (!decoded.ok) {
          setErrorMsg(errorCodeToMessage(decoded.error, ui));
          return;
        }
        const blob = new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
        const nextUrl = URL.createObjectURL(blob);
        setSourceUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return nextUrl;
        });
        setGif(decoded.value);
        setFileName(file.name || 'animation.gif');
        setIsDemo(false);
      } catch {
        setErrorMsg(ui.errorTruncatedData);
      }
    },
    [clearResult, ui],
  );

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => {
    setIsDragging(false);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const evenDims = useMemo(
    () => computeEvenDimensions(gif.width, gif.height, scale),
    [gif.width, gif.height, scale],
  );

  const convertedDurationMs = useMemo(
    () => computeConvertedDurationMs(gif.totalDurationMs, loopRepeat, speed),
    [gif.totalDurationMs, loopRepeat, speed],
  );

  const sizeEstimate = useMemo(
    () =>
      estimateVideoBytes({
        gifBytes: gif.fileSizeBytes,
        width: evenDims.width,
        height: evenDims.height,
        durationMs: gif.totalDurationMs,
        avgFps: gif.avgFps,
        loopRepeat,
        speed,
        bitrateMbps,
      }),
    [gif.fileSizeBytes, evenDims.width, evenDims.height, gif.totalDurationMs, gif.avgFps, loopRepeat, speed, bitrateMbps],
  );

  const ffmpegMp4Cmd = useMemo(
    () =>
      buildFfmpegMp4Command(fileName, {
        scale,
        speed,
        loopRepeat,
        bitrateMbps,
        matteColor,
      }),
    [fileName, scale, speed, loopRepeat, bitrateMbps, matteColor],
  );

  const ffmpegWebmCmd = useMemo(
    () =>
      buildFfmpegWebmCommand(fileName, {
        scale,
        speed,
        loopRepeat,
        bitrateMbps,
      }),
    [fileName, scale, speed, loopRepeat, bitrateMbps],
  );

  const startConversion = () => {
    setErrorMsg('');
    clearResult();

    if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
      setErrorMsg(ui.errorRecorderUnsupported);
      return;
    }

    const candidate = pickVideoMimeType(
      (mime) => MediaRecorder.isTypeSupported(mime),
      containerPref,
    );
    if (!candidate) {
      setErrorMsg(ui.errorRecorderUnsupported);
      return;
    }

    const outCanvas = document.createElement('canvas');
    outCanvas.width = evenDims.width;
    outCanvas.height = evenDims.height;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx || typeof outCanvas.captureStream !== 'function') {
      setErrorMsg(ui.errorRecorderUnsupported);
      return;
    }

    // Staging canvas at source GIF dimensions for clean scaled compositing
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = gif.width;
    srcCanvas.height = gif.height;
    const srcCtx = srcCanvas.getContext('2d');
    if (!srcCtx) {
      setErrorMsg(ui.errorConvertFailed);
      return;
    }

    // Pre-build ImageData snapshots for crisp frame rendering
    const frameImages = gif.frames.map(
      (frame) => new ImageData(new Uint8ClampedArray(frame.rgba), gif.width, gif.height),
    );

    const drawFrame = (frameIndex: number) => {
      srcCtx.putImageData(frameImages[frameIndex], 0, 0);
      outCtx.fillStyle = matteColor;
      outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);
      outCtx.drawImage(srcCanvas, 0, 0, outCanvas.width, outCanvas.height);
    };

    // Paint frame 0 before starting capture stream
    drawFrame(0);

    const targetFps = Math.min(60, Math.max(15, Math.round(gif.avgFps * speed)));
    const stream = outCanvas.captureStream(targetFps);

    const recorderState: {
      recorder: MediaRecorder | null;
      rafId: number;
      stopped: boolean;
      cancelled: boolean;
      finalElapsedMs: number;
    } = {
      recorder: null,
      rafId: 0,
      stopped: false,
      cancelled: false,
      finalElapsedMs: 0,
    };

    const chunks: Blob[] = [];
    const targetBps = Math.round(bitrateMbps * 1_000_000);

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, {
        mimeType: candidate.mimeType,
        videoBitsPerSecond: targetBps,
      });
    } catch {
      try {
        recorder = new MediaRecorder(stream, { mimeType: candidate.mimeType });
      } catch {
        for (const t of stream.getTracks()) t.stop();
        setErrorMsg(ui.errorRecorderUnsupported);
        return;
      }
    }
    recorderState.recorder = recorder;

    const cleanupStream = () => {
      if (recorderState.rafId) {
        cancelAnimationFrame(recorderState.rafId);
        recorderState.rafId = 0;
      }
      for (const track of stream.getTracks()) {
        track.stop();
      }
    };

    const finishRecording = () => {
      if (recorderState.stopped) return;
      recorderState.stopped = true;
      if (recorderState.rafId) {
        cancelAnimationFrame(recorderState.rafId);
        recorderState.rafId = 0;
      }
      const activeRec = recorderState.recorder;
      if (activeRec && activeRec.state !== 'inactive') {
        try {
          activeRec.stop();
        } catch {
          cleanupStream();
        }
      } else {
        cleanupStream();
      }
    };

    activeSessionRef.current = {
      stop: finishRecording,
      set cancelled(val: boolean) {
        recorderState.cancelled = val;
      },
      get cancelled() {
        return recorderState.cancelled;
      },
    };

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
      }
    };

    recorder.onerror = () => {
      cleanupStream();
      activeSessionRef.current = null;
      setIsConverting(false);
      if (!recorderState.cancelled) {
        setErrorMsg(ui.errorConvertFailed);
      }
    };

    recorder.onstop = () => {
      cleanupStream();
      activeSessionRef.current = null;
      setIsConverting(false);
      if (recorderState.cancelled) return;

      if (chunks.length === 0) {
        setErrorMsg(ui.errorConvertFailed);
        return;
      }
      const blob = new Blob(chunks, { type: candidate.mimeType });
      const blobUrl = URL.createObjectURL(blob);
      const outName = buildOutputFileName(fileName, candidate.ext);
      setProgress(1);
      setResult({
        url: blobUrl,
        sizeBytes: blob.size,
        mimeType: candidate.mimeType,
        codecLabel: candidate.codecLabel,
        ext: candidate.ext,
        fileName: outName,
        durationMs: Math.max(100, Math.round(recorderState.finalElapsedMs || convertedDurationMs)),
        width: outCanvas.width,
        height: outCanvas.height,
      });
    };

    // Build cumulative frame timestamps across one loop
    const cumMs: number[] = [];
    let running = 0;
    for (const f of gif.frames) {
      running += f.delayMs / speed;
      cumMs.push(running);
    }
    const singleLoopMs = Math.max(50, running);
    const totalMs = singleLoopMs * loopRepeat;

    setIsConverting(true);
    setProgress(0);
    setActiveFrameIdx(0);

    try {
      recorder.start(100);
    } catch {
      cleanupStream();
      activeSessionRef.current = null;
      setIsConverting(false);
      setErrorMsg(ui.errorConvertFailed);
      return;
    }

    const startTime = performance.now();
    let lastDrawnIdx = 0;

    const tick = (now: number) => {
      if (recorderState.stopped || recorderState.cancelled) return;
      const elapsed = now - startTime;
      recorderState.finalElapsedMs = Math.min(elapsed, totalMs);

      if (elapsed >= totalMs) {
        drawFrame(gif.frames.length - 1);
        setActiveFrameIdx(gif.frames.length - 1);
        setProgress(1);
        finishRecording();
        return;
      }

      const loopPos = elapsed % singleLoopMs;
      let frameIdx = 0;
      while (frameIdx < cumMs.length - 1 && loopPos >= cumMs[frameIdx]) {
        frameIdx += 1;
      }

      if (frameIdx !== lastDrawnIdx) {
        drawFrame(frameIdx);
        lastDrawnIdx = frameIdx;
        setActiveFrameIdx(frameIdx);
      }
      setProgress(Math.min(1, elapsed / totalMs));
      recorderState.rafId = requestAnimationFrame(tick);
    };

    recorderState.rafId = requestAnimationFrame(tick);
  };

  // --- SVG Size Savings Bar Chart ---
  const chartRows = useMemo(() => {
    const rows: {
      key: string;
      label: string;
      bytes: number;
      color: string;
      savingsText: string;
    }[] = [
      {
        key: 'gif',
        label: ui.chartGifLabel,
        bytes: sizeEstimate.gifBytes,
        color: '#64748b',
        savingsText: '100%',
      },
      {
        key: 'mp4',
        label: ui.chartMp4Label,
        bytes: sizeEstimate.mp4EstimatedBytes,
        color: '#2563eb',
        savingsText: `−${formatPercent(lang, sizeEstimate.mp4SavingsFraction)}`,
      },
      {
        key: 'vp9',
        label: ui.chartVp9Label,
        bytes: sizeEstimate.webmVp9EstimatedBytes,
        color: '#0d9488',
        savingsText: `−${formatPercent(lang, sizeEstimate.webmVp9SavingsFraction)}`,
      },
      {
        key: 'vp8',
        label: ui.chartVp8Label,
        bytes: sizeEstimate.webmVp8EstimatedBytes,
        color: '#7c3aed',
        savingsText: `−${formatPercent(lang, sizeEstimate.webmVp8SavingsFraction)}`,
      },
    ];
    if (result) {
      const diff = (sizeEstimate.gifBytes - result.sizeBytes) / sizeEstimate.gifBytes;
      rows.push({
        key: 'actual',
        label: ui.chartActualLabel,
        bytes: result.sizeBytes,
        color: '#f59e0b',
        savingsText:
          diff >= 0
            ? `−${formatPercent(lang, diff)}`
            : `+${formatPercent(lang, Math.abs(diff))}`,
      });
    }
    return rows;
  }, [lang, result, sizeEstimate, ui]);

  const maxChartBytes = Math.max(
    1,
    ...chartRows.map((r) => r.bytes),
  );
  const svgRowHeight = 42;
  const svgTopPad = 14;
  const svgHeight = svgTopPad * 2 + chartRows.length * svgRowHeight;
  const barX = 175;
  const maxBarW = 235;

  const fmtInt = (val: number) =>
    formatNumber(lang, Math.round(val), { maximumFractionDigits: 0 });

  const codecStatusHint = !codecChecked
    ? ''
    : !supportedCandidate
      ? ui.codecUnsupported
      : supportedCandidate.container === 'mp4'
        ? ui.codecMp4Ready
        : ui.codecFallbackHint;

  const actualDiffFraction = result
    ? (gif.fileSizeBytes - result.sizeBytes) / Math.max(1, gif.fileSizeBytes)
    : 0;

  return (
    <div className="stack" dir={dir}>
      {/* Privacy banner */}
      <div className="panel row" style={{ alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        <IconShieldLock size={20} aria-hidden="true" style={{ color: '#0d9488', flexShrink: 0 }} />
        <div className="stack" style={{ gap: '0.15rem', flex: '1 1 220px' }}>
          <strong>{ui.privacyTitle}</strong>
          <span className="meta">{ui.privacyBody}</span>
        </div>
      </div>

      <div className="split">
        {/* Left column: Source dropzone, Output settings, Action controls */}
        <div className="stack">
          <h2>{ui.sourceHeading}</h2>

          <div
            className="panel stack"
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            style={{
              borderStyle: 'dashed',
              borderWidth: '2px',
              borderColor: isDragging ? '#2563eb' : undefined,
              textAlign: 'center',
              padding: '1.25rem',
            }}
          >
            <IconUpload size={28} aria-hidden="true" style={{ margin: '0 auto', opacity: 0.8 }} />
            <strong>{ui.dropPrompt}</strong>
            <span className="meta">{ui.dropHint}</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".gif,image/gif"
              onChange={onFileChange}
              style={{ display: 'none' }}
              aria-label={ui.chooseFileBtn}
            />
            <div className="actions" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="btn primary"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={18} aria-hidden="true" />
                {ui.chooseFileBtn}
              </button>
              <button type="button" className="btn" onClick={loadDemo}>
                <IconSparkles size={18} aria-hidden="true" />
                {ui.loadDemoBtn}
              </button>
            </div>
          </div>

          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <span className="meta">
              {ui.activeFileLabel}:{' '}
              <strong style={{ direction: 'ltr', unicodeBidi: 'embed' }}>{fileName}</strong>
            </span>
            {isDemo && (
              <span className="meta" style={{ fontWeight: 600, color: '#0d9488' }}>
                {ui.demoBadge}
              </span>
            )}
          </div>

          {errorMsg && (
            <div
              className="panel row"
              role="alert"
              style={{ gap: '0.5rem', alignItems: 'flex-start', borderColor: '#dc2626' }}
            >
              <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, color: '#dc2626' }} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Output settings panel */}
          <div className="panel stack">
            <h2>{ui.settingsHeading}</h2>

            {/* Active browser codec badge */}
            <div
              className="row"
              style={{
                flexWrap: 'wrap',
                gap: '0.5rem',
                padding: '0.6rem 0.75rem',
                borderRadius: '0.5rem',
                border: '1px solid currentColor',
                borderColor: supportedCandidate ? '#0d9488' : '#d97706',
              }}
            >
              <span className="row" style={{ gap: '0.4rem', justifyContent: 'flex-start' }}>
                <IconMovie size={16} aria-hidden="true" />
                <span className="meta">{ui.codecBadgeLabel}</span>
              </span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {supportedCandidate ? supportedCandidate.codecLabel : '—'}
              </strong>
            </div>
            {codecStatusHint && (
              <div className="row" style={{ gap: '0.45rem', alignItems: 'flex-start', justifyContent: 'flex-start' }}>
                <IconInfoCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span className="meta">{codecStatusHint}</span>
              </div>
            )}

            <label>
              {ui.containerLabel}
              <select
                value={containerPref}
                disabled={isConverting}
                onChange={(e) => setContainerPref(e.target.value as VideoContainerPreference)}
              >
                <option value="auto">{ui.containerAuto}</option>
                <option value="mp4">{ui.containerMp4}</option>
                <option value="webm">{ui.containerWebm}</option>
              </select>
            </label>

            <div className="pair">
              <label>
                {ui.loopRepeatLabel}
                <select
                  value={String(loopRepeat)}
                  disabled={isConverting}
                  onChange={(e) => setLoopRepeat(Number(e.target.value))}
                >
                  {LOOP_REPEAT_PRESETS.map((count) => {
                    const dur = formatDurationMs(
                      computeConvertedDurationMs(gif.totalDurationMs, count, speed),
                    );
                    return (
                      <option key={count} value={String(count)}>
                        {ui.loopRepeatOption
                          .replace('{count}', String(count))
                          .replace('{duration}', dur)}
                      </option>
                    );
                  })}
                </select>
              </label>

              <label>
                {ui.speedLabel}
                <select
                  value={String(speed)}
                  disabled={isConverting}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                >
                  {SPEED_PRESETS.map((s) => (
                    <option key={s} value={String(s)}>
                      {ui.speedOption.replace('{speed}', String(s))}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <span className="meta">{ui.loopSocialHint}</span>

            <div className="pair">
              <label>
                {ui.bitrateLabel}
                <select
                  value={String(bitrateMbps)}
                  disabled={isConverting}
                  onChange={(e) => setBitrateMbps(Number(e.target.value))}
                >
                  {BITRATE_PRESETS_MBPS.map((mbps) => (
                    <option key={mbps} value={String(mbps)}>
                      {ui.bitrateOption.replace('{mbps}', String(mbps))}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span className="row" style={{ gap: '0.35rem', justifyContent: 'flex-start' }}>
                  <IconAdjustments size={15} aria-hidden="true" />
                  {ui.scaleLabel}
                </span>
                <select
                  value={String(scale)}
                  disabled={isConverting}
                  onChange={(e) => setScale(Number(e.target.value))}
                >
                  {SCALE_PRESETS.map((s) => {
                    const d = computeEvenDimensions(gif.width, gif.height, s);
                    return (
                      <option key={s} value={String(s)}>
                        {ui.scaleOption
                          .replace('{pct}', String(Math.round(s * 100)))
                          .replace('{w}', String(d.width))
                          .replace('{h}', String(d.height))}
                      </option>
                    );
                  })}
                </select>
              </label>
            </div>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.matteLabel}
              </span>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.45rem', justifyContent: 'flex-start' }}>
                {MATTE_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={swatch}
                    aria-pressed={matteColor === swatch}
                    disabled={isConverting}
                    onClick={() => setMatteColor(swatch)}
                    style={{
                      width: '2rem',
                      height: '2rem',
                      borderRadius: '0.45rem',
                      backgroundColor: swatch,
                      border: matteColor === swatch ? '3px solid #2563eb' : '1px solid #94a3b8',
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  />
                ))}
                <input
                  type="color"
                  value={matteColor}
                  disabled={isConverting}
                  aria-label={ui.matteLabel}
                  onChange={(e) => setMatteColor(e.target.value)}
                  style={{ width: '2.5rem', height: '2rem', padding: 0, border: 'none', background: 'none' }}
                />
                <code className="output" dir="ltr" style={{ padding: '0.2rem 0.45rem' }}>
                  {matteColor}
                </code>
              </div>
              <span className="meta">{ui.matteHint}</span>
            </div>

            <div className="actions">
              {!isConverting ? (
                <button
                  type="button"
                  className="btn primary"
                  disabled={!supportedCandidate}
                  onClick={startConversion}
                >
                  <IconMovie size={18} aria-hidden="true" />
                  {ui.convertBtn}
                </button>
              ) : (
                <button type="button" className="btn primary" onClick={stopConversion}>
                  <IconPlayerStop size={18} aria-hidden="true" />
                  {ui.stopBtn}
                </button>
              )}
              <button type="button" className="btn" onClick={loadDemo}>
                <IconRefresh size={18} aria-hidden="true" />
                {ui.resetBtn}
              </button>
            </div>

            {isConverting && (
              <div className="stack" aria-live="polite">
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <span>{ui.convertingLabel}</span>
                  <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {`${ui.previewFrameBadge
                      .replace('{cur}', String(activeFrameIdx + 1))
                      .replace('{total}', String(gif.frames.length))} · ${formatPercent(lang, progress)}`}
                  </strong>
                </div>
                <progress
                  aria-label={ui.progressLabel}
                  max={100}
                  value={Math.round(progress * 100)}
                  style={{ width: '100%' }}
                />
                <span className="meta">{ui.convertingHint}</span>
              </div>
            )}

            {result && (
              <div className="panel stack" aria-live="polite" style={{ borderColor: '#0d9488' }}>
                <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
                  <IconCircleCheck size={20} aria-hidden="true" style={{ color: '#0d9488' }} />
                  <h3>{ui.outputReadyHeading}</h3>
                </div>
                <div className="stack">
                  <div className="row">
                    <span>{ui.outputSizeLabel}</span>
                    <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {`${formatBytes(lang, result.sizeBytes)} (${fmtInt(result.sizeBytes)} ${ui.unitBytes})`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.outputSavedLabel}</span>
                    <strong
                      style={{
                        direction: 'ltr',
                        fontVariantNumeric: 'tabular-nums',
                        color: actualDiffFraction >= 0 ? '#0d9488' : '#d97706',
                      }}
                    >
                      {actualDiffFraction >= 0
                        ? `−${formatPercent(lang, actualDiffFraction)}`
                        : `+${formatPercent(lang, Math.abs(actualDiffFraction))}`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.outputDurationLabel}</span>
                    <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {formatDurationMs(result.durationMs)}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.outputDimensionsLabel}</span>
                    <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {`${result.width}×${result.height}`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.outputMimeLabel}</span>
                    <strong style={{ direction: 'ltr' }}>{result.mimeType}</strong>
                  </div>
                </div>
                <div className="actions">
                  <a className="btn primary" href={result.url} download={result.fileName}>
                    <IconDownload size={18} aria-hidden="true" />
                    {ui.downloadVideoBtn}
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right column: Side-by-side preview, GIF89a Inspector, Savings SVG chart, FFmpeg CLI */}
        <div className="stack">
          {/* Side-by-side comparison */}
          <div className="panel stack">
            <h2>{ui.previewHeading}</h2>
            <div className="pair">
              <div className="stack" style={{ gap: '0.4rem' }}>
                <span className="meta" style={{ fontWeight: 600 }}>
                  {ui.previewOriginalTitle}
                </span>
                <div
                  style={{
                    borderRadius: '0.5rem',
                    overflow: 'hidden',
                    background:
                      'repeating-conic-gradient(#cbd5e1 0% 25%, #f1f5f9 0% 50%) 50% / 16px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: '140px',
                    padding: '0.5rem',
                  }}
                >
                  {sourceUrl && (
                    <img
                      src={sourceUrl}
                      alt={ui.previewOriginalTitle}
                      style={{
                        maxWidth: '100%',
                        height: 'auto',
                        display: 'block',
                        borderRadius: '0.25rem',
                      }}
                    />
                  )}
                </div>
                <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {`${gif.width}×${gif.height} · ${formatBytes(lang, gif.fileSizeBytes)}`}
                </span>
              </div>

              <div className="stack" style={{ gap: '0.4rem' }}>
                <span className="meta" style={{ fontWeight: 600 }}>
                  {ui.previewConvertedTitle}
                </span>
                <div
                  style={{
                    borderRadius: '0.5rem',
                    overflow: 'hidden',
                    background: matteColor,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: '140px',
                    padding: '0.5rem',
                    textAlign: 'center',
                  }}
                >
                  {result ? (
                    <video
                      src={result.url}
                      controls
                      autoPlay
                      loop
                      muted
                      playsInline
                      style={{
                        maxWidth: '100%',
                        height: 'auto',
                        display: 'block',
                        borderRadius: '0.25rem',
                      }}
                    />
                  ) : (
                    <span className="meta" style={{ color: '#e2e8f0', padding: '0.75rem' }}>
                      {ui.previewEmptyNote}
                    </span>
                  )}
                </div>
                <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {result
                    ? `${result.width}×${result.height} · ${formatBytes(lang, result.sizeBytes)}`
                    : `${evenDims.width}×${evenDims.height} · ${formatDurationMs(convertedDurationMs)}`}
                </span>
              </div>
            </div>
          </div>

          {/* Binary GIF87a/89a inspector */}
          <div className="panel stack">
            <h2>{ui.inspectorHeading}</h2>

            <div className="stack" aria-live="polite">
              <span className="meta">{ui.savingsStatLabel}</span>
              <span className="stat" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {`−${formatPercent(lang, sizeEstimate.webmVp9SavingsFraction)} / −${formatPercent(lang, sizeEstimate.mp4SavingsFraction)}`}
              </span>
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {`${formatBytes(lang, sizeEstimate.webmVp9EstimatedBytes)} / ${formatBytes(lang, sizeEstimate.mp4EstimatedBytes)} · ${ui.chartSmallerSuffix}`}
              </span>
            </div>

            <div className="stack">
              <div className="row">
                <span>{ui.specVersion}</span>
                <strong style={{ direction: 'ltr' }}>{gif.version}</strong>
              </div>
              <div className="row">
                <span>{ui.specDimensions}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {`${gif.width}×${gif.height}`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.specEvenOutput}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {`${evenDims.width}×${evenDims.height}`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.specFrames}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {fmtInt(gif.frames.length)}
                </strong>
              </div>
              <div className="row">
                <span>{ui.specDuration}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {formatDurationMs(gif.totalDurationMs)}
                </strong>
              </div>
              <div className="row">
                <span>{ui.specConvertedDuration}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {formatDurationMs(convertedDurationMs)}
                </strong>
              </div>
              <div className="row">
                <span>{ui.specFps}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {`${formatNumber(lang, gif.avgFps, { maximumFractionDigits: 1 })} ${ui.unitFps}`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.specDelayRange}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {`${fmtInt(gif.minDelayMs)}–${fmtInt(gif.maxDelayMs)} ${ui.unitMs}`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.specColors}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {`${fmtInt(gif.globalColorCount)} / ${fmtInt(gif.uniqueColorEstimate)} ${ui.unitColors}`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.specLoop}</span>
                <strong>
                  {gif.loopCount === 0
                    ? ui.loopInfinite
                    : ui.loopFixed.replace('{count}', String(gif.loopCount))}
                </strong>
              </div>
              <div className="row">
                <span>{ui.specTransparency}</span>
                <strong>{gif.hasTransparency ? ui.yesLabel : ui.noLabel}</strong>
              </div>
              <div className="row">
                <span>{ui.specInterlaced}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {fmtInt(gif.interlacedFrameCount)}
                </strong>
              </div>
              <div className="row">
                <span>{ui.specDisposal}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {`${gif.disposalCounts.keep} / ${gif.disposalCounts.restoreBackground} / ${gif.disposalCounts.restorePrevious}`}
                </strong>
              </div>
            </div>
          </div>

          {/* Size Savings SVG Bar Chart */}
          <div className="panel stack">
            <h3>{ui.chartHeading}</h3>
            <div style={{ width: '100%', overflowX: 'auto' }}>
              <svg
                viewBox={`0 0 600 ${svgHeight}`}
                width="100%"
                role="img"
                aria-label={ui.chartAria}
                style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', display: 'block', minWidth: '300px' }}
              >
                {chartRows.map((row, idx) => {
                  const y = svgTopPad + idx * svgRowHeight;
                  const barW = Math.max(6, (row.bytes / maxChartBytes) * maxBarW);
                  return (
                    <g key={row.key}>
                      <text
                        x={8}
                        y={y + 20}
                        fontSize="12.5"
                        fontWeight="600"
                        fill="currentColor"
                      >
                        {row.label}
                      </text>
                      <rect
                        x={barX}
                        y={y + 6}
                        width={maxBarW}
                        height={20}
                        rx={5}
                        fill="currentColor"
                        fillOpacity="0.1"
                      />
                      <rect
                        x={barX}
                        y={y + 6}
                        width={barW}
                        height={20}
                        rx={5}
                        fill={row.color}
                      />
                      <text
                        x={barX + maxBarW + 12}
                        y={y + 20}
                        fontSize="12.5"
                        fontWeight="600"
                        fill="currentColor"
                      >
                        {`${formatBytes(lang, row.bytes)} (${row.savingsText})`}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
            <div className="row">
              <span className="meta">{ui.chartCeilingLabel}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {`${bitrateMbps} ${ui.unitMbps} · ${formatBytes(lang, sizeEstimate.targetBitrateBytes)}`}
              </strong>
            </div>
            <span className="meta">{ui.chartNote}</span>
          </div>

          {/* Copyable FFmpeg CLI commands */}
          <div className="panel stack">
            <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
              <IconTerminal2 size={20} aria-hidden="true" />
              <h3>{ui.cliHeading}</h3>
            </div>
            <span className="meta">{ui.cliNote}</span>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.cliMp4Title}
              </span>
              <pre
                className="output"
                dir="ltr"
                style={{ overflowX: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-all', margin: 0 }}
              >
                {ffmpegMp4Cmd}
              </pre>
              <div className="actions">
                <Copy text={ffmpegMp4Cmd} common={common}>
                  {ui.copyCmdBtn}
                </Copy>
              </div>
            </div>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.cliWebmTitle}
              </span>
              <pre
                className="output"
                dir="ltr"
                style={{ overflowX: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-all', margin: 0 }}
              >
                {ffmpegWebmCmd}
              </pre>
              <div className="actions">
                <Copy text={ffmpegWebmCmd} common={common}>
                  {ui.copyCmdBtn}
                </Copy>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
