import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconClock,
  IconHandClick,
  IconMetronome,
  IconMusic,
  IconPlayerPlay,
  IconPlayerStop,
  IconRestore,
  IconVolume,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_BPM,
  DEFAULT_CUSTOM_BEATS,
  DEFAULT_GAP_MUTE_BARS,
  DEFAULT_GAP_PLAY_BARS,
  DEFAULT_RAMP_EVERY_BARS,
  DEFAULT_RAMP_STEP_BPM,
  DEFAULT_SWING_PCT,
  DEFAULT_VOLUME_PCT,
  LOOKAHEAD_SEC,
  MAX_BPM,
  MAX_CUSTOM_BEATS,
  MAX_GAP_MUTE_BARS,
  MAX_GAP_PLAY_BARS,
  MAX_RAMP_EVERY_BARS,
  MAX_RAMP_STEP_BPM,
  MAX_SWING_PCT,
  MAX_VOLUME_PCT,
  MIN_BPM,
  MIN_CUSTOM_BEATS,
  MIN_GAP_MUTE_BARS,
  MIN_GAP_PLAY_BARS,
  MIN_RAMP_EVERY_BARS,
  MIN_RAMP_STEP_BPM,
  MIN_SWING_PCT,
  MIN_VOLUME_PCT,
  SCHEDULER_INTERVAL_MS,
  SUBDIVISION_IDS,
  TAP_RESET_MS,
  TIMBRE_IDS,
  TIME_SIGNATURE_IDS,
  buildSubdivisionBreakdown,
  clampBpm,
  clampCustomBeats,
  clampInt,
  clampSwingPct,
  clampVolumePct,
  computeBarTrainerState,
  computeClickParams,
  computeGapCycleSlots,
  computeTapTempo,
  cycleAccent,
  formatMetronomeRecipe,
  getBarDurationSec,
  getBeatDurationSec,
  getDefaultAccents,
  getSubdivisionEvents,
  getTempoMarking,
  getTimeSignatureSpec,
  resizeAccents,
  validateGapSettings,
  validateRampSettings,
  type AccentLevel,
  type GapTrainerConfig,
  type SubdivisionId,
  type TempoMarkingId,
  type TempoRampConfig,
  type TimbreId,
  type TimeSignatureId,
} from './metronome';

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

type LiveSettings = {
  bpm: number;
  timeSig: TimeSignatureId;
  customBeats: number;
  accents: AccentLevel[];
  subdivision: SubdivisionId;
  swingPct: number;
  volumePct: number;
  timbre: TimbreId;
  ramp: TempoRampConfig;
  gap: GapTrainerConfig;
};

type PlayheadState = {
  barNumber: number;
  beatIndex: number;
  subIndex: number;
  effectiveBpm: number;
  isGapMuted: boolean;
  isRampCapped: boolean;
  pulseSeq: number;
};

const TIMBRE_UI_KEY: Record<TimbreId, string> = {
  woodblock: 'timbreWoodblock',
  pendulum: 'timbrePendulum',
  beep: 'timbreBeep',
  rim: 'timbreRim',
};

const SUB_UI_KEY: Record<SubdivisionId, string> = {
  quarter: 'subQuarter',
  eighth: 'subEighth',
  triplet: 'subTriplet',
  sixteenth: 'subSixteenth',
  'dotted-eighth': 'subDottedEighth',
};

const MARKING_UI_KEY: Record<TempoMarkingId, string> = {
  largo: 'markingLargo',
  adagio: 'markingAdagio',
  andante: 'markingAndante',
  moderato: 'markingModerato',
  allegro: 'markingAllegro',
  presto: 'markingPresto',
  prestissimo: 'markingPrestissimo',
};

const ACCENT_UI_KEY: Record<AccentLevel, string> = {
  accent: 'accentLegendAccent',
  normal: 'accentLegendNormal',
  soft: 'accentLegendSoft',
  mute: 'accentLegendMute',
};

const ACCENT_COLOR: Record<AccentLevel, string> = {
  accent: 'var(--accent, #2563eb)',
  normal: '#0ea5e9',
  soft: '#94a3b8',
  mute: 'transparent',
};

const ACCENT_HEIGHT_RATIO: Record<AccentLevel, number> = {
  accent: 1.0,
  normal: 0.72,
  soft: 0.44,
  mute: 0.16,
};

const SVG_W = 640;
const SVG_H = 112;
const SVG_PAD_X = 16;
const SVG_PAD_TOP = 14;
const SVG_BAR_MAX_H = 56;

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleRate = ctx.sampleRate || 44100;
  const frameCount = Math.max(64, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, frameCount, sampleRate);
  const channelData = buffer.getChannelData(0);
  let seed = 0x517cc1b7;
  for (let i = 0; i < frameCount; i += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 0xffffffff) * 2 - 1;
    const env = Math.pow(1 - i / frameCount, 2.2);
    channelData[i] = white * env;
  }
  return buffer;
}

