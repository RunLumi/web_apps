import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCircleCheck,
  IconDownload,
  IconInfoCircle,
  IconMusic,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconScissors,
  IconShieldLock,
  IconSparkles,
  IconTrash,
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
  MAX_FADE_MS,
  MAX_RECORDING_SECONDS,
  MAX_SILENCE_THRESHOLD_DB,
  MAX_TAKES,
  MAX_TAKE_NAME_LENGTH,
  MIN_SILENCE_THRESHOLD_DB,
  MIN_TRIM_DURATION_SEC,
  VU_FLOOR_DB,
  clamp,
  computeVuMeter,
  concatenateChunks,
  createDefaultCleanupConfig,
  detectSpeechBounds,
  encodeWavPcm16,
  formatTimer,
  formatTimestampMs,
  generateDemoVoiceMemo,
  parseWavHeader,
  processMemoAudio,
  validateMemoConfig,
  type ChannelMode,
  type MemoCleanupConfig,
  type RecordingState,
  type ValidationErrorCode,
  type WaveformBucket,
} from './memoDsp';

type AudioWindow = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

type MemoTake = {
  id: string;
  name: string;
  kind: 'demo' | 'recorded';
  samples: Float32Array;
  sampleRate: number;
  createdAtMs: number;
};

type PlaybackTarget = 'none' | 'original' | 'processed' | 'take';
type DragHandle = 'none' | 'start' | 'end';

type LiveMeter = {
  rmsDbfs: number;
  peakDbfs: number;
  levelFraction: number;
  peakFraction: number;
  clipping: boolean;
};

