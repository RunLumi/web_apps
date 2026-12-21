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
  IconDownload,
  IconInfoCircle,
  IconMusic,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconScissors,
  IconSparkles,
  IconUpload,
  IconVolume,
  IconWaveSine,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_WAVEFORM_BUCKETS,
  DEMO_DURATION_SEC,
  DEMO_SAMPLE_RATE,
  FADE_CURVE_IDS,
  MAX_FILE_BYTES,
  MIN_TRIMMED_DURATION_SEC,
  PEAK_NORMALIZE_TARGET_DB,
  clamp,
  createDefaultConfig,
  encodeWavPcm,
  evaluateFadeGain,
  formatDurationSec,
  generateDemoSynthTrack,
  parseWavHeader,
  processFadeAudio,
  sampleCurvePoints,
  validateFadeConfig,
  type BitDepth,
  type FadeConfig,
  type FadeCurveId,
  type ValidationErrorCode,
  type WaveformBucket,
} from './fadeDsp';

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

type PlaybackTarget = 'none' | 'original' | 'faded';

const CURVE_COLORS: Record<FadeCurveId, string> = {
  linear: '#64748b',
  exponential: '#8b5cf6',
  logarithmic: '#10b981',
  scurve: '#f59e0b',
  equalPower: '#0284c7',
};

function fmtFixed(lang: AppProps['lang'], value: number, digits = 2): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtSigned(lang: AppProps['lang'], value: number, digits = 2): string {
  const formatted = fmtFixed(lang, Math.abs(value), digits);
  if (value > 0.0005) return `+${formatted}`;
  if (value < -0.0005) return `-${formatted}`;
  return formatted;
}

function curveLabel(id: FadeCurveId, ui: Record<string, string>): string {
  if (id === 'linear') return ui.curveLinear;
  if (id === 'exponential') return ui.curveExponential;
  if (id === 'logarithmic') return ui.curveLogarithmic;
  if (id === 'scurve') return ui.curveScurve;
  return ui.curveEqualPower;
}

function curveDesc(id: FadeCurveId, ui: Record<string, string>): string {
  if (id === 'linear') return ui.curveLinearDesc;
  if (id === 'exponential') return ui.curveExponentialDesc;
  if (id === 'logarithmic') return ui.curveLogarithmicDesc;
  if (id === 'scurve') return ui.curveScurveDesc;
  return ui.curveEqualPowerDesc;
}

function validationErrorText(code: ValidationErrorCode, ui: Record<string, string>): string {
  if (code === 'invalid_trim_range') return ui.errInvalidTrimRange;
  if (code === 'trim_too_short') return ui.errTrimTooShort;
  if (code === 'invalid_fade_in') return ui.errInvalidFadeIn;
  if (code === 'invalid_fade_out') return ui.errInvalidFadeOut;
  if (code === 'invalid_curve') return ui.errInvalidCurve;
  if (code === 'invalid_normalize_target') return ui.errInvalidNormalize;
  if (code === 'invalid_bit_depth') return ui.errInvalidBitDepth;
  return ui.errGeneric;
}

function slugifyFileName(name: string): string {
  const base = name.replace(/\.[^.]+$/, '');
  const cleaned = base
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'faded-audio';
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
    const clampedMax = clamp(buckets[i].max, -1, 1);
    const clampedMin = clamp(buckets[i].min, -1, 1);
    const yTop = centerY - clampedMax * maxHalfH;
    const yBot = centerY - clampedMin * maxHalfH;
    upper.push(`${x.toFixed(1)},${yTop.toFixed(1)}`);
    lower.push(`${x.toFixed(1)},${yBot.toFixed(1)}`);
  }

  lower.reverse();
  return `M${upper.join('L')}L${lower.join('L')}Z`;
}

function roundToStep(value: number, step = 0.01): number {
  return Math.round(value / step) * step;
}