function scheduleClickSound(
  ctx: AudioContext,
  noiseBuffer: AudioBuffer,
  timeSec: number,
  timbre: TimbreId,
  accent: AccentLevel,
  isPrimary: boolean,
  volumePct: number,
  subGainScale: number,
): void {
  if (accent === 'mute' || volumePct <= 0) return;
  const params = computeClickParams(timbre, accent, isPrimary, volumePct, subGainScale);
  if (params.gain <= 0.0005) return;

  const endTime = timeSec + params.durationSec + 0.02;

  if (timbre === 'woodblock') {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(params.freqHz * 1.18, timeSec);
    osc.frequency.exponentialRampToValueAtTime(params.freqHz * 0.78, timeSec + params.durationSec);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(params.freqHz, timeSec);
    filter.Q.setValueAtTime(params.q, timeSec);

    gain.gain.setValueAtTime(0.0001, timeSec);
    gain.gain.linearRampToValueAtTime(params.gain * 1.35, timeSec + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, timeSec + params.durationSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(timeSec);
    osc.stop(endTime);
    return;
  }

  if (timbre === 'pendulum') {
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(params.freqHz, timeSec);
    osc.frequency.exponentialRampToValueAtTime(params.freqHz * 0.52, timeSec + params.durationSec);

    oscGain.gain.setValueAtTime(0.0001, timeSec);
    oscGain.gain.linearRampToValueAtTime(params.gain * 0.85, timeSec + 0.0015);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, timeSec + params.durationSec);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(timeSec);
    osc.stop(endTime);

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1400, timeSec);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, timeSec);
    nGain.gain.linearRampToValueAtTime(params.gain * 0.65, timeSec + 0.001);
    nGain.gain.exponentialRampToValueAtTime(0.0001, timeSec + 0.014);

    noise.connect(hp);
    hp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(timeSec);
    noise.stop(timeSec + 0.025);
    return;
  }

  if (timbre === 'beep') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(params.freqHz, timeSec);

    gain.gain.setValueAtTime(0.0001, timeSec);
    gain.gain.linearRampToValueAtTime(params.gain * 0.55, timeSec + 0.004);
    gain.gain.setValueAtTime(params.gain * 0.55, timeSec + params.durationSec * 0.45);
    gain.gain.exponentialRampToValueAtTime(0.0001, timeSec + params.durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(timeSec);
    osc.stop(endTime);
    return;
  }

  // Crisp rim / tick
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(params.freqHz, timeSec);
  bp.Q.setValueAtTime(params.q, timeSec);
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.0001, timeSec);
  nGain.gain.linearRampToValueAtTime(params.gain * 1.15, timeSec + 0.001);
  nGain.gain.exponentialRampToValueAtTime(0.0001, timeSec + params.durationSec);

  noise.connect(bp);
  bp.connect(nGain);
  nGain.connect(ctx.destination);
  noise.start(timeSec);
  noise.stop(timeSec + params.durationSec + 0.015);

  const clickOsc = ctx.createOscillator();
  const cGain = ctx.createGain();
  clickOsc.type = 'square';
  clickOsc.frequency.setValueAtTime(params.freqHz * 0.65, timeSec);
  clickOsc.frequency.exponentialRampToValueAtTime(params.freqHz * 0.35, timeSec + 0.015);
  cGain.gain.setValueAtTime(0.0001, timeSec);
  cGain.gain.linearRampToValueAtTime(params.gain * 0.25, timeSec + 0.001);
  cGain.gain.exponentialRampToValueAtTime(0.0001, timeSec + 0.015);

  clickOsc.connect(cGain);
  cGain.connect(ctx.destination);
  clickOsc.start(timeSec);
  clickOsc.stop(timeSec + 0.025);
}