const IDLE_METER: LiveMeter = {
  rmsDbfs: -120,
  peakDbfs: -120,
  levelFraction: 0,
  peakFraction: 0,
  clipping: false,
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

function roundToMs(seconds: number): number {
  return Math.round(seconds * 1000) / 1000;
}

function slugifyName(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'voice-memo';
}

function validationErrorText(
  code: ValidationErrorCode,
  ui: Record<string, string>,
): string {
  if (code === 'invalid_range') return ui.errInvalidRange;
  if (code === 'selection_too_short') return ui.errSelectionTooShort;
  if (code === 'invalid_threshold') return ui.errInvalidThreshold;
  if (code === 'invalid_fade_in') return ui.errInvalidFadeIn;
  if (code === 'invalid_fade_out') return ui.errInvalidFadeOut;
  if (code === 'invalid_channel_mode') return ui.errInvalidChannelMode;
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
  else if (durationSec <= 15) step = 1;
  else if (durationSec <= 30) step = 2.5;
  else if (durationSec <= 60) step = 5;
  else if (durationSec <= 180) step = 15;
  else step = 30;

  const ticks: number[] = [];
  const maxCount = 20;
  let t = 0;
  while (t <= durationSec + 1e-6 && ticks.length < maxCount) {
    ticks.push(Math.round(t * 1000) / 1000);
    t += step;
  }
  if (ticks.length === 0 || Math.abs(ticks[ticks.length - 1] - durationSec) > step * 0.25) {
    ticks.push(Math.round(durationSec * 1000) / 1000);
  }
  return ticks;
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as AudioWindow;
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function buildDemoTake(name: string): MemoTake {
  const samples = generateDemoVoiceMemo(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
  return {
    id: 'demo-initial',
    name,
    kind: 'demo',
    samples,
    sampleRate: DEMO_SAMPLE_RATE,
    createdAtMs: 0,
  };
}

const WAVE_WIDTH = 720;
const WAVE_HEIGHT = 176;
const WAVE_PAD_X = 20;
const WAVE_PAD_TOP = 26;
const WAVE_PAD_BOT = 28;
const PLOT_WIDTH = WAVE_WIDTH - WAVE_PAD_X * 2;
const PLOT_HEIGHT = WAVE_HEIGHT - WAVE_PAD_TOP - WAVE_PAD_BOT;

const VU_WIDTH = 560;
const VU_HEIGHT = 46;
const VU_PAD_X = 12;
const VU_BAR_Y = 8;
const VU_BAR_H = 18;
const VU_BAR_W = VU_WIDTH - VU_PAD_X * 2;

export default function App({ lang, ui }: AppProps) {
  const dir = getLocale(lang).dir;
  const isRtl = dir === 'rtl';

  const [takes, setTakes] = useState<MemoTake[]>(() => [
    buildDemoTake(ui.demoTakeName),
  ]);
  const [activeTakeId, setActiveTakeId] = useState<string>('demo-initial');
  const [config, setConfig] = useState<MemoCleanupConfig>(() =>
    createDefaultCleanupConfig(DEMO_DURATION_SEC),
  );

  // Recording state
  const [recState, setRecState] = useState<RecordingState>('idle');
  const [recSeconds, setRecSeconds] = useState<number>(0);
  const [liveMeter, setLiveMeter] = useState<LiveMeter>(IDLE_METER);
  const [micError, setMicError] = useState<string>('');
  const [autoTrimMsg, setAutoTrimMsg] = useState<string>('');
  const [downloadMsg, setDownloadMsg] = useState<string>('');

  // Playback state
  const [playbackTarget, setPlaybackTarget] = useState<PlaybackTarget>('none');
  const [playingTakeId, setPlayingTakeId] = useState<string>('');
  const [playheadSec, setPlayheadSec] = useState<number>(0);

  // Dragging state
  const [dragHandle, setDragHandle] = useState<DragHandle>('none');
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Recording refs for strict teardown
  const recStreamRef = useRef<MediaStream | null>(null);
  const recCtxRef = useRef<AudioContext | null>(null);
  const recSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const recProcRef = useRef<ScriptProcessorNode | null>(null);
  const recSilentGainRef = useRef<GainNode | null>(null);
  const recChunksRef = useRef<Float32Array[]>([]);
  const recFramesRef = useRef<number>(0);
  const recSampleRateRef = useRef<number>(DEMO_SAMPLE_RATE);
  const recPausedRef = useRef<boolean>(false);
  const takeCounterRef = useRef<number>(1);
  const peakHoldRef = useRef<number>(0);

  // Playback refs
  const playCtxRef = useRef<AudioContext | null>(null);
  const playSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const playRafRef = useRef<number>(0);
  const playStartCtxTimeRef = useRef<number>(0);
  const playOffsetRef = useRef<number>(0);
  const playDurationRef = useRef<number>(0);

  const activeTake = useMemo(
    () => takes.find((t) => t.id === activeTakeId) ?? takes[0] ?? null,
    [takes, activeTakeId],
  );

  const sourceDurationSec = useMemo(
    () =>
      activeTake && activeTake.sampleRate > 0
        ? activeTake.samples.length / activeTake.sampleRate
        : 0,
    [activeTake],
  );

  const validation = useMemo(
    () => validateMemoConfig(config, sourceDurationSec),
    [config, sourceDurationSec],
  );

  const processed = useMemo(() => {
    if (!activeTake || !validation.ok) return null;
    try {
      return processMemoAudio(
        activeTake.samples,
        activeTake.sampleRate,
        config,
        DEFAULT_WAVEFORM_BUCKETS,
      );
    } catch {
      return null;
    }
  }, [activeTake, config, validation.ok]);

  const wavBytesInfo = useMemo(() => {
    if (!processed) return null;
    const numChannels = processed.outputChannels.length;
    const frameCount = processed.outputChannels[0].length;
    const totalBytes = 44 + frameCount * numChannels * 2;
    return { numChannels, frameCount, totalBytes };
  }, [processed]);

  // Helper to stop playback cleanly
  const stopPlayback = useCallback(() => {
    if (playRafRef.current) {
      cancelAnimationFrame(playRafRef.current);
      playRafRef.current = 0;
    }
    const node = playSourceRef.current;
    playSourceRef.current = null;
    if (node) {
      node.onended = null;
      try {
        node.stop();
      } catch {
        // Already stopped
      }
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect error
      }
    }
    setPlaybackTarget('none');
    setPlayingTakeId('');
  }, []);

  // Helper to teardown microphone stream and recording audio graph
  const teardownRecordingGraph = useCallback(() => {
    const proc = recProcRef.current;
    recProcRef.current = null;
    if (proc) {
      proc.onaudioprocess = null;
      try {
        proc.disconnect();
      } catch {
        // Ignore
      }
    }

    const src = recSourceRef.current;
    recSourceRef.current = null;
    if (src) {
      try {
        src.disconnect();
      } catch {
        // Ignore
      }
    }

    const gain = recSilentGainRef.current;
    recSilentGainRef.current = null;
    if (gain) {
      try {
        gain.disconnect();
      } catch {
        // Ignore
      }
    }

    const stream = recStreamRef.current;
    recStreamRef.current = null;
    if (stream) {
      const tracks = stream.getTracks();
      for (let i = 0; i < tracks.length; i++) {
        tracks[i].stop();
      }
    }

    const ctx = recCtxRef.current;
    recCtxRef.current = null;
    if (ctx && ctx.state !== 'closed') {
      void ctx.close().catch(() => {
        // Ignore close error
      });
    }
  }, []);

  // Cleanup everything on unmount
  useEffect(() => {
    return () => {
      stopPlayback();
      teardownRecordingGraph();
      const playCtx = playCtxRef.current;
      playCtxRef.current = null;
      if (playCtx && playCtx.state !== 'closed') {
        void playCtx.close().catch(() => {
          // Ignore close error
        });
      }
    };
  }, [stopPlayback, teardownRecordingGraph]);

  const selectTake = useCallback(
    (take: MemoTake) => {
      stopPlayback();
      setActiveTakeId(take.id);
      const dur = take.sampleRate > 0 ? take.samples.length / take.sampleRate : DEMO_DURATION_SEC;
      setConfig((prev) => ({
        ...prev,
        trimStartSec: 0,
        trimEndSec: dur,
      }));
      setPlayheadSec(0);
      setAutoTrimMsg('');
      setDownloadMsg('');
    },
    [stopPlayback],
  );

  const finalizeRecording = useCallback(() => {
    teardownRecordingGraph();
    const merged = concatenateChunks(recChunksRef.current);
    const sr = recSampleRateRef.current;
    recChunksRef.current = [];
    recFramesRef.current = 0;
    recPausedRef.current = false;
    peakHoldRef.current = 0;
    setRecState('idle');
    setRecSeconds(0);
    setLiveMeter(IDLE_METER);

    if (merged.length < Math.round(sr * 0.05)) {
      setMicError(ui.errRecordingTooShort);
      return;
    }

    const takeNum = takeCounterRef.current;
    takeCounterRef.current += 1;
    const newTake: MemoTake = {
      id: `take-${Date.now()}-${takeNum}`,
      name: ui.recordedTakeName.replace('{n}', String(takeNum)),
      kind: 'recorded',
      samples: merged,
      sampleRate: sr,
      createdAtMs: Date.now(),
    };

    setTakes((prev) => {
      const next = [newTake, ...prev];
      return next.length > MAX_TAKES ? next.slice(0, MAX_TAKES) : next;
    });
    setActiveTakeId(newTake.id);
    setConfig((prev) => ({
      ...prev,
      trimStartSec: 0,
      trimEndSec: merged.length / sr,
    }));
    setPlayheadSec(0);
    setAutoTrimMsg('');
    setDownloadMsg('');
  }, [teardownRecordingGraph, ui.errRecordingTooShort, ui.recordedTakeName]);

  const handleStartRecording = useCallback(async () => {
    setMicError('');
    setAutoTrimMsg('');
    setDownloadMsg('');
    stopPlayback();

    const AudioCtx = getAudioContextConstructor();
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      !AudioCtx
    ) {
      setMicError(ui.errMicUnsupported);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      recStreamRef.current = stream;
      recCtxRef.current = ctx;
      recSampleRateRef.current = ctx.sampleRate;
      recChunksRef.current = [];
      recFramesRef.current = 0;
      recPausedRef.current = false;
      peakHoldRef.current = 0;

      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;

      processor.onaudioprocess = (event) => {
        if (recPausedRef.current) return;
        const input = event.inputBuffer.getChannelData(0);
        const copy = new Float32Array(input.length);
        copy.set(input);

        const vu = computeVuMeter(copy, VU_FLOOR_DB);
        const heldPeak = Math.max(vu.peakFraction, peakHoldRef.current * 0.94);
        peakHoldRef.current = heldPeak;
        setLiveMeter({
          rmsDbfs: vu.rmsDbfs,
          peakDbfs: vu.peakDbfs,
          levelFraction: vu.levelFraction,
          peakFraction: heldPeak,
          clipping: vu.clipping,
        });

        const nextFrames = recFramesRef.current + copy.length;
        const maxFrames = Math.round(MAX_RECORDING_SECONDS * recSampleRateRef.current);
        if (nextFrames >= maxFrames) {
          const remaining = Math.max(0, maxFrames - recFramesRef.current);
          if (remaining > 0) {
            recChunksRef.current.push(copy.slice(0, remaining));
            recFramesRef.current += remaining;
          }
          setRecSeconds(recFramesRef.current / recSampleRateRef.current);
          finalizeRecording();
          return;
        }

        recChunksRef.current.push(copy);
        recFramesRef.current = nextFrames;
        setRecSeconds(nextFrames / recSampleRateRef.current);
      };

      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(ctx.destination);

      recSourceRef.current = source;
      recProcRef.current = processor;
      recSilentGainRef.current = silentGain;

      setRecSeconds(0);
      setLiveMeter(IDLE_METER);
      setRecState('recording');
    } catch {
      teardownRecordingGraph();
      setRecState('idle');
      setMicError(ui.errMicDenied);
    }
  }, [
    finalizeRecording,
    stopPlayback,
    teardownRecordingGraph,
    ui.errMicDenied,
    ui.errMicUnsupported,
  ]);

  const handleTogglePause = useCallback(() => {
    if (recState === 'recording') {
      recPausedRef.current = true;
      setRecState('paused');
      setLiveMeter((prev) => ({ ...prev, levelFraction: 0 }));
    } else if (recState === 'paused') {
      recPausedRef.current = false;
      setRecState('recording');
    }
  }, [recState]);

  const handleReloadDemo = useCallback(() => {
    stopPlayback();
    const demo = buildDemoTake(ui.demoTakeName);
    const id = `demo-${Date.now()}`;
    const stampedDemo: MemoTake = { ...demo, id };
    setTakes((prev) => {
      const next = [stampedDemo, ...prev];
      return next.length > MAX_TAKES ? next.slice(0, MAX_TAKES) : next;
    });
    setActiveTakeId(id);
    setConfig(createDefaultCleanupConfig(DEMO_DURATION_SEC));
    setPlayheadSec(0);
    setAutoTrimMsg('');
    setDownloadMsg('');
  }, [stopPlayback, ui.demoTakeName]);

  const handleDeleteTake = useCallback(
    (id: string) => {
      if (playingTakeId === id) {
        stopPlayback();
      }
      setTakes((prev) => {
        const remaining: MemoTake[] = prev.filter((t) => t.id !== id);
        if (remaining.length === 0) {
          const demo = buildDemoTake(ui.demoTakeName);
          const freshId = `demo-${Date.now()}`;
          const freshDemo: MemoTake = { ...demo, id: freshId };
          setActiveTakeId(freshId);
          setConfig(createDefaultCleanupConfig(DEMO_DURATION_SEC));
          setPlayheadSec(0);
          return [freshDemo];
        }
        if (activeTakeId === id) {
          const next = remaining[0];
          const dur = next.sampleRate > 0 ? next.samples.length / next.sampleRate : DEMO_DURATION_SEC;
          setActiveTakeId(next.id);
          setConfig((cfg) => ({ ...cfg, trimStartSec: 0, trimEndSec: dur }));
          setPlayheadSec(0);
        }
        return remaining;
      });
    },
    [activeTakeId, playingTakeId, stopPlayback, ui.demoTakeName],
  );

  const handleRenameTake = useCallback((id: string, value: string) => {
    const clipped = value.slice(0, MAX_TAKE_NAME_LENGTH);
    setTakes((prev) =>
      prev.map((t) => (t.id === id ? { ...t, name: clipped } : t)),
    );
  }, []);

  const playChannels = useCallback(
    async (
      target: PlaybackTarget,
      channels: readonly Float32Array[],
      sampleRate: number,
      startOffsetSec: number,
      takeId = '',
    ) => {
      if (channels.length === 0 || channels[0].length === 0) return;
      stopPlayback();

      const AudioCtx = getAudioContextConstructor();
      if (!AudioCtx) {
        setMicError(ui.errPlaybackUnsupported);
        return;
      }

      try {
        let ctx = playCtxRef.current;
        if (!ctx || ctx.state === 'closed') {
          ctx = new AudioCtx();
          playCtxRef.current = ctx;
        }
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }

        const frameCount = channels[0].length;
        const audioBuf = ctx.createBuffer(channels.length, frameCount, sampleRate);
        for (let c = 0; c < channels.length; c++) {
          const copy = new Float32Array(channels[c].length);
          copy.set(channels[c]);
          audioBuf.copyToChannel(copy, c);
        }

        const src = ctx.createBufferSource();
        src.buffer = audioBuf;
        src.connect(ctx.destination);

        const totalDur = frameCount / sampleRate;
        const safeOffset = clamp(startOffsetSec, 0, Math.max(0, totalDur - 0.01));

        playSourceRef.current = src;
        playStartCtxTimeRef.current = ctx.currentTime;
        playOffsetRef.current = safeOffset;
        playDurationRef.current = totalDur;

        setPlaybackTarget(target);
        setPlayingTakeId(takeId);
        setPlayheadSec(safeOffset);

        src.onended = () => {
          if (playSourceRef.current === src) {
            stopPlayback();
            setPlayheadSec(0);
          }
        };

        src.start(0, safeOffset);

        const tick = () => {
          const activeCtx = playCtxRef.current;
          if (!activeCtx || !playSourceRef.current) return;
          const elapsed = activeCtx.currentTime - playStartCtxTimeRef.current;
          const pos = playOffsetRef.current + elapsed;
          if (pos >= playDurationRef.current) {
            stopPlayback();
            setPlayheadSec(0);
            return;
          }
          setPlayheadSec(pos);
          playRafRef.current = requestAnimationFrame(tick);
        };
        playRafRef.current = requestAnimationFrame(tick);
      } catch {
        stopPlayback();
        setMicError(ui.errPlaybackUnsupported);
      }
    },
    [stopPlayback, ui.errPlaybackUnsupported],
  );

  const handlePlayOriginal = useCallback(() => {
    if (!activeTake) return;
    if (playbackTarget === 'original') {
      stopPlayback();
      return;
    }
    const startAt =
      playheadSec >= 0 && playheadSec < sourceDurationSec - 0.05 ? playheadSec : 0;
    void playChannels('original', [activeTake.samples], activeTake.sampleRate, startAt, activeTake.id);
  }, [activeTake, playChannels, playbackTarget, playheadSec, sourceDurationSec, stopPlayback]);

  const handlePlayProcessed = useCallback(() => {
    if (!processed) return;
    if (playbackTarget === 'processed') {
      stopPlayback();
      return;
    }
    void playChannels(
      'processed',
      processed.outputChannels,
      processed.sampleRate,
      0,
      activeTake?.id ?? '',
    );
  }, [activeTake, playChannels, playbackTarget, processed, stopPlayback]);

  const handleAutoTrim = useCallback(() => {
    if (!activeTake) return;
    stopPlayback();
    const res = detectSpeechBounds(
      activeTake.samples,
      activeTake.sampleRate,
      config.silenceThresholdDb,
    );
    if (!res.foundSpeech) {
      setAutoTrimMsg(ui.autoTrimNoSpeech);
      return;
    }
    setConfig((prev) => ({
      ...prev,
      trimStartSec: roundToMs(res.trimStartSec),
      trimEndSec: roundToMs(res.trimEndSec),
    }));
    setPlayheadSec(res.trimStartSec);
    setAutoTrimMsg(
      ui.autoTrimStatus
        .replace('{lead}', fmtFixed(lang, res.trimmedLeadingSec, 2))
        .replace('{trail}', fmtFixed(lang, res.trimmedTrailingSec, 2))
        .replace('{db}', fmtFixed(lang, config.silenceThresholdDb, 0)),
    );
  }, [
    activeTake,
    config.silenceThresholdDb,
    lang,
    stopPlayback,
    ui.autoTrimNoSpeech,
    ui.autoTrimStatus,
  ]);

  const handleResetRange = useCallback(() => {
    if (sourceDurationSec <= 0) return;
    setConfig((prev) => ({
      ...prev,
      trimStartSec: 0,
      trimEndSec: roundToMs(sourceDurationSec),
    }));
    setAutoTrimMsg('');
  }, [sourceDurationSec]);

  const handleDownloadWav = useCallback(() => {
    if (!processed || !activeTake) return;
    try {
      const bytes = encodeWavPcm16(processed.outputChannels, processed.sampleRate);
      parseWavHeader(bytes);
      const blob = new Blob([new Uint8Array(bytes)], { type: 'audio/wav' });
      const fileName = `${slugifyName(activeTake.name)}-trimmed.wav`;
      const href = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = href;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(href), 30000);
      setDownloadMsg(
        ui.wavDownloadedStatus
          .replace('{name}', fileName)
          .replace('{size}', formatBytes(lang, bytes.byteLength)),
      );
    } catch {
      setMicError(ui.errGeneric);
    }
  }, [activeTake, lang, processed, ui.errGeneric, ui.wavDownloadedStatus]);

  // Waveform pointer interaction (drag handles + click-to-scrub)
  const clientXToSec = useCallback(
    (clientX: number): number => {
      const svg = svgRef.current;
      if (!svg || sourceDurationSec <= 0) return 0;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0) return 0;
      const svgX = ((clientX - rect.left) / rect.width) * WAVE_WIDTH;
      const frac = clamp((svgX - WAVE_PAD_X) / PLOT_WIDTH, 0, 1);
      return roundToMs(frac * sourceDurationSec);
    },
    [sourceDurationSec],
  );

  const handleSvgPointerDown = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      if (dragHandle !== 'none' || sourceDurationSec <= 0) return;
      const sec = clientXToSec(event.clientX);
      setPlayheadSec(sec);
      if (playbackTarget === 'original' && activeTake) {
        void playChannels('original', [activeTake.samples], activeTake.sampleRate, sec, activeTake.id);
      }
    },
    [activeTake, clientXToSec, dragHandle, playChannels, playbackTarget, sourceDurationSec],
  );

  const handleHandlePointerDown = useCallback(
    (handle: 'start' | 'end', event: ReactPointerEvent<SVGGElement>) => {
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragHandle(handle);
    },
    [],
  );

  const handleSvgPointerMove = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      if (dragHandle === 'none' || sourceDurationSec <= 0) return;
      const sec = clientXToSec(event.clientX);
      const minGap = Math.min(MIN_TRIM_DURATION_SEC, sourceDurationSec);
      setConfig((prev) => {
        if (dragHandle === 'start') {
          return {
            ...prev,
            trimStartSec: clamp(sec, 0, Math.max(0, prev.trimEndSec - minGap)),
          };
        }
        return {
          ...prev,
          trimEndSec: clamp(sec, Math.min(sourceDurationSec, prev.trimStartSec + minGap), sourceDurationSec),
        };
      });
    },
    [clientXToSec, dragHandle, sourceDurationSec],
  );

  const handleSvgPointerUp = useCallback(() => {
    setDragHandle('none');
  }, []);

  const handleHandleKeyDown = useCallback(
    (handle: 'start' | 'end', event: ReactKeyboardEvent<SVGGElement>) => {
      if (sourceDurationSec <= 0) return;
      const step = event.shiftKey ? 0.25 : 0.05;
      let delta = 0;
      if (event.key === 'ArrowLeft') delta = -step;
      else if (event.key === 'ArrowRight') delta = step;
      else return;

      event.preventDefault();
      const minGap = Math.min(MIN_TRIM_DURATION_SEC, sourceDurationSec);
      setConfig((prev) => {
        if (handle === 'start') {
          return {
            ...prev,
            trimStartSec: roundToMs(clamp(prev.trimStartSec + delta, 0, Math.max(0, prev.trimEndSec - minGap))),
          };
        }
        return {
          ...prev,
          trimEndSec: roundToMs(
            clamp(prev.trimEndSec + delta, Math.min(sourceDurationSec, prev.trimStartSec + minGap), sourceDurationSec),
          ),
        };
      });
    },
    [sourceDurationSec],
  );

  // Visual coordinates for source waveform
  const sourcePath = useMemo(
    () =>
      processed
        ? buildWaveformPath(
            processed.sourceWaveform,
            WAVE_WIDTH,
            WAVE_HEIGHT,
            WAVE_PAD_X,
            WAVE_PAD_TOP,
            WAVE_PAD_BOT,
          )
        : '',
    [processed],
  );

  const startX =
    sourceDurationSec > 0
      ? WAVE_PAD_X + clamp(config.trimStartSec / sourceDurationSec, 0, 1) * PLOT_WIDTH
      : WAVE_PAD_X;
  const endX =
    sourceDurationSec > 0
      ? WAVE_PAD_X + clamp(config.trimEndSec / sourceDurationSec, 0, 1) * PLOT_WIDTH
      : WAVE_PAD_X + PLOT_WIDTH;

  const visualPlayheadSec =
    playbackTarget === 'processed' ? config.trimStartSec + playheadSec : playheadSec;
  const playheadX =
    sourceDurationSec > 0
      ? WAVE_PAD_X + clamp(visualPlayheadSec / sourceDurationSec, 0, 1) * PLOT_WIDTH
      : WAVE_PAD_X;

  const rulerTicks = useMemo(
    () => computeRulerTicks(sourceDurationSec),
    [sourceDurationSec],
  );

  const removedFraction =
    sourceDurationSec > 0 && processed
      ? clamp(processed.removedDurationSec / sourceDurationSec, 0, 1)
      : 0;

  const vuFillW = VU_BAR_W * clamp(liveMeter.levelFraction, 0, 1);
  const vuPeakX = VU_PAD_X + VU_BAR_W * clamp(liveMeter.peakFraction, 0, 1);

  return (
    <div className="stack" dir={dir}>
      {/* Privacy & Studio Summary Header */}
      <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
        <span
          className="meta"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            padding: '0.25rem 0.65rem',
            borderRadius: '999px',
            border: '1px solid var(--border, currentColor)',
            fontSize: '0.85rem',
          }}
        >
          <IconShieldLock size={15} aria-hidden="true" />
          {ui.localBadge}
        </span>
        <span className="meta" style={{ fontSize: '0.85rem' }}>
          {ui.privacyNote}
        </span>
      </div>

      {/* Live Recorder Panel */}
      <section className="panel stack" aria-label={ui.recorderHeading}>
        <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <IconWaveSine size={20} aria-hidden="true" />
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.recorderHeading}</h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span
              className="meta"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontWeight: 600,
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background:
                    recState === 'recording'
                      ? '#dc2626'
                      : recState === 'paused'
                        ? '#d97706'
                        : '#16a34a',
                }}
              />
              {recState === 'recording'
                ? ui.statusRecording
                : recState === 'paused'
                  ? ui.statusPaused
                  : ui.statusReady}
            </span>
            <output
              style={{
                direction: 'ltr',
                fontVariantNumeric: 'tabular-nums',
                fontWeight: 700,
                fontSize: '1.15rem',
                minWidth: '4.5rem',
                textAlign: isRtl ? 'left' : 'right',
              }}
            >
              {formatTimer(recSeconds)}
            </output>
          </div>
        </div>

        {/* Live dBFS VU Meter SVG */}
        <div style={{ width: '100%' }}>
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: '0.25rem', fontSize: '0.82rem' }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <IconVolume size={14} aria-hidden="true" />
              {ui.vuMeterLabel}
            </span>
            <span
              style={{
                direction: 'ltr',
                fontVariantNumeric: 'tabular-nums',
                fontWeight: 600,
                color: liveMeter.clipping ? '#dc2626' : undefined,
              }}
            >
              {liveMeter.clipping
                ? `${ui.vuClipLabel} `
                : ''}
              {liveMeter.rmsDbfs <= -100
                ? `-∞ ${ui.unitDbfs}`
                : `${fmtFixed(lang, liveMeter.rmsDbfs, 1)} ${ui.unitDbfs}`}
            </span>
          </div>
          <svg
            viewBox={`0 0 ${VU_WIDTH} ${VU_HEIGHT}`}
            role="img"
            aria-label={ui.vuMeterAria}
            style={{ width: '100%', height: 'auto', display: 'block', direction: 'ltr' }}
          >
            <defs>
              <linearGradient id="vmr-vu-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#22c55e" />
                <stop offset="68%" stopColor="#eab308" />
                <stop offset="92%" stopColor="#f97316" />
                <stop offset="100%" stopColor="#dc2626" />
              </linearGradient>
            </defs>
            <rect
              x={VU_PAD_X}
              y={VU_BAR_Y}
              width={VU_BAR_W}
              height={VU_BAR_H}
              rx={5}
              fill="currentColor"
              fillOpacity={0.1}
            />
            {vuFillW > 0.5 && (
              <rect
                x={VU_PAD_X}
                y={VU_BAR_Y}
                width={vuFillW}
                height={VU_BAR_H}
                rx={5}
                fill="url(#vmr-vu-grad)"
              />
            )}
            {liveMeter.peakFraction > 0.01 && (
              <line
                x1={vuPeakX}
                y1={VU_BAR_Y - 2}
                x2={vuPeakX}
                y2={VU_BAR_Y + VU_BAR_H + 2}
                stroke={liveMeter.clipping ? '#dc2626' : '#0f172a'}
                strokeWidth={2}
              />
            )}
            {[-60, -48, -36, -24, -12, -6, 0].map((db) => {
              const frac = (db - VU_FLOOR_DB) / -VU_FLOOR_DB;
              const x = VU_PAD_X + frac * VU_BAR_W;
              return (
                <g key={db}>
                  <line
                    x1={x}
                    y1={VU_BAR_Y + VU_BAR_H}
                    x2={x}
                    y2={VU_BAR_Y + VU_BAR_H + 4}
                    stroke="currentColor"
                    strokeOpacity={0.35}
                    strokeWidth={1}
                  />
                  <text
                    x={x}
                    y={VU_HEIGHT - 4}
                    fontSize={9}
                    fill="currentColor"
                    fillOpacity={0.65}
                    textAnchor={db === -60 ? 'start' : db === 0 ? 'end' : 'middle'}
                    style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                  >
                    {db === 0 ? '0' : String(db)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Recorder Action Buttons */}
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {recState === 'idle' ? (
            <button type="button" className="btn primary" onClick={() => void handleStartRecording()}>
              <IconMusic size={18} aria-hidden="true" />
              {ui.startRecordingBtn}
            </button>
          ) : (
            <>
              <button type="button" className="btn" onClick={handleTogglePause}>
                {recState === 'recording' ? (
                  <IconPlayerPause size={18} aria-hidden="true" />
                ) : (
                  <IconPlayerPlay size={18} aria-hidden="true" />
                )}
                {recState === 'recording' ? ui.pauseBtn : ui.resumeBtn}
              </button>
              <button type="button" className="btn primary" onClick={finalizeRecording}>
                <IconPlayerStop size={18} aria-hidden="true" />
                {ui.stopSaveBtn}
              </button>
            </>
          )}
          <button
            type="button"
            className="btn"
            onClick={handleReloadDemo}
            disabled={recState !== 'idle'}
          >
            <IconRefresh size={18} aria-hidden="true" />
            {ui.loadDemoBtn}
          </button>
        </div>

        <p className="meta" style={{ margin: 0, fontSize: '0.88rem' }}>
          {ui.recorderHint}
        </p>

        {micError && (
          <div
            role="alert"
            className="row"
            style={{
              gap: '0.5rem',
              padding: '0.65rem 0.8rem',
              borderRadius: '0.5rem',
              border: '1px solid #dc2626',
              color: '#dc2626',
              fontSize: '0.9rem',
            }}
          >
            <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>{micError}</span>
          </div>
        )}
      </section>

      {/* Summary KPI Cards */}
      <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}>
        <div className="stat">
          <span className="meta">{ui.statOutputDuration}</span>
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {processed ? `${fmtFixed(lang, processed.afterMetrics.durationSec, 2)} ${ui.unitSec}` : '—'}
          </strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statTrimmedAway}</span>
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {processed
              ? `${fmtFixed(lang, processed.removedDurationSec, 2)} ${ui.unitSec} (${formatPercent(lang, removedFraction)})`
              : '—'}
          </strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statPeakAfter}</span>
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {processed ? `${fmtFixed(lang, processed.afterMetrics.peakDbfs, 2)} ${ui.unitDbfs}` : '—'}
          </strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statWavSize}</span>
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {wavBytesInfo ? formatBytes(lang, wavBytesInfo.totalBytes) : '—'}
          </strong>
        </div>
      </div>

      {/* Waveform & Trim Studio */}
      <section className="panel stack" aria-label={ui.waveformHeading}>
        <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.waveformHeading}</h2>
            <p className="meta" style={{ margin: '0.2rem 0 0', fontSize: '0.88rem' }}>
              {ui.waveformSubtitle}
            </p>
          </div>
          {activeTake && (
            <span className="meta" style={{ fontSize: '0.85rem' }}>
              {ui.activeTakeLabel} <strong>{activeTake.name}</strong>
            </span>
          )}
        </div>

        {/* Interactive Waveform SVG */}
        <svg
          ref={svgRef}
          viewBox={`0 0 ${WAVE_WIDTH} ${WAVE_HEIGHT}`}
          role="img"
          aria-label={ui.waveformAria}
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerUp}
          style={{
            width: '100%',
            height: 'auto',
            display: 'block',
            touchAction: 'none',
            cursor: dragHandle !== 'none' ? 'ew-resize' : 'pointer',
            userSelect: 'none',
            direction: 'ltr',
          }}
        >
          {/* Plot background */}
          <rect
            x={WAVE_PAD_X}
            y={WAVE_PAD_TOP}
            width={PLOT_WIDTH}
            height={PLOT_HEIGHT}
            rx={6}
            fill="currentColor"
            fillOpacity={0.05}
          />

          {/* Center zero line */}
          <line
            x1={WAVE_PAD_X}
            y1={WAVE_PAD_TOP + PLOT_HEIGHT / 2}
            x2={WAVE_PAD_X + PLOT_WIDTH}
            y2={WAVE_PAD_TOP + PLOT_HEIGHT / 2}
            stroke="currentColor"
            strokeOpacity={0.18}
            strokeWidth={1}
          />

          {/* Trimmed-out left/right regions */}
          <rect
            x={WAVE_PAD_X}
            y={WAVE_PAD_TOP}
            width={Math.max(0, startX - WAVE_PAD_X)}
            height={PLOT_HEIGHT}
            fill="#64748b"
            fillOpacity={0.22}
          />
          <rect
            x={endX}
            y={WAVE_PAD_TOP}
            width={Math.max(0, WAVE_PAD_X + PLOT_WIDTH - endX)}
            height={PLOT_HEIGHT}
            fill="#64748b"
            fillOpacity={0.22}
          />

          {/* Kept region highlight */}
          <rect
            x={startX}
            y={WAVE_PAD_TOP}
            width={Math.max(0, endX - startX)}
            height={PLOT_HEIGHT}
            fill="#0ea5e9"
            fillOpacity={0.12}
          />

          {/* Waveform polygon */}
          {sourcePath && (
            <path d={sourcePath} fill="#0284c7" fillOpacity={0.85} />
          )}

          {/* Time ruler ticks */}
          {rulerTicks.map((tick) => {
            const x =
              sourceDurationSec > 0
                ? WAVE_PAD_X + clamp(tick / sourceDurationSec, 0, 1) * PLOT_WIDTH
                : WAVE_PAD_X;
            return (
              <g key={tick}>
                <line
                  x1={x}
                  y1={WAVE_PAD_TOP + PLOT_HEIGHT}
                  x2={x}
                  y2={WAVE_PAD_TOP + PLOT_HEIGHT + 5}
                  stroke="currentColor"
                  strokeOpacity={0.35}
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={WAVE_HEIGHT - 8}
                  fontSize={10}
                  fill="currentColor"
                  fillOpacity={0.7}
                  textAnchor="middle"
                  style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                >
                  {fmtFixed(lang, tick, tick % 1 === 0 ? 0 : 2)}
                  {ui.unitSec}
                </text>
              </g>
            );
          })}

          {/* Playhead needle */}
          <line
            x1={playheadX}
            y1={WAVE_PAD_TOP - 4}
            x2={playheadX}
            y2={WAVE_PAD_TOP + PLOT_HEIGHT + 2}
            stroke="#dc2626"
            strokeWidth={2}
            pointerEvents="none"
          />

          {/* Start handle */}
          <g
            role="slider"
            tabIndex={0}
            aria-label={ui.handleStartAria}
            aria-valuemin={0}
            aria-valuemax={Number(Math.max(0, config.trimEndSec - MIN_TRIM_DURATION_SEC).toFixed(2))}
            aria-valuenow={Number(config.trimStartSec.toFixed(2))}
            onPointerDown={(e) => handleHandlePointerDown('start', e)}
            onKeyDown={(e) => handleHandleKeyDown('start', e)}
            style={{ cursor: 'ew-resize' }}
          >
            <rect
              x={startX - 10}
              y={WAVE_PAD_TOP - 6}
              width={20}
              height={PLOT_HEIGHT + 12}
              fill="transparent"
            />
            <line
              x1={startX}
              y1={WAVE_PAD_TOP - 4}
              x2={startX}
              y2={WAVE_PAD_TOP + PLOT_HEIGHT + 4}
              stroke="#059669"
              strokeWidth={2.5}
            />
            <rect
              x={startX - 6}
              y={6}
              width={12}
              height={16}
              rx={3}
              fill="#059669"
            />
          </g>

          {/* End handle */}
          <g
            role="slider"
            tabIndex={0}
            aria-label={ui.handleEndAria}
            aria-valuemin={Number(Math.min(sourceDurationSec, config.trimStartSec + MIN_TRIM_DURATION_SEC).toFixed(2))}
            aria-valuemax={Number(sourceDurationSec.toFixed(2))}
            aria-valuenow={Number(config.trimEndSec.toFixed(2))}
            onPointerDown={(e) => handleHandlePointerDown('end', e)}
            onKeyDown={(e) => handleHandleKeyDown('end', e)}
            style={{ cursor: 'ew-resize' }}
          >
            <rect
              x={endX - 10}
              y={WAVE_PAD_TOP - 6}
              width={20}
              height={PLOT_HEIGHT + 12}
              fill="transparent"
            />
            <line
              x1={endX}
              y1={WAVE_PAD_TOP - 4}
              x2={endX}
              y2={WAVE_PAD_TOP + PLOT_HEIGHT + 4}
              stroke="#0f766e"
              strokeWidth={2.5}
            />
            <rect
              x={endX - 6}
              y={6}
              width={12}
              height={16}
              rx={3}
              fill="#0f766e"
            />
          </g>
        </svg>

        {/* Trim Bounds Readout & Transport Row */}
        <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.6rem', fontSize: '0.88rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
            <span>
              {ui.trimStartLabel}{' '}
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {formatTimestampMs(config.trimStartSec)}
              </strong>
            </span>
            <span>
              {ui.trimEndLabel}{' '}
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {formatTimestampMs(config.trimEndSec)}
              </strong>
            </span>
          </div>
          <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {ui.playheadLabel} {formatTimestampMs(visualPlayheadSec)}
          </span>
        </div>

        {/* Validation Alert */}
        {!validation.ok && (
          <div
            role="alert"
            className="row"
            style={{
              gap: '0.5rem',
              padding: '0.65rem 0.8rem',
              borderRadius: '0.5rem',
              border: '1px solid #dc2626',
              color: '#dc2626',
              fontSize: '0.9rem',
            }}
          >
            <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>{validationErrorText(validation.error, ui)}</span>
          </div>
        )}

        {/* Primary Playback & Auto-Trim Actions */}
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn primary"
            onClick={handleAutoTrim}
            disabled={!activeTake}
          >
            <IconScissors size={18} aria-hidden="true" />
            {ui.autoTrimBtn}
          </button>
          <button
            type="button"
            className="btn"
            onClick={handlePlayProcessed}
            disabled={!processed}
          >
            {playbackTarget === 'processed' ? (
              <IconPlayerStop size={18} aria-hidden="true" />
            ) : (
              <IconPlayerPlay size={18} aria-hidden="true" />
            )}
            {playbackTarget === 'processed' ? ui.stopBtn : ui.playTrimmedBtn}
          </button>
          <button
            type="button"
            className="btn"
            onClick={handlePlayOriginal}
            disabled={!activeTake}
          >
            {playbackTarget === 'original' ? (
              <IconPlayerStop size={18} aria-hidden="true" />
            ) : (
              <IconPlayerPlay size={18} aria-hidden="true" />
            )}
            {playbackTarget === 'original' ? ui.stopBtn : ui.playOriginalBtn}
          </button>
          <button
            type="button"
            className="btn"
            onClick={handleResetRange}
            disabled={sourceDurationSec <= 0}
          >
            <IconRefresh size={18} aria-hidden="true" />
            {ui.fullRangeBtn}
          </button>
        </div>

        {autoTrimMsg && (
          <p className="meta" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.88rem' }}>
            <IconInfoCircle size={15} aria-hidden="true" />
            {autoTrimMsg}
          </p>
        )}
      </section>

      {/* Cleanup Controls & WAV Export */}
      <div className="split">
        <section className="panel stack" aria-label={ui.cleanupHeading}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconAdjustments size={19} aria-hidden="true" />
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.cleanupHeading}</h2>
          </div>

          <Range
            label={ui.thresholdLabel}
            value={config.silenceThresholdDb}
            min={MIN_SILENCE_THRESHOLD_DB}
            max={MAX_SILENCE_THRESHOLD_DB}
            step={1}
            unit={` ${ui.unitDbfs}`}
            onChange={(v) => setConfig((prev) => ({ ...prev, silenceThresholdDb: v }))}
          />
          <Range
            label={ui.fadeInLabel}
            value={config.fadeInMs}
            min={0}
            max={MAX_FADE_MS}
            step={5}
            unit={` ${ui.unitMs}`}
            onChange={(v) => setConfig((prev) => ({ ...prev, fadeInMs: v }))}
          />
          <Range
            label={ui.fadeOutLabel}
            value={config.fadeOutMs}
            min={0}
            max={MAX_FADE_MS}
            step={5}
            unit={` ${ui.unitMs}`}
            onChange={(v) => setConfig((prev) => ({ ...prev, fadeOutMs: v }))}
          />

          <label className="row" style={{ gap: '0.55rem', alignItems: 'flex-start', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.highPassEnabled}
              onChange={(e) => setConfig((prev) => ({ ...prev, highPassEnabled: e.target.checked }))}
              style={{ marginTop: '0.2rem' }}
            />
            <span>
              <strong>{ui.hpfLabel}</strong>
              <br />
              <span className="meta" style={{ fontSize: '0.84rem' }}>{ui.hpfHint}</span>
            </span>
          </label>

          <label className="row" style={{ gap: '0.55rem', alignItems: 'flex-start', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.normalizeEnabled}
              onChange={(e) => setConfig((prev) => ({ ...prev, normalizeEnabled: e.target.checked }))}
              style={{ marginTop: '0.2rem' }}
            />
            <span>
              <strong>{ui.normalizeLabel}</strong>
              <br />
              <span className="meta" style={{ fontSize: '0.84rem' }}>
                {ui.normalizeHint}
                {config.normalizeEnabled && processed && (
                  <>
                    {' '}
                    ({ui.appliedGainLabel}{' '}
                    <span style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtSigned(lang, processed.appliedGainDb, 2)} {ui.unitDb}
                    </span>
                    )
                  </>
                )}
              </span>
            </span>
          </label>
        </section>

        <section className="panel stack" aria-label={ui.exportHeading}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconSparkles size={19} aria-hidden="true" />
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.exportHeading}</h2>
          </div>

          <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
            <legend className="meta" style={{ marginBottom: '0.4rem', fontSize: '0.88rem' }}>
              {ui.channelModeLabel}
            </legend>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {(['mono', 'stereo'] as const).map((mode: ChannelMode) => {
                const selected = config.channelMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    className={selected ? 'btn primary' : 'btn'}
                    aria-pressed={selected}
                    onClick={() => setConfig((prev) => ({ ...prev, channelMode: mode }))}
                  >
                    {mode === 'mono' ? ui.channelMono : ui.channelStereo}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="meta" style={{ fontSize: '0.88rem', lineHeight: 1.5 }}>
            <div>
              {ui.exportFormatLabel}{' '}
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                16-bit PCM WAV ·{' '}
                {processed ? `${fmtFixed(lang, processed.sampleRate / 1000, 1)} ${ui.unitKhz}` : '—'} ·{' '}
                {config.channelMode === 'mono' ? ui.unitMono : ui.unitStereo}
              </strong>
            </div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.25rem' }}>
              <IconCircleCheck size={15} aria-hidden="true" />
              {ui.wavVerifiedBadge}
            </div>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn primary"
              onClick={handleDownloadWav}
              disabled={!processed}
            >
              <IconDownload size={18} aria-hidden="true" />
              {ui.downloadWavBtn}
            </button>
          </div>

          {downloadMsg && (
            <p className="meta" role="status" style={{ margin: 0, fontSize: '0.88rem' }}>
              {downloadMsg}
            </p>
          )}
        </section>
      </div>

      {/* Multi-Take Session List */}
      <section className="panel stack" aria-label={ui.takesHeading}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.takesHeading}</h2>
          <span className="meta" style={{ fontSize: '0.85rem' }}>
            {ui.takesMemoryHint}
          </span>
        </div>

        <div className="stack" style={{ gap: '0.55rem' }}>
          {takes.map((take) => {
            const isSelected = take.id === activeTake?.id;
            const isPlayingThis = playbackTarget === 'take' && playingTakeId === take.id;
            const takeDur = take.sampleRate > 0 ? take.samples.length / take.sampleRate : 0;
            return (
              <div
                key={take.id}
                className="row"
                style={{
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: '0.55rem',
                  padding: '0.6rem 0.75rem',
                  borderRadius: '0.5rem',
                  border: isSelected
                    ? '1.5px solid #0284c7'
                    : '1px solid var(--border, rgba(100,116,139,0.28))',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: '1 1 200px', minWidth: 0 }}>
                  <input
                    type="text"
                    value={take.name}
                    maxLength={MAX_TAKE_NAME_LENGTH}
                    aria-label={ui.takeNameAria}
                    onChange={(e) => handleRenameTake(take.id, e.target.value)}
                    style={{ flex: '1 1 auto', minWidth: '120px' }}
                  />
                  <span className="meta" style={{ whiteSpace: 'nowrap', fontSize: '0.82rem' }}>
                    {take.kind === 'demo' ? ui.badgeDemo : ui.badgeRecorded}
                  </span>
                  <span
                    className="meta"
                    style={{
                      whiteSpace: 'nowrap',
                      fontSize: '0.82rem',
                      direction: 'ltr',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {fmtFixed(lang, takeDur, 2)} {ui.unitSec}
                  </span>
                </div>
                <div className="actions" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={isSelected ? 'btn primary' : 'btn'}
                    onClick={() => selectTake(take)}
                  >
                    {isSelected ? ui.takeActiveBtn : ui.takeSelectBtn}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    aria-label={isPlayingThis ? ui.stopBtn : ui.takePlayAria}
                    onClick={() => {
                      if (isPlayingThis) {
                        stopPlayback();
                      } else {
                        void playChannels('take', [take.samples], take.sampleRate, 0, take.id);
                      }
                    }}
                  >
                    {isPlayingThis ? (
                      <IconPlayerStop size={16} aria-hidden="true" />
                    ) : (
                      <IconPlayerPlay size={16} aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    aria-label={ui.takeDeleteAria}
                    onClick={() => handleDeleteTake(take.id)}
                  >
                    <IconTrash size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Before vs After Metrics Table */}
      <section className="panel stack" aria-label={ui.metricsHeading}>
        <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.metricsHeading}</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colMetric}</th>
                <th>{ui.colBefore}</th>
                <th>{ui.colAfter}</th>
                <th>{ui.colChange}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{ui.metricDuration}</td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {processed ? `${fmtFixed(lang, processed.beforeMetrics.durationSec, 3)} ${ui.unitSec}` : '—'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {processed ? `${fmtFixed(lang, processed.afterMetrics.durationSec, 3)} ${ui.unitSec}` : '—'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {processed
                    ? `${fmtSigned(lang, processed.afterMetrics.durationSec - processed.beforeMetrics.durationSec, 3)} ${ui.unitSec}`
                    : '—'}
                </td>
              </tr>
              <tr>
                <td>{ui.metricFrames}</td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {processed ? formatNumber(lang, processed.beforeMetrics.frameCount) : '—'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {processed ? formatNumber(lang, processed.afterMetrics.frameCount) : '—'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {processed
                    ? fmtSigned(lang, processed.afterMetrics.frameCount - processed.beforeMetrics.frameCount, 0)
                    : '—'}
                </td>
              </tr>
              <tr>
                <td>{ui.metricPeak}</td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {processed ? `${fmtFixed(lang, processed.beforeMetrics.peakDbfs, 2)} ${ui.unitDbfs}` : '—'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {processed ? `${fmtFixed(lang, processed.afterMetrics.peakDbfs, 2)} ${ui.unitDbfs}` : '—'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {processed
                    ? `${fmtSigned(lang, processed.afterMetrics.peakDbfs - processed.beforeMetrics.peakDbfs, 2)} ${ui.unitDb}`
                    : '—'}
                </td>
              </tr>
              <tr>
                <td>{ui.metricRms}</td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {processed ? `${fmtFixed(lang, processed.beforeMetrics.rmsDbfs, 2)} ${ui.unitDbfs}` : '—'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {processed ? `${fmtFixed(lang, processed.afterMetrics.rmsDbfs, 2)} ${ui.unitDbfs}` : '—'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {processed
                    ? `${fmtSigned(lang, processed.afterMetrics.rmsDbfs - processed.beforeMetrics.rmsDbfs, 2)} ${ui.unitDb}`
                    : '—'}
                </td>
              </tr>
              <tr>
                <td>{ui.metricClipped}</td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {processed ? formatNumber(lang, processed.beforeMetrics.clippedSamples) : '—'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {processed ? formatNumber(lang, processed.afterMetrics.clippedSamples) : '—'}
                </td>
                <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {processed
                    ? fmtSigned(lang, processed.afterMetrics.clippedSamples - processed.beforeMetrics.clippedSamples, 0)
                    : '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
