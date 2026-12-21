import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconActivity,
  IconAdjustments,
  IconAlertTriangle,
  IconArrowDown,
  IconArrowUp,
  IconCircleCheck,
  IconHeadphones,
  IconLock,
  IconLockOpen,
  IconMusic,
  IconPlayerPlay,
  IconPlayerStop,
  IconShieldCheck,
  IconVolume,
  IconVolumeOff,
  IconWaveSine,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_CONCERT_A4,
  DEFAULT_TOLERANCE_CENTS,
  GAUGE_MAX_CENTS,
  HISTORY_CAPACITY,
  MAX_CONCERT_A4,
  MIN_CONCERT_A4,
  QUICK_CONCERT_PITCHES,
  TOLERANCE_OPTIONS,
  TUNING_PRESETS,
  appendPitchHistory,
  buildTuningSheetSummary,
  computeDemoFrequency,
  detectPitchYin,
  evaluatePitch,
  getTuningPreset,
  midiToFrequency,
  midiToNoteLabel,
  validateConcertPitch,
  type AccidentalMode,
  type PitchEvaluation,
  type PitchHistoryEntry,
  type TuningPresetId,
  type TuningStringDef,
} from './tuner';

type AudioWindow = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

type InputMode = 'demo' | 'live';

type ActiveTone = {
  ctx: AudioContext;
  masterGain: GainNode;
  oscillators: OscillatorNode[];
  timerId: number | null;
};

const GAUGE_W = 560;
const GAUGE_H = 300;
const GAUGE_CX = 280;
const GAUGE_CY = 250;
const GAUGE_R_ARC = 186;
const GAUGE_R_STROBE = 208;
const GAUGE_R_NEEDLE = 166;
const STROBE_SEGMENTS = 21;

const HIST_W = 560;
const HIST_H = 160;
const HIST_PAD_X = 44;
const HIST_PAD_Y = 18;

const DEFAULT_PRESET_ID: TuningPresetId = 'guitar-standard';
const DEFAULT_STRING_NUMBER = 5; // A2 (110 Hz at A4 = 440 Hz)

function replaceToken(template: string, token: string, value: string): string {
  return template.replace(token, value);
}

function getPresetLabel(id: TuningPresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'guitar-standard':
      return ui.presetGuitarStandard;
    case 'guitar-drop-d':
      return ui.presetGuitarDropD;
    case 'guitar-dadgad':
      return ui.presetGuitarDadgad;
    case 'guitar-half-down':
      return ui.presetGuitarHalfDown;
    case 'bass-4':
      return ui.presetBass4;
    case 'ukulele-gcea':
      return ui.presetUkuleleGcea;
    case 'ukulele-baritone':
      return ui.presetUkuleleBaritone;
    case 'violin-gdae':
      return ui.presetViolinGdae;
    case 'viola-cgda':
      return ui.presetViolaCgda;
    case 'cello-cgda':
      return ui.presetCelloCgda;
    case 'mandolin-gdae':
      return ui.presetMandolinGdae;
    case 'chromatic':
    default:
      return ui.presetChromatic;
  }
}