export default function App({ lang, ui }: AppProps) {
  const textDir = getLocale(lang).dir;
  const [source, setSource] = useState<AudioSourceData>(() => {
    const demo = generateDemoSynthTrack(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
    return {
      kind: 'demo',
      name: ui.demoTrackName,
      channels: demo.channels,
      sampleRate: demo.sampleRate,
    };
  });
  const [config, setConfig] = useState<FadeConfig>(() => createDefaultConfig(DEMO_DURATION_SEC));
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isDecoding, setIsDecoding] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [playingTarget, setPlayingTarget] = useState<PlaybackTarget>('none');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeSourceNodeRef = useRef<AudioBufferSourceNode | null>(null);

  const sourceDurationSec = useMemo(() => {
    if (source.channels.length === 0 || source.sampleRate <= 0) return 0;
    return source.channels[0].length / source.sampleRate;
  }, [source.channels, source.sampleRate]);

  const trimmedDurationSec = Math.max(0, config.trimEndSec - config.trimStartSec);
  const maxFadeSec = Math.max(0, roundToStep(trimmedDurationSec / 2, 0.01));

  const validation = useMemo(
    () => validateFadeConfig(config, sourceDurationSec),
    [config, sourceDurationSec],
  );

  const processed = useMemo(() => {
    if (!validation.ok) return null;
    try {
      return processFadeAudio(source.channels, source.sampleRate, config, DEFAULT_WAVEFORM_BUCKETS);
    } catch {
      return null;
    }
  }, [config, source.channels, source.sampleRate, validation.ok]);

  const estimatedWavBytes = useMemo(() => {
    if (!processed) return 0;
    const bytesPerSample = config.bitDepth === 24 ? 3 : 2;
    return 44 + processed.afterMetrics.frameCount * source.channels.length * bytesPerSample;
  }, [config.bitDepth, processed, source.channels.length]);

  const stopPlayback = useCallback(() => {
    if (activeSourceNodeRef.current) {
      try {
        activeSourceNodeRef.current.onended = null;
        activeSourceNodeRef.current.stop();
        activeSourceNodeRef.current.disconnect();
      } catch {
        // Ignore already-stopped node errors
      }
      activeSourceNodeRef.current = null;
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

  const startPlayback = useCallback(
    (target: 'original' | 'faded') => {
      if (playingTarget === target) {
        stopPlayback();
        return;
      }
      stopPlayback();
      setErrorMsg('');

      if (!processed) return;
      const channels =
        target === 'original' ? processed.originalTrimmedChannels : processed.processedChannels;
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
          const chData = new Float32Array(channels[c]);
          buffer.copyToChannel(chData, c);
        }
        const node = ctx.createBufferSource();
        node.buffer = buffer;
        node.connect(ctx.destination);
        node.onended = () => {
          if (activeSourceNodeRef.current === node) {
            setPlayingTarget('none');
            activeSourceNodeRef.current = null;
          }
        };
        activeSourceNodeRef.current = node;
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
    const demo = generateDemoSynthTrack(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
    setSource({
      kind: 'demo',
      name: ui.demoTrackName,
      channels: demo.channels,
      sampleRate: demo.sampleRate,
    });
    setConfig(createDefaultConfig(DEMO_DURATION_SEC));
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
        setConfig({
          ...createDefaultConfig(durSec),
          trimStartSec: 0,
          trimEndSec: durSec,
          fadeInSec: Math.min(1.0, roundToStep(durSec * 0.15, 0.01)),
          fadeOutSec: Math.min(1.5, roundToStep(durSec * 0.2, 0.01)),
        });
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
    setConfig((prev) => {
      const clampedStart = clamp(
        nextStart,
        0,
        Math.max(0, prev.trimEndSec - MIN_TRIMMED_DURATION_SEC),
      );
      const newTrimDur = Math.max(MIN_TRIMMED_DURATION_SEC, prev.trimEndSec - clampedStart);
      const newMaxFade = newTrimDur / 2;
      return {
        ...prev,
        trimStartSec: clampedStart,
        fadeInSec: Math.min(prev.fadeInSec, roundToStep(newMaxFade, 0.01)),
        fadeOutSec: Math.min(prev.fadeOutSec, roundToStep(newMaxFade, 0.01)),
      };
    });
  };

  const handleTrimEndChange = (nextEnd: number) => {
    setConfig((prev) => {
      const clampedEnd = clamp(
        nextEnd,
        Math.min(sourceDurationSec, prev.trimStartSec + MIN_TRIMMED_DURATION_SEC),
        sourceDurationSec,
      );
      const newTrimDur = Math.max(MIN_TRIMMED_DURATION_SEC, clampedEnd - prev.trimStartSec);
      const newMaxFade = newTrimDur / 2;
      return {
        ...prev,
        trimEndSec: clampedEnd,
        fadeInSec: Math.min(prev.fadeInSec, roundToStep(newMaxFade, 0.01)),
        fadeOutSec: Math.min(prev.fadeOutSec, roundToStep(newMaxFade, 0.01)),
      };
    });
  };

  const handleResetTrim = () => {
    setConfig((prev) => ({
      ...prev,
      trimStartSec: 0,
      trimEndSec: sourceDurationSec,
    }));
  };

  const handleResetAll = () => {
    setConfig({
      ...createDefaultConfig(sourceDurationSec),
      trimStartSec: 0,
      trimEndSec: sourceDurationSec,
    });
    setErrorMsg('');
    setStatusMsg('');
  };

  const handleDownloadWav = () => {
    if (!processed) return;
    try {
      const wavBytes = encodeWavPcm(
        processed.processedChannels,
        processed.sampleRate,
        config.bitDepth,
        config.ditherEnabled && config.bitDepth === 16,
      );
      const header = parseWavHeader(wavBytes);
      const safeBytes = new Uint8Array(wavBytes);
      const blob = new Blob([safeBytes], { type: 'audio/wav' });
      const fileName = `${slugifyFileName(source.name)}-fade-${config.bitDepth}bit.wav`;
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = fileName;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
      setErrorMsg('');
      const sizeStr = formatBytes(lang, safeBytes.byteLength);
      setStatusMsg(
        `${ui.wavDownloadedStatus.replace('{name}', fileName).replace('{size}', sizeStr)} · ${header.bitsPerSample}-bit ${fmtFixed(lang, header.sampleRate / 1000, 1)} ${ui.unitKhz}`,
      );
    } catch {
      setErrorMsg(ui.errGeneric);
    }
  };

  // Waveform SVG coordinates
  const svgW = 800;
  const svgH = 230;
  const padX = 18;
  const padY = 20;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padY * 2;
  const centerY = svgH / 2;
  const maxHalfH = centerY - padY;

  const sourcePath = useMemo(
    () => (processed ? buildWaveformPath(processed.sourceWaveform, svgW, svgH, padX, padY) : ''),
    [processed],
  );
  const fadedPath = useMemo(
    () => (processed ? buildWaveformPath(processed.fadedWaveform, svgW, svgH, padX, padY) : ''),
    [processed],
  );

  const timeToX = useCallback(
    (sec: number) => {
      if (sourceDurationSec <= 0) return padX;
      return padX + clamp(sec / sourceDurationSec, 0, 1) * plotW;
    },
    [plotW, sourceDurationSec],
  );

  const trimStartX = timeToX(config.trimStartSec);
  const trimEndX = timeToX(config.trimEndSec);
  const fadeInEndX = timeToX(config.trimStartSec + config.fadeInSec);
  const fadeOutStartX = timeToX(config.trimEndSec - config.fadeOutSec);

  // Build crisp mathematical fade envelope overlay paths (0% at bottom -> 100% at top)
  const { fadeInEnvPath, fadeOutEnvPath, sustainEnvPath } = useMemo(() => {
    const steps = 48;
    const inPts: string[] = [];
    const outPts: string[] = [];
    const yTop = padY;
    const yBot = svgH - padY;

    if (config.fadeInSec > 0) {
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = trimStartX + u * (fadeInEndX - trimStartX);
        const gain = evaluateFadeGain(u, config.fadeInCurve);
        const y = yBot - gain * plotH;
        inPts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      }
    }

    if (config.fadeOutSec > 0) {
      for (let i = 0; i <= steps; i++) {
        const u = i / steps; // 0 = start of fade out (full gain), 1 = end (zero gain)
        const x = fadeOutStartX + u * (trimEndX - fadeOutStartX);
        const gain = evaluateFadeGain(1 - u, config.fadeOutCurve);
        const y = yBot - gain * plotH;
        outPts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      }
    }

    const sustainStart = fadeInEndX;
    const sustainEnd = Math.max(sustainStart, fadeOutStartX);
    const sustain =
      sustainEnd > sustainStart + 0.5
        ? `M${sustainStart.toFixed(1)},${yTop.toFixed(1)}L${sustainEnd.toFixed(1)},${yTop.toFixed(1)}`
        : '';

    return {
      fadeInEnvPath: inPts.length > 0 ? `M${inPts.join('L')}` : '',
      fadeOutEnvPath: outPts.length > 0 ? `M${outPts.join('L')}` : '',
      sustainEnvPath: sustain,
    };
  }, [
    config.fadeInCurve,
    config.fadeInSec,
    config.fadeOutCurve,
    config.fadeOutSec,
    fadeInEndX,
    fadeOutStartX,
    plotH,
    trimEndX,
    trimStartX,
  ]);

  // Curve comparison thumbnail SVG
  const thumbW = 460;
  const thumbH = 160;
  const thumbPadL = 40;
  const thumbPadR = 18;
  const thumbPadT = 16;
  const thumbPadB = 28;
  const thumbPlotW = thumbW - thumbPadL - thumbPadR;
  const thumbPlotH = thumbH - thumbPadT - thumbPadB;

  const curveComparisonPaths = useMemo(() => {
    return FADE_CURVE_IDS.map((id) => {
      const pts = sampleCurvePoints(id, 40);
      const d = pts
        .map((p, idx) => {
          const x = thumbPadL + p.u * thumbPlotW;
          const y = thumbPadT + (1 - p.gain) * thumbPlotH;
          return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join('');
      return { id, d };
    });
  }, [thumbPlotH, thumbPlotW]);

  const before = processed?.beforeMetrics;
  const after = processed?.afterMetrics;
  const activeError = !validation.ok ? validationErrorText(validation.error, ui) : errorMsg;

  const channelLabel =
    source.channels.length === 1
      ? ui.unitMono
      : source.channels.length === 2
        ? ui.unitStereo
        : `${formatNumber(lang, source.channels.length)} ${ui.unitChannelsSuffix}`;

  const trimStep = sourceDurationSec > 20 ? 0.1 : 0.01;
  const fadeInFraction = trimmedDurationSec > 0 ? config.fadeInSec / trimmedDurationSec : 0;
  const fadeOutFraction = trimmedDurationSec > 0 ? config.fadeOutSec / trimmedDurationSec : 0;

  return (
    <div className="stack" dir={textDir}>
      {/* Top KPI summary bar */}
      <div className="panel row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {after ? formatDurationSec(after.durationSec) : '--:--.--'}
          </strong>
          <span>{ui.statTrimmedDuration}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {fmtFixed(lang, config.fadeInSec, 2)} {ui.unitSec}
          </strong>
          <span>
            {ui.statFadeIn} ({formatPercent(lang, fadeInFraction)})
          </span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {fmtFixed(lang, config.fadeOutSec, 2)} {ui.unitSec}
          </strong>
          <span>
            {ui.statFadeOut} ({formatPercent(lang, fadeOutFraction)})
          </span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {after ? `${fmtFixed(lang, after.peakDbfs, 2)} ${ui.unitDbfs}` : '--'}
          </strong>
          <span>{ui.statPeakAfter}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {after ? `${fmtFixed(lang, after.rmsDbfs, 2)} ${ui.unitDbfs}` : '--'}
          </strong>
          <span>{ui.statRmsAfter}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {estimatedWavBytes > 0 ? formatBytes(lang, estimatedWavBytes) : '--'}
          </strong>
          <span>{ui.statWavSize}</span>
        </div>
      </div>

      {/* Main split layout */}
      <div className="split">
        {/* Left column: Source & Controls */}
        <div className="stack">
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconMusic size={18} aria-hidden="true" />
                {ui.sourceHeading}
              </strong>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <IconCircleCheck size={15} aria-hidden="true" />
                {ui.localBadge}
              </span>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.sourceHint}
            </p>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              style={{
                border: `2px dashed ${isDragOver ? 'var(--accent, #0284c7)' : 'var(--line, #cbd5e1)'}`,
                borderRadius: '0.75rem',
                padding: '1rem',
                textAlign: 'center',
                cursor: 'pointer',
                background: isDragOver ? 'rgba(2, 132, 199, 0.08)' : 'transparent',
                transition: 'border-color 0.15s ease, background-color 0.15s ease',
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              <div className="stack" style={{ alignItems: 'center', gap: '0.4rem' }}>
                <IconUpload size={22} aria-hidden="true" />
                <span style={{ fontWeight: 600 }}>
                  {isDecoding ? ui.decodingStatus : ui.dropHint}
                </span>
              </div>
            </div>

            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={isDecoding}
              >
                <IconUpload size={17} aria-hidden="true" />
                {ui.chooseFileBtn}
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleLoadDemo}
                disabled={isDecoding}
              >
                <IconSparkles size={17} aria-hidden="true" />
                {ui.loadDemoBtn}
              </button>
            </div>

            <div
              className="row"
              style={{
                flexWrap: 'wrap',
                gap: '0.5rem',
                paddingTop: '0.4rem',
                borderTop: '1px solid var(--line, #e2e8f0)',
              }}
            >
              <span className="meta">
                {ui.activeSourceLabel}{' '}
                <strong style={{ color: 'var(--fg, inherit)' }}>{source.name}</strong>
              </span>
              <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {source.kind === 'demo' ? ui.demoSourceBadge : ui.fileSourceBadge} ·{' '}
                {fmtFixed(lang, source.sampleRate / 1000, 1)} {ui.unitKhz} · {channelLabel}
              </span>
            </div>
          </section>

          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconAdjustments size={18} aria-hidden="true" />
                {ui.controlsHeading}
              </strong>
              <button type="button" className="btn" onClick={handleResetAll}>
                <IconRefresh size={16} aria-hidden="true" />
                {ui.resetBtn}
              </button>
            </div>

            {/* Trim Start & End */}
            <div
              className="stack"
              style={{
                gap: '0.5rem',
                paddingBottom: '0.75rem',
                borderBottom: '1px solid var(--line, #e2e8f0)',
              }}
            >
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.95rem' }}>
                  <IconScissors size={16} aria-hidden="true" />
                  {ui.trimHeading}
                </strong>
                <button type="button" className="btn" onClick={handleResetTrim}>
                  {ui.trimResetBtn}
                </button>
              </div>
              <div className="pair">
                <Range
                  label={ui.trimStartLabel}
                  value={roundToStep(config.trimStartSec, 0.01)}
                  min={0}
                  max={Math.max(0, roundToStep(sourceDurationSec - MIN_TRIMMED_DURATION_SEC, 0.01))}
                  step={trimStep}
                  unit={` ${ui.unitSec}`}
                  onChange={handleTrimStartChange}
                />
                <Range
                  label={ui.trimEndLabel}
                  value={roundToStep(config.trimEndSec, 0.01)}
                  min={Math.min(sourceDurationSec, MIN_TRIMMED_DURATION_SEC)}
                  max={Math.max(MIN_TRIMMED_DURATION_SEC, roundToStep(sourceDurationSec, 0.01))}
                  step={trimStep}
                  unit={` ${ui.unitSec}`}
                  onChange={handleTrimEndChange}
                />
              </div>
              <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {ui.trimRangeSummary}: {fmtFixed(lang, config.trimStartSec, 2)} {ui.unitSec} →{' '}
                {fmtFixed(lang, config.trimEndSec, 2)} {ui.unitSec} ({fmtFixed(lang, trimmedDurationSec, 2)}{' '}
                {ui.unitSec})
              </span>
            </div>

            {/* Fade-In */}
            <div
              className="stack"
              style={{
                gap: '0.5rem',
                paddingBottom: '0.75rem',
                borderBottom: '1px solid var(--line, #e2e8f0)',
              }}
            >
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <strong style={{ color: '#0284c7' }}>{ui.fadeInHeading}</strong>
                <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {formatPercent(lang, fadeInFraction)} {ui.ofTrimmedSuffix}
                </span>
              </div>
              <Range
                label={ui.fadeInDurationLabel}
                value={roundToStep(config.fadeInSec, 0.01)}
                min={0}
                max={maxFadeSec}
                step={0.01}
                unit={` ${ui.unitSec}`}
                onChange={(val) => setConfig((prev) => ({ ...prev, fadeInSec: val }))}
              />
              <span className="meta">{ui.curveShapeLabel}</span>
              <div
                className="actions"
                role="radiogroup"
                aria-label={`${ui.fadeInHeading} ${ui.curveShapeLabel}`}
              >
                {FADE_CURVE_IDS.map((curveId) => {
                  const active = config.fadeInCurve === curveId;
                  return (
                    <button
                      key={curveId}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={active ? 'btn primary' : 'btn'}
                      onClick={() => setConfig((prev) => ({ ...prev, fadeInCurve: curveId }))}
                    >
                      {curveLabel(curveId, ui)}
                    </button>
                  );
                })}
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {curveDesc(config.fadeInCurve, ui)}
              </p>
            </div>

            {/* Fade-Out */}
            <div
              className="stack"
              style={{
                gap: '0.5rem',
                paddingBottom: '0.75rem',
                borderBottom: '1px solid var(--line, #e2e8f0)',
              }}
            >
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <strong style={{ color: '#d97706' }}>{ui.fadeOutHeading}</strong>
                <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {formatPercent(lang, fadeOutFraction)} {ui.ofTrimmedSuffix}
                </span>
              </div>
              <Range
                label={ui.fadeOutDurationLabel}
                value={roundToStep(config.fadeOutSec, 0.01)}
                min={0}
                max={maxFadeSec}
                step={0.01}
                unit={` ${ui.unitSec}`}
                onChange={(val) => setConfig((prev) => ({ ...prev, fadeOutSec: val }))}
              />
              <span className="meta">{ui.curveShapeLabel}</span>
              <div
                className="actions"
                role="radiogroup"
                aria-label={`${ui.fadeOutHeading} ${ui.curveShapeLabel}`}
              >
                {FADE_CURVE_IDS.map((curveId) => {
                  const active = config.fadeOutCurve === curveId;
                  return (
                    <button
                      key={curveId}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={active ? 'btn primary' : 'btn'}
                      onClick={() => setConfig((prev) => ({ ...prev, fadeOutCurve: curveId }))}
                    >
                      {curveLabel(curveId, ui)}
                    </button>
                  );
                })}
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {curveDesc(config.fadeOutCurve, ui)}
              </p>
            </div>

            {/* Peak Normalize & WAV Format */}
            <div className="stack" style={{ gap: '0.6rem' }}>
              <strong>{ui.masteringHeading}</strong>
              <label className="stack" style={{ gap: '0.2rem', cursor: 'pointer' }}>
                <span className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={config.normalizeEnabled}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        normalizeEnabled: e.target.checked,
                        normalizeTargetDb: PEAK_NORMALIZE_TARGET_DB,
                      }))
                    }
                  />
                  <span>{ui.normalizeLabel}</span>
                </span>
                <span className="meta">{ui.normalizeHint}</span>
              </label>

              {processed && config.normalizeEnabled && (
                <p
                  className="meta"
                  style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <IconInfoCircle size={15} aria-hidden="true" />
                  <span>
                    {ui.appliedGainNote}{' '}
                    <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtSigned(lang, processed.appliedGainDb, 2)} {ui.unitDb}
                    </strong>
                  </span>
                </p>
              )}

              <div className="actions" role="radiogroup" aria-label={ui.bitDepthLabel}>
                {([16, 24] as const).map((depth: BitDepth) => (
                  <button
                    key={depth}
                    type="button"
                    role="radio"
                    aria-checked={config.bitDepth === depth}
                    className={config.bitDepth === depth ? 'btn primary' : 'btn'}
                    onClick={() => setConfig((prev) => ({ ...prev, bitDepth: depth }))}
                  >
                    {depth === 16 ? ui.bitDepth16 : ui.bitDepth24}
                  </button>
                ))}
              </div>

              {config.bitDepth === 16 && (
                <label className="stack" style={{ gap: '0.2rem', cursor: 'pointer' }}>
                  <span className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                    <input
                      type="checkbox"
                      checked={config.ditherEnabled}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, ditherEnabled: e.target.checked }))
                      }
                    />
                    <span>{ui.ditherLabel}</span>
                  </span>
                  <span className="meta">{ui.ditherHint}</span>
                </label>
              )}
            </div>
          </section>
        </div>

        {/* Right column: Waveform SVG, Curve Comparison, A/B Playback & Metrics */}
        <div className="stack">
          {activeError && (
            <div
              className="panel row"
              role="alert"
              style={{ gap: '0.5rem', justifyContent: 'flex-start', color: '#b91c1c' }}
            >
              <IconAlertTriangle size={18} aria-hidden="true" />
              <span>{activeError}</span>
            </div>
          )}

          {/* Dual-Layer Waveform + Envelope Overlay SVG */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconWaveSine size={18} aria-hidden="true" />
                {ui.waveformHeading}
              </strong>
              <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                0.00 → {fmtFixed(lang, sourceDurationSec, 2)} {ui.unitSec}
              </span>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.waveformSubtitle}
            </p>

            <div
              style={{
                width: '100%',
                overflow: 'hidden',
                borderRadius: '0.6rem',
                background: 'rgba(15, 23, 42, 0.04)',
              }}
            >
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                role="img"
                aria-label={ui.waveformAria}
                style={{ display: 'block', width: '100%', height: 'auto' }}
              >
                {/* Guide rails */}
                <line x1={padX} y1={padY} x2={svgW - padX} y2={padY} stroke="rgba(148,163,184,0.35)" strokeWidth={1} />
                <line x1={padX} y1={svgH - padY} x2={svgW - padX} y2={svgH - padY} stroke="rgba(148,163,184,0.35)" strokeWidth={1} />
                <line x1={padX} y1={centerY - maxHalfH * 0.5} x2={svgW - padX} y2={centerY - maxHalfH * 0.5} stroke="rgba(148,163,184,0.2)" strokeWidth={1} strokeDasharray="4 4" />
                <line x1={padX} y1={centerY + maxHalfH * 0.5} x2={svgW - padX} y2={centerY + maxHalfH * 0.5} stroke="rgba(148,163,184,0.2)" strokeWidth={1} strokeDasharray="4 4" />
                <line x1={padX} y1={centerY} x2={svgW - padX} y2={centerY} stroke="rgba(148,163,184,0.45)" strokeWidth={1} />

                {/* Fade-in / Fade-out zone highlights */}
                {config.fadeInSec > 0 && (
                  <rect
                    x={trimStartX}
                    y={padY}
                    width={Math.max(0, fadeInEndX - trimStartX)}
                    height={plotH}
                    fill="rgba(2, 132, 199, 0.08)"
                  />
                )}
                {config.fadeOutSec > 0 && (
                  <rect
                    x={fadeOutStartX}
                    y={padY}
                    width={Math.max(0, trimEndX - fadeOutStartX)}
                    height={plotH}
                    fill="rgba(245, 158, 11, 0.09)"
                  />
                )}

                {/* Original waveform (muted slate) */}
                {sourcePath && (
                  <path
                    d={sourcePath}
                    fill="rgba(100, 116, 139, 0.25)"
                    stroke="#64748b"
                    strokeWidth={0.9}
                    strokeLinejoin="round"
                  />
                )}

                {/* Faded waveform (vivid sky) */}
                {fadedPath && (
                  <path
                    d={fadedPath}
                    fill="rgba(14, 165, 233, 0.45)"
                    stroke="#0284c7"
                    strokeWidth={1.1}
                    strokeLinejoin="round"
                  />
                )}

                {/* Trim mask shading left & right */}
                {trimStartX > padX + 0.5 && (
                  <rect
                    x={padX}
                    y={padY}
                    width={trimStartX - padX}
                    height={plotH}
                    fill="rgba(15, 23, 42, 0.42)"
                  />
                )}
                {trimEndX < svgW - padX - 0.5 && (
                  <rect
                    x={trimEndX}
                    y={padY}
                    width={svgW - padX - trimEndX}
                    height={plotH}
                    fill="rgba(15, 23, 42, 0.42)"
                  />
                )}

                {/* Trim boundary vertical lines */}
                <line x1={trimStartX} y1={padY - 4} x2={trimStartX} y2={svgH - padY + 4} stroke="#0f172a" strokeWidth={2} />
                <line x1={trimEndX} y1={padY - 4} x2={trimEndX} y2={svgH - padY + 4} stroke="#0f172a" strokeWidth={2} />

                {/* Sustain level dashed top line */}
                {sustainEnvPath && (
                  <path
                    d={sustainEnvPath}
                    fill="none"
                    stroke="rgba(15, 23, 42, 0.35)"
                    strokeWidth={1.5}
                    strokeDasharray="5 4"
                  />
                )}

                {/* Crisp fade-in envelope curve */}
                {fadeInEnvPath && (
                  <path
                    d={fadeInEnvPath}
                    fill="none"
                    stroke="#0284c7"
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Crisp fade-out envelope curve */}
                {fadeOutEnvPath && (
                  <path
                    d={fadeOutEnvPath}
                    fill="none"
                    stroke="#d97706"
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Endpoint nodes */}
                <circle cx={trimStartX} cy={config.fadeInSec > 0 ? svgH - padY : padY} r={4} fill="#0284c7" stroke="#ffffff" strokeWidth={1.5} />
                <circle cx={trimEndX} cy={config.fadeOutSec > 0 ? svgH - padY : padY} r={4} fill="#d97706" stroke="#ffffff" strokeWidth={1.5} />
              </svg>
            </div>

            {/* Waveform legend */}
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.85rem', justifyContent: 'flex-start' }}>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: 3, background: 'rgba(100,116,139,0.55)', display: 'inline-block' }} />
                {ui.legendOriginal}
              </span>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: 3, background: 'rgba(14,165,233,0.65)', display: 'inline-block' }} />
                {ui.legendFaded}
              </span>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span aria-hidden="true" style={{ width: 14, height: 3, borderRadius: 2, background: '#0284c7', display: 'inline-block' }} />
                {ui.legendFadeInEnv}
              </span>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span aria-hidden="true" style={{ width: 14, height: 3, borderRadius: 2, background: '#d97706', display: 'inline-block' }} />
                {ui.legendFadeOutEnv}
              </span>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: 3, background: 'rgba(15,23,42,0.42)', display: 'inline-block' }} />
                {ui.legendTrimMask}
              </span>
            </div>
          </section>

          {/* 5-Curve Comparison Thumbnail SVG */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong>{ui.curveCompareHeading}</strong>
              <span className="meta" style={{ display: 'inline-flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                <span>
                  {ui.activeInBadge}{' '}
                  <strong style={{ color: '#0284c7' }}>{curveLabel(config.fadeInCurve, ui)}</strong>
                </span>
                <span>
                  {ui.activeOutBadge}{' '}
                  <strong style={{ color: '#d97706' }}>{curveLabel(config.fadeOutCurve, ui)}</strong>
                </span>
              </span>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.curveCompareSubtitle}
            </p>

            <div
              style={{
                width: '100%',
                overflow: 'hidden',
                borderRadius: '0.6rem',
                background: 'rgba(15, 23, 42, 0.04)',
              }}
            >
              <svg
                viewBox={`0 0 ${thumbW} ${thumbH}`}
                role="img"
                aria-label={ui.curveCompareAria}
                style={{ display: 'block', width: '100%', height: 'auto' }}
              >
                {/* Grid lines */}
                {[0, 0.5, 1].map((g) => {
                  const y = thumbPadT + (1 - g) * thumbPlotH;
                  return (
                    <g key={g}>
                      <line
                        x1={thumbPadL}
                        y1={y}
                        x2={thumbW - thumbPadR}
                        y2={y}
                        stroke="rgba(148,163,184,0.35)"
                        strokeWidth={1}
                        strokeDasharray={g === 0.5 ? '3 3' : undefined}
                      />
                      <text
                        x={thumbPadL - 6}
                        y={y + 4}
                        textAnchor="end"
                        fontSize={10}
                        fill="#64748b"
                        style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                      >
                        {`${Math.round(g * 100)}%`}
                      </text>
                    </g>
                  );
                })}
                {[0, 0.5, 1].map((u) => {
                  const x = thumbPadL + u * thumbPlotW;
                  return (
                    <g key={u}>
                      <line
                        x1={x}
                        y1={thumbPadT}
                        x2={x}
                        y2={thumbH - thumbPadB}
                        stroke="rgba(148,163,184,0.25)"
                        strokeWidth={1}
                      />
                      <text
                        x={x}
                        y={thumbH - 10}
                        textAnchor="middle"
                        fontSize={10}
                        fill="#64748b"
                        style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                      >
                        {`${Math.round(u * 100)}%`}
                      </text>
                    </g>
                  );
                })}

                {/* Unselected curves first */}
                {curveComparisonPaths
                  .filter((c) => c.id !== config.fadeInCurve && c.id !== config.fadeOutCurve)
                  .map((c) => (
                    <path
                      key={c.id}
                      d={c.d}
                      fill="none"
                      stroke={CURVE_COLORS[c.id]}
                      strokeOpacity={0.35}
                      strokeWidth={1.5}
                      strokeDasharray="4 3"
                    />
                  ))}

                {/* Active Fade-Out curve */}
                {curveComparisonPaths
                  .filter((c) => c.id === config.fadeOutCurve)
                  .map((c) => (
                    <path
                      key={`out-${c.id}`}
                      d={c.d}
                      fill="none"
                      stroke="#d97706"
                      strokeWidth={config.fadeInCurve === config.fadeOutCurve ? 4.5 : 3}
                      strokeLinecap="round"
                    />
                  ))}

                {/* Active Fade-In curve */}
                {curveComparisonPaths
                  .filter((c) => c.id === config.fadeInCurve)
                  .map((c) => (
                    <path
                      key={`in-${c.id}`}
                      d={c.d}
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                    />
                  ))}
              </svg>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span className="meta">{ui.axisGain}</span>
              <span className="meta">{ui.axisProgress}</span>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'flex-start' }}>
              {FADE_CURVE_IDS.map((id) => {
                const isIn = config.fadeInCurve === id;
                const isOut = config.fadeOutCurve === id;
                const color = isIn ? '#0284c7' : isOut ? '#d97706' : CURVE_COLORS[id];
                return (
                  <span
                    key={id}
                    className="meta"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontWeight: isIn || isOut ? 700 : 400,
                      color: isIn || isOut ? 'var(--fg, inherit)' : undefined,
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: 12,
                        height: isIn || isOut ? 3 : 2,
                        background: color,
                        opacity: isIn || isOut ? 1 : 0.45,
                        display: 'inline-block',
                      }}
                    />
                    {curveLabel(id, ui)}
                  </span>
                );
              })}
            </div>
          </section>

          {/* Instant A/B Playback & Download WAV */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconVolume size={18} aria-hidden="true" />
                {ui.playbackHeading}
              </strong>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <IconCheck size={15} aria-hidden="true" />
                {ui.wavHeaderVerified}
              </span>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.abHint}
            </p>

            <div className="actions">
              <button
                type="button"
                className={playingTarget === 'original' ? 'btn primary' : 'btn'}
                onClick={() => startPlayback('original')}
                disabled={!processed}
              >
                {playingTarget === 'original' ? (
                  <IconPlayerStop size={17} aria-hidden="true" />
                ) : (
                  <IconPlayerPlay size={17} aria-hidden="true" />
                )}
                {playingTarget === 'original' ? ui.stopBtn : ui.playOriginalBtn}
              </button>
              <button
                type="button"
                className={playingTarget === 'faded' ? 'btn primary' : 'btn'}
                onClick={() => startPlayback('faded')}
                disabled={!processed}
              >
                {playingTarget === 'faded' ? (
                  <IconPlayerStop size={17} aria-hidden="true" />
                ) : (
                  <IconPlayerPlay size={17} aria-hidden="true" />
                )}
                {playingTarget === 'faded' ? ui.stopBtn : ui.playFadedBtn}
              </button>
              <button
                type="button"
                className="btn primary"
                onClick={handleDownloadWav}
                disabled={!processed}
              >
                <IconDownload size={17} aria-hidden="true" />
                {ui.downloadWavBtn}
              </button>
            </div>

            {playingTarget !== 'none' && (
              <p className="meta" style={{ margin: 0 }} aria-live="polite">
                {playingTarget === 'original' ? ui.playingOriginalStatus : ui.playingFadedStatus}
              </p>
            )}
            {statusMsg && (
              <p className="meta" style={{ margin: 0, color: '#047857' }} aria-live="polite">
                {statusMsg}
              </p>
            )}
            <p className="meta" style={{ margin: 0, direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
              {ui.headerSummaryLabel} RIFF/WAVE PCM {config.bitDepth}-bit ·{' '}
              {fmtFixed(lang, source.sampleRate / 1000, 1)} {ui.unitKhz} · {channelLabel} ·{' '}
              {formatNumber(lang, estimatedWavBytes)} {ui.unitBytes}
            </p>
          </section>

          {/* Before vs After Metrics Table */}
          {before && after && (
            <section className="panel stack">
              <strong>{ui.metricsHeading}</strong>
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
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtFixed(lang, before.durationSec, 2)} {ui.unitSec}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtFixed(lang, after.durationSec, 2)} {ui.unitSec}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtSigned(lang, after.durationSec - before.durationSec, 2)} {ui.unitSec}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.metricPeak}</td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtFixed(lang, before.peakDbfs, 2)} {ui.unitDbfs}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtFixed(lang, after.peakDbfs, 2)} {ui.unitDbfs}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtSigned(lang, after.peakDbfs - before.peakDbfs, 2)} {ui.unitDb}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.metricRms}</td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtFixed(lang, before.rmsDbfs, 2)} {ui.unitDbfs}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtFixed(lang, after.rmsDbfs, 2)} {ui.unitDbfs}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtSigned(lang, after.rmsDbfs - before.rmsDbfs, 2)} {ui.unitDb}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.metricCrest}</td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtFixed(lang, before.crestDb, 2)} {ui.unitDb}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtFixed(lang, after.crestDb, 2)} {ui.unitDb}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtSigned(lang, after.crestDb - before.crestDb, 2)} {ui.unitDb}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.metricClipped}</td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(lang, before.clippedSamples)}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(lang, after.clippedSamples)}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtSigned(lang, after.clippedSamples - before.clippedSamples, 0)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
