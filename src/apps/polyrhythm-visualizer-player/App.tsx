import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconMusic,
  IconPlayerPlay,
  IconPlayerStop,
  IconPlus,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconVolume,
  IconVolumeOff,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_BPM,
  DEFAULT_MASTER_VOLUME_PCT,
  DEFAULT_SWING_PCT,
  MAX_BEATS,
  MAX_BPM,
  MAX_EUCLIDEAN_STEPS,
  MAX_SWING_PCT,
  MAX_VOICES,
  MAX_VOLUME_PCT,
  MIN_BEATS,
  MIN_BPM,
  MIN_EUCLIDEAN_HITS,
  MIN_SWING_PCT,
  MIN_VOICES,
  MIN_VOLUME_PCT,
  NOTE_OPTIONS_MIDI,
  PRESETS,
  TIMBRE_IDS,
  VOICE_PALETTE,
  analyzePolyrhythm,
  buildGrooveSummaryText,
  buildPresetExportJson,
  circlePoint,
  clampInt,
  clonePresetVoices,
  computeTapTempoBpm,
  createVoice,
  formatVoiceToken,
  getAudibleVoiceIds,
  midiToFreq,
  midiToNoteName,
  pointsToPolygonAttr,
  ringRadii,
  validateConfig,
  type PresetDefinition,
  type PresetId,
  type TimbreId,
  type VoiceConfig,
  type VoiceMode,
} from './rhythm';

type AudioWindow = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

type SchedulerSnapshot = {
  voices: VoiceConfig[];
  bpm: number;
  swingPct: number;
  masterVolumePct: number;
  countIn: boolean;
};

type PulseFlash = {
  voiceId: string;
  stepIndex: number;
  untilMs: number;
};

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.12;
const PULSE_FLASH_MS = 180;
const RING_SIZE = 320;
const RING_CX = 160;
const RING_CY = 160;
const RING_OUTER_R = 126;
const RING_INNER_R = 46;

const TIMBRE_UI_KEY: Record<TimbreId, string> = {
  woodblock: 'timbreWoodblock',
  kick: 'timbreKick',
  snare: 'timbreSnare',
  rimshot: 'timbreRimshot',
  marimba: 'timbreMarimba',
  hihat: 'timbreHihat',
};

function fmtFixed(lang: AppProps['lang'], value: number, digits = 1): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function getErrorMessage(
  code: 'invalid_bpm' | 'invalid_swing' | 'invalid_voice_count' | 'invalid_beats' | 'invalid_steps' | 'invalid_volume' | 'invalid_midi',
  ui: Record<string, string>,
): string {
  if (code === 'invalid_bpm') return ui.invalidBpmError;
  if (code === 'invalid_swing') return ui.invalidSwingError;
  if (code === 'invalid_voice_count') return ui.invalidVoicesError;
  if (code === 'invalid_volume' || code === 'invalid_midi') return ui.invalidMixError;
  return ui.invalidPatternError;
}

function createNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * 0.35));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    channel[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function triggerPercussionVoice(
  ctx: AudioContext,
  destination: AudioNode,
  noiseBuffer: AudioBuffer,
  timbre: TimbreId,
  noteMidi: number,
  gainLevel: number,
  time: number,
  isAccent: boolean,
): void {
  const freq = Math.max(40, midiToFreq(noteMidi));
  const accentScale = isAccent ? 1.18 : 0.86;
  const peak = Math.min(1, Math.max(0.01, gainLevel * accentScale));
  const t = Math.max(ctx.currentTime, time);

  if (timbre === 'woodblock') {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const env = ctx.createGain();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    const base = Math.max(260, Math.min(2400, freq * 1.45));
    osc1.frequency.setValueAtTime(base, t);
    osc1.frequency.exponentialRampToValueAtTime(base * 0.96, t + 0.065);
    osc2.frequency.setValueAtTime(base * 2.02, t);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(peak * 0.65, t + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.28, t);
    osc1.connect(env);
    osc2.connect(overtoneGain);
    overtoneGain.connect(env);
    env.connect(destination);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.08);
    osc2.stop(t + 0.08);
    return;
  }

  if (timbre === 'kick') {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    const startFreq = Math.max(110, Math.min(340, freq * 2.4));
    const endFreq = Math.max(38, Math.min(72, freq * 0.42));
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.09);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(peak * 0.95, t + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(env);
    env.connect(destination);
    osc.start(t);
    osc.stop(t + 0.26);
    return;
  }

  if (timbre === 'snare') {
    const body = ctx.createOscillator();
    const bodyEnv = ctx.createGain();
    body.type = 'triangle';
    const bodyFreq = Math.max(120, Math.min(320, freq * 0.9));
    body.frequency.setValueAtTime(bodyFreq * 1.35, t);
    body.frequency.exponentialRampToValueAtTime(bodyFreq * 0.65, t + 0.08);
    bodyEnv.gain.setValueAtTime(0.0001, t);
    bodyEnv.gain.linearRampToValueAtTime(peak * 0.45, t + 0.002);
    bodyEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    body.connect(bodyEnv);
    bodyEnv.connect(destination);
    body.start(t);
    body.stop(t + 0.13);

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, t);
    filter.Q.setValueAtTime(0.9, t);
    const nEnv = ctx.createGain();
    nEnv.gain.setValueAtTime(0.0001, t);
    nEnv.gain.linearRampToValueAtTime(peak * 0.55, t + 0.002);
    nEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    noise.connect(filter);
    filter.connect(nEnv);
    nEnv.connect(destination);
    noise.start(t);
    noise.stop(t + 0.18);
    return;
  }

  if (timbre === 'rimshot') {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    const base = Math.max(360, Math.min(2600, freq * 1.8));
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 0.55, t + 0.032);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(peak * 0.6, t + 0.0015);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    osc.connect(env);
    env.connect(destination);
    osc.start(t);
    osc.stop(t + 0.055);

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2800, t);
    const nEnv = ctx.createGain();
    nEnv.gain.setValueAtTime(0.0001, t);
    nEnv.gain.linearRampToValueAtTime(peak * 0.35, t + 0.001);
    nEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    noise.connect(filter);
    filter.connect(nEnv);
    nEnv.connect(destination);
    noise.start(t);
    noise.stop(t + 0.04);
    return;
  }

  if (timbre === 'marimba') {
    const fundamental = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const env = ctx.createGain();
    const overGain = ctx.createGain();
    fundamental.type = 'sine';
    overtone.type = 'sine';
    fundamental.frequency.setValueAtTime(freq, t);
    overtone.frequency.setValueAtTime(freq * 4, t);
    overGain.gain.setValueAtTime(0.18, t);
    overGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(peak * 0.72, t + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    fundamental.connect(env);
    overtone.connect(overGain);
    overGain.connect(env);
    env.connect(destination);
    fundamental.start(t);
    overtone.start(t);
    fundamental.stop(t + 0.34);
    overtone.stop(t + 0.1);
    return;
  }

  // hihat
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(6200, t);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(Math.max(4500, Math.min(11000, freq * 8)), t);
  bp.Q.setValueAtTime(1.4, t);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(peak * 0.42, t + 0.002);
  env.gain.exponentialRampToValueAtTime(0.0001, t + (isAccent ? 0.085 : 0.055));
  noise.connect(hp);
  hp.connect(bp);
  bp.connect(env);
  env.connect(destination);
  noise.start(t);
  noise.stop(t + 0.1);
}

