import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  IconAdjustments,
  IconCheck,
  IconClock,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerTrackNext,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconVolume,
  IconVolumeOff,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  MAX_COOLDOWN_SEC,
  MAX_CYCLES,
  MAX_CYCLE_REST_SEC,
  MAX_PREP_SEC,
  MAX_ROUNDS,
  MAX_REST_SEC,
  MAX_WORK_SEC,
  MIN_COOLDOWN_SEC,
  MIN_CYCLES,
  MIN_CYCLE_REST_SEC,
  MIN_PREP_SEC,
  MIN_REST_SEC,
  MIN_ROUNDS,
  MIN_WORK_SEC,
  WORKOUT_PRESETS,
  compileWorkout,
  exportWorkoutJson,
  findMatchingPresetId,
  formatCompactDuration,
  formatDurationSec,
  formatRemainingMs,
  formatWorkoutSummary,
  getNextPhaseStartMs,
  getPrevPhaseStartMs,
  parseExerciseList,
  parseWorkoutJson,
  resolvePhaseAt,
  validateWorkoutConfig,
  type PhaseType,
  type SoundProfile,
  type ValidationErrorKey,
  type WorkoutConfig,
  type WorkoutPresetId,
} from './timer';

const DEFAULT_PRESET = WORKOUT_PRESETS[0];

const PHASE_COLORS: Record<PhaseType | 'ready' | 'done', string> = {
  ready: '#64748b',
  prep: '#f59e0b',
  work: '#ef4444',
  rest: '#22c55e',
  cycleRest: '#38bdf8',
  cooldown: '#a78bfa',
  done: '#10b981',
};

const PHASE_SOFT_BG: Record<PhaseType | 'ready' | 'done', string> = {
  ready: 'rgba(100, 116, 139, 0.2)',
  prep: 'rgba(245, 158, 11, 0.22)',
  work: 'rgba(239, 68, 68, 0.24)',
  rest: 'rgba(34, 197, 94, 0.22)',
  cycleRest: 'rgba(56, 189, 248, 0.22)',
  cooldown: 'rgba(167, 139, 250, 0.22)',
  done: 'rgba(16, 185, 129, 0.24)',
};

const RING_RADIUS = 114;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function formatPct(lang: AppProps['lang'], fraction: number): string {
  const safe = Number.isFinite(fraction) ? Math.max(0, Math.min(1, fraction)) : 0;
  try {
    return new Intl.NumberFormat(lang, {
      style: 'percent',
      maximumFractionDigits: 1,
    }).format(safe);
  } catch {
    return `${(safe * 100).toFixed(1)}%`;
  }
}

