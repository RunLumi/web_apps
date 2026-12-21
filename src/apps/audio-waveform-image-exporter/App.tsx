import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type PointerEvent } from 'react';
import {
  IconAdjustments,
  IconCode,
  IconDownload,
  IconHeadphones,
  IconMusic,
  IconPalette,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconSparkles,
  IconTypography,
  IconUpload,
  IconWaveSine,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ASPECT_PRESETS,
  DEMO_TRACKS,
  MAX_AMPLITUDE_SCALE,
  MAX_BAR_GAP,
  MAX_BAR_WIDTH,
  MAX_CORNER_RADIUS,
  MAX_FILE_BYTES,
  MAX_PLAYHEAD_PCT,
  MIN_AMPLITUDE_SCALE,
  MIN_BAR_GAP,
  MIN_BAR_WIDTH,
  MIN_CORNER_RADIUS,
  MIN_PLAYHEAD_PCT,
  PALETTE_PRESETS,
  SOURCE_BUCKET_COUNT,
  WAVEFORM_STYLES,
  aggregateBuckets,
  buildDemoWaveform,
  buildWaveformSvg,
  clamp,
  computeAudioStats,
  computeBarRects,
  computeBucketCount,
  computeEnvelopeGeometry,
  computePlotArea,
  computeRadialSegments,
  computeRulerTicks,
  createDefaultConfig,
  formatTimecode,
  getAspectPreset,
  getPalettePreset,
  mixChannelsToMono,
  resampleBuckets,
  validateWaveformConfig,
  type AspectPresetId,
  type AudioStats,
  type DecodedWaveformData,
  type DemoTrackId,
  type PaletteId,
  type ValidationErrorCode,
  type WaveformBucket,
  type WaveformConfig,
  type WaveformStyle,
} from './waveform';

type AudioWindow = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

type SourceState =
  | { kind: 'demo'; trackId: DemoTrackId }
  | { kind: 'file'; fileName: string; fileBytes: number };

const STYLE_NAME_KEY: Record<WaveformStyle, string> = {
  bars: 'styleBarsName',
  mirror: 'styleMirrorName',
  line: 'styleLineName',
  radial: 'styleRadialName',
  layered: 'styleLayeredName',
};

const STYLE_DESC_KEY: Record<WaveformStyle, string> = {
  bars: 'styleBarsDesc',
  mirror: 'styleMirrorDesc',
  line: 'styleLineDesc',
  radial: 'styleRadialDesc',
  layered: 'styleLayeredDesc',
};

const ASPECT_LABEL_KEY: Record<AspectPresetId, string> = {
  '16:9': 'aspect169',
  og: 'aspectOg',
  '1:1': 'aspect11',
  '9:16': 'aspect916',
  banner: 'aspectBanner',
};

const PALETTE_LABEL_KEY: Record<PaletteId, string> = {
  'studio-dark': 'paletteStudioDark',
  'editorial-paper': 'paletteEditorialPaper',
  'ocean-mist': 'paletteOceanMist',
  'sunset-tape': 'paletteSunsetTape',
  'emerald-console': 'paletteEmeraldConsole',
  'obsidian-gold': 'paletteObsidianGold',
  'slate-mono': 'paletteSlateMono',
  'indigo-neon': 'paletteIndigoNeon',
};

const DEMO_NAME_KEY: Record<DemoTrackId, string> = {
  'podcast-intro': 'demoPodcastName',
  'ambient-swell': 'demoAmbientName',
  'beat-drop': 'demoBeatName',
};

const DEMO_SUB_KEY: Record<DemoTrackId, string> = {
  'podcast-intro': 'demoPodcastSub',
  'ambient-swell': 'demoAmbientSub',
  'beat-drop': 'demoBeatSub',
};

