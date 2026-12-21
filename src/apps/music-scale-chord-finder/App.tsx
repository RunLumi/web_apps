import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconArrowsExchange,
  IconMusic,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconVolume,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_A4_HZ,
  DEFAULT_BPM,
  DEFAULT_VOLUME_PCT,
  MAX_A4_HZ,
  MAX_BPM,
  MAX_VOLUME_PCT,
  MIN_A4_HZ,
  MIN_BPM,
  MIN_VOLUME_PCT,
  PIANO_END_MIDI,
  PIANO_START_MIDI,
  PROGRESSIONS,
  ROOT_OPTIONS,
  SCALE_SPECS,
  buildCircleOfFifths,
  buildDiatonicChords,
  buildPianoKeys,
  buildScaleNotes,
  formatSummaryExport,
  getCircleIndexForKey,
  getKeyRelationships,
  getNoteName,
  getScaleSpec,
  midiToFreqHz,
  midiToNoteWithOctave,
  normalizePitchClass,
  resolveProgression,
  shouldUseFlats,
  validateA4Hz,
  validateTempo,
  validateVolume,
  type AccidentalMode,
  type ChordViewMode,
  type DiatonicChord,
  type PlayStyle,
  type ProgressionId,
  type ScaleId,
} from './theory';

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

type LastPlayedNote = {
  label: string;
  freqHz: number;
  midi: number;
};

const SCALE_UI_KEY: Record<ScaleId, string> = {
  major: 'scaleMajor',
  'natural-minor': 'scaleNaturalMinor',
  'harmonic-minor': 'scaleHarmonicMinor',
  'melodic-minor': 'scaleMelodicMinor',
  dorian: 'scaleDorian',
  phrygian: 'scalePhrygian',
  lydian: 'scaleLydian',
  mixolydian: 'scaleMixolydian',
  locrian: 'scaleLocrian',
  'major-pentatonic': 'scaleMajorPentatonic',
  'minor-pentatonic': 'scaleMinorPentatonic',
  blues: 'scaleBlues',
  'whole-tone': 'scaleWholeTone',
  diminished: 'scaleDiminished',
};

const ACCIDENTAL_UI_KEY: Record<AccidentalMode, string> = {
  auto: 'accidentalAuto',
  sharps: 'accidentalSharps',
  flats: 'accidentalFlats',
};

const PLAY_STYLE_UI_KEY: Record<PlayStyle, string> = {
  strum: 'styleStrum',
  arpeggio: 'styleArpeggio',
  block: 'styleBlock',
};

const WHITE_KEY_W = 50;
const WHITE_KEY_H = 180;
const WHITE_KEY_COUNT = 14;
const PIANO_SVG_W = WHITE_KEY_W * WHITE_KEY_COUNT; // 700
const PIANO_SVG_H = 186;
const BLACK_KEY_W = 32;
const BLACK_KEY_H = 108;

const CIRCLE_SIZE = 360;
const CIRCLE_CX = CIRCLE_SIZE / 2;
const CIRCLE_CY = CIRCLE_SIZE / 2;
const CIRCLE_OUTER_R = 166;
const CIRCLE_MID_R = 112;
const CIRCLE_INNER_R = 64;

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function buildRingWedgePath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number,
): string {
  const outerStart = polarToCartesian(cx, cy, outerR, startDeg);
  const outerEnd = polarToCartesian(cx, cy, outerR, endDeg);
  const innerEnd = polarToCartesian(cx, cy, innerR, endDeg);
  const innerStart = polarToCartesian(cx, cy, innerR, startDeg);
  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 0 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 0 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function formatKeySignature(accidentals: number, ui: AppProps['ui'], lang: AppProps['lang']): string {
  if (accidentals === 0) return ui.sigNatural;
  if (accidentals > 0) return `${formatNumber(lang, accidentals)} ${ui.sigSharpsSuffix}`;
  return `${formatNumber(lang, Math.abs(accidentals))} ${ui.sigFlatsSuffix}`;
}

function getScaleLabel(scaleId: ScaleId, ui: AppProps['ui']): string {
  return ui[SCALE_UI_KEY[scaleId]] ?? scaleId;
}

function schedulePianoNote(
  ctx: AudioContext,
  freqHz: number,
  startTime: number,
  durationSec: number,
  gainLevel: number,
): void {
  if (gainLevel <= 0.0005) return;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(4800, freqHz * 6.5), startTime);
  filter.frequency.exponentialRampToValueAtTime(
    Math.max(260, Math.min(2000, freqHz * 2.1)),
    startTime + durationSec,
  );
  filter.Q.setValueAtTime(0.8, startTime);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(gainLevel, startTime + 0.007);
  env.gain.exponentialRampToValueAtTime(Math.max(0.0001, gainLevel * 0.42), startTime + Math.min(0.22, durationSec * 0.35));
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  const oscFund = ctx.createOscillator();
  oscFund.type = 'triangle';
  oscFund.frequency.setValueAtTime(freqHz, startTime);

  const fundGain = ctx.createGain();
  fundGain.gain.setValueAtTime(0.72, startTime);

  const oscHarm = ctx.createOscillator();
  oscHarm.type = 'sine';
  oscHarm.frequency.setValueAtTime(freqHz * 2, startTime);

  const harmGain = ctx.createGain();
  harmGain.gain.setValueAtTime(0.24, startTime);
  harmGain.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec * 0.55);

  const oscBody = ctx.createOscillator();
  oscBody.type = 'sine';
  oscBody.frequency.setValueAtTime(freqHz * 3, startTime);

  const bodyGain = ctx.createGain();
  bodyGain.gain.setValueAtTime(0.06, startTime);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec * 0.25);

  oscFund.connect(fundGain);
  oscHarm.connect(harmGain);
  oscBody.connect(bodyGain);
  fundGain.connect(filter);
  harmGain.connect(filter);
  bodyGain.connect(filter);
  filter.connect(env);
  env.connect(ctx.destination);

  const stopAt = startTime + durationSec + 0.04;
  oscFund.start(startTime);
  oscHarm.start(startTime);
  oscBody.start(startTime);
  oscFund.stop(stopAt);
  oscHarm.stop(stopAt);
  oscBody.stop(stopAt);
}

