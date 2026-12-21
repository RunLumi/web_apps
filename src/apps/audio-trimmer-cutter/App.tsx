import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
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
  IconWaveSine,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_WAVEFORM_BUCKETS,
  DEMO_DURATION_SEC,
  DEMO_SAMPLE_RATE,
  MAX_CROSSFADE_MS,
  MAX_FILE_BYTES,
  MAX_MICRO_FADE_MS,
  MIN_SELECTION_SEC,
  ZERO_CROSSING_SEARCH_MS,
  clamp,
  createDefaultConfig,
  encodeWavPcm,
  formatTimestampMs,
  generateDemoMelodyTrack,
  parseTimestampMs,
  parseWavHeader,
  processTrimAudio,
  snapRangeToZeroCrossings,
  validateTrimConfig,
  type BitDepth,
  type TrimConfig,
  type TrimMode,
  type ValidationErrorCode,
  type WaveformBucket,
} from './trimDsp';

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

type PlaybackTarget = 'none' | 'full' | 'selection' | 'result';
type DragHandle = 'none' | 'start' | 'end';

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

function roundToMs(seconds: number): number {
  return Math.round(seconds * 1000) / 1000;
}

function slugifyFileName(name: string): string {
  const base = name.replace(/\.[^.]+$/, '');
  const cleaned = base
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'trimmed-audio';
}

function validationErrorText(code: ValidationErrorCode, ui: Record<string, string>): string {
  if (code === 'invalid_range') return ui.errInvalidRange;
  if (code === 'selection_too_short') return ui.errSelectionTooShort;
  if (code === 'cut_removes_all') return ui.errCutRemovesAll;
  if (code === 'invalid_mode') return ui.errInvalidMode;
  if (code === 'invalid_crossfade') return ui.errInvalidCrossfade;
  if (code === 'invalid_fade_in') return ui.errInvalidFadeIn;
  if (code === 'invalid_fade_out') return ui.errInvalidFadeOut;
  if (code === 'invalid_normalize_target') return ui.errInvalidNormalize;
  if (code === 'invalid_bit_depth') return ui.errInvalidBitDepth;
  return ui.errGeneric;
}