function parseIntInput(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

function getPhaseLabel(
  ui: Record<string, string>,
  phase: PhaseType | 'ready' | 'done',
): string {
  if (phase === 'prep') return ui.phasePrep;
  if (phase === 'work') return ui.phaseWork;
  if (phase === 'rest') return ui.phaseRest;
  if (phase === 'cycleRest') return ui.phaseCycleRest;
  if (phase === 'cooldown') return ui.phaseCooldown;
  if (phase === 'done') return ui.phaseDone;
  return ui.phaseReady;
}

function getErrorMessage(ui: Record<string, string>, key: ValidationErrorKey): string {
  return ui[key] || ui.errorTotalDuration;
}

function slugifyFilename(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${cleaned || 'hiit-workout'}.json`;
}

export default function App({ lang, ui, common }: AppProps) {
  const [workoutName, setWorkoutName] = useState<string>(ui.defaultWorkoutName);
  const [config, setConfig] = useState<WorkoutConfig>(DEFAULT_PRESET.config);

  const [draftName, setDraftName] = useState<string>(ui.defaultWorkoutName);
  const [draftPrep, setDraftPrep] = useState<string>(String(DEFAULT_PRESET.config.prepSec));
  const [draftWork, setDraftWork] = useState<string>(String(DEFAULT_PRESET.config.workSec));
  const [draftRest, setDraftRest] = useState<string>(String(DEFAULT_PRESET.config.restSec));
  const [draftRounds, setDraftRounds] = useState<string>(String(DEFAULT_PRESET.config.rounds));
  const [draftCycles, setDraftCycles] = useState<string>(String(DEFAULT_PRESET.config.cycles));
  const [draftCycleRest, setDraftCycleRest] = useState<string>(String(DEFAULT_PRESET.config.cycleRestSec));
  const [draftCooldown, setDraftCooldown] = useState<string>(String(DEFAULT_PRESET.config.cooldownSec));
  const [draftIncludeTrailingRest, setDraftIncludeTrailingRest] = useState<boolean>(
    DEFAULT_PRESET.config.includeTrailingRest ?? true,
  );
  const [draftExercises, setDraftExercises] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const [importText, setImportText] = useState<string>('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<boolean>(false);

  const [soundProfile, setSoundProfile] = useState<SoundProfile>('beep');
  const [volumePct, setVolumePct] = useState<number>(80);

  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [running, setRunning] = useState<boolean>(false);
  const [started, setStarted] = useState<boolean>(false);
  const [showAllSegments, setShowAllSegments] = useState<boolean>(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const soundProfileRef = useRef<SoundProfile>(soundProfile);
  const volumeRef = useRef<number>(volumePct / 100);
  const lastNonMuteProfileRef = useRef<Exclude<SoundProfile, 'mute'>>('beep');

  const elapsedRef = useRef<number>(0);
  const elapsedBeforeRunRef = useRef<number>(0);
  const runStartPerfRef = useRef<number | null>(null);
  const prevCueRef = useRef<{
    segmentIndex: number;
    countdownSecond: 1 | 2 | 3 | null;
    status: 'ready' | 'active' | 'done';
  }>({ segmentIndex: -1, countdownSecond: null, status: 'ready' });
  const suppressCueRef = useRef<boolean>(false);

  const workout = useMemo(() => compileWorkout(config), [config]);
  const workoutRef = useRef(workout);
  workoutRef.current = workout;

  const activePresetId: WorkoutPresetId = useMemo(
    () => findMatchingPresetId(config),
    [config],
  );

  const phaseState = useMemo(
    () => resolvePhaseAt(workout, elapsedMs, started),
    [workout, elapsedMs, started],
  );

  useEffect(() => {
    soundProfileRef.current = soundProfile;
    if (soundProfile !== 'mute') {
      lastNonMuteProfileRef.current = soundProfile;
    }
  }, [soundProfile]);

  useEffect(() => {
    volumeRef.current = Math.max(0, Math.min(1, volumePct / 100));
  }, [volumePct]);

  useEffect(() => {
    return () => {
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      if (ctx) {
        ctx.close().catch(() => {});
      }
    };
  }, []);

  const ensureAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtor();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    } catch {
      return null;
    }
  }, []);

  const scheduleTone = useCallback(
    (
      ctx: AudioContext,
      options: {
        startOffset: number;
        duration: number;
        type: OscillatorType;
        freqStart: number;
        freqEnd?: number;
        gainPeak: number;
      },
    ) => {
      const now = ctx.currentTime + options.startOffset;
      const end = now + options.duration;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const scaledGain = Math.max(0.0005, options.gainPeak * volumeRef.current);

      osc.type = options.type;
      osc.frequency.setValueAtTime(options.freqStart, now);
      if (options.freqEnd && options.freqEnd !== options.freqStart) {
        osc.frequency.exponentialRampToValueAtTime(options.freqEnd, end);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(scaledGain, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(end + 0.01);
    },
    [],
  );

  const playCue = useCallback(
    (
      cue: 'countdown' | 'prep' | 'work' | 'rest' | 'cycleRest' | 'cooldown' | 'done',
      forceProfile?: Exclude<SoundProfile, 'mute'>,
    ) => {
      const activeProfile = forceProfile ?? soundProfileRef.current;
      if (activeProfile === 'mute' || volumeRef.current <= 0) return;
      const ctx = ensureAudioContext();
      if (!ctx) return;

      try {
        if (activeProfile === 'beep') {
          if (cue === 'countdown') {
            scheduleTone(ctx, {
              startOffset: 0,
              duration: 0.085,
              type: 'triangle',
              freqStart: 760,
              gainPeak: 0.22,
            });
          } else if (cue === 'work') {
            scheduleTone(ctx, {
              startOffset: 0,
              duration: 0.24,
              type: 'sawtooth',
              freqStart: 880,
              freqEnd: 1175,
              gainPeak: 0.16,
            });
          } else if (cue === 'rest' || cue === 'cycleRest') {
            scheduleTone(ctx, {
              startOffset: 0,
              duration: 0.11,
              type: 'triangle',
              freqStart: 587,
              gainPeak: 0.2,
            });
            scheduleTone(ctx, {
              startOffset: 0.12,
              duration: 0.16,
              type: 'triangle',
              freqStart: 440,
              gainPeak: 0.18,
            });
          } else if (cue === 'cooldown' || cue === 'prep') {
            scheduleTone(ctx, {
              startOffset: 0,
              duration: 0.22,
              type: 'triangle',
              freqStart: cue === 'prep' ? 660 : 494,
              freqEnd: cue === 'prep' ? 784 : 330,
              gainPeak: 0.18,
            });
          } else if (cue === 'done') {
            [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
              scheduleTone(ctx, {
                startOffset: i * 0.09,
                duration: i === 3 ? 0.45 : 0.2,
                type: 'triangle',
                freqStart: freq,
                gainPeak: 0.18,
              });
            });
          }
        } else {
          // Soft Chime profile
          if (cue === 'countdown') {
            scheduleTone(ctx, {
              startOffset: 0,
              duration: 0.09,
              type: 'sine',
              freqStart: 620,
              gainPeak: 0.18,
            });
          } else if (cue === 'work') {
            scheduleTone(ctx, {
              startOffset: 0,
              duration: 0.34,
              type: 'sine',
              freqStart: 587.33,
              gainPeak: 0.24,
            });
            scheduleTone(ctx, {
              startOffset: 0.02,
              duration: 0.28,
              type: 'sine',
              freqStart: 880,
              gainPeak: 0.14,
            });
          } else if (cue === 'rest' || cue === 'cycleRest') {
            scheduleTone(ctx, {
              startOffset: 0,
              duration: 0.24,
              type: 'sine',
              freqStart: 523.25,
              gainPeak: 0.2,
            });
            scheduleTone(ctx, {
              startOffset: 0.14,
              duration: 0.32,
              type: 'sine',
              freqStart: 392,
              gainPeak: 0.16,
            });
          } else if (cue === 'cooldown' || cue === 'prep') {
            scheduleTone(ctx, {
              startOffset: 0,
              duration: 0.3,
              type: 'sine',
              freqStart: cue === 'prep' ? 523.25 : 440,
              freqEnd: cue === 'prep' ? 659.25 : 329.63,
              gainPeak: 0.18,
            });
          } else if (cue === 'done') {
            [523.25, 659.25, 783.99, 1174.66].forEach((freq, i) => {
              scheduleTone(ctx, {
                startOffset: i * 0.1,
                duration: 0.65,
                type: 'sine',
                freqStart: freq,
                gainPeak: 0.16,
              });
            });
          }
        }
      } catch {
        // Ignore restricted audio context errors.
      }
    },
    [ensureAudioContext, scheduleTone],
  );

  // Trigger cues strictly when transitioning phases, hitting 3-2-1 countdown, or completing.
  useEffect(() => {
    const prev = prevCueRef.current;
    prevCueRef.current = {
      segmentIndex: phaseState.segmentIndex,
      countdownSecond: phaseState.countdownSecond,
      status: phaseState.status,
    };

    if (suppressCueRef.current) {
      suppressCueRef.current = false;
      return;
    }
    if (!running && phaseState.status !== 'done') return;

    if (phaseState.status === 'done' && prev.status !== 'done') {
      playCue('done');
      return;
    }

    if (phaseState.status === 'active' && phaseState.currentSegment) {
      if (phaseState.segmentIndex !== prev.segmentIndex || prev.status === 'ready') {
        playCue(phaseState.currentSegment.type);
        return;
      }
      if (
        phaseState.countdownSecond !== null &&
        phaseState.countdownSecond !== prev.countdownSecond
      ) {
        playCue('countdown');
      }
    }
  }, [phaseState.segmentIndex, phaseState.countdownSecond, phaseState.status, phaseState.currentSegment, running, playCue]);

  // Drift-free monotonic clock loop using performance.now() + requestAnimationFrame.
  useEffect(() => {
    if (!running) {
      runStartPerfRef.current = null;
      return;
    }

    elapsedBeforeRunRef.current = elapsedRef.current;
    runStartPerfRef.current = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const startPerf = runStartPerfRef.current ?? now;
      const totalMs = workoutRef.current.totalDurationMs;
      const nextElapsed = Math.min(totalMs, elapsedBeforeRunRef.current + Math.max(0, now - startPerf));
      elapsedRef.current = nextElapsed;
      setElapsedMs(nextElapsed);

      if (nextElapsed >= totalMs) {
        setRunning(false);
        runStartPerfRef.current = null;
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      runStartPerfRef.current = null;
    };
  }, [running]);

  const jumpToMs = useCallback(
    (targetMs: number, options?: { keepRunning?: boolean; playPhaseCue?: boolean }) => {
      const clamped = Math.max(0, Math.min(targetMs, workoutRef.current.totalDurationMs));
      const isAtEnd = clamped >= workoutRef.current.totalDurationMs;
      suppressCueRef.current = true;
      elapsedRef.current = clamped;
      elapsedBeforeRunRef.current = clamped;
      if (runStartPerfRef.current !== null) {
        runStartPerfRef.current = performance.now();
      }
      setElapsedMs(clamped);
      setStarted(clamped > 0 || Boolean(options?.keepRunning));
      if (isAtEnd) {
        setRunning(false);
        if (options?.playPhaseCue) {
          playCue('done');
        }
      } else if (options?.playPhaseCue) {
        const targetState = resolvePhaseAt(workoutRef.current, clamped, true);
        if (targetState.currentSegment) {
          playCue(targetState.currentSegment.type);
        }
      }
    },
    [playCue],
  );

  const handleReset = useCallback(() => {
    suppressCueRef.current = true;
    setRunning(false);
    setStarted(false);
    elapsedRef.current = 0;
    elapsedBeforeRunRef.current = 0;
    runStartPerfRef.current = null;
    setElapsedMs(0);
    prevCueRef.current = { segmentIndex: -1, countdownSecond: null, status: 'ready' };
  }, []);

  const handleToggleStartPause = useCallback(() => {
    ensureAudioContext();
    setRunning((wasRunning) => {
      if (wasRunning) {
        return false;
      }
      const totalMs = workoutRef.current.totalDurationMs;
      if (elapsedRef.current >= totalMs) {
        // Restart cleanly from 0 if workout had finished.
        suppressCueRef.current = false;
        elapsedRef.current = 0;
        elapsedBeforeRunRef.current = 0;
        setElapsedMs(0);
        prevCueRef.current = { segmentIndex: -1, countdownSecond: null, status: 'ready' };
      }
      setStarted(true);
      return true;
    });
  }, [ensureAudioContext]);

  const handleNextPhase = useCallback(() => {
    const current = resolvePhaseAt(workoutRef.current, elapsedRef.current, started);
    if (current.status === 'done') return;
    const nextMs = getNextPhaseStartMs(workoutRef.current, current.segmentIndex);
    jumpToMs(nextMs, { keepRunning: running, playPhaseCue: running });
  }, [jumpToMs, running, started]);

  const handlePrevPhase = useCallback(() => {
    const prevMs = getPrevPhaseStartMs(workoutRef.current, elapsedRef.current);
    jumpToMs(prevMs, { keepRunning: running, playPhaseCue: running });
  }, [jumpToMs, running]);

  const handleToggleMute = useCallback(() => {
    setSoundProfile((prev) =>
      prev === 'mute' ? lastNonMuteProfileRef.current : 'mute',
    );
  }, []);

  // Global keyboard shortcuts: Space start/pause, N next, R reset, M mute.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const isField =
        tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target?.isContentEditable);
      if (isField) return;

      if (e.code === 'Space' || e.key === ' ') {
        if (tag === 'BUTTON' || tag === 'A') return;
        e.preventDefault();
        handleToggleStartPause();
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        handleNextPhase();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReset();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleToggleMute();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNextPhase, handleReset, handleToggleMute, handleToggleStartPause]);

  const syncDraftFromConfig = useCallback((nextName: string, nextConfig: WorkoutConfig) => {
    setDraftName(nextName);
    setDraftPrep(String(nextConfig.prepSec));
    setDraftWork(String(nextConfig.workSec));
    setDraftRest(String(nextConfig.restSec));
    setDraftRounds(String(nextConfig.rounds));
    setDraftCycles(String(nextConfig.cycles));
    setDraftCycleRest(String(nextConfig.cycleRestSec));
    setDraftCooldown(String(nextConfig.cooldownSec));
    setDraftIncludeTrailingRest(nextConfig.includeTrailingRest ?? true);
    setDraftExercises(nextConfig.exercises.join('\n'));
  }, []);

  const applyWorkout = useCallback(
    (nextName: string, nextConfig: WorkoutConfig) => {
      suppressCueRef.current = true;
      setRunning(false);
      setStarted(false);
      elapsedRef.current = 0;
      elapsedBeforeRunRef.current = 0;
      runStartPerfRef.current = null;
      setElapsedMs(0);
      prevCueRef.current = { segmentIndex: -1, countdownSecond: null, status: 'ready' };
      setValidationError(null);
      setWorkoutName(nextName);
      setConfig(nextConfig);
      syncDraftFromConfig(nextName, nextConfig);
    },
    [syncDraftFromConfig],
  );

  const handleSelectPreset = useCallback(
    (preset: (typeof WORKOUT_PRESETS)[number]) => {
      const existingExercises = parseExerciseList(draftExercises);
      applyWorkout(ui[preset.labelKey], {
        ...preset.config,
        exercises: existingExercises,
      });
    },
    [applyWorkout, draftExercises, ui],
  );

  const handleSubmitBuilder = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const candidate: WorkoutConfig = {
      prepSec: parseIntInput(draftPrep),
      workSec: parseIntInput(draftWork),
      restSec: parseIntInput(draftRest),
      rounds: parseIntInput(draftRounds),
      cycles: parseIntInput(draftCycles),
      cycleRestSec: parseIntInput(draftCycleRest),
      cooldownSec: parseIntInput(draftCooldown),
      exercises: parseExerciseList(draftExercises),
      includeTrailingRest: draftIncludeTrailingRest,
    };
    const result = validateWorkoutConfig(candidate);
    if (!result.valid) {
      setValidationError(getErrorMessage(ui, result.error));
      return;
    }
    applyWorkout(draftName.trim() || ui.defaultWorkoutName, result.normalized);
  };

  const handleImportJson = () => {
    setImportError(null);
    setImportSuccess(false);
    const parsed = parseWorkoutJson(importText);
    if (!parsed.ok) {
      setImportError(
        parsed.error === 'invalidJson'
          ? ui.errorInvalidJson
          : getErrorMessage(ui, parsed.error),
      );
      return;
    }
    applyWorkout(parsed.name, parsed.config);
    setImportSuccess(true);
    setImportText('');
  };

  const currentPhaseKey: PhaseType | 'ready' | 'done' =
    phaseState.status === 'done'
      ? 'done'
      : phaseState.status === 'ready'
        ? 'ready'
        : (phaseState.currentSegment?.type ?? 'ready');

  const phaseColor = PHASE_COLORS[currentPhaseKey];
  const phaseSoftBg = PHASE_SOFT_BG[currentPhaseKey];
  const displayPhaseLabel = getPhaseLabel(ui, currentPhaseKey);

  const activeSeg = phaseState.currentSegment;
  const ringProgress =
    phaseState.status === 'done'
      ? 0
      : phaseState.status === 'ready'
        ? 1
        : Math.max(0, Math.min(1, 1 - phaseState.phaseProgress));
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - ringProgress);

  const bigTimerDisplay =
    phaseState.status === 'done'
      ? '00:00'
      : phaseState.status === 'ready'
        ? formatRemainingMs(activeSeg?.durationMs ?? workout.totalDurationMs)
        : formatRemainingMs(phaseState.phaseRemainingMs);

  const currentRoundDisplay = activeSeg && activeSeg.round > 0 ? activeSeg.round : 0;
  const currentCycleDisplay = activeSeg && activeSeg.cycle > 0 ? activeSeg.cycle : 0;

  const currentExercise =
    phaseState.status !== 'done' && activeSeg?.type === 'work'
      ? activeSeg.exerciseName
      : null;

  const nextPreviewPhase: PhaseType | 'done' =
    phaseState.status === 'done'
      ? 'done'
      : (activeSeg?.nextPhaseType ?? 'done');
  const nextPreviewExercise =
    phaseState.status === 'done'
      ? null
      : activeSeg?.type === 'rest' || activeSeg?.type === 'prep' || activeSeg?.type === 'cycleRest'
        ? activeSeg.nextWorkExerciseName
        : activeSeg?.nextPhaseType === 'work'
          ? activeSeg.nextWorkExerciseName
          : null;

  const summaryText = useMemo(
    () =>
      formatWorkoutSummary(workoutName, workout, {
        title: ui.summaryTitle,
        total: ui.summaryTotal,
        work: ui.summaryWork,
        rest: ui.summaryRest,
        ratio: ui.summaryRatio,
        rounds: ui.summaryRounds,
        cycles: ui.summaryCycles,
        prep: ui.summaryPrep,
        cooldown: ui.summaryCooldown,
        estKcal: ui.summaryEstKcal,
        exercises: ui.summaryExercises,
        kcalUnit: ui.kcalUnit,
      }),
    [workoutName, workout, ui],
  );

  const exportedJson = useMemo(
    () => exportWorkoutJson(workoutName, workout),
    [workoutName, workout],
  );

  const isInProgress = started && phaseState.status !== 'done';

  const statusAnnouncement =
    phaseState.status === 'done'
      ? ui.workoutComplete
      : phaseState.status === 'ready'
        ? ui.readyPrompt
        : !running
          ? `${displayPhaseLabel} — ${ui.pausedLabel}`
          : currentExercise
            ? `${displayPhaseLabel}: ${currentExercise}`
            : displayPhaseLabel;

  const visibleSegments = showAllSegments
    ? workout.segments
    : workout.segments.slice(0, 12);

  return (
    <div className="stack">
      {/* HERO GYM-WALL TIMER PANEL */}
      <section
        className="panel stack"
        style={{
          background: 'linear-gradient(155deg, #0b1120 0%, #111827 55%, #0f172a 100%)',
          color: '#f8fafc',
          border: `3px solid ${phaseColor}`,
          boxShadow: running
            ? `0 0 0 3px ${phaseSoftBg}, 0 18px 40px -18px rgba(0, 0, 0, 0.7)`
            : '0 14px 32px -18px rgba(0, 0, 0, 0.65)',
          gap: '1.25rem',
        }}
      >
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.28rem 0.78rem',
                borderRadius: '999px',
                backgroundColor: phaseColor,
                color: currentPhaseKey === 'prep' ? '#111827' : '#ffffff',
                fontWeight: 900,
                fontSize: '0.9rem',
                letterSpacing: '0.06em',
              }}
            >
              {displayPhaseLabel}
            </span>
            <strong style={{ fontSize: '1.05rem', color: '#f8fafc' }}>{workoutName}</strong>
          </div>
          <span
            aria-live="polite"
            role="status"
            style={{ fontSize: '0.9rem', fontWeight: 600, color: '#cbd5e1' }}
          >
            {statusAnnouncement}
          </span>
        </div>

        {/* RING + READOUT */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
            gap: '1.25rem',
            alignItems: 'center',
          }}
        >
          {/* Giant Readable Live SVG Ring */}
          <div
            style={{
              position: 'relative',
              width: 'min(100%, 300px)',
              aspectRatio: '1 / 1',
              marginInline: 'auto',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <svg
              viewBox="0 0 280 280"
              role="img"
              aria-label={`${ui.ringAriaLabel}: ${displayPhaseLabel} ${bigTimerDisplay}`}
              style={{ width: '100%', height: '100%', display: 'block' }}
            >
              <circle
                cx="140"
                cy="140"
                r={RING_RADIUS}
                fill="rgba(15, 23, 42, 0.7)"
                stroke="rgba(148, 163, 184, 0.22)"
                strokeWidth="22"
              />
              <circle
                cx="140"
                cy="140"
                r={RING_RADIUS}
                fill="none"
                stroke={phaseColor}
                strokeWidth="22"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={strokeDashoffset}
                transform="rotate(-90 140 140)"
                style={{
                  transition: running ? 'stroke 160ms ease' : 'stroke-dashoffset 140ms ease, stroke 160ms ease',
                }}
              />
            </svg>

            <div
              style={{
                position: 'absolute',
                inset: '28px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                gap: '0.2rem',
                pointerEvents: 'none',
              }}
            >
              <span
                style={{
                  fontSize: '0.88rem',
                  fontWeight: 800,
                  letterSpacing: '0.1em',
                  color: phaseColor,
                }}
              >
                {displayPhaseLabel}
              </span>
              <span
                role="timer"
                dir="ltr"
                style={{
                  fontSize: 'clamp(2.6rem, 9vw, 4.1rem)',
                  fontWeight: 900,
                  lineHeight: 1.02,
                  letterSpacing: '-0.02em',
                  fontVariantNumeric: 'tabular-nums',
                  color: '#ffffff',
                }}
              >
                {bigTimerDisplay}
              </span>
              {currentExercise ? (
                <span
                  style={{
                    fontSize: '0.95rem',
                    fontWeight: 700,
                    color: '#fde68a',
                    maxWidth: '90%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {currentExercise}
                </span>
              ) : (
                <span
                  dir="ltr"
                  style={{
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    color: '#94a3b8',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {ui.totalRemainingLabel}: {formatRemainingMs(phaseState.remainingTotalMs)}
                </span>
              )}
            </div>
          </div>

          {/* Gym Wall Side Metrics + Controls */}
          <div className="stack" style={{ gap: '1rem' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: '0.75rem',
              }}
            >
              <div
                style={{
                  padding: '0.8rem 0.95rem',
                  borderRadius: '0.75rem',
                  backgroundColor: 'rgba(30, 41, 59, 0.85)',
                  border: '1px solid rgba(148, 163, 184, 0.2)',
                }}
              >
                <div style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 600 }}>
                  {ui.roundLabel}
                </div>
                <div
                  dir="ltr"
                  style={{
                    fontSize: 'clamp(1.35rem, 3vw, 1.85rem)',
                    fontWeight: 800,
                    fontVariantNumeric: 'tabular-nums',
                    color: '#f8fafc',
                  }}
                >
                  {currentRoundDisplay > 0 ? currentRoundDisplay : '–'} / {config.rounds}
                </div>
              </div>

              <div
                style={{
                  padding: '0.8rem 0.95rem',
                  borderRadius: '0.75rem',
                  backgroundColor: 'rgba(30, 41, 59, 0.85)',
                  border: '1px solid rgba(148, 163, 184, 0.2)',
                }}
              >
                <div style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 600 }}>
                  {ui.cycleLabel}
                </div>
                <div
                  dir="ltr"
                  style={{
                    fontSize: 'clamp(1.35rem, 3vw, 1.85rem)',
                    fontWeight: 800,
                    fontVariantNumeric: 'tabular-nums',
                    color: '#f8fafc',
                  }}
                >
                  {currentCycleDisplay > 0 ? currentCycleDisplay : '–'} / {config.cycles}
                </div>
              </div>

              <div
                style={{
                  padding: '0.8rem 0.95rem',
                  borderRadius: '0.75rem',
                  backgroundColor: 'rgba(30, 41, 59, 0.85)',
                  border: '1px solid rgba(148, 163, 184, 0.2)',
                }}
              >
                <div style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 600 }}>
                  {ui.totalRemainingLabel}
                </div>
                <div
                  dir="ltr"
                  style={{
                    fontSize: 'clamp(1.35rem, 3vw, 1.85rem)',
                    fontWeight: 800,
                    fontVariantNumeric: 'tabular-nums',
                    color: '#f8fafc',
                  }}
                >
                  {formatRemainingMs(phaseState.remainingTotalMs)}
                </div>
              </div>

              <div
                style={{
                  padding: '0.8rem 0.95rem',
                  borderRadius: '0.75rem',
                  backgroundColor: 'rgba(30, 41, 59, 0.85)',
                  border: '1px solid rgba(148, 163, 184, 0.2)',
                  minWidth: 0,
                }}
              >
                <div style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 600 }}>
                  {ui.nextUpLabel}
                </div>
                <div
                  style={{
                    fontSize: '1rem',
                    fontWeight: 800,
                    color: PHASE_COLORS[nextPreviewPhase],
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {getPhaseLabel(ui, nextPreviewPhase)}
                  {nextPreviewExercise ? ` · ${nextPreviewExercise}` : ''}
                </div>
              </div>
            </div>

            {/* Primary Transport Controls */}
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
              <button
                type="button"
                className="btn primary"
                onClick={handleToggleStartPause}
                style={{
                  minWidth: '132px',
                  fontWeight: 800,
                  backgroundColor: running ? '#f59e0b' : '#22c55e',
                  borderColor: running ? '#f59e0b' : '#22c55e',
                  color: '#0b1120',
                }}
              >
                {running ? (
                  <IconPlayerPause size={19} aria-hidden />
                ) : (
                  <IconPlayerPlay size={19} aria-hidden />
                )}
                {running
                  ? ui.pause
                  : phaseState.status === 'done'
                    ? ui.restart
                    : started
                      ? ui.resume
                      : ui.start}
              </button>

              <button
                type="button"
                className="btn"
                onClick={handlePrevPhase}
                disabled={elapsedMs <= 0}
                style={{
                  backgroundColor: '#1e293b',
                  color: '#f8fafc',
                  borderColor: '#475569',
                }}
              >
                <span style={{ display: 'inline-flex', transform: 'scaleX(-1)' }}>
                  <IconPlayerTrackNext size={18} aria-hidden />
                </span>
                {ui.prevPhase}
              </button>

              <button
                type="button"
                className="btn"
                onClick={handleNextPhase}
                disabled={phaseState.status === 'done'}
                style={{
                  backgroundColor: '#1e293b',
                  color: '#f8fafc',
                  borderColor: '#475569',
                }}
              >
                <IconPlayerTrackNext size={18} aria-hidden />
                {ui.nextPhase}
              </button>

              <button
                type="button"
                className="btn"
                onClick={handleReset}
                style={{
                  backgroundColor: '#1e293b',
                  color: '#f8fafc',
                  borderColor: '#475569',
                }}
              >
                <IconRefresh size={18} aria-hidden />
                {ui.reset}
              </button>
            </div>

            {/* Audio Controls */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.65rem',
                alignItems: 'center',
                padding: '0.7rem 0.85rem',
                borderRadius: '0.75rem',
                backgroundColor: 'rgba(30, 41, 59, 0.72)',
                border: '1px solid rgba(148, 163, 184, 0.18)',
              }}
            >
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#cbd5e1' }}>
                {ui.soundSection}:
              </span>
              <div style={{ display: 'inline-flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                {(['beep', 'chime', 'mute'] as const).map((profile) => {
                  const selected = soundProfile === profile;
                  const label =
                    profile === 'beep'
                      ? ui.soundBeep
                      : profile === 'chime'
                        ? ui.soundChime
                        : ui.soundMute;
                  return (
                    <button
                      key={profile}
                      type="button"
                      className="btn"
                      aria-pressed={selected}
                      onClick={() => {
                        setSoundProfile(profile);
                        if (profile !== 'mute') {
                          ensureAudioContext();
                          playCue('work', profile);
                        }
                      }}
                      style={{
                        padding: '0.35rem 0.7rem',
                        fontSize: '0.82rem',
                        backgroundColor: selected ? '#f8fafc' : '#0f172a',
                        color: selected ? '#0f172a' : '#e2e8f0',
                        borderColor: selected ? '#f8fafc' : '#475569',
                      }}
                    >
                      {profile === 'mute' ? (
                        <IconVolumeOff size={15} aria-hidden />
                      ) : (
                        <IconVolume size={15} aria-hidden />
                      )}
                      {label}
                    </button>
                  );
                })}
              </div>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  fontSize: '0.82rem',
                  color: '#cbd5e1',
                  marginInlineStart: 'auto',
                }}
              >
                <span>{ui.volumeLabel}</span>
                <input
                  type="range"
                  aria-label={ui.volumeLabel}
                  min={0}
                  max={100}
                  step={5}
                  value={volumePct}
                  onChange={(e) => setVolumePct(Number(e.target.value))}
                  style={{ width: '92px' }}
                />
                <strong dir="ltr" style={{ minWidth: '3ch', textAlign: 'end', color: '#f8fafc' }}>
                  {volumePct}%
                </strong>
              </label>

              <button
                type="button"
                className="btn"
                onClick={() => {
                  ensureAudioContext();
                  playCue('work', soundProfile === 'mute' ? lastNonMuteProfileRef.current : soundProfile);
                }}
                style={{
                  padding: '0.35rem 0.65rem',
                  fontSize: '0.82rem',
                  backgroundColor: '#0f172a',
                  color: '#e2e8f0',
                  borderColor: '#475569',
                }}
              >
                <IconVolume size={15} aria-hidden />
                {ui.testSound}
              </button>
            </div>

            <p style={{ margin: 0, fontSize: '0.8rem', color: '#94a3b8' }}>
              {ui.keyboardHint}
            </p>
          </div>
        </div>
      </section>

      {/* HORIZONTAL TIMELINE BAR & STATS */}
      <section className="panel stack" style={{ gap: '1rem' }}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconClock size={20} aria-hidden />
            {ui.timelineTitle}
          </h2>
          <span className="meta" dir="ltr" style={{ fontSize: '0.875rem' }}>
            {workout.segments.length} {ui.phaseCountSuffix} · {formatCompactDuration(workout.stats.totalDurationSec)}
          </span>
        </div>

        {/* Proportional Timeline Bar SVG */}
        <div style={{ width: '100%', overflow: 'hidden', borderRadius: '0.65rem', border: '1px solid var(--border, #cbd5e1)' }}>
          <svg
            viewBox="0 0 1000 44"
            preserveAspectRatio="none"
            role="img"
            aria-label={`${ui.timelineAriaLabel}: ${formatPct(lang, phaseState.totalProgress)}`}
            style={{ width: '100%', height: '44px', display: 'block', backgroundColor: '#e2e8f0' }}
          >
            {workout.segments.map((seg) => {
              const x = (seg.startMs / workout.totalDurationMs) * 1000;
              const width = Math.max(1, (seg.durationMs / workout.totalDurationMs) * 1000);
              const isCurrent =
                phaseState.status === 'active' && phaseState.segmentIndex === seg.index;
              const isCompleted = seg.endMs <= elapsedMs;
              return (
                <rect
                  key={seg.index}
                  x={x}
                  y={isCurrent ? 0 : 4}
                  width={Math.max(1, width - 1)}
                  height={isCurrent ? 44 : 36}
                  fill={PHASE_COLORS[seg.type]}
                  opacity={isCompleted ? 0.42 : isCurrent ? 1 : 0.85}
                />
              );
            })}
            {/* Playhead cursor */}
            <rect
              x={Math.max(0, Math.min(996, phaseState.totalProgress * 1000 - 2))}
              y={0}
              width={4}
              height={44}
              fill="#0f172a"
            />
          </svg>
        </div>

        <p className="meta" style={{ margin: 0, fontSize: '0.85rem' }}>
          {ui.timelineHint}
        </p>

        {/* Stats Row */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))',
            gap: '0.65rem',
          }}
        >
          <div className="stat">
            <span>{ui.statTotalTime}</span>
            <strong dir="ltr">{formatCompactDuration(workout.stats.totalDurationSec)}</strong>
          </div>
          <div className="stat">
            <span>{ui.statWorkTime}</span>
            <strong dir="ltr">{formatCompactDuration(workout.stats.totalWorkSec)}</strong>
          </div>
          <div className="stat">
            <span>{ui.statRestTime}</span>
            <strong dir="ltr">{formatCompactDuration(workout.stats.totalRestSec)}</strong>
          </div>
          <div className="stat">
            <span>{ui.statRatio}</span>
            <strong dir="ltr">{workout.stats.workRestRatioLabel}</strong>
          </div>
          <div className="stat">
            <span>{ui.statWorkShare}</span>
            <strong dir="ltr">{formatPct(lang, workout.stats.workFraction)}</strong>
          </div>
          <div className="stat">
            <span>{ui.statEstKcal}</span>
            <strong dir="ltr">
              {workout.stats.estimatedKcalMin}–{workout.stats.estimatedKcalMax} {ui.kcalUnit}
            </strong>
          </div>
        </div>

        <p className="meta" style={{ margin: 0, fontSize: '0.8rem' }}>
          {ui.kcalDisclaimer}
        </p>

        {/* Interactive Phase Jump Chips */}
        <div className="stack" style={{ gap: '0.5rem' }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong style={{ fontSize: '0.9rem' }}>{ui.phaseLegendTitle}</strong>
            {workout.segments.length > 12 && (
              <button
                type="button"
                className="btn"
                style={{ padding: '0.28rem 0.65rem', fontSize: '0.8rem' }}
                onClick={() => setShowAllSegments((prev) => !prev)}
              >
                {showAllSegments ? ui.hideSegments : `${ui.showSegments} (${workout.segments.length})`}
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {visibleSegments.map((seg) => {
              const isCurrent =
                phaseState.status === 'active' && phaseState.segmentIndex === seg.index;
              const segLabel = getPhaseLabel(ui, seg.type);
              return (
                <button
                  key={seg.index}
                  type="button"
                  className="btn"
                  aria-current={isCurrent ? 'step' : undefined}
                  aria-label={`${ui.jumpToPhasePrefix} ${segLabel} ${seg.round > 0 ? seg.round : ''} (${formatDurationSec(seg.durationSec)})`}
                  onClick={() => jumpToMs(seg.startMs, { keepRunning: running, playPhaseCue: false })}
                  style={{
                    padding: '0.3rem 0.6rem',
                    fontSize: '0.78rem',
                    borderWidth: isCurrent ? '2px' : '1px',
                    borderColor: PHASE_COLORS[seg.type],
                    backgroundColor: isCurrent ? PHASE_COLORS[seg.type] : undefined,
                    color: isCurrent
                      ? seg.type === 'prep'
                        ? '#111827'
                        : '#ffffff'
                      : undefined,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  <span
                    aria-hidden
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '999px',
                      backgroundColor: isCurrent ? 'currentColor' : PHASE_COLORS[seg.type],
                    }}
                  />
                  <span>
                    {segLabel}
                    {seg.round > 0 ? ` ${seg.round}` : ''}
                    {seg.type === 'work' && seg.exerciseName ? ` · ${seg.exerciseName}` : ''}
                  </span>
                  <span dir="ltr" style={{ opacity: 0.85 }}>
                    {formatCompactDuration(seg.durationSec)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* PRESETS & CUSTOM BUILDER */}
      <div className="split">
        <section className="panel stack" style={{ gap: '0.85rem' }}>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconSparkles size={20} aria-hidden />
            {ui.presetsTitle}
          </h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))',
              gap: '0.6rem',
            }}
          >
            {WORKOUT_PRESETS.map((preset) => {
              const selected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={selected ? 'btn primary' : 'btn'}
                  aria-pressed={selected}
                  onClick={() => handleSelectPreset(preset)}
                  style={{
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    textAlign: 'start',
                    gap: '0.2rem',
                    padding: '0.7rem 0.85rem',
                    height: 'auto',
                  }}
                >
                  <strong style={{ fontSize: '0.95rem' }}>{ui[preset.labelKey]}</strong>
                  <span dir="ltr" style={{ fontSize: '0.8rem', opacity: 0.85 }}>
                    {ui[preset.descKey]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Summary & Export */}
          <div className="stack" style={{ gap: '0.65rem', marginTop: '0.5rem' }}>
            <h3 style={{ margin: 0 }}>{ui.shareTitle}</h3>
            <pre
              className="output"
              dir="ltr"
              style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: '0.82rem' }}
            >
              {summaryText}
            </pre>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <Copy text={summaryText} common={common}>
                {ui.copySummary}
              </Copy>
              <Download
                common={common}
                text={exportedJson}
                name={slugifyFilename(workoutName)}
                type="application/json"
              />
            </div>

            <label style={{ marginTop: '0.35rem' }}>
              {ui.importJsonLabel}
              <textarea
                rows={3}
                dir="ltr"
                value={importText}
                placeholder={ui.importJsonPlaceholder}
                onChange={(e) => {
                  setImportText(e.target.value);
                  setImportError(null);
                  setImportSuccess(false);
                }}
              />
            </label>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                disabled={!importText.trim()}
                onClick={handleImportJson}
              >
                <IconCheck size={17} aria-hidden />
                {ui.importJsonButton}
              </button>
            </div>
            {importError && (
              <p role="alert" style={{ margin: 0, color: '#b91c1c', fontWeight: 600 }}>
                {importError}
              </p>
            )}
            {importSuccess && (
              <p role="status" style={{ margin: 0, color: '#15803d', fontWeight: 600 }}>
                {ui.importSuccess}
              </p>
            )}
          </div>
        </section>

        <form className="panel stack" noValidate onSubmit={handleSubmitBuilder}>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconAdjustments size={20} aria-hidden />
            {ui.builderTitle}
          </h2>

          <label>
            {ui.workoutNameLabel}
            <input
              type="text"
              maxLength={80}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
            />
          </label>

          <div className="pair">
            <label>
              {ui.prepSecLabel}
              <input
                type="number"
                inputMode="numeric"
                min={MIN_PREP_SEC}
                max={MAX_PREP_SEC}
                step={1}
                value={draftPrep}
                onChange={(e) => {
                  setDraftPrep(e.target.value);
                  setValidationError(null);
                }}
              />
            </label>
            <label>
              {ui.cooldownSecLabel}
              <input
                type="number"
                inputMode="numeric"
                min={MIN_COOLDOWN_SEC}
                max={MAX_COOLDOWN_SEC}
                step={1}
                value={draftCooldown}
                onChange={(e) => {
                  setDraftCooldown(e.target.value);
                  setValidationError(null);
                }}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.workSecLabel}
              <input
                type="number"
                inputMode="numeric"
                min={MIN_WORK_SEC}
                max={MAX_WORK_SEC}
                step={1}
                value={draftWork}
                onChange={(e) => {
                  setDraftWork(e.target.value);
                  setValidationError(null);
                }}
              />
            </label>
            <label>
              {ui.restSecLabel}
              <input
                type="number"
                inputMode="numeric"
                min={MIN_REST_SEC}
                max={MAX_REST_SEC}
                step={1}
                value={draftRest}
                onChange={(e) => {
                  setDraftRest(e.target.value);
                  setValidationError(null);
                }}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.roundsLabel}
              <input
                type="number"
                inputMode="numeric"
                min={MIN_ROUNDS}
                max={MAX_ROUNDS}
                step={1}
                value={draftRounds}
                onChange={(e) => {
                  setDraftRounds(e.target.value);
                  setValidationError(null);
                }}
              />
            </label>
            <label>
              {ui.cyclesLabel}
              <input
                type="number"
                inputMode="numeric"
                min={MIN_CYCLES}
                max={MAX_CYCLES}
                step={1}
                value={draftCycles}
                onChange={(e) => {
                  setDraftCycles(e.target.value);
                  setValidationError(null);
                }}
              />
            </label>
          </div>

          <label>
            {ui.cycleRestSecLabel}
            <input
              type="number"
              inputMode="numeric"
              min={MIN_CYCLE_REST_SEC}
              max={MAX_CYCLE_REST_SEC}
              step={1}
              value={draftCycleRest}
              onChange={(e) => {
                setDraftCycleRest(e.target.value);
                setValidationError(null);
              }}
            />
          </label>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.9rem',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={draftIncludeTrailingRest}
              onChange={(e) => setDraftIncludeTrailingRest(e.target.checked)}
              style={{ width: 'auto' }}
            />
            <span>{ui.includeTrailingRestLabel}</span>
          </label>

          <label>
            {ui.exercisesTitle}
            <textarea
              rows={4}
              value={draftExercises}
              placeholder={ui.exercisesPlaceholder}
              onChange={(e) => setDraftExercises(e.target.value)}
            />
          </label>
          <p className="meta" style={{ margin: 0, fontSize: '0.82rem' }}>
            {ui.exercisesHint}
          </p>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              onClick={() => setDraftExercises(ui.exercisesPlaceholder)}
            >
              <IconSparkles size={16} aria-hidden />
              {ui.addSampleExercises}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!draftExercises}
              onClick={() => setDraftExercises('')}
            >
              <IconTrash size={16} aria-hidden />
              {ui.clearExercises}
            </button>
          </div>

          {validationError && (
            <p role="alert" style={{ margin: 0, color: '#b91c1c', fontWeight: 600 }}>
              {validationError}
            </p>
          )}

          {isInProgress && (
            <p className="meta" style={{ margin: 0, fontSize: '0.85rem' }}>
              {ui.midWorkoutHint}
            </p>
          )}

          <div className="actions">
            <button type="submit" className="btn primary">
              <IconCheck size={18} aria-hidden />
              {ui.applyWorkout}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