export default function App({ lang, ui, common }: AppProps) {
  const initialPreset = PRESETS[0];
  const [activePresetId, setActivePresetId] = useState<PresetId | null>(initialPreset.id);
  const [voices, setVoices] = useState<VoiceConfig[]>(() => clonePresetVoices(initialPreset));
  const [bpm, setBpm] = useState<number>(DEFAULT_BPM);
  const [swingPct, setSwingPct] = useState<number>(DEFAULT_SWING_PCT);
  const [masterVolumePct, setMasterVolumePct] = useState<number>(DEFAULT_MASTER_VOLUME_PCT);
  const [countIn, setCountIn] = useState<boolean>(false);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [countInBeat, setCountInBeat] = useState<number | null>(null);
  const [playheadPhase, setPlayheadPhase] = useState<number>(0);
  const [flashes, setFlashes] = useState<PulseFlash[]>([]);
  const [audioFallback, setAudioFallback] = useState<boolean>(false);

  const tapHistoryRef = useRef<number[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const noiseBufferRef = useRef<AudioBuffer | null>(null);

  const schedulerTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const isPlayingRef = useRef<boolean>(false);
  const visualOnlyRef = useRef<boolean>(false);
  const cycleStartAudioRef = useRef<number>(0);
  const cycleDurationRef = useRef<number>(1.5);
  const nextCycleIndexRef = useRef<number>(0);
  const countInEndAudioRef = useRef<number>(0);
  const countInBeatsRef = useRef<number>(0);
  const simStartPerfRef = useRef<number>(0);
  const simLastPhaseRef = useRef<number>(0);
  const timeoutIdsRef = useRef<number[]>([]);

  const stateRef = useRef<SchedulerSnapshot>({
    voices,
    bpm,
    swingPct,
    masterVolumePct,
    countIn,
  });

  useEffect(() => {
    stateRef.current = { voices, bpm, swingPct, masterVolumePct, countIn };
    if (masterGainRef.current && audioCtxRef.current) {
      masterGainRef.current.gain.setTargetAtTime(
        masterVolumePct / 100,
        audioCtxRef.current.currentTime,
        0.02,
      );
    }
  }, [voices, bpm, swingPct, masterVolumePct, countIn]);

  const validation = useMemo(
    () => validateConfig(voices, bpm, swingPct),
    [voices, bpm, swingPct],
  );

  const analysis = useMemo(
    () => analyzePolyrhythm(voices, bpm, swingPct),
    [voices, bpm, swingPct],
  );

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
    if (!Ctor) {
      setAudioFallback(true);
      return null;
    }
    try {
      const ctx = new Ctor();
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.setValueAtTime(-10, ctx.currentTime);
      limiter.knee.setValueAtTime(12, ctx.currentTime);
      limiter.ratio.setValueAtTime(8, ctx.currentTime);
      limiter.attack.setValueAtTime(0.003, ctx.currentTime);
      limiter.release.setValueAtTime(0.12, ctx.currentTime);

      const master = ctx.createGain();
      master.gain.setValueAtTime(stateRef.current.masterVolumePct / 100, ctx.currentTime);

      master.connect(limiter);
      limiter.connect(ctx.destination);

      audioCtxRef.current = ctx;
      masterGainRef.current = master;
      noiseBufferRef.current = createNoiseBuffer(ctx);
      setAudioFallback(false);
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    } catch {
      setAudioFallback(true);
      return null;
    }
  }, []);

  const clearScheduledVisualTimeouts = useCallback(() => {
    for (const id of timeoutIdsRef.current) {
      window.clearTimeout(id);
    }
    timeoutIdsRef.current = [];
  }, []);

  const queueFlash = useCallback((voiceId: string, stepIndex: number, delayMs: number) => {
    const id = window.setTimeout(() => {
      if (!isPlayingRef.current) return;
      const untilMs = performance.now() + PULSE_FLASH_MS;
      setFlashes((prev) => {
        const now = performance.now();
        const active = prev.filter((item) => item.untilMs > now && !(item.voiceId === voiceId && item.stepIndex === stepIndex));
        return [...active, { voiceId, stepIndex, untilMs }];
      });
    }, Math.max(0, delayMs));
    timeoutIdsRef.current.push(id);
  }, []);

  const stopPlayback = useCallback(() => {
    isPlayingRef.current = false;
    visualOnlyRef.current = false;
    if (schedulerTimerRef.current !== null) {
      window.clearInterval(schedulerTimerRef.current);
      schedulerTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    clearScheduledVisualTimeouts();
    setIsPlaying(false);
    setCountInBeat(null);
    setPlayheadPhase(0);
    setFlashes([]);
  }, [clearScheduledVisualTimeouts]);

  useEffect(() => {
    return () => {
      stopPlayback();
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      masterGainRef.current = null;
      noiseBufferRef.current = null;
      if (ctx && ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
    };
  }, [stopPlayback]);

  const startPlayback = useCallback(() => {
    if (!validation.ok) return;
    stopPlayback();

    const snap = stateRef.current;
    const cycleInfo = analyzePolyrhythm(snap.voices, snap.bpm, snap.swingPct);
    const ctx = ensureAudioContext();

    isPlayingRef.current = true;
    setIsPlaying(true);

    if (!ctx || !masterGainRef.current || !noiseBufferRef.current) {
      // Visual-only fallback so the sweeping playhead still works silently.
      visualOnlyRef.current = true;
      simStartPerfRef.current = performance.now();
      simLastPhaseRef.current = 0;

      const tickVisual = () => {
        if (!isPlayingRef.current) return;
        const curSnap = stateRef.current;
        const curAnalysis = analyzePolyrhythm(curSnap.voices, curSnap.bpm, curSnap.swingPct);
        const durMs = curAnalysis.cycleDurationSec * 1000;
        const elapsed = performance.now() - simStartPerfRef.current;
        const phase = ((elapsed % durMs) + durMs) % durMs / durMs;
        const prevPhase = simLastPhaseRef.current;
        const audible = new Set(curAnalysis.audibleVoiceIds);

        const triggered: PulseFlash[] = [];
        for (const ev of curAnalysis.events) {
          if (!audible.has(ev.voiceId)) continue;
          const crossed =
            phase >= prevPhase
              ? ev.normalizedPhase >= prevPhase && ev.normalizedPhase < phase
              : ev.normalizedPhase >= prevPhase || ev.normalizedPhase < phase;
          if (crossed) {
            triggered.push({
              voiceId: ev.voiceId,
              stepIndex: ev.stepIndex,
              untilMs: performance.now() + PULSE_FLASH_MS,
            });
          }
        }
        if (triggered.length > 0) {
          const now = performance.now();
          setFlashes((old) => [...old.filter((x) => x.untilMs > now), ...triggered]);
        }
        simLastPhaseRef.current = phase;
        setPlayheadPhase(phase);
        rafRef.current = window.requestAnimationFrame(tickVisual);
      };

      rafRef.current = window.requestAnimationFrame(tickVisual);
      return;
    }

    visualOnlyRef.current = false;
    const startAt = ctx.currentTime + 0.05;
    const beatDur = 60 / snap.bpm;

    if (snap.countIn) {
      const ciBeats = Math.max(2, Math.min(8, cycleInfo.referenceBeats));
      countInBeatsRef.current = ciBeats;
      countInEndAudioRef.current = startAt + ciBeats * beatDur;
      cycleStartAudioRef.current = countInEndAudioRef.current;
      for (let i = 0; i < ciBeats; i++) {
        const t = startAt + i * beatDur;
        triggerPercussionVoice(
          ctx,
          masterGainRef.current,
          noiseBufferRef.current,
          'woodblock',
          i === 0 ? 84 : 76,
          i === 0 ? 0.85 : 0.55,
          t,
          i === 0,
        );
        const delayMs = (t - ctx.currentTime) * 1000;
        const id = window.setTimeout(() => {
          if (isPlayingRef.current) setCountInBeat(i + 1);
        }, Math.max(0, delayMs));
        timeoutIdsRef.current.push(id);
      }
    } else {
      countInBeatsRef.current = 0;
      countInEndAudioRef.current = startAt;
      cycleStartAudioRef.current = startAt;
    }

    cycleDurationRef.current = cycleInfo.cycleDurationSec;
    nextCycleIndexRef.current = 0;

    const scheduleCycles = () => {
      if (!isPlayingRef.current) return;
      const activeCtx = audioCtxRef.current;
      const activeMaster = masterGainRef.current;
      const activeNoise = noiseBufferRef.current;
      if (!activeCtx || !activeMaster || !activeNoise) return;

      const horizon = activeCtx.currentTime + SCHEDULE_AHEAD_SEC;
      while (cycleStartAudioRef.current + nextCycleIndexRef.current * cycleDurationRef.current < horizon) {
        const curSnap = stateRef.current;
        const curInfo = analyzePolyrhythm(curSnap.voices, curSnap.bpm, curSnap.swingPct);
        const cycleOrigin = cycleStartAudioRef.current + nextCycleIndexRef.current * cycleDurationRef.current;

        // If BPM changed between cycles, smoothly re-anchor duration from this boundary.
        if (Math.abs(curInfo.cycleDurationSec - cycleDurationRef.current) > 0.0005) {
          cycleStartAudioRef.current = cycleOrigin;
          cycleDurationRef.current = curInfo.cycleDurationSec;
          nextCycleIndexRef.current = 0;
        }

        const audible = new Set(getAudibleVoiceIds(curSnap.voices));
        const dur = cycleDurationRef.current;
        for (const ev of curInfo.events) {
          if (!audible.has(ev.voiceId)) continue;
          const eventTime = cycleOrigin + ev.normalizedPhase * dur;
          if (eventTime < activeCtx.currentTime - 0.01) continue;
          triggerPercussionVoice(
            activeCtx,
            activeMaster,
            activeNoise,
            ev.timbre,
            ev.noteMidi,
            ev.volume,
            eventTime,
            ev.isAccent,
          );
          queueFlash(ev.voiceId, ev.stepIndex, (eventTime - activeCtx.currentTime) * 1000);
        }
        nextCycleIndexRef.current += 1;
      }
    };

    scheduleCycles();
    schedulerTimerRef.current = window.setInterval(scheduleCycles, LOOKAHEAD_MS);

    const tickAudioPlayhead = () => {
      if (!isPlayingRef.current) return;
      const activeCtx = audioCtxRef.current;
      if (activeCtx) {
        const now = activeCtx.currentTime;
        if (countInBeatsRef.current > 0 && now < countInEndAudioRef.current) {
          setPlayheadPhase(0);
        } else {
          setCountInBeat((prev) => (prev === null ? prev : null));
          const elapsed = now - cycleStartAudioRef.current;
          const dur = Math.max(0.05, cycleDurationRef.current);
          const rawPhase = (elapsed / dur) % 1;
          setPlayheadPhase(rawPhase < 0 ? rawPhase + 1 : rawPhase);
        }
      }
      rafRef.current = window.requestAnimationFrame(tickAudioPlayhead);
    };

    rafRef.current = window.requestAnimationFrame(tickAudioPlayhead);
  }, [ensureAudioContext, queueFlash, stopPlayback, validation.ok]);

  const auditionVoice = useCallback(
    (voice: VoiceConfig) => {
      const ctx = ensureAudioContext();
      if (!ctx || !masterGainRef.current || !noiseBufferRef.current) return;
      triggerPercussionVoice(
        ctx,
        masterGainRef.current,
        noiseBufferRef.current,
        voice.timbre,
        voice.noteMidi,
        Math.max(0.25, voice.volume / 100),
        ctx.currentTime,
        true,
      );
      const untilMs = performance.now() + PULSE_FLASH_MS;
      setFlashes((prev) => [...prev.filter((x) => x.untilMs > performance.now()), { voiceId: voice.id, stepIndex: 0, untilMs }]);
    },
    [ensureAudioContext],
  );

  const handleLoadPreset = (preset: PresetDefinition) => {
    setActivePresetId(preset.id);
    setVoices(clonePresetVoices(preset));
    setBpm(preset.bpm);
    setSwingPct(preset.swingPct);
  };

  const handleTapTempo = () => {
    const now = performance.now();
    const prev = tapHistoryRef.current;
    const recent = prev.length > 0 && now - prev[prev.length - 1] > 2500 ? [] : prev;
    const next = [...recent, now].slice(-6);
    tapHistoryRef.current = next;
    const detected = computeTapTempoBpm(next);
    if (detected !== null) {
      setBpm(detected);
    }
  };

  const updateVoice = (id: string, patch: Partial<VoiceConfig>) => {
    setActivePresetId(null);
    setVoices((prev) =>
      prev.map((v) => {
        if (v.id !== id) return v;
        const updated = { ...v, ...patch };
        if (updated.mode === 'euclidean') {
          updated.euclideanSteps = clampInt(updated.euclideanSteps, MIN_BEATS, MAX_EUCLIDEAN_STEPS);
          updated.beats = clampInt(updated.beats, MIN_EUCLIDEAN_HITS, updated.euclideanSteps);
          updated.rotation = clampInt(updated.rotation, 0, Math.max(0, updated.euclideanSteps - 1));
        } else {
          updated.beats = clampInt(updated.beats, MIN_BEATS, MAX_BEATS);
        }
        return updated;
      }),
    );
  };

  const handleAddVoice = () => {
    if (voices.length >= MAX_VOICES) return;
    setActivePresetId(null);
    const nextIndex = voices.length;
    const existingColors = new Set(voices.map((v) => v.color));
    const unusedColor = VOICE_PALETTE.find((c) => !existingColors.has(c)) ?? VOICE_PALETTE[nextIndex % VOICE_PALETTE.length];
    const usedLabels = new Set(voices.map((v) => v.label));
    let labelNum = nextIndex + 1;
    while (usedLabels.has(`V${labelNum}`)) labelNum += 1;
    setVoices((prev) => [
      ...prev,
      createVoice(nextIndex, {
        id: `custom-${Date.now().toString(36)}-${nextIndex}`,
        label: `V${labelNum}`,
        color: unusedColor,
      }),
    ]);
  };

  const handleRemoveVoice = (id: string) => {
    if (voices.length <= MIN_VOICES) return;
    setActivePresetId(null);
    setVoices((prev) => prev.filter((v) => v.id !== id));
  };

  const hasSolo = useMemo(() => voices.some((v) => v.solo), [voices]);
  const audibleSet = useMemo(() => new Set(analysis.audibleVoiceIds), [analysis.audibleVoiceIds]);

  const activeFlashSet = useMemo(() => {
    const now = performance.now();
    const s = new Set<string>();
    for (const f of flashes) {
      if (f.untilMs > now) s.add(`${f.voiceId}:${f.stepIndex}`);
    }
    return s;
  }, [flashes]);

  const radii = useMemo(
    () => ringRadii(RING_OUTER_R, RING_INNER_R, voices.length),
    [voices.length],
  );

  const playheadTip = useMemo(
    () => circlePoint(RING_CX, RING_CY, RING_OUTER_R + 12, playheadPhase),
    [playheadPhase],
  );

  const summaryText = useMemo(
    () => buildGrooveSummaryText(ui.summaryPrefix, voices, bpm, swingPct, analysis),
    [analysis, bpm, swingPct, ui.summaryPrefix, voices],
  );

  const exportJson = useMemo(
    () => buildPresetExportJson(voices, bpm, swingPct, countIn, analysis),
    [analysis, bpm, countIn, swingPct, voices],
  );

  const mnemonicText = analysis.mnemonicKey ? ui[analysis.mnemonicKey] : ui.mnemonicCustom;

  const swingTag =
    swingPct === 0
      ? ui.swingStraight
      : swingPct <= 54 && swingPct >= 44
        ? ui.swingTriplet
        : swingPct > 54
          ? ui.swingShuffle
          : `${formatNumber(lang, swingPct)}${ui.unitPct}`;

  const statusText =
    countInBeat !== null
      ? `${ui.statusCountIn} ${formatNumber(lang, countInBeat)}`
      : isPlaying
        ? ui.statusPlaying
        : ui.statusReady;

  const downloadFilename = `polyrhythm-${analysis.ratioLabel.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()}-${Math.round(bpm)}bpm.json`;

  // Linear step matrix geometry
  const gridLeftPad = 56;
  const gridRightPad = 14;
  const gridTopPad = 26;
  const gridRowHeight = 34;
  const gridWidth = 600;
  const gridHeight = gridTopPad + voices.length * gridRowHeight + 14;
  const gridPlotW = gridWidth - gridLeftPad - gridRightPad;
  const showGrid = !analysis.gridTruncated && analysis.displaySteps > 0;
  const stepCellW = showGrid ? gridPlotW / analysis.displaySteps : 0;

  return (
    <div className="stack">
      <div className="panel row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div className="stat">
          <strong>{statusText}</strong>
          <span>{ui.statStatus}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">{analysis.ratioLabel}</strong>
          <span>{ui.statRatio}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">
            {formatNumber(lang, analysis.exactLcm)} {ui.unitSteps}
          </strong>
          <span>{ui.statLcm}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">
            {fmtFixed(lang, analysis.cycleDurationSec, 2)} {ui.unitSec}
          </strong>
          <span>{ui.statCycleMs}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">{formatNumber(lang, analysis.unisonCount)}</strong>
          <span>{ui.statUnisons}</span>
        </div>
      </div>

      {!validation.ok && (
        <p className="meta" role="alert">
          {getErrorMessage(validation.code, ui)}
        </p>
      )}

      {audioFallback && (
        <p className="meta" role="note">
          {ui.audioFallbackNote}
        </p>
      )}

      {/* Presets strip */}
      <section className="panel stack">
        <div>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
            <IconSparkles size={20} aria-hidden />
            {ui.presetsHeading}
          </h2>
          <p className="meta" style={{ margin: '0.2rem 0 0' }}>{ui.presetsHint}</p>
        </div>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          {PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                className={active ? 'btn primary' : 'btn'}
                aria-pressed={active}
                onClick={() => handleLoadPreset(preset)}
                style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.1rem', padding: '0.45rem 0.75rem' }}
              >
                <span dir="ltr" style={{ fontWeight: 700 }}>{preset.label}</span>
                <span style={{ fontSize: '0.72rem', opacity: 0.85 }}>{ui[preset.nameKey]}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main split: Transport + Visualizations */}
      <div className="split">
        <div className="stack">
          {/* Transport */}
          <section className="panel stack">
            <div>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
                <IconMusic size={20} aria-hidden />
                {ui.transportHeading}
              </h2>
              <p className="meta" style={{ margin: '0.2rem 0 0' }}>{ui.transportHint}</p>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className={isPlaying ? 'btn' : 'btn primary'}
                disabled={!validation.ok}
                onClick={isPlaying ? stopPlayback : startPlayback}
              >
                {isPlaying ? <IconPlayerStop size={18} aria-hidden /> : <IconPlayerPlay size={18} aria-hidden />}
                {isPlaying ? ui.stopButton : ui.playButton}
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleTapTempo}
                title={ui.tapTempoHint}
              >
                <IconRefresh size={18} aria-hidden />
                {ui.tapTempoButton}
              </button>
              <label className="row" style={{ gap: '0.4rem', cursor: 'pointer', fontSize: '0.9rem' }}>
                <input
                  type="checkbox"
                  checked={countIn}
                  onChange={(e) => setCountIn(e.target.checked)}
                />
                <span>{ui.countInLabel}</span>
              </label>
            </div>

            {countInBeat !== null && (
              <p className="meta" role="status" aria-live="polite" style={{ margin: 0, fontWeight: 600 }}>
                {ui.countInActiveBadge}: <span dir="ltr">{formatNumber(lang, countInBeat)}</span>
              </p>
            )}

            <Range
              label={ui.bpmLabel}
              value={bpm}
              min={MIN_BPM}
              max={MAX_BPM}
              step={1}
              unit={` ${ui.unitBpm}`}
              onChange={(val) => setBpm(clampInt(val, MIN_BPM, MAX_BPM))}
            />

            <Range
              label={`${ui.swingLabel} (${swingTag})`}
              value={swingPct}
              min={MIN_SWING_PCT}
              max={MAX_SWING_PCT}
              step={1}
              unit={ui.unitPct}
              onChange={(val) => setSwingPct(clampInt(val, MIN_SWING_PCT, MAX_SWING_PCT))}
            />
            <p className="meta" style={{ margin: 0 }}>{ui.swingNoteEven}</p>

            <Range
              label={ui.masterVolumeLabel}
              value={masterVolumePct}
              min={MIN_VOLUME_PCT}
              max={MAX_VOLUME_PCT}
              step={1}
              unit={ui.unitPct}
              onChange={(val) => setMasterVolumePct(clampInt(val, MIN_VOLUME_PCT, MAX_VOLUME_PCT))}
            />
          </section>

          {/* Mnemonic & analysis */}
          <section className="panel stack">
            <h2 style={{ margin: 0 }}>{ui.mnemonicHeading}</h2>
            <div>
              <p className="meta" style={{ margin: '0 0 0.25rem' }}>{ui.mnemonicLabel}</p>
              <p className="output" style={{ margin: 0, padding: '0.65rem 0.85rem' }}>
                {mnemonicText}
              </p>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              <strong>{ui.coincidentStepsLabel}</strong>{' '}
              <span dir="ltr">
                {analysis.coincidences.length > 0
                  ? analysis.coincidences.map((c) => formatNumber(lang, c.step + 1)).join(', ')
                  : ui.noneLabel}
              </span>
            </p>
          </section>
        </div>

        {/* Concentric Geometric Polygon Ring SVG */}
        <section className="panel stack" style={{ alignItems: 'center' }}>
          <div style={{ width: '100%' }}>
            <h2 style={{ margin: 0 }}>{ui.ringHeading}</h2>
            <p className="meta" style={{ margin: '0.2rem 0 0' }}>{ui.ringHint}</p>
          </div>

          <svg
            viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
            role="img"
            aria-label={ui.ringAria}
            style={{ width: '100%', maxWidth: '340px', height: 'auto', display: 'block' }}
          >
            {/* Outer subtle reference frame */}
            <circle
              cx={RING_CX}
              cy={RING_CY}
              r={RING_OUTER_R + 14}
              fill="none"
              stroke="currentColor"
              strokeOpacity={0.12}
              strokeWidth={1}
            />

            {/* Coincident unison rays */}
            {analysis.coincidences.map((coin) => {
              const tip = circlePoint(RING_CX, RING_CY, RING_OUTER_R + 8, coin.normalizedPhase);
              return (
                <line
                  key={`coin-${coin.step}`}
                  x1={RING_CX}
                  y1={RING_CY}
                  x2={tip.x}
                  y2={tip.y}
                  stroke={coin.isDownbeat ? '#d97706' : 'currentColor'}
                  strokeOpacity={coin.isDownbeat ? 0.65 : 0.25}
                  strokeWidth={coin.isDownbeat ? 2.5 : 1.5}
                  strokeDasharray={coin.isDownbeat ? undefined : '4 3'}
                />
              );
            })}

            {/* Concentric tracks & inscribed polygons */}
            {voices.map((voice, vIdx) => {
              const r = radii[vIdx];
              const audible = audibleSet.has(voice.id);
              const pattern = analysis.voicePatterns[voice.id] ?? [];
              const n = pattern.length;
              const hitPts = [];
              for (let s = 0; s < n; s++) {
                if (pattern[s] > 0) {
                  const phase = s / n;
                  hitPts.push({
                    stepIndex: s,
                    point: circlePoint(RING_CX, RING_CY, r, phase),
                  });
                }
              }
              return (
                <g key={voice.id} opacity={audible ? 1 : 0.28}>
                  <circle
                    cx={RING_CX}
                    cy={RING_CY}
                    r={r}
                    fill="none"
                    stroke={voice.color}
                    strokeOpacity={0.28}
                    strokeWidth={1.5}
                  />
                  {hitPts.length >= 2 && (
                    <polygon
                      points={pointsToPolygonAttr(hitPts.map((h) => h.point))}
                      fill={voice.color}
                      fillOpacity={0.1}
                      stroke={voice.color}
                      strokeWidth={2}
                      strokeLinejoin="round"
                    />
                  )}
                  {/* Rest dots for Euclidean steps */}
                  {voice.mode === 'euclidean' &&
                    pattern.map((val, s) => {
                      if (val > 0) return null;
                      const pt = circlePoint(RING_CX, RING_CY, r, s / n);
                      return (
                        <circle
                          key={`rest-${voice.id}-${s}`}
                          cx={pt.x}
                          cy={pt.y}
                          r={3}
                          fill="currentColor"
                          fillOpacity={0.22}
                        />
                      );
                    })}
                  {/* Hit nodes */}
                  {hitPts.map(({ stepIndex, point }) => {
                    const flashing = activeFlashSet.has(`${voice.id}:${stepIndex}`);
                    const isDownbeat = stepIndex === 0;
                    return (
                      <g
                        key={`hit-${voice.id}-${stepIndex}`}
                        onClick={() => auditionVoice(voice)}
                        style={{ cursor: 'pointer' }}
                      >
                        {flashing && (
                          <circle
                            cx={point.x}
                            cy={point.y}
                            r={14}
                            fill={voice.color}
                            fillOpacity={0.28}
                          />
                        )}
                        <circle
                          cx={point.x}
                          cy={point.y}
                          r={flashing ? 9.5 : isDownbeat ? 7.5 : 6}
                          fill={voice.color}
                          stroke={isDownbeat ? '#ffffff' : 'none'}
                          strokeWidth={isDownbeat ? 2 : 0}
                        />
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* Sweeping playhead hand */}
            <line
              x1={RING_CX}
              y1={RING_CY}
              x2={playheadTip.x}
              y2={playheadTip.y}
              stroke="currentColor"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeOpacity={isPlaying ? 0.9 : 0.35}
            />
            <circle cx={RING_CX} cy={RING_CY} r={5} fill="currentColor" fillOpacity={0.85} />

            {/* Beat 1 marker at 12 o'clock */}
            <text
              x={RING_CX}
              y={RING_CY - RING_OUTER_R - 20}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="currentColor"
              fillOpacity={0.75}
            >
              1
            </text>
          </svg>

          <div className="row" style={{ flexWrap: 'wrap', gap: '0.85rem', justifyContent: 'center', fontSize: '0.8rem' }}>
            <span className="row" style={{ gap: '0.3rem' }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#d97706', display: 'inline-block' }} />
              {ui.ringLegendDownbeat}
            </span>
            <span className="row" style={{ gap: '0.3rem' }}>
              <span style={{ width: 14, borderTop: '2px dashed currentColor', opacity: 0.5, display: 'inline-block' }} />
              {ui.ringLegendUnison}
            </span>
            {voices.map((v) => (
              <span key={`leg-${v.id}`} className="row" style={{ gap: '0.3rem' }}>
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: v.color, display: 'inline-block' }} />
                <span dir="ltr">{v.label} ({formatVoiceToken(v)})</span>
              </span>
            ))}
          </div>
        </section>
      </div>

      {/* LCM Linear Step Grid SVG */}
      <section className="panel stack">
        <div>
          <h2 style={{ margin: 0 }}>{ui.gridHeading}</h2>
          <p className="meta" style={{ margin: '0.2rem 0 0' }}>{ui.gridHint}</p>
        </div>

        {!showGrid ? (
          <p className="meta" role="note" style={{ margin: 0 }}>
            {ui.gridTruncatedNote.replace('{lcm}', formatNumber(lang, analysis.exactLcm))}
          </p>
        ) : (
          <div className="table-scroll">
            <svg
              viewBox={`0 0 ${gridWidth} ${gridHeight}`}
              role="img"
              aria-label={ui.gridAria}
              style={{ width: '100%', minWidth: '300px', height: 'auto', display: 'block' }}
            >
              {/* Coincident unison background columns */}
              {analysis.coincidences.map((coin) => (
                <rect
                  key={`col-bg-${coin.step}`}
                  x={gridLeftPad + coin.step * stepCellW}
                  y={gridTopPad - 2}
                  width={stepCellW}
                  height={voices.length * gridRowHeight + 4}
                  fill={coin.isDownbeat ? '#d97706' : 'currentColor'}
                  fillOpacity={coin.isDownbeat ? 0.16 : 0.08}
                />
              ))}

              {/* Step ruler labels */}
              {Array.from({ length: analysis.displaySteps }, (_, s) => {
                const showLabel =
                  analysis.displaySteps <= 20 ||
                  s === 0 ||
                  (s + 1) % (analysis.displaySteps <= 40 ? 4 : 8) === 0;
                if (!showLabel) return null;
                return (
                  <text
                    key={`ruler-${s}`}
                    x={gridLeftPad + (s + 0.5) * stepCellW}
                    y={16}
                    textAnchor="middle"
                    fontSize="10"
                    fill="currentColor"
                    fillOpacity={s === 0 ? 0.95 : 0.6}
                    fontWeight={s === 0 ? '700' : '400'}
                  >
                    {s + 1}
                  </text>
                );
              })}

              {/* Voice rows */}
              {voices.map((voice, vIdx) => {
                const y = gridTopPad + vIdx * gridRowHeight;
                const audible = audibleSet.has(voice.id);
                const pattern = analysis.voicePatterns[voice.id] ?? [];
                const n = pattern.length;
                const stride = analysis.displaySteps / n;
                return (
                  <g key={`row-${voice.id}`} opacity={audible ? 1 : 0.3}>
                    <text
                      x={gridLeftPad - 8}
                      y={y + gridRowHeight * 0.5 + 4}
                      textAnchor="end"
                      fontSize="11"
                      fontWeight="700"
                      fill={voice.color}
                    >
                      {voice.label}
                    </text>
                    {Array.from({ length: analysis.displaySteps }, (_, s) => {
                      const isOnStride = s % stride === 0;
                      const localStep = Math.floor(s / stride);
                      const isHit = isOnStride && pattern[localStep] > 0;
                      const flashing = isHit && activeFlashSet.has(`${voice.id}:${localStep}`);
                      const pad = analysis.displaySteps > 40 ? 0.8 : 2;
                      return (
                        <rect
                          key={`cell-${voice.id}-${s}`}
                          x={gridLeftPad + s * stepCellW + pad}
                          y={y + 4}
                          width={Math.max(1, stepCellW - pad * 2)}
                          height={gridRowHeight - 8}
                          rx={analysis.displaySteps > 40 ? 1 : 4}
                          fill={isHit ? voice.color : 'currentColor'}
                          fillOpacity={flashing ? 1 : isHit ? 0.82 : 0.08}
                          stroke={flashing ? '#d97706' : 'none'}
                          strokeWidth={flashing ? 1.8 : 0}
                          onClick={isHit ? () => auditionVoice(voice) : undefined}
                          style={{ cursor: isHit ? 'pointer' : 'default' }}
                        />
                      );
                    })}
                  </g>
                );
              })}

              {/* Vertical playhead cursor line */}
              <line
                x1={gridLeftPad + playheadPhase * gridPlotW}
                y1={gridTopPad - 6}
                x2={gridLeftPad + playheadPhase * gridPlotW}
                y2={gridTopPad + voices.length * gridRowHeight + 6}
                stroke="currentColor"
                strokeWidth={2}
                strokeOpacity={isPlaying ? 0.9 : 0.3}
              />
            </svg>
          </div>
        )}
      </section>

      {/* Voice Builder */}
      <section className="panel stack">
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
              <IconAdjustments size={20} aria-hidden />
              {ui.voicesHeading}
            </h2>
            <p className="meta" style={{ margin: '0.2rem 0 0' }}>{ui.voicesHint}</p>
          </div>
          <button
            type="button"
            className="btn"
            onClick={handleAddVoice}
            disabled={voices.length >= MAX_VOICES}
          >
            <IconPlus size={18} aria-hidden />
            {ui.addVoiceButton}
          </button>
        </div>

        <div className="stack">
          {voices.map((voice) => {
            const audible = audibleSet.has(voice.id);
            const pattern = analysis.voicePatterns[voice.id] ?? [];
            return (
              <div
                key={voice.id}
                className="panel stack"
                style={{
                  borderInlineStart: `4px solid ${voice.color}`,
                  padding: '0.8rem',
                  opacity: audible ? 1 : 0.68,
                  gap: '0.6rem',
                }}
              >
                <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong dir="ltr" style={{ color: voice.color }}>{voice.label}</strong>
                    <code className="output" dir="ltr" style={{ padding: '0.1rem 0.45rem', fontSize: '0.8rem' }}>
                      {formatVoiceToken(voice)} · {pattern.map((x) => (x ? '●' : '·')).join('')}
                    </code>
                  </div>
                  <div className="row" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn"
                      aria-label={`${ui.auditionAria} ${voice.label}`}
                      onClick={() => auditionVoice(voice)}
                      style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem' }}
                    >
                      <IconVolume size={15} aria-hidden />
                      {ui.auditionButton}
                    </button>
                    <button
                      type="button"
                      className={voice.muted ? 'btn primary' : 'btn'}
                      aria-pressed={voice.muted}
                      aria-label={`${ui.muteAria} ${voice.label}`}
                      onClick={() => updateVoice(voice.id, { muted: !voice.muted })}
                      style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem' }}
                    >
                      {voice.muted && <IconVolumeOff size={15} aria-hidden />}
                      {ui.muteButton}
                    </button>
                    <button
                      type="button"
                      className={voice.solo ? 'btn primary' : 'btn'}
                      aria-pressed={voice.solo}
                      aria-label={`${ui.soloAria} ${voice.label}`}
                      onClick={() => updateVoice(voice.id, { solo: !voice.solo })}
                      style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem' }}
                    >
                      {ui.soloButton}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      aria-label={`${ui.removeVoiceAria} ${voice.label}`}
                      disabled={voices.length <= MIN_VOICES}
                      onClick={() => handleRemoveVoice(voice.id)}
                      style={{ padding: '0.25rem 0.45rem' }}
                    >
                      <IconTrash size={15} aria-hidden />
                    </button>
                  </div>
                </div>

                <div className="pair" style={{ gap: '0.65rem' }}>
                  <label>
                    {ui.voiceModeLabel}
                    <select
                      value={voice.mode}
                      onChange={(e) => {
                        const mode = e.target.value as VoiceMode;
                        updateVoice(voice.id, {
                          mode,
                          beats:
                            mode === 'euclidean'
                              ? Math.min(voice.beats, voice.euclideanSteps)
                              : Math.max(MIN_BEATS, Math.min(MAX_BEATS, voice.beats)),
                        });
                      }}
                    >
                      <option value="regular">{ui.modeRegular}</option>
                      <option value="euclidean">{ui.modeEuclidean}</option>
                    </select>
                  </label>

                  {voice.mode === 'regular' ? (
                    <label>
                      {ui.beatsLabel} ({MIN_BEATS}–{MAX_BEATS})
                      <input
                        type="number"
                        min={MIN_BEATS}
                        max={MAX_BEATS}
                        value={voice.beats}
                        onChange={(e) => updateVoice(voice.id, { beats: Number(e.target.value) })}
                      />
                    </label>
                  ) : (
                    <>
                      <label>
                        {ui.hitsLabel} ({MIN_EUCLIDEAN_HITS}–{voice.euclideanSteps})
                        <input
                          type="number"
                          min={MIN_EUCLIDEAN_HITS}
                          max={voice.euclideanSteps}
                          value={voice.beats}
                          onChange={(e) => updateVoice(voice.id, { beats: Number(e.target.value) })}
                        />
                      </label>
                      <label>
                        {ui.stepsLabel} ({MIN_BEATS}–{MAX_EUCLIDEAN_STEPS})
                        <input
                          type="number"
                          min={MIN_BEATS}
                          max={MAX_EUCLIDEAN_STEPS}
                          value={voice.euclideanSteps}
                          onChange={(e) =>
                            updateVoice(voice.id, { euclideanSteps: Number(e.target.value) })
                          }
                        />
                      </label>
                      <label>
                        {ui.rotationLabel} (0–{Math.max(0, voice.euclideanSteps - 1)})
                        <input
                          type="number"
                          min={0}
                          max={Math.max(0, voice.euclideanSteps - 1)}
                          value={voice.rotation}
                          onChange={(e) => updateVoice(voice.id, { rotation: Number(e.target.value) })}
                        />
                      </label>
                    </>
                  )}

                  <label>
                    {ui.timbreLabel}
                    <select
                      value={voice.timbre}
                      onChange={(e) => updateVoice(voice.id, { timbre: e.target.value as TimbreId })}
                    >
                      {TIMBRE_IDS.map((t) => (
                        <option key={t} value={t}>{ui[TIMBRE_UI_KEY[t]]}</option>
                      ))}
                    </select>
                  </label>

                  <label>
                    {ui.noteLabel}
                    <select
                      value={voice.noteMidi}
                      onChange={(e) => updateVoice(voice.id, { noteMidi: Number(e.target.value) })}
                    >
                      {NOTE_OPTIONS_MIDI.map((m) => (
                        <option key={m} value={m}>
                          {midiToNoteName(m)} ({Math.round(midiToFreq(m))} Hz)
                        </option>
                      ))}
                    </select>
                  </label>

                  <Range
                    label={ui.volumeLabel}
                    value={voice.volume}
                    min={MIN_VOLUME_PCT}
                    max={MAX_VOLUME_PCT}
                    step={1}
                    unit={ui.unitPct}
                    onChange={(val) => updateVoice(voice.id, { volume: val })}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Timing breakdown table */}
      <section className="panel stack">
        <h2 style={{ margin: 0 }}>{ui.tableHeading}</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colVoice}</th>
                <th>{ui.colPattern}</th>
                <th>{ui.colTimbre}</th>
                <th>{ui.colEffectiveBpm}</th>
                <th>{ui.colSpacing}</th>
                <th>{ui.colState}</th>
              </tr>
            </thead>
            <tbody>
              {voices.map((v) => {
                const effBpm = analysis.voiceEffectiveBpm[v.id] ?? 0;
                const spacingMs = analysis.voiceSpacingMs[v.id] ?? 0;
                const stateLabel = v.solo
                  ? ui.stateSolo
                  : v.muted || hasSolo
                    ? ui.stateMuted
                    : ui.stateActive;
                return (
                  <tr key={`tbl-${v.id}`}>
                    <td>
                      <strong dir="ltr" style={{ color: v.color }}>{v.label}</strong>
                    </td>
                    <td dir="ltr">
                      <code className="output">{formatVoiceToken(v)}</code>
                    </td>
                    <td>
                      {ui[TIMBRE_UI_KEY[v.timbre]]} · <span dir="ltr">{midiToNoteName(v.noteMidi)}</span>
                    </td>
                    <td dir="ltr">{fmtFixed(lang, effBpm, 1)} {ui.unitBpm}</td>
                    <td dir="ltr">{fmtFixed(lang, spacingMs, 1)} {ui.unitMs}</td>
                    <td>{stateLabel}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Copy & export */}
      <section className="panel stack">
        <div>
          <h2 style={{ margin: 0 }}>{ui.exportHeading}</h2>
          <p className="meta" style={{ margin: '0.2rem 0 0' }}>{ui.exportHint}</p>
        </div>
        <pre dir="ltr" className="output" style={{ margin: 0, overflowX: 'auto', fontSize: '0.82rem' }}>
          {summaryText}
        </pre>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <Copy text={summaryText} common={common}>
            {ui.copySummaryButton}
          </Copy>
          <Copy text={exportJson} common={common}>
            {ui.copyJsonButton}
          </Copy>
          <Download text={exportJson} name={downloadFilename} type="application/json" common={common} />
        </div>
      </section>
    </div>
  );
}
