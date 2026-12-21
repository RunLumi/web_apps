import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCircleCheck,
  IconClock,
  IconDownload,
  IconInfoCircle,
  IconLayoutGrid,
  IconPhoto,
  IconPlayerPlay,
  IconRefresh,
  IconScissors,
  IconSparkles,
  IconTerminal2,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  buildFfmpegCommand,
  buildOutputFilename,
  computeSampleTimestamps,
  computeScaledDimensions,
  DEFAULT_SETTINGS,
  DITHER_MODES,
  encodeAnimatedGif,
  estimateGifOutput,
  evaluatePlatformBudgets,
  inspectGifBytes,
  isSupportedVideoFile,
  LOOP_MODES,
  PALETTE_SIZES,
  PRESETS,
  SPEED_OPTIONS,
  validateGifSettings,
  type DitherMode,
  type GifFrameInput,
  type GifInspection,
  type GifPreset,
  type GifSettings,
  type LoopMode,
  type PaletteSize,
  type PlatformBudget,
  type PlatformId,
  type PresetId,
  type ValidationErrorCode,
} from './gifEncoder';

type SourceInfo = {
  kind: 'file' | 'demo';
  name: string;
  width: number;
  height: number;
  durationSec: number;
  fileUrl?: string;
};

const PRESET_UI_KEYS: Record<PresetId, { label: string; hint: string }> = {
  'github-readme': { label: 'presetGithub', hint: 'presetGithubHint' },
  'discord-sticker': { label: 'presetDiscord', hint: 'presetDiscordHint' },
  'slack-emoji': { label: 'presetSlack', hint: 'presetSlackHint' },
  'hq-demo-loop': { label: 'presetHq', hint: 'presetHqHint' },
  'tiny-email': { label: 'presetEmail', hint: 'presetEmailHint' },
};

const DITHER_UI_KEYS: Record<DitherMode, string> = {
  none: 'ditherNone',
  bayer: 'ditherBayer',
  'floyd-steinberg': 'ditherFloyd',
};

const LOOP_UI_KEYS: Record<LoopMode, string> = {
  forever: 'loopForever',
  once: 'loopOnce',
  'ping-pong': 'loopPingPong',
};

const PLATFORM_UI_KEYS: Record<PlatformId, string> = {
  discord: 'platformDiscord',
  slack: 'platformSlack',
  github: 'platformGithub',
};

const ERROR_UI_KEYS: Record<ValidationErrorCode, string> = {
  'width-range': 'errWidthRange',
  'fps-range': 'errFpsRange',
  'speed-range': 'errSpeedRange',
  'trim-order': 'errTrimOrder',
  'trim-duration': 'errTrimDuration',
  'palette-invalid': 'errPaletteInvalid',
  'dither-invalid': 'errDitherInvalid',
  'loop-invalid': 'errLoopInvalid',
};

const DEMO_DURATION_SEC = 2.5;
const DEMO_WIDTH = 1280;
const DEMO_HEIGHT = 720;