function buildWaveformPath(
  buckets: readonly WaveformBucket[],
  width: number,
  height: number,
  padX: number,
  padYTop: number,
  padYBot: number,
): string {
  if (buckets.length === 0) return '';
  const plotW = Math.max(1, width - padX * 2);
  const plotH = Math.max(1, height - padYTop - padYBot);
  const centerY = padYTop + plotH / 2;
  const maxHalfH = Math.max(1, plotH / 2);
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

function computeRulerTicks(durationSec: number): number[] {
  if (durationSec <= 0) return [0];
  let step = 1;
  if (durationSec <= 2) step = 0.25;
  else if (durationSec <= 6) step = 0.5;
  else if (durationSec <= 12) step = 1;
  else if (durationSec <= 30) step = 2.5;
  else if (durationSec <= 60) step = 5;
  else if (durationSec <= 180) step = 15;
  else if (durationSec <= 600) step = 30;
  else step = 60;

  const ticks: number[] = [];
  const maxCount = 20;
  let t = 0;
  while (t <= durationSec + 1e-6 && ticks.length < maxCount) {
    ticks.push(Number(t.toFixed(3)));
    t += step;
  }
  return ticks;
}

export default function App({ lang, ui }: AppProps) {
  const textDir = getLocale(lang).dir;
  const [source, setSource] = useState<AudioSourceData>(() => {
    const demo = generateDemoMelodyTrack(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
    return {
      kind: 'demo',
      name: ui.demoTrackName,
      channels: demo.channels,
      sampleRate: demo.sampleRate,
    };
  });
  const [config, setConfig] = useState<TrimConfig>(() => createDefaultConfig(DEMO_DURATION_SEC));
  const [startText, setStartText] = useState<string>(() =>
    formatTimestampMs(createDefaultConfig(DEMO_DURATION_SEC).startSec),
  );
  const [endText, setEndText] = useState<string>(() =>
    formatTimestampMs(createDefaultConfig(DEMO_DURATION_SEC).endSec),
  );
  const [timestampErr, setTimestampErr] = useState<string>('');
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isDecoding, setIsDecoding] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [playingTarget, setPlayingTarget] = useState<PlaybackTarget>('none');
  const [playProgress, setPlayProgress] = useState<number>(0);
  const [dragHandle, setDragHandle] = useState<DragHandle>('none');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const playStartCtxTimeRef = useRef<number>(0);
  const playDurationRef = useRef<number>(0);

  const sourceDurationSec = useMemo(() => {
    if (source.channels.length === 0 || source.sampleRate <= 0) return 0;
    return source.channels[0].length / source.sampleRate;
  }, [source.channels, source.sampleRate]);

  // Keep timestamp text inputs synchronized when config changes via handles or snap
  useEffect(() => {
    setStartText(formatTimestampMs(config.startSec));
  }, [config.startSec]);

  useEffect(() => {
    setEndText(formatTimestampMs(config.endSec));
  }, [config.endSec]);

  const validation = useMemo(
    () => validateTrimConfig(config, sourceDurationSec),
    [config, sourceDurationSec],
  );

  const processed = useMemo(() => {
    if (!validation.ok) return null;
    try {
      return processTrimAudio(
        source.channels,
        source.sampleRate,
        config,
        DEFAULT_WAVEFORM_BUCKETS,
      );
    } catch {
      return null;
    }
  }, [config, source.channels, source.sampleRate, validation.ok]);

  const estimatedWavBytes = useMemo(() => {
    if (!processed) return 0;
    const bytesPerSample = config.bitDepth === 24 ? 3 : 2;
    return 44 + processed.afterMetrics.frameCount * source.channels.length * bytesPerSample;
  }, [config.bitDepth, processed, source.channels.length]);

  const cancelRaf = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const stopPlayback = useCallback(() => {
    cancelRaf();
    if (activeNodeRef.current) {
      try {
        activeNodeRef.current.onended = null;
        activeNodeRef.current.stop();
        activeNodeRef.current.disconnect();
      } catch {
        // Ignore already stopped audio node
      }
      activeNodeRef.current = null;
    }
    setPlayingTarget('none');
    setPlayProgress(0);
  }, [cancelRaf]);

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
    (target: 'full' | 'selection' | 'result') => {
      if (playingTarget === target) {
        stopPlayback();
        return;
      }
      stopPlayback();
      setErrorMsg('');

      let channels: readonly Float32Array[] = [];
      let sampleRate = source.sampleRate;
      if (target === 'full') {
        channels = source.channels;
      } else if (target === 'selection') {
        if (!processed) return;
        channels = processed.selectionChannels;
        sampleRate = processed.sampleRate;
      } else {
        if (!processed) return;
        channels = processed.processedChannels;
        sampleRate = processed.sampleRate;
      }

      if (channels.length === 0 || channels[0].length === 0 || sampleRate <= 0) return;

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
        const durationSec = frameCount / sampleRate;
        const buffer = ctx.createBuffer(channels.length, frameCount, sampleRate);
        for (let c = 0; c < channels.length; c++) {
          const chData = new Float32Array(channels[c]);
          buffer.copyToChannel(chData, c);
        }

        const node = ctx.createBufferSource();
        node.buffer = buffer;
        node.connect(ctx.destination);
        node.onended = () => {
          if (activeNodeRef.current === node) {
            cancelRaf();
            activeNodeRef.current = null;
            setPlayingTarget('none');
            setPlayProgress(0);
          }
        };

        activeNodeRef.current = node;
        playStartCtxTimeRef.current = ctx.currentTime;
        playDurationRef.current = durationSec;
        setPlayingTarget(target);
        setPlayProgress(0);
        node.start(0);

        const tick = () => {
          const activeCtx = audioCtxRef.current;
          if (!activeCtx || activeNodeRef.current !== node) return;
          const elapsed = Math.max(0, activeCtx.currentTime - playStartCtxTimeRef.current);
          const frac = playDurationRef.current > 0 ? clamp(elapsed / playDurationRef.current, 0, 1) : 0;
          setPlayProgress(frac);
          if (frac < 1) {
            rafRef.current = window.requestAnimationFrame(tick);
          }
        };
        rafRef.current = window.requestAnimationFrame(tick);
      } catch {
        stopPlayback();
        setErrorMsg(ui.audioUnsupportedError);
      }
    },
    [
      cancelRaf,
      ensureAudioContext,
      playingTarget,
      processed,
      source.channels,
      source.sampleRate,
      stopPlayback,
      ui.audioUnsupportedError,
    ],
  );

  const handleLoadDemo = () => {
    stopPlayback();
    setErrorMsg('');
    setTimestampErr('');
    setStatusMsg('');
    const demo = generateDemoMelodyTrack(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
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
      setTimestampErr('');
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

  // SVG dimensions & coordinate mapping
  const svgW = 820;
  const svgH = 228;
  const padX = 20;
  const padYTop = 26;
  const padYBot = 28;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padYTop - padYBot;
  const centerY = padYTop + plotH / 2;

  const timeToX = useCallback(
    (sec: number) => {
      if (sourceDurationSec <= 0) return padX;
      return padX + clamp(sec / sourceDurationSec, 0, 1) * plotW;
    },
    [plotW, sourceDurationSec],
  );

  const clientXToTime = useCallback(
    (clientX: number): number => {
      const el = svgRef.current;
      if (!el || sourceDurationSec <= 0) return 0;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return 0;
      const svgX = ((clientX - rect.left) / rect.width) * svgW;
      const frac = clamp((svgX - padX) / plotW, 0, 1);
      return roundToMs(frac * sourceDurationSec);
    },
    [plotW, sourceDurationSec],
  );

  const updateStartSec = useCallback(
    (nextSec: number) => {
      setTimestampErr('');
      setConfig((prev) => {
        const clamped = roundToMs(
          clamp(nextSec, 0, Math.max(0, prev.endSec - MIN_SELECTION_SEC)),
        );
        return { ...prev, startSec: clamped };
      });
    },
    [],
  );

  const updateEndSec = useCallback(
    (nextSec: number) => {
      setTimestampErr('');
      setConfig((prev) => {
        const clamped = roundToMs(
          clamp(nextSec, Math.min(sourceDurationSec, prev.startSec + MIN_SELECTION_SEC), sourceDurationSec),
        );
        return { ...prev, endSec: clamped };
      });
    },
    [sourceDurationSec],
  );

  const handleSvgPointerDown = (handle: 'start' | 'end') => (e: ReactPointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragHandle(handle);
    if (svgRef.current) {
      try {
        svgRef.current.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }
    }
  };

  const handleSvgPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (dragHandle === 'none') return;
    const t = clientXToTime(e.clientX);
    if (dragHandle === 'start') {
      updateStartSec(t);
    } else if (dragHandle === 'end') {
      updateEndSec(t);
    }
  };

  const handleSvgPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (dragHandle === 'none') return;
    setDragHandle('none');
    if (svgRef.current) {
      try {
        svgRef.current.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release errors
      }
    }
  };

  const handleHandleKeyDown =
    (handle: 'start' | 'end') => (e: ReactKeyboardEvent<SVGGElement>) => {
      const step = e.shiftKey ? 0.1 : 0.01;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        if (handle === 'start') updateStartSec(config.startSec - step);
        else updateEndSec(config.endSec - step);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (handle === 'start') updateStartSec(config.startSec + step);
        else updateEndSec(config.endSec + step);
      }
    };

  const commitStartText = () => {
    const parsed = parseTimestampMs(startText);
    if (parsed === null) {
      setTimestampErr(ui.applyTimestampErr);
      setStartText(formatTimestampMs(config.startSec));
      return;
    }
    setTimestampErr('');
    updateStartSec(parsed);
  };

  const commitEndText = () => {
    const parsed = parseTimestampMs(endText);
    if (parsed === null) {
      setTimestampErr(ui.applyTimestampErr);
      setEndText(formatTimestampMs(config.endSec));
      return;
    }
    setTimestampErr('');
    updateEndSec(parsed);
  };

  const handleSnapZeroCrossings = () => {
    if (source.channels.length === 0) return;
    const snapped = snapRangeToZeroCrossings(
      source.channels,
      source.sampleRate,
      config.startSec,
      config.endSec,
      ZERO_CROSSING_SEARCH_MS,
    );
    setTimestampErr('');
    setConfig((prev) => ({
      ...prev,
      startSec: snapped.startSec,
      endSec: snapped.endSec,
    }));
    const dStart = Math.abs(snapped.startDeltaMs);
    const dEnd = Math.abs(snapped.endDeltaMs);
    if (dStart < 0.05 && dEnd < 0.05) {
      setStatusMsg(ui.snapZeroStatusNone);
    } else {
      setStatusMsg(
        ui.snapZeroStatus
          .replace('{startDelta}', fmtSigned(lang, snapped.startDeltaMs, 2))
          .replace('{endDelta}', fmtSigned(lang, snapped.endDeltaMs, 2)),
      );
    }
  };

  const handleResetSelection = () => {
    setTimestampErr('');
    setStatusMsg('');
    setConfig((prev) => ({
      ...prev,
      mode: 'keep',
      startSec: 0,
      endSec: roundToMs(sourceDurationSec),
    }));
  };

  const handleResetAll = () => {
    setTimestampErr('');
    setErrorMsg('');
    setStatusMsg('');
    setConfig(createDefaultConfig(sourceDurationSec));
  };

  const handleModeChange = (mode: TrimMode) => {
    setErrorMsg('');
    setConfig((prev) => ({ ...prev, mode }));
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
      const modeTag = config.mode === 'cut' ? 'cut' : 'trim';
      const fileName = `${slugifyFileName(source.name)}-${modeTag}-${config.bitDepth}bit.wav`;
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

  const sourcePath = useMemo(
    () =>
      processed
        ? buildWaveformPath(processed.sourceWaveform, svgW, svgH, padX, padYTop, padYBot)
        : '',
    [processed],
  );

  const resW = 820;
  const resH = 140;
  const resPadX = 20;
  const resPadY = 18;
  const resPlotW = resW - resPadX * 2;
  const resultPath = useMemo(
    () =>
      processed
        ? buildWaveformPath(processed.resultWaveform, resW, resH, resPadX, resPadY, resPadY)
        : '',
    [processed],
  );

  const startX = timeToX(config.startSec);
  const endX = timeToX(config.endSec);
  const selRectW = Math.max(1, endX - startX);
  const rulerTicks = useMemo(() => computeRulerTicks(sourceDurationSec), [sourceDurationSec]);

  // Live playhead coordinates
  const sourcePlayheadX = useMemo(() => {
    if (playingTarget === 'full') {
      return padX + clamp(playProgress, 0, 1) * plotW;
    }
    if (playingTarget === 'selection') {
      const selDur = Math.max(0, config.endSec - config.startSec);
      return timeToX(config.startSec + playProgress * selDur);
    }
    return null;
  }, [config.endSec, config.startSec, playProgress, playingTarget, plotW, timeToX]);

  const resultPlayheadX = useMemo(() => {
    if (playingTarget === 'result') {
      return resPadX + clamp(playProgress, 0, 1) * resPlotW;
    }
    return null;
  }, [playProgress, playingTarget, resPlotW]);

  const resultSpliceX = useMemo(() => {
    if (!processed || processed.spliceFrame === null || processed.afterMetrics.frameCount <= 0) {
      return null;
    }
    return resPadX + (processed.spliceFrame / processed.afterMetrics.frameCount) * resPlotW;
  }, [processed, resPlotW]);

  const selectionDurationSec = Math.max(0, config.endSec - config.startSec);
  const selectionFraction = sourceDurationSec > 0 ? selectionDurationSec / sourceDurationSec : 0;
  const before = processed?.beforeMetrics;
  const after = processed?.afterMetrics;
  const activeError = !validation.ok ? validationErrorText(validation.error, ui) : errorMsg;

  const channelLabel =
    source.channels.length === 1
      ? ui.unitMono
      : source.channels.length === 2
        ? ui.unitStereo
        : `${formatNumber(lang, source.channels.length)} ${ui.unitChannelsSuffix}`;

  const playbackStatusText =
    playingTarget === 'full'
      ? ui.playingFullStatus
      : playingTarget === 'selection'
        ? ui.playingSelectionStatus
        : playingTarget === 'result'
          ? ui.playingResultStatus
          : '';

  return (
    <div className="stack" dir={textDir}>
      {/* Top KPI summary bar */}
      <div className="panel row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {after ? formatTimestampMs(after.durationSec) : '--:--.---'}
          </strong>
          <span>{ui.statOutputDuration}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {processed ? `${fmtFixed(lang, processed.removedDurationSec, 3)} ${ui.unitSec}` : '--'}
          </strong>
          <span>{ui.statRemovedDuration}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {fmtFixed(lang, selectionDurationSec, 3)} {ui.unitSec}
          </strong>
          <span>
            {ui.statSelectionLength} ({formatPercent(lang, selectionFraction)})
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

      {/* Main interactive waveform panel */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <div className="stack" style={{ gap: '0.2rem' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconWaveSine size={18} aria-hidden="true" />
              {ui.waveformHeading}
            </strong>
            <span className="meta">
              {config.mode === 'keep' ? ui.waveformSubtitleKeep : ui.waveformSubtitleCut}
            </span>
          </div>
          <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <IconCircleCheck size={15} aria-hidden="true" />
            {ui.localBadge}
          </span>
        </div>

        {/* Source SVG Waveform with draggable Start/End handles */}
        <div style={{ width: '100%', overflow: 'hidden', borderRadius: '0.6rem', border: '1px solid var(--line, #cbd5e1)', background: '#0f172a' }}>
          <svg
            ref={svgRef}
            viewBox={`0 0 ${svgW} ${svgH}`}
            role="img"
            aria-label={ui.waveformAria}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={handleSvgPointerUp}
            onPointerCancel={handleSvgPointerUp}
            style={{
              display: 'block',
              width: '100%',
              height: 'auto',
              touchAction: 'none',
              userSelect: 'none',
            }}
          >
            {/* Plot backdrop */}
            <rect x={padX} y={padYTop} width={plotW} height={plotH} fill="#0f172a" />

            {/* Subtle horizontal center zero line */}
            <line
              x1={padX}
              y1={centerY}
              x2={padX + plotW}
              y2={centerY}
              stroke="#334155"
              strokeWidth={1}
            />

            {/* Mode-aware shaded keep vs cut regions */}
            {config.mode === 'keep' ? (
              <>
                <rect
                  x={padX}
                  y={padYTop}
                  width={Math.max(0, startX - padX)}
                  height={plotH}
                  fill="rgba(15, 23, 42, 0.72)"
                />
                <rect
                  x={startX}
                  y={padYTop}
                  width={selRectW}
                  height={plotH}
                  fill="rgba(16, 185, 129, 0.16)"
                />
                <rect
                  x={endX}
                  y={padYTop}
                  width={Math.max(0, padX + plotW - endX)}
                  height={plotH}
                  fill="rgba(15, 23, 42, 0.72)"
                />
              </>
            ) : (
              <>
                <rect
                  x={padX}
                  y={padYTop}
                  width={Math.max(0, startX - padX)}
                  height={plotH}
                  fill="rgba(16, 185, 129, 0.14)"
                />
                <rect
                  x={startX}
                  y={padYTop}
                  width={selRectW}
                  height={plotH}
                  fill="rgba(239, 68, 68, 0.24)"
                />
                <rect
                  x={endX}
                  y={padYTop}
                  width={Math.max(0, padX + plotW - endX)}
                  height={plotH}
                  fill="rgba(16, 185, 129, 0.14)"
                />
              </>
            )}

            {/* Source waveform polygon */}
            {sourcePath && (
              <path
                d={sourcePath}
                fill={config.mode === 'keep' ? 'rgba(56, 189, 248, 0.72)' : 'rgba(52, 211, 153, 0.68)'}
                stroke={config.mode === 'keep' ? '#38bdf8' : '#34d399'}
                strokeWidth={0.8}
              />
            )}

            {/* Time tick ruler */}
            <line
              x1={padX}
              y1={svgH - padYBot}
              x2={padX + plotW}
              y2={svgH - padYBot}
              stroke="#475569"
              strokeWidth={1}
            />
            {rulerTicks.map((tickSec) => {
              const tx = timeToX(tickSec);
              return (
                <g key={tickSec}>
                  <line
                    x1={tx}
                    y1={svgH - padYBot}
                    x2={tx}
                    y2={svgH - padYBot + 5}
                    stroke="#64748b"
                    strokeWidth={1}
                  />
                  <text
                    x={tx}
                    y={svgH - 8}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize={10}
                    style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                  >
                    {tickSec.toFixed(tickSec % 1 === 0 ? 0 : 1)}
                    {ui.unitSec}
                  </text>
                </g>
              );
            })}

            {/* Selection boundary lines */}
            <rect
              x={startX}
              y={padYTop}
              width={selRectW}
              height={plotH}
              fill="none"
              stroke={config.mode === 'keep' ? '#10b981' : '#f87171'}
              strokeWidth={1.25}
              strokeDasharray={config.mode === 'cut' ? '5 4' : undefined}
            />

            {/* Active playback progress needle */}
            {sourcePlayheadX !== null && (
              <line
                x1={sourcePlayheadX}
                y1={padYTop - 4}
                x2={sourcePlayheadX}
                y2={svgH - padYBot}
                stroke="#facc15"
                strokeWidth={2}
              />
            )}

            {/* Draggable Start handle */}
            <g
              role="slider"
              tabIndex={0}
              aria-label={ui.handleStartAria}
              aria-valuemin={0}
              aria-valuemax={Number(Math.max(0, config.endSec - MIN_SELECTION_SEC).toFixed(3))}
              aria-valuenow={Number(config.startSec.toFixed(3))}
              onPointerDown={handleSvgPointerDown('start')}
              onKeyDown={handleHandleKeyDown('start')}
              style={{ cursor: 'ew-resize' }}
            >
              <line
                x1={startX}
                y1={padYTop - 6}
                x2={startX}
                y2={svgH - padYBot}
                stroke="#10b981"
                strokeWidth={2.5}
              />
              <rect
                x={startX - 9}
                y={padYTop - 18}
                width={18}
                height={18}
                rx={4}
                fill="#10b981"
                stroke="#064e3b"
                strokeWidth={1}
              />
              <line x1={startX - 2} y1={padYTop - 13} x2={startX - 2} y2={padYTop - 5} stroke="#064e3b" strokeWidth={1.5} />
              <line x1={startX + 2} y1={padYTop - 13} x2={startX + 2} y2={padYTop - 5} stroke="#064e3b" strokeWidth={1.5} />
            </g>

            {/* Draggable End handle */}
            <g
              role="slider"
              tabIndex={0}
              aria-label={ui.handleEndAria}
              aria-valuemin={Number(Math.min(sourceDurationSec, config.startSec + MIN_SELECTION_SEC).toFixed(3))}
              aria-valuemax={Number(sourceDurationSec.toFixed(3))}
              aria-valuenow={Number(config.endSec.toFixed(3))}
              onPointerDown={handleSvgPointerDown('end')}
              onKeyDown={handleHandleKeyDown('end')}
              style={{ cursor: 'ew-resize' }}
            >
              <line
                x1={endX}
                y1={padYTop - 6}
                x2={endX}
                y2={svgH - padYBot}
                stroke={config.mode === 'keep' ? '#38bdf8' : '#ef4444'}
                strokeWidth={2.5}
              />
              <rect
                x={endX - 9}
                y={padYTop - 18}
                width={18}
                height={18}
                rx={4}
                fill={config.mode === 'keep' ? '#38bdf8' : '#ef4444'}
                stroke="#0f172a"
                strokeWidth={1}
              />
              <line x1={endX - 2} y1={padYTop - 13} x2={endX - 2} y2={padYTop - 5} stroke="#0f172a" strokeWidth={1.5} />
              <line x1={endX + 2} y1={padYTop - 13} x2={endX + 2} y2={padYTop - 5} stroke="#0f172a" strokeWidth={1.5} />
            </g>
          </svg>
        </div>

        {/* Legend & transport actions */}
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.85rem', alignItems: 'center' }}>
          <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ width: 10, height: 10, borderRadius: 2, background: '#10b981', display: 'inline-block' }} />
            {ui.legendKept}
          </span>
          <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 2,
                background: config.mode === 'keep' ? '#334155' : '#ef4444',
                display: 'inline-block',
              }}
            />
            {ui.legendRemoved}
          </span>
          {config.mode === 'cut' && (
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: '#f59e0b', display: 'inline-block' }} />
              {ui.legendSplice}
            </span>
          )}
          <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ width: 10, height: 3, borderRadius: 2, background: '#facc15', display: 'inline-block' }} />
            {ui.legendPlayhead}
          </span>
        </div>

        {/* Playback A/B + Export row */}
        <div
          className="stack"
          style={{
            gap: '0.45rem',
            paddingTop: '0.5rem',
            borderTop: '1px solid var(--line, #e2e8f0)',
          }}
        >
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <strong style={{ fontSize: '0.95rem' }}>{ui.playbackHeading}</strong>
            <span className="meta">{ui.playbackHint}</span>
          </div>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn"
            onClick={() => startPlayback('full')}
          >
            {playingTarget === 'full' ? (
              <IconPlayerStop size={17} aria-hidden="true" />
            ) : (
              <IconPlayerPlay size={17} aria-hidden="true" />
            )}
            {playingTarget === 'full' ? ui.stopBtn : ui.playFullBtn}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => startPlayback('selection')}
            disabled={!processed}
          >
            {playingTarget === 'selection' ? (
              <IconPlayerStop size={17} aria-hidden="true" />
            ) : (
              <IconPlayerPlay size={17} aria-hidden="true" />
            )}
            {playingTarget === 'selection' ? ui.stopBtn : ui.playSelectionBtn}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => startPlayback('result')}
            disabled={!processed}
          >
            {playingTarget === 'result' ? (
              <IconPlayerStop size={17} aria-hidden="true" />
            ) : (
              <IconPlayerPlay size={17} aria-hidden="true" />
            )}
            {playingTarget === 'result' ? ui.stopBtn : ui.playResultBtn}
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
        </div>

        {(playbackStatusText || statusMsg) && (
          <p className="meta" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <IconCheck size={15} aria-hidden="true" />
            {playbackStatusText || statusMsg}
          </p>
        )}

        {activeError && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.65rem 0.85rem',
              borderRadius: '0.5rem',
              border: '1px solid #ef4444',
              background: 'rgba(239, 68, 68, 0.08)',
              color: '#b91c1c',
            }}
          >
            <IconAlertTriangle size={17} aria-hidden="true" />
            <span>{activeError}</span>
          </div>
        )}
      </section>

      {/* Main split workbench */}
      <div className="split">
        {/* Left column: Source dropzone + Mode selector + Precision timestamps */}
        <div className="stack">
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconMusic size={18} aria-hidden="true" />
                {ui.sourceHeading}
              </strong>
              <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {source.kind === 'demo' ? ui.demoSourceBadge : ui.fileSourceBadge} ·{' '}
                {fmtFixed(lang, source.sampleRate / 1000, 1)} {ui.unitKhz} · {channelLabel}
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
                padding: '0.9rem',
                textAlign: 'center',
                cursor: 'pointer',
                background: isDragOver ? 'rgba(2, 132, 199, 0.08)' : 'transparent',
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              <div className="stack" style={{ alignItems: 'center', gap: '0.35rem' }}>
                <IconUpload size={20} aria-hidden="true" />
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
                <IconUpload size={16} aria-hidden="true" />
                {ui.chooseFileBtn}
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleLoadDemo}
                disabled={isDecoding}
              >
                <IconSparkles size={16} aria-hidden="true" />
                {ui.loadDemoBtn}
              </button>
            </div>

            <span className="meta">
              {ui.activeSourceLabel}{' '}
              <strong style={{ color: 'var(--fg, inherit)' }}>{source.name}</strong>
            </span>
          </section>

          <section className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconScissors size={18} aria-hidden="true" />
              {ui.modeHeading}
            </strong>
            <div className="pair">
              <button
                type="button"
                className={config.mode === 'keep' ? 'btn primary' : 'btn'}
                onClick={() => handleModeChange('keep')}
                aria-pressed={config.mode === 'keep'}
                style={{ flexDirection: 'column', alignItems: 'flex-start', textAlign: 'start', gap: '0.15rem', padding: '0.65rem 0.8rem' }}
              >
                <span style={{ fontWeight: 700 }}>{ui.modeKeepLabel}</span>
                <span style={{ fontSize: '0.8rem', opacity: 0.88, fontWeight: 400 }}>{ui.modeKeepDesc}</span>
              </button>
              <button
                type="button"
                className={config.mode === 'cut' ? 'btn primary' : 'btn'}
                onClick={() => handleModeChange('cut')}
                aria-pressed={config.mode === 'cut'}
                style={{ flexDirection: 'column', alignItems: 'flex-start', textAlign: 'start', gap: '0.15rem', padding: '0.65rem 0.8rem' }}
              >
                <span style={{ fontWeight: 700 }}>{ui.modeCutLabel}</span>
                <span style={{ fontSize: '0.8rem', opacity: 0.88, fontWeight: 400 }}>{ui.modeCutDesc}</span>
              </button>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', paddingTop: '0.5rem', borderTop: '1px solid var(--line, #e2e8f0)' }}>
              <strong>{ui.precisionHeading}</strong>
              <div className="actions" style={{ gap: '0.35rem' }}>
                <button type="button" className="btn" onClick={handleResetSelection}>
                  {ui.resetSelectionBtn}
                </button>
                <button type="button" className="btn" onClick={handleResetAll}>
                  <IconRefresh size={15} aria-hidden="true" />
                  {ui.resetAllBtn}
                </button>
              </div>
            </div>

            <div className="pair">
              <label>
                {ui.startTimeLabel}
                <input
                  type="text"
                  value={startText}
                  placeholder={ui.timestampPlaceholder}
                  onChange={(e) => setStartText(e.target.value)}
                  onBlur={commitStartText}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitStartText();
                  }}
                  style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                />
              </label>
              <label>
                {ui.endTimeLabel}
                <input
                  type="text"
                  value={endText}
                  placeholder={ui.timestampPlaceholder}
                  onChange={(e) => setEndText(e.target.value)}
                  onBlur={commitEndText}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitEndText();
                  }}
                  style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                />
              </label>
            </div>

            <span className="meta">{ui.timestampHint}</span>
            {timestampErr && (
              <span role="alert" style={{ color: '#b91c1c', fontSize: '0.88rem' }}>
                {timestampErr}
              </span>
            )}

            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={handleSnapZeroCrossings}
                disabled={source.channels.length === 0}
              >
                <IconSparkles size={16} aria-hidden="true" />
                {ui.snapZeroBtn}
              </button>
            </div>
          </section>
        </div>

        {/* Right column: Crossfade, Micro Fades, Normalize, WAV export & Result Preview */}
        <div className="stack">
          <section className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAdjustments size={18} aria-hidden="true" />
              {ui.smoothingHeading}
            </strong>

            <Range
              label={ui.crossfadeLabel}
              value={config.crossfadeMs}
              min={0}
              max={MAX_CROSSFADE_MS}
              step={1}
              unit={` ${ui.unitMs}`}
              onChange={(v) => setConfig((prev) => ({ ...prev, crossfadeMs: v }))}
            />
            <span className="meta">
              {config.mode === 'cut' ? ui.crossfadeHint : ui.crossfadeDisabledNote}
            </span>

            <div className="pair">
              <Range
                label={ui.microFadeInLabel}
                value={config.fadeInMs}
                min={0}
                max={MAX_MICRO_FADE_MS}
                step={5}
                unit={` ${ui.unitMs}`}
                onChange={(v) => setConfig((prev) => ({ ...prev, fadeInMs: v }))}
              />
              <Range
                label={ui.microFadeOutLabel}
                value={config.fadeOutMs}
                min={0}
                max={MAX_MICRO_FADE_MS}
                step={5}
                unit={` ${ui.unitMs}`}
                onChange={(v) => setConfig((prev) => ({ ...prev, fadeOutMs: v }))}
              />
            </div>

            <label className="row" style={{ cursor: 'pointer', justifyContent: 'flex-start', gap: '0.55rem' }}>
              <input
                type="checkbox"
                checked={config.normalizeEnabled}
                onChange={(e) => setConfig((prev) => ({ ...prev, normalizeEnabled: e.target.checked }))}
              />
              <span>{ui.normalizeLabel}</span>
            </label>
            <span className="meta">
              {ui.normalizeHint}{' '}
              {config.normalizeEnabled && processed && (
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  ({ui.appliedGainNote} {fmtSigned(lang, processed.appliedGainDb, 2)} {ui.unitDb})
                </strong>
              )}
            </span>

            <div className="pair">
              <label>
                {ui.bitDepthLabel}
                <select
                  value={String(config.bitDepth)}
                  onChange={(e) => {
                    const depth: BitDepth = e.target.value === '24' ? 24 : 16;
                    setConfig((prev) => ({ ...prev, bitDepth: depth }));
                  }}
                >
                  <option value="16">{ui.bitDepth16}</option>
                  <option value="24">{ui.bitDepth24}</option>
                </select>
              </label>
              <div className="stack" style={{ gap: '0.25rem', justifyContent: 'center' }}>
                <label className="row" style={{ cursor: config.bitDepth === 16 ? 'pointer' : 'not-allowed', justifyContent: 'flex-start', gap: '0.5rem', opacity: config.bitDepth === 16 ? 1 : 0.6 }}>
                  <input
                    type="checkbox"
                    checked={config.ditherEnabled && config.bitDepth === 16}
                    disabled={config.bitDepth !== 16}
                    onChange={(e) => setConfig((prev) => ({ ...prev, ditherEnabled: e.target.checked }))}
                  />
                  <span>{ui.ditherLabel}</span>
                </label>
                <span className="meta">{ui.ditherHint}</span>
              </div>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem', paddingTop: '0.4rem', borderTop: '1px solid var(--line, #e2e8f0)' }}>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <IconInfoCircle size={15} aria-hidden="true" />
                {ui.headerSummaryLabel}{' '}
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {config.bitDepth}-bit PCM · {fmtFixed(lang, source.sampleRate / 1000, 1)} {ui.unitKhz} · {channelLabel}
                </strong>
              </span>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <IconCircleCheck size={15} aria-hidden="true" />
                {ui.wavHeaderVerified}
              </span>
            </div>
          </section>

          {/* Result Preview Waveform */}
          <section className="panel stack">
            <div className="stack" style={{ gap: '0.15rem' }}>
              <strong>{ui.resultWaveformHeading}</strong>
              <span className="meta">{ui.resultWaveformSubtitle}</span>
            </div>
            <div style={{ width: '100%', overflow: 'hidden', borderRadius: '0.6rem', border: '1px solid var(--line, #cbd5e1)', background: '#0f172a' }}>
              <svg
                viewBox={`0 0 ${resW} ${resH}`}
                role="img"
                aria-label={ui.resultWaveformAria}
                style={{ display: 'block', width: '100%', height: 'auto' }}
              >
                <line x1={resPadX} y1={resH / 2} x2={resW - resPadX} y2={resH / 2} stroke="#334155" strokeWidth={1} />
                {resultPath && (
                  <path
                    d={resultPath}
                    fill="rgba(16, 185, 129, 0.58)"
                    stroke="#34d399"
                    strokeWidth={0.9}
                  />
                )}
                {resultSpliceX !== null && (
                  <line
                    x1={resultSpliceX}
                    y1={resPadY - 6}
                    x2={resultSpliceX}
                    y2={resH - resPadY + 6}
                    stroke="#f59e0b"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                  />
                )}
                {resultPlayheadX !== null && (
                  <line
                    x1={resultPlayheadX}
                    y1={resPadY - 8}
                    x2={resultPlayheadX}
                    y2={resH - resPadY + 8}
                    stroke="#facc15"
                    strokeWidth={2}
                  />
                )}
              </svg>
            </div>
          </section>
        </div>
      </div>

      {/* Metrics table */}
      <section className="panel stack">
        <strong>{ui.metricsHeading}</strong>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colMetric}</th>
                <th>{ui.colSource}</th>
                <th>{ui.colResult}</th>
                <th>{ui.colDelta}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{ui.metricDuration}</td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {before ? formatTimestampMs(before.durationSec) : '--'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {after ? formatTimestampMs(after.durationSec) : '--'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {before && after ? `${fmtSigned(lang, after.durationSec - before.durationSec, 3)} ${ui.unitSec}` : '--'}
                </td>
              </tr>
              <tr>
                <td>{ui.metricFrames}</td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {before ? `${formatNumber(lang, before.frameCount)} ${ui.unitFrames}` : '--'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {after ? `${formatNumber(lang, after.frameCount)} ${ui.unitFrames}` : '--'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {before && after ? fmtSigned(lang, after.frameCount - before.frameCount, 0) : '--'}
                </td>
              </tr>
              <tr>
                <td>{ui.metricPeak}</td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {before ? `${fmtFixed(lang, before.peakDbfs, 2)} ${ui.unitDbfs}` : '--'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {after ? `${fmtFixed(lang, after.peakDbfs, 2)} ${ui.unitDbfs}` : '--'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {before && after ? `${fmtSigned(lang, after.peakDbfs - before.peakDbfs, 2)} ${ui.unitDb}` : '--'}
                </td>
              </tr>
              <tr>
                <td>{ui.metricRms}</td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {before ? `${fmtFixed(lang, before.rmsDbfs, 2)} ${ui.unitDbfs}` : '--'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {after ? `${fmtFixed(lang, after.rmsDbfs, 2)} ${ui.unitDbfs}` : '--'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {before && after ? `${fmtSigned(lang, after.rmsDbfs - before.rmsDbfs, 2)} ${ui.unitDb}` : '--'}
                </td>
              </tr>
              <tr>
                <td>{ui.metricCrest}</td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {before ? `${fmtFixed(lang, before.crestDb, 2)} ${ui.unitDb}` : '--'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {after ? `${fmtFixed(lang, after.crestDb, 2)} ${ui.unitDb}` : '--'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {before && after ? `${fmtSigned(lang, after.crestDb - before.crestDb, 2)} ${ui.unitDb}` : '--'}
                </td>
              </tr>
              <tr>
                <td>{ui.metricClipped}</td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {before ? formatNumber(lang, before.clippedSamples) : '--'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {after ? formatNumber(lang, after.clippedSamples) : '--'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {before && after ? fmtSigned(lang, after.clippedSamples - before.clippedSamples, 0) : '--'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
          <IconCircleCheck size={15} aria-hidden="true" />
          {ui.wavHeaderVerified}
        </span>
      </section>
    </div>
  );
}