function formatFreq(lang: AppProps['lang'], hz: number, digits = 2): string {
  return formatNumber(lang, hz, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatSignedCents(lang: AppProps['lang'], cents: number): string {
  const abs = formatNumber(lang, Math.abs(cents), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  if (Math.abs(cents) < 0.05) return abs;
  return cents < 0 ? `\u2212${abs}` : `+${abs}`;
}

function formatInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
}

function angleForCents(cents: number): number {
  const clamped = Math.max(-GAUGE_MAX_CENTS, Math.min(GAUGE_MAX_CENTS, cents));
  // Map -50..+50 cents to -75..+75 degrees from straight up (-90 deg in SVG radians)
  return (clamped / GAUGE_MAX_CENTS) * 75;
}

function polarPoint(cx: number, cy: number, radius: number, angleFromTopDeg: number) {
  const rad = ((angleFromTopDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number,
): string {
  const start = polarPoint(cx, cy, radius, startDeg);
  const end = polarPoint(cx, cy, radius, endDeg);
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function directionColor(direction: PitchEvaluation['direction'] | null): string {
  if (direction === 'in-tune') return '#10b981';
  if (direction === 'flat') return '#0284c7';
  if (direction === 'sharp') return '#f59e0b';
  return '#64748b';
}

function createInitialPitch(): PitchEvaluation {
  const preset = getTuningPreset(DEFAULT_PRESET_ID);
  const targetHz = midiToFrequency(45, DEFAULT_CONCERT_A4); // A2 = 110 Hz
  return evaluatePitch({
    freqHz: targetHz,
    a4Hz: DEFAULT_CONCERT_A4,
    accidental: 'sharp',
    preset,
    lockedStringNumber: DEFAULT_STRING_NUMBER,
    toleranceCents: DEFAULT_TOLERANCE_CENTS,
  });
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;

  const [inputMode, setInputMode] = useState<InputMode>('demo');
  const [presetId, setPresetId] = useState<TuningPresetId>(DEFAULT_PRESET_ID);
  const [a4Hz, setA4Hz] = useState<number>(DEFAULT_CONCERT_A4);
  const [accidental, setAccidental] = useState<AccidentalMode>('sharp');
  const [toleranceCents, setToleranceCents] = useState<number>(DEFAULT_TOLERANCE_CENTS);

  const [autoString, setAutoString] = useState<boolean>(true);
  const [selectedStringNumber, setSelectedStringNumber] = useState<number>(DEFAULT_STRING_NUMBER);

  const [demoOffsetCents, setDemoOffsetCents] = useState<number>(0);
  const [isDemoAnimating, setIsDemoAnimating] = useState<boolean>(false);

  const [isMicActive, setIsMicActive] = useState<boolean>(false);
  const [isTonePlaying, setIsTonePlaying] = useState<boolean>(false);
  const [playingMidi, setPlayingMidi] = useState<number | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activePitch, setActivePitch] = useState<PitchEvaluation | null>(() => createInitialPitch());
  const [confidence, setConfidence] = useState<number>(1);
  const [history, setHistory] = useState<PitchHistoryEntry[]>(() => {
    const initial = createInitialPitch();
    return [
      {
        index: 1,
        cents: initial.cents,
        clampedCents: initial.clampedCents,
        frequencyHz: initial.detectedHz,
        noteFull: initial.noteFull,
        inTune: initial.inTune,
      },
    ];
  });

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const demoPhaseRef = useRef<number>(0);
  const lastFrameRef = useRef<number>(0);
  const historySeqRef = useRef<number>(1);
  const smoothedFreqRef = useRef<number | null>(null);
  const toneRef = useRef<ActiveTone | null>(null);

  const liveSettingsRef = useRef({
    presetId,
    a4Hz,
    accidental,
    toleranceCents,
    autoString,
    selectedStringNumber,
    demoOffsetCents,
  });

  useEffect(() => {
    liveSettingsRef.current = {
      presetId,
      a4Hz,
      accidental,
      toleranceCents,
      autoString,
      selectedStringNumber,
      demoOffsetCents,
    };
  }, [a4Hz, accidental, autoString, demoOffsetCents, presetId, selectedStringNumber, toleranceCents]);

  const preset = useMemo(() => getTuningPreset(presetId), [presetId]);

  const targetMidiForDemo = useMemo(() => {
    if (preset.strings.length === 0) return 69; // A4 for chromatic demo
    const found = preset.strings.find((s) => s.stringNumber === selectedStringNumber);
    return found ? found.midi : preset.strings[0].midi;
  }, [preset, selectedStringNumber]);

  const stopRaf = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const stopReferenceTone = useCallback(() => {
    const active = toneRef.current;
    toneRef.current = null;
    if (active) {
      if (active.timerId !== null) {
        window.clearTimeout(active.timerId);
      }
      try {
        const now = active.ctx.currentTime;
        active.masterGain.gain.cancelScheduledValues(now);
        active.masterGain.gain.setValueAtTime(Math.max(0.0001, active.masterGain.gain.value), now);
        active.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      } catch {
        // ignore audio scheduling error
      }
      for (const osc of active.oscillators) {
        try {
          osc.stop(active.ctx.currentTime + 0.08);
        } catch {
          // already stopped
        }
      }
      const ctxToClose = active.ctx;
      window.setTimeout(() => {
        if (ctxToClose.state !== 'closed') {
          void ctxToClose.close().catch(() => {
            // ignore close error
          });
        }
      }, 120);
    }
    setIsTonePlaying(false);
    setPlayingMidi(null);
  }, []);

  const teardownMic = useCallback(() => {
    stopRaf();
    smoothedFreqRef.current = null;
    if (micSourceRef.current) {
      try {
        micSourceRef.current.disconnect();
      } catch {
        // already disconnected
      }
      micSourceRef.current = null;
    }
    if (micAnalyserRef.current) {
      try {
        micAnalyserRef.current.disconnect();
      } catch {
        // already disconnected
      }
      micAnalyserRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      mediaStreamRef.current = null;
    }
    if (micCtxRef.current) {
      const ctx = micCtxRef.current;
      micCtxRef.current = null;
      if (ctx.state !== 'closed') {
        void ctx.close().catch(() => {
          // ignore close error
        });
      }
    }
  }, [stopRaf]);

  useEffect(() => {
    return () => {
      teardownMic();
      stopReferenceTone();
    };
  }, [stopReferenceTone, teardownMic]);

  const applyDemoEvaluation = useCallback(
    (midi: number, offsetCents: number, phaseSec: number, animate: boolean, pushHistory: boolean) => {
      const cfg = liveSettingsRef.current;
      const activePreset = getTuningPreset(cfg.presetId);
      const targetHz = midiToFrequency(midi, cfg.a4Hz);
      const freqHz = computeDemoFrequency(targetHz, offsetCents, phaseSec, animate);
      const matched = activePreset.strings.find((s) => s.midi === midi);
      const evaluated = evaluatePitch({
        freqHz,
        a4Hz: cfg.a4Hz,
        accidental: cfg.accidental,
        preset: activePreset,
        lockedStringNumber:
          activePreset.strings.length > 0 && !cfg.autoString
            ? cfg.selectedStringNumber
            : matched
              ? matched.stringNumber
              : null,
        toleranceCents: cfg.toleranceCents,
      });
      setActivePitch(evaluated);
      setConfidence(0.99);
      if (pushHistory) {
        const nextIdx = historySeqRef.current + 1;
        historySeqRef.current = nextIdx;
        setHistory((prev) =>
          appendPitchHistory(
            prev,
            {
              index: nextIdx,
              cents: evaluated.cents,
              clampedCents: evaluated.clampedCents,
              frequencyHz: evaluated.detectedHz,
              noteFull: evaluated.noteFull,
              inTune: evaluated.inTune,
            },
            HISTORY_CAPACITY,
          ),
        );
      }
    },
    [],
  );

  // Sync static demo readout whenever settings change while in paused demo mode
  useEffect(() => {
    if (inputMode === 'demo' && !isDemoAnimating) {
      applyDemoEvaluation(targetMidiForDemo, demoOffsetCents, 0, false, false);
    }
  }, [
    a4Hz,
    accidental,
    applyDemoEvaluation,
    autoString,
    demoOffsetCents,
    inputMode,
    isDemoAnimating,
    presetId,
    selectedStringNumber,
    targetMidiForDemo,
    toleranceCents,
  ]);

  const playReferenceTone = useCallback(
    (midi: number, sustain: boolean) => {
      stopReferenceTone();
      if (typeof window === 'undefined') return;
      const audioWin = window as AudioWindow;
      const AudioCtx = audioWin.AudioContext || audioWin.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        const ctx = new AudioCtx();
        const freq = midiToFrequency(midi, liveSettingsRef.current.a4Hz);
        if (freq <= 0) {
          void ctx.close().catch(() => {});
          return;
        }

        const now = ctx.currentTime;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(Math.min(4800, freq * 7), now);
        filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 2.2), now + (sustain ? 1.8 : 1.6));
        filter.Q.setValueAtTime(1.1, now);

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.0001, now);
        masterGain.gain.linearRampToValueAtTime(0.24, now + 0.015);
        if (!sustain) {
          masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
        } else {
          masterGain.gain.linearRampToValueAtTime(0.14, now + 0.35);
        }

        filter.connect(masterGain);
        masterGain.connect(ctx.destination);

        const partials: { ratio: number; type: OscillatorType; gain: number }[] = [
          { ratio: 1, type: 'triangle', gain: 0.72 },
          { ratio: 2, type: 'sine', gain: 0.2 },
          { ratio: 3, type: 'sine', gain: 0.08 },
        ];

        const oscillators: OscillatorNode[] = [];
        for (const p of partials) {
          const osc = ctx.createOscillator();
          const oscGain = ctx.createGain();
          osc.type = p.type;
          osc.frequency.setValueAtTime(freq * p.ratio, now);
          oscGain.gain.setValueAtTime(p.gain, now);
          osc.connect(oscGain);
          oscGain.connect(filter);
          osc.start(now);
          if (!sustain) {
            osc.stop(now + 2.28);
          }
          oscillators.push(osc);
        }

        const timerId = sustain
          ? null
          : window.setTimeout(() => {
              if (toneRef.current?.ctx === ctx) {
                stopReferenceTone();
              }
            }, 2350);

        toneRef.current = {
          ctx,
          masterGain,
          oscillators,
          timerId,
        };
        setIsTonePlaying(true);
        setPlayingMidi(midi);
      } catch {
        // silently ignore Web Audio errors on restricted devices
      }
    },
    [stopReferenceTone],
  );

  const stopDemoLoop = useCallback(() => {
    stopRaf();
    setIsDemoAnimating(false);
  }, [stopRaf]);

  const startDemoLoop = useCallback(() => {
    teardownMic();
    setErrorMsg(null);
    setIsMicActive(false);
    setInputMode('demo');
    setIsDemoAnimating(true);
    lastFrameRef.current = 0;

    const tick = (nowMs: number) => {
      if (nowMs - lastFrameRef.current >= 90) {
        lastFrameRef.current = nowMs;
        demoPhaseRef.current += 0.09;
        const cfg = liveSettingsRef.current;
        const activePreset = getTuningPreset(cfg.presetId);
        const found = activePreset.strings.find((s) => s.stringNumber === cfg.selectedStringNumber);
        const midi = activePreset.strings.length === 0 ? 69 : found ? found.midi : activePreset.strings[0].midi;
        applyDemoEvaluation(midi, cfg.demoOffsetCents, demoPhaseRef.current, true, true);
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [applyDemoEvaluation, teardownMic]);

  const startLiveMic = useCallback(async () => {
    stopDemoLoop();
    teardownMic();
    setErrorMsg(null);
    setInputMode('live');

    if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setErrorMsg(ui.errorMicUnsupported);
      return;
    }

    const audioWin = window as AudioWindow;
    const AudioCtx = audioWin.AudioContext || audioWin.webkitAudioContext;
    if (!AudioCtx) {
      setErrorMsg(ui.errorMicUnsupported);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: false,
      });

      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      analyser.smoothingTimeConstant = 0;
      source.connect(analyser);

      mediaStreamRef.current = stream;
      micCtxRef.current = ctx;
      micSourceRef.current = source;
      micAnalyserRef.current = analyser;

      setIsMicActive(true);
      setActivePitch(null);
      setConfidence(0);
      setHistory([]);
      historySeqRef.current = 0;
      lastFrameRef.current = 0;
      smoothedFreqRef.current = null;

      const timeBuffer = new Float32Array(analyser.fftSize);

      const tick = (nowMs: number) => {
        const activeAnalyser = micAnalyserRef.current;
        const activeCtx = micCtxRef.current;
        if (!activeAnalyser || !activeCtx) return;

        if (nowMs - lastFrameRef.current >= 65) {
          lastFrameRef.current = nowMs;
          activeAnalyser.getFloatTimeDomainData(timeBuffer);
          const result = detectPitchYin(timeBuffer, activeCtx.sampleRate);

          if (result.detected) {
            const prev = smoothedFreqRef.current;
            // Reset smoothing on big jumps (> ~60 cents) so string switches feel instant
            const ratio = prev !== null && prev > 0 ? Math.abs(Math.log2(result.frequencyHz / prev)) : 1;
            const smoothed =
              prev !== null && ratio < 0.035
                ? prev * 0.65 + result.frequencyHz * 0.35
                : result.frequencyHz;
            smoothedFreqRef.current = smoothed;

            const cfg = liveSettingsRef.current;
            const activePreset = getTuningPreset(cfg.presetId);
            const evaluated = evaluatePitch({
              freqHz: smoothed,
              a4Hz: cfg.a4Hz,
              accidental: cfg.accidental,
              preset: activePreset,
              lockedStringNumber:
                activePreset.strings.length > 0 && !cfg.autoString
                  ? cfg.selectedStringNumber
                  : null,
              toleranceCents: cfg.toleranceCents,
            });

            setActivePitch(evaluated);
            setConfidence(result.confidence);

            const nextIdx = historySeqRef.current + 1;
            historySeqRef.current = nextIdx;
            setHistory((prevHist) =>
              appendPitchHistory(
                prevHist,
                {
                  index: nextIdx,
                  cents: evaluated.cents,
                  clampedCents: evaluated.clampedCents,
                  frequencyHz: evaluated.detectedHz,
                  noteFull: evaluated.noteFull,
                  inTune: evaluated.inTune,
                },
                HISTORY_CAPACITY,
              ),
            );
          } else {
            setConfidence(0);
          }
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    } catch (err) {
      teardownMic();
      setIsMicActive(false);
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'NotFoundError' || name === 'PermissionDeniedError') {
        setErrorMsg(ui.errorMicDenied);
      } else {
        setErrorMsg(ui.errorMicFailed);
      }
    }
  }, [stopDemoLoop, teardownMic, ui.errorMicDenied, ui.errorMicFailed, ui.errorMicUnsupported]);

  const handleStopMic = () => {
    teardownMic();
    setIsMicActive(false);
  };

  const handleModeChange = (next: InputMode) => {
    if (next === inputMode) return;
    setErrorMsg(null);
    if (next === 'demo') {
      teardownMic();
      setIsMicActive(false);
      setInputMode('demo');
      applyDemoEvaluation(targetMidiForDemo, demoOffsetCents, 0, false, false);
    } else {
      stopDemoLoop();
      stopReferenceTone();
      setInputMode('live');
      setActivePitch(null);
      setConfidence(0);
    }
  };

  const handlePresetChange = (nextId: TuningPresetId) => {
    stopReferenceTone();
    setPresetId(nextId);
    setErrorMsg(null);
    const nextPreset = getTuningPreset(nextId);
    if (nextPreset.strings.length > 0) {
      // Pick middle/low string as default
      const fallback =
        nextPreset.strings.find((s) => s.stringNumber === 5) ??
        nextPreset.strings[0];
      setSelectedStringNumber(fallback.stringNumber);
    }
  };

  const handleA4Change = (value: number) => {
    const check = validateConcertPitch(value);
    if (!check.ok) {
      setErrorMsg(ui.errorConcertPitch);
      return;
    }
    setErrorMsg(null);
    setA4Hz(check.a4Hz);
  };

  const handleStringClick = (str: TuningStringDef) => {
    setSelectedStringNumber(str.stringNumber);
    playReferenceTone(str.midi, false);
    if (inputMode === 'demo' && !isDemoAnimating) {
      applyDemoEvaluation(str.midi, demoOffsetCents, 0, false, true);
    }
  };

  const handleToggleSustainTone = () => {
    if (isTonePlaying) {
      stopReferenceTone();
    } else {
      playReferenceTone(targetMidiForDemo, true);
    }
  };

  const activeStringNumber =
    activePitch?.matchedStringNumber ?? (preset.strings.length > 0 ? selectedStringNumber : null);

  const summaryText = useMemo(
    () =>
      buildTuningSheetSummary(
        {
          title: ui.sheetTitle,
          instrument: ui.sheetInstrument,
          instrumentName: getPresetLabel(presetId, ui),
          concertPitch: ui.sheetConcertPitch,
          tolerance: ui.sheetTolerance,
          stringPrefix: ui.sheetString,
          chromaticNote: ui.sheetChromaticNote,
          lastReading: ui.sheetLastReading,
          hzUnit: ui.unitHz,
        },
        {
          preset,
          a4Hz,
          accidental,
          toleranceCents,
          activePitch,
        },
      ),
    [a4Hz, accidental, activePitch, preset, presetId, toleranceCents, ui],
  );

  // Strobe gauge math
  const needleCents = activePitch ? activePitch.clampedCents : 0;
  const needleDeg = angleForCents(needleCents);
  const needleTip = polarPoint(GAUGE_CX, GAUGE_CY, GAUGE_R_NEEDLE, needleDeg);
  const tolAngle = (toleranceCents / GAUGE_MAX_CENTS) * 75;
  const accentColor = directionColor(activePitch ? activePitch.direction : null);

  const directionText = !activePitch
    ? ui.dirWaiting
    : activePitch.direction === 'in-tune'
      ? ui.dirInTune
      : activePitch.direction === 'flat'
        ? ui.dirFlat
        : ui.dirSharp;

  const statusText = isMicActive
    ? activePitch
      ? ui.statusListening
      : ui.statusSilence
    : inputMode === 'demo'
      ? isDemoAnimating
        ? ui.statusDemoActive
        : ui.statusDemoPaused
      : ui.statusStandby;

  // Headstock string groups
  const leftStrings: TuningStringDef[] = preset.strings
    .filter((s) => s.side === 'left')
    .sort((a, b) => a.slot - b.slot);
  const rightStrings: TuningStringDef[] = preset.strings
    .filter((s) => s.side === 'right')
    .sort((a, b) => a.slot - b.slot);

  // History chart SVG path
  const histInnerW = HIST_W - HIST_PAD_X * 2;
  const histInnerH = HIST_H - HIST_PAD_Y * 2;
  const yForCents = (c: number) => {
    const clamped = Math.max(-GAUGE_MAX_CENTS, Math.min(GAUGE_MAX_CENTS, c));
    return HIST_PAD_Y + ((GAUGE_MAX_CENTS - clamped) / (GAUGE_MAX_CENTS * 2)) * histInnerH;
  };
  const tolBandTop = yForCents(toleranceCents);
  const tolBandH = Math.max(2, yForCents(-toleranceCents) - tolBandTop);
  const historyPoints = history
    .map((entry, idx) => {
      const denom = Math.max(1, history.length - 1);
      const x = HIST_PAD_X + (history.length === 1 ? histInnerW / 2 : (idx / denom) * histInnerW);
      const y = yForCents(entry.clampedCents);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const renderPegButton = (str: TuningStringDef) => {
    const label = midiToNoteLabel(str.midi, accidental);
    const hz = midiToFrequency(str.midi, a4Hz);
    const isTarget = activeStringNumber === str.stringNumber;
    const isPlayingThis = isTonePlaying && playingMidi === str.midi;
    const inTuneThis = Boolean(isTarget && activePitch?.inTune);

    return (
      <button
        key={str.stringNumber}
        type="button"
        className={`btn${inTuneThis || isTarget ? ' primary' : ''}`}
        onClick={() => handleStringClick(str)}
        aria-pressed={isTarget}
        style={{
          justifyContent: 'space-between',
          width: '100%',
          minHeight: '48px',
          paddingInline: '0.75rem',
          gap: '0.5rem',
          borderColor: inTuneThis ? '#10b981' : isPlayingThis ? '#0284c7' : undefined,
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{label.full}</strong>
          <span style={{ opacity: 0.78, fontSize: '0.8em' }}>
            {replaceToken(ui.stringNumberFmt, '{n}', formatInt(lang, str.stringNumber))}
          </span>
        </span>
        <span
          dir="ltr"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem',
            fontSize: '0.82em',
            fontVariantNumeric: 'tabular-nums',
            opacity: 0.9,
          }}
        >
          {formatFreq(lang, hz, 1)} {ui.unitHz}
          {isPlayingThis ? <IconVolume size={15} aria-hidden /> : null}
        </span>
      </button>
    );
  };

  return (
    <div className="stack" dir={dir}>
      {/* Privacy banner */}
      <div
        className="panel"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.65rem',
          padding: '0.75rem 1rem',
        }}
      >
        <IconShieldCheck size={20} color="#10b981" aria-hidden style={{ flexShrink: 0 }} />
        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyBanner}
        </p>
      </div>

      {/* Primary KPI stats */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div className="stat">
          <span>{ui.statNoteLabel}</span>
          <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', color: accentColor }}>
            {activePitch ? activePitch.targetFull : ui.noValue}
          </strong>
          <small>
            {activeStringNumber !== null
              ? replaceToken(ui.statStringTag, '{n}', formatInt(lang, activeStringNumber))
              : ui.statChromaticTag}
          </small>
        </div>

        <div className="stat">
          <span>{ui.statDetectedHz}</span>
          <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {activePitch ? `${formatFreq(lang, activePitch.detectedHz, 2)} ${ui.unitHz}` : ui.noValue}
          </strong>
          <small>{statusText}</small>
        </div>

        <div className="stat">
          <span>{ui.statTargetHz}</span>
          <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {activePitch ? `${formatFreq(lang, activePitch.targetHz, 2)} ${ui.unitHz}` : ui.noValue}
          </strong>
          <small dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
            A4 = {formatFreq(lang, a4Hz, 1)} {ui.unitHz}
          </small>
        </div>

        <div className="stat">
          <span>{ui.statCentsLabel}</span>
          <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', color: accentColor }}>
            {activePitch ? `${formatSignedCents(lang, activePitch.cents)}${ui.unitCents}` : ui.noValue}
          </strong>
          <small>
            {ui.confidenceLabel}:{' '}
            {replaceToken(
              ui.confidenceValue,
              '{pct}',
              formatPercent(lang, activePitch ? confidence : 0),
            )}
          </small>
        </div>
      </div>

      {/* Main split workspace: Gauge + Controls */}
      <div className="split" style={{ alignItems: 'start' }}>
        {/* Left / primary column: Gauge & History */}
        <div className="stack" style={{ minWidth: 0 }}>
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconActivity size={19} aria-hidden />
                <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.gaugeHeading}</h2>
              </div>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  color: accentColor,
                }}
              >
                {activePitch?.direction === 'in-tune' && <IconCircleCheck size={17} aria-hidden />}
                {activePitch?.direction === 'flat' && <IconArrowUp size={17} aria-hidden />}
                {activePitch?.direction === 'sharp' && <IconArrowDown size={17} aria-hidden />}
                {directionText}
              </span>
            </div>

            <p className="meta" style={{ margin: 0 }}>
              {replaceToken(ui.gaugeSubtext, '{tol}', formatInt(lang, toleranceCents))}
            </p>

            <div style={{ width: '100%', overflow: 'hidden' }}>
              <svg
                role="img"
                aria-label={ui.gaugeAria}
                viewBox={`0 0 ${GAUGE_W} ${GAUGE_H}`}
                style={{ width: '100%', maxWidth: '560px', height: 'auto', display: 'block', margin: '0 auto' }}
              >
                {/* Strobe outer blocks */}
                {Array.from({ length: STROBE_SEGMENTS }, (_, idx) => {
                  const frac = idx / (STROBE_SEGMENTS - 1);
                  const segCents = -GAUGE_MAX_CENTS + frac * GAUGE_MAX_CENTS * 2;
                  const segDeg = angleForCents(segCents);
                  const p1 = polarPoint(GAUGE_CX, GAUGE_CY, GAUGE_R_STROBE - 6, segDeg);
                  const p2 = polarPoint(GAUGE_CX, GAUGE_CY, GAUGE_R_STROBE + 9, segDeg);
                  const distFromNeedle = Math.abs(segCents - needleCents);
                  const isNearNeedle = Boolean(activePitch) && distFromNeedle <= 8;
                  const isCenterZone = Math.abs(segCents) <= toleranceCents;

                  let stroke = 'rgba(148, 163, 184, 0.35)';
                  let sw = 4;
                  if (isNearNeedle) {
                    stroke = accentColor;
                    sw = 7;
                  } else if (isCenterZone) {
                    stroke = 'rgba(16, 185, 129, 0.45)';
                    sw = 5;
                  }

                  return (
                    <line
                      key={idx}
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={stroke}
                      strokeWidth={sw}
                      strokeLinecap="round"
                    />
                  );
                })}

                {/* Background semicircle track */}
                <path
                  d={describeArc(GAUGE_CX, GAUGE_CY, GAUGE_R_ARC, -75, 75)}
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.25)"
                  strokeWidth={14}
                  strokeLinecap="round"
                />

                {/* Flat zone arc */}
                <path
                  d={describeArc(GAUGE_CX, GAUGE_CY, GAUGE_R_ARC, -75, -tolAngle)}
                  fill="none"
                  stroke="rgba(2, 132, 199, 0.38)"
                  strokeWidth={10}
                />

                {/* Sharp zone arc */}
                <path
                  d={describeArc(GAUGE_CX, GAUGE_CY, GAUGE_R_ARC, tolAngle, 75)}
                  fill="none"
                  stroke="rgba(245, 158, 11, 0.38)"
                  strokeWidth={10}
                />

                {/* In-tune emerald center band */}
                <path
                  d={describeArc(GAUGE_CX, GAUGE_CY, GAUGE_R_ARC, -tolAngle, tolAngle)}
                  fill="none"
                  stroke={activePitch?.inTune ? '#10b981' : 'rgba(16, 185, 129, 0.65)'}
                  strokeWidth={activePitch?.inTune ? 16 : 12}
                  strokeLinecap="round"
                />

                {/* Major tick labels */}
                {([-50, -25, 0, 25, 50] as const).map((tick) => {
                  const deg = angleForCents(tick);
                  const pt = polarPoint(GAUGE_CX, GAUGE_CY, GAUGE_R_ARC - 30, deg);
                  const txt =
                    tick === 0
                      ? '0'
                      : tick < 0
                        ? `\u2212${Math.abs(tick)}`
                        : `+${tick}`;
                  return (
                    <text
                      key={tick}
                      x={pt.x}
                      y={pt.y}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill={tick === 0 ? '#10b981' : 'currentColor'}
                      opacity={tick === 0 ? 1 : 0.72}
                      fontSize="13"
                      fontWeight={tick === 0 ? 700 : 500}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {txt}
                    </text>
                  );
                })}

                {/* Flat / Sharp labels */}
                <text
                  x={64}
                  y={GAUGE_CY + 24}
                  textAnchor="start"
                  fill="#0284c7"
                  fontSize="14"
                  fontWeight={600}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {`\u266d ${ui.gaugeFlatLabel}`}
                </text>
                <text
                  x={GAUGE_W - 64}
                  y={GAUGE_CY + 24}
                  textAnchor="end"
                  fill="#f59e0b"
                  fontSize="14"
                  fontWeight={600}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {`${ui.gaugeSharpLabel} \u266f`}
                </text>

                {/* Active needle glow when in tune */}
                {activePitch?.inTune && (
                  <circle
                    cx={GAUGE_CX}
                    cy={GAUGE_CY - 82}
                    r={58}
                    fill="rgba(16, 185, 129, 0.14)"
                  />
                )}

                {/* Needle */}
                <line
                  x1={GAUGE_CX}
                  y1={GAUGE_CY}
                  x2={needleTip.x}
                  y2={needleTip.y}
                  stroke={activePitch ? accentColor : 'rgba(148, 163, 184, 0.5)'}
                  strokeWidth={activePitch ? 4 : 3}
                  strokeLinecap="round"
                />

                {/* Pivot cap */}
                <circle cx={GAUGE_CX} cy={GAUGE_CY} r={10} fill={accentColor} />
                <circle cx={GAUGE_CX} cy={GAUGE_CY} r={4} fill="#ffffff" />

                {/* Big center note & Hz */}
                <text
                  x={GAUGE_CX}
                  y={GAUGE_CY - 86}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={activePitch ? accentColor : 'currentColor'}
                  fontSize="64"
                  fontWeight={800}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {activePitch ? activePitch.targetLetter : ui.noValue}
                  {activePitch && (
                    <tspan fontSize="28" dy="14">
                      {activePitch.targetOctave}
                    </tspan>
                  )}
                </text>

                <text
                  x={GAUGE_CX}
                  y={GAUGE_CY - 34}
                  textAnchor="middle"
                  fill="currentColor"
                  opacity={0.85}
                  fontSize="16"
                  fontWeight={600}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {activePitch
                    ? `${formatFreq(lang, activePitch.detectedHz, 2)} ${ui.unitHz}  (${formatSignedCents(lang, activePitch.cents)}${ui.unitCents})`
                    : ui.noValue}
                </text>
              </svg>
            </div>
          </section>

          {/* Pitch Deviation History */}
          <section className="panel stack">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconWaveSine size={19} aria-hidden />
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.historyHeading}</h2>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.historySubtext}
            </p>
            {history.length === 0 ? (
              <p className="meta" style={{ margin: 0, fontStyle: 'italic' }}>
                {ui.historyEmpty}
              </p>
            ) : (
              <div style={{ width: '100%', overflow: 'hidden' }}>
                <svg
                  role="img"
                  aria-label={ui.historyAria}
                  viewBox={`0 0 ${HIST_W} ${HIST_H}`}
                  style={{ width: '100%', height: 'auto', display: 'block' }}
                >
                  {/* In-tune tolerance shaded band */}
                  <rect
                    x={HIST_PAD_X}
                    y={tolBandTop}
                    width={histInnerW}
                    height={tolBandH}
                    fill="rgba(16, 185, 129, 0.16)"
                  />

                  {/* Gridlines */}
                  {([-50, -25, 0, 25, 50] as const).map((level) => {
                    const y = yForCents(level);
                    return (
                      <g key={level}>
                        <line
                          x1={HIST_PAD_X}
                          y1={y}
                          x2={HIST_W - HIST_PAD_X}
                          y2={y}
                          stroke={level === 0 ? '#10b981' : 'rgba(148, 163, 184, 0.28)'}
                          strokeWidth={level === 0 ? 1.5 : 1}
                          strokeDasharray={level === 0 ? undefined : '4 4'}
                        />
                        <text
                          x={HIST_PAD_X - 8}
                          y={y}
                          textAnchor="end"
                          dominantBaseline="middle"
                          fill="currentColor"
                          opacity={0.7}
                          fontSize="11"
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {level > 0 ? `+${level}` : level < 0 ? `\u2212${Math.abs(level)}` : '0'}
                        </text>
                      </g>
                    );
                  })}

                  {/* History line */}
                  {history.length > 1 && (
                    <polyline
                      points={historyPoints}
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth={2.5}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Latest dot */}
                  {history.length > 0 && (() => {
                    const last = history[history.length - 1];
                    const x =
                      HIST_PAD_X + (history.length === 1 ? histInnerW / 2 : histInnerW);
                    const y = yForCents(last.clampedCents);
                    return (
                      <circle
                        cx={x}
                        cy={y}
                        r={4.5}
                        fill={last.inTune ? '#10b981' : '#0284c7'}
                        stroke="#ffffff"
                        strokeWidth={1.5}
                      />
                    );
                  })()}
                </svg>
              </div>
            )}
          </section>
        </div>

        {/* Right / secondary column: Controls & Headstock */}
        <div className="stack" style={{ minWidth: 0 }}>
          {/* Mode & Playback */}
          <section className="panel stack">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconHeadphones size={19} aria-hidden />
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.modeHeading}</h2>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn${inputMode === 'demo' ? ' primary' : ''}`}
                aria-pressed={inputMode === 'demo'}
                onClick={() => handleModeChange('demo')}
              >
                <IconMusic size={17} aria-hidden />
                {ui.modeDemo}
              </button>
              <button
                type="button"
                className={`btn${inputMode === 'live' ? ' primary' : ''}`}
                aria-pressed={inputMode === 'live'}
                onClick={() => handleModeChange('live')}
              >
                <IconActivity size={17} aria-hidden />
                {ui.modeLive}
              </button>
            </div>

            {inputMode === 'live' ? (
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                {!isMicActive ? (
                  <button type="button" className="btn primary" onClick={() => void startLiveMic()}>
                    <IconPlayerPlay size={18} aria-hidden />
                    {ui.startMic}
                  </button>
                ) : (
                  <button type="button" className="btn" onClick={handleStopMic}>
                    <IconPlayerStop size={18} aria-hidden />
                    {ui.stopMic}
                  </button>
                )}
              </div>
            ) : (
              <div className="stack">
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`btn${isTonePlaying ? '' : ' primary'}`}
                    onClick={handleToggleSustainTone}
                  >
                    {isTonePlaying ? <IconVolumeOff size={18} aria-hidden /> : <IconVolume size={18} aria-hidden />}
                    {isTonePlaying ? ui.stopTone : ui.playTone}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => (isDemoAnimating ? stopDemoLoop() : startDemoLoop())}
                  >
                    {isDemoAnimating ? <IconPlayerStop size={18} aria-hidden /> : <IconPlayerPlay size={18} aria-hidden />}
                    {isDemoAnimating ? ui.stopDemo : ui.playDemo}
                  </button>
                </div>

                <div className="stack" style={{ gap: '0.4rem' }}>
                  <span className="meta" style={{ margin: 0, fontWeight: 600 }}>
                    {ui.demoControlsHeading}
                  </span>
                  <Range
                    label={ui.demoOffsetLabel}
                    value={demoOffsetCents}
                    min={-45}
                    max={45}
                    step={1}
                    unit={ui.unitCents}
                    onChange={setDemoOffsetCents}
                  />
                  <div className="actions" style={{ flexWrap: 'wrap' }}>
                    <button type="button" className="btn" onClick={() => setDemoOffsetCents(-15)}>
                      {ui.demoFlatBtn}
                    </button>
                    <button type="button" className="btn" onClick={() => setDemoOffsetCents(0)}>
                      {ui.demoCenterBtn}
                    </button>
                    <button type="button" className="btn" onClick={() => setDemoOffsetCents(15)}>
                      {ui.demoSharpBtn}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  color: '#dc2626',
                  fontSize: '0.9rem',
                  fontWeight: 500,
                }}
              >
                <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0 }} />
                <span>{errorMsg}</span>
              </div>
            )}
          </section>

          {/* Interactive Headstock & Preset Selector */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.headstockHeading}</h2>
              {preset.strings.length > 0 && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                  <span className="meta" style={{ margin: 0, fontSize: '0.82rem' }}>
                    {ui.stringDetectLabel}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setAutoString((prev) => !prev)}
                    aria-pressed={!autoString}
                    style={{ fontSize: '0.85rem', padding: '0.35rem 0.65rem' }}
                  >
                    {autoString ? <IconLockOpen size={16} aria-hidden /> : <IconLock size={16} aria-hidden />}
                    {autoString ? ui.modeAuto : ui.modeLocked}
                  </button>
                </div>
              )}
            </div>

            <label className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta" style={{ margin: 0 }}>
                {ui.presetLabel}
              </span>
              <select
                value={presetId}
                onChange={(e) => handlePresetChange(e.target.value as TuningPresetId)}
                aria-label={ui.presetLabel}
              >
                {TUNING_PRESETS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {getPresetLabel(item.id, ui)}
                  </option>
                ))}
              </select>
            </label>

            {preset.strings.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.chromaticHint}
              </p>
            ) : (
              <div className="stack" style={{ gap: '0.5rem' }}>
                <p className="meta" style={{ margin: 0 }}>
                  {ui.headstockHint}
                </p>

                {preset.layout === '4-inline' ? (
                  <div className="stack" style={{ gap: '0.45rem' }}>
                    {leftStrings.map((str) => renderPegButton(str))}
                  </div>
                ) : (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                      gap: '0.5rem',
                    }}
                  >
                    <div className="stack" style={{ gap: '0.45rem' }}>
                      {leftStrings.map((str) => renderPegButton(str))}
                    </div>
                    <div className="stack" style={{ gap: '0.45rem' }}>
                      {rightStrings.map((str) => renderPegButton(str))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Concert Pitch & Display Settings */}
          <section className="panel stack">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAdjustments size={19} aria-hidden />
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.settingsHeading}</h2>
            </div>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <Range
                label={ui.a4Label}
                value={a4Hz}
                min={MIN_CONCERT_A4}
                max={MAX_CONCERT_A4}
                step={1}
                unit={` ${ui.unitHz}`}
                onChange={handleA4Change}
              />
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                {QUICK_CONCERT_PITCHES.map((hz) => (
                  <button
                    key={hz}
                    type="button"
                    className={`btn${Math.abs(a4Hz - hz) < 0.05 ? ' primary' : ''}`}
                    onClick={() => handleA4Change(hz)}
                    dir="ltr"
                  >
                    {hz} {ui.unitHz}
                  </button>
                ))}
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {ui.a4Hint}
              </p>
            </div>

            <div className="pair" style={{ alignItems: 'end', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div className="stack" style={{ gap: '0.3rem', flex: 1, minWidth: '140px' }}>
                <span className="meta" style={{ margin: 0 }}>
                  {ui.accidentalLabel}
                </span>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`btn${accidental === 'sharp' ? ' primary' : ''}`}
                    aria-pressed={accidental === 'sharp'}
                    onClick={() => setAccidental('sharp')}
                  >
                    {ui.accidentalSharp}
                  </button>
                  <button
                    type="button"
                    className={`btn${accidental === 'flat' ? ' primary' : ''}`}
                    aria-pressed={accidental === 'flat'}
                    onClick={() => setAccidental('flat')}
                  >
                    {ui.accidentalFlat}
                  </button>
                </div>
              </div>

              <div className="stack" style={{ gap: '0.3rem', flex: 1, minWidth: '160px' }}>
                <span className="meta" style={{ margin: 0 }}>
                  {ui.toleranceLabel}
                </span>
                <select
                  value={toleranceCents}
                  onChange={(e) => setToleranceCents(Number(e.target.value))}
                  aria-label={ui.toleranceLabel}
                >
                  {TOLERANCE_OPTIONS.map((tol) => (
                    <option key={tol} value={tol}>
                      {tol === 2 ? ui.tolTight : tol === 5 ? ui.tolStandard : ui.tolRelaxed}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <Copy text={summaryText} common={common}>
                {ui.copySummary}
              </Copy>
            </div>
          </section>
        </div>
      </div>

      {/* Reference string frequency table */}
      {preset.strings.length > 0 && (
        <section className="panel stack">
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.tableHeading}</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colString}</th>
                  <th>{ui.colNote}</th>
                  <th>{ui.colTargetHz}</th>
                  <th>{ui.colMidi}</th>
                  <th>{ui.colAction}</th>
                </tr>
              </thead>
              <tbody>
                {preset.strings.map((str) => {
                  const note = midiToNoteLabel(str.midi, accidental);
                  const hz = midiToFrequency(str.midi, a4Hz);
                  return (
                    <tr key={str.stringNumber}>
                      <td>
                        {replaceToken(ui.stringNumberFmt, '{n}', formatInt(lang, str.stringNumber))}
                      </td>
                      <td dir="ltr">
                        <strong>{note.full}</strong>
                      </td>
                      <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatFreq(lang, hz, 2)} {ui.unitHz}
                      </td>
                      <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {str.midi}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn"
                          style={{ padding: '0.25rem 0.65rem', fontSize: '0.85rem' }}
                          onClick={() => handleStringClick(str)}
                        >
                          <IconVolume size={14} aria-hidden />
                          {ui.playShort}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