export default function App({ lang, ui, common }: AppProps) {
  const [bpm, setBpm] = useState<number>(DEFAULT_BPM);
  const [bpmInput, setBpmInput] = useState<string>(String(DEFAULT_BPM));
  const [bpmOutOfBounds, setBpmOutOfBounds] = useState<boolean>(false);

  const [timeSig, setTimeSig] = useState<TimeSignatureId>('4/4');
  const [customBeats, setCustomBeats] = useState<number>(DEFAULT_CUSTOM_BEATS);
  const [customBeatsOutOfBounds, setCustomBeatsOutOfBounds] = useState<boolean>(false);

  const [accents, setAccents] = useState<AccentLevel[]>(() => getDefaultAccents('4/4'));
  const [subdivision, setSubdivision] = useState<SubdivisionId>('quarter');
  const [swingPct, setSwingPct] = useState<number>(DEFAULT_SWING_PCT);
  const [timbre, setTimbre] = useState<TimbreId>('woodblock');
  const [volumePct, setVolumePct] = useState<number>(DEFAULT_VOLUME_PCT);

  const [rampEnabled, setRampEnabled] = useState<boolean>(false);
  const [rampStepBpm, setRampStepBpm] = useState<number>(DEFAULT_RAMP_STEP_BPM);
  const [rampEveryBars, setRampEveryBars] = useState<number>(DEFAULT_RAMP_EVERY_BARS);
  const [rampTargetBpm, setRampTargetBpm] = useState<number>(160);

  const [gapEnabled, setGapEnabled] = useState<boolean>(false);
  const [gapPlayBars, setGapPlayBars] = useState<number>(DEFAULT_GAP_PLAY_BARS);
  const [gapMuteBars, setGapMuteBars] = useState<number>(DEFAULT_GAP_MUTE_BARS);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioFallback, setAudioFallback] = useState<boolean>(false);
  const [playhead, setPlayhead] = useState<PlayheadState>({
    barNumber: 1,
    beatIndex: -1,
    subIndex: 0,
    effectiveBpm: DEFAULT_BPM,
    isGapMuted: false,
    isRampCapped: false,
    pulseSeq: 0,
  });

  const [tapTimestamps, setTapTimestamps] = useState<number[]>([]);
  const [tapMeta, setTapMeta] = useState<{ count: number; bpm: number | null }>({
    count: 0,
    bpm: null,
  });

  const rampConfig = useMemo<TempoRampConfig>(
    () => ({
      enabled: rampEnabled,
      stepBpm: rampStepBpm,
      everyBars: rampEveryBars,
      targetBpm: rampTargetBpm,
    }),
    [rampEnabled, rampEveryBars, rampStepBpm, rampTargetBpm],
  );

  const gapConfig = useMemo<GapTrainerConfig>(
    () => ({
      enabled: gapEnabled,
      playBars: gapPlayBars,
      muteBars: gapMuteBars,
    }),
    [gapEnabled, gapMuteBars, gapPlayBars],
  );

  const rampValidation = useMemo(() => validateRampSettings(rampConfig), [rampConfig]);
  const gapValidation = useMemo(() => validateGapSettings(gapConfig), [gapConfig]);

  const safeRampConfig = useMemo<TempoRampConfig>(
    () =>
      rampValidation.ok
        ? rampValidation.data
        : {
            enabled: false,
            stepBpm: DEFAULT_RAMP_STEP_BPM,
            everyBars: DEFAULT_RAMP_EVERY_BARS,
            targetBpm: DEFAULT_BPM,
          },
    [rampValidation],
  );

  const safeGapConfig = useMemo<GapTrainerConfig>(
    () =>
      gapValidation.ok
        ? gapValidation.data
        : {
            enabled: false,
            playBars: DEFAULT_GAP_PLAY_BARS,
            muteBars: DEFAULT_GAP_MUTE_BARS,
          },
    [gapValidation],
  );

  const settingsRef = useRef<LiveSettings>({
    bpm,
    timeSig,
    customBeats,
    accents,
    subdivision,
    swingPct,
    volumePct,
    timbre,
    ramp: safeRampConfig,
    gap: safeGapConfig,
  });

  useEffect(() => {
    settingsRef.current = {
      bpm,
      timeSig,
      customBeats,
      accents,
      subdivision,
      swingPct,
      volumePct,
      timbre,
      ramp: safeRampConfig,
      gap: safeGapConfig,
    };
  }, [
    accents,
    bpm,
    customBeats,
    safeGapConfig,
    safeRampConfig,
    subdivision,
    swingPct,
    timbre,
    timeSig,
    volumePct,
  ]);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const noiseBufferRef = useRef<AudioBuffer | null>(null);
  const schedulerTimerRef = useRef<number | null>(null);
  const uiTimeoutsRef = useRef<number[]>([]);
  const nextNoteTimeRef = useRef<number>(0);
  const cursorRef = useRef<{ barIndex: number; beatIndex: number; subIndex: number }>({
    barIndex: 0,
    beatIndex: 0,
    subIndex: 0,
  });
  const pulseSeqRef = useRef<number>(0);
  const isPlayingRef = useRef<boolean>(false);

  const clearScheduledUiTimeouts = useCallback(() => {
    for (const id of uiTimeoutsRef.current) {
      window.clearTimeout(id);
    }
    uiTimeoutsRef.current = [];
  }, []);

  const stopPlayback = useCallback(() => {
    isPlayingRef.current = false;
    setIsPlaying(false);

    if (schedulerTimerRef.current !== null) {
      window.clearInterval(schedulerTimerRef.current);
      schedulerTimerRef.current = null;
    }
    clearScheduledUiTimeouts();

    const ctx = audioCtxRef.current;
    audioCtxRef.current = null;
    noiseBufferRef.current = null;
    if (ctx) {
      ctx.close().catch(() => {});
    }

    setPlayhead((prev) => ({
      barNumber: 1,
      beatIndex: -1,
      subIndex: 0,
      effectiveBpm: settingsRef.current.bpm,
      isGapMuted: false,
      isRampCapped: false,
      pulseSeq: prev.pulseSeq,
    }));
  }, [clearScheduledUiTimeouts]);

  const scheduleNextNotes = useCallback((nowSec: number, ctx: AudioContext | null) => {
    while (isPlayingRef.current && nextNoteTimeRef.current < nowSec + LOOKAHEAD_SEC) {
      const cfg = settingsRef.current;
      const spec = getTimeSignatureSpec(cfg.timeSig, cfg.customBeats);
      const cur = cursorRef.current;
      const safeBeatIdx = cur.beatIndex < spec.beatsPerBar ? cur.beatIndex : 0;

      const subEvents = getSubdivisionEvents(cfg.subdivision, cfg.swingPct);
      const safeSubIdx = cur.subIndex < subEvents.length ? cur.subIndex : 0;
      const subEvent = subEvents[safeSubIdx];

      const trainerState = computeBarTrainerState(cur.barIndex, cfg.bpm, cfg.ramp, cfg.gap);
      const beatDurSec = getBeatDurationSec(trainerState.effectiveBpm);
      const accent: AccentLevel =
        safeBeatIdx < cfg.accents.length
          ? cfg.accents[safeBeatIdx]
          : safeBeatIdx === 0
            ? 'accent'
            : 'normal';

      const scheduledTime = nextNoteTimeRef.current;

      if (ctx && noiseBufferRef.current && !trainerState.isGapMuted) {
        scheduleClickSound(
          ctx,
          noiseBufferRef.current,
          scheduledTime,
          cfg.timbre,
          accent,
          subEvent.isPrimary,
          cfg.volumePct,
          subEvent.gainScale,
        );
      }

      const delayMs = Math.max(0, Math.round((scheduledTime - nowSec) * 1000));
      const snapBarNumber = trainerState.barNumber;
      const snapBeatIndex = safeBeatIdx;
      const snapSubIndex = safeSubIdx;
      const snapEffectiveBpm = trainerState.effectiveBpm;
      const snapGapMuted = trainerState.isGapMuted;
      const snapRampCapped = trainerState.isRampCapped;

      const timeoutId = window.setTimeout(() => {
        uiTimeoutsRef.current = uiTimeoutsRef.current.filter((id) => id !== timeoutId);
        if (!isPlayingRef.current) return;
        pulseSeqRef.current += 1;
        setPlayhead({
          barNumber: snapBarNumber,
          beatIndex: snapBeatIndex,
          subIndex: snapSubIndex,
          effectiveBpm: snapEffectiveBpm,
          isGapMuted: snapGapMuted,
          isRampCapped: snapRampCapped,
          pulseSeq: pulseSeqRef.current,
        });
      }, delayMs);
      uiTimeoutsRef.current.push(timeoutId);

      // Compute exact duration until the next subdivision event.
      const nextSubIdx = safeSubIdx + 1;
      if (nextSubIdx < subEvents.length) {
        const deltaRatio = subEvents[nextSubIdx].offsetRatio - subEvent.offsetRatio;
        nextNoteTimeRef.current = scheduledTime + deltaRatio * beatDurSec;
        cursorRef.current = {
          barIndex: cur.barIndex,
          beatIndex: safeBeatIdx,
          subIndex: nextSubIdx,
        };
      } else {
        const deltaRatio = 1 - subEvent.offsetRatio;
        nextNoteTimeRef.current = scheduledTime + deltaRatio * beatDurSec;
        const nextBeatIdx = safeBeatIdx + 1;
        if (nextBeatIdx < spec.beatsPerBar) {
          cursorRef.current = {
            barIndex: cur.barIndex,
            beatIndex: nextBeatIdx,
            subIndex: 0,
          };
        } else {
          cursorRef.current = {
            barIndex: cur.barIndex + 1,
            beatIndex: 0,
            subIndex: 0,
          };
        }
      }
    }
  }, []);

  const startPlayback = useCallback(() => {
    stopPlayback();

    let ctx: AudioContext | null = null;
    if (typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as AudioWindow).webkitAudioContext;
      if (AudioCtx) {
        try {
          ctx = new AudioCtx();
          if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
          }
          noiseBufferRef.current = createNoiseBuffer(ctx, 0.06);
          audioCtxRef.current = ctx;
          setAudioFallback(false);
        } catch {
          ctx = null;
          setAudioFallback(true);
        }
      } else {
        setAudioFallback(true);
      }
    } else {
      setAudioFallback(true);
    }

    isPlayingRef.current = true;
    setIsPlaying(true);
    cursorRef.current = { barIndex: 0, beatIndex: 0, subIndex: 0 };

    const originSec = ctx ? ctx.currentTime + 0.04 : performance.now() / 1000 + 0.04;
    nextNoteTimeRef.current = originSec;

    const tick = () => {
      if (!isPlayingRef.current) return;
      const activeCtx = audioCtxRef.current;
      const nowSec = activeCtx ? activeCtx.currentTime : performance.now() / 1000;
      scheduleNextNotes(nowSec, activeCtx);
    };

    tick();
    schedulerTimerRef.current = window.setInterval(tick, SCHEDULER_INTERVAL_MS);
  }, [scheduleNextNotes, stopPlayback]);

  const togglePlayback = useCallback(() => {
    if (isPlayingRef.current) {
      stopPlayback();
    } else {
      startPlayback();
    }
  }, [startPlayback, stopPlayback]);

  useEffect(() => {
    return () => {
      isPlayingRef.current = false;
      if (schedulerTimerRef.current !== null) {
        window.clearInterval(schedulerTimerRef.current);
      }
      clearScheduledUiTimeouts();
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      if (ctx) {
        ctx.close().catch(() => {});
      }
    };
  }, [clearScheduledUiTimeouts]);

  const applyBpm = useCallback((nextBpm: number) => {
    const clamped = clampBpm(nextBpm);
    setBpm(clamped);
    setBpmInput(String(clamped));
    setBpmOutOfBounds(false);
  }, []);

  const handleBpmInputChange = (raw: string) => {
    setBpmInput(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      setBpmOutOfBounds(true);
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < MIN_BPM || parsed > MAX_BPM) {
      setBpmOutOfBounds(true);
      return;
    }
    setBpmOutOfBounds(false);
    setBpm(Math.round(parsed));
  };

  const handleBpmInputBlur = () => {
    const parsed = Number(bpmInput.trim());
    if (!Number.isFinite(parsed)) {
      applyBpm(bpm);
      return;
    }
    applyBpm(parsed);
  };

  // Global keyboard shortcuts: Space = start/stop, ArrowUp/ArrowDown = +/-1 BPM
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }
      if (e.code === 'Space') {
        if (tag === 'BUTTON' || tag === 'A') return;
        e.preventDefault();
        togglePlayback();
        return;
      }
      if (e.key === 'ArrowUp' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        applyBpm(settingsRef.current.bpm + 1);
        return;
      }
      if (e.key === 'ArrowDown' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        applyBpm(settingsRef.current.bpm - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [applyBpm, togglePlayback]);

  const handleTimeSigSelect = (nextId: TimeSignatureId) => {
    setTimeSig(nextId);
    const spec = getTimeSignatureSpec(nextId, customBeats);
    setAccents([...spec.defaultAccents]);
    if (cursorRef.current.beatIndex >= spec.beatsPerBar) {
      cursorRef.current.beatIndex = 0;
    }
  };

  const handleCustomBeatsChange = (rawValue: number) => {
    if (!Number.isFinite(rawValue) || rawValue < MIN_CUSTOM_BEATS || rawValue > MAX_CUSTOM_BEATS) {
      setCustomBeatsOutOfBounds(true);
      return;
    }
    setCustomBeatsOutOfBounds(false);
    const clamped = clampCustomBeats(rawValue);
    setCustomBeats(clamped);
    setAccents((prev) => resizeAccents(prev, clamped));
  };

  const handleAccentCycle = (beatIndex: number) => {
    setAccents((prev) =>
      prev.map((level, i) => (i === beatIndex ? cycleAccent(level) : level)),
    );
  };

  const handleResetAccents = () => {
    setAccents(getDefaultAccents(timeSig, customBeats));
  };

  const handleTapTempo = () => {
    const now = performance.now();
    const last = tapTimestamps.length > 0 ? tapTimestamps[tapTimestamps.length - 1] : 0;
    const baseList = last > 0 && now - last > TAP_RESET_MS ? [] : tapTimestamps;
    const nextList = [...baseList, now].slice(-8);
    const result = computeTapTempo(nextList, TAP_RESET_MS);
    setTapTimestamps(nextList);
    setTapMeta({ count: result.tapCount, bpm: result.bpm });
    if (result.bpm !== null) {
      applyBpm(result.bpm);
    }
  };

  const activeSpec = useMemo(
    () => getTimeSignatureSpec(timeSig, customBeats),
    [customBeats, timeSig],
  );

  const displayedBpm = isPlaying ? playhead.effectiveBpm : bpm;
  const tempoMarking = useMemo(() => getTempoMarking(displayedBpm), [displayedBpm]);
  const beatDurationMs = useMemo(() => getBeatDurationSec(displayedBpm) * 1000, [displayedBpm]);
  const barDurationMs = useMemo(
    () => getBarDurationSec(displayedBpm, activeSpec.beatsPerBar) * 1000,
    [activeSpec.beatsPerBar, displayedBpm],
  );

  const breakdownRows = useMemo(
    () => buildSubdivisionBreakdown(displayedBpm, subdivision, swingPct),
    [displayedBpm, subdivision, swingPct],
  );

  const gapSlots = useMemo(() => computeGapCycleSlots(safeGapConfig), [safeGapConfig]);
  const activeGapSlot = useMemo(() => {
    if (!gapEnabled || gapSlots.length === 0) return -1;
    return (playhead.barNumber - 1) % gapSlots.length;
  }, [gapEnabled, gapSlots.length, playhead.barNumber]);

  const recipeText = useMemo(
    () =>
      formatMetronomeRecipe({
        bpm,
        timeSigLabel: activeSpec.label,
        subdivision,
        swingPct,
        timbre,
        accents,
        ramp: safeRampConfig,
        gap: safeGapConfig,
      }),
    [accents, activeSpec.label, bpm, safeGapConfig, safeRampConfig, subdivision, swingPct, timbre],
  );

  const rampPreviewSteps = useMemo(() => {
    if (!rampEnabled || !rampValidation.ok) return [];
    const items: { bar: number; bpm: number }[] = [];
    const seen = new Set<number>();
    for (let i = 0; i < 6; i += 1) {
      const barIdx = i * safeRampConfig.everyBars;
      const st = computeBarTrainerState(barIdx, bpm, safeRampConfig, safeGapConfig);
      if (i > 0 && seen.has(st.effectiveBpm)) break;
      seen.add(st.effectiveBpm);
      items.push({ bar: st.barNumber, bpm: st.effectiveBpm });
      if (st.isRampCapped) break;
    }
    return items;
  }, [bpm, rampEnabled, rampValidation.ok, safeGapConfig, safeRampConfig]);

  const statusText = !isPlaying
    ? ui.statusReady
    : playhead.isGapMuted
      ? ui.statusGapMuted
      : ui.statusPlaying;

  const subEvents = useMemo(
    () => getSubdivisionEvents(subdivision, swingPct),
    [subdivision, swingPct],
  );

  // Beat pulse strip geometry
  const beatCount = activeSpec.beatsPerBar;
  const innerW = SVG_W - SVG_PAD_X * 2;
  const gapPx = beatCount > 10 ? 5 : 8;
  const slotW = (innerW - gapPx * (beatCount - 1)) / beatCount;
  const baseLineY = SVG_PAD_TOP + SVG_BAR_MAX_H;

  return (
    <div className="stack">
      <div className="panel row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div className="stat">
          <strong dir="ltr">
            {formatNumber(lang, displayedBpm)} {ui.unitBpm}
          </strong>
          <span>
            {ui.statBpm} · {ui[MARKING_UI_KEY[tempoMarking]]}
          </span>
        </div>
        <div className="stat" aria-live="polite">
          <strong dir="ltr">
            {ui.unitBar} {formatNumber(lang, playhead.barNumber)} ·{' '}
            {playhead.beatIndex >= 0 ? formatNumber(lang, playhead.beatIndex + 1) : '–'}/
            {formatNumber(lang, beatCount)}
          </strong>
          <span>{ui.statPosition}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">
            {activeSpec.label} · {formatNumber(lang, beatDurationMs, { maximumFractionDigits: 0 })}{' '}
            {ui.unitMs}
          </strong>
          <span>
            {ui.statMeter} ({formatNumber(lang, barDurationMs, { maximumFractionDigits: 0 })}{' '}
            {ui.unitMs})
          </span>
        </div>
        <div className="stat">
          <strong>{statusText}</strong>
          <span>{ui.statStatus}</span>
        </div>
      </div>

      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <h2>
              <IconMetronome
                size={18}
                aria-hidden
                style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.4rem' }}
              />
              {ui.pulseHeading}
            </h2>
            <p className="meta">{ui.pulseHint}</p>
          </div>
          {isPlaying && playhead.isRampCapped && (
            <span className="meta">
              <strong>{ui.rampCappedBadge}</strong>
            </span>
          )}
        </div>

        <div style={{ width: '100%', overflow: 'hidden' }}>
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            width="100%"
            role="img"
            aria-label={ui.pulseSvgAria}
            style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
          >
            {/* Beat bars */}
            {Array.from({ length: beatCount }, (_, idx) => {
              const level: AccentLevel = idx < accents.length ? accents[idx] : 'normal';
              const x = SVG_PAD_X + idx * (slotW + gapPx);
              const barH = Math.max(8, Math.round(SVG_BAR_MAX_H * ACCENT_HEIGHT_RATIO[level]));
              const y = baseLineY - barH;
              const isActive = isPlaying && playhead.beatIndex === idx;
              const isMutedVis = level === 'mute' || (isPlaying && playhead.isGapMuted);
              const fill = isActive
                ? playhead.isGapMuted
                  ? 'rgba(245, 158, 11, 0.35)'
                  : ACCENT_COLOR[level] === 'transparent'
                    ? 'var(--border, #94a3b8)'
                    : ACCENT_COLOR[level]
                : isMutedVis
                  ? 'var(--surface-2, rgba(127,127,127,0.12))'
                  : 'var(--surface-2, rgba(127,127,127,0.18))';
              const stroke = isActive
                ? playhead.isGapMuted
                  ? '#f59e0b'
                  : ACCENT_COLOR[level] === 'transparent'
                    ? '#94a3b8'
                    : ACCENT_COLOR[level]
                : level === 'mute'
                  ? 'var(--border, rgba(127,127,127,0.35))'
                  : ACCENT_COLOR[level];

              return (
                <g key={idx}>
                  <rect
                    x={x}
                    y={y}
                    width={slotW}
                    height={barH}
                    rx={6}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isActive ? 2.6 : 1.3}
                    strokeDasharray={level === 'mute' ? '4 3' : undefined}
                    opacity={isPlaying && playhead.isGapMuted && !isActive ? 0.45 : 1}
                  />
                  <text
                    x={x + slotW / 2}
                    y={baseLineY + 18}
                    textAnchor="middle"
                    fontSize={beatCount > 12 ? 10 : 12}
                    fontWeight={isActive ? 700 : 500}
                    fill={isActive ? 'var(--text, #111827)' : 'var(--muted, #6b7280)'}
                  >
                    {String(idx + 1)}
                  </text>
                </g>
              );
            })}

            {/* Subdivision dots along bottom */}
            {subEvents.length > 1 &&
              subEvents.map((ev) => {
                const spacing = Math.min(44, (SVG_W - SVG_PAD_X * 2) / subEvents.length);
                const startX = SVG_W / 2 - ((subEvents.length - 1) * spacing) / 2;
                const cx = startX + ev.index * spacing;
                const cy = SVG_H - 10;
                const activeSub = isPlaying && playhead.subIndex === ev.index;
                return (
                  <circle
                    key={ev.index}
                    cx={cx}
                    cy={cy}
                    r={activeSub ? 5.5 : 3.5}
                    fill={
                      activeSub
                        ? playhead.isGapMuted
                          ? '#f59e0b'
                          : 'var(--accent, #2563eb)'
                        : 'var(--border, rgba(127,127,127,0.4))'
                    }
                  />
                );
              })}
          </svg>
        </div>

        {audioFallback && (
          <p className="meta" role="note">
            {ui.audioFallbackNote}
          </p>
        )}
      </div>

      <div className="split">
        <div className="stack">
          <div className="panel stack">
            <div>
              <h2>
                <IconMusic
                  size={18}
                  aria-hidden
                  style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.4rem' }}
                />
                {ui.transportHeading}
              </h2>
              <p className="meta">{ui.transportHint}</p>
            </div>

            <div className="actions">
              <button
                type="button"
                className={isPlaying ? 'btn' : 'btn primary'}
                aria-pressed={isPlaying}
                onClick={togglePlayback}
                style={{ minHeight: '2.75rem' }}
              >
                {isPlaying ? (
                  <IconPlayerStop size={18} aria-hidden />
                ) : (
                  <IconPlayerPlay size={18} aria-hidden />
                )}
                {isPlaying ? ui.stopButton : ui.playButton}
              </button>

              <button
                type="button"
                className="btn"
                onClick={handleTapTempo}
                style={{ minHeight: '2.75rem' }}
              >
                <IconHandClick size={18} aria-hidden />
                {ui.tapButton}
              </button>
            </div>

            <p className="meta" aria-live="polite">
              {tapMeta.count < 2
                ? ui.tapIdleHint
                : `${ui.tapResultLabel}: ${formatNumber(lang, tapMeta.bpm ?? bpm)} ${ui.unitBpm} (${formatNumber(lang, tapMeta.count)} ${ui.tapCountLabel})`}
            </p>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'flex-end' }}>
              <label style={{ flex: '1 1 8rem' }}>
                {ui.bpmLabel}
                <input
                  type="number"
                  aria-label={ui.bpmInputAria}
                  min={MIN_BPM}
                  max={MAX_BPM}
                  step={1}
                  value={bpmInput}
                  onChange={(e) => handleBpmInputChange(e.target.value)}
                  onBlur={handleBpmInputBlur}
                  dir="ltr"
                />
              </label>

              <div className="actions">
                <button type="button" className="btn" onClick={() => applyBpm(bpm - 5)}>
                  {ui.nudgeMinus5}
                </button>
                <button type="button" className="btn" onClick={() => applyBpm(bpm - 1)}>
                  {ui.nudgeMinus1}
                </button>
                <button type="button" className="btn" onClick={() => applyBpm(bpm + 1)}>
                  {ui.nudgePlus1}
                </button>
                <button type="button" className="btn" onClick={() => applyBpm(bpm + 5)}>
                  {ui.nudgePlus5}
                </button>
              </div>
            </div>

            {bpmOutOfBounds && <p role="alert">{ui.errBpmBounds}</p>}

            <label className="range">
              <span className="row">
                {ui.bpmRangeLabel}
                <strong dir="ltr">
                  {formatNumber(lang, bpm)} {ui.unitBpm} · {ui[MARKING_UI_KEY[getTempoMarking(bpm)]]}
                </strong>
              </span>
              <input
                type="range"
                aria-label={ui.bpmRangeLabel}
                min={MIN_BPM}
                max={MAX_BPM}
                step={1}
                value={bpm}
                onChange={(e) => applyBpm(Number(e.target.value))}
              />
            </label>

            <label className="range">
              <span className="row">
                <span>
                  <IconVolume
                    size={16}
                    aria-hidden
                    style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.3rem' }}
                  />
                  {ui.volumeLabel}
                </span>
                <strong dir="ltr">{formatPercent(lang, volumePct / 100)}</strong>
              </span>
              <input
                type="range"
                aria-label={ui.volumeLabel}
                min={MIN_VOLUME_PCT}
                max={MAX_VOLUME_PCT}
                step={1}
                value={volumePct}
                onChange={(e) => setVolumePct(clampVolumePct(Number(e.target.value)))}
              />
            </label>

            <div className="stack">
              <span className="meta">{ui.timbreLabel}</span>
              <div className="pair">
                {TIMBRE_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={timbre === id ? 'btn primary' : 'btn'}
                    aria-pressed={timbre === id}
                    onClick={() => setTimbre(id)}
                  >
                    {ui[TIMBRE_UI_KEY[id]]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="panel stack">
            <div>
              <h2>
                <IconAdjustments
                  size={18}
                  aria-hidden
                  style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.4rem' }}
                />
                {ui.meterHeading}
              </h2>
              <p className="meta">{ui.meterHint}</p>
            </div>

            <div className="stack">
              <span className="meta">{ui.timeSigLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                {TIME_SIGNATURE_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={timeSig === id ? 'btn primary' : 'btn'}
                    aria-pressed={timeSig === id}
                    onClick={() => handleTimeSigSelect(id)}
                  >
                    {id === 'custom' ? ui.timeSigCustom : id}
                  </button>
                ))}
              </div>
            </div>

            {timeSig === 'custom' && (
              <div className="stack">
                <label className="range">
                  <span className="row">
                    {ui.customBeatsLabel}
                    <strong dir="ltr">{formatNumber(lang, customBeats)}</strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.customBeatsLabel}
                    min={MIN_CUSTOM_BEATS}
                    max={MAX_CUSTOM_BEATS}
                    step={1}
                    value={customBeats}
                    onChange={(e) => handleCustomBeatsChange(Number(e.target.value))}
                  />
                </label>
                {customBeatsOutOfBounds && <p role="alert">{ui.errCustomBeatsBounds}</p>}
              </div>
            )}

            <div className="stack">
              <span className="meta">{ui.subdivisionLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                {SUBDIVISION_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={subdivision === id ? 'btn primary' : 'btn'}
                    aria-pressed={subdivision === id}
                    onClick={() => setSubdivision(id)}
                  >
                    {ui[SUB_UI_KEY[id]]}
                  </button>
                ))}
              </div>
            </div>

            {subdivision === 'eighth' && (
              <div className="stack">
                <label className="range">
                  <span className="row">
                    {ui.swingLabel}
                    <strong dir="ltr">{formatPercent(lang, swingPct / 100)}</strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.swingLabel}
                    min={MIN_SWING_PCT}
                    max={MAX_SWING_PCT}
                    step={1}
                    value={swingPct}
                    onChange={(e) => setSwingPct(clampSwingPct(Number(e.target.value)))}
                  />
                </label>

                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={swingPct === 50 ? 'btn primary' : 'btn'}
                    onClick={() => setSwingPct(50)}
                  >
                    {ui.swingStraight}
                  </button>
                  <button
                    type="button"
                    className={swingPct === 66 ? 'btn primary' : 'btn'}
                    onClick={() => setSwingPct(66)}
                  >
                    {ui.swingShuffle}
                  </button>
                  <button
                    type="button"
                    className={swingPct === 75 ? 'btn primary' : 'btn'}
                    onClick={() => setSwingPct(75)}
                  >
                    {ui.swingHard}
                  </button>
                </div>

                <p className="meta">{ui.swingHint}</p>
              </div>
            )}
          </div>
        </div>

        <div className="stack">
          <div className="panel stack">
            <div>
              <h2>{ui.accentHeading}</h2>
              <p className="meta">{ui.accentHint}</p>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              {Array.from({ length: activeSpec.beatsPerBar }, (_, idx) => {
                const level: AccentLevel = idx < accents.length ? accents[idx] : 'normal';
                const isActiveBeat = isPlaying && playhead.beatIndex === idx;
                const accentLabel = ui[ACCENT_UI_KEY[level]];
                return (
                  <button
                    key={idx}
                    type="button"
                    className="btn"
                    aria-label={`${ui.beatAriaTemplate} ${idx + 1}: ${accentLabel}`}
                    aria-pressed={level === 'accent'}
                    onClick={() => handleAccentCycle(idx)}
                    style={{
                      minWidth: '3.25rem',
                      minHeight: '3.5rem',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.2rem',
                      borderWidth: isActiveBeat ? '2px' : '1px',
                      borderColor: isActiveBeat
                        ? 'var(--accent, #2563eb)'
                        : level === 'mute'
                          ? 'var(--border, #94a3b8)'
                          : ACCENT_COLOR[level],
                      borderStyle: level === 'mute' ? 'dashed' : 'solid',
                      opacity: level === 'mute' ? 0.65 : 1,
                      fontWeight: level === 'accent' ? 700 : 500,
                    }}
                  >
                    <span dir="ltr">{formatNumber(lang, idx + 1)}</span>
                    <span
                      style={{
                        width: '1.1rem',
                        height: '0.42rem',
                        borderRadius: '999px',
                        backgroundColor:
                          level === 'mute' ? 'transparent' : ACCENT_COLOR[level],
                        border:
                          level === 'mute' ? '1px dashed var(--muted, #64748b)' : 'none',
                      }}
                    />
                  </button>
                );
              })}
            </div>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              {(['accent', 'normal', 'soft', 'mute'] as const).map((lvl) => (
                <span key={lvl} className="meta">
                  <span
                    aria-hidden
                    style={{
                      display: 'inline-block',
                      width: '0.65rem',
                      height: '0.65rem',
                      borderRadius: '999px',
                      marginInlineEnd: '0.3rem',
                      verticalAlign: 'middle',
                      backgroundColor: lvl === 'mute' ? 'transparent' : ACCENT_COLOR[lvl],
                      border: lvl === 'mute' ? '1px dashed var(--muted, #64748b)' : 'none',
                    }}
                  />
                  {ui[ACCENT_UI_KEY[lvl]]}
                </span>
              ))}
            </div>

            <div className="actions">
              <button type="button" className="btn" onClick={handleResetAccents}>
                <IconRestore size={16} aria-hidden />
                {ui.accentResetButton}
              </button>
              <Copy text={recipeText} common={common}>
                {ui.copySettingsButton}
              </Copy>
            </div>
          </div>

          <div className="panel stack">
            <div>
              <h2>
                <IconClock
                  size={18}
                  aria-hidden
                  style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.4rem' }}
                />
                {ui.trainerHeading}
              </h2>
              <p className="meta">{ui.trainerHint}</p>
            </div>

            {/* Auto Tempo Ramp */}
            <div className="stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h3>{ui.rampTitle}</h3>
                <button
                  type="button"
                  className={rampEnabled ? 'btn primary' : 'btn'}
                  aria-pressed={rampEnabled}
                  onClick={() => setRampEnabled((v) => !v)}
                >
                  {rampEnabled ? ui.rampToggleOn : ui.rampToggleOff}
                </button>
              </div>

              <div className="pair">
                <label>
                  {ui.rampStepLabel}
                  <input
                    type="number"
                    min={MIN_RAMP_STEP_BPM}
                    max={MAX_RAMP_STEP_BPM}
                    step={1}
                    value={rampStepBpm}
                    onChange={(e) => setRampStepBpm(Number(e.target.value))}
                    onBlur={() =>
                      setRampStepBpm((v) => clampInt(v, MIN_RAMP_STEP_BPM, MAX_RAMP_STEP_BPM))
                    }
                    dir="ltr"
                  />
                </label>

                <label>
                  {ui.rampEveryLabel}
                  <input
                    type="number"
                    min={MIN_RAMP_EVERY_BARS}
                    max={MAX_RAMP_EVERY_BARS}
                    step={1}
                    value={rampEveryBars}
                    onChange={(e) => setRampEveryBars(Number(e.target.value))}
                    onBlur={() =>
                      setRampEveryBars((v) =>
                        clampInt(v, MIN_RAMP_EVERY_BARS, MAX_RAMP_EVERY_BARS),
                      )
                    }
                    dir="ltr"
                  />
                </label>
              </div>

              <label>
                {ui.rampTargetLabel}
                <input
                  type="number"
                  min={MIN_BPM}
                  max={MAX_BPM}
                  step={1}
                  value={rampTargetBpm}
                  onChange={(e) => setRampTargetBpm(Number(e.target.value))}
                  onBlur={() => setRampTargetBpm((v) => clampBpm(v))}
                  dir="ltr"
                />
              </label>

              {!rampValidation.ok && (
                <p role="alert">
                  {rampValidation.error === 'rampStepRange'
                    ? ui.errRampStep
                    : rampValidation.error === 'rampBarsRange'
                      ? ui.errRampBars
                      : ui.errRampTarget}
                </p>
              )}

              {rampEnabled && rampValidation.ok && (
                <p className="meta">
                  {rampTargetBpm === bpm ? (
                    ui.rampSameNote
                  ) : (
                    <>
                      {ui.rampPreviewLabel} (
                      {rampTargetBpm > bpm ? ui.rampDirectionUp : ui.rampDirectionDown}):{' '}
                      <code className="output" dir="ltr">
                        {rampPreviewSteps
                          .map((s) => `${formatNumber(lang, s.bar)}:${formatNumber(lang, s.bpm)}`)
                          .join(' → ')}
                      </code>
                    </>
                  )}
                </p>
              )}
            </div>

            <hr style={{ border: 0, borderTop: '1px solid var(--border, rgba(127,127,127,0.25))', margin: '0.25rem 0' }} />

            {/* Silent Bar Gap Trainer */}
            <div className="stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h3>{ui.gapTitle}</h3>
                <button
                  type="button"
                  className={gapEnabled ? 'btn primary' : 'btn'}
                  aria-pressed={gapEnabled}
                  onClick={() => setGapEnabled((v) => !v)}
                >
                  {gapEnabled ? ui.rampToggleOn : ui.rampToggleOff}
                </button>
              </div>

              <div className="pair">
                <label>
                  {ui.gapPlayLabel}
                  <input
                    type="number"
                    min={MIN_GAP_PLAY_BARS}
                    max={MAX_GAP_PLAY_BARS}
                    step={1}
                    value={gapPlayBars}
                    onChange={(e) => setGapPlayBars(Number(e.target.value))}
                    onBlur={() =>
                      setGapPlayBars((v) => clampInt(v, MIN_GAP_PLAY_BARS, MAX_GAP_PLAY_BARS))
                    }
                    dir="ltr"
                  />
                </label>

                <label>
                  {ui.gapMuteLabel}
                  <input
                    type="number"
                    min={MIN_GAP_MUTE_BARS}
                    max={MAX_GAP_MUTE_BARS}
                    step={1}
                    value={gapMuteBars}
                    onChange={(e) => setGapMuteBars(Number(e.target.value))}
                    onBlur={() =>
                      setGapMuteBars((v) => clampInt(v, MIN_GAP_MUTE_BARS, MAX_GAP_MUTE_BARS))
                    }
                    dir="ltr"
                  />
                </label>
              </div>

              {!gapValidation.ok && (
                <p role="alert">
                  {gapValidation.error === 'gapPlayRange' ? ui.errGapPlay : ui.errGapMute}
                </p>
              )}

              {gapEnabled && gapValidation.ok && (
                <div className="stack">
                  <span className="meta">
                    {ui.gapCycleLabel}: {formatNumber(lang, safeGapConfig.playBars)}{' '}
                    {ui.gapLegendPlay} / {formatNumber(lang, safeGapConfig.muteBars)}{' '}
                    {ui.gapLegendMute}
                  </span>
                  <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
                    {gapSlots.map((isPlaySlot, idx) => {
                      const isCurrent = isPlaying && activeGapSlot === idx;
                      return (
                        <span
                          key={idx}
                          className="meta"
                          dir="ltr"
                          style={{
                            padding: '0.2rem 0.55rem',
                            borderRadius: '6px',
                            border: isCurrent
                              ? '2px solid var(--accent, #2563eb)'
                              : '1px solid var(--border, rgba(127,127,127,0.35))',
                            backgroundColor: isPlaySlot
                              ? 'var(--surface-2, rgba(37,99,235,0.12))'
                              : 'rgba(245,158,11,0.15)',
                            fontWeight: isCurrent ? 700 : 500,
                          }}
                        >
                          {idx + 1}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="panel stack">
            <div>
              <h2>{ui.breakdownHeading}</h2>
              <p className="meta">{ui.breakdownHint}</p>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colSubStep}</th>
                    <th>{ui.colRole}</th>
                    <th>{ui.colRatio}</th>
                    <th>{ui.colOffsetMs}</th>
                    <th>{ui.colDurationMs}</th>
                    <th>{ui.colLevel}</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdownRows.map((row) => (
                    <tr key={row.index}>
                      <td dir="ltr">{formatNumber(lang, row.index + 1)}</td>
                      <td>{row.isPrimary ? ui.rolePrimary : ui.roleSub}</td>
                      <td dir="ltr">
                        {formatNumber(lang, row.offsetRatio, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td dir="ltr">
                        {formatNumber(lang, row.offsetMs, {
                          minimumFractionDigits: 0,
                          maximumFractionDigits: 1,
                        })}{' '}
                        {ui.unitMs}
                      </td>
                      <td dir="ltr">
                        {formatNumber(lang, row.durationMs, {
                          minimumFractionDigits: 0,
                          maximumFractionDigits: 1,
                        })}{' '}
                        {ui.unitMs}
                      </td>
                      <td dir="ltr">
                        {formatPercent(lang, row.gainPct / 100)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
