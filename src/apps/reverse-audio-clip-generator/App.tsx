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
  IconArrowsExchange,
  IconCheck,
  IconCircleCheck,
  IconDownload,
  IconFlipHorizontal,
  IconInfoCircle,
  IconMusic,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconSparkles,
  IconUpload,
  IconWaveSine,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BIT_DEPTHS,
  DEFAULT_WAVEFORM_BUCKETS,
  DEMO_DURATION_SEC,
  DEMO_SAMPLE_RATE,
  MAX_FILE_BYTES,
  MAX_MICRO_FADE_MS,
  MIN_TRIMMED_DURATION_SEC,
  SPEED_PRESETS,
  TRANSFORM_MODES,
  clamp,
  createDefaultConfig,
  encodeWavPcm,
  generateDemoChimeArpeggio,
  parseWavHeader,
  processReverseAudio,
  validateReverseConfig,
  type BitDepth,
  type ReverseConfig,
  type TransformMode,
  type ValidationErrorCode,
  type WaveformBucket,
} from './reverseDsp';

type AudioWindow = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

type AudioSourceData = {
  kind: 'demo' | 'file';
  name: string;
  channels: Float32Array[];
  sampleRate: number;
};

type PlaybackTarget = 'none' | 'forward' | 'transformed';

const SVG_W = 640;
const SVG_H = 148;
const SVG_PAD_X = 14;
const SVG_PAD_Y = 18;

