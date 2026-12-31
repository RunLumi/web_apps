import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconCheck,
  IconEye,
  IconMusic,
  IconPlayerPlay,
  IconPlayerTrackNext,
  IconRefresh,
  IconRestore,
  IconX,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_MAX_ROOT_MIDI,
  DEFAULT_MIN_ROOT_MIDI,
  DEFAULT_NOTE_DURATION_SEC,
  DEFAULT_SANDBOX_ROOT_MIDI,
  DEFAULT_VOLUME_PCT,
  INTERVAL_CODES,
  MAX_NOTE_DURATION_SEC,
  MAX_VOLUME_PCT,
  MIN_NOTE_DURATION_SEC,
  MIN_VOLUME_PCT,
  PLAYBACK_MODES,
  RESOLVED_DIRECTIONS,
  SYNTH_WAVEFORMS,
  buildIntervalNotes,
  computeMelodicGapSec,
  createEmptyStats,
  createSeededRng,
  detectPreset,
  generateQuestion,
  getAccuracyPct,
  getIntervalButtonLabel,
  getIntervalDef,
  getPresetIntervals,
  getRootNoteOptions,
  getWaveformGainScale,
  isBlackKeyMidi,
  midiToNoteData,
  recordAnswer,
  toggleIntervalInList,
  type DifficultyPreset,
  type IntervalCode,
  type IntervalNotes,
  type PlaybackMode,
  type QuizQuestion,
  type ResolvedDirection,
  type SessionStats,
  type SynthWaveform,
} from './intervals';

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

type ActivePlayback = {
  ctx: AudioContext;
  oscillators: OscillatorNode[];
  gains: GainNode[];
};

type TrainerTab = 'quiz' | 'sandbox';
type QuestionStatus = 'unanswered' | 'correct' | 'incorrect' | 'revealed';

const INITIAL_QUESTION_SEED = 143;

const DIRECTION_UI_KEY: Record<PlaybackMode, string> = {
  ascending: 'dirAscending',
  descending: 'dirDescending',
  harmonic: 'dirHarmonic',
  random: 'dirRandom',
};

const WAVEFORM_UI_KEY: Record<SynthWaveform, string> = {
  sine: 'waveSine',
  triangle: 'waveTriangle',
  rhodes: 'waveRhodes',
};

const PRESET_UI_KEY: Record<DifficultyPreset, string> = {
  beginner: 'presetBeginner',
  intermediate: 'presetIntermediate',
  all: 'presetAll',
  custom: 'presetCustom',
};

function createInitialQuestion(): QuizQuestion {
  const rng = createSeededRng(INITIAL_QUESTION_SEED);
  const res = generateQuestion(
    {
      activeIntervals: getPresetIntervals('beginner'),
      minRootMidi: DEFAULT_MIN_ROOT_MIDI,
      maxRootMidi: DEFAULT_MAX_ROOT_MIDI,
      playbackMode: 'ascending',
      questionId: 1,
    },
    rng,
  );
  if (res.ok) {
    return res.data;
  }
  const fallback = buildIntervalNotes(DEFAULT_SANDBOX_ROOT_MIDI, 'P5', 'ascending');
  if (fallback.ok) {
    return { ...fallback.data, id: 1 };
  }
  const c4 = midiToNoteData(60);
  const g4 = midiToNoteData(67);
  return {
    id: 1,
    code: 'P5',
    semitones: 7,
    direction: 'ascending',
    low: c4,
    high: g4,
    first: c4,
    second: g4,
    ratio: Math.pow(2, 7 / 12),
  };
}

function getIntervalName(code: IntervalCode, ui: Record<string, string>): string {
  return ui[`name_${code}`] ?? code;
}

function getIntervalHint(code: IntervalCode, ui: Record<string, string>): string {
  return ui[`hint_${code}`] ?? '';
}

function formatSemitones(
  semitones: number,
  lang: AppProps['lang'],
  ui: Record<string, string>,
): string {
  if (semitones === 0) return ui.semitoneZero;
  if (semitones === 1) return ui.semitoneOne;
  return `${formatNumber(lang, semitones)} ${ui.semitoneMany}`;
}

