import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconCircleCheck,
  IconDownload,
  IconFileDownload,
  IconInfoCircle,
  IconLayoutGrid,
  IconPhoto,
  IconPhotoUp,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BATCH_MODES,
  BOUNDS,
  buildContactSheetFilename,
  buildFrameFilename,
  buildStoredZip,
  buildZipFilename,
  clampTime,
  computeContactSheetLayout,
  computeDemoSceneState,
  computeScaledDimensions,
  EXPORT_FORMATS,
  extensionForFormat,
  formatTimecode,
  formatTimestamp,
  FPS_OPTIONS,
  isAcceptedVideoFile,
  planEvenSpacedTimestamps,
  planIntervalTimestamps,
  sanitizeFilenameStem,
  SCALE_PRESETS,
  stepByFrames,
  stepTimestamp,
  timeToFrameIndex,
  validateCustomMaxWidth,
  type BatchMode,
  type ContactSheetLayout,
  type ExportFormat,
  type FpsOption,
  type ScalePreset,
  type ZipEntry,
} from './frameExtract';

type CapturedFrame = {
  id: string;
  index: number;
  timeSec: number;
  fps: number;
  width: number;
  height: number;
  format: ExportFormat;
  sizeBytes: number;
  filename: string;
  blob: Blob;
  objectUrl: string;
};

type ContactSheetAsset = {
  blob: Blob;
  objectUrl: string;
  filename: string;
  layout: ContactSheetLayout;
  frameCount: number;
};

type StatusMessage = {
  kind: 'ok' | 'info' | 'error';
  text: string;
};

const FORMAT_UI_KEYS: Record<ExportFormat, string> = {
  'image/png': 'formatPng',
  'image/jpeg': 'formatJpeg',
  'image/webp': 'formatWebp',
};

const SCALE_UI_KEYS: Record<ScalePreset, string> = {
  '100': 'scale100',
  '75': 'scale75',
  '50': 'scale50',
  custom: 'scaleCustom',
};

const BATCH_MODE_UI_KEYS: Record<BatchMode, string> = {
  interval: 'batchModeInterval',
  count: 'batchModeCount',
};

function interpolate(template: string, params: Record<string, string>): string {
  let out = template;
  for (const [k, v] of Object.entries(params)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function renderDemoSceneCanvas(
  canvas: HTMLCanvasElement,
  timeSec: number,
  fps: number,
  titleText: string,
  subtitleText: string,
): void {
  const w = BOUNDS.demoWidth;
  const h = BOUNDS.demoHeight;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const state = computeDemoSceneState(timeSec, BOUNDS.demoDurationSec, fps);

  // Smooth shifting studio backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, `hsl(${state.hueStart.toFixed(1)} 52% 16%)`);
  bg.addColorStop(0.55, `hsl(${((state.hueStart + state.hueEnd) / 2).toFixed(1)} 48% 12%)`);
  bg.addColorStop(1, `hsl(${state.hueEnd.toFixed(1)} 56% 20%)`);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle calibrated studio grid
  ctx.save();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.08)';
  ctx.lineWidth = 1;
  const gridStep = 80;
  for (let x = gridStep; x < w; x += gridStep) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = gridStep; y < h; y += gridStep) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();

  // Flowing horizon wave ribbon
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 24) {
    const nx = x / w;
    const waveY =
      h * 0.67 +
      Math.sin(nx * Math.PI * 3 + state.phaseRad * 2) * 34 +
      Math.cos(nx * Math.PI * 5 - state.phaseRad) * 14;
    ctx.lineTo(x, waveY);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = `hsla(${((state.hueEnd + 28) % 360).toFixed(1)} 78% 58% / 0.14)`;
  ctx.fill();
  ctx.restore();

  // Equalizer / frame rhythm bars along lower center
  const barCount = state.barHeights.length;
  const barAreaW = 540;
  const barStep = barAreaW / barCount;
  const barBaseY = h - 108;
  const barStartX = (w - barAreaW) / 2;
  ctx.save();
  for (let i = 0; i < barCount; i++) {
    const bh = state.barHeights[i] * 78;
    const bx = barStartX + i * barStep + 6;
    const bw = Math.max(8, barStep - 12);
    ctx.fillStyle = `hsla(${((state.hueStart + i * 10) % 360).toFixed(1)} 82% 68% / 0.72)`;
    drawRoundedRect(ctx, bx, barBaseY - bh, bw, bh, 5);
    ctx.fill();
  }
  ctx.restore();

  // Central rotating calibration dial
  const cx = w * 0.5;
  const cy = h * 0.44;
  const dialR = 138;
  ctx.save();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.2)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, dialR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = `hsl(${((state.hueStart + 140) % 360).toFixed(1)} 92% 70%)`;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, dialR, -Math.PI / 2, -Math.PI / 2 + state.ringAngleRad);
  ctx.stroke();

  // 12 radial tick marks
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.42)';
    ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (dialR - 16), cy + Math.sin(a) * (dialR - 16));
    ctx.lineTo(cx + Math.cos(a) * (dialR - 6), cy + Math.sin(a) * (dialR - 6));
    ctx.stroke();
  }

  // Sweeping dial hand
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(
    cx + Math.cos(-Math.PI / 2 + state.ringAngleRad) * (dialR - 26),
    cy + Math.sin(-Math.PI / 2 + state.ringAngleRad) * (dialR - 26),
  );
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Orbiting glowing subject marker for unmistakable motion across frames
  const ox = state.orbX * w;
  const oy = state.orbY * h;
  const glow = ctx.createRadialGradient(ox, oy, 6, ox, oy, 74);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  glow.addColorStop(0.28, `hsla(${((state.hueStart + 150) % 360).toFixed(1)} 95% 66% / 0.86)`);
  glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(ox, oy, 74, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(ox, oy, 19 + state.accentProgress * 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Top-left title pill
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
  drawRoundedRect(ctx, 40, 34, 430, 74, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(titleText, 60, 48, 390);
  ctx.fillStyle = '#93c5fd';
  ctx.font = '500 15px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitleText, 60, 78, 390);
  ctx.restore();

  // Top-right crisp timecode & frame counter card
  const tcText = formatTimecode(state.timeSec, fps);
  const tsText = formatTimestamp(state.timeSec, true);
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  drawRoundedRect(ctx, w - 310, 34, 270, 86, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 32px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText(tcText, w - 60, 48);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 15px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`${tsText}  ·  #${String(state.frameNumber).padStart(3, '0')}/${state.totalFrames}`, w - 60, 88);
  ctx.restore();

  // Bottom timeline progress bar inside video frame
  const barX = 48;
  const barY = h - 42;
  const barW = w - 96;
  ctx.save();
  ctx.fillStyle = 'rgba(248, 250, 252, 0.16)';
  drawRoundedRect(ctx, barX, barY, barW, 8, 4);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  drawRoundedRect(ctx, barX, barY, Math.max(8, barW * state.progress), 8, 4);
  ctx.fill();
  ctx.restore();

  // Subtle registration corner ticks
  ctx.save();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.4)';
  ctx.lineWidth = 2;
  const m = 22;
  const len = 18;
  ctx.beginPath();
  ctx.moveTo(m, m + len);
  ctx.lineTo(m, m);
  ctx.lineTo(m + len, m);
  ctx.moveTo(w - m - len, m);
  ctx.lineTo(w - m, m);
  ctx.lineTo(w - m, m + len);
  ctx.moveTo(m, h - m - len);
  ctx.lineTo(m, h - m);
  ctx.lineTo(m + len, h - m);
  ctx.moveTo(w - m - len, h - m);
  ctx.lineTo(w - m, h - m);
  ctx.lineTo(w - m, h - m - len);
  ctx.stroke();
  ctx.restore();
}

function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob(
        (blob) => resolve(blob),
        format,
        format === 'image/png' ? undefined : quality,
      );
    } catch {
      resolve(null);
    }
  });
}