const MODE_COLORS: Record<TransformMode, string> = {
  reverse: '#7c3aed',
  pingPong: '#0284c7',
  reversePong: '#d97706',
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

function fmtSigned(lang: AppProps['lang'], value: number, digits = 2): string {
  const absText = fmtFixed(lang, Math.abs(value), digits);
  if (value > 0.0005) return `+${absText}`;
  if (value < -0.0005) return `-${absText}`;
  return absText;
}

function roundToStep(value: number, step = 0.01): number {
  return Math.round(value / step) * step;
}

function slugifyFileName(name: string): string {
  const stripped = name.replace(/\.[^.]+$/, '');
  const cleaned = stripped
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'reversed-clip';
}

function modeLabel(mode: TransformMode, ui: Record<string, string>): string {
  if (mode === 'reverse') return ui.modeReverse;
  if (mode === 'pingPong') return ui.modePingPong;
  return ui.modeReversePong;
}

function modeDesc(mode: TransformMode, ui: Record<string, string>): string {
  if (mode === 'reverse') return ui.modeReverseDesc;
  if (mode === 'pingPong') return ui.modePingPongDesc;
  return ui.modeReversePongDesc;
}

function modeDirectionLabel(mode: TransformMode, ui: Record<string, string>): string {
  if (mode === 'reverse') return ui.directionReverse;
  if (mode === 'pingPong') return ui.directionPingPong;
  return ui.directionReversePong;
}

function errorCodeMessage(code: ValidationErrorCode, ui: Record<string, string>): string {
  if (code === 'invalid_trim_range') return ui.errInvalidTrimRange;
  if (code === 'trim_too_short') return ui.errTrimTooShort;
  if (code === 'invalid_mode') return ui.errInvalidMode;
  if (code === 'invalid_speed') return ui.errInvalidSpeed;
  if (code === 'invalid_micro_fade') return ui.errInvalidMicroFade;
  if (code === 'invalid_normalize_target') return ui.errInvalidNormalize;
  if (code === 'invalid_bit_depth') return ui.errInvalidBitDepth;
  return ui.errGeneric;
}

function buildWaveformPath(
  buckets: readonly WaveformBucket[],
  width: number,
  height: number,
  padX: number,
  padY: number,
): string {
  if (buckets.length === 0) return '';
  const plotW = Math.max(1, width - padX * 2);
  const centerY = height / 2;
  const maxHalfH = Math.max(1, centerY - padY);
  const stepX = buckets.length > 1 ? plotW / (buckets.length - 1) : plotW;

  const upper: string[] = [];
  const lower: string[] = [];

  for (let i = 0; i < buckets.length; i++) {
    const x = padX + i * stepX;
    const maxV = clamp(buckets[i].max, -1, 1);
    const minV = clamp(buckets[i].min, -1, 1);
    const yTop = centerY - maxV * maxHalfH;
    const yBot = centerY - minV * maxHalfH;
    upper.push(`${x.toFixed(1)},${yTop.toFixed(1)}`);
    lower.push(`${x.toFixed(1)},${yBot.toFixed(1)}`);
  }
  lower.reverse();
  return `M${upper.join('L')}L${lower.join('L')}Z`;
}

function buildRmsPath(
  buckets: readonly WaveformBucket[],
  width: number,
  height: number,
  padX: number,
  padY: number,
): string {
  if (buckets.length === 0) return '';
  const plotW = Math.max(1, width - padX * 2);
  const centerY = height / 2;
  const maxHalfH = Math.max(1, centerY - padY);
  const stepX = buckets.length > 1 ? plotW / (buckets.length - 1) : plotW;

  const upper: string[] = [];
  const lower: string[] = [];

  for (let i = 0; i < buckets.length; i++) {
    const x = padX + i * stepX;
    const rmsV = clamp(buckets[i].rms, 0, 1);
    upper.push(`${x.toFixed(1)},${(centerY - rmsV * maxHalfH).toFixed(1)}`);
    lower.push(`${x.toFixed(1)},${(centerY + rmsV * maxHalfH).toFixed(1)}`);
  }
  lower.reverse();
  return `M${upper.join('L')}L${lower.join('L')}Z`;
}

export default function App({ lang, ui }: AppProps) {
  const dir = getLocale(lang).dir;
  const [source, setSource] = useState<AudioSourceData>(() => {
    const demo = generateDemoChimeArpeggio(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
    return {
      kind: 'demo',
      name: ui.demoTrackName,
      channels: demo.channels,
      sampleRate: demo.sampleRate,
    };
  });
  const [config, setConfig] = useState<ReverseConfig>(() => createDefaultConfig(DEMO_DURATION_SEC));
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isDecoding, setIsDecoding] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [playingTarget, setPlayingTarget] = useState<PlaybackTarget>('none');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeNodeRef = useRef<AudioBufferSourceNode | null>(null);

  const sourceDurationSec = useMemo(() => {
    if (source.channels.length === 0 || source.sampleRate <= 0) return 0;
    return source.channels[0].length / source.sampleRate;
  }, [source.channels, source.sampleRate]);

  const isStereo = source.channels.length >= 2;
  const accentColor = MODE_COLORS[config.mode];

  const validation = useMemo(
    () => validateReverseConfig(config, sourceDurationSec),
    [config, sourceDurationSec],
  );

  const processed = useMemo(() => {
    if (!validation.ok) return null;
    try {
      return processReverseAudio(source.channels, source.sampleRate, config, DEFAULT_WAVEFORM_BUCKETS);
    } catch {
      return null;
    }
  }, [config, source.channels, source.sampleRate, validation.ok]);

  const estimatedWavBytes = useMemo(() => {
    if (!processed) return 0;
    const bytesPerSample = config.bitDepth === 24 ? 3 : 2;
    return 44 + processed.afterMetrics.frameCount * processed.channelCount * bytesPerSample;
  }, [config.bitDepth, processed]);

  const stopPlayback = useCallback(() => {
    if (activeNodeRef.current) {
      try {
        activeNodeRef.current.onended = null;
        activeNodeRef.current.stop();
        activeNodeRef.current.disconnect();
      } catch {
        // Ignore already-stopped node errors
      }
      activeNodeRef.current = null;
    }
    setPlayingTarget('none');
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

  useEffect(() => {
    stopPlayback();
  }, [source, config, stopPlayback]);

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

  const handlePlay = useCallback(
    (target: 'forward' | 'transformed') => {
      if (playingTarget === target) {
        stopPlayback();
        return;
      }
      stopPlayback();
      setErrorMsg('');

      if (!processed) return;
      const channels =
        target === 'forward' ? processed.sourceTrimmedChannels : processed.outputChannels;
      if (channels.length === 0 || channels[0].length === 0) return;

      const ctx = ensureAudioContext();
      if (!ctx) {
        setErrorMsg(ui.audioUnsupportedError);
        return;
      }

      try {
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const frameCount = channels[0].length;
        const buffer = ctx.createBuffer(channels.length, frameCount, processed.sampleRate);
        for (let c = 0; c < channels.length; c++) {
          buffer.copyToChannel(new Float32Array(channels[c]), c);
        }
        const node = ctx.createBufferSource();
        node.buffer = buffer;
        node.connect(ctx.destination);
        node.onended = () => {
          if (activeNodeRef.current === node) {
            activeNodeRef.current = null;
            setPlayingTarget('none');
          }
        };
        activeNodeRef.current = node;
        setPlayingTarget(target);
        node.start(0);
      } catch {
        setPlayingTarget('none');
        setErrorMsg(ui.audioUnsupportedError);
      }
    },
    [ensureAudioContext, playingTarget, processed, stopPlayback, ui.audioUnsupportedError],
  );

  const handleLoadDemo = () => {
    stopPlayback();
    setErrorMsg('');
    setStatusMsg('');
    const demo = generateDemoChimeArpeggio(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
    setSource({
      kind: 'demo',
      name: ui.demoTrackName,
      channels: demo.channels,
      sampleRate: demo.sampleRate,
    });
    setConfig(createDefaultConfig(DEMO_DURATION_SEC));
  };

  const handleResetControls = () => {
    stopPlayback();
    setErrorMsg('');
    setStatusMsg('');
    setConfig(createDefaultConfig(sourceDurationSec));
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
        const bufferBytes = await file.arrayBuffer();
        const audioBuffer = await ctx.decodeAudioData(bufferBytes.slice(0));
        const channels: Float32Array[] = [];
        for (let c = 0; c < audioBuffer.numberOfChannels; c++) {
          channels.push(new Float32Array(audioBuffer.getChannelData(c)));
        }
        if (channels.length === 0 || channels[0].length === 0) {
          setErrorMsg(ui.decodeError);
          return;
        }
        const durSec = channels[0].length / audioBuffer.sampleRate;
        setSource({
          kind: 'file',
          name: file.name,
          channels,
          sampleRate: audioBuffer.sampleRate,
        });
        setConfig(createDefaultConfig(durSec));
      } catch {
        setErrorMsg(ui.decodeError);
      } finally {
        setIsDecoding(false);
      }
    },
    [ensureAudioContext, stopPlayback, ui.audioUnsupportedError, ui.decodeError, ui.fileTooLargeError],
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

  const handleTrimStartChange = (nextStart: number) => {
    setConfig((prev) => ({
      ...prev,
      trimStartSec: clamp(
        nextStart,
        0,
        Math.max(0, prev.trimEndSec - MIN_TRIMMED_DURATION_SEC),
      ),
    }));
  };

  const handleTrimEndChange = (nextEnd: number) => {
    setConfig((prev) => ({
      ...prev,
      trimEndSec: clamp(
        nextEnd,
        Math.min(sourceDurationSec, prev.trimStartSec + MIN_TRIMMED_DURATION_SEC),
        sourceDurationSec,
      ),
    }));
  };

  const handleDownloadWav = () => {
    if (!processed) return;
    setErrorMsg('');
    try {
      const wavBytes = encodeWavPcm(
        processed.outputChannels,
        processed.sampleRate,
        config.bitDepth,
        config.bitDepth === 16 && config.applyDither,
      );
      const header = parseWavHeader(wavBytes);
      if (!header.valid) {
        setErrorMsg(ui.errGeneric);
        return;
      }
      const modeTag =
        config.mode === 'reverse'
          ? 'rev'
          : config.mode === 'pingPong'
            ? 'pingpong'
            : 'revpong';
      const speedTag = config.speed === 1.0 ? '' : `-${String(config.speed).replace('.', 'p')}x`;
      const outName = `${slugifyFileName(source.name)}-${modeTag}${speedTag}-${config.bitDepth}bit.wav`;
      const blob = new Blob([new Uint8Array(wavBytes)], { type: 'audio/wav' });
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = outName;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
      setStatusMsg(
        ui.wavDownloadedStatus
          .replace('{name}', outName)
          .replace('{size}', formatBytes(lang, wavBytes.byteLength)),
      );
    } catch {
      setErrorMsg(ui.errGeneric);
    }
  };

  const plotW = SVG_W - SVG_PAD_X * 2;
  const trimStartRatio = sourceDurationSec > 0 ? clamp(config.trimStartSec / sourceDurationSec, 0, 1) : 0;
  const trimEndRatio = sourceDurationSec > 0 ? clamp(config.trimEndSec / sourceDurationSec, 0, 1) : 1;
  const trimStartX = SVG_PAD_X + trimStartRatio * plotW;
  const trimEndX = SVG_PAD_X + trimEndRatio * plotW;

  const forwardPath = useMemo(
    () => (processed ? buildWaveformPath(processed.fullSourceWaveform, SVG_W, SVG_H, SVG_PAD_X, SVG_PAD_Y) : ''),
    [processed],
  );
  const forwardRmsPath = useMemo(
    () => (processed ? buildRmsPath(processed.fullSourceWaveform, SVG_W, SVG_H, SVG_PAD_X, SVG_PAD_Y) : ''),
    [processed],
  );
  const outputPath = useMemo(
    () => (processed ? buildWaveformPath(processed.outputWaveform, SVG_W, SVG_H, SVG_PAD_X, SVG_PAD_Y) : ''),
    [processed],
  );
  const outputRmsPath = useMemo(
    () => (processed ? buildRmsPath(processed.outputWaveform, SVG_W, SVG_H, SVG_PAD_X, SVG_PAD_Y) : ''),
    [processed],
  );

  const sourcePeakX = processed
    ? trimStartX + processed.sourcePeakPositionRatio * Math.max(0, trimEndX - trimStartX)
    : SVG_PAD_X;
  const outputPeakX = processed ? SVG_PAD_X + processed.outputPeakPositionRatio * plotW : SVG_PAD_X;
  const isMirroredMode = config.mode === 'pingPong' || config.mode === 'reversePong';
  const seamX = SVG_PAD_X + plotW / 2;

  const activeErrorList = validation.ok ? [] : validation.errors;
  const channelLabel =
    source.channels.length === 1
      ? ui.unitMono
      : source.channels.length === 2
        ? ui.unitStereo
        : `${source.channels.length} ${ui.unitChannelsSuffix}`;

  const tabularStyle = {
    direction: 'ltr' as const,
    unicodeBidi: 'isolate' as const,
    fontVariantNumeric: 'tabular-nums' as const,
  };

  return (
    <div className="stack" dir={dir}>
      {/* Summary KPI bar */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(136px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div className="stat">
          <span>{ui.statSourceDuration}</span>
          <strong style={tabularStyle}>
            {fmtFixed(lang, sourceDurationSec, 2)} {ui.unitSec}
          </strong>
        </div>
        <div className="stat">
          <span>{ui.statOutputDuration}</span>
          <strong style={tabularStyle}>
            {processed ? `${fmtFixed(lang, processed.afterMetrics.durationSec, 2)} ${ui.unitSec}` : '—'}
          </strong>
        </div>
        <div className="stat">
          <span>{ui.statSpeed}</span>
          <strong style={tabularStyle}>
            {fmtFixed(lang, config.speed, config.speed === 0.75 || config.speed === 1.25 ? 2 : 1)}
            {ui.unitTimes}
          </strong>
        </div>
        <div className="stat">
          <span>{ui.statPeakAfter}</span>
          <strong style={tabularStyle}>
            {processed ? `${fmtFixed(lang, processed.afterMetrics.peakDb, 2)} ${ui.unitDbfs}` : '—'}
          </strong>
        </div>
        <div className="stat">
          <span>{ui.statRmsAfter}</span>
          <strong style={tabularStyle}>
            {processed ? `${fmtFixed(lang, processed.afterMetrics.rmsDb, 2)} ${ui.unitDbfs}` : '—'}
          </strong>
        </div>
        <div className="stat">
          <span>{ui.statWavSize}</span>
          <strong style={tabularStyle}>{processed ? formatBytes(lang, estimatedWavBytes) : '—'}</strong>
        </div>
      </div>

      {/* Main split workspace */}
      <div className="split">
        {/* Controls Column */}
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
              <IconAdjustments size={20} aria-hidden />
              {ui.controlsHeading}
            </h2>
            <button type="button" className="btn" onClick={handleResetControls}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetBtn}
            </button>
          </div>

          {/* Audio source dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            style={{
              border: `2px dashed ${isDragOver ? accentColor : 'var(--border, #cbd5e1)'}`,
              borderRadius: '12px',
              padding: '1rem',
              background: isDragOver ? 'rgba(124, 58, 237, 0.06)' : 'transparent',
              transition: 'border-color 150ms ease, background 150ms ease',
            }}
          >
            <div className="stack" style={{ gap: '0.6rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <IconMusic size={18} aria-hidden />
                  {ui.sourceHeading}
                </strong>
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                  <IconCircleCheck size={14} aria-hidden />
                  {ui.localBadge}
                </span>
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {ui.sourceHint}
              </p>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={isDecoding}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <IconUpload size={16} aria-hidden />
                  {ui.chooseFileBtn}
                </button>
                <button type="button" className="btn" disabled={isDecoding} onClick={handleLoadDemo}>
                  <IconSparkles size={16} aria-hidden />
                  {ui.loadDemoBtn}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {ui.dropHint}
              </p>
              <div
                className="meta"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '0.45rem',
                  paddingTop: '0.25rem',
                }}
              >
                <span>{ui.activeSourceLabel}</span>
                <strong>{source.name}</strong>
                <span>·</span>
                <span>{source.kind === 'demo' ? ui.demoSourceBadge : ui.fileSourceBadge}</span>
                <span>·</span>
                <span style={tabularStyle}>
                  {fmtFixed(lang, source.sampleRate / 1000, 1)} {ui.unitKhz} · {channelLabel}
                </span>
              </div>
              {isDecoding && (
                <p className="meta" role="status" style={{ margin: 0 }}>
                  {ui.decodingStatus}
                </p>
              )}
            </div>
          </div>

          {/* Transform Mode Selector */}
          <div className="stack" style={{ gap: '0.5rem' }}>
            <strong>{ui.modeHeading}</strong>
            <div className="stack" style={{ gap: '0.45rem' }}>
              {TRANSFORM_MODES.map((m) => {
                const active = config.mode === m;
                const ModeIcon =
                  m === 'reverse'
                    ? IconFlipHorizontal
                    : m === 'pingPong'
                      ? IconArrowsExchange
                      : IconSparkles;
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setConfig((prev) => ({ ...prev, mode: m }))}
                    className="btn"
                    style={{
                      justifyContent: 'flex-start',
                      textAlign: 'start',
                      padding: '0.65rem 0.85rem',
                      borderColor: active ? MODE_COLORS[m] : undefined,
                      background: active ? `${MODE_COLORS[m]}14` : undefined,
                      height: 'auto',
                      whiteSpace: 'normal',
                    }}
                  >
                    <span
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.6rem',
                        width: '100%',
                      }}
                    >
                      <span style={{ color: active ? MODE_COLORS[m] : undefined, flexShrink: 0, marginTop: '2px' }}>
                        <ModeIcon size={18} aria-hidden />
                      </span>
                      <span style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', minWidth: 0 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}>
                          {modeLabel(m, ui)}
                          {active && <IconCheck size={14} aria-hidden />}
                        </span>
                        <span className="meta" style={{ fontWeight: 400, lineHeight: 1.35 }}>
                          {modeDesc(m, ui)}
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Trim Range */}
          <div className="stack" style={{ gap: '0.5rem' }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong>{ui.trimHeading}</strong>
              <button
                type="button"
                className="btn"
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    trimStartSec: 0,
                    trimEndSec: sourceDurationSec,
                  }))
                }
              >
                {ui.trimResetBtn}
              </button>
            </div>
            <div className="pair">
              <Range
                label={ui.trimStartLabel}
                value={roundToStep(config.trimStartSec, 0.01)}
                min={0}
                max={Math.max(0, roundToStep(sourceDurationSec - MIN_TRIMMED_DURATION_SEC, 0.01))}
                step={0.01}
                unit={` ${ui.unitSec}`}
                onChange={handleTrimStartChange}
              />
              <Range
                label={ui.trimEndLabel}
                value={roundToStep(config.trimEndSec, 0.01)}
                min={Math.min(sourceDurationSec, roundToStep(MIN_TRIMMED_DURATION_SEC, 0.01))}
                max={Math.max(MIN_TRIMMED_DURATION_SEC, roundToStep(sourceDurationSec, 0.01))}
                step={0.01}
                unit={` ${ui.unitSec}`}
                onChange={handleTrimEndChange}
              />
            </div>
            <div className="meta" style={tabularStyle}>
              {ui.trimRangeSummary}: {fmtFixed(lang, config.trimStartSec, 2)}–
              {fmtFixed(lang, config.trimEndSec, 2)} {ui.unitSec} (
              {fmtFixed(lang, Math.max(0, config.trimEndSec - config.trimStartSec), 2)} {ui.unitSec})
            </div>
          </div>

          {/* Speed / Pitch Presets */}
          <div className="stack" style={{ gap: '0.45rem' }}>
            <strong>{ui.speedHeading}</strong>
            <p className="meta" style={{ margin: 0 }}>
              {ui.speedHint}
            </p>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(64px, 1fr))',
                gap: '0.4rem',
              }}
            >
              {SPEED_PRESETS.map((spd) => {
                const active = Math.abs(config.speed - spd) < 0.001;
                return (
                  <button
                    key={spd}
                    type="button"
                    aria-pressed={active}
                    className={active ? 'btn primary' : 'btn'}
                    style={{
                      ...tabularStyle,
                      justifyContent: 'center',
                      padding: '0.45rem 0.5rem',
                    }}
                    onClick={() => setConfig((prev) => ({ ...prev, speed: spd }))}
                  >
                    {fmtFixed(lang, spd, spd === 0.75 || spd === 1.25 ? 2 : 1)}
                    {ui.unitTimes}
                  </button>
                );
              })}
            </div>
          </div>

          {/* De-click Micro-Fade */}
          <div className="stack" style={{ gap: '0.4rem' }}>
            <strong>{ui.microFadeHeading}</strong>
            <Range
              label={ui.microFadeLabel}
              value={Math.round(config.microFadeMs)}
              min={0}
              max={MAX_MICRO_FADE_MS}
              step={1}
              unit={` ${ui.unitMs}`}
              onChange={(val) => setConfig((prev) => ({ ...prev, microFadeMs: val }))}
            />
            <p className="meta" style={{ margin: 0 }}>
              {ui.microFadeHint}{' '}
              {processed && (
                <span style={tabularStyle}>
                  ({ui.microFadeFramesNote} {fmtInt(lang, processed.appliedFadeFrames)}{' '}
                  {ui.unitFrames})
                </span>
              )}
            </p>
          </div>

          {/* Stereo & Mastering */}
          <div className="stack" style={{ gap: '0.55rem' }}>
            <strong>{ui.stereoHeading}</strong>

            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.55rem',
                cursor: isStereo ? 'pointer' : 'not-allowed',
                opacity: isStereo ? 1 : 0.65,
              }}
            >
              <input
                type="checkbox"
                checked={config.swapChannels && isStereo}
                disabled={!isStereo}
                onChange={(e) => setConfig((prev) => ({ ...prev, swapChannels: e.target.checked }))}
                style={{ marginTop: '0.2rem' }}
              />
              <span style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                <span style={{ fontWeight: 600 }}>{ui.swapChannelsLabel}</span>
                <span className="meta">{isStereo ? ui.swapChannelsHint : ui.swapMonoNote}</span>
              </span>
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.55rem',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={config.normalizePeak}
                onChange={(e) => setConfig((prev) => ({ ...prev, normalizePeak: e.target.checked }))}
                style={{ marginTop: '0.2rem' }}
              />
              <span style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                <span style={{ fontWeight: 600 }}>{ui.normalizeLabel}</span>
                <span className="meta">
                  {ui.normalizeHint}
                  {config.normalizePeak && processed && (
                    <span style={{ ...tabularStyle, display: 'inline-block', marginInlineStart: '0.35rem', fontWeight: 600 }}>
                      {ui.appliedGainNote} {fmtSigned(lang, processed.appliedGainDb, 2)} {ui.unitDb}
                    </span>
                  )}
                </span>
              </span>
            </label>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.bitDepthLabel}
              </span>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                {BIT_DEPTHS.map((depth: BitDepth) => {
                  const active = config.bitDepth === depth;
                  return (
                    <button
                      key={depth}
                      type="button"
                      aria-pressed={active}
                      className={active ? 'btn primary' : 'btn'}
                      onClick={() => setConfig((prev) => ({ ...prev, bitDepth: depth }))}
                    >
                      {depth === 16 ? ui.bitDepth16 : ui.bitDepth24}
                    </button>
                  );
                })}
              </div>
            </div>

            {config.bitDepth === 16 && (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.55rem',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={config.applyDither}
                  onChange={(e) => setConfig((prev) => ({ ...prev, applyDither: e.target.checked }))}
                  style={{ marginTop: '0.2rem' }}
                />
                <span style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                  <span style={{ fontWeight: 600 }}>{ui.ditherLabel}</span>
                  <span className="meta">{ui.ditherHint}</span>
                </span>
              </label>
            )}
          </div>
        </section>

        {/* Preview, Dual Waveforms & Export Column */}
        <section className="panel stack" style={{ minWidth: 0 }}>
          {/* Alerts */}
          {(errorMsg || activeErrorList.length > 0) && (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.5rem',
                padding: '0.75rem 0.9rem',
                borderRadius: '10px',
                border: '1px solid #ef4444',
                background: 'rgba(239, 68, 68, 0.08)',
              }}
            >
              <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0, marginTop: '2px' }} />
              <div className="stack" style={{ gap: '0.2rem' }}>
                {errorMsg && <span>{errorMsg}</span>}
                {activeErrorList.map((code) => (
                  <span key={code}>{errorCodeMessage(code, ui)}</span>
                ))}
              </div>
            </div>
          )}

          {/* Playback & Download */}
          <div className="stack" style={{ gap: '0.6rem' }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
                <IconWaveSine size={20} aria-hidden />
                {ui.playbackHeading}
              </h2>
              <span
                className="meta"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
              >
                <IconCircleCheck size={14} aria-hidden />
                {ui.wavHeaderVerified}
              </span>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.abHint}
            </p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                disabled={!processed}
                onClick={() => handlePlay('forward')}
              >
                {playingTarget === 'forward' ? (
                  <IconPlayerStop size={17} aria-hidden />
                ) : (
                  <IconPlayerPlay size={17} aria-hidden />
                )}
                {playingTarget === 'forward' ? ui.stopBtn : ui.playForwardBtn}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!processed}
                style={{
                  borderColor: processed ? accentColor : undefined,
                  color: playingTarget === 'transformed' ? accentColor : undefined,
                }}
                onClick={() => handlePlay('transformed')}
              >
                {playingTarget === 'transformed' ? (
                  <IconPlayerStop size={17} aria-hidden />
                ) : (
                  <IconPlayerPlay size={17} aria-hidden />
                )}
                {playingTarget === 'transformed' ? ui.stopBtn : ui.playTransformedBtn}
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={!processed}
                onClick={handleDownloadWav}
              >
                <IconDownload size={17} aria-hidden />
                {ui.downloadWavBtn}
              </button>
            </div>
            {(playingTarget !== 'none' || statusMsg) && (
              <p
                className="meta"
                role="status"
                style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <IconInfoCircle size={15} aria-hidden />
                {playingTarget === 'forward'
                  ? ui.playingForwardStatus
                  : playingTarget === 'transformed'
                    ? ui.playingTransformedStatus
                    : statusMsg}
              </p>
            )}
            {processed && (
              <div className="output" style={{ ...tabularStyle, fontSize: '0.88rem' }}>
                {ui.headerSummaryLabel} RIFF/WAVE PCM {config.bitDepth}-bit ·{' '}
                {fmtFixed(lang, processed.sampleRate / 1000, 1)} {ui.unitKhz} · {channelLabel} ·{' '}
                {formatBytes(lang, estimatedWavBytes)}
              </div>
            )}
          </div>

          {/* Dual Waveforms */}
          <div className="stack" style={{ gap: '0.7rem' }}>
            <div className="stack" style={{ gap: '0.2rem' }}>
              <h3 style={{ margin: 0 }}>{ui.waveformHeading}</h3>
              <p className="meta" style={{ margin: 0 }}>
                {ui.waveformSubtitle}
              </p>
            </div>

            {/* Forward source SVG */}
            <div className="stack" style={{ gap: '0.3rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <strong style={{ fontSize: '0.92rem' }}>{ui.forwardWaveTitle}</strong>
                <span className="meta" style={{ ...tabularStyle, fontSize: '0.82rem' }}>
                  {ui.directionForward}
                  {processed
                    ? ` · ${ui.peakPosLabel} ${formatPercent(lang, processed.sourcePeakPositionRatio)}`
                    : ''}
                </span>
              </div>
              <div
                style={{
                  border: '1px solid var(--border, #e2e8f0)',
                  borderRadius: '10px',
                  overflow: 'hidden',
                  background: 'var(--bg-subtle, rgba(148,163,184,0.08))',
                }}
              >
                <svg
                  viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                  role="img"
                  aria-label={ui.forwardWaveAria}
                  style={{ width: '100%', height: 'auto', display: 'block', direction: 'ltr' }}
                >
                  {/* Center axis */}
                  <line
                    x1={SVG_PAD_X}
                    y1={SVG_H / 2}
                    x2={SVG_W - SVG_PAD_X}
                    y2={SVG_H / 2}
                    stroke="#94a3b8"
                    strokeOpacity={0.45}
                    strokeWidth={1}
                  />
                  {/* Waveform fill + RMS core */}
                  {forwardPath && (
                    <path d={forwardPath} fill="#64748b" fillOpacity={0.38} stroke="#475569" strokeWidth={0.8} />
                  )}
                  {forwardRmsPath && <path d={forwardRmsPath} fill="#475569" fillOpacity={0.42} />}
                  {/* Left & right trim masks */}
                  {trimStartRatio > 0.001 && (
                    <rect
                      x={SVG_PAD_X}
                      y={0}
                      width={Math.max(0, trimStartX - SVG_PAD_X)}
                      height={SVG_H}
                      fill="#0f172a"
                      fillOpacity={0.28}
                    />
                  )}
                  {trimEndRatio < 0.999 && (
                    <rect
                      x={trimEndX}
                      y={0}
                      width={Math.max(0, SVG_W - SVG_PAD_X - trimEndX)}
                      height={SVG_H}
                      fill="#0f172a"
                      fillOpacity={0.28}
                    />
                  )}
                  {/* Trim boundary lines */}
                  <line x1={trimStartX} y1={0} x2={trimStartX} y2={SVG_H} stroke="#0f172a" strokeDasharray="4 3" strokeWidth={1.2} />
                  <line x1={trimEndX} y1={0} x2={trimEndX} y2={SVG_H} stroke="#0f172a" strokeDasharray="4 3" strokeWidth={1.2} />
                  {/* Forward direction arrow */}
                  <line x1={SVG_PAD_X + 10} y1={11} x2={SVG_PAD_X + 74} y2={11} stroke="#475569" strokeWidth={1.6} />
                  <polygon
                    points={`${SVG_PAD_X + 74},7 ${SVG_PAD_X + 82},11 ${SVG_PAD_X + 74},15`}
                    fill="#475569"
                  />
                  {/* Peak marker */}
                  {processed && (
                    <g>
                      <line
                        x1={sourcePeakX}
                        y1={SVG_PAD_Y - 4}
                        x2={sourcePeakX}
                        y2={SVG_H - SVG_PAD_Y + 4}
                        stroke="#ef4444"
                        strokeWidth={1.4}
                        strokeDasharray="3 2"
                      />
                      <circle cx={sourcePeakX} cy={SVG_PAD_Y - 4} r={3.5} fill="#ef4444" />
                    </g>
                  )}
                </svg>
              </div>
            </div>

            {/* Transformed output SVG */}
            <div className="stack" style={{ gap: '0.3rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <strong style={{ fontSize: '0.92rem', color: accentColor }}>
                  {ui.transformedWaveTitle} — {modeLabel(config.mode, ui)}
                </strong>
                <span className="meta" style={{ ...tabularStyle, fontSize: '0.82rem' }}>
                  {modeDirectionLabel(config.mode, ui)}
                  {processed
                    ? ` · ${ui.peakPosLabel} ${formatPercent(lang, processed.outputPeakPositionRatio)}`
                    : ''}
                </span>
              </div>
              <div
                style={{
                  border: `1px solid ${accentColor}55`,
                  borderRadius: '10px',
                  overflow: 'hidden',
                  background: `${accentColor}0a`,
                }}
              >
                <svg
                  viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                  role="img"
                  aria-label={ui.transformedWaveAria}
                  style={{ width: '100%', height: 'auto', display: 'block', direction: 'ltr' }}
                >
                  {/* Center axis */}
                  <line
                    x1={SVG_PAD_X}
                    y1={SVG_H / 2}
                    x2={SVG_W - SVG_PAD_X}
                    y2={SVG_H / 2}
                    stroke={accentColor}
                    strokeOpacity={0.35}
                    strokeWidth={1}
                  />
                  {/* Waveform fill + RMS core */}
                  {outputPath && (
                    <path d={outputPath} fill={accentColor} fillOpacity={0.38} stroke={accentColor} strokeWidth={0.85} />
                  )}
                  {outputRmsPath && <path d={outputRmsPath} fill={accentColor} fillOpacity={0.44} />}
                  {/* Mirror seam line for Ping-Pong / Reverse-Pong */}
                  {isMirroredMode && (
                    <line
                      x1={seamX}
                      y1={0}
                      x2={seamX}
                      y2={SVG_H}
                      stroke="#0f172a"
                      strokeOpacity={0.65}
                      strokeWidth={1.4}
                      strokeDasharray="5 3"
                    />
                  )}
                  {/* Direction arrow(s) */}
                  {config.mode === 'reverse' && (
                    <g>
                      <line x1={SVG_W - SVG_PAD_X - 10} y1={11} x2={SVG_W - SVG_PAD_X - 74} y2={11} stroke={accentColor} strokeWidth={1.6} />
                      <polygon
                        points={`${SVG_W - SVG_PAD_X - 74},7 ${SVG_W - SVG_PAD_X - 82},11 ${SVG_W - SVG_PAD_X - 74},15`}
                        fill={accentColor}
                      />
                    </g>
                  )}
                  {config.mode === 'pingPong' && (
                    <g>
                      <line x1={SVG_PAD_X + 10} y1={11} x2={seamX - 18} y2={11} stroke={accentColor} strokeWidth={1.5} />
                      <polygon points={`${seamX - 18},7 ${seamX - 10},11 ${seamX - 18},15`} fill={accentColor} />
                      <line x1={SVG_W - SVG_PAD_X - 10} y1={11} x2={seamX + 18} y2={11} stroke={accentColor} strokeWidth={1.5} />
                      <polygon points={`${seamX + 18},7 ${seamX + 10},11 ${seamX + 18},15`} fill={accentColor} />
                    </g>
                  )}
                  {config.mode === 'reversePong' && (
                    <g>
                      <line x1={seamX - 10} y1={11} x2={SVG_PAD_X + 18} y2={11} stroke={accentColor} strokeWidth={1.5} />
                      <polygon points={`${SVG_PAD_X + 18},7 ${SVG_PAD_X + 10},11 ${SVG_PAD_X + 18},15`} fill={accentColor} />
                      <line x1={seamX + 10} y1={11} x2={SVG_W - SVG_PAD_X - 18} y2={11} stroke={accentColor} strokeWidth={1.5} />
                      <polygon points={`${SVG_W - SVG_PAD_X - 18},7 ${SVG_W - SVG_PAD_X - 10},11 ${SVG_W - SVG_PAD_X - 18},15`} fill={accentColor} />
                    </g>
                  )}
                  {/* Peak marker */}
                  {processed && (
                    <g>
                      <line
                        x1={outputPeakX}
                        y1={SVG_PAD_Y - 4}
                        x2={outputPeakX}
                        y2={SVG_H - SVG_PAD_Y + 4}
                        stroke="#ef4444"
                        strokeWidth={1.4}
                        strokeDasharray="3 2"
                      />
                      <circle cx={outputPeakX} cy={SVG_PAD_Y - 4} r={3.5} fill="#ef4444" />
                    </g>
                  )}
                </svg>
              </div>
            </div>

            {/* Waveform legend */}
            <div className="meta" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.9rem', fontSize: '0.82rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#0f172a', opacity: 0.35, display: 'inline-block' }} />
                {ui.legendTrimMask}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '999px', background: '#ef4444', display: 'inline-block' }} />
                {ui.legendPeak}
              </span>
              {isMirroredMode && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ width: '12px', height: '0', borderTop: '2px dashed #0f172a', display: 'inline-block' }} />
                  {ui.legendSeam}
                </span>
              )}
            </div>
          </div>

          {/* Metrics Comparison Table */}
          {processed && (
            <div className="stack" style={{ gap: '0.45rem' }}>
              <h3 style={{ margin: 0 }}>{ui.metricsHeading}</h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colMetric}</th>
                      <th>{ui.colBefore}</th>
                      <th>{ui.colAfter}</th>
                      <th>{ui.colDelta}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>{ui.metricDuration}</td>
                      <td style={tabularStyle}>
                        {fmtFixed(lang, processed.beforeMetrics.durationSec, 2)} {ui.unitSec}
                      </td>
                      <td style={tabularStyle}>
                        {fmtFixed(lang, processed.afterMetrics.durationSec, 2)} {ui.unitSec}
                      </td>
                      <td style={tabularStyle}>
                        {fmtSigned(
                          lang,
                          processed.afterMetrics.durationSec - processed.beforeMetrics.durationSec,
                          2,
                        )}{' '}
                        {ui.unitSec}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.metricFrames}</td>
                      <td style={tabularStyle}>{fmtInt(lang, processed.beforeMetrics.frameCount)}</td>
                      <td style={tabularStyle}>{fmtInt(lang, processed.afterMetrics.frameCount)}</td>
                      <td style={tabularStyle}>
                        {processed.afterMetrics.frameCount - processed.beforeMetrics.frameCount >= 0 ? '+' : ''}
                        {fmtInt(
                          lang,
                          processed.afterMetrics.frameCount - processed.beforeMetrics.frameCount,
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.metricPeak}</td>
                      <td style={tabularStyle}>
                        {fmtFixed(lang, processed.beforeMetrics.peakDb, 2)} {ui.unitDbfs}
                      </td>
                      <td style={tabularStyle}>
                        {fmtFixed(lang, processed.afterMetrics.peakDb, 2)} {ui.unitDbfs}
                      </td>
                      <td style={tabularStyle}>
                        {fmtSigned(
                          lang,
                          processed.afterMetrics.peakDb - processed.beforeMetrics.peakDb,
                          2,
                        )}{' '}
                        {ui.unitDb}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.metricRms}</td>
                      <td style={tabularStyle}>
                        {fmtFixed(lang, processed.beforeMetrics.rmsDb, 2)} {ui.unitDbfs}
                      </td>
                      <td style={tabularStyle}>
                        {fmtFixed(lang, processed.afterMetrics.rmsDb, 2)} {ui.unitDbfs}
                      </td>
                      <td style={tabularStyle}>
                        {fmtSigned(
                          lang,
                          processed.afterMetrics.rmsDb - processed.beforeMetrics.rmsDb,
                          2,
                        )}{' '}
                        {ui.unitDb}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.metricCrest}</td>
                      <td style={tabularStyle}>
                        {fmtFixed(lang, processed.beforeMetrics.crestDb, 2)} {ui.unitDb}
                      </td>
                      <td style={tabularStyle}>
                        {fmtFixed(lang, processed.afterMetrics.crestDb, 2)} {ui.unitDb}
                      </td>
                      <td style={tabularStyle}>
                        {fmtSigned(
                          lang,
                          processed.afterMetrics.crestDb - processed.beforeMetrics.crestDb,
                          2,
                        )}{' '}
                        {ui.unitDb}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.metricClipped}</td>
                      <td style={tabularStyle}>{fmtInt(lang, processed.beforeMetrics.clippedSamples)}</td>
                      <td style={tabularStyle}>{fmtInt(lang, processed.afterMetrics.clippedSamples)}</td>
                      <td style={tabularStyle}>
                        {fmtInt(
                          lang,
                          processed.afterMetrics.clippedSamples - processed.beforeMetrics.clippedSamples,
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