function fmtFixed(lang: AppProps['lang'], value: number, digits = 2): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function validationMessage(code: ValidationErrorCode, ui: Record<string, string>): string {
  if (code === 'invalid_bar_width') return ui.invalidBarWidthError;
  if (code === 'invalid_bar_gap') return ui.invalidBarGapError;
  if (code === 'invalid_corner_radius') return ui.invalidCornerRadiusError;
  if (code === 'invalid_amplitude_scale') return ui.invalidAmplitudeError;
  if (code === 'invalid_playhead') return ui.invalidPlayheadError;
  return ui.invalidSamplesError;
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function renderWaveformToCanvas(
  ctx: CanvasRenderingContext2D,
  buckets: readonly WaveformBucket[],
  stats: AudioStats,
  config: WaveformConfig,
  scaleFactor: number,
): void {
  const aspect = getAspectPreset(config.aspectId);
  const palette = getPalettePreset(config.paletteId);
  const plot = computePlotArea(aspect, config);
  const W = aspect.width;
  const H = aspect.height;
  const splitX = plot.x + (clamp(config.playheadPct, 0, 100) / 100) * plot.width;
  const fontFamily = "system-ui, -apple-system, 'Segoe UI', sans-serif";

  ctx.save();
  ctx.setTransform(scaleFactor, 0, 0, scaleFactor, 0, 0);
  ctx.clearRect(0, 0, W, H);

  if (!config.transparentBg) {
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, palette.bgStart);
    bgGrad.addColorStop(1, palette.bgEnd);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    traceRoundedRect(ctx, 16, 16, W - 32, H - 32, 20);
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  let playedStyle: string | CanvasGradient = palette.playedStart;
  if (config.gradientEnabled) {
    const grad = ctx.createLinearGradient(plot.x, plot.centerY, plot.x + plot.width, plot.centerY);
    grad.addColorStop(0, palette.playedStart);
    grad.addColorStop(1, palette.playedEnd);
    playedStyle = grad;
  }

  if (config.showOverlayText) {
    const titleSize = Math.round(clamp(Math.min(W, H) * 0.052, 24, 52));
    const subSize = Math.round(titleSize * 0.5);
    const textY = aspect.paddingY + titleSize * 0.85;
    ctx.textBaseline = 'alphabetic';

    if (config.title.trim()) {
      ctx.fillStyle = palette.text;
      ctx.font = `700 ${titleSize}px ${fontFamily}`;
      ctx.textAlign = 'left';
      ctx.fillText(config.title.trim(), plot.x, textY);
    }
    if (config.subtitle.trim()) {
      ctx.fillStyle = palette.mutedText;
      ctx.font = `500 ${subSize}px ${fontFamily}`;
      ctx.textAlign = 'left';
      ctx.fillText(config.subtitle.trim(), plot.x, textY + subSize * 1.45);
    }
    ctx.fillStyle = palette.accent;
    ctx.font = `600 ${Math.round(titleSize * 0.55)}px ${fontFamily}`;
    ctx.textAlign = 'right';
    ctx.fillText(formatTimecode(stats.durationSec), plot.x + plot.width, textY);
  }

  if (config.style === 'bars' || config.style === 'layered') {
    const rects = computeBarRects(buckets, plot, config);
    ctx.beginPath();
    ctx.moveTo(plot.x, plot.centerY);
    ctx.lineTo(plot.x + plot.width, plot.centerY);
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    for (const r of rects) {
      traceRoundedRect(ctx, r.x, r.y, r.width, r.height, r.rx);
      ctx.fillStyle = r.isPlayed ? playedStyle : palette.unplayed;
      ctx.fill();

      if (config.style === 'layered') {
        traceRoundedRect(ctx, r.x, r.rmsY, r.width, r.rmsHeight, Math.min(r.rx, r.rmsHeight / 2));
        ctx.fillStyle = palette.rmsOverlay;
        ctx.fill();
      }
    }
  } else if (config.style === 'mirror') {
    const env = computeEnvelopeGeometry(buckets, plot, config);
    const drawArea = (upper: readonly { x: number; y: number }[], lower: readonly { x: number; y: number }[]) => {
      if (upper.length === 0) return;
      ctx.beginPath();
      ctx.moveTo(upper[0].x, upper[0].y);
      for (let i = 1; i < upper.length; i++) ctx.lineTo(upper[i].x, upper[i].y);
      for (let i = lower.length - 1; i >= 0; i--) ctx.lineTo(lower[i].x, lower[i].y);
      ctx.closePath();
    };

    ctx.save();
    ctx.beginPath();
    ctx.rect(splitX, 0, Math.max(0, plot.x + plot.width - splitX), H);
    ctx.clip();
    drawArea(env.upperPoints, env.lowerPoints);
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = palette.unplayed;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(plot.x, 0, Math.max(0, splitX - plot.x), H);
    ctx.clip();
    drawArea(env.upperPoints, env.lowerPoints);
    ctx.fillStyle = playedStyle;
    ctx.fill();
    drawArea(env.rmsUpperPoints, env.rmsLowerPoints);
    ctx.fillStyle = palette.rmsOverlay;
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(plot.x, plot.centerY);
    ctx.lineTo(plot.x + plot.width, plot.centerY);
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else if (config.style === 'line') {
    const env = computeEnvelopeGeometry(buckets, plot, config);
    const strokeW = clamp(config.barWidth * 0.45, 1.5, 6);
    ctx.beginPath();
    ctx.moveTo(plot.x, plot.centerY);
    ctx.lineTo(plot.x + plot.width, plot.centerY);
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    const strokeWave = () => {
      if (env.linePoints.length === 0) return;
      ctx.beginPath();
      ctx.moveTo(env.linePoints[0].x, env.linePoints[0].y);
      for (let i = 1; i < env.linePoints.length; i++) {
        ctx.lineTo(env.linePoints[i].x, env.linePoints[i].y);
      }
      ctx.lineWidth = strokeW;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    };

    ctx.save();
    ctx.beginPath();
    ctx.rect(splitX, 0, Math.max(0, plot.x + plot.width - splitX), H);
    ctx.clip();
    ctx.strokeStyle = palette.unplayed;
    strokeWave();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(plot.x, 0, Math.max(0, splitX - plot.x), H);
    ctx.clip();
    ctx.strokeStyle = playedStyle;
    strokeWave();
    ctx.restore();
  } else {
    const segments = computeRadialSegments(buckets, plot, config);
    const cx = plot.x + plot.width / 2;
    const cy = plot.y + plot.height / 2;
    const innerR = Math.min(plot.width, plot.height) * 0.48 * 0.42;
    const strokeW = clamp(config.barWidth * 0.85, 2, 10);

    ctx.beginPath();
    ctx.arc(cx, cy, innerR * 0.92, 0, Math.PI * 2);
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.lineWidth = strokeW;
    ctx.lineCap = 'round';
    for (const s of segments) {
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.strokeStyle = s.isPlayed ? playedStyle : palette.unplayed;
      ctx.stroke();
    }

    const elapsedLabel = formatTimecode(stats.durationSec * (clamp(config.playheadPct, 0, 100) / 100));
    const centerSize = Math.round(clamp(innerR * 0.38, 18, 42));
    ctx.fillStyle = palette.text;
    ctx.font = `700 ${centerSize}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(elapsedLabel, cx, cy + centerSize * 0.32);
  }

  if (config.showPlayheadLine && config.style !== 'radial') {
    const markerTop = plot.y - 10;
    const markerBottom = plot.y + plot.height + 10;
    ctx.beginPath();
    ctx.moveTo(splitX, markerTop);
    ctx.lineTo(splitX, markerBottom);
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(splitX, markerTop, 5, 0, Math.PI * 2);
    ctx.fillStyle = palette.accent;
    ctx.fill();
  }

  if (config.showRuler && config.style !== 'radial') {
    const ticks = computeRulerTicks(stats.durationSec, plot, aspect.id === '9:16' ? 4 : 6);
    const rulerY = plot.y + plot.height + 18;
    const labelSize = Math.round(clamp(Math.min(W, H) * 0.02, 12, 18));

    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.moveTo(plot.x, rulerY);
    ctx.lineTo(plot.x + plot.width, rulerY);
    ctx.strokeStyle = palette.ruler;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    ctx.font = `400 ${labelSize}px ${fontFamily}`;
    ctx.textBaseline = 'alphabetic';
    for (let i = 0; i < ticks.length; i++) {
      const tick = ticks[i];
      ctx.beginPath();
      ctx.moveTo(tick.x, rulerY - 4);
      ctx.lineTo(tick.x, rulerY + 5);
      ctx.strokeStyle = palette.ruler;
      ctx.lineWidth = tick.isMajor ? 1.5 : 1;
      ctx.stroke();

      ctx.fillStyle = palette.mutedText;
      ctx.textAlign = i === 0 ? 'left' : i === ticks.length - 1 ? 'right' : 'center';
      ctx.fillText(tick.label, tick.x, rulerY + labelSize + 8);
    }
  }

  ctx.restore();
}

function slugifyFileName(value: string): string {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'waveform';
}

export default function App({ lang, ui, common }: AppProps) {
  const textDir = getLocale(lang).dir;
  const [source, setSource] = useState<SourceState>({ kind: 'demo', trackId: 'podcast-intro' });
  const [waveformData, setWaveformData] = useState<DecodedWaveformData>(() =>
    buildDemoWaveform('podcast-intro'),
  );
  const [config, setConfig] = useState<WaveformConfig>(() =>
    createDefaultConfig(ui.defaultTrackTitle, ui.defaultTrackSubtitle),
  );
  const [isDecoding, setIsDecoding] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isScrubbingRef = useRef<boolean>(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const decodedBufferRef = useRef<AudioBuffer | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const playStartWallRef = useRef<number>(0);
  const playStartPctRef = useRef<number>(0);

  const validation = useMemo(() => validateWaveformConfig(config), [config]);
  const aspect = useMemo(() => getAspectPreset(config.aspectId), [config.aspectId]);
  const plot = useMemo(() => computePlotArea(aspect, config), [aspect, config]);

  const bucketCount = useMemo(
    () => computeBucketCount(plot.width, config.barWidth, config.barGap, config.style),
    [config.barGap, config.barWidth, config.style, plot.width],
  );

  const renderedBuckets = useMemo(
    () => resampleBuckets(waveformData.sourceBuckets, bucketCount, config.normalize),
    [bucketCount, config.normalize, waveformData.sourceBuckets],
  );

  const svgMarkup = useMemo(
    () => buildWaveformSvg(renderedBuckets, waveformData.stats, config),
    [config, renderedBuckets, waveformData.stats],
  );

  const stopPlayback = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.onended = null;
        sourceNodeRef.current.stop();
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore already-stopped node errors
      }
      sourceNodeRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      stopPlayback();
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      if (ctx && ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
    };
  }, [stopPlayback]);

  // Draw crisp canvas whenever visual inputs change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const previewScale = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(aspect.width * previewScale);
    const targetH = Math.round(aspect.height * previewScale);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    renderWaveformToCanvas(ctx, renderedBuckets, waveformData.stats, config, previewScale);
  }, [aspect.height, aspect.width, config, renderedBuckets, waveformData.stats]);

  const ensureAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      return audioCtxRef.current;
    }
    const audioWin = window as AudioWindow;
    const Ctor = audioWin.AudioContext ?? audioWin.webkitAudioContext;
    if (!Ctor) return null;
    try {
      const ctx = new Ctor();
      audioCtxRef.current = ctx;
      return ctx;
    } catch {
      return null;
    }
  }, []);

  const startPlayback = useCallback(() => {
    stopPlayback();
    setErrorMsg('');

    const startPct = config.playheadPct >= 99.5 ? 0 : config.playheadPct;
    playStartPctRef.current = startPct;
    if (startPct !== config.playheadPct) {
      setConfig((prev) => ({ ...prev, playheadPct: startPct }));
    }

    const buffer = decodedBufferRef.current;
    if (source.kind === 'file' && buffer) {
      const ctx = ensureAudioContext();
      if (ctx) {
        try {
          if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
          }
          const node = ctx.createBufferSource();
          node.buffer = buffer;
          node.connect(ctx.destination);
          const offsetSec = (startPct / 100) * buffer.duration;
          const startedAt = ctx.currentTime;
          node.onended = () => {
            if (sourceNodeRef.current === node) {
              stopPlayback();
            }
          };
          sourceNodeRef.current = node;
          node.start(0, offsetSec);
          setIsPlaying(true);

          const tickAudio = () => {
            if (!sourceNodeRef.current) return;
            const elapsed = ctx.currentTime - startedAt;
            const pct = clamp(((offsetSec + elapsed) / Math.max(0.01, buffer.duration)) * 100, 0, 100);
            setConfig((prev) => ({ ...prev, playheadPct: Number(pct.toFixed(1)) }));
            if (pct >= 100) {
              stopPlayback();
              return;
            }
            rafRef.current = window.requestAnimationFrame(tickAudio);
          };
          rafRef.current = window.requestAnimationFrame(tickAudio);
          return;
        } catch {
          // Fall through to silent sweep if playback node fails
        }
      }
    }

    // Silent visual sweep for procedural demo tracks
    const sweepDurationMs = 18000;
    playStartWallRef.current = performance.now();
    setIsPlaying(true);

    const tickSweep = () => {
      const elapsedMs = performance.now() - playStartWallRef.current;
      const pct = clamp(playStartPctRef.current + (elapsedMs / sweepDurationMs) * 100, 0, 100);
      setConfig((prev) => ({ ...prev, playheadPct: Number(pct.toFixed(1)) }));
      if (pct >= 100) {
        stopPlayback();
        return;
      }
      rafRef.current = window.requestAnimationFrame(tickSweep);
    };
    rafRef.current = window.requestAnimationFrame(tickSweep);
  }, [config.playheadPct, ensureAudioContext, source.kind, stopPlayback]);

  const handleLoadDemo = (trackId: DemoTrackId) => {
    stopPlayback();
    decodedBufferRef.current = null;
    setErrorMsg('');
    setStatusMsg('');
    setSource({ kind: 'demo', trackId });
    setWaveformData(buildDemoWaveform(trackId));
    setConfig((prev) => ({
      ...prev,
      title: ui[DEMO_NAME_KEY[trackId]],
      subtitle: ui[DEMO_SUB_KEY[trackId]],
      playheadPct: trackId === 'podcast-intro' ? 42 : trackId === 'beat-drop' ? 48 : 36,
    }));
  };

  const decodeAudioFile = useCallback(
    async (file: File) => {
      stopPlayback();
      setErrorMsg('');
      setStatusMsg('');

      if (file.size > MAX_FILE_BYTES) {
        setErrorMsg(ui.fileTooLargeError);
        return;
      }

      const ctx = ensureAudioContext();
      if (!ctx) {
        setErrorMsg(ui.audioUnsupportedError);
        return;
      }

      setIsDecoding(true);
      try {
        const arrayBuffer = await file.arrayBuffer();
        const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
        const channels: Float32Array[] = [];
        for (let c = 0; c < audioBuffer.numberOfChannels; c++) {
          channels.push(audioBuffer.getChannelData(c));
        }
        const mono = mixChannelsToMono(channels);
        const stats = computeAudioStats(mono, audioBuffer.sampleRate, audioBuffer.numberOfChannels);
        const sourceBuckets = aggregateBuckets(mono, SOURCE_BUCKET_COUNT, false);
        decodedBufferRef.current = audioBuffer;

        const cleanTitle = file.name.replace(/\.[^.]+$/, '');
        setSource({ kind: 'file', fileName: file.name, fileBytes: file.size });
        setWaveformData({ sourceBuckets, stats });
        setConfig((prev) => ({
          ...prev,
          title: cleanTitle || prev.title,
          subtitle: `${formatTimecode(stats.durationSec)} · ${fmtFixed(lang, stats.sampleRate / 1000, 1)} ${ui.unitKhz}`,
          playheadPct: 35,
        }));
      } catch {
        setErrorMsg(ui.decodeError);
      } finally {
        setIsDecoding(false);
      }
    },
    [ensureAudioContext, lang, stopPlayback, ui],
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void decodeAudioFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void decodeAudioFile(file);
    }
  };

  const updatePlayheadFromPointer = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const normX = ((clientX - rect.left) / rect.width) * aspect.width;
    const pct = clamp(((normX - plot.x) / Math.max(1, plot.width)) * 100, 0, 100);
    setConfig((prev) => ({ ...prev, playheadPct: Math.round(pct) }));
  };

  const handleCanvasPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (isPlaying) stopPlayback();
    isScrubbingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updatePlayheadFromPointer(e.clientX);
  };

  const handleCanvasPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!isScrubbingRef.current) return;
    updatePlayheadFromPointer(e.clientX);
  };

  const handleCanvasPointerUp = () => {
    isScrubbingRef.current = false;
  };

  const exportBaseName = slugifyFileName(
    config.title || (source.kind === 'file' ? source.fileName : source.trackId),
  );

  const handleDownloadSvg = () => {
    const fileName = `${exportBaseName}-${config.aspectId.replace(':', 'x')}.svg`;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
    setErrorMsg('');
    setStatusMsg(ui.svgDoneStatus.replace('{name}', fileName));
  };

  const handleDownloadPng = (scale: 1 | 2) => {
    try {
      const offscreen = document.createElement('canvas');
      offscreen.width = aspect.width * scale;
      offscreen.height = aspect.height * scale;
      const ctx = offscreen.getContext('2d');
      if (!ctx) {
        setErrorMsg(ui.pngError);
        return;
      }
      renderWaveformToCanvas(ctx, renderedBuckets, waveformData.stats, config, scale);
      const fileName = `${exportBaseName}-${aspect.width * scale}x${aspect.height * scale}.png`;
      offscreen.toBlob((blob) => {
        if (!blob) {
          setErrorMsg(ui.pngError);
          return;
        }
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = fileName;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
        setErrorMsg('');
        setStatusMsg(ui.pngDoneStatus.replace('{name}', fileName));
      }, 'image/png');
    } catch {
      setErrorMsg(ui.pngError);
    }
  };

  const handleResetStyle = () => {
    const defaults = createDefaultConfig(config.title, config.subtitle);
    setConfig(defaults);
    setErrorMsg('');
    setStatusMsg('');
  };

  const channelLabel =
    waveformData.stats.channels === 1
      ? ui.unitMono
      : waveformData.stats.channels === 2
        ? ui.unitStereo
        : `${formatNumber(lang, waveformData.stats.channels)} ${ui.unitChannelsSuffix}`;

  const activeSourceLabel =
    source.kind === 'file' ? source.fileName : ui[DEMO_NAME_KEY[source.trackId]];

  const elapsedSec = waveformData.stats.durationSec * (clamp(config.playheadPct, 0, 100) / 100);

  return (
    <div className="stack" dir={textDir}>
      {/* Stats bar */}
      <div className="panel row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div className="stat">
          <strong dir="ltr">{formatTimecode(waveformData.stats.durationSec)}</strong>
          <span>{ui.statDuration}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">
            {fmtFixed(lang, waveformData.stats.sampleRate / 1000, 1)} {ui.unitKhz}
          </strong>
          <span>{ui.statSampleRate}</span>
        </div>
        <div className="stat">
          <strong>{channelLabel}</strong>
          <span>{ui.statChannels}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">
            {fmtFixed(lang, waveformData.stats.peakDbfs, 2)} {ui.unitDbfs}
          </strong>
          <span>{ui.statPeakDb}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">
            {fmtFixed(lang, waveformData.stats.rmsDbfs, 2)} {ui.unitDbfs}
          </strong>
          <span>{ui.statRmsDb}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">
            {fmtFixed(lang, waveformData.stats.crestFactorDb, 2)} {ui.unitDb}
          </strong>
          <span>{ui.statCrest}</span>
        </div>
      </div>

      {!validation.ok && (
        <p className="meta" role="alert">
          {validationMessage(validation.code, ui)}
        </p>
      )}
      {errorMsg && (
        <p className="meta" role="alert">
          {errorMsg}
        </p>
      )}
      {statusMsg && (
        <p className="meta" role="status" aria-live="polite">
          {statusMsg}
        </p>
      )}

      {/* Live studio canvas preview */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
              <IconWaveSine size={20} aria-hidden />
              {ui.previewHeading}
            </h2>
            <p className="meta" style={{ margin: '0.2rem 0 0' }}>
              {ui.previewHint}
            </p>
          </div>
          <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {ui.previewMetaLabel}: {aspect.width}×{aspect.height} {ui.unitPx} · {formatNumber(lang, bucketCount)}{' '}
            {ui.unitBars}
          </span>
        </div>

        <div
          style={{
            width: '100%',
            display: 'flex',
            justifyContent: 'center',
            padding: '0.75rem',
            borderRadius: '14px',
            border: '1px solid var(--border, rgba(128,128,128,0.22))',
            background: config.transparentBg
              ? 'repeating-conic-gradient(rgba(148,163,184,0.22) 0% 25%, rgba(255,255,255,0.06) 0% 50%) 50% / 20px 20px'
              : 'rgba(15, 23, 42, 0.04)',
          }}
        >
          <canvas
            ref={canvasRef}
            aria-label={ui.previewCanvasAria}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
            style={{
              width: '100%',
              maxWidth: aspect.id === '9:16' ? '340px' : aspect.id === '1:1' ? '520px' : '960px',
              aspectRatio: `${aspect.width} / ${aspect.height}`,
              display: 'block',
              borderRadius: '10px',
              cursor: 'ew-resize',
              touchAction: 'none',
            }}
          />
        </div>

        {config.transparentBg && (
          <p className="meta" style={{ margin: 0 }}>
            {ui.transparencyNote}
          </p>
        )}

        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              onClick={isPlaying ? stopPlayback : startPlayback}
            >
              {isPlaying ? <IconPlayerPause size={18} aria-hidden /> : <IconPlayerPlay size={18} aria-hidden />}
              {isPlaying ? ui.pauseButton : ui.playButton}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                stopPlayback();
                setConfig((prev) => ({ ...prev, playheadPct: 0 }));
              }}
            >
              <IconPlayerStop size={18} aria-hidden />
              {ui.stopButton}
            </button>
            <span
              className="meta"
              dir="ltr"
              style={{ fontVariantNumeric: 'tabular-nums', alignSelf: 'center', marginInlineStart: '0.25rem' }}
            >
              {formatTimecode(elapsedSec)} / {formatTimecode(waveformData.stats.durationSec)} (
              {formatNumber(lang, Math.round(config.playheadPct))}
              {ui.unitPct})
            </span>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn primary" onClick={handleDownloadSvg}>
              <IconDownload size={18} aria-hidden />
              {ui.exportSvgButton}
            </button>
            <button type="button" className="btn" onClick={() => handleDownloadPng(1)}>
              <IconDownload size={18} aria-hidden />
              {ui.exportPng1xButton}
            </button>
            <button type="button" className="btn" onClick={() => handleDownloadPng(2)}>
              <IconDownload size={18} aria-hidden />
              {ui.exportPng2xButton}
            </button>
            <Copy text={svgMarkup} common={common}>
              {ui.copySvgButton}
            </Copy>
          </div>
        </div>

        {source.kind === 'demo' && (
          <p className="meta" style={{ margin: 0 }}>
            {ui.demoPlaybackNote}
          </p>
        )}
      </section>

      {/* Audio source & demo tracks */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <div>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
              <IconHeadphones size={20} aria-hidden />
              {ui.sourceHeading}
            </h2>
            <p className="meta" style={{ margin: '0.2rem 0 0' }}>
              {ui.sourceHint}
            </p>
          </div>
          <span className="meta" style={{ fontWeight: 600 }}>
            {ui.sourceBadgeLocal}
          </span>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          style={{
            border: isDragOver
              ? '2px dashed var(--accent, #f97316)'
              : '1.5px dashed var(--border, rgba(128,128,128,0.35))',
            borderRadius: '12px',
            padding: '1rem',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            background: isDragOver ? 'rgba(249, 115, 22, 0.08)' : 'transparent',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <IconMusic size={17} aria-hidden />
              {ui.activeSourcePrefix} {activeSourceLabel}
            </strong>
            <span className="meta">
              {isDecoding
                ? ui.decodingStatus
                : `${source.kind === 'demo' ? ui.demoBadge : ui.fileBadge} · ${ui.uploadDropHint}`}
            </span>
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac,.aac,.webm"
              onChange={handleFileChange}
              style={{ display: 'none' }}
              aria-label={ui.uploadLabel}
            />
            <button
              type="button"
              className="btn"
              disabled={isDecoding}
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={18} aria-hidden />
              {ui.uploadLabel}
            </button>
          </div>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {DEMO_TRACKS.map((track) => {
            const active = source.kind === 'demo' && source.trackId === track.id;
            return (
              <button
                key={track.id}
                type="button"
                className={active ? 'btn primary' : 'btn'}
                onClick={() => handleLoadDemo(track.id)}
              >
                <IconSparkles size={16} aria-hidden />
                {ui[DEMO_NAME_KEY[track.id]]} ·{' '}
                <span dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatTimecode(track.durationSec)}
                </span>
              </button>
            );
          })}
        </div>
        <p className="meta" style={{ margin: 0 }}>
          {ui.statsNotice}
        </p>
      </section>

      {/* Art direction controls */}
      <div className="split">
        <section className="panel stack">
          <div>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
              <IconPalette size={20} aria-hidden />
              {ui.styleHeading}
            </h2>
          </div>

          <div className="stack" style={{ gap: '0.45rem' }}>
            {WAVEFORM_STYLES.map((styleId) => {
              const active = config.style === styleId;
              return (
                <button
                  key={styleId}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  style={{
                    justifyContent: 'space-between',
                    textAlign: 'start',
                    width: '100%',
                    flexWrap: 'wrap',
                  }}
                  onClick={() => setConfig((prev) => ({ ...prev, style: styleId }))}
                >
                  <strong>{ui[STYLE_NAME_KEY[styleId]]}</strong>
                  <span style={{ opacity: active ? 0.9 : 0.72, fontSize: '0.86rem' }}>
                    {ui[STYLE_DESC_KEY[styleId]]}
                  </span>
                </button>
              );
            })}
          </div>

          <h3 style={{ margin: '0.5rem 0 0', fontSize: '1rem' }}>{ui.aspectHeading}</h3>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {ASPECT_PRESETS.map((preset) => {
              const active = config.aspectId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  onClick={() => setConfig((prev) => ({ ...prev, aspectId: preset.id }))}
                >
                  {ui[ASPECT_LABEL_KEY[preset.id]]}
                </button>
              );
            })}
          </div>

          <h3 style={{ margin: '0.5rem 0 0', fontSize: '1rem' }}>{ui.paletteHeading}</h3>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))',
              gap: '0.5rem',
            }}
          >
            {PALETTE_PRESETS.map((pal) => {
              const active = config.paletteId === pal.id;
              return (
                <button
                  key={pal.id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  style={{
                    justifyContent: 'flex-start',
                    gap: '0.5rem',
                    width: '100%',
                  }}
                  onClick={() => setConfig((prev) => ({ ...prev, paletteId: pal.id }))}
                >
                  <span
                    aria-hidden
                    style={{
                      width: '18px',
                      height: '18px',
                      borderRadius: '999px',
                      flexShrink: 0,
                      background: `linear-gradient(135deg, ${pal.playedStart}, ${pal.playedEnd})`,
                      border: `2px solid ${pal.bgStart}`,
                    }}
                  />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {ui[PALETTE_LABEL_KEY[pal.id]]}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
              <IconAdjustments size={20} aria-hidden />
              {ui.geometryHeading}
            </h2>
            <button type="button" className="btn" onClick={handleResetStyle}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetStyleButton}
            </button>
          </div>

          <Range
            label={ui.barWidthLabel}
            value={config.barWidth}
            min={MIN_BAR_WIDTH}
            max={MAX_BAR_WIDTH}
            step={1}
            unit={` ${ui.unitPx}`}
            onChange={(barWidth) => setConfig((prev) => ({ ...prev, barWidth }))}
          />
          <Range
            label={ui.barGapLabel}
            value={config.barGap}
            min={MIN_BAR_GAP}
            max={MAX_BAR_GAP}
            step={1}
            unit={` ${ui.unitPx}`}
            onChange={(barGap) => setConfig((prev) => ({ ...prev, barGap }))}
          />
          <Range
            label={ui.cornerRadiusLabel}
            value={config.cornerRadius}
            min={MIN_CORNER_RADIUS}
            max={MAX_CORNER_RADIUS}
            step={1}
            unit={` ${ui.unitPx}`}
            onChange={(cornerRadius) => setConfig((prev) => ({ ...prev, cornerRadius }))}
          />
          <Range
            label={ui.amplitudeScaleLabel}
            value={config.amplitudeScale}
            min={MIN_AMPLITUDE_SCALE}
            max={MAX_AMPLITUDE_SCALE}
            step={0.05}
            unit={ui.unitScale}
            onChange={(amplitudeScale) => setConfig((prev) => ({ ...prev, amplitudeScale }))}
          />
          <Range
            label={ui.playheadPctLabel}
            value={Math.round(config.playheadPct)}
            min={MIN_PLAYHEAD_PCT}
            max={MAX_PLAYHEAD_PCT}
            step={1}
            unit={ui.unitPct}
            onChange={(playheadPct) => {
              if (isPlaying) stopPlayback();
              setConfig((prev) => ({ ...prev, playheadPct }));
            }}
          />

          <h3 style={{ margin: '0.4rem 0 0', fontSize: '1rem' }}>{ui.optionsHeading}</h3>
          <div className="stack" style={{ gap: '0.45rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={config.gradientEnabled}
                onChange={(e) => setConfig((prev) => ({ ...prev, gradientEnabled: e.target.checked }))}
              />
              <span>{ui.gradientLabel}</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={config.transparentBg}
                onChange={(e) => setConfig((prev) => ({ ...prev, transparentBg: e.target.checked }))}
              />
              <span>{ui.transparentBgLabel}</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={config.normalize}
                onChange={(e) => setConfig((prev) => ({ ...prev, normalize: e.target.checked }))}
              />
              <span>{ui.normalizeLabel}</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={config.showPlayheadLine}
                onChange={(e) => setConfig((prev) => ({ ...prev, showPlayheadLine: e.target.checked }))}
              />
              <span>{ui.showPlayheadLineLabel}</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={config.showRuler}
                onChange={(e) => setConfig((prev) => ({ ...prev, showRuler: e.target.checked }))}
              />
              <span>{ui.showRulerLabel}</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={config.showOverlayText}
                onChange={(e) => setConfig((prev) => ({ ...prev, showOverlayText: e.target.checked }))}
              />
              <span>{ui.showOverlayTextLabel}</span>
            </label>
          </div>

          <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', margin: '0.4rem 0 0', fontSize: '1rem' }}>
            <IconTypography size={18} aria-hidden />
            {ui.titleLabel}
          </h3>
          <div className="pair">
            <label>
              <span>{ui.titleLabel}</span>
              <input
                type="text"
                value={config.title}
                maxLength={80}
                placeholder={ui.titlePlaceholder}
                onChange={(e) => setConfig((prev) => ({ ...prev, title: e.target.value }))}
              />
            </label>
            <label>
              <span>{ui.subtitleLabel}</span>
              <input
                type="text"
                value={config.subtitle}
                maxLength={100}
                placeholder={ui.subtitlePlaceholder}
                onChange={(e) => setConfig((prev) => ({ ...prev, subtitle: e.target.value }))}
              />
            </label>
          </div>
        </section>
      </div>

      {/* Vector SVG code output */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
              <IconCode size={20} aria-hidden />
              {ui.svgOutputHeading}
            </h2>
            <p className="meta" style={{ margin: '0.2rem 0 0' }}>
              {ui.svgOutputHint}
            </p>
          </div>
          <div className="actions">
            <Copy text={svgMarkup} common={common}>
              {ui.copySvgButton}
            </Copy>
            <button type="button" className="btn primary" onClick={handleDownloadSvg}>
              <IconDownload size={18} aria-hidden />
              {ui.exportSvgButton}
            </button>
          </div>
        </div>
        <pre
          dir="ltr"
          className="output"
          style={{
            maxHeight: '220px',
            overflow: 'auto',
            whiteSpace: 'pre',
            fontSize: '0.8rem',
            margin: 0,
          }}
        >
          {svgMarkup}
        </pre>
      </section>
    </div>
  );
}
