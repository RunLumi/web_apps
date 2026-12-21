import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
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
  IconMovie,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconScissors,
  IconShieldCheck,
  IconSparkles,
  IconTerminal2,
  IconUpload,
  IconVolume,
  IconVolumeOff,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  AUDIO_BITRATE_OPTIONS,
  BYTES_PER_MB,
  DEFAULT_SAFETY_MARGIN_PCT,
  MAX_SAFETY_MARGIN_PCT,
  MAX_TARGET_MB,
  MIN_SAFETY_MARGIN_PCT,
  MIN_TARGET_MB,
  PLATFORM_PRESETS,
  buildFfmpegCommand,
  buildOutputFileName,
  clamp,
  computeBitrateBudget,
  computeScaledDimensions,
  formatDurationCompact,
  getPresetById,
  type AudioBitrateOption,
  type BudgetErrorCode,
  type FfmpegCodec,
  type FfmpegShell,
  type PresetId,
  type QualityRating,
  type TierId,
} from './discordBudget';

type SourceVideo = {
  kind: 'file' | 'demo';
  name: string;
  url: string;
  sizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
};

type EncodedResult = {
  url: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  durationSec: number;
  width: number;
  height: number;
  underLimit: boolean;
};

type ActiveEncodeRef = {
  cancelled: boolean;
  recorder: MediaRecorder | null;
  rafId: number;
  videoEl: HTMLVideoElement | null;
  audioCtx: AudioContext | null;
  stream: MediaStream | null;
};

type AudioWindow = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

function fmtFixed(lang: AppProps['lang'], value: number, digits = 2): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.round(value), {
    maximumFractionDigits: 0,
  });
}

function presetLabel(id: PresetId, ui: Record<string, string>): string {
  if (id === 'discord-10') return ui.presetDiscord10;
  if (id === 'discord-25') return ui.presetDiscord25;
  if (id === 'discord-50') return ui.presetDiscord50;
  if (id === 'discord-100') return ui.presetDiscord100;
  if (id === 'discord-500') return ui.presetDiscord500;
  if (id === 'email-20') return ui.presetEmail20;
  if (id === 'slack-8') return ui.presetSlack8;
  return ui.presetCustom;
}

function presetSub(id: PresetId, ui: Record<string, string>): string {
  if (id === 'discord-10') return ui.presetDiscord10Sub;
  if (id === 'discord-25') return ui.presetDiscord25Sub;
  if (id === 'discord-50') return ui.presetDiscord50Sub;
  if (id === 'discord-100') return ui.presetDiscord100Sub;
  if (id === 'discord-500') return ui.presetDiscord500Sub;
  if (id === 'email-20') return ui.presetEmail20Sub;
  if (id === 'slack-8') return ui.presetSlack8Sub;
  return ui.presetCustomSub;
}

function qualityLabel(rating: QualityRating, ui: Record<string, string>, short = false): string {
  if (short) {
    if (rating === 'poor') return ui.qualityShortPoor;
    if (rating === 'fair') return ui.qualityShortFair;
    if (rating === 'good') return ui.qualityShortGood;
    if (rating === 'sharp') return ui.qualityShortSharp;
    return ui.qualityShortCrisp;
  }
  if (rating === 'poor') return ui.qualityPoor;
  if (rating === 'fair') return ui.qualityFair;
  if (rating === 'good') return ui.qualityGood;
  if (rating === 'sharp') return ui.qualitySharp;
  return ui.qualityCrisp;
}

function qualityColor(rating: QualityRating): string {
  if (rating === 'poor') return '#ef4444';
  if (rating === 'fair') return '#f59e0b';
  if (rating === 'good') return '#3b82f6';
  if (rating === 'sharp') return '#10b981';
  return '#059669';
}

function budgetErrorText(code: BudgetErrorCode, ui: Record<string, string>): string {
  if (code === 'invalid_target') return ui.errInvalidTarget;
  if (code === 'invalid_duration') return ui.errInvalidDuration;
  if (code === 'invalid_margin') return ui.errInvalidMargin;
  if (code === 'invalid_audio') return ui.errInvalidAudio;
  return ui.errGeneric;
}

function pickSupportedRecorderMime(preferAudio: boolean): { mimeType: string; ext: 'webm' | 'mp4' } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: '', ext: 'webm' };
  }
  const candidates: Array<{ mime: string; ext: 'webm' | 'mp4' }> = preferAudio
    ? [
        { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
        { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
        { mime: 'video/webm', ext: 'webm' },
        { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
        { mime: 'video/mp4', ext: 'mp4' },
      ]
    : [
        { mime: 'video/webm;codecs=vp9', ext: 'webm' },
        { mime: 'video/webm;codecs=vp8', ext: 'webm' },
        { mime: 'video/webm', ext: 'webm' },
        { mime: 'video/mp4', ext: 'mp4' },
      ];
  for (const item of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(item.mime)) {
      return { mimeType: item.mime, ext: item.ext };
    }
  }
  return { mimeType: '', ext: 'webm' };
}

function canUseBrowserEncoder(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (typeof MediaRecorder === 'undefined') return false;
  const probe = document.createElement('canvas');
  return typeof probe.captureStream === 'function';
}

function readVideoMetadata(url: string): Promise<{ durationSec: number; width: number; height: number }> {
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
      const durationSec = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      const width = video.videoWidth || 1280;
      const height = video.videoHeight || 720;
      cleanup();
      if (durationSec <= 0) {
        reject(new Error('invalid_duration'));
        return;
      }
      resolve({ durationSec, width, height });
    };
    video.onerror = () => {
      cleanup();
      reject(new Error('video_load_error'));
    };
    video.src = url;
  });
}