function yieldToPaint(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function formatSec(lang: AppProps['lang'], sec: number): string {
  return formatNumber(lang, sec, { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

function formatInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
}

function triggerGifDownload(bytes: Uint8Array, filename: string): void {
  const safeCopy = new Uint8Array(bytes);
  const blob = new Blob([safeCopy], { type: 'image/gif' });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}

/**
 * Draws a vibrant procedural motion frame: rotating perspective grid,
 * bouncing neon orbs with soft halos, sweeping progress ring, and frame counter.
 */
function renderDemoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  durationSec: number,
  frameIndex: number,
  totalFrames: number,
): void {
  const t = timeSec / Math.max(0.01, durationSec);
  const angle = t * Math.PI * 2;
  const minDim = Math.min(width, height);

  // Deep indigo gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0f172a');
  bg.addColorStop(0.5, '#1e1b4b');
  bg.addColorStop(1, '#090d1f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle rotating perspective grid
  ctx.save();
  ctx.translate(width * 0.5, height * 0.54);
  ctx.rotate(Math.sin(angle) * 0.14);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.lineWidth = Math.max(1, minDim * 0.004);
  const gridStep = Math.max(18, minDim * 0.14);
  const offset = (t * gridStep * 2) % gridStep;
  for (let i = -8; i <= 8; i += 1) {
    const x = i * gridStep;
    ctx.beginPath();
    ctx.moveTo(x, -height);
    ctx.lineTo(x, height);
    ctx.stroke();

    const y = i * gridStep + offset;
    ctx.beginPath();
    ctx.moveTo(-width, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();

  // Central sweeping orbit ring
  const ringR = minDim * 0.31;
  ctx.save();
  ctx.translate(width * 0.5, height * 0.5);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = Math.max(3, minDim * 0.025);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  const arcGrad = ctx.createLinearGradient(-ringR, -ringR, ringR, ringR);
  arcGrad.addColorStop(0, '#38bdf8');
  arcGrad.addColorStop(0.5, '#a855f7');
  arcGrad.addColorStop(1, '#f43f5e');
  ctx.strokeStyle = arcGrad;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + angle);
  ctx.stroke();
  ctx.restore();

  // Three bouncing glowing neon orbs
  const orbs: ReadonlyArray<{
    color: string;
    glow: string;
    freqX: number;
    freqY: number;
    phase: number;
    radiusScale: number;
  }> = [
    { color: '#22d3ee', glow: 'rgba(34, 211, 238, 0.55)', freqX: 1, freqY: 2, phase: 0, radiusScale: 0.11 },
    { color: '#f472b6', glow: 'rgba(244, 114, 182, 0.55)', freqX: 2, freqY: 1, phase: 2.1, radiusScale: 0.095 },
    { color: '#facc15', glow: 'rgba(250, 204, 21, 0.5)', freqX: 1, freqY: 1, phase: 4.2, radiusScale: 0.085 },
  ];

  for (const orb of orbs) {
    const r = minDim * orb.radiusScale;
    const cx = width * 0.5 + Math.sin(angle * orb.freqX + orb.phase) * (width * 0.31);
    const cy = height * 0.5 + Math.cos(angle * orb.freqY + orb.phase * 0.7) * (height * 0.28);

    const halo = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 2.2);
    halo.addColorStop(0, orb.glow);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 2.2, 0, Math.PI * 2);
    ctx.fill();

    const core = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.35, orb.color);
    core.addColorStop(1, '#0f172a');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp center frame & time counter
  const fontSize = Math.max(12, Math.round(minDim * 0.11));
  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${timeSec.toFixed(1)}s`, width * 0.5, height * 0.47);

  const subSize = Math.max(9, Math.round(minDim * 0.055));
  ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.font = `600 ${subSize}px ui-monospace, monospace`;
  ctx.fillText(`${String(frameIndex + 1).padStart(2, '0')} / ${String(totalFrames).padStart(2, '0')}`, width * 0.5, height * 0.6);

  // Bottom progress bar
  const barH = Math.max(3, Math.round(height * 0.025));
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(0, height - barH, width, barH);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, height - barH, width * Math.max(0.02, t), barH);
}

function loadVideoMetadata(url: string): Promise<{ width: number; height: number; duration: number }> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    const cleanup = () => {
      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute('src');
      video.load();
    };
    video.onloadedmetadata = () => {
      const width = video.videoWidth || 640;
      const height = video.videoHeight || 360;
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 2.5;
      cleanup();
      resolve({ width, height, duration });
    };
    video.onerror = () => {
      cleanup();
      reject(new Error('video-metadata-error'));
    };
    video.src = url;
  });
}

function seekVideo(video: HTMLVideoElement, timeSec: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const onSeeked = () => {
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', onError);
      resolve();
    };
    const onError = () => {
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', onError);
      reject(new Error('seek-failed'));
    };
    video.addEventListener('seeked', onSeeked, { once: true });
    video.addEventListener('error', onError, { once: true });
    const clamped = Math.max(0, Math.min(Math.max(0, video.duration - 0.01), timeSec));
    if (Math.abs(video.currentTime - clamped) < 0.005 && video.readyState >= 2) {
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', onError);
      resolve();
      return;
    }
    video.currentTime = clamped;
  });
}

function PlatformBudgetSvg({
  lang,
  budgets,
  ui,
}: {
  lang: AppProps['lang'];
  budgets: readonly PlatformBudget[];
  ui: Record<string, string>;
}) {
  const maxTrackW = 220;
  const trackX = 118;
  const rowH = 34;
  const svgH = budgets.length * rowH + 14;

  return (
    <svg
      role="img"
      aria-label={ui.budgetChartAria}
      viewBox={`0 0 460 ${svgH}`}
      style={{
        width: '100%',
        maxWidth: '100%',
        height: 'auto',
        display: 'block',
        direction: 'ltr',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {budgets.map((budget, i) => {
        const y = 8 + i * rowH;
        const clampedRatio = Math.max(0.015, Math.min(1, budget.ratio));
        const fillW = Math.round(clampedRatio * maxTrackW);
        const barColor = budget.fits
          ? budget.ratio > 0.78
            ? '#d97706'
            : '#0f766e'
          : '#dc2626';
        const statusText = `${formatPercent(lang, budget.ratio)} · ${budget.fits ? ui.budgetFits : ui.budgetOver}`;

        return (
          <g key={budget.id} transform={`translate(0, ${y})`}>
            <text
              x={trackX - 10}
              y={18}
              textAnchor="end"
              fill="currentColor"
              fillOpacity={0.85}
              fontSize={12}
              fontWeight={600}
            >
              {ui[PLATFORM_UI_KEYS[budget.id]]}
            </text>
            <rect
              x={trackX}
              y={4}
              width={maxTrackW}
              height={18}
              rx={5}
              fill="currentColor"
              fillOpacity={0.09}
            />
            <rect x={trackX} y={4} width={fillW} height={18} rx={5} fill={barColor} />
            <text
              x={trackX + maxTrackW + 10}
              y={18}
              textAnchor="start"
              fill={budget.fits ? 'currentColor' : '#dc2626'}
              fillOpacity={budget.fits ? 0.9 : 1}
              fontSize={11.5}
              fontWeight={600}
            >
              {statusText}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const isRtl = getLocale(lang).dir === 'rtl';
  const fileInputId = useId();

  const [settings, setSettings] = useState<GifSettings>(DEFAULT_SETTINGS);
  const [activePreset, setActivePreset] = useState<PresetId | null>('github-readme');
  const [source, setSource] = useState<SourceInfo | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [isEncoding, setIsEncoding] = useState(false);
  const [encodingStage, setEncodingStage] = useState<'idle' | 'capture' | 'quantize'>('idle');
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [gifBytes, setGifBytes] = useState<Uint8Array | null>(null);
  const [gifUrl, setGifUrl] = useState<string | null>(null);
  const [gifInspection, setGifInspection] = useState<GifInspection | null>(null);
  const [encodedSettingsKey, setEncodedSettingsKey] = useState<string | null>(null);

  const cancelStateRef = useRef<{ cancelled: boolean }>({ cancelled: false });
  const gifUrlRef = useRef<string | null>(null);
  const fileUrlRef = useRef<string | null>(null);

  const replaceGifUrl = useCallback((nextUrl: string | null) => {
    if (gifUrlRef.current) {
      URL.revokeObjectURL(gifUrlRef.current);
    }
    gifUrlRef.current = nextUrl;
    setGifUrl(nextUrl);
  }, []);

  const replaceFileUrl = useCallback((nextUrl: string | null) => {
    if (fileUrlRef.current) {
      URL.revokeObjectURL(fileUrlRef.current);
    }
    fileUrlRef.current = nextUrl;
  }, []);

  useEffect(() => {
    return () => {
      cancelStateRef.current.cancelled = true;
      if (gifUrlRef.current) URL.revokeObjectURL(gifUrlRef.current);
      if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
    };
  }, []);

  const srcW = source?.width ?? DEMO_WIDTH;
  const srcH = source?.height ?? DEMO_HEIGHT;
  const maxDuration = source?.durationSec ?? DEMO_DURATION_SEC;

  const settingsErrors = useMemo(() => validateGifSettings(settings), [settings]);
  const hasSettingsErrors = settingsErrors.length > 0;

  const estimate = useMemo(
    () => estimateGifOutput({ sourceWidth: srcW, sourceHeight: srcH, settings }),
    [srcW, srcH, settings],
  );

  const activeBudgets = useMemo(
    () => (gifBytes ? evaluatePlatformBudgets(gifBytes.byteLength) : estimate.budgets),
    [gifBytes, estimate.budgets],
  );

  const settingsKey = useMemo(() => JSON.stringify(settings), [settings]);
  const isDirty = Boolean(gifBytes && encodedSettingsKey && encodedSettingsKey !== settingsKey);

  const outputFilename = useMemo(
    () => buildOutputFilename(source?.name ?? 'animated-clip.mp4', activePreset ?? undefined),
    [source?.name, activePreset],
  );

  const ffmpegCommand = useMemo(
    () => buildFfmpegCommand(settings, source?.name ?? 'input.mp4', outputFilename),
    [settings, source?.name, outputFilename],
  );

  const applyPreset = useCallback((preset: GifPreset) => {
    setActivePreset(preset.id);
    setSettings((prev) => ({
      ...prev,
      width: preset.width,
      fps: preset.fps,
      paletteSize: preset.paletteSize,
      dither: preset.dither,
      loopMode: preset.loopMode,
      speed: preset.speed,
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<GifSettings>) => {
    setActivePreset(null);
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const runEncodeFromSource = useCallback(
    async (targetSource: SourceInfo, runSettings: GifSettings, fromDemoClick = false) => {
      const validation = validateGifSettings(runSettings);
      if (validation.length > 0) {
        setErrorMsg(ui[ERROR_UI_KEYS[validation[0]]]);
        return;
      }

      const cancelState = { cancelled: false };
      cancelStateRef.current = cancelState;
      setIsEncoding(true);
      setEncodingStage('capture');
      setProgress(0);
      setErrorMsg('');
      setStatusMsg('');

      try {
        const dims = computeScaledDimensions(targetSource.width, targetSource.height, runSettings.width);
        const timestamps = computeSampleTimestamps(
          runSettings.startSec,
          runSettings.endSec,
          runSettings.fps,
          BOUNDS.maxFrames,
        );

        const canvas = document.createElement('canvas');
        canvas.width = dims.width;
        canvas.height = dims.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          throw new Error('canvas-unavailable');
        }

        const frames: GifFrameInput[] = [];

        if (targetSource.kind === 'demo') {
          const clipSpan = Math.max(BOUNDS.minDurationSec, runSettings.endSec - runSettings.startSec);
          for (let i = 0; i < timestamps.length; i += 1) {
            if (cancelState.cancelled) break;
            const relTime = Math.max(0, timestamps[i] - runSettings.startSec);
            renderDemoFrame(ctx, dims.width, dims.height, relTime, clipSpan, i, timestamps.length);
            const imgData = ctx.getImageData(0, 0, dims.width, dims.height);
            frames.push({ rgba: imgData.data, width: dims.width, height: dims.height });
            setProgress(((i + 1) / timestamps.length) * 0.45);
            if (i % 2 === 1) await yieldToPaint();
          }
        } else {
          if (!targetSource.fileUrl) throw new Error('missing-video-url');
          const video = document.createElement('video');
          video.preload = 'auto';
          video.muted = true;
          video.playsInline = true;
          video.src = targetSource.fileUrl;

          await new Promise<void>((resolve, reject) => {
            const onReady = () => {
              video.removeEventListener('loadeddata', onReady);
              video.removeEventListener('error', onErr);
              resolve();
            };
            const onErr = () => {
              video.removeEventListener('loadeddata', onReady);
              video.removeEventListener('error', onErr);
              reject(new Error('video-load-failed'));
            };
            if (video.readyState >= 2) {
              resolve();
              return;
            }
            video.addEventListener('loadeddata', onReady, { once: true });
            video.addEventListener('error', onErr, { once: true });
          });

          try {
            for (let i = 0; i < timestamps.length; i += 1) {
              if (cancelState.cancelled) break;
              await seekVideo(video, timestamps[i]);
              ctx.drawImage(video, 0, 0, dims.width, dims.height);
              const imgData = ctx.getImageData(0, 0, dims.width, dims.height);
              frames.push({ rgba: imgData.data, width: dims.width, height: dims.height });
              setProgress(((i + 1) / timestamps.length) * 0.45);
              await yieldToPaint();
            }
          } finally {
            video.pause();
            video.removeAttribute('src');
            video.load();
          }
        }

        if (cancelState.cancelled || frames.length === 0) {
          setStatusMsg(ui.encodingCancelled);
          return;
        }

        setEncodingStage('quantize');
        await yieldToPaint();

        const encoded = encodeAnimatedGif(frames, {
          width: dims.width,
          height: dims.height,
          fps: runSettings.fps,
          paletteSize: runSettings.paletteSize,
          dither: runSettings.dither,
          loopMode: runSettings.loopMode,
          speed: runSettings.speed,
          paletteMode: 'global',
          shouldCancel: () => cancelState.cancelled,
          onProgress: (fraction) => {
            setProgress(0.45 + fraction * 0.55);
          },
        });

        if (encoded.cancelled || cancelState.cancelled) {
          setStatusMsg(ui.encodingCancelled);
          return;
        }

        const safeBytes = new Uint8Array(encoded.bytes);
        const inspection = inspectGifBytes(safeBytes);
        const blob = new Blob([safeBytes], { type: 'image/gif' });
        const nextUrl = URL.createObjectURL(blob);

        replaceGifUrl(nextUrl);
        setGifBytes(safeBytes);
        setGifInspection(inspection);
        setEncodedSettingsKey(JSON.stringify(runSettings));
        setProgress(1);
        setStatusMsg(fromDemoClick ? ui.demoDone : ui.encodingDone);
      } catch {
        setErrorMsg(ui.errorEncode);
      } finally {
        setIsEncoding(false);
        setEncodingStage('idle');
      }
    },
    [replaceGifUrl, ui],
  );

  const handleFileSelect = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setErrorMsg('');
      setStatusMsg('');

      if (!isSupportedVideoFile(file.type, file.name)) {
        setErrorMsg(ui.errorUnsupported);
        return;
      }
      if (file.size > BOUNDS.maxFileBytes) {
        setErrorMsg(ui.errorTooLarge);
        return;
      }

      const fileUrl = URL.createObjectURL(file);
      try {
        const meta = await loadVideoMetadata(fileUrl);
        replaceFileUrl(fileUrl);
        const clippedEnd = Number(Math.min(meta.duration, BOUNDS.maxClipSec, 5).toFixed(1));
        const safeEnd = Math.max(BOUNDS.minDurationSec, Math.min(meta.duration, clippedEnd));
        const nextSource: SourceInfo = {
          kind: 'file',
          name: file.name,
          width: meta.width,
          height: meta.height,
          durationSec: meta.duration,
          fileUrl,
        };
        setSource(nextSource);
        setSettings((prev) => ({
          ...prev,
          startSec: 0,
          endSec: safeEnd,
        }));
        replaceGifUrl(null);
        setGifBytes(null);
        setGifInspection(null);
        setEncodedSettingsKey(null);
      } catch {
        URL.revokeObjectURL(fileUrl);
        setErrorMsg(ui.errorDecode);
      }
    },
    [replaceFileUrl, replaceGifUrl, ui],
  );

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      void handleFileSelect(e.dataTransfer.files[0]);
    },
    [handleFileSelect],
  );

  const handleLoadDemo = useCallback(async () => {
    if (isEncoding) return;
    replaceFileUrl(null);
    const demoSource: SourceInfo = {
      kind: 'demo',
      name: ui.sourceDemoName,
      width: DEMO_WIDTH,
      height: DEMO_HEIGHT,
      durationSec: DEMO_DURATION_SEC,
    };
    const demoSettings: GifSettings = {
      ...settings,
      startSec: 0,
      endSec: DEMO_DURATION_SEC,
    };
    setSource(demoSource);
    setSettings(demoSettings);
    await runEncodeFromSource(demoSource, demoSettings, true);
  }, [isEncoding, replaceFileUrl, runEncodeFromSource, settings, ui.sourceDemoName]);

  const handleClearSource = useCallback(() => {
    cancelStateRef.current.cancelled = true;
    replaceFileUrl(null);
    replaceGifUrl(null);
    setSource(null);
    setGifBytes(null);
    setGifInspection(null);
    setEncodedSettingsKey(null);
    setErrorMsg('');
    setStatusMsg('');
    setProgress(0);
    setSettings((prev) => ({ ...prev, startSec: 0, endSec: DEMO_DURATION_SEC }));
  }, [replaceFileUrl, replaceGifUrl]);

  const handleCancel = useCallback(() => {
    cancelStateRef.current.cancelled = true;
  }, []);

  const displayedSize = gifBytes ? gifBytes.byteLength : estimate.estimatedBytes;
  const displayedFrames = gifInspection ? gifInspection.frameCount : estimate.outputFrames;
  const displayedDelayCs = gifInspection?.frames[0]?.delayCs || estimate.delayCs;
  const displayedWidth = gifInspection ? gifInspection.width : estimate.width;
  const displayedHeight = gifInspection ? gifInspection.height : estimate.height;
  const displayedPalette = gifInspection?.globalColorTableSize || settings.paletteSize;
  const displayedDurationSec = (displayedFrames * displayedDelayCs) / 100;

  const loopValueLabel =
    settings.loopMode === 'once'
      ? ui.loopOnceValue
      : settings.loopMode === 'ping-pong'
        ? ui.loopPingPongValue
        : ui.loopForeverValue;

  const activeClipDuration = Math.max(0, settings.endSec - settings.startSec);

  return (
    <div className="stack" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Presets bar */}
      <section className="panel stack" aria-label={ui.presetsHeading}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconLayoutGrid size={18} aria-hidden />
            {ui.presetsHeading}
          </strong>
          <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <IconInfoCircle size={15} aria-hidden />
            {ui.privacyBadge}
          </span>
        </div>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {PRESETS.map((preset) => {
            const keys = PRESET_UI_KEYS[preset.id];
            const isSelected = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                className={isSelected ? 'btn primary' : 'btn'}
                aria-pressed={isSelected}
                onClick={() => applyPreset(preset)}
                style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.1rem', paddingBlock: '0.5rem' }}
              >
                <span>{ui[keys.label]}</span>
                <span style={{ fontSize: '0.75rem', opacity: isSelected ? 0.9 : 0.72, fontVariantNumeric: 'tabular-nums' }}>
                  {ui[keys.hint]}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="split">
        {/* Left column: Input + Trim & Encoder controls */}
        <div className="stack">
          {/* Step 1: Source dropzone */}
          <section className="panel stack">
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconUpload size={19} aria-hidden />
              {ui.uploadHeading}
            </h2>

            <div
              role="region"
              aria-label={ui.dropzonePrompt}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              style={{
                border: isDragging ? '2px dashed var(--accent, #2563eb)' : '2px dashed var(--line, #cbd5e1)',
                borderRadius: '0.75rem',
                padding: '1.1rem',
                textAlign: 'center',
                background: isDragging ? 'rgba(37, 99, 235, 0.06)' : 'transparent',
                transition: 'border-color 0.15s, background 0.15s',
              }}
            >
              <div className="stack" style={{ alignItems: 'center', gap: '0.55rem' }}>
                <p style={{ margin: 0, fontWeight: 600 }}>{ui.dropzonePrompt}</p>
                <p className="meta" style={{ margin: 0 }}>
                  {ui.dropzoneHint}
                </p>
                <div className="actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
                  <input
                    id={fileInputId}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/x-m4v,.mp4,.webm,.mov,.m4v"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const picked = e.target.files?.[0];
                      e.target.value = '';
                      void handleFileSelect(picked);
                    }}
                  />
                  <label htmlFor={fileInputId} className="btn" style={{ cursor: 'pointer' }}>
                    <IconUpload size={17} aria-hidden />
                    {ui.chooseVideoBtn}
                  </label>
                  <button
                    type="button"
                    className="btn primary"
                    disabled={isEncoding}
                    onClick={() => void handleLoadDemo()}
                  >
                    <IconSparkles size={17} aria-hidden />
                    {isEncoding && source?.kind === 'demo' ? ui.loadingDemoLabel : ui.loadDemoBtn}
                  </button>
                </div>
              </div>
            </div>

            {source && (
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                <div className="meta" style={{ minWidth: 0, wordBreak: 'break-word' }}>
                  <strong>{ui.sourceMetaClip}:</strong> {source.name} ·{' '}
                  <strong>{ui.sourceMetaSize}:</strong>{' '}
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatInt(lang, source.width)}×{formatInt(lang, source.height)} ({formatSec(lang, source.durationSec)} {ui.unitSec})
                  </span>{' '}
                  · <strong>{ui.sourceMetaTrim}:</strong>{' '}
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatSec(lang, activeClipDuration)} {ui.unitSec}
                  </span>
                  {source.kind === 'demo' && ` · ${ui.sourceMetaDemoHint}`}
                </div>
                <button type="button" className="btn" onClick={handleClearSource}>
                  <IconTrash size={16} aria-hidden />
                  {ui.removeVideoBtn}
                </button>
              </div>
            )}
          </section>

          {/* Step 2: Trim & Encoding controls */}
          <section className="panel stack">
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAdjustments size={19} aria-hidden />
              {ui.controlsHeading}
            </h2>

            <div className="pair">
              <Range
                label={ui.trimStartLabel}
                value={Number(settings.startSec.toFixed(1))}
                min={0}
                max={Number(Math.max(0, maxDuration - BOUNDS.minDurationSec).toFixed(1))}
                step={0.1}
                unit={` ${ui.unitSec}`}
                onChange={(val) => {
                  const nextEnd = Math.max(val + BOUNDS.minDurationSec, settings.endSec);
                  updateSettings({
                    startSec: val,
                    endSec: Math.min(maxDuration, Number(nextEnd.toFixed(1))),
                  });
                }}
              />
              <Range
                label={ui.trimEndLabel}
                value={Number(settings.endSec.toFixed(1))}
                min={Number(Math.min(maxDuration, BOUNDS.minDurationSec).toFixed(1))}
                max={Number(Math.max(BOUNDS.minDurationSec, Math.min(maxDuration, BOUNDS.maxClipSec)).toFixed(1))}
                step={0.1}
                unit={` ${ui.unitSec}`}
                onChange={(val) => {
                  const nextStart = Math.min(settings.startSec, Math.max(0, val - BOUNDS.minDurationSec));
                  updateSettings({
                    startSec: Number(nextStart.toFixed(1)),
                    endSec: val,
                  });
                }}
              />
            </div>

            <div className="pair">
              <Range
                label={ui.widthLabel}
                value={settings.width}
                min={BOUNDS.minWidth}
                max={BOUNDS.maxWidth}
                step={BOUNDS.widthStep}
                unit={` ${ui.unitPx}`}
                onChange={(width) => updateSettings({ width })}
              />
              <Range
                label={ui.fpsLabel}
                value={settings.fps}
                min={BOUNDS.minFps}
                max={BOUNDS.maxFps}
                step={1}
                unit={` ${ui.unitFps}`}
                onChange={(fps) => updateSettings({ fps })}
              />
            </div>

            {/* Palette size */}
            <div className="stack" style={{ gap: '0.35rem' }}>
              <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{ui.paletteLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                {PALETTE_SIZES.map((size: PaletteSize) => (
                  <button
                    key={size}
                    type="button"
                    className={settings.paletteSize === size ? 'btn primary' : 'btn'}
                    aria-pressed={settings.paletteSize === size}
                    onClick={() => updateSettings({ paletteSize: size })}
                  >
                    {formatInt(lang, size)} {ui.unitColors}
                  </button>
                ))}
              </div>
            </div>

            {/* Dither mode */}
            <div className="stack" style={{ gap: '0.35rem' }}>
              <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{ui.ditherLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                {DITHER_MODES.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={settings.dither === mode ? 'btn primary' : 'btn'}
                    aria-pressed={settings.dither === mode}
                    onClick={() => updateSettings({ dither: mode })}
                  >
                    {ui[DITHER_UI_KEYS[mode]]}
                  </button>
                ))}
              </div>
            </div>

            {/* Loop mode */}
            <div className="stack" style={{ gap: '0.35rem' }}>
              <span style={{ fontWeight: 600, fontSize: '0.9rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <IconRefresh size={16} aria-hidden />
                {ui.loopLabel}
              </span>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                {LOOP_MODES.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={settings.loopMode === mode ? 'btn primary' : 'btn'}
                    aria-pressed={settings.loopMode === mode}
                    onClick={() => updateSettings({ loopMode: mode })}
                  >
                    {ui[LOOP_UI_KEYS[mode]]}
                  </button>
                ))}
              </div>
            </div>

            {/* Speed multiplier */}
            <div className="stack" style={{ gap: '0.35rem' }}>
              <span style={{ fontWeight: 600, fontSize: '0.9rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <IconClock size={16} aria-hidden />
                {ui.speedLabel}
              </span>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                {SPEED_OPTIONS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    className={settings.speed === spd ? 'btn primary' : 'btn'}
                    aria-pressed={settings.speed === spd}
                    onClick={() => updateSettings({ speed: spd })}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatNumber(lang, spd, { maximumFractionDigits: 2 })}
                    {ui.unitTimes}
                  </button>
                ))}
              </div>
            </div>

            {hasSettingsErrors && (
              <div role="alert" className="panel" style={{ borderColor: '#dc2626', color: '#b91c1c' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}>
                  <IconAlertTriangle size={17} aria-hidden />
                  {ui[ERROR_UI_KEYS[settingsErrors[0]]]}
                </div>
              </div>
            )}

            {errorMsg && (
              <div role="alert" className="panel" style={{ borderColor: '#dc2626', color: '#b91c1c' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}>
                  <IconAlertTriangle size={17} aria-hidden />
                  {errorMsg}
                </div>
              </div>
            )}

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                disabled={isEncoding || hasSettingsErrors}
                onClick={() => {
                  if (source) {
                    void runEncodeFromSource(source, settings, false);
                  } else {
                    void handleLoadDemo();
                  }
                }}
              >
                <IconPlayerPlay size={18} aria-hidden />
                {gifBytes && isDirty ? ui.reencodeBtn : ui.encodeBtn}
              </button>

              {isEncoding && (
                <button type="button" className="btn" onClick={handleCancel}>
                  <IconScissors size={17} aria-hidden />
                  {ui.cancelBtn}
                </button>
              )}
            </div>

            {isEncoding && (
              <div className="stack" style={{ gap: '0.35rem' }}>
                <div className="row meta">
                  <span>
                    {encodingStage === 'capture' ? ui.encodingStageCapture : ui.encodingStageQuantize}
                  </span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatPercent(lang, progress)}
                  </strong>
                </div>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress * 100)}
                  style={{
                    width: '100%',
                    height: '8px',
                    borderRadius: '999px',
                    background: 'rgba(100, 116, 139, 0.2)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.round(progress * 100)}%`,
                      height: '100%',
                      background: 'var(--accent, #2563eb)',
                      transition: 'width 0.1s linear',
                    }}
                  />
                </div>
              </div>
            )}

            {statusMsg && !isEncoding && (
              <div
                aria-live="polite"
                className="meta"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#0f766e', fontWeight: 600 }}
              >
                <IconCircleCheck size={17} aria-hidden />
                {statusMsg}
              </div>
            )}
          </section>
        </div>

        {/* Right column: Live preview, Stats, Budget Chart, Inspector, FFmpeg */}
        <div className="stack">
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconPhoto size={19} aria-hidden />
                {ui.previewHeading}
              </h2>
              <span
                className="meta"
                style={{
                  fontWeight: 600,
                  padding: '0.15rem 0.55rem',
                  borderRadius: '999px',
                  background: gifBytes ? 'rgba(15, 118, 110, 0.12)' : 'rgba(100, 116, 139, 0.14)',
                  color: gifBytes ? '#0f766e' : 'inherit',
                }}
              >
                {gifBytes ? ui.badgeActual : ui.badgeEstimate}
              </span>
            </div>

            {gifUrl ? (
              <div
                style={{
                  borderRadius: '0.75rem',
                  overflow: 'hidden',
                  border: '1px solid var(--line, #cbd5e1)',
                  background: '#0f172a',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0.5rem',
                }}
              >
                <img
                  src={gifUrl}
                  alt={ui.previewAlt}
                  style={{ maxWidth: '100%', height: 'auto', display: 'block', borderRadius: '0.4rem' }}
                />
              </div>
            ) : (
              <div
                style={{
                  border: '1px dashed var(--line, #cbd5e1)',
                  borderRadius: '0.75rem',
                  padding: '1.6rem 1rem',
                  textAlign: 'center',
                }}
              >
                <p style={{ margin: 0, fontWeight: 600 }}>{ui.previewEmptyTitle}</p>
                <p className="meta" style={{ margin: '0.35rem 0 0' }}>
                  {ui.previewEmptyHint}
                </p>
              </div>
            )}

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                disabled={!gifBytes}
                onClick={() => {
                  if (gifBytes) triggerGifDownload(gifBytes, outputFilename);
                }}
              >
                <IconDownload size={18} aria-hidden />
                {ui.downloadGifBtn}
              </button>
              {gifBytes && (
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {outputFilename}
                </span>
              )}
            </div>

            {/* Key stats grid */}
            <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))' }}>
              <div className="stat">
                <span>{gifBytes ? ui.statFileSize : ui.statEstSize}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatBytes(lang, displayedSize)}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statDimensions}</span>
                <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {displayedWidth}×{displayedHeight}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statFrames}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatInt(lang, displayedFrames)}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statDelay}</span>
                <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {displayedDelayCs} {ui.unitCs} ({displayedDelayCs * 10} {ui.unitMs})
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statPalette}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatInt(lang, displayedPalette)} {ui.unitColors}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statDuration}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatSec(lang, displayedDurationSec)} {ui.unitSec} · {loopValueLabel}
                </strong>
              </div>
            </div>
          </section>

          {/* Upload limit comparison SVG */}
          <section className="panel stack">
            <h2 style={{ margin: 0, fontSize: '1rem' }}>{ui.budgetHeading}</h2>
            <PlatformBudgetSvg lang={lang} budgets={activeBudgets} ui={ui} />
          </section>

          {/* Binary GIF89a inspector */}
          {gifInspection && (
            <section className="panel stack">
              <h2 style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconCheck size={18} aria-hidden />
                {ui.inspectorHeading}
              </h2>
              <div className="table-scroll">
                <table>
                  <tbody>
                    <tr>
                      <th>{ui.inspectorSignature}</th>
                      <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        <code className="output">{gifInspection.signature}</code>
                      </td>
                    </tr>
                    <tr>
                      <th>{ui.inspectorGct}</th>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatInt(lang, gifInspection.globalColorTableSize)} {ui.unitColors}
                      </td>
                    </tr>
                    <tr>
                      <th>{ui.inspectorNetscape}</th>
                      <td>
                        {gifInspection.hasNetscapeLoop
                          ? `${ui.inspectorYes} (${gifInspection.loopCount === 0 ? ui.loopForeverValue : gifInspection.loopCount})`
                          : ui.inspectorNo}
                      </td>
                    </tr>
                    <tr>
                      <th>{ui.inspectorDelay}</th>
                      <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {gifInspection.frames[0]?.delayCs ?? 0} {ui.unitCs}
                      </td>
                    </tr>
                    <tr>
                      <th>{ui.inspectorTrailer}</th>
                      <td>{gifInspection.hasTrailer ? ui.inspectorValid : ui.inspectorMissing}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* FFmpeg reference command */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconTerminal2 size={18} aria-hidden />
                {ui.ffmpegHeading}
              </h2>
              <Copy text={ffmpegCommand} common={common}>
                {ui.copyFfmpegBtn}
              </Copy>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.ffmpegHint}
            </p>
            <pre className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all', margin: 0 }}>
              <code>{ffmpegCommand}</code>
            </pre>
          </section>
        </div>
      </div>
    </div>
  );
}