export default function App({ lang, ui, common }: AppProps) {
  const [rootPc, setRootPc] = useState<number>(0); // C
  const [scaleId, setScaleId] = useState<ScaleId>('major');
  const [accidentalMode, setAccidentalMode] = useState<AccidentalMode>('auto');
  const [chordMode, setChordMode] = useState<ChordViewMode>('triad');
  const [selectedChordIdx, setSelectedChordIdx] = useState<number | null>(0);
  const [playStyle, setPlayStyle] = useState<PlayStyle>('strum');
  const [progressionId, setProgressionId] = useState<ProgressionId>('pop-axis');

  const [volumePct, setVolumePct] = useState<number>(DEFAULT_VOLUME_PCT);
  const [volumeError, setVolumeError] = useState<string | null>(null);

  const [bpmInput, setBpmInput] = useState<string>(String(DEFAULT_BPM));
  const [bpm, setBpm] = useState<number>(DEFAULT_BPM);
  const [bpmError, setBpmError] = useState<string | null>(null);

  const [a4Input, setA4Input] = useState<string>(String(DEFAULT_A4_HZ));
  const [a4Hz, setA4Hz] = useState<number>(DEFAULT_A4_HZ);
  const [a4Error, setA4Error] = useState<string | null>(null);

  const [activeMidis, setActiveMidis] = useState<number[]>([]);
  const [lastNote, setLastNote] = useState<LastPlayedNote | null>(null);
  const [isPlayingScale, setIsPlayingScale] = useState<boolean>(false);
  const [isLoopingProg, setIsLoopingProg] = useState<boolean>(false);
  const [activeProgStep, setActiveProgStep] = useState<number>(-1);
  const [audioFallback, setAudioFallback] = useState<boolean>(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const timeoutsRef = useRef<number[]>([]);
  const loopIntervalRef = useRef<number | null>(null);
  const loopStepRef = useRef<number>(0);

  const ensureAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') {
      setAudioFallback(true);
      return null;
    }
    const AudioCtx = window.AudioContext || (window as AudioWindow).webkitAudioContext;
    if (!AudioCtx) {
      setAudioFallback(true);
      return null;
    }
    try {
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      setAudioFallback(false);
      return ctx;
    } catch {
      setAudioFallback(true);
      return null;
    }
  }, []);

  const clearPlaybackTimers = useCallback(() => {
    for (const id of timeoutsRef.current) {
      window.clearTimeout(id);
    }
    timeoutsRef.current = [];
    if (loopIntervalRef.current !== null) {
      window.clearInterval(loopIntervalRef.current);
      loopIntervalRef.current = null;
    }
  }, []);

  const stopAllPlayback = useCallback(() => {
    clearPlaybackTimers();
    setIsPlayingScale(false);
    setIsLoopingProg(false);
    setActiveProgStep(-1);
    setActiveMidis([]);
  }, [clearPlaybackTimers]);

  useEffect(() => {
    return () => {
      clearPlaybackTimers();
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      if (ctx && ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
    };
  }, [clearPlaybackTimers]);

  const useFlats = useMemo(
    () => shouldUseFlats(rootPc, scaleId, accidentalMode),
    [accidentalMode, rootPc, scaleId],
  );
  const rootName = useMemo(() => getNoteName(rootPc, useFlats), [rootPc, useFlats]);
  const scaleSpec = useMemo(() => getScaleSpec(scaleId), [scaleId]);
  const scaleLabel = getScaleLabel(scaleId, ui);

  const pianoKeys = useMemo(
    () => buildPianoKeys(PIANO_START_MIDI, PIANO_END_MIDI, a4Hz),
    [a4Hz],
  );
  const whiteKeys = useMemo(() => pianoKeys.filter((k) => !k.isBlack), [pianoKeys]);
  const blackKeys = useMemo(() => pianoKeys.filter((k) => k.isBlack), [pianoKeys]);

  const scaleNotes = useMemo(
    () => buildScaleNotes(rootPc, scaleId, accidentalMode, a4Hz, PIANO_START_MIDI),
    [a4Hz, accidentalMode, rootPc, scaleId],
  );

  const scalePitchClasses = useMemo(
    () => new Set<number>(scaleNotes.map((n) => n.pitchClass)),
    [scaleNotes],
  );

  const diatonicChords = useMemo(
    () => buildDiatonicChords(rootPc, scaleId, accidentalMode),
    [accidentalMode, rootPc, scaleId],
  );

  const activeChord: DiatonicChord | null = useMemo(() => {
    if (selectedChordIdx === null || selectedChordIdx < 0 || selectedChordIdx >= diatonicChords.length) {
      return null;
    }
    return diatonicChords[selectedChordIdx];
  }, [diatonicChords, selectedChordIdx]);

  const chordMidisSet = useMemo(() => {
    if (!activeChord) return new Set<number>();
    const list = chordMode === 'seventh' ? activeChord.seventhMidis : activeChord.triadMidis;
    return new Set<number>(list);
  }, [activeChord, chordMode]);

  const progressionSteps = useMemo(
    () => resolveProgression(rootPc, scaleId, progressionId, chordMode, accidentalMode),
    [accidentalMode, chordMode, progressionId, rootPc, scaleId],
  );

  const relationships = useMemo(
    () => getKeyRelationships(rootPc, scaleId, accidentalMode),
    [accidentalMode, rootPc, scaleId],
  );

  const circleSlices = useMemo(
    () => buildCircleOfFifths(useFlats),
    [useFlats],
  );

  const activeCircleIndex = useMemo(
    () => getCircleIndexForKey(rootPc, scaleId),
    [rootPc, scaleId],
  );

  const isMinorActive = scaleSpec.relativeQuality === 'minor';

  const exportText = useMemo(
    () =>
      formatSummaryExport({
        rootName,
        scaleLabel,
        notes: scaleNotes,
        chords: diatonicChords,
        chordMode,
        stepFormula: scaleSpec.stepFormula,
      }),
    [chordMode, diatonicChords, rootName, scaleLabel, scaleNotes, scaleSpec.stepFormula],
  );

  const flashMidis = useCallback((midis: number[], holdMs: number) => {
    setActiveMidis(midis);
    const id = window.setTimeout(() => {
      setActiveMidis((prev) => prev.filter((m) => !midis.includes(m)));
    }, holdMs);
    timeoutsRef.current.push(id);
  }, []);

  const playSingleNote = useCallback(
    (midi: number) => {
      const freqHz = midiToFreqHz(midi, a4Hz);
      const label = midiToNoteWithOctave(midi, useFlats);
      setLastNote({ label, freqHz, midi });
      flashMidis([midi], 360);

      const ctx = ensureAudioContext();
      if (!ctx || volumePct <= 0) return;
      const gain = (volumePct / 100) * 0.28;
      schedulePianoNote(ctx, freqHz, ctx.currentTime + 0.005, 0.95, gain);
    },
    [a4Hz, ensureAudioContext, flashMidis, useFlats, volumePct],
  );

  const playChordMidis = useCallback(
    (midis: number[], style: PlayStyle, durationSec = 1.25) => {
      if (midis.length === 0) return;
      const staggerSec = style === 'arpeggio' ? 0.14 : style === 'strum' ? 0.042 : 0;
      const ctx = ensureAudioContext();
      const baseTime = ctx ? ctx.currentTime + 0.01 : 0;
      const gainPerVoice = ((volumePct / 100) * 0.34) / Math.max(2, Math.sqrt(midis.length));

      midis.forEach((midi, idx) => {
        const delaySec = idx * staggerSec;
        const freqHz = midiToFreqHz(midi, a4Hz);
        if (ctx && volumePct > 0) {
          schedulePianoNote(
            ctx,
            freqHz,
            baseTime + delaySec,
            Math.max(0.45, durationSec - delaySec * 0.25),
            gainPerVoice,
          );
        }
        const delayMs = Math.round(delaySec * 1000);
        const timerId = window.setTimeout(() => {
          flashMidis([midi], Math.round(durationSec * 650));
          if (idx === 0) {
            setLastNote({
              label: midiToNoteWithOctave(midi, useFlats),
              freqHz,
              midi,
            });
          }
        }, delayMs);
        timeoutsRef.current.push(timerId);
      });
    },
    [a4Hz, ensureAudioContext, flashMidis, useFlats, volumePct],
  );

  const handleChordCardClick = useCallback(
    (idx: number) => {
      stopAllPlayback();
      setSelectedChordIdx(idx);
      const chord = diatonicChords[idx];
      if (!chord) return;
      const midis = chordMode === 'seventh' ? chord.seventhMidis : chord.triadMidis;
      playChordMidis(midis, playStyle, 1.35);
    },
    [chordMode, diatonicChords, playChordMidis, playStyle, stopAllPlayback],
  );

  const handlePlayScale = useCallback(() => {
    if (isPlayingScale) {
      stopAllPlayback();
      return;
    }
    stopAllPlayback();
    setIsPlayingScale(true);

    const ascMidis = scaleNotes.map((n) => n.midi);
    const octaveTop = ascMidis[0] + 12;
    const sequence = octaveTop <= PIANO_END_MIDI ? [...ascMidis, octaveTop] : ascMidis;
    const stepMs = 270;
    const ctx = ensureAudioContext();
    const startSec = ctx ? ctx.currentTime + 0.02 : 0;
    const gain = (volumePct / 100) * 0.26;

    sequence.forEach((midi, idx) => {
      const freqHz = midiToFreqHz(midi, a4Hz);
      if (ctx && volumePct > 0) {
        schedulePianoNote(ctx, freqHz, startSec + (idx * stepMs) / 1000, 0.55, gain);
      }
      const tid = window.setTimeout(() => {
        flashMidis([midi], 240);
        setLastNote({
          label: midiToNoteWithOctave(midi, useFlats),
          freqHz,
          midi,
        });
      }, idx * stepMs);
      timeoutsRef.current.push(tid);
    });

    const endId = window.setTimeout(() => {
      setIsPlayingScale(false);
    }, sequence.length * stepMs + 120);
    timeoutsRef.current.push(endId);
  }, [a4Hz, ensureAudioContext, flashMidis, isPlayingScale, scaleNotes, stopAllPlayback, useFlats, volumePct]);

  const handleToggleProgression = useCallback(() => {
    if (isLoopingProg) {
      stopAllPlayback();
      return;
    }
    stopAllPlayback();
    if (progressionSteps.length === 0) return;

    setIsLoopingProg(true);
    loopStepRef.current = 0;
    const chordDurationMs = Math.max(550, Math.round((60 / bpm) * 1000 * 2)); // 2 beats per chord

    const playStep = () => {
      const stepIdx = loopStepRef.current % progressionSteps.length;
      const step = progressionSteps[stepIdx];
      setActiveProgStep(stepIdx);
      setSelectedChordIdx(step.degreeIndex < diatonicChords.length ? step.degreeIndex : null);
      playChordMidis(step.midis, playStyle, Math.max(0.65, chordDurationMs / 1000));
      loopStepRef.current += 1;
    };

    playStep();
    loopIntervalRef.current = window.setInterval(playStep, chordDurationMs);
  }, [bpm, diatonicChords.length, isLoopingProg, playChordMidis, playStyle, progressionSteps, stopAllPlayback]);

  // Reset chord selection index safely if switching to a scale with fewer chords
  useEffect(() => {
    setSelectedChordIdx((prev) => {
      if (prev === null) return null;
      return prev < diatonicChords.length ? prev : 0;
    });
  }, [diatonicChords.length]);

  // Stop progression loop when key/scale/mode changes mid-loop to keep audio synced
  useEffect(() => {
    if (isLoopingProg) {
      stopAllPlayback();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootPc, scaleId, progressionId, chordMode, bpm]);

  const handleVolumeChange = (raw: string) => {
    const num = Number(raw);
    const res = validateVolume(num);
    if (!res.ok) {
      setVolumeError(ui[res.errorKey]);
      return;
    }
    setVolumeError(null);
    setVolumePct(res.value);
  };

  const handleBpmChange = (raw: string) => {
    setBpmInput(raw);
    if (!raw.trim()) {
      setBpmError(ui.errTempoBounds);
      return;
    }
    const res = validateTempo(Number(raw));
    if (!res.ok) {
      setBpmError(ui[res.errorKey]);
      return;
    }
    setBpmError(null);
    setBpm(res.value);
  };

  const handleA4Change = (raw: string) => {
    setA4Input(raw);
    if (!raw.trim()) {
      setA4Error(ui.errA4Bounds);
      return;
    }
    const res = validateA4Hz(Number(raw));
    if (!res.ok) {
      setA4Error(ui[res.errorKey]);
      return;
    }
    setA4Error(null);
    setA4Hz(res.value);
  };

  const handleJumpKey = (pc: number, nextScale: ScaleId) => {
    stopAllPlayback();
    setRootPc(normalizePitchClass(pc));
    setScaleId(nextScale);
    setSelectedChordIdx(0);
  };

  const majorMinorScales = SCALE_SPECS.filter((s) => s.category === 'major-minor');
  const modeScales = SCALE_SPECS.filter((s) => s.category === 'mode');
  const pentatonicScales = SCALE_SPECS.filter((s) => s.category === 'pentatonic-blues');
  const symmetricScales = SCALE_SPECS.filter((s) => s.category === 'symmetric');

  const activeMidiSet = useMemo(() => new Set<number>(activeMidis), [activeMidis]);

  return (
    <div className="stack">
      {/* KPI summary strip */}
      <div className="panel row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div className="stat">
          <strong>
            {rootName} {scaleLabel}
          </strong>
          <span>{ui.statActiveKey}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">{scaleSpec.stepFormula}</strong>
          <span>{ui.statFormula}</span>
        </div>
        <div className="stat">
          <strong>{formatKeySignature(relationships.keySignatureAccidentals, ui, lang)}</strong>
          <span>{ui.statSignature}</span>
        </div>
        <div className="stat">
          <strong>
            {relationships.relativeRootName} {getScaleLabel(relationships.relativeScaleId, ui)}
          </strong>
          <span>{ui.statRelative}</span>
        </div>
      </div>

      {/* Interactive 2-octave SVG Piano Keyboard */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div>
            <h2>
              <IconMusic
                size={18}
                aria-hidden
                style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.4rem' }}
              />
              {ui.pianoHeading}
            </h2>
            <p className="meta">{ui.pianoHint}</p>
          </div>
          <div className="actions">
            <button
              type="button"
              className={isPlayingScale ? 'btn' : 'btn primary'}
              onClick={handlePlayScale}
              aria-pressed={isPlayingScale}
            >
              {isPlayingScale ? (
                <IconPlayerStop size={17} aria-hidden />
              ) : (
                <IconPlayerPlay size={17} aria-hidden />
              )}
              {isPlayingScale ? ui.stopAudioButton : ui.playScaleButton}
            </button>
            {activeChord && (
              <button
                type="button"
                className="btn"
                onClick={() => setSelectedChordIdx(null)}
              >
                {ui.clearChordButton}
              </button>
            )}
          </div>
        </div>

        <div style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <svg
            viewBox={`0 0 ${PIANO_SVG_W} ${PIANO_SVG_H}`}
            width="100%"
            role="group"
            aria-label={ui.pianoSvgAria}
            style={{ display: 'block', minWidth: '520px', maxWidth: '100%', height: 'auto', userSelect: 'none' }}
          >
            {/* White keys */}
            {whiteKeys.map((key) => {
              const x = key.whiteIndex * WHITE_KEY_W;
              const isRoot = key.pitchClass === rootPc;
              const inScale = scalePitchClasses.has(key.pitchClass);
              const inChord = chordMidisSet.has(key.midi);
              const isPressed = activeMidiSet.has(key.midi);
              const noteLabel = useFlats ? key.flatName : key.sharpName;

              let fill = '#ffffff';
              if (isPressed) fill = '#fef08a';
              else if (inChord && isRoot) fill = '#bfdbfe';
              else if (inChord) fill = '#bae6fd';
              else if (isRoot) fill = '#dbeafe';
              else if (inScale) fill = '#f0f9ff';

              let badgeFill = 'transparent';
              if (inChord) badgeFill = '#0284c7';
              else if (isRoot) badgeFill = '#2563eb';
              else if (inScale) badgeFill = '#60a5fa';

              const showOctave = key.pitchClass === 0;
              const fullLabel = `${noteLabel}${key.octave}`;

              return (
                <g
                  key={key.midi}
                  role="button"
                  tabIndex={0}
                  aria-label={`${fullLabel} (${key.freqHz} Hz)`}
                  onClick={() => playSingleNote(key.midi)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      playSingleNote(key.midi);
                    }
                  }}
                  style={{ cursor: 'pointer', outline: 'none' }}
                >
                  <rect
                    x={x + 1}
                    y={1}
                    width={WHITE_KEY_W - 2}
                    height={WHITE_KEY_H}
                    rx={5}
                    fill={fill}
                    stroke={isPressed ? '#ca8a04' : inChord ? '#0284c7' : '#94a3b8'}
                    strokeWidth={isPressed || inChord ? 2 : 1.1}
                  />
                  {(inScale || inChord) && (
                    <circle
                      cx={x + WHITE_KEY_W / 2}
                      cy={WHITE_KEY_H - 36}
                      r={isRoot || inChord ? 9 : 6.5}
                      fill={badgeFill}
                    />
                  )}
                  <text
                    x={x + WHITE_KEY_W / 2}
                    y={WHITE_KEY_H - 12}
                    textAnchor="middle"
                    fontSize={12}
                    fontWeight={isRoot || inChord ? 700 : 500}
                    fill={isRoot || inChord ? '#0f172a' : '#475569'}
                  >
                    {showOctave ? fullLabel : noteLabel}
                  </text>
                </g>
              );
            })}

            {/* Black keys */}
            {blackKeys.map((key) => {
              const x = (key.afterWhiteIndex + 1) * WHITE_KEY_W - BLACK_KEY_W / 2;
              const isRoot = key.pitchClass === rootPc;
              const inScale = scalePitchClasses.has(key.pitchClass);
              const inChord = chordMidisSet.has(key.midi);
              const isPressed = activeMidiSet.has(key.midi);
              const noteLabel = useFlats ? key.flatName : key.sharpName;
              const fullLabel = `${noteLabel}${key.octave}`;

              let fill = '#1e293b';
              if (isPressed) fill = '#eab308';
              else if (inChord) fill = '#0369a1';
              else if (isRoot) fill = '#1d4ed8';
              else if (inScale) fill = '#334155';

              return (
                <g
                  key={key.midi}
                  role="button"
                  tabIndex={0}
                  aria-label={`${fullLabel} (${key.freqHz} Hz)`}
                  onClick={() => playSingleNote(key.midi)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      playSingleNote(key.midi);
                    }
                  }}
                  style={{ cursor: 'pointer', outline: 'none' }}
                >
                  <rect
                    x={x}
                    y={1}
                    width={BLACK_KEY_W}
                    height={BLACK_KEY_H}
                    rx={4}
                    fill={fill}
                    stroke={isPressed ? '#fef08a' : inChord ? '#38bdf8' : '#0f172a'}
                    strokeWidth={isPressed || inChord ? 1.8 : 1}
                  />
                  {(inScale || inChord || isRoot) && (
                    <circle
                      cx={x + BLACK_KEY_W / 2}
                      cy={BLACK_KEY_H - 30}
                      r={inChord || isRoot ? 6 : 4.5}
                      fill={inChord ? '#38bdf8' : isRoot ? '#93c5fd' : '#cbd5e1'}
                    />
                  )}
                  <text
                    x={x + BLACK_KEY_W / 2}
                    y={BLACK_KEY_H - 10}
                    textAnchor="middle"
                    fontSize={9.5}
                    fontWeight={inChord || isRoot ? 700 : 500}
                    fill="#f8fafc"
                  >
                    {noteLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="row" style={{ flexWrap: 'wrap', gap: '0.85rem', fontSize: '0.85rem' }}>
          <div className="row" style={{ gap: '0.9rem', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                aria-hidden
                style={{
                  width: '11px',
                  height: '11px',
                  borderRadius: '999px',
                  background: '#2563eb',
                  display: 'inline-block',
                }}
              />
              {ui.legendTonic}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                aria-hidden
                style={{
                  width: '11px',
                  height: '11px',
                  borderRadius: '999px',
                  background: '#60a5fa',
                  display: 'inline-block',
                }}
              />
              {ui.legendScale}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                aria-hidden
                style={{
                  width: '11px',
                  height: '11px',
                  borderRadius: '999px',
                  background: '#0284c7',
                  display: 'inline-block',
                }}
              />
              {ui.legendChord}
            </span>
          </div>
          <span className="meta" aria-live="polite">
            {ui.lastNoteLabel}:{' '}
            <strong dir="ltr">
              {lastNote
                ? `${lastNote.label} · ${formatNumber(lang, lastNote.freqHz, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${ui.unitHz}`
                : ui.lastNoteNone}
            </strong>
          </span>
        </div>

        {audioFallback && (
          <p className="meta" role="note">
            {ui.audioFallbackNote}
          </p>
        )}
      </div>

      {/* Diatonic Chord Strip */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div>
            <h2>
              <IconMusic
                size={18}
                aria-hidden
                style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.4rem' }}
              />
              {ui.chordsHeading}
            </h2>
            <p className="meta">{ui.chordsHint}</p>
          </div>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className={chordMode === 'triad' ? 'btn primary' : 'btn'}
              aria-pressed={chordMode === 'triad'}
              onClick={() => setChordMode('triad')}
            >
              {ui.chordModeTriad}
            </button>
            <button
              type="button"
              className={chordMode === 'seventh' ? 'btn primary' : 'btn'}
              aria-pressed={chordMode === 'seventh'}
              onClick={() => setChordMode('seventh')}
            >
              {ui.chordModeSeventh}
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))',
            gap: '0.6rem',
          }}
        >
          {diatonicChords.map((chord, idx) => {
            const isSelected = selectedChordIdx === idx;
            const roman = chordMode === 'seventh' ? chord.romanSeventh : chord.roman;
            const symbol = chordMode === 'seventh' ? chord.seventhSymbol : chord.triadSymbol;
            const notes = chordMode === 'seventh' ? chord.seventhNotes : chord.triadNotes;
            return (
              <button
                key={`${chord.rootPitchClass}-${idx}-${roman}`}
                type="button"
                className={isSelected ? 'btn primary' : 'btn'}
                aria-pressed={isSelected}
                onClick={() => handleChordCardClick(idx)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.2rem',
                  padding: '0.7rem 0.5rem',
                  textAlign: 'center',
                }}
              >
                <span dir="ltr" style={{ fontSize: '0.8rem', opacity: 0.85 }}>
                  {roman}
                </span>
                <strong dir="ltr" style={{ fontSize: '1.15rem' }}>
                  {symbol}
                </strong>
                <span dir="ltr" style={{ fontSize: '0.75rem', opacity: 0.85 }}>
                  {notes.join(' · ')}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main split layout */}
      <div className="split">
        <div className="stack">
          {/* Controls panel */}
          <div className="panel stack">
            <div>
              <h2>
                <IconAdjustments
                  size={18}
                  aria-hidden
                  style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.4rem' }}
                />
                {ui.controlsHeading}
              </h2>
              <p className="meta">{ui.controlsHint}</p>
            </div>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta">{ui.rootLabel}</span>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(60px, 1fr))',
                  gap: '0.4rem',
                }}
              >
                {ROOT_OPTIONS.map((opt) => {
                  const isActive = rootPc === opt.pitchClass;
                  const label =
                    accidentalMode === 'flats'
                      ? opt.flat
                      : accidentalMode === 'sharps'
                        ? opt.sharp
                        : opt.display;
                  return (
                    <button
                      key={opt.pitchClass}
                      type="button"
                      className={isActive ? 'btn primary' : 'btn'}
                      aria-pressed={isActive}
                      onClick={() => handleJumpKey(opt.pitchClass, scaleId)}
                      dir="ltr"
                      style={{ padding: '0.45rem 0.35rem', fontSize: '0.85rem' }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label>
              {ui.scaleLabel}
              <select
                value={scaleId}
                onChange={(e) => {
                  stopAllPlayback();
                  setScaleId(e.target.value as ScaleId);
                  setSelectedChordIdx(0);
                }}
              >
                <optgroup label={ui.groupMajorMinor}>
                  {majorMinorScales.map((s) => (
                    <option key={s.id} value={s.id}>
                      {getScaleLabel(s.id, ui)}
                    </option>
                  ))}
                </optgroup>
                <optgroup label={ui.groupModes}>
                  {modeScales.map((s) => (
                    <option key={s.id} value={s.id}>
                      {getScaleLabel(s.id, ui)}
                    </option>
                  ))}
                </optgroup>
                <optgroup label={ui.groupPentatonic}>
                  {pentatonicScales.map((s) => (
                    <option key={s.id} value={s.id}>
                      {getScaleLabel(s.id, ui)}
                    </option>
                  ))}
                </optgroup>
                <optgroup label={ui.groupSymmetric}>
                  {symmetricScales.map((s) => (
                    <option key={s.id} value={s.id}>
                      {getScaleLabel(s.id, ui)}
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.accidentalLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                {(['auto', 'sharps', 'flats'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={accidentalMode === mode ? 'btn primary' : 'btn'}
                    aria-pressed={accidentalMode === mode}
                    onClick={() => setAccidentalMode(mode)}
                  >
                    {ui[ACCIDENTAL_UI_KEY[mode]]}
                  </button>
                ))}
              </div>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.playStyleLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                {(['strum', 'arpeggio', 'block'] as const).map((style) => (
                  <button
                    key={style}
                    type="button"
                    className={playStyle === style ? 'btn primary' : 'btn'}
                    aria-pressed={playStyle === style}
                    onClick={() => setPlayStyle(style)}
                  >
                    {ui[PLAY_STYLE_UI_KEY[style]]}
                  </button>
                ))}
              </div>
            </div>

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
                onChange={(e) => handleVolumeChange(e.target.value)}
              />
            </label>
            {volumeError && <p role="alert">{volumeError}</p>}

            <div className="pair" style={{ alignItems: 'end' }}>
              <label>
                {ui.a4Label}
                <input
                  type="number"
                  min={MIN_A4_HZ}
                  max={MAX_A4_HZ}
                  step={1}
                  value={a4Input}
                  onChange={(e) => handleA4Change(e.target.value)}
                  dir="ltr"
                />
              </label>
              <div>
                <Copy text={exportText} common={common}>
                  {ui.copySummaryButton}
                </Copy>
              </div>
            </div>
            {a4Error && <p role="alert">{a4Error}</p>}
          </div>

          {/* Progression builder panel */}
          <div className="panel stack">
            <div>
              <h2>
                <IconRefresh
                  size={18}
                  aria-hidden
                  style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.4rem' }}
                />
                {ui.progressionHeading}
              </h2>
              <p className="meta">{ui.progressionHint}</p>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.progressionLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                {PROGRESSIONS.map((prog) => (
                  <button
                    key={prog.id}
                    type="button"
                    className={progressionId === prog.id ? 'btn primary' : 'btn'}
                    aria-pressed={progressionId === prog.id}
                    onClick={() => setProgressionId(prog.id)}
                    dir="ltr"
                  >
                    {prog.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${progressionSteps.length}, minmax(0, 1fr))`,
                gap: '0.5rem',
              }}
            >
              {progressionSteps.map((step) => {
                const isCurrent = isLoopingProg && activeProgStep === step.stepIndex;
                return (
                  <button
                    key={step.stepIndex}
                    type="button"
                    className={isCurrent ? 'btn primary' : 'btn'}
                    onClick={() => {
                      stopAllPlayback();
                      if (step.degreeIndex < diatonicChords.length) {
                        setSelectedChordIdx(step.degreeIndex);
                      }
                      playChordMidis(step.midis, playStyle, 1.25);
                    }}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.15rem',
                      padding: '0.6rem 0.25rem',
                    }}
                  >
                    <span dir="ltr" style={{ fontSize: '0.78rem', opacity: 0.85 }}>
                      {step.roman}
                    </span>
                    <strong dir="ltr" style={{ fontSize: '1.05rem' }}>
                      {step.symbol}
                    </strong>
                  </button>
                );
              })}
            </div>

            <div className="pair" style={{ alignItems: 'end' }}>
              <label>
                {ui.bpmLabel}
                <input
                  type="number"
                  min={MIN_BPM}
                  max={MAX_BPM}
                  step={1}
                  value={bpmInput}
                  onChange={(e) => handleBpmChange(e.target.value)}
                  dir="ltr"
                />
              </label>
              <button
                type="button"
                className={isLoopingProg ? 'btn' : 'btn primary'}
                aria-pressed={isLoopingProg}
                onClick={handleToggleProgression}
                disabled={Boolean(bpmError)}
              >
                {isLoopingProg ? (
                  <IconPlayerStop size={17} aria-hidden />
                ) : (
                  <IconPlayerPlay size={17} aria-hidden />
                )}
                {isLoopingProg ? ui.stopProgressionButton : ui.playProgressionButton}
              </button>
            </div>
            {bpmError && <p role="alert">{bpmError}</p>}
          </div>
        </div>

        {/* Right column: Circle of Fifths + Key Relationships */}
        <div className="stack">
          <div className="panel stack">
            <div>
              <h2>
                <IconArrowsExchange
                  size={18}
                  aria-hidden
                  style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.4rem' }}
                />
                {ui.circleHeading}
              </h2>
              <p className="meta">{ui.circleHint}</p>
            </div>

            <div style={{ width: '100%', maxWidth: '380px', marginInline: 'auto' }}>
              <svg
                viewBox={`0 0 ${CIRCLE_SIZE} ${CIRCLE_SIZE}`}
                width="100%"
                role="group"
                aria-label={ui.circleSvgAria}
                style={{ display: 'block', maxWidth: '100%', height: 'auto', userSelect: 'none' }}
              >
                {circleSlices.map((slice) => {
                  const startDeg = slice.angleDeg - 15;
                  const endDeg = slice.angleDeg + 15;
                  const isActiveSlice = slice.index === activeCircleIndex;
                  const isNeighbor =
                    slice.index === (activeCircleIndex + 11) % 12 ||
                    slice.index === (activeCircleIndex + 1) % 12;

                  const majorPath = buildRingWedgePath(
                    CIRCLE_CX,
                    CIRCLE_CY,
                    CIRCLE_MID_R,
                    CIRCLE_OUTER_R,
                    startDeg,
                    endDeg,
                  );
                  const minorPath = buildRingWedgePath(
                    CIRCLE_CX,
                    CIRCLE_CY,
                    CIRCLE_INNER_R,
                    CIRCLE_MID_R,
                    startDeg,
                    endDeg,
                  );

                  const majorCenter = polarToCartesian(
                    CIRCLE_CX,
                    CIRCLE_CY,
                    (CIRCLE_OUTER_R + CIRCLE_MID_R) / 2,
                    slice.angleDeg,
                  );
                  const minorCenter = polarToCartesian(
                    CIRCLE_CX,
                    CIRCLE_CY,
                    (CIRCLE_MID_R + CIRCLE_INNER_R) / 2,
                    slice.angleDeg,
                  );

                  const majorActive = isActiveSlice && !isMinorActive;
                  const minorActive = isActiveSlice && isMinorActive;
                  const majorRelative = isActiveSlice && isMinorActive;
                  const minorRelative = isActiveSlice && !isMinorActive;

                  const majorFill = majorActive
                    ? '#2563eb'
                    : majorRelative
                      ? '#bae6fd'
                      : isNeighbor
                        ? '#e0f2fe'
                        : '#f8fafc';
                  const minorFill = minorActive
                    ? '#2563eb'
                    : minorRelative
                      ? '#bae6fd'
                      : isNeighbor
                        ? '#f0f9ff'
                        : '#f1f5f9';

                  return (
                    <g key={slice.index}>
                      <g
                        role="button"
                        tabIndex={0}
                        aria-label={slice.majorName}
                        onClick={() => handleJumpKey(slice.majorPitchClass, 'major')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleJumpKey(slice.majorPitchClass, 'major');
                          }
                        }}
                        style={{ cursor: 'pointer', outline: 'none' }}
                      >
                        <path
                          d={majorPath}
                          fill={majorFill}
                          stroke="#94a3b8"
                          strokeWidth={majorActive ? 2 : 1}
                        />
                        <text
                          x={majorCenter.x}
                          y={majorCenter.y + 4.5}
                          textAnchor="middle"
                          fontSize={13}
                          fontWeight={majorActive || majorRelative ? 700 : 600}
                          fill={majorActive ? '#ffffff' : '#0f172a'}
                        >
                          {slice.majorName}
                        </text>
                      </g>

                      <g
                        role="button"
                        tabIndex={0}
                        aria-label={slice.minorName}
                        onClick={() => handleJumpKey(slice.minorPitchClass, 'natural-minor')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleJumpKey(slice.minorPitchClass, 'natural-minor');
                          }
                        }}
                        style={{ cursor: 'pointer', outline: 'none' }}
                      >
                        <path
                          d={minorPath}
                          fill={minorFill}
                          stroke="#94a3b8"
                          strokeWidth={minorActive ? 2 : 1}
                        />
                        <text
                          x={minorCenter.x}
                          y={minorCenter.y + 3.5}
                          textAnchor="middle"
                          fontSize={10.5}
                          fontWeight={minorActive || minorRelative ? 700 : 500}
                          fill={minorActive ? '#ffffff' : '#334155'}
                        >
                          {slice.minorName}
                        </text>
                      </g>
                    </g>
                  );
                })}

                <circle
                  cx={CIRCLE_CX}
                  cy={CIRCLE_CY}
                  r={CIRCLE_INNER_R}
                  fill="#ffffff"
                  stroke="#94a3b8"
                  strokeWidth={1.2}
                />
                <text
                  x={CIRCLE_CX}
                  y={CIRCLE_CY - 6}
                  textAnchor="middle"
                  fontSize={22}
                  fontWeight={700}
                  fill="#0f172a"
                >
                  {rootName}
                  {isMinorActive ? 'm' : ''}
                </text>
                <text
                  x={CIRCLE_CX}
                  y={CIRCLE_CY + 14}
                  textAnchor="middle"
                  fontSize={11}
                  fill="#475569"
                >
                  {relationships.keySignatureAccidentals === 0
                    ? '0 ♯/♭'
                    : relationships.keySignatureAccidentals > 0
                      ? `${relationships.keySignatureAccidentals} ${ui.sigSharpsSuffix}`
                      : `${Math.abs(relationships.keySignatureAccidentals)} ${ui.sigFlatsSuffix}`}
                </text>
              </svg>
            </div>

            <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap', gap: '0.85rem', fontSize: '0.82rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span
                  aria-hidden
                  style={{ width: '11px', height: '11px', borderRadius: '3px', background: '#2563eb', display: 'inline-block' }}
                />
                {ui.circleLegendActive}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span
                  aria-hidden
                  style={{ width: '11px', height: '11px', borderRadius: '3px', background: '#bae6fd', display: 'inline-block' }}
                />
                {ui.circleLegendRelative}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span
                  aria-hidden
                  style={{ width: '11px', height: '11px', borderRadius: '3px', background: '#e0f2fe', display: 'inline-block' }}
                />
                {ui.circleLegendNeighbor}
              </span>
            </div>
          </div>

          <div className="panel stack">
            <h2>{ui.relationsHeading}</h2>
            <div className="stack" style={{ gap: '0.5rem' }}>
              <div className="row" style={{ gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <span>
                  <span className="meta">{ui.relRelativeLabel}: </span>
                  <strong>
                    {relationships.relativeRootName} {getScaleLabel(relationships.relativeScaleId, ui)}
                  </strong>
                </span>
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleJumpKey(relationships.relativeRootPitchClass, relationships.relativeScaleId)}
                >
                  {ui.relJumpButton}
                </button>
              </div>

              <div className="row" style={{ gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <span>
                  <span className="meta">{ui.relParallelLabel}: </span>
                  <strong>
                    {relationships.parallelRootName} {getScaleLabel(relationships.parallelScaleId, ui)}
                  </strong>
                </span>
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleJumpKey(relationships.parallelRootPitchClass, relationships.parallelScaleId)}
                >
                  {ui.relJumpButton}
                </button>
              </div>

              {relationships.parentMajorPitchClass !== null &&
                relationships.parentMajorName !== null &&
                relationships.parentMajorPitchClass !== rootPc && (
                  <div className="row" style={{ gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span>
                      <span className="meta">{ui.relParentMajorLabel}: </span>
                      <strong>
                        {relationships.parentMajorName} {getScaleLabel('major', ui)}
                      </strong>
                    </span>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => handleJumpKey(relationships.parentMajorPitchClass!, 'major')}
                    >
                      {ui.relJumpButton}
                    </button>
                  </div>
                )}

              <div className="row" style={{ gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <span>
                  <span className="meta">{ui.relSubdominantLabel}: </span>
                  <strong dir="ltr">{relationships.subdominantName}</strong>
                </span>
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleJumpKey(relationships.subdominantPitchClass, scaleId)}
                >
                  {ui.relJumpButton}
                </button>
              </div>

              <div className="row" style={{ gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <span>
                  <span className="meta">{ui.relDominantLabel}: </span>
                  <strong dir="ltr">{relationships.dominantName}</strong>
                </span>
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleJumpKey(relationships.dominantPitchClass, scaleId)}
                >
                  {ui.relJumpButton}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Scale degrees & frequencies table */}
      <div className="panel stack">
        <div>
          <h2>{ui.notesTableHeading}</h2>
          <p className="meta">{ui.notesTableHint}</p>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colDegree}</th>
                <th>{ui.colNote}</th>
                <th>{ui.colInterval}</th>
                <th>{ui.colMidi}</th>
                <th>{ui.colFrequency}</th>
              </tr>
            </thead>
            <tbody>
              {scaleNotes.map((note) => (
                <tr key={note.degreeIndex}>
                  <td dir="ltr">{note.degreeLabel}</td>
                  <td>
                    <strong dir="ltr">{note.name}</strong>
                  </td>
                  <td dir="ltr">
                    +{formatNumber(lang, note.interval)} {ui.unitSemitones}
                  </td>
                  <td dir="ltr">{formatNumber(lang, note.midi)}</td>
                  <td dir="ltr">
                    <code className="output" dir="ltr">
                      {formatNumber(lang, note.freqHz, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{' '}
                      {ui.unitHz}
                    </code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