function arcPoint(cx: number, cy: number, r: number, angleDeg: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const start = arcPoint(cx, cy, r, startDeg);
  const end = arcPoint(cx, cy, r, endDeg);
  const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function BppGaugeSvg({
  bpp,
  rating,
  ariaLabel,
  formattedBpp,
  ratingText,
}: {
  bpp: number;
  rating: QualityRating;
  ariaLabel: string;
  formattedBpp: string;
  ratingText: string;
}) {
  const cx = 150;
  const cy = 128;
  const r = 92;
  const maxBpp = 0.22;
  const ratio = clamp(bpp / maxBpp, 0, 1);
  const needleAngle = 180 + ratio * 180;
  const tip = arcPoint(cx, cy, r - 10, needleAngle);

  const zones: Array<{ from: number; to: number; color: string }> = [
    { from: 0, to: 0.04 / maxBpp, color: '#ef4444' },
    { from: 0.04 / maxBpp, to: 0.07 / maxBpp, color: '#f59e0b' },
    { from: 0.07 / maxBpp, to: 0.1 / maxBpp, color: '#3b82f6' },
    { from: 0.1 / maxBpp, to: 0.15 / maxBpp, color: '#10b981' },
    { from: 0.15 / maxBpp, to: 1, color: '#059669' },
  ];

  const ticks = [0, 0.04, 0.1, 0.15, 0.2];

  return (
    <svg
      viewBox="0 0 300 156"
      role="img"
      aria-label={ariaLabel}
      style={{
        width: '100%',
        maxWidth: '320px',
        display: 'block',
        margin: '0 auto',
        direction: 'ltr',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <path
        d={describeArc(cx, cy, r, 180, 360)}
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.1"
        strokeWidth="18"
        strokeLinecap="round"
      />
      {zones.map((z, idx) => (
        <path
          key={idx}
          d={describeArc(cx, cy, r, 180 + z.from * 180, 180 + z.to * 180)}
          fill="none"
          stroke={z.color}
          strokeWidth="16"
          strokeOpacity="0.88"
        />
      ))}
      {ticks.map((t) => {
        const angle = 180 + clamp(t / maxBpp, 0, 1) * 180;
        const inner = arcPoint(cx, cy, r - 18, angle);
        const outer = arcPoint(cx, cy, r + 14, angle);
        const label = arcPoint(cx, cy, r + 24, angle);
        return (
          <g key={t}>
            <line
              x1={inner.x}
              y1={inner.y}
              x2={outer.x}
              y2={outer.y}
              stroke="currentColor"
              strokeOpacity="0.35"
              strokeWidth="1.5"
            />
            <text
              x={label.x}
              y={label.y + 3}
              textAnchor="middle"
              fontSize="10"
              fill="currentColor"
              opacity="0.7"
            >
              {t.toFixed(2)}
            </text>
          </g>
        );
      })}
      <line
        x1={cx}
        y1={cy}
        x2={tip.x}
        y2={tip.y}
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx={cx} cy={cy} r="6" fill="currentColor" />
      <text
        x={cx}
        y={cy - 34}
        textAnchor="middle"
        fontSize="26"
        fontWeight="700"
        fill="currentColor"
      >
        {formattedBpp}
      </text>
      <text
        x={cx}
        y={cy - 16}
        textAnchor="middle"
        fontSize="12"
        fontWeight="600"
        fill={qualityColor(rating)}
      >
        {ratingText}
      </text>
    </svg>
  );
}

function BudgetSplitSvg({
  videoShare,
  audioShare,
  overheadShare,
  headroomShare,
  ariaLabel,
}: {
  videoShare: number;
  audioShare: number;
  overheadShare: number;
  headroomShare: number;
  ariaLabel: string;
}) {
  const width = 480;
  const height = 28;
  const vW = Math.max(0, videoShare * width);
  const aW = Math.max(0, audioShare * width);
  const oW = Math.max(0, overheadShare * width);
  const hW = Math.max(0, width - vW - aW - oW);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ariaLabel}
      style={{
        width: '100%',
        height: '28px',
        display: 'block',
        borderRadius: '8px',
        overflow: 'hidden',
        direction: 'ltr',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <rect x={0} y={0} width={width} height={height} fill="currentColor" fillOpacity="0.08" />
      {vW > 0 && <rect x={0} y={0} width={vW} height={height} fill="#6366f1" />}
      {aW > 0 && <rect x={vW} y={0} width={aW} height={height} fill="#0ea5e9" />}
      {oW > 0 && <rect x={vW + aW} y={0} width={oW} height={height} fill="#f59e0b" />}
      {hW > 0 && headroomShare > 0.0001 && (
        <rect x={vW + aW + oW} y={0} width={hW} height={height} fill="#10b981" fillOpacity="0.55" />
      )}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeEncodeRef = useRef<ActiveEncodeRef>({
    cancelled: false,
    recorder: null,
    rafId: 0,
    videoEl: null,
    audioCtx: null,
    stream: null,
  });

  const [presetId, setPresetId] = useState<PresetId>('discord-10');
  const [customMbStr, setCustomMbStr] = useState('10');
  const [safetyMarginPct, setSafetyMarginPct] = useState(DEFAULT_SAFETY_MARGIN_PCT);
  const [manualDurationStr, setManualDurationStr] = useState('30');
  const [audioChoice, setAudioChoice] = useState<AudioBitrateOption | 'auto'>('auto');
  const [tierChoice, setTierChoice] = useState<TierId | 'auto'>('auto');

  const [source, setSource] = useState<SourceVideo | null>(null);
  const [trimStartSec, setTrimStartSec] = useState(0);
  const [trimEndSec, setTrimEndSec] = useState(30);
  const [dragActive, setDragActive] = useState(false);

  const [generatingDemo, setGeneratingDemo] = useState(false);
  const [encoding, setEncoding] = useState(false);
  const [encodeProgress, setEncodeProgress] = useState(0);
  const [encoded, setEncoded] = useState<EncodedResult | null>(null);
  const [appError, setAppError] = useState<string | null>(null);

  const [ffmpegCodec, setFfmpegCodec] = useState<FfmpegCodec>('h264');
  const [ffmpegShell, setFfmpegShell] = useState<FfmpegShell>('bash');
  const [encoderSupported, setEncoderSupported] = useState(true);

  useEffect(() => {
    setEncoderSupported(canUseBrowserEncoder());
  }, []);

  const stopActiveEncode = useCallback(() => {
    const state = activeEncodeRef.current;
    state.cancelled = true;
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
    if (state.recorder && state.recorder.state !== 'inactive') {
      try {
        state.recorder.stop();
      } catch {
        // Ignore already-stopped recorder
      }
    }
    state.recorder = null;
    if (state.videoEl) {
      state.videoEl.pause();
      state.videoEl.removeAttribute('src');
      state.videoEl.load();
      state.videoEl = null;
    }
    if (state.stream) {
      for (const track of state.stream.getTracks()) {
        track.stop();
      }
      state.stream = null;
    }
    if (state.audioCtx) {
      state.audioCtx.close().catch(() => {});
      state.audioCtx = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopActiveEncode();
    };
  }, [stopActiveEncode]);

  const prevSourceUrlRef = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevSourceUrlRef.current;
    if (prev && prev !== source?.url) {
      URL.revokeObjectURL(prev);
    }
    prevSourceUrlRef.current = source?.url ?? null;
  }, [source]);

  const prevEncodedUrlRef = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevEncodedUrlRef.current;
    if (prev && prev !== encoded?.url) {
      URL.revokeObjectURL(prev);
    }
    prevEncodedUrlRef.current = encoded?.url ?? null;
  }, [encoded]);

  useEffect(() => {
    return () => {
      if (prevSourceUrlRef.current) URL.revokeObjectURL(prevSourceUrlRef.current);
      if (prevEncodedUrlRef.current) URL.revokeObjectURL(prevEncodedUrlRef.current);
    };
  }, []);

  const targetMb = useMemo(() => {
    if (presetId === 'custom') {
      const parsed = Number(customMbStr);
      return Number.isFinite(parsed) ? parsed : NaN;
    }
    return getPresetById(presetId).limitMb;
  }, [presetId, customMbStr]);

  const effectiveDurationSec = useMemo(() => {
    if (source) {
      return Math.max(0.5, Number((trimEndSec - trimStartSec).toFixed(2)));
    }
    const parsed = Number(manualDurationStr);
    return Number.isFinite(parsed) ? parsed : NaN;
  }, [source, trimStartSec, trimEndSec, manualDurationStr]);

  const budgetResult = useMemo(
    () =>
      computeBitrateBudget({
        targetMb,
        durationSec: effectiveDurationSec,
        safetyMarginPct,
        audioKbps: audioChoice,
        muted: audioChoice === 0,
        tierId: tierChoice,
      }),
    [targetMb, effectiveDurationSec, safetyMarginPct, audioChoice, tierChoice],
  );

  const budget = budgetResult.ok ? budgetResult.budget : null;

  const scaledDims = useMemo(() => {
    if (!budget) return { width: 1280, height: 720 };
    if (!source) return { width: budget.tier.width, height: budget.tier.height };
    return computeScaledDimensions(source.width, source.height, budget.tier);
  }, [budget, source]);

  const ffmpegCommand = useMemo(() => {
    if (!budget) return '';
    return buildFfmpegCommand({
      inputName: source?.name ?? 'input.mp4',
      targetMb: budget.targetMb,
      videoKbps: budget.videoKbps,
      audioKbps: budget.audioKbps,
      width: scaledDims.width,
      height: scaledDims.height,
      fps: budget.tier.fps,
      codec: ffmpegCodec,
      shell: ffmpegShell,
      trimStartSec: source ? trimStartSec : undefined,
      trimEndSec: source ? trimEndSec : undefined,
      fullDurationSec: source?.durationSec,
    });
  }, [budget, source, scaledDims, ffmpegCodec, ffmpegShell, trimStartSec, trimEndSec]);

  const loadVideoFile = useCallback(
    async (file: File) => {
      setAppError(null);
      setEncoded(null);
      stopActiveEncode();
      setEncoding(false);
      setEncodeProgress(0);

      const url = URL.createObjectURL(file);
      try {
        const meta = await readVideoMetadata(url);
        const dur = Math.max(0.5, Number(meta.durationSec.toFixed(2)));
        setSource({
          kind: 'file',
          name: file.name,
          url,
          sizeBytes: file.size,
          durationSec: dur,
          width: meta.width,
          height: meta.height,
        });
        setTrimStartSec(0);
        setTrimEndSec(dur);
        setManualDurationStr(String(Math.round(dur * 10) / 10));
      } catch {
        URL.revokeObjectURL(url);
        setAppError(ui.videoReadError);
      }
    },
    [stopActiveEncode, ui.videoReadError],
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void loadVideoFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void loadVideoFile(file);
    }
  };

  const handleClearSource = () => {
    stopActiveEncode();
    setEncoding(false);
    setEncodeProgress(0);
    setEncoded(null);
    setSource(null);
    setTrimStartSec(0);
    setTrimEndSec(30);
    setManualDurationStr('30');
    setAppError(null);
  };

  const handleLoadDemo = async () => {
    if (!canUseBrowserEncoder()) {
      setAppError(ui.demoLoadError);
      return;
    }
    setAppError(null);
    setEncoded(null);
    stopActiveEncode();
    setEncoding(false);
    setGeneratingDemo(true);

    const demoDurationSec = 6;
    const width = 1280;
    const height = 720;
    const fps = 30;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setGeneratingDemo(false);
      setAppError(ui.demoLoadError);
      return;
    }

    const demoState: {
      audioCtx: AudioContext | null;
      rafId: number;
      stream: MediaStream | null;
    } = { audioCtx: null, rafId: 0, stream: null };

    try {
      const canvasStream = canvas.captureStream(fps);
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

      try {
        const AudioCtor = (window as AudioWindow).AudioContext || (window as AudioWindow).webkitAudioContext;
        if (AudioCtor) {
          const audioCtx = new AudioCtor();
          const dest = audioCtx.createMediaStreamDestination();
          const gain = audioCtx.createGain();
          gain.gain.value = 0.08;
          gain.connect(dest);
          const freqs = [261.63, 329.63, 392.0];
          for (const freq of freqs) {
            const osc = audioCtx.createOscillator();
            osc.type = 'sine';
            osc.frequency.value = freq;
            osc.connect(gain);
            osc.start();
          }
          demoState.audioCtx = audioCtx;
          for (const at of dest.stream.getAudioTracks()) {
            tracks.push(at);
          }
        }
      } catch {
        // Proceed with video-only demo if audio synth is restricted
      }

      const combined = new MediaStream(tracks);
      demoState.stream = combined;
      const { mimeType, ext } = pickSupportedRecorderMime(tracks.length > 1);
      const recorder = new MediaRecorder(
        combined,
        mimeType
          ? { mimeType, videoBitsPerSecond: 6_000_000, audioBitsPerSecond: 128_000 }
          : { videoBitsPerSecond: 6_000_000 },
      );

      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const startMs = performance.now();
      const totalMs = demoDurationSec * 1000;

      const drawFrame = () => {
        const elapsed = performance.now() - startMs;
        const t = clamp(elapsed / totalMs, 0, 1);

        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, `hsl(${220 + t * 80}, 65%, 16%)`);
        grad.addColorStop(0.5, `hsl(${265 + t * 50}, 58%, 24%)`);
        grad.addColorStop(1, `hsl(${190 + t * 70}, 62%, 18%)`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1;
        for (let gx = 80; gx < width; gx += 80) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, height);
          ctx.stroke();
        }
        for (let gy = 80; gy < height; gy += 80) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(width, gy);
          ctx.stroke();
        }

        for (let i = 0; i < 4; i++) {
          const angle = t * Math.PI * 2 * (1 + i * 0.25) + i * 1.4;
          const ox = width * 0.5 + Math.cos(angle) * (240 + i * 35);
          const oy = height * 0.45 + Math.sin(angle * 1.3) * (120 + i * 18);
          ctx.beginPath();
          ctx.fillStyle = `hsla(${170 + i * 48}, 88%, 62%, 0.45)`;
          ctx.arc(ox, oy, 42 + i * 12, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (let x = 0; x <= width; x += 16) {
          const wave =
            Math.sin((x / width) * Math.PI * 6 + t * Math.PI * 8) * 58 +
            Math.cos((x / width) * Math.PI * 3 - t * Math.PI * 4) * 28;
          const y = height * 0.62 + wave;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.font = 'bold 58px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('1280 × 720 • 30 FPS', width / 2, 230);
        ctx.font = '600 42px monospace';
        ctx.fillText(`${(elapsed / 1000).toFixed(2)}s / ${demoDurationSec.toFixed(2)}s`, width / 2, 300);

        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(160, height - 90, width - 320, 20);
        ctx.fillStyle = '#10b981';
        ctx.fillRect(160, height - 90, (width - 320) * t, 20);

        if (elapsed < totalMs) {
          demoState.rafId = requestAnimationFrame(drawFrame);
        }
      };

      const blob = await new Promise<Blob>((resolve, reject) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: mimeType || `video/${ext}` }));
        };
        recorder.onerror = () => reject(new Error('demo_record_error'));
        recorder.start(150);
        drawFrame();
        window.setTimeout(() => {
          if (demoState.rafId) cancelAnimationFrame(demoState.rafId);
          if (recorder.state !== 'inactive') recorder.stop();
        }, totalMs + 80);
      });

      const url = URL.createObjectURL(blob);
      setSource({
        kind: 'demo',
        name: ui.demoFileName,
        url,
        sizeBytes: blob.size,
        durationSec: demoDurationSec,
        width,
        height,
      });
      setTrimStartSec(0);
      setTrimEndSec(demoDurationSec);
      setManualDurationStr(String(demoDurationSec));
    } catch {
      setAppError(ui.demoLoadError);
    } finally {
      if (demoState.rafId) cancelAnimationFrame(demoState.rafId);
      if (demoState.stream) {
        for (const tr of demoState.stream.getTracks()) tr.stop();
      }
      if (demoState.audioCtx) {
        demoState.audioCtx.close().catch(() => {});
      }
      setGeneratingDemo(false);
    }
  };

  const handleCompressOffline = async () => {
    if (!source || !budget) return;
    if (!canUseBrowserEncoder()) {
      setAppError(ui.mediaRecorderUnsupported);
      return;
    }

    stopActiveEncode();
    setAppError(null);
    setEncoded(null);
    setEncoding(true);
    setEncodeProgress(0);

    const state = activeEncodeRef.current;
    state.cancelled = false;

    const targetW = scaledDims.width;
    const targetH = scaledDims.height;
    const fps = budget.tier.fps;
    const startSec = clamp(trimStartSec, 0, Math.max(0, source.durationSec - 0.5));
    const endSec = clamp(trimEndSec, startSec + 0.5, source.durationSec);
    const clipLen = Math.max(0.5, endSec - startSec);
    const includeAudio = budget.audioKbps > 0;

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setEncoding(false);
      setAppError(ui.encodeError);
      return;
    }

    const videoEl = document.createElement('video');
    videoEl.src = source.url;
    videoEl.playsInline = true;
    videoEl.preload = 'auto';
    videoEl.muted = !includeAudio;
    state.videoEl = videoEl;

    try {
      await new Promise<void>((resolve, reject) => {
        videoEl.onloadeddata = () => resolve();
        videoEl.onerror = () => reject(new Error('video_decode_error'));
        videoEl.load();
      });

      if (state.cancelled) return;

      if (startSec > 0.05) {
        await new Promise<void>((resolve) => {
          videoEl.onseeked = () => resolve();
          videoEl.currentTime = startSec;
        });
      }

      if (state.cancelled) return;

      const canvasStream = canvas.captureStream(fps);
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

      if (includeAudio) {
        try {
          const AudioCtor = (window as AudioWindow).AudioContext || (window as AudioWindow).webkitAudioContext;
          if (AudioCtor) {
            const audioCtx = new AudioCtor();
            const mediaSrc = audioCtx.createMediaElementSource(videoEl);
            const dest = audioCtx.createMediaStreamDestination();
            mediaSrc.connect(dest);
            state.audioCtx = audioCtx;
            for (const at of dest.stream.getAudioTracks()) {
              tracks.push(at);
            }
          }
        } catch {
          // Continue video-only if audio graph cannot attach
        }
      }

      const stream = new MediaStream(tracks);
      state.stream = stream;

      const { mimeType, ext } = pickSupportedRecorderMime(includeAudio && tracks.length > 1);
      const recorderOpts: MediaRecorderOptions = {
        videoBitsPerSecond: Math.max(50_000, Math.round(budget.videoKbps * 1000)),
      };
      if (mimeType) recorderOpts.mimeType = mimeType;
      if (includeAudio && tracks.length > 1) {
        recorderOpts.audioBitsPerSecond = Math.max(32_000, Math.round(budget.audioKbps * 1000));
      }

      const recorder = new MediaRecorder(stream, recorderOpts);
      state.recorder = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const finishPromise = new Promise<Blob>((resolve, reject) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || `video/${ext}` }));
        recorder.onerror = () => reject(new Error('recorder_failed'));
      });

      const drawLoop = () => {
        if (state.cancelled) return;
        ctx.drawImage(videoEl, 0, 0, targetW, targetH);
        const current = videoEl.currentTime;
        const pct = clamp((current - startSec) / clipLen, 0, 1);
        setEncodeProgress(pct);
        if (current >= endSec || videoEl.ended) {
          if (recorder.state !== 'inactive') {
            try {
              recorder.stop();
            } catch {
              // ignore
            }
          }
          videoEl.pause();
          return;
        }
        state.rafId = requestAnimationFrame(drawLoop);
      };

      recorder.start(200);
      await videoEl.play();
      drawLoop();

      const blob = await finishPromise;
      if (state.cancelled) return;

      const outUrl = URL.createObjectURL(blob);
      const outName = buildOutputFileName(source.name, budget.targetMb, ext);
      setEncodeProgress(1);
      setEncoded({
        url: outUrl,
        name: outName,
        sizeBytes: blob.size,
        mimeType: blob.type || `video/${ext}`,
        durationSec: clipLen,
        width: targetW,
        height: targetH,
        underLimit: blob.size <= budget.limitBytes,
      });
    } catch {
      if (!state.cancelled) {
        setAppError(ui.encodeError);
      }
    } finally {
      if (state.rafId) {
        cancelAnimationFrame(state.rafId);
        state.rafId = 0;
      }
      if (state.stream) {
        for (const tr of state.stream.getTracks()) tr.stop();
        state.stream = null;
      }
      if (state.audioCtx) {
        state.audioCtx.close().catch(() => {});
        state.audioCtx = null;
      }
      if (state.videoEl) {
        state.videoEl.pause();
        state.videoEl.removeAttribute('src');
        state.videoEl.load();
        state.videoEl = null;
      }
      state.recorder = null;
      setEncoding(false);
    }
  };

  const handleCancelEncode = () => {
    stopActiveEncode();
    setEncoding(false);
    setEncodeProgress(0);
  };

  const handleDownloadEncoded = () => {
    if (!encoded) return;
    const a = document.createElement('a');
    a.href = encoded.url;
    a.download = encoded.name;
    a.click();
  };

  const budgetError = !budgetResult.ok ? budgetErrorText(budgetResult.error, ui) : null;

  const limitDisplayBytes = budget ? budget.limitBytes : targetMb * BYTES_PER_MB;
  const savedFraction =
    source && encoded && source.sizeBytes > 0
      ? clamp(1 - encoded.sizeBytes / source.sizeBytes, -1, 1)
      : 0;

  return (
    <div className="stack" dir={dir} style={{ gap: '1.1rem' }}>
      <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between' }}>
        <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <IconShieldCheck size={16} aria-hidden />
          {ui.localBadge}
        </span>
        {source && (
          <button type="button" className="btn" onClick={handleClearSource}>
            <IconRefresh size={16} aria-hidden />
            {ui.clearSourceBtn}
          </button>
        )}
      </div>

      {/* Top KPI strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div className="panel stat" style={{ padding: '0.85rem 1rem' }}>
          <span className="meta">{ui.statSafeBudget}</span>
          <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.25rem' }}>
            {budget ? formatBytes(lang, budget.safeBytes) : '—'}
          </strong>
        </div>
        <div className="panel stat" style={{ padding: '0.85rem 1rem' }}>
          <span className="meta">{ui.statVideoBitrate}</span>
          <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.25rem' }}>
            {budget
              ? budget.videoKbps >= 1000
                ? `${fmtFixed(lang, budget.videoKbps / 1000, 2)} ${ui.unitMbps}`
                : `${fmtInt(lang, budget.videoKbps)} ${ui.unitKbps}`
              : '—'}
          </strong>
        </div>
        <div className="panel stat" style={{ padding: '0.85rem 1rem' }}>
          <span className="meta">{ui.statQualityIndex}</span>
          <strong
            dir="ltr"
            style={{
              fontVariantNumeric: 'tabular-nums',
              fontSize: '1.25rem',
              color: budget ? qualityColor(budget.qualityRating) : undefined,
            }}
          >
            {budget ? `${fmtFixed(lang, budget.bpp, 3)} · ${qualityLabel(budget.qualityRating, ui, true)}` : '—'}
          </strong>
        </div>
        <div className="panel stat" style={{ padding: '0.85rem 1rem' }}>
          <span className="meta">{ui.statMaxSharp}</span>
          <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.25rem' }}>
            {budget ? `${fmtFixed(lang, budget.maxDurationSharpSec, 1)} ${ui.unitSec}` : '—'}
          </strong>
        </div>
      </div>

      {appError && (
        <div
          role="alert"
          className="panel"
          style={{
            borderColor: '#ef4444',
            color: '#ef4444',
            display: 'flex',
            alignItems: 'center',
            gap: '0.55rem',
            padding: '0.8rem 1rem',
          }}
        >
          <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0 }} />
          <span>{appError}</span>
        </div>
      )}

      {budgetError && (
        <div
          role="alert"
          className="panel"
          style={{
            borderColor: '#ef4444',
            color: '#ef4444',
            display: 'flex',
            alignItems: 'center',
            gap: '0.55rem',
            padding: '0.8rem 1rem',
          }}
        >
          <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0 }} />
          <span>{budgetError}</span>
        </div>
      )}

      <div className="split" style={{ alignItems: 'start' }}>
        {/* Left column: Source + Presets + Tuning */}
        <div className="stack">
          {/* Source Panel */}
          <section className="panel stack">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, fontSize: '1.05rem' }}>
              <IconMovie size={19} aria-hidden />
              {ui.sourceHeading}
            </h2>
            <p className="meta" style={{ margin: 0 }}>{ui.sourceHint}</p>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              style={{
                border: `2px dashed ${dragActive ? '#6366f1' : 'currentColor'}`,
                borderRadius: '12px',
                padding: '1.25rem 1rem',
                textAlign: 'center',
                opacity: dragActive ? 1 : 0.9,
                transition: 'border-color 0.15s ease',
              }}
            >
              <IconUpload size={26} aria-hidden style={{ marginBottom: '0.4rem', opacity: 0.75 }} />
              <div style={{ fontWeight: 600 }}>{ui.dropTitle}</div>
              <div className="meta" style={{ marginTop: '0.2rem' }}>{ui.dropSub}</div>
              <div className="actions" style={{ justifyContent: 'center', marginTop: '0.85rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={generatingDemo || encoding}
                >
                  <IconUpload size={16} aria-hidden />
                  {ui.chooseFileBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => void handleLoadDemo()}
                  disabled={generatingDemo || encoding}
                >
                  <IconSparkles size={16} aria-hidden />
                  {generatingDemo ? ui.generatingDemo : ui.loadDemoBtn}
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*,.mp4,.mov,.webm,.mkv"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
            </div>

            {source && (
              <div
                className="meta"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '0.5rem 0.9rem',
                  alignItems: 'center',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <strong>{ui.activeSourceMeta}:</strong>
                <span dir="ltr" style={{ wordBreak: 'break-word' }}>{source.name}</span>
                <span dir="ltr">{formatBytes(lang, source.sizeBytes)}</span>
                <span dir="ltr">{source.width}×{source.height}</span>
                <span dir="ltr">{fmtFixed(lang, source.durationSec, 1)} {ui.unitSec}</span>
              </div>
            )}
          </section>

          {/* Platform Preset Cards */}
          <section className="panel stack">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, fontSize: '1.05rem' }}>
              <IconAdjustments size={19} aria-hidden />
              {ui.presetHeading}
            </h2>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                gap: '0.55rem',
              }}
            >
              {PLATFORM_PRESETS.map((preset) => {
                const active = preset.id === presetId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    className={active ? 'btn primary' : 'btn'}
                    onClick={() => {
                      setPresetId(preset.id);
                      setSafetyMarginPct(preset.defaultSafetyMarginPct);
                      if (preset.id === 'custom') {
                        setCustomMbStr(String(preset.limitMb));
                      }
                    }}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      textAlign: 'start',
                      padding: '0.65rem 0.75rem',
                      height: 'auto',
                      gap: '0.18rem',
                      whiteSpace: 'normal',
                    }}
                  >
                    <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                      {presetLabel(preset.id, ui)}
                    </span>
                    <span style={{ fontSize: '0.76rem', opacity: active ? 0.92 : 0.72 }}>
                      {presetSub(preset.id, ui)}
                    </span>
                  </button>
                );
              })}
            </div>

            {presetId === 'custom' && (
              <label className="stack" style={{ gap: '0.3rem' }}>
                <span>{ui.customMbLabel}</span>
                <input
                  type="number"
                  min={MIN_TARGET_MB}
                  max={MAX_TARGET_MB}
                  step="0.5"
                  value={customMbStr}
                  onChange={(e) => setCustomMbStr(e.target.value)}
                  dir="ltr"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                />
              </label>
            )}

            <Range
              label={ui.safetyMarginLabel}
              value={safetyMarginPct}
              min={MIN_SAFETY_MARGIN_PCT}
              max={MAX_SAFETY_MARGIN_PCT}
              step={1}
              unit="%"
              onChange={setSafetyMarginPct}
            />
          </section>

          {/* Trim, Audio & Resolution */}
          <section className="panel stack">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, fontSize: '1.05rem' }}>
              <IconScissors size={19} aria-hidden />
              {ui.tuningHeading}
            </h2>

            {!source ? (
              <label className="stack" style={{ gap: '0.3rem' }}>
                <span className="row">
                  <span>{ui.durationLabel}</span>
                  {budget && (
                    <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {ui.durationMaxHint} {budget.tier.label}: {fmtFixed(lang, budget.maxDurationSharpSec, 1)} {ui.unitSec}
                    </span>
                  )}
                </span>
                <input
                  type="number"
                  min={0.5}
                  max={14400}
                  step="0.5"
                  value={manualDurationStr}
                  onChange={(e) => setManualDurationStr(e.target.value)}
                  dir="ltr"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                />
              </label>
            ) : (
              <div className="stack" style={{ gap: '0.6rem' }}>
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                  <strong>{ui.trimHeading}</strong>
                  <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ui.effectiveLengthLabel}: {fmtFixed(lang, Math.max(0.5, trimEndSec - trimStartSec), 1)} {ui.unitSec}
                  </span>
                </div>
                <div className="meta" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <IconInfoCircle size={15} aria-hidden />
                  <span>{ui.trimTip}</span>
                </div>
                <Range
                  label={ui.trimStartLabel}
                  value={Number(trimStartSec.toFixed(1))}
                  min={0}
                  max={Math.max(0, Number((source.durationSec - 0.5).toFixed(1)))}
                  step={0.1}
                  unit={` ${ui.unitSec}`}
                  onChange={(val) => {
                    const nextStart = clamp(val, 0, Math.max(0, source.durationSec - 0.5));
                    setTrimStartSec(nextStart);
                    if (trimEndSec - nextStart < 0.5) {
                      setTrimEndSec(Math.min(source.durationSec, nextStart + 0.5));
                    }
                  }}
                />
                <Range
                  label={ui.trimEndLabel}
                  value={Number(trimEndSec.toFixed(1))}
                  min={Math.min(source.durationSec, 0.5)}
                  max={Number(source.durationSec.toFixed(1))}
                  step={0.1}
                  unit={` ${ui.unitSec}`}
                  onChange={(val) => {
                    const nextEnd = clamp(val, 0.5, source.durationSec);
                    setTrimEndSec(nextEnd);
                    if (nextEnd - trimStartSec < 0.5) {
                      setTrimStartSec(Math.max(0, nextEnd - 0.5));
                    }
                  }}
                />
              </div>
            )}

            <div className="stack" style={{ gap: '0.45rem' }}>
              <span className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                  {audioChoice === 0 ? <IconVolumeOff size={16} aria-hidden /> : <IconVolume size={16} aria-hidden />}
                  {ui.audioLabel}
                </span>
                {budget && (
                  <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtInt(lang, budget.audioKbps)} {ui.unitKbps}
                  </span>
                )}
              </span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <button
                  type="button"
                  aria-pressed={audioChoice === 'auto'}
                  className={audioChoice === 'auto' ? 'btn primary' : 'btn'}
                  onClick={() => setAudioChoice('auto')}
                >
                  {ui.audioAuto}
                </button>
                {AUDIO_BITRATE_OPTIONS.map((kbps) => (
                  <button
                    key={kbps}
                    type="button"
                    aria-pressed={audioChoice === kbps}
                    className={audioChoice === kbps ? 'btn primary' : 'btn'}
                    onClick={() => setAudioChoice(kbps)}
                  >
                    {kbps === 0 ? ui.audioMute : `${kbps} ${ui.unitKbps}`}
                  </button>
                ))}
              </div>
              {budget?.audioStarved && (
                <div className="meta" style={{ color: '#d97706', display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                  <IconAlertTriangle size={15} aria-hidden style={{ flexShrink: 0 }} />
                  <span>{ui.audioStarvedWarn}</span>
                </div>
              )}
            </div>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <label htmlFor="dvc-tier-select" style={{ fontWeight: 600 }}>{ui.tierLabel}</label>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setTierChoice('auto')}
                >
                  <IconSparkles size={15} aria-hidden />
                  {ui.tierAutoBtn}
                </button>
              </div>
              <select
                id="dvc-tier-select"
                value={tierChoice}
                onChange={(e) => setTierChoice(e.target.value as TierId | 'auto')}
                dir="ltr"
              >
                <option value="auto">
                  {budget
                    ? `${ui.tierAutoOption} (${budget.recommendedTier.label})`
                    : ui.tierAutoOption}
                </option>
                {budget?.tiers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {`${t.label} — ${t.width}×${t.height} (${fmtFixed(lang, t.bpp, 3)} BPP)`}
                  </option>
                ))}
              </select>
            </div>
          </section>
        </div>

        {/* Right column: Telemetry + Offline Encoder + FFmpeg */}
        <div className="stack">
          {/* BPP Gauge & Budget Split Chart */}
          <section className="panel stack">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, fontSize: '1.05rem' }}>
              <IconClock size={19} aria-hidden />
              {ui.telemetryHeading}
            </h2>

            {budget ? (
              <>
                <BppGaugeSvg
                  bpp={budget.bpp}
                  rating={budget.qualityRating}
                  ariaLabel={ui.gaugeAria}
                  formattedBpp={`${fmtFixed(lang, budget.bpp, 3)} BPP`}
                  ratingText={qualityLabel(budget.qualityRating, ui)}
                />

                <div className="stack" style={{ gap: '0.5rem' }}>
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                    <strong>{ui.budgetSummaryLine}</strong>
                    <span dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatBytes(lang, budget.estimatedTotalBytes)} {ui.budgetOfLimit}{' '}
                      {formatBytes(lang, budget.limitBytes)}
                    </span>
                  </div>

                  <BudgetSplitSvg
                    videoShare={budget.videoShare}
                    audioShare={budget.audioShare}
                    overheadShare={budget.overheadShare}
                    headroomShare={budget.headroomShare}
                    ariaLabel={ui.budgetAria}
                  />

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                      gap: '0.45rem 0.75rem',
                      fontSize: '0.84rem',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span style={{ width: 10, height: 10, borderRadius: 3, background: '#6366f1', flexShrink: 0 }} />
                      <span>{ui.legendVideo}:</span>
                      <strong dir="ltr">{formatPercent(lang, budget.videoShare)}</strong>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span style={{ width: 10, height: 10, borderRadius: 3, background: '#0ea5e9', flexShrink: 0 }} />
                      <span>{ui.legendAudio}:</span>
                      <strong dir="ltr">{formatPercent(lang, budget.audioShare)}</strong>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span style={{ width: 10, height: 10, borderRadius: 3, background: '#f59e0b', flexShrink: 0 }} />
                      <span>{ui.legendOverhead}:</span>
                      <strong dir="ltr">{formatPercent(lang, budget.overheadShare)}</strong>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span style={{ width: 10, height: 10, borderRadius: 3, background: '#10b981', opacity: 0.7, flexShrink: 0 }} />
                      <span>{ui.legendHeadroom}:</span>
                      <strong dir="ltr">{formatBytes(lang, budget.remainingHeadroomBytes)}</strong>
                    </div>
                  </div>

                  {budget.clamped && (
                    <div className="meta" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <IconInfoCircle size={15} aria-hidden style={{ flexShrink: 0 }} />
                      <span>{ui.clampedNotice}</span>
                    </div>
                  )}
                </div>

                {/* Tier Matrix */}
                <div className="stack" style={{ gap: '0.4rem' }}>
                  <h3 style={{ margin: 0, fontSize: '0.95rem' }}>{ui.matrixHeading}</h3>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colTier}</th>
                          <th>{ui.colDimensions}</th>
                          <th>{ui.colBpp}</th>
                          <th>{ui.colQuality}</th>
                          <th>{ui.colAction}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {budget.tiers.map((row) => {
                          const isSelected = budget.tier.id === row.id;
                          return (
                            <tr key={row.id}>
                              <td dir="ltr" style={{ fontWeight: 600 }}>
                                {row.label}{' '}
                                {row.recommended && (
                                  <span
                                    className="meta"
                                    style={{
                                      color: '#059669',
                                      fontWeight: 700,
                                      fontSize: '0.75rem',
                                    }}
                                  >
                                    ({ui.tierRecommendedTag})
                                  </span>
                                )}
                              </td>
                              <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                {row.width}×{row.height}
                              </td>
                              <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                {fmtFixed(lang, row.bpp, 3)}
                              </td>
                              <td style={{ color: qualityColor(row.rating), fontWeight: 600 }}>
                                {qualityLabel(row.rating, ui, true)}
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className={isSelected ? 'btn primary' : 'btn'}
                                  style={{ padding: '0.25rem 0.6rem', fontSize: '0.8rem' }}
                                  onClick={() => setTierChoice(row.id)}
                                >
                                  {isSelected ? (
                                    <>
                                      <IconCheck size={14} aria-hidden />
                                      {ui.selectedTag}
                                    </>
                                  ) : (
                                    ui.useTierBtn
                                  )}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : (
              <p className="meta" style={{ margin: 0 }}>{budgetError}</p>
            )}
          </section>

          {/* Offline Browser Re-Encoder */}
          <section className="panel stack">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, fontSize: '1.05rem' }}>
              <IconPlayerPlay size={19} aria-hidden />
              {ui.encoderHeading}
            </h2>
            <p className="meta" style={{ margin: 0 }}>{ui.encoderHint}</p>

            {!encoderSupported && (
              <div
                role="alert"
                className="meta"
                style={{ color: '#d97706', display: 'flex', gap: '0.4rem', alignItems: 'center' }}
              >
                <IconAlertTriangle size={16} aria-hidden style={{ flexShrink: 0 }} />
                <span>{ui.mediaRecorderUnsupported}</span>
              </div>
            )}

            {!source ? (
              <p className="meta" style={{ margin: 0 }}>{ui.noVideoForEncode}</p>
            ) : (
              <>
                <div className="pair" style={{ alignItems: 'start', gap: '0.75rem' }}>
                  <div className="stack" style={{ gap: '0.3rem' }}>
                    <span className="meta">{ui.sourcePreviewLabel}</span>
                    <video
                      src={source.url}
                      controls
                      playsInline
                      style={{
                        width: '100%',
                        maxHeight: '220px',
                        borderRadius: '10px',
                        background: '#0f172a',
                      }}
                    />
                  </div>
                  {encoded && (
                    <div className="stack" style={{ gap: '0.3rem' }}>
                      <span className="meta">{ui.outputPreviewLabel}</span>
                      <video
                        src={encoded.url}
                        controls
                        playsInline
                        style={{
                          width: '100%',
                          maxHeight: '220px',
                          borderRadius: '10px',
                          background: '#0f172a',
                        }}
                      />
                    </div>
                  )}
                </div>

                <div className="meta" style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                  <IconInfoCircle size={15} aria-hidden style={{ flexShrink: 0 }} />
                  <span>{ui.encodeRealtimeHint}</span>
                </div>

                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  {!encoding ? (
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => void handleCompressOffline()}
                      disabled={!budget || !encoderSupported || generatingDemo}
                    >
                      <IconPlayerPlay size={16} aria-hidden />
                      {ui.compressBtn}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn"
                      onClick={handleCancelEncode}
                    >
                      <IconPlayerStop size={16} aria-hidden />
                      {ui.cancelBtn}
                    </button>
                  )}
                </div>

                {encoding && (
                  <div className="stack" style={{ gap: '0.35rem' }}>
                    <div className="row">
                      <span className="meta">{ui.encodingStatus}</span>
                      <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatPercent(lang, encodeProgress)}
                      </strong>
                    </div>
                    <div
                      role="progressbar"
                      aria-valuenow={Math.round(encodeProgress * 100)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={ui.encodingStatus}
                      style={{
                        width: '100%',
                        height: '10px',
                        borderRadius: '999px',
                        background: 'rgba(148,163,184,0.28)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.round(encodeProgress * 100)}%`,
                          height: '100%',
                          background: '#6366f1',
                          transition: 'width 0.12s linear',
                        }}
                      />
                    </div>
                  </div>
                )}

                {encoded && (
                  <div
                    className="panel stack"
                    style={{
                      gap: '0.6rem',
                      borderColor: encoded.underLimit ? '#10b981' : '#f59e0b',
                    }}
                  >
                    <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                      <strong
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          color: encoded.underLimit ? '#059669' : '#d97706',
                        }}
                      >
                        {encoded.underLimit ? (
                          <IconCircleCheck size={19} aria-hidden />
                        ) : (
                          <IconAlertTriangle size={19} aria-hidden />
                        )}
                        {encoded.underLimit ? ui.resultPassBadge : ui.resultOverBadge}
                      </strong>
                      <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {encoded.width}×{encoded.height} • {formatDurationCompact(encoded.durationSec)}
                      </span>
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
                        gap: '0.5rem',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      <div>
                        <div className="meta">{ui.resultSizeLabel}</div>
                        <strong dir="ltr">{formatBytes(lang, encoded.sizeBytes)}</strong>
                      </div>
                      <div>
                        <div className="meta">{ui.resultLimitLabel}</div>
                        <strong dir="ltr">{formatBytes(lang, limitDisplayBytes)}</strong>
                      </div>
                      <div>
                        <div className="meta">{ui.resultSavedLabel}</div>
                        <strong dir="ltr">{formatPercent(lang, Math.max(0, savedFraction))}</strong>
                      </div>
                      <div>
                        <div className="meta">{ui.resultCodecLabel}</div>
                        <strong dir="ltr" style={{ fontSize: '0.82rem' }}>{encoded.mimeType.split(';')[0]}</strong>
                      </div>
                    </div>

                    {!encoded.underLimit && (
                      <p className="meta" style={{ margin: 0, color: '#d97706' }}>{ui.resultOverHint}</p>
                    )}

                    <div className="actions">
                      <button
                        type="button"
                        className="btn primary"
                        onClick={handleDownloadEncoded}
                      >
                        <IconDownload size={16} aria-hidden />
                        {ui.downloadCompressedBtn}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* 2-Pass FFmpeg Command Panel */}
          <section className="panel stack">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, fontSize: '1.05rem' }}>
              <IconTerminal2 size={19} aria-hidden />
              {ui.ffmpegHeading}
            </h2>
            <p className="meta" style={{ margin: 0 }}>{ui.ffmpegHint}</p>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <div className="actions" style={{ gap: '0.4rem' }}>
                <button
                  type="button"
                  aria-pressed={ffmpegCodec === 'h264'}
                  className={ffmpegCodec === 'h264' ? 'btn primary' : 'btn'}
                  onClick={() => setFfmpegCodec('h264')}
                >
                  {ui.codecH264}
                </button>
                <button
                  type="button"
                  aria-pressed={ffmpegCodec === 'vp9'}
                  className={ffmpegCodec === 'vp9' ? 'btn primary' : 'btn'}
                  onClick={() => setFfmpegCodec('vp9')}
                >
                  {ui.codecVp9}
                </button>
              </div>
              <div className="actions" style={{ gap: '0.4rem' }}>
                <button
                  type="button"
                  aria-pressed={ffmpegShell === 'bash'}
                  className={ffmpegShell === 'bash' ? 'btn primary' : 'btn'}
                  onClick={() => setFfmpegShell('bash')}
                >
                  {ui.shellBash}
                </button>
                <button
                  type="button"
                  aria-pressed={ffmpegShell === 'powershell'}
                  className={ffmpegShell === 'powershell' ? 'btn primary' : 'btn'}
                  onClick={() => setFfmpegShell('powershell')}
                >
                  {ui.shellPowerShell}
                </button>
              </div>
            </div>

            <pre
              className="output"
              dir="ltr"
              aria-label={ui.ffmpegAria}
              style={{
                overflowX: 'auto',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                fontVariantNumeric: 'tabular-nums',
                margin: 0,
              }}
            >
              <code>{ffmpegCommand}</code>
            </pre>

            <div className="actions">
              <Copy text={ffmpegCommand} common={common}>
                {ui.copyCommandBtn}
              </Copy>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