export default function App({ lang, ui, common }: AppProps) {
  const [tab, setTab] = useState<TrainerTab>('quiz');
  const [activeIntervals, setActiveIntervals] = useState<IntervalCode[]>(() =>
    getPresetIntervals('beginner'),
  );
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>('ascending');
  const [waveform, setWaveform] = useState<SynthWaveform>('rhodes');
  const [noteDurationSec, setNoteDurationSec] = useState<number>(DEFAULT_NOTE_DURATION_SEC);
  const [volumePct, setVolumePct] = useState<number>(DEFAULT_VOLUME_PCT);
  const [minRootMidi, setMinRootMidi] = useState<number>(DEFAULT_MIN_ROOT_MIDI);
  const [maxRootMidi, setMaxRootMidi] = useState<number>(DEFAULT_MAX_ROOT_MIDI);
  const [showHints, setShowHints] = useState<boolean>(false);

  const [question, setQuestion] = useState<QuizQuestion>(() => createInitialQuestion());
  const [questionStatus, setQuestionStatus] = useState<QuestionStatus>('unanswered');
  const [selectedGuess, setSelectedGuess] = useState<IntervalCode | null>(null);
  const [stats, setStats] = useState<SessionStats>(() => createEmptyStats());
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const [sandboxRootMidi, setSandboxRootMidi] = useState<number>(DEFAULT_SANDBOX_ROOT_MIDI);
  const [sandboxDirection, setSandboxDirection] = useState<ResolvedDirection>('ascending');
  const [sandboxInterval, setSandboxInterval] = useState<IntervalCode>('P5');

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioUnavailable, setAudioUnavailable] = useState<boolean>(false);

  const audioRef = useRef<ActivePlayback | null>(null);
  const cleanupTimerRef = useRef<number | null>(null);

  const rootOptions = useMemo(() => getRootNoteOptions(), []);
  const currentPreset = useMemo(() => detectPreset(activeIntervals), [activeIntervals]);
  const accuracyPct = useMemo(
    () => getAccuracyPct(stats.correct, stats.total),
    [stats.correct, stats.total],
  );

  const stopAudio = useCallback(() => {
    if (cleanupTimerRef.current !== null) {
      window.clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = null;
    }
    const active = audioRef.current;
    if (!active) {
      setIsPlaying(false);
      return;
    }
    audioRef.current = null;
    for (const osc of active.oscillators) {
      try {
        osc.stop();
      } catch {
        // Ignore already-stopped oscillators
      }
      try {
        osc.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    for (const gain of active.gains) {
      try {
        gain.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    active.ctx.close().catch(() => {});
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, [stopAudio]);

  const scheduleVoice = useCallback(
    (
      ctx: AudioContext,
      master: GainNode,
      hz: number,
      startTime: number,
      durationSec: number,
      selectedWaveform: SynthWaveform,
      oscillators: OscillatorNode[],
      gains: GainNode[],
    ) => {
      const attackSec = 0.015;
      const releaseSec = Math.min(0.12, Math.max(0.05, durationSec * 0.25));
      const sustainEnd = startTime + Math.max(attackSec + 0.02, durationSec - releaseSec * 0.4);
      const stopTime = startTime + durationSec + releaseSec;
      const scale = getWaveformGainScale(selectedWaveform);

      const addPartial = (
        type: OscillatorType,
        freqMultiplier: number,
        level: number,
        decayFactor = 1,
      ) => {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(hz * freqMultiplier, startTime);

        const peak = Math.max(0.0002, level * scale);
        env.gain.setValueAtTime(0.0001, startTime);
        env.gain.linearRampToValueAtTime(peak, startTime + attackSec);
        if (decayFactor < 1) {
          const midPeak = Math.max(0.0001, peak * decayFactor);
          env.gain.exponentialRampToValueAtTime(midPeak, sustainEnd);
        } else {
          env.gain.setValueAtTime(peak, sustainEnd);
        }
        env.gain.exponentialRampToValueAtTime(0.0001, stopTime);

        osc.connect(env);
        env.connect(master);
        osc.start(startTime);
        osc.stop(stopTime + 0.02);

        oscillators.push(osc);
        gains.push(env);
      };

      if (selectedWaveform === 'sine') {
        addPartial('sine', 1, 0.9);
      } else if (selectedWaveform === 'triangle') {
        addPartial('triangle', 1, 0.85);
      } else {
        // Warm Rhodes-like harmonic blend with soft bell decay
        addPartial('sine', 1, 0.78, 0.65);
        addPartial('sine', 2, 0.24, 0.35);
        addPartial('triangle', 3, 0.08, 0.18);
      }
    },
    [],
  );

  const playIntervalNotes = useCallback(
    (notes: IntervalNotes) => {
      stopAudio();

      if (typeof window === 'undefined') {
        return;
      }

      const AudioCtx = window.AudioContext || (window as AudioWindow).webkitAudioContext;
      if (!AudioCtx) {
        setAudioUnavailable(true);
        setIsPlaying(false);
        return;
      }

      let ctx: AudioContext;
      try {
        ctx = new AudioCtx();
      } catch {
        setAudioUnavailable(true);
        setIsPlaying(false);
        return;
      }

      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const master = ctx.createGain();
      const baseGain = Math.max(0, Math.min(1, volumePct / 100));
      const gainHeadroom = notes.direction === 'harmonic' ? 0.55 : 0.8;
      master.gain.setValueAtTime(baseGain * gainHeadroom, ctx.currentTime);
      master.connect(ctx.destination);

      const oscillators: OscillatorNode[] = [];
      const gains: GainNode[] = [master];

      const startOffset = 0.03;
      const now = ctx.currentTime + startOffset;
      const gapSec = computeMelodicGapSec(noteDurationSec);
      let totalDurationSec = noteDurationSec;

      if (notes.direction === 'harmonic') {
        const chordDuration = Math.min(2.2, noteDurationSec * 1.45);
        scheduleVoice(ctx, master, notes.low.hz, now, chordDuration, waveform, oscillators, gains);
        scheduleVoice(ctx, master, notes.high.hz, now, chordDuration, waveform, oscillators, gains);
        totalDurationSec = chordDuration;
      } else {
        scheduleVoice(ctx, master, notes.first.hz, now, noteDurationSec, waveform, oscillators, gains);
        scheduleVoice(
          ctx,
          master,
          notes.second.hz,
          now + noteDurationSec + gapSec,
          noteDurationSec,
          waveform,
          oscillators,
          gains,
        );
        totalDurationSec = noteDurationSec * 2 + gapSec;
      }

      audioRef.current = { ctx, oscillators, gains };
      setAudioUnavailable(false);
      setIsPlaying(true);

      const releasePadMs = 260;
      cleanupTimerRef.current = window.setTimeout(() => {
        cleanupTimerRef.current = null;
        stopAudio();
      }, Math.round((totalDurationSec + startOffset) * 1000) + releasePadMs);
    },
    [noteDurationSec, scheduleVoice, stopAudio, volumePct, waveform],
  );

  const generateAndSetQuestion = useCallback(
    (
      nextIntervals: readonly IntervalCode[],
      nextMode: PlaybackMode,
      nextMinMidi: number,
      nextMaxMidi: number,
      autoPlay: boolean,
      prevCode?: IntervalCode,
      nextId?: number,
    ) => {
      const res = generateQuestion(
        {
          activeIntervals: nextIntervals,
          playbackMode: nextMode,
          minRootMidi: nextMinMidi,
          maxRootMidi: nextMaxMidi,
          previousCode: prevCode,
          questionId: nextId,
        },
        Math.random,
      );
      if (!res.ok) {
        if (res.error === 'too_few_intervals') {
          setSettingsError(ui.errorTooFew);
        } else if (res.error === 'invalid_midi_range') {
          setSettingsError(ui.errorRangeOrder);
        }
        return;
      }
      setSettingsError(null);
      setQuestion(res.data);
      setQuestionStatus('unanswered');
      setSelectedGuess(null);
      if (autoPlay) {
        playIntervalNotes(res.data);
      }
    },
    [playIntervalNotes, ui.errorRangeOrder, ui.errorTooFew],
  );

  const handlePresetClick = (preset: Exclude<DifficultyPreset, 'custom'>) => {
    const nextList = getPresetIntervals(preset);
    setActiveIntervals(nextList);
    generateAndSetQuestion(
      nextList,
      playbackMode,
      minRootMidi,
      maxRootMidi,
      false,
      question.code,
      question.id + 1,
    );
  };

  const handleToggleInterval = (code: IntervalCode) => {
    const nextList = toggleIntervalInList(activeIntervals, code, 2);
    if (nextList.length === activeIntervals.length && nextList.every((c, i) => c === activeIntervals[i])) {
      setSettingsError(ui.errorTooFew);
      return;
    }
    setActiveIntervals(nextList);
    generateAndSetQuestion(
      nextList,
      playbackMode,
      minRootMidi,
      maxRootMidi,
      false,
      question.code,
      question.id + 1,
    );
  };

  const handlePlaybackModeChange = (mode: PlaybackMode) => {
    setPlaybackMode(mode);
    generateAndSetQuestion(
      activeIntervals,
      mode,
      minRootMidi,
      maxRootMidi,
      false,
      question.code,
      question.id + 1,
    );
  };

  const handleMinRootChange = (nextMin: number) => {
    const clampedMax = nextMin > maxRootMidi ? nextMin : maxRootMidi;
    setMinRootMidi(nextMin);
    if (clampedMax !== maxRootMidi) {
      setMaxRootMidi(clampedMax);
    }
    generateAndSetQuestion(
      activeIntervals,
      playbackMode,
      nextMin,
      clampedMax,
      false,
      question.code,
      question.id + 1,
    );
  };

  const handleMaxRootChange = (nextMax: number) => {
    const clampedMin = nextMax < minRootMidi ? nextMax : minRootMidi;
    setMaxRootMidi(nextMax);
    if (clampedMin !== minRootMidi) {
      setMinRootMidi(clampedMin);
    }
    generateAndSetQuestion(
      activeIntervals,
      playbackMode,
      clampedMin,
      nextMax,
      false,
      question.code,
      question.id + 1,
    );
  };

  const handleAnswer = (guess: IntervalCode) => {
    if (questionStatus !== 'unanswered') return;
    setSelectedGuess(guess);
    setQuestionStatus(guess === question.code ? 'correct' : 'incorrect');
    setStats((prev) => recordAnswer(prev, question.code, guess));
  };

  const handleReveal = () => {
    if (questionStatus !== 'unanswered') return;
    setQuestionStatus('revealed');
  };

  const handleNextQuestion = () => {
    generateAndSetQuestion(
      activeIntervals,
      playbackMode,
      minRootMidi,
      maxRootMidi,
      true,
      question.code,
      question.id + 1,
    );
  };

  const handleResetStats = () => {
    setStats(createEmptyStats());
  };

  const sandboxNotes = useMemo(() => {
    const res = buildIntervalNotes(sandboxRootMidi, sandboxInterval, sandboxDirection);
    if (res.ok) return res.data;
    return question;
  }, [question, sandboxDirection, sandboxInterval, sandboxRootMidi]);

  const handleSandboxSelectInterval = (code: IntervalCode) => {
    setSandboxInterval(code);
    const res = buildIntervalNotes(sandboxRootMidi, code, sandboxDirection);
    if (res.ok) {
      playIntervalNotes(res.data);
    }
  };

  const fmtHz = useCallback(
    (hz: number) =>
      formatNumber(lang, hz, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    [lang],
  );

  const fmtRatio = useCallback(
    (ratio: number) =>
      formatNumber(lang, ratio, { minimumFractionDigits: 4, maximumFractionDigits: 4 }),
    [lang],
  );

  const statsSummary = useMemo(() => {
    return `${ui.copiedSummaryTitle}: ${stats.correct} / ${stats.total} (${formatNumber(lang, accuracyPct)}%), ${ui.currentStreakLabel}: ${formatNumber(lang, stats.currentStreak)}, ${ui.bestStreakLabel}: ${formatNumber(lang, stats.bestStreak)}`;
  }, [
    accuracyPct,
    lang,
    stats.bestStreak,
    stats.correct,
    stats.currentStreak,
    stats.total,
    ui.bestStreakLabel,
    ui.copiedSummaryTitle,
    ui.currentStreakLabel,
  ]);

  const breakdownRows = useMemo(() => {
    return INTERVAL_CODES.filter((code) => stats.byInterval[code].attempts > 0).map((code) => {
      const bucket = stats.byInterval[code];
      return {
        code,
        attempts: bucket.attempts,
        correct: bucket.correct,
        accuracy: getAccuracyPct(bucket.correct, bucket.attempts),
      };
    });
  }, [stats.byInterval]);

  const answerIsVisible = questionStatus !== 'unanswered';
  const playbackDirectionLabel = ui[DIRECTION_UI_KEY[question.direction]];

  return (
    <div className="stack">
      <div className="actions" role="tablist" aria-label={ui.modeTabsAria}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'quiz'}
          className={tab === 'quiz' ? 'btn primary' : 'btn'}
          onClick={() => {
            stopAudio();
            setTab('quiz');
          }}
        >
          <IconMusic size={18} aria-hidden />
          {ui.tabQuiz}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'sandbox'}
          className={tab === 'sandbox' ? 'btn primary' : 'btn'}
          onClick={() => {
            stopAudio();
            setTab('sandbox');
          }}
        >
          <IconPlayerPlay size={18} aria-hidden />
          {ui.tabSandbox}
        </button>
      </div>

      {tab === 'quiz' ? (
        <div className="split">
          <div className="stack">
            <h2>{ui.settingsHeading}</h2>

            <div className="panel stack">
              <div className="stack">
                <span className="meta">{ui.difficultyLabel}</span>
                <div className="actions">
                  {(['beginner', 'intermediate', 'all'] as const).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={currentPreset === preset ? 'btn primary' : 'btn'}
                      aria-pressed={currentPreset === preset}
                      onClick={() => handlePresetClick(preset)}
                    >
                      {ui[PRESET_UI_KEY[preset]]}
                    </button>
                  ))}
                  {currentPreset === 'custom' && (
                    <span className="meta" aria-live="polite">
                      {ui.presetCustom} ({formatNumber(lang, activeIntervals.length)})
                    </span>
                  )}
                </div>
              </div>

              <div className="stack">
                <span className="meta">{ui.activeIntervalsLabel}</span>
                <div className="actions">
                  {INTERVAL_CODES.map((code) => {
                    const isActive = activeIntervals.includes(code);
                    return (
                      <button
                        key={code}
                        type="button"
                        className="btn"
                        aria-pressed={isActive}
                        aria-label={getIntervalButtonLabel(code, ui)}
                        onClick={() => handleToggleInterval(code)}
                        style={{
                          padding: '0.35rem 0.65rem',
                          fontWeight: isActive ? 700 : 500,
                          opacity: isActive ? 1 : 0.65,
                          borderColor: isActive ? 'var(--accent, currentColor)' : undefined,
                        }}
                      >
                        <span dir="ltr">{code}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="meta">{ui.minIntervalsNote}</p>
              </div>

              {settingsError && <p role="alert">{settingsError}</p>}
            </div>

            <div className="panel stack">
              <div className="stack">
                <span className="meta">{ui.playbackModeLabel}</span>
                <div className="actions">
                  {PLAYBACK_MODES.map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      className={playbackMode === mode ? 'btn primary' : 'btn'}
                      aria-pressed={playbackMode === mode}
                      onClick={() => handlePlaybackModeChange(mode)}
                    >
                      {ui[DIRECTION_UI_KEY[mode]]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="stack">
                <span className="meta">{ui.waveformLabel}</span>
                <div className="actions">
                  {SYNTH_WAVEFORMS.map((wf) => (
                    <button
                      key={wf}
                      type="button"
                      className={waveform === wf ? 'btn primary' : 'btn'}
                      aria-pressed={waveform === wf}
                      onClick={() => setWaveform(wf)}
                    >
                      {ui[WAVEFORM_UI_KEY[wf]]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pair">
                <label className="range">
                  <span className="row">
                    {ui.durationLabel}
                    <strong dir="ltr">
                      {formatNumber(lang, noteDurationSec, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{' '}
                      {ui.secUnit}
                    </strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.durationLabel}
                    min={MIN_NOTE_DURATION_SEC}
                    max={MAX_NOTE_DURATION_SEC}
                    step={0.05}
                    value={noteDurationSec}
                    onChange={(e) => setNoteDurationSec(Number(e.target.value))}
                  />
                </label>

                <label className="range">
                  <span className="row">
                    {ui.volumeLabel}
                    <strong dir="ltr">{formatNumber(lang, volumePct)}%</strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.volumeLabel}
                    min={MIN_VOLUME_PCT}
                    max={MAX_VOLUME_PCT}
                    step={1}
                    value={volumePct}
                    onChange={(e) => setVolumePct(Number(e.target.value))}
                  />
                </label>
              </div>

              <div className="stack">
                <span className="meta">{ui.rootRangeLabel}</span>
                <div className="pair">
                  <label>
                    {ui.minRootLabel}
                    <select
                      value={minRootMidi}
                      onChange={(e) => handleMinRootChange(Number(e.target.value))}
                    >
                      {rootOptions.map((note) => (
                        <option key={note.midi} value={note.midi}>
                          {note.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {ui.maxRootLabel}
                    <select
                      value={maxRootMidi}
                      onChange={(e) => handleMaxRootChange(Number(e.target.value))}
                    >
                      {rootOptions.map((note) => (
                        <option key={note.midi} value={note.midi}>
                          {note.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              <label className="row" style={{ cursor: 'pointer', justifyContent: 'flex-start', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={showHints}
                  onChange={(e) => setShowHints(e.target.checked)}
                />
                <span>{ui.showHintsLabel}</span>
              </label>
            </div>
          </div>

          <div className="stack">
            <div className="panel stack">
              <div className="row">
                <h2>{ui.quizHeading}</h2>
                <span className="meta">
                  {ui.questionCounterLabel} #{formatNumber(lang, question.id)}
                </span>
              </div>

              <div className="actions">
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => playIntervalNotes(question)}
                >
                  <IconPlayerPlay size={18} aria-hidden />
                  {ui.playButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => playIntervalNotes(question)}
                >
                  <IconRefresh size={18} aria-hidden />
                  {ui.replayButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={questionStatus !== 'unanswered'}
                  onClick={handleReveal}
                >
                  <IconEye size={18} aria-hidden />
                  {ui.revealButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={handleNextQuestion}
                >
                  <IconPlayerTrackNext size={18} aria-hidden />
                  {ui.nextButton}
                </button>
              </div>

              <p className="meta" aria-live="polite">
                {isPlaying ? ui.playingStatus : ui.readyStatus} · {playbackDirectionLabel}
              </p>

              {audioUnavailable && (
                <p role="note" className="meta">
                  {ui.audioUnavailable}
                </p>
              )}

              <div
                className="panel stack"
                aria-live="polite"
                style={{
                  borderColor:
                    questionStatus === 'correct'
                      ? 'var(--accent, currentColor)'
                      : undefined,
                }}
              >
                {questionStatus === 'unanswered' ? (
                  <p className="meta">{ui.feedbackPrompt}</p>
                ) : (
                  <>
                    <div className="row">
                      <strong>
                        {questionStatus === 'correct' && (
                          <>
                            <IconCheck
                              size={18}
                              aria-hidden
                              style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.35rem' }}
                            />
                            {ui.feedbackCorrect}
                          </>
                        )}
                        {questionStatus === 'incorrect' && (
                          <>
                            <IconX
                              size={18}
                              aria-hidden
                              style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.35rem' }}
                            />
                            {ui.feedbackIncorrect}
                          </>
                        )}
                        {questionStatus === 'revealed' && ui.feedbackRevealed}
                      </strong>
                      <code className="output" dir="ltr">
                        {question.code}
                      </code>
                    </div>

                    <div className="pair">
                      <div>
                        <span className="meta">{ui.correctAnswerLabel}</span>
                        <div>
                          <strong>
                            {getIntervalName(question.code, ui)} (
                            {formatSemitones(question.semitones, lang, ui)})
                          </strong>
                        </div>
                      </div>
                      <div>
                        <span className="meta">{ui.notesPlayedLabel}</span>
                        <div>
                          <code className="output" dir="ltr">
                            {question.first.name}{' '}
                            {question.direction === 'harmonic' ? '+' : '→'}{' '}
                            {question.second.name}
                          </code>
                        </div>
                      </div>
                    </div>

                    <p className="meta" dir="ltr">
                      {fmtHz(question.first.hz)} {ui.hzUnit}{' '}
                      {question.direction === 'harmonic' ? '+' : '→'}{' '}
                      {fmtHz(question.second.hz)} {ui.hzUnit} · {ui.ratioLabel}:{' '}
                      {fmtRatio(question.ratio)}
                    </p>

                    {questionStatus === 'incorrect' && selectedGuess && (
                      <p className="meta">
                        {ui.yourGuessLabel}:{' '}
                        <strong>
                          {selectedGuess} — {getIntervalName(selectedGuess, ui)}
                        </strong>
                      </p>
                    )}

                    {showHints && (
                      <p className="meta">
                        {ui.songHintLabel}: <strong>{getIntervalHint(question.code, ui)}</strong>
                      </p>
                    )}
                  </>
                )}
              </div>

              <div className="stack">
                <span className="meta">{ui.chooseAnswerLabel}</span>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))',
                    gap: '0.5rem',
                  }}
                >
                  {activeIntervals.map((code) => {
                    const isCorrectChoice = answerIsVisible && code === question.code;
                    const isWrongChoice =
                      questionStatus === 'incorrect' && code === selectedGuess;
                    return (
                      <button
                        key={code}
                        type="button"
                        className={isCorrectChoice ? 'btn primary' : 'btn'}
                        disabled={answerIsVisible}
                        onClick={() => handleAnswer(code)}
                        style={{
                          flexDirection: 'column',
                          alignItems: 'flex-start',
                          gap: '0.15rem',
                          padding: '0.6rem 0.75rem',
                          textAlign: 'start',
                          whiteSpace: 'normal',
                          opacity:
                            answerIsVisible && !isCorrectChoice && !isWrongChoice ? 0.6 : 1,
                        }}
                      >
                        <span className="row" style={{ width: '100%', gap: '0.35rem' }}>
                          <strong dir="ltr">{code}</strong>
                          <span className="meta" dir="ltr">
                            +{formatNumber(lang, getIntervalDef(code).semitones)}
                          </span>
                        </span>
                        <span style={{ fontSize: '0.88rem' }}>{getIntervalName(code, ui)}</span>
                        {showHints && (
                          <span className="meta" style={{ fontSize: '0.75rem', lineHeight: 1.25 }}>
                            {getIntervalHint(code, ui)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="panel stack">
              <div className="row">
                <h2>{ui.statsHeading}</h2>
                <div className="actions">
                  <Copy text={statsSummary} common={common}>
                    {ui.copyStatsButton}
                  </Copy>
                  <button
                    type="button"
                    className="btn"
                    disabled={stats.total === 0}
                    onClick={handleResetStats}
                  >
                    <IconRestore size={17} aria-hidden />
                    {ui.resetStatsButton}
                  </button>
                </div>
              </div>

              <div className="pair">
                <div className="stat" dir="ltr">
                  <strong>
                    {formatNumber(lang, stats.correct)} / {formatNumber(lang, stats.total)}
                  </strong>
                  <span>{ui.scoreLabel}</span>
                </div>
                <div className="stat" dir="ltr">
                  <strong>{formatNumber(lang, accuracyPct)}%</strong>
                  <span>{ui.accuracyLabel}</span>
                </div>
                <div className="stat" dir="ltr">
                  <strong>{formatNumber(lang, stats.currentStreak)}</strong>
                  <span>{ui.currentStreakLabel}</span>
                </div>
                <div className="stat" dir="ltr">
                  <strong>{formatNumber(lang, stats.bestStreak)}</strong>
                  <span>{ui.bestStreakLabel}</span>
                </div>
              </div>

              <h3>{ui.breakdownHeading}</h3>
              {breakdownRows.length === 0 ? (
                <p className="meta">{ui.noAttemptsYet}</p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">{ui.colInterval}</th>
                        <th scope="col">{ui.colName}</th>
                        <th scope="col">{ui.colAttempts}</th>
                        <th scope="col">{ui.colCorrect}</th>
                        <th scope="col">{ui.colAccuracy}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {breakdownRows.map((row) => (
                        <tr key={row.code}>
                          <td>
                            <code className="output" dir="ltr">
                              {row.code}
                            </code>
                          </td>
                          <td>{getIntervalName(row.code, ui)}</td>
                          <td dir="ltr">{formatNumber(lang, row.attempts)}</td>
                          <td dir="ltr">{formatNumber(lang, row.correct)}</td>
                          <td dir="ltr">{formatNumber(lang, row.accuracy)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="split">
          <div className="panel stack">
            <h2>{ui.sandboxHeading}</h2>
            <p className="meta">{ui.sandboxHelp}</p>

            <div className="pair">
              <label>
                {ui.sandboxRootLabel}
                <select
                  value={sandboxRootMidi}
                  onChange={(e) => setSandboxRootMidi(Number(e.target.value))}
                >
                  {rootOptions.map((note) => (
                    <option key={note.midi} value={note.midi}>
                      {note.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="stack">
                <span className="meta">{ui.directionLabel}</span>
                <div className="actions">
                  {RESOLVED_DIRECTIONS.map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      className={sandboxDirection === dir ? 'btn primary' : 'btn'}
                      aria-pressed={sandboxDirection === dir}
                      onClick={() => setSandboxDirection(dir)}
                    >
                      {ui[DIRECTION_UI_KEY[dir]]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="stack">
              <span className="meta">{ui.waveformLabel}</span>
              <div className="actions">
                {SYNTH_WAVEFORMS.map((wf) => (
                  <button
                    key={wf}
                    type="button"
                    className={waveform === wf ? 'btn primary' : 'btn'}
                    aria-pressed={waveform === wf}
                    onClick={() => setWaveform(wf)}
                  >
                    {ui[WAVEFORM_UI_KEY[wf]]}
                  </button>
                ))}
              </div>
            </div>

            <div className="table-scroll" dir="ltr">
              <div
                role="group"
                aria-label={ui.keyboardAria}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(13, minmax(40px, 1fr))',
                  gap: '0.25rem',
                  minWidth: '540px',
                  padding: '0.5rem 0',
                }}
              >
                {INTERVAL_CODES.map((code) => {
                  const def = getIntervalDef(code);
                  const note = midiToNoteData(sandboxRootMidi + def.semitones);
                  const isRoot = def.semitones === 0;
                  const isTarget = code === sandboxInterval;
                  const isBlack = isBlackKeyMidi(note.midi);

                  return (
                    <button
                      key={code}
                      type="button"
                      aria-pressed={isTarget}
                      aria-label={`${code} ${getIntervalName(code, ui)} ${note.name}`}
                      onClick={() => handleSandboxSelectInterval(code)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        minHeight: isBlack ? '112px' : '144px',
                        padding: '0.45rem 0.2rem',
                        borderRadius: '0.45rem',
                        border:
                          isTarget || isRoot
                            ? '2px solid var(--accent, #2563eb)'
                            : '1px solid var(--border, #94a3b8)',
                        background: isTarget
                          ? 'var(--accent, #2563eb)'
                          : isBlack
                            ? '#1e293b'
                            : '#f8fafc',
                        color: isTarget || isBlack ? '#ffffff' : '#0f172a',
                        cursor: 'pointer',
                        font: 'inherit',
                        fontSize: '0.78rem',
                        fontWeight: isTarget || isRoot ? 700 : 500,
                      }}
                    >
                      <span>{code}</span>
                      <span style={{ opacity: 0.9 }}>{note.name}</span>
                      <span style={{ fontSize: '0.7rem', opacity: 0.8 }}>
                        {isRoot ? ui.rootBadge : isTarget ? ui.targetBadge : `+${def.semitones}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <p className="meta">{ui.playSingleNoteHint}</p>

            {audioUnavailable && (
              <p role="note" className="meta">
                {ui.audioUnavailable}
              </p>
            )}
          </div>

          <div className="panel stack">
            <h2>{ui.intervalDetailsHeading}</h2>
            <div className="row">
              <strong style={{ fontSize: '1.25rem' }}>
                {getIntervalName(sandboxInterval, ui)}
              </strong>
              <code className="output" dir="ltr">
                {sandboxInterval}
              </code>
            </div>

            <div className="pair">
              <div className="stat" dir="ltr">
                <strong>
                  {sandboxNotes.first.name}{' '}
                  {sandboxNotes.direction === 'harmonic' ? '+' : '→'}{' '}
                  {sandboxNotes.second.name}
                </strong>
                <span>{ui.notesPlayedLabel}</span>
              </div>
              <div className="stat" dir="ltr">
                <strong>{formatNumber(lang, sandboxNotes.semitones)}</strong>
                <span>{ui.semitonesUnit}</span>
              </div>
            </div>

            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <th scope="row">{ui.notesPlayedLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {fmtHz(sandboxNotes.first.hz)} {ui.hzUnit}{' '}
                        {sandboxNotes.direction === 'harmonic' ? '+' : '→'}{' '}
                        {fmtHz(sandboxNotes.second.hz)} {ui.hzUnit}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.ratioLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {fmtRatio(sandboxNotes.ratio)} ({getIntervalDef(sandboxInterval).ratioLabel})
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.songHintLabel}</th>
                    <td>{getIntervalHint(sandboxInterval, ui)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                onClick={() => playIntervalNotes(sandboxNotes)}
              >
                <IconPlayerPlay size={18} aria-hidden />
                {ui.compareButton}
              </button>
            </div>

            <div className="actions">
              {INTERVAL_CODES.map((code) => (
                <button
                  key={code}
                  type="button"
                  className={sandboxInterval === code ? 'btn primary' : 'btn'}
                  aria-pressed={sandboxInterval === code}
                  aria-label={getIntervalButtonLabel(code, ui)}
                  onClick={() => handleSandboxSelectInterval(code)}
                >
                  <span dir="ltr">{code}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