function seekVideoElement(video: HTMLVideoElement, targetSec: number): Promise<void> {
  return new Promise((resolve) => {
    if (Math.abs(video.currentTime - targetSec) < 0.002 && video.readyState >= 2) {
      resolve();
      return;
    }

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener('seeked', onSeeked);
      window.clearTimeout(timer);
      resolve();
    };
    const onSeeked = () => finish();
    const timer = window.setTimeout(finish, 1800);
    video.addEventListener('seeked', onSeeked, { once: true });
    try {
      video.currentTime = targetSec;
    } catch {
      finish();
    }
  });
}

function loadImageFromUrl(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export default function App({ lang, ui }: AppProps) {
  const dir = getLocale(lang).dir;
  const uid = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const demoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoUrlRef = useRef<string | null>(null);
  const trackedUrlsRef = useRef<Set<string>>(new Set());
  const rafRef = useRef<number | null>(null);
  const playLastTsRef = useRef<number | null>(null);

  const [sourceMode, setSourceMode] = useState<'demo' | 'video'>('demo');
  const [sourceName, setSourceName] = useState<string>(ui.sheetFileStem);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoDimensions, setVideoDimensions] = useState<{ width: number; height: number }>({
    width: BOUNDS.demoWidth,
    height: BOUNDS.demoHeight,
  });
  const [durationSec, setDurationSec] = useState<number>(BOUNDS.demoDurationSec);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [fps, setFps] = useState<FpsOption>(BOUNDS.defaultFps);
  const [format, setFormat] = useState<ExportFormat>('image/png');
  const [qualityPct, setQualityPct] = useState<number>(BOUNDS.defaultQualityPct);
  const [scalePreset, setScalePreset] = useState<ScalePreset>('100');
  const [customMaxWidthRaw, setCustomMaxWidthRaw] = useState<string>(
    String(BOUNDS.defaultCustomMaxWidth),
  );

  const [batchMode, setBatchMode] = useState<BatchMode>('count');
  const [intervalRaw, setIntervalRaw] = useState<string>(String(BOUNDS.defaultIntervalSec));
  const [evenCount, setEvenCount] = useState<number>(BOUNDS.defaultEvenFrames);
  const [rangeStartRaw, setRangeStartRaw] = useState<string>('0');
  const [rangeEndRaw, setRangeEndRaw] = useState<string>(String(BOUNDS.demoDurationSec));
  const [includeSheetInBatch, setIncludeSheetInBatch] = useState<boolean>(true);

  const [frames, setFrames] = useState<CapturedFrame[]>([]);
  const [contactSheet, setContactSheet] = useState<ContactSheetAsset | null>(null);
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [extractProgress, setExtractProgress] = useState<{ current: number; total: number }>({
    current: 0,
    total: 0,
  });
  const [status, setStatus] = useState<StatusMessage | null>(null);
  const [errorAlert, setErrorAlert] = useState<string | null>(null);

  const currentTimeRef = useRef<number>(currentTimeSec);
  currentTimeRef.current = currentTimeSec;

  const trackUrl = useCallback((url: string) => {
    trackedUrlsRef.current.add(url);
  }, []);

  const revokeUrl = useCallback((url: string | null) => {
    if (!url) return;
    if (trackedUrlsRef.current.has(url)) {
      URL.revokeObjectURL(url);
      trackedUrlsRef.current.delete(url);
    }
  }, []);

  // Cleanup all tracked object URLs on unmount
  useEffect(() => {
    const urls = trackedUrlsRef.current;
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      if (videoUrlRef.current) {
        URL.revokeObjectURL(videoUrlRef.current);
        videoUrlRef.current = null;
      }
      for (const u of urls) {
        URL.revokeObjectURL(u);
      }
      urls.clear();
    };
  }, []);

  // Render Studio Demo canvas whenever time, fps, or mode changes
  useEffect(() => {
    if (sourceMode !== 'demo') return;
    const canvas = demoCanvasRef.current;
    if (!canvas) return;
    renderDemoSceneCanvas(
      canvas,
      currentTimeSec,
      fps,
      ui.demoTitleText,
      ui.demoSubtitleText,
    );
  }, [currentTimeSec, fps, sourceMode, ui.demoSubtitleText, ui.demoTitleText]);

  // Demo scene requestAnimationFrame playback loop
  useEffect(() => {
    if (sourceMode !== 'demo' || !isPlaying) {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      playLastTsRef.current = null;
      return;
    }

    const tick = (now: number) => {
      const prevTs = playLastTsRef.current ?? now;
      playLastTsRef.current = now;
      const dt = Math.min(0.1, Math.max(0, (now - prevTs) / 1000));
      const next = currentTimeRef.current + dt;
      const wrapped = next >= BOUNDS.demoDurationSec ? next % BOUNDS.demoDurationSec : next;
      setCurrentTimeSec(Math.round(wrapped * 1000) / 1000);
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      playLastTsRef.current = null;
    };
  }, [isPlaying, sourceMode]);

  const parsedCustomMaxWidth = Number(customMaxWidthRaw);
  const customWidthValid =
    scalePreset !== 'custom' || validateCustomMaxWidth(parsedCustomMaxWidth);

  const outputDims = useMemo(
    () =>
      computeScaledDimensions(
        videoDimensions.width,
        videoDimensions.height,
        scalePreset,
        customWidthValid ? parsedCustomMaxWidth : BOUNDS.defaultCustomMaxWidth,
      ),
    [customWidthValid, parsedCustomMaxWidth, scalePreset, videoDimensions.height, videoDimensions.width],
  );

  const rangeStartNum = Number(rangeStartRaw);
  const rangeEndNum = Number(rangeEndRaw);
  const intervalNum = Number(intervalRaw);

  const batchPlan = useMemo(() => {
    if (batchMode === 'interval') {
      return planIntervalTimestamps(
        rangeStartNum,
        rangeEndNum,
        intervalNum,
        durationSec,
        BOUNDS.maxBatchFrames,
      );
    }
    return planEvenSpacedTimestamps(rangeStartNum, rangeEndNum, evenCount, durationSec);
  }, [batchMode, durationSec, evenCount, intervalNum, rangeEndNum, rangeStartNum]);

  const totalBundleBytes = useMemo(() => {
    const sizes: number[] = frames.map((f) => f.sizeBytes);
    return sizes.reduce((sum, n) => sum + n, 0);
  }, [frames]);

  const sourceStem = useMemo(() => sanitizeFilenameStem(sourceName), [sourceName]);

  const seekTo = useCallback(
    async (targetSec: number) => {
      const clamped = clampTime(targetSec, durationSec);
      setCurrentTimeSec(clamped);
      if (sourceMode === 'video' && videoRef.current) {
        await seekVideoElement(videoRef.current, clamped);
      }
    },
    [durationSec, sourceMode],
  );

  const handleTogglePlay = useCallback(async () => {
    if (sourceMode === 'demo') {
      setIsPlaying((prev) => !prev);
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      try {
        await video.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    } else {
      video.pause();
      setIsPlaying(false);
    }
  }, [sourceMode]);

  const handleStepSec = useCallback(
    (deltaSec: number) => {
      if (isPlaying) {
        if (sourceMode === 'video' && videoRef.current) {
          videoRef.current.pause();
        }
        setIsPlaying(false);
      }
      const next = stepTimestamp(currentTimeRef.current, deltaSec, durationSec);
      void seekTo(next);
    },
    [durationSec, isPlaying, seekTo, sourceMode],
  );

  const handleStepFrames = useCallback(
    (deltaFrames: number) => {
      if (isPlaying) {
        if (sourceMode === 'video' && videoRef.current) {
          videoRef.current.pause();
        }
        setIsPlaying(false);
      }
      const next = stepByFrames(currentTimeRef.current, deltaFrames, fps, durationSec);
      void seekTo(next);
    },
    [durationSec, fps, isPlaying, seekTo, sourceMode],
  );

  const handleSwitchToDemo = useCallback(() => {
    if (videoUrlRef.current) {
      URL.revokeObjectURL(videoUrlRef.current);
      videoUrlRef.current = null;
    }
    setIsPlaying(false);
    setVideoUrl(null);
    setSourceMode('demo');
    setSourceName(ui.sheetFileStem);
    setVideoDimensions({ width: BOUNDS.demoWidth, height: BOUNDS.demoHeight });
    setDurationSec(BOUNDS.demoDurationSec);
    setCurrentTimeSec(0);
    setRangeStartRaw('0');
    setRangeEndRaw(String(BOUNDS.demoDurationSec));
    setErrorAlert(null);
    setStatus(null);
  }, [ui.sheetFileStem]);

  const handleLoadVideoFile = useCallback(
    (file: File | undefined) => {
      if (!file) return;
      setErrorAlert(null);
      setStatus(null);

      if (!isAcceptedVideoFile(file.type, file.name)) {
        setErrorAlert(ui.errorUnsupportedFile);
        return;
      }
      if (file.size > BOUNDS.maxFileSizeBytes) {
        setErrorAlert(ui.errorFileTooLarge);
        return;
      }

      if (videoUrlRef.current) {
        URL.revokeObjectURL(videoUrlRef.current);
        videoUrlRef.current = null;
      }

      const nextUrl = URL.createObjectURL(file);
      videoUrlRef.current = nextUrl;
      setIsPlaying(false);
      setSourceMode('video');
      setSourceName(file.name);
      setVideoUrl(nextUrl);
      setCurrentTimeSec(0);
    },
    [ui.errorFileTooLarge, ui.errorUnsupportedFile],
  );

  const captureAtTime = useCallback(
    async (
      timeSec: number,
      sequenceIndex: number,
      overrideFormat?: ExportFormat,
    ): Promise<CapturedFrame | null> => {
      const targetFormat = overrideFormat ?? format;
      const clamped = clampTime(timeSec, durationSec);
      const dims = outputDims;
      const offscreen = document.createElement('canvas');
      offscreen.width = dims.width;
      offscreen.height = dims.height;
      const ctx = offscreen.getContext('2d');
      if (!ctx) return null;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      if (sourceMode === 'demo') {
        const scratch = document.createElement('canvas');
        renderDemoSceneCanvas(scratch, clamped, fps, ui.demoTitleText, ui.demoSubtitleText);
        ctx.drawImage(scratch, 0, 0, dims.width, dims.height);
      } else {
        const video = videoRef.current;
        if (!video || video.readyState < 2) return null;
        await seekVideoElement(video, clamped);
        try {
          ctx.drawImage(video, 0, 0, dims.width, dims.height);
        } catch {
          return null;
        }
      }

      const blob = await canvasToBlobAsync(offscreen, targetFormat, qualityPct / 100);
      if (!blob) return null;

      const objectUrl = URL.createObjectURL(blob);
      trackUrl(objectUrl);

      return {
        id: `fr-${Date.now()}-${sequenceIndex}-${Math.random().toString(36).slice(2, 7)}`,
        index: sequenceIndex,
        timeSec: clamped,
        fps,
        width: dims.width,
        height: dims.height,
        format: targetFormat,
        sizeBytes: blob.size,
        filename: buildFrameFilename(sourceStem, sequenceIndex, clamped, targetFormat),
        blob,
        objectUrl,
      };
    },
    [
      durationSec,
      format,
      fps,
      outputDims,
      qualityPct,
      sourceMode,
      sourceStem,
      trackUrl,
      ui.demoSubtitleText,
      ui.demoTitleText,
    ],
  );

  const generateContactSheet = useCallback(
    async (targetFrames: readonly CapturedFrame[]): Promise<ContactSheetAsset | null> => {
      if (targetFrames.length === 0) return null;
      const refW = targetFrames[0].width;
      const refH = targetFrames[0].height;
      const layout = computeContactSheetLayout(targetFrames.length, refW, refH);

      const canvas = document.createElement('canvas');
      canvas.width = layout.width;
      canvas.height = layout.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      // Clean dark slate background
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, layout.width, layout.height);

      // Header band
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 22px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(ui.sheetHeaderTitle, layout.padding, layout.padding);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 15px system-ui, -apple-system, sans-serif';
      const metaText = interpolate(ui.sheetHeaderMeta, {
        name: sourceStem,
        count: formatNumber(lang, targetFrames.length),
        dims: `${refW}×${refH} ${ui.pxUnit}`,
      });
      ctx.fillText(metaText, layout.padding, layout.padding + 32);

      // Subtle divider under header
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(layout.padding, layout.padding + layout.headerHeight - 14);
      ctx.lineTo(layout.width - layout.padding, layout.padding + layout.headerHeight - 14);
      ctx.stroke();

      for (const cell of layout.cells) {
        const frame = targetFrames[cell.index];
        if (!frame) continue;
        const img = await loadImageFromUrl(frame.objectUrl);

        ctx.save();
        ctx.fillStyle = '#1e293b';
        drawRoundedRect(ctx, cell.x, cell.y, cell.width, cell.height + cell.labelHeight, 8);
        ctx.fill();
        ctx.clip();

        if (img) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, cell.x, cell.y, cell.width, cell.height);
        }

        // Timestamp caption strip below thumbnail
        ctx.fillStyle = '#0b1220';
        ctx.fillRect(cell.x, cell.labelY, cell.width, cell.labelHeight);

        const seqLabel = `#${String(cell.index + 1).padStart(2, '0')}`;
        const timeLabel = formatTimestamp(frame.timeSec, true);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${seqLabel}  ${timeLabel}`, cell.x + 10, cell.labelY + cell.labelHeight / 2);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '500 12px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'right';
        ctx.fillText(
          `${frame.width}×${frame.height}`,
          cell.x + cell.width - 10,
          cell.labelY + cell.labelHeight / 2,
        );
        ctx.restore();
      }

      const blob = await canvasToBlobAsync(canvas, 'image/png', 1);
      if (!blob) return null;

      const objectUrl = URL.createObjectURL(blob);
      trackUrl(objectUrl);

      return {
        blob,
        objectUrl,
        filename: buildContactSheetFilename(sourceStem, targetFrames.length, 'image/png'),
        layout,
        frameCount: targetFrames.length,
      };
    },
    [lang, sourceStem, trackUrl, ui.pxUnit, ui.sheetHeaderMeta, ui.sheetHeaderTitle],
  );

  const handleCaptureCurrent = useCallback(async () => {
    setErrorAlert(null);
    if (!customWidthValid) {
      setErrorAlert(ui.errorCustomMaxWidth);
      return;
    }
    if (frames.length >= BOUNDS.maxGalleryFrames) {
      setErrorAlert(
        interpolate(ui.errorGalleryFull, { max: formatNumber(lang, BOUNDS.maxGalleryFrames) }),
      );
      return;
    }
    if (isPlaying) {
      if (sourceMode === 'video' && videoRef.current) {
        videoRef.current.pause();
      }
      setIsPlaying(false);
    }

    const captured = await captureAtTime(currentTimeRef.current, frames.length + 1);
    if (!captured) {
      setErrorAlert(ui.errorCaptureFailed);
      return;
    }

    setFrames((prev) => [...prev, captured]);
    setStatus({
      kind: 'ok',
      text: interpolate(ui.frameCapturedStatus, {
        time: formatTimestamp(captured.timeSec, true),
        size: formatBytes(lang, captured.sizeBytes),
      }),
    });
  }, [
    captureAtTime,
    customWidthValid,
    frames.length,
    isPlaying,
    lang,
    sourceMode,
    ui.errorCaptureFailed,
    ui.errorCustomMaxWidth,
    ui.errorGalleryFull,
    ui.frameCapturedStatus,
  ]);

  const handleExtractBatch = useCallback(async () => {
    setErrorAlert(null);
    if (!customWidthValid) {
      setErrorAlert(ui.errorCustomMaxWidth);
      return;
    }
    if (batchPlan.errorKey) {
      setErrorAlert(ui[batchPlan.errorKey]);
      return;
    }
    if (batchPlan.timestamps.length === 0) {
      setErrorAlert(ui.errorInvalidRange);
      return;
    }

    if (isPlaying) {
      if (sourceMode === 'video' && videoRef.current) {
        videoRef.current.pause();
      }
      setIsPlaying(false);
    }

    setIsExtracting(true);
    setExtractProgress({ current: 0, total: batchPlan.timestamps.length });

    const newFrames: CapturedFrame[] = [];
    const baseIndex = frames.length;
    const remainingSlots = BOUNDS.maxGalleryFrames - baseIndex;
    const planSlice = batchPlan.timestamps.slice(0, Math.max(0, remainingSlots));

    if (planSlice.length === 0) {
      setIsExtracting(false);
      setErrorAlert(
        interpolate(ui.errorGalleryFull, { max: formatNumber(lang, BOUNDS.maxGalleryFrames) }),
      );
      return;
    }

    for (let i = 0; i < planSlice.length; i++) {
      const ts = planSlice[i];
      setExtractProgress({ current: i + 1, total: planSlice.length });
      const captured = await captureAtTime(ts, baseIndex + i + 1);
      if (captured) {
        newFrames.push(captured);
      }
    }

    setIsExtracting(false);

    if (newFrames.length === 0) {
      setErrorAlert(ui.errorCaptureFailed);
      return;
    }

    const combined = [...frames, ...newFrames];
    setFrames(combined);
    setCurrentTimeSec(planSlice[planSlice.length - 1]);

    if (includeSheetInBatch) {
      if (contactSheet) {
        revokeUrl(contactSheet.objectUrl);
      }
      const sheet = await generateContactSheet(combined);
      setContactSheet(sheet);
    }

    setStatus({
      kind: 'ok',
      text: interpolate(ui.batchCompletedStatus, {
        count: formatNumber(lang, newFrames.length),
      }),
    });
  }, [
    batchPlan.errorKey,
    batchPlan.timestamps,
    captureAtTime,
    contactSheet,
    customWidthValid,
    frames,
    generateContactSheet,
    includeSheetInBatch,
    isPlaying,
    lang,
    revokeUrl,
    sourceMode,
    ui,
  ]);

  const handleBuildContactSheet = useCallback(async () => {
    setErrorAlert(null);
    if (frames.length === 0) return;
    if (contactSheet) {
      revokeUrl(contactSheet.objectUrl);
    }
    const sheet = await generateContactSheet(frames);
    if (!sheet) {
      setErrorAlert(ui.errorExportFailed);
      return;
    }
    setContactSheet(sheet);
    setStatus({
      kind: 'ok',
      text: interpolate(ui.sheetReadyStatus, {
        width: formatNumber(lang, sheet.layout.width),
        height: formatNumber(lang, sheet.layout.height),
      }),
    });
  }, [contactSheet, frames, generateContactSheet, lang, revokeUrl, ui.errorExportFailed, ui.sheetReadyStatus]);

  const handleDownloadZip = useCallback(async () => {
    if (frames.length === 0) return;
    setErrorAlert(null);
    try {
      const entries: ZipEntry[] = [];
      for (const frame of frames) {
        const buffer = await frame.blob.arrayBuffer();
        entries.push({
          name: frame.filename,
          data: new Uint8Array(buffer),
        });
      }
      if (contactSheet) {
        const sheetBuffer = await contactSheet.blob.arrayBuffer();
        entries.push({
          name: contactSheet.filename,
          data: new Uint8Array(sheetBuffer),
        });
      }
      const zipBytes = buildStoredZip(entries);
      const zipBlob = new Blob([new Uint8Array(zipBytes)], { type: 'application/zip' });
      const zipName = buildZipFilename(sourceStem, frames.length);
      triggerBlobDownload(zipBlob, zipName);
      setStatus({
        kind: 'ok',
        text: interpolate(ui.zipReadyStatus, {
          count: formatNumber(lang, entries.length),
          size: formatBytes(lang, zipBlob.size),
        }),
      });
    } catch {
      setErrorAlert(ui.errorExportFailed);
    }
  }, [contactSheet, frames, lang, sourceStem, ui.errorExportFailed, ui.zipReadyStatus]);

  const handleRemoveFrame = useCallback(
    (id: string) => {
      setFrames((prev) => {
        const target = prev.find((f) => f.id === id);
        if (target) revokeUrl(target.objectUrl);
        return prev.filter((f) => f.id !== id);
      });
    },
    [revokeUrl],
  );

  const handleClearGallery = useCallback(() => {
    for (const f of frames) {
      revokeUrl(f.objectUrl);
    }
    if (contactSheet) {
      revokeUrl(contactSheet.objectUrl);
      setContactSheet(null);
    }
    setFrames([]);
    setStatus(null);
    setErrorAlert(null);
  }, [contactSheet, frames, revokeUrl]);

  const currentFrameIdx = timeToFrameIndex(currentTimeSec, fps);
  const scrubberStep = Math.max(0.001, 1 / fps);
  const aspectRatioCss =
    videoDimensions.width > 0 && videoDimensions.height > 0
      ? `${videoDimensions.width} / ${videoDimensions.height}`
      : '16 / 9';

  return (
    <div className="stack" dir={dir}>
      {/* Source Dropzone */}
      <section className="panel stack" aria-label={ui.dropzoneTitle}>
        <input
          ref={fileInputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime,video/ogg,.mp4,.m4v,.webm,.mov,.ogv"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            handleLoadVideoFile(file);
            e.target.value = '';
          }}
        />

        <div
          role="button"
          tabIndex={0}
          aria-label={ui.dropzoneTitle}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleLoadVideoFile(e.dataTransfer?.files?.[0]);
          }}
          style={{
            border: `2px dashed ${isDragging ? 'var(--accent, #2563eb)' : 'var(--border, rgba(125,125,125,0.35))'}`,
            borderRadius: '0.85rem',
            padding: '1.1rem 1rem',
            textAlign: 'center',
            cursor: 'pointer',
            background: isDragging ? 'rgba(37, 99, 235, 0.08)' : 'transparent',
            transition: 'border-color 140ms ease, background 140ms ease',
          }}
        >
          <div className="stack" style={{ gap: '0.3rem', alignItems: 'center' }}>
            <IconUpload size={24} aria-hidden="true" />
            <strong>{ui.dropzoneTitle}</strong>
            <span className="meta">{ui.dropzoneHint}</span>
          </div>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn primary"
            onClick={() => fileInputRef.current?.click()}
          >
            <IconUpload size={18} aria-hidden="true" />
            {ui.chooseVideoBtn}
          </button>
          <button type="button" className="btn" onClick={handleSwitchToDemo}>
            <IconSparkles size={18} aria-hidden="true" />
            {ui.loadDemoBtn}
          </button>
        </div>

        <div
          className="row"
          style={{
            gap: '0.45rem',
            justifyContent: 'flex-start',
            alignItems: 'center',
            fontSize: '0.9rem',
          }}
        >
          <IconInfoCircle size={17} aria-hidden="true" />
          <span className="meta">
            {sourceMode === 'demo' ? ui.demoNotice : ui.localPrivacyNote}
          </span>
        </div>

        {errorAlert && (
          <div
            className="panel"
            role="alert"
            style={{
              borderColor: 'var(--bad, #dc2626)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.7rem 0.9rem',
            }}
          >
            <IconAlertTriangle size={18} aria-hidden="true" />
            <span>{errorAlert}</span>
          </div>
        )}

        {status && (
          <div
            aria-live="polite"
            className="row"
            style={{
              justifyContent: 'flex-start',
              gap: '0.45rem',
              fontSize: '0.92rem',
              color: status.kind === 'ok' ? 'var(--ok, #16a34a)' : 'inherit',
            }}
          >
            {status.kind === 'ok' ? (
              <IconCircleCheck size={18} aria-hidden="true" />
            ) : (
              <IconInfoCircle size={18} aria-hidden="true" />
            )}
            <span>{status.text}</span>
          </div>
        )}
      </section>

      {/* Main Split Workspace */}
      <div className="split">
        {/* Stage & Precision Scrubber */}
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2
              style={{
                margin: 0,
                fontSize: '1.05rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <IconPhoto size={19} aria-hidden="true" />
              {ui.stageHeading}
            </h2>
            {sourceMode === 'demo' ? (
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.demoBadge}
              </span>
            ) : (
              <span
                className="meta"
                style={{
                  direction: 'ltr',
                  maxWidth: '100%',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {sourceName}
              </span>
            )}
          </div>

          <div
            style={{
              width: '100%',
              background: '#0b1220',
              borderRadius: '0.75rem',
              overflow: 'hidden',
              aspectRatio: aspectRatioCss,
              maxHeight: '460px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {sourceMode === 'demo' ? (
              <canvas
                ref={demoCanvasRef}
                aria-label={ui.previewCanvasAria}
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
              />
            ) : (
              <video
                ref={videoRef}
                src={videoUrl ?? undefined}
                aria-label={ui.videoPreviewAria}
                playsInline
                preload="metadata"
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                onLoadedMetadata={(e) => {
                  const vid = e.currentTarget;
                  const dur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : 0;
                  const w = vid.videoWidth || 1280;
                  const h = vid.videoHeight || 720;
                  setDurationSec(dur);
                  setVideoDimensions({ width: w, height: h });
                  setCurrentTimeSec(0);
                  setRangeStartRaw('0');
                  setRangeEndRaw(dur > 0 ? String(Math.round(dur * 1000) / 1000) : '0');
                }}
                onTimeUpdate={(e) => {
                  if (!isExtracting) {
                    setCurrentTimeSec(e.currentTarget.currentTime);
                  }
                }}
                onEnded={() => setIsPlaying(false)}
                onError={() => {
                  setIsPlaying(false);
                  setErrorAlert(ui.errorVideoDecode);
                }}
              />
            )}
          </div>

          {/* Timeline Scrubber */}
          <div className="stack" style={{ gap: '0.35rem' }}>
            <input
              type="range"
              aria-label={ui.scrubberAria}
              min={0}
              max={durationSec > 0 ? durationSec : 1}
              step={scrubberStep}
              value={clampTime(currentTimeSec, durationSec || 1)}
              disabled={durationSec <= 0}
              onChange={(e) => {
                const next = Number(e.target.value);
                if (isPlaying) {
                  if (sourceMode === 'video' && videoRef.current) {
                    videoRef.current.pause();
                  }
                  setIsPlaying(false);
                }
                void seekTo(next);
              }}
              style={{ width: '100%' }}
            />
            <div
              className="row"
              style={{
                fontSize: '0.88rem',
                direction: 'ltr',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <span>{formatTimestamp(currentTimeSec, true)}</span>
              <span className="meta">{formatTimestamp(durationSec, true)}</span>
            </div>
          </div>

          {/* Precision Stepping Controls */}
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <button type="button" className="btn" onClick={() => handleStepSec(-5)}>
              {ui.stepBack5Btn}
            </button>
            <button type="button" className="btn" onClick={() => handleStepSec(-1)}>
              {ui.stepBack1Btn}
            </button>
            <button type="button" className="btn" onClick={() => handleStepFrames(-1)}>
              <IconChevronLeft size={16} aria-hidden="true" />
              {ui.stepBackFrameBtn}
            </button>
            <button type="button" className="btn" onClick={() => void handleTogglePlay()}>
              {isPlaying ? (
                <IconPlayerPause size={17} aria-hidden="true" />
              ) : (
                <IconPlayerPlay size={17} aria-hidden="true" />
              )}
              {isPlaying ? ui.pauseBtn : ui.playBtn}
            </button>
            <button type="button" className="btn" onClick={() => handleStepFrames(1)}>
              {ui.stepForwardFrameBtn}
              <IconChevronRight size={16} aria-hidden="true" />
            </button>
            <button type="button" className="btn" onClick={() => handleStepSec(1)}>
              {ui.stepForward1Btn}
            </button>
            <button type="button" className="btn" onClick={() => handleStepSec(5)}>
              {ui.stepForward5Btn}
            </button>
          </div>

          <div className="row" style={{ flexWrap: 'wrap', gap: '0.6rem', alignItems: 'flex-end' }}>
            <label htmlFor={`${uid}-fps`} style={{ minWidth: '120px' }}>
              <span>{ui.fpsLabel}</span>
              <select
                id={`${uid}-fps`}
                value={fps}
                onChange={(e) => setFps(Number(e.target.value) as FpsOption)}
              >
                {FPS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt} {ui.fpsUnit}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className="btn primary"
              disabled={isExtracting || durationSec <= 0}
              onClick={() => void handleCaptureCurrent()}
            >
              <IconPhotoUp size={18} aria-hidden="true" />
              {ui.captureCurrentBtn}
            </button>
          </div>

          {/* Readout Stats */}
          <div className="pair" style={{ gap: '0.6rem', flexWrap: 'wrap' }}>
            <div className="stat">
              <span className="meta">{ui.statTimestamp}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {formatTimestamp(currentTimeSec, true)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statTimecode}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {formatTimecode(currentTimeSec, fps)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statResolution}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {videoDimensions.width}×{videoDimensions.height}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statFrameIndex}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                #{formatNumber(lang, currentFrameIdx)}
              </strong>
            </div>
          </div>
        </section>

        {/* Right Column: Output Settings + Batch Capture Studio */}
        <div className="stack" style={{ minWidth: 0 }}>
          {/* Output & Scaling Settings */}
          <section className="panel stack">
            <h2
              style={{
                margin: 0,
                fontSize: '1.05rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <IconAdjustments size={19} aria-hidden="true" />
              {ui.outputHeading}
            </h2>

            <div className="pair">
              <label htmlFor={`${uid}-format`}>
                <span>{ui.formatLabel}</span>
                <select
                  id={`${uid}-format`}
                  value={format}
                  onChange={(e) => setFormat(e.target.value as ExportFormat)}
                >
                  {EXPORT_FORMATS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {ui[FORMAT_UI_KEYS[fmt]]}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor={`${uid}-scale`}>
                <span>{ui.scaleLabel}</span>
                <select
                  id={`${uid}-scale`}
                  value={scalePreset}
                  onChange={(e) => setScalePreset(e.target.value as ScalePreset)}
                >
                  {SCALE_PRESETS.map((preset) => (
                    <option key={preset} value={preset}>
                      {ui[SCALE_UI_KEYS[preset]]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {format === 'image/png' ? (
              <span className="meta">{ui.pngLosslessNote}</span>
            ) : (
              <Range
                label={`${ui.qualityLabel} (${formatPercent(lang, qualityPct / 100)})`}
                value={qualityPct}
                min={BOUNDS.minQualityPct}
                max={BOUNDS.maxQualityPct}
                step={1}
                unit="%"
                onChange={setQualityPct}
              />
            )}

            {scalePreset === 'custom' && (
              <label htmlFor={`${uid}-maxw`}>
                <span>{ui.customMaxWidthLabel}</span>
                <input
                  id={`${uid}-maxw`}
                  type="number"
                  min={BOUNDS.minCustomMaxWidth}
                  max={BOUNDS.maxCustomMaxWidth}
                  step={1}
                  value={customMaxWidthRaw}
                  onChange={(e) => setCustomMaxWidthRaw(e.target.value)}
                />
                {!customWidthValid && (
                  <span role="alert" style={{ color: 'var(--bad, #dc2626)', fontSize: '0.85rem' }}>
                    {ui.errorCustomMaxWidth}
                  </span>
                )}
              </label>
            )}

            <div className="row" style={{ fontSize: '0.92rem' }}>
              <span className="meta">{ui.computedOutputLabel}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {outputDims.width}×{outputDims.height} {ui.pxUnit}
              </strong>
            </div>
          </section>

          {/* Batch Capture Studio */}
          <section className="panel stack">
            <h2
              style={{
                margin: 0,
                fontSize: '1.05rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <IconLayoutGrid size={19} aria-hidden="true" />
              {ui.batchHeading}
            </h2>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              {BATCH_MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={batchMode === mode ? 'btn primary' : 'btn'}
                  aria-pressed={batchMode === mode}
                  onClick={() => setBatchMode(mode)}
                >
                  {batchMode === mode && <IconCheck size={16} aria-hidden="true" />}
                  {ui[BATCH_MODE_UI_KEYS[mode]]}
                </button>
              ))}
            </div>

            {batchMode === 'interval' ? (
              <label htmlFor={`${uid}-interval`}>
                <span>{ui.intervalLabel}</span>
                <input
                  id={`${uid}-interval`}
                  type="number"
                  min={BOUNDS.minIntervalSec}
                  max={BOUNDS.maxIntervalSec}
                  step={0.1}
                  value={intervalRaw}
                  onChange={(e) => setIntervalRaw(e.target.value)}
                />
              </label>
            ) : (
              <Range
                label={ui.evenCountLabel}
                value={evenCount}
                min={BOUNDS.minEvenFrames}
                max={BOUNDS.maxEvenFrames}
                step={1}
                onChange={setEvenCount}
              />
            )}

            <div className="pair">
              <label htmlFor={`${uid}-start`}>
                <span>{ui.rangeStartLabel}</span>
                <input
                  id={`${uid}-start`}
                  type="number"
                  min={0}
                  max={durationSec}
                  step={0.1}
                  value={rangeStartRaw}
                  onChange={(e) => setRangeStartRaw(e.target.value)}
                />
              </label>
              <label htmlFor={`${uid}-end`}>
                <span>{ui.rangeEndLabel}</span>
                <input
                  id={`${uid}-end`}
                  type="number"
                  min={0}
                  max={durationSec}
                  step={0.1}
                  value={rangeEndRaw}
                  onChange={(e) => setRangeEndRaw(e.target.value)}
                />
              </label>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              <button
                type="button"
                className="btn"
                onClick={() => setRangeStartRaw(String(Math.round(currentTimeSec * 1000) / 1000))}
              >
                {ui.setStartCurrentBtn}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setRangeEndRaw(String(Math.round(currentTimeSec * 1000) / 1000))}
              >
                {ui.setEndCurrentBtn}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setRangeStartRaw('0');
                  setRangeEndRaw(String(Math.round(durationSec * 1000) / 1000));
                }}
              >
                <IconRefresh size={16} aria-hidden="true" />
                {ui.fullRangeBtn}
              </button>
            </div>

            {batchPlan.errorKey ? (
              <div role="alert" style={{ color: 'var(--bad, #dc2626)', fontSize: '0.88rem' }}>
                {ui[batchPlan.errorKey]}
              </div>
            ) : (
              <div className="stack" style={{ gap: '0.3rem' }}>
                <span
                  className="meta"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {interpolate(ui.planSummaryLabel, {
                    count: formatNumber(lang, batchPlan.timestamps.length),
                    start: formatTimestamp(batchPlan.timestamps[0] ?? 0, true),
                    end: formatTimestamp(
                      batchPlan.timestamps[batchPlan.timestamps.length - 1] ?? 0,
                      true,
                    ),
                  })}
                </span>
                {batchPlan.truncated && (
                  <span style={{ color: 'var(--warn, #d97706)', fontSize: '0.85rem' }}>
                    {interpolate(ui.planTruncatedWarning, {
                      max: formatNumber(lang, BOUNDS.maxBatchFrames),
                    })}
                  </span>
                )}
              </div>
            )}

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                cursor: 'pointer',
                fontSize: '0.92rem',
              }}
            >
              <input
                type="checkbox"
                checked={includeSheetInBatch}
                onChange={(e) => setIncludeSheetInBatch(e.target.checked)}
              />
              <span>{ui.includeSheetToggle}</span>
            </label>

            <button
              type="button"
              className="btn primary"
              disabled={isExtracting || Boolean(batchPlan.errorKey) || !customWidthValid}
              onClick={() => void handleExtractBatch()}
            >
              <IconLayoutGrid size={18} aria-hidden="true" />
              {isExtracting
                ? interpolate(ui.extractingStatus, {
                    current: formatNumber(lang, extractProgress.current),
                    total: formatNumber(lang, extractProgress.total),
                  })
                : ui.extractBatchBtn}
            </button>
          </section>
        </div>
      </div>

      {/* Contact Sheet Preview */}
      {contactSheet && (
        <section className="panel stack" aria-label={ui.contactSheetHeading}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <h2
              style={{
                margin: 0,
                fontSize: '1.05rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <IconLayoutGrid size={19} aria-hidden="true" />
              {ui.contactSheetHeading}
            </h2>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {interpolate(ui.contactSheetMeta, {
                cols: formatNumber(lang, contactSheet.layout.columns),
                rows: formatNumber(lang, contactSheet.layout.rows),
                width: formatNumber(lang, contactSheet.layout.width),
                height: formatNumber(lang, contactSheet.layout.height),
                count: formatNumber(lang, contactSheet.frameCount),
              })}
            </span>
          </div>

          <div
            style={{
              width: '100%',
              borderRadius: '0.65rem',
              overflow: 'hidden',
              background: '#0f172a',
            }}
          >
            <img
              src={contactSheet.objectUrl}
              alt={ui.contactSheetAria}
              style={{ width: '100%', height: 'auto', display: 'block' }}
            />
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn primary"
              onClick={() => triggerBlobDownload(contactSheet.blob, contactSheet.filename)}
            >
              <IconDownload size={18} aria-hidden="true" />
              {ui.downloadSheetBtn}
            </button>
            <code className="output" dir="ltr">
              {contactSheet.filename}
            </code>
          </div>
        </section>
      )}

      {/* Captured Frames Gallery & ZIP Export */}
      <section className="panel stack" aria-label={ui.galleryHeading}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <h2
            style={{
              margin: 0,
              fontSize: '1.05rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <IconPhoto size={19} aria-hidden="true" />
            {ui.galleryHeading}
          </h2>
          <div className="pair" style={{ gap: '0.65rem', flexWrap: 'wrap' }}>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {ui.statCapturedCount}: <strong>{formatNumber(lang, frames.length)}</strong>
            </span>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {ui.statBundleSize}:{' '}
              <strong>
                {frames.length > 0 ? formatBytes(lang, totalBundleBytes) : ui.naValue}
              </strong>
            </span>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {ui.statOutputSpec}:{' '}
              <strong style={{ direction: 'ltr' }}>
                {extensionForFormat(format).toUpperCase()} · {outputDims.width}×{outputDims.height}
              </strong>
            </span>
          </div>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn primary"
            disabled={frames.length === 0}
            onClick={() => void handleDownloadZip()}
          >
            <IconFileDownload size={18} aria-hidden="true" />
            {ui.downloadZipBtn}
          </button>
          <button
            type="button"
            className="btn"
            disabled={frames.length === 0}
            onClick={() => void handleBuildContactSheet()}
          >
            <IconLayoutGrid size={18} aria-hidden="true" />
            {ui.buildSheetBtn}
          </button>
          <button
            type="button"
            className="btn"
            disabled={frames.length === 0}
            onClick={handleClearGallery}
          >
            <IconTrash size={18} aria-hidden="true" />
            {ui.clearGalleryBtn}
          </button>
        </div>

        {contactSheet && frames.length > 0 && (
          <span className="meta">{ui.zipIncludeSheetNote}</span>
        )}

        {frames.length === 0 ? (
          <div
            className="stack"
            style={{
              padding: '1.5rem 1rem',
              textAlign: 'center',
              alignItems: 'center',
              gap: '0.35rem',
            }}
          >
            <IconPhoto size={28} aria-hidden="true" />
            <strong>{ui.galleryEmptyTitle}</strong>
            <span className="meta" style={{ maxWidth: '48ch' }}>
              {ui.galleryEmptyBody}
            </span>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
              gap: '0.85rem',
            }}
          >
            {frames.map((frame) => (
              <article
                key={frame.id}
                className="panel stack"
                style={{ padding: '0.6rem', gap: '0.45rem', minWidth: 0 }}
              >
                <div
                  style={{
                    width: '100%',
                    borderRadius: '0.5rem',
                    overflow: 'hidden',
                    background: '#0f172a',
                    aspectRatio: `${frame.width} / ${frame.height}`,
                  }}
                >
                  <img
                    src={frame.objectUrl}
                    alt={frame.filename}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                </div>

                <div
                  className="row"
                  style={{
                    fontSize: '0.86rem',
                    direction: 'ltr',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  <strong>{formatTimestamp(frame.timeSec, true)}</strong>
                  <span className="meta">{formatBytes(lang, frame.sizeBytes)}</span>
                </div>

                <div
                  className="meta"
                  style={{
                    fontSize: '0.8rem',
                    direction: 'ltr',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {frame.width}×{frame.height} {ui.pxUnit} · {extensionForFormat(frame.format).toUpperCase()}
                </div>

                <code
                  className="output"
                  dir="ltr"
                  style={{
                    fontSize: '0.74rem',
                    padding: '0.25rem 0.4rem',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {frame.filename}
                </code>

                <div className="actions" style={{ gap: '0.4rem' }}>
                  <button
                    type="button"
                    className="btn"
                    style={{ flex: 1 }}
                    onClick={() => triggerBlobDownload(frame.blob, frame.filename)}
                  >
                    <IconDownload size={15} aria-hidden="true" />
                    {ui.downloadFrameBtn}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    aria-label={interpolate(ui.removeFrameAria, {
                      time: formatTimestamp(frame.timeSec, true),
                    })}
                    onClick={() => handleRemoveFrame(frame.id)}
                  >
                    <IconTrash size={15} aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
