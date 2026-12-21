import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconArrowsExchange,
  IconKeyboard,
  IconMusic,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconVolume,
  IconVolumeOff,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  CIRCLE_POSITIONS,
  DEFAULT_BPM,
  DEFAULT_VOLUME_PCT,
  MAX_BPM,
  MAX_VOLUME_PCT,
  MIN_BPM,
  MIN_VOLUME_PCT,
  PROGRESSIONS,
  analyzeKey,
  annularWedgePath,
  buildKeySummaryText,
  buildPianoKeys,
  formatAccidentalsBadge,
  isValidBpm,
  midiToFreq,
  polarPoint,
  resolveProgression,
  type EnharmonicPreference,
  type HarmonicFunctionId,
  type ModulationKind,
  type ProgressionId,
  type ScaleMode,
  type WheelRing,
} from './harmony';

type AudioWindow = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

type ActiveHighlight = {
  label: string;
  midi: number[];
  pitchClasses: number[];
  wheelIndex: number | null;
  wheelRing: WheelRing | null;
  progressionStep: number | null;
};

type KeyboardViewMode = 'chord' | 'scale';

const WHEEL_SIZE = 480;
const WHEEL_CX = 240;
const WHEEL_CY = 240;
const R_OUTER_END = 226;
const R_OUTER_START = 160;
const R_MID_START = 108;
const R_INNER_START = 62;
const SLICE_DEG = 30;

const PROG_META_KEYS: Record<ProgressionId, { name: string; desc: string }> = {
  pop: { name: 'progPopName', desc: 'progPopDesc' },
  jazz: { name: 'progJazzName', desc: 'progJazzDesc' },
  fifties: { name: 'progFiftiesName', desc: 'progFiftiesDesc' },
  epic: { name: 'progEpicName', desc: 'progEpicDesc' },
  minor: { name: 'progMinorName', desc: 'progMinorDesc' },
  blues12: { name: 'progBlues12Name', desc: 'progBlues12Desc' },
};

const FUNCTION_UI_KEYS: Record<HarmonicFunctionId, string> = {
  tonic: 'fnTonic',
  supertonic: 'fnSupertonic',
  mediant: 'fnMediant',
  subdominant: 'fnSubdominant',
  dominant: 'fnDominant',
  submediant: 'fnSubmediant',
  leadingTone: 'fnLeadingTone',
  subtonic: 'fnSubtonic',
};

const MODULATION_UI_KEYS: Record<ModulationKind, string> = {
  relative: 'modRelative',
  dominant: 'modDominant',
  subdominant: 'modSubdominant',
  supertonic: 'modSupertonic',
  mediant: 'modMediant',
  parallel: 'modParallel',
};

function formatSharedBadge(template: string, count: number, lang: AppProps['lang']): string {
  return template.replace('{count}', formatNumber(lang, count));
}

function triggerElectricPianoNote(
  ctx: AudioContext,
  destination: AudioNode,
  midi: number,
  startTime: number,
  durationSec: number,
  peakGain: number,
): void {
  const t = Math.max(ctx.currentTime, startTime);
  const freq = midiToFreq(midi);

  const oscMain = ctx.createOscillator();
  const oscSub = ctx.createOscillator();
  const overtoneGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();

  oscMain.type = 'triangle';
  oscSub.type = 'sine';
  oscMain.frequency.setValueAtTime(freq, t);
  oscSub.frequency.setValueAtTime(freq * 2, t);

  overtoneGain.gain.setValueAtTime(0.18, t);
  overtoneGain.gain.exponentialRampToValueAtTime(0.01, t + Math.min(0.45, durationSec));

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(3600, freq * 5.2), t);
  filter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 1.8), t + durationSec);

  const safePeak = Math.max(0.01, Math.min(0.42, peakGain));
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(safePeak, t + 0.018);
  env.gain.exponentialRampToValueAtTime(safePeak * 0.55, t + Math.min(0.22, durationSec * 0.4));
  env.gain.exponentialRampToValueAtTime(0.0001, t + durationSec);

  oscMain.connect(filter);
  oscSub.connect(overtoneGain);
  overtoneGain.connect(filter);
  filter.connect(env);
  env.connect(destination);

  oscMain.start(t);
  oscSub.start(t);
  oscMain.stop(t + durationSec + 0.05);
  oscSub.stop(t + durationSec + 0.05);
}

function triggerWarmChord(
  ctx: AudioContext,
  destination: AudioNode,
  midiNotes: readonly number[],
  durationSec: number,
  volumeFactor: number,
): void {
  const count = Math.max(1, midiNotes.length);
  const perNoteGain = Math.min(0.26, (0.58 / Math.sqrt(count)) * Math.max(0.1, volumeFactor));
  const baseTime = ctx.currentTime + 0.01;
  midiNotes.forEach((midi, idx) => {
    // Gentle harp/piano roll across chord voices
    triggerElectricPianoNote(ctx, destination, midi, baseTime + idx * 0.018, durationSec, perNoteGain);
  });
}

export default function App({ lang, ui, common }: AppProps) {
  const [selectedPos, setSelectedPos] = useState<number>(0);
  const [mode, setMode] = useState<ScaleMode>('major');
  const [enharmonic, setEnharmonic] = useState<EnharmonicPreference>('sharps');
  const [keyboardView, setKeyboardView] = useState<KeyboardViewMode>('chord');
  const [selectedProgressionId, setSelectedProgressionId] = useState<ProgressionId>('pop');
  const [bpm, setBpm] = useState<number>(DEFAULT_BPM);
  const [volumePct, setVolumePct] = useState<number>(DEFAULT_VOLUME_PCT);
  const [loopProgression, setLoopProgression] = useState<boolean>(true);
  const [isPlayingSeq, setIsPlayingSeq] = useState<'none' | 'scale' | 'progression'>('none');
  const [audioFallback, setAudioFallback] = useState<boolean>(false);
  const [highlight, setHighlight] = useState<ActiveHighlight | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const timerIdsRef = useRef<number[]>([]);
  const isPlayingRef = useRef<boolean>(false);
  const volumeRef = useRef<number>(volumePct);

  useEffect(() => {
    volumeRef.current = volumePct;
    if (masterGainRef.current && audioCtxRef.current) {
      masterGainRef.current.gain.setTargetAtTime(
        volumePct / 100,
        audioCtxRef.current.currentTime,
        0.02,
      );
    }
  }, [volumePct]);

  const analysis = useMemo(
    () => analyzeKey(selectedPos, mode, enharmonic),
    [selectedPos, mode, enharmonic],
  );

  const progressionSteps = useMemo(
    () => resolveProgression(analysis, selectedProgressionId),
    [analysis, selectedProgressionId],
  );

  const activeProgDef = useMemo(
    () => PROGRESSIONS.find((p) => p.id === selectedProgressionId) ?? PROGRESSIONS[0],
    [selectedProgressionId],
  );

  const piano = useMemo(() => buildPianoKeys(60, 2, 34, 126), []);

  const bpmValid = isValidBpm(bpm);

  const clearPlaybackTimers = useCallback(() => {
    for (const id of timerIdsRef.current) {
      window.clearTimeout(id);
    }
    timerIdsRef.current = [];
  }, []);

  const stopPlayback = useCallback(() => {
    isPlayingRef.current = false;
    clearPlaybackTimers();
    setIsPlayingSeq('none');
    setHighlight((prev) => (prev && prev.progressionStep !== null ? { ...prev, progressionStep: null } : prev));
  }, [clearPlaybackTimers]);

  useEffect(() => {
    return () => {
      isPlayingRef.current = false;
      clearPlaybackTimers();
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      masterGainRef.current = null;
      if (ctx && ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
    };
  }, [clearPlaybackTimers]);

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
      limiter.threshold.setValueAtTime(-12, ctx.currentTime);
      limiter.knee.setValueAtTime(14, ctx.currentTime);
      limiter.ratio.setValueAtTime(6, ctx.currentTime);
      limiter.attack.setValueAtTime(0.005, ctx.currentTime);
      limiter.release.setValueAtTime(0.14, ctx.currentTime);

      const master = ctx.createGain();
      master.gain.setValueAtTime(volumeRef.current / 100, ctx.currentTime);

      master.connect(limiter);
      limiter.connect(ctx.destination);

      audioCtxRef.current = ctx;
      masterGainRef.current = master;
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

  const auditionChord = useCallback(
    (
      label: string,
      midi: readonly number[],
      pitchClasses: readonly number[],
      wheelIndex: number | null,
      wheelRing: WheelRing | null,
      durationSec = 1.05,
    ) => {
      setHighlight({
        label,
        midi: [...midi],
        pitchClasses: [...pitchClasses],
        wheelIndex,
        wheelRing,
        progressionStep: null,
      });
      const ctx = ensureAudioContext();
      if (!ctx || !masterGainRef.current) return;
      triggerWarmChord(ctx, masterGainRef.current, midi, durationSec, 0.95);
    },
    [ensureAudioContext],
  );

  const auditionSingleNote = useCallback(
    (midi: number, label: string) => {
      setHighlight({
        label,
        midi: [midi],
        pitchClasses: [midi % 12],
        wheelIndex: null,
        wheelRing: null,
        progressionStep: null,
      });
      const ctx = ensureAudioContext();
      if (!ctx || !masterGainRef.current) return;
      triggerElectricPianoNote(ctx, masterGainRef.current, midi, ctx.currentTime + 0.005, 0.72, 0.34);
    },
    [ensureAudioContext],
  );

  const handlePlayScale = useCallback(() => {
    stopPlayback();
    setKeyboardView('scale');
    const ctx = ensureAudioContext();
    isPlayingRef.current = true;
    setIsPlayingSeq('scale');

    const stepMs = 290;
    const notes = analysis.scaleNotes;
    const midiSeq = analysis.scaleMidi;

    midiSeq.forEach((midi, idx) => {
      const id = window.setTimeout(() => {
        if (!isPlayingRef.current) return;
        const noteLabel = notes[idx % notes.length];
        setHighlight({
          label: noteLabel,
          midi: [midi],
          pitchClasses: [midi % 12],
          wheelIndex: analysis.position,
          wheelRing: analysis.mode === 'major' ? 'outer' : 'middle',
          progressionStep: null,
        });
        if (ctx && masterGainRef.current) {
          triggerElectricPianoNote(ctx, masterGainRef.current, midi, ctx.currentTime + 0.005, 0.55, 0.3);
        }
        if (idx === midiSeq.length - 1) {
          const endId = window.setTimeout(() => {
            if (isPlayingRef.current) {
              isPlayingRef.current = false;
              setIsPlayingSeq('none');
            }
          }, 420);
          timerIdsRef.current.push(endId);
        }
      }, idx * stepMs);
      timerIdsRef.current.push(id);
    });
  }, [analysis, ensureAudioContext, stopPlayback]);

  const handlePlayProgression = useCallback(() => {
    if (!bpmValid) return;
    stopPlayback();
    setKeyboardView('chord');
    const ctx = ensureAudioContext();
    isPlayingRef.current = true;
    setIsPlayingSeq('progression');

    const barMs = (60 / bpm) * 2000; // 2 beats per bar at BPM for responsive musical feel
    const barSec = barMs / 1000;
    const steps = progressionSteps;

    const schedulePass = (passStartMs: number) => {
      steps.forEach((step, idx) => {
        const id = window.setTimeout(() => {
          if (!isPlayingRef.current) return;
          setHighlight({
            label: `${step.roman} · ${step.symbol}`,
            midi: [...step.midi],
            pitchClasses: [...step.pitchClasses],
            wheelIndex: step.wheelIndex,
            wheelRing: step.wheelRing,
            progressionStep: idx,
          });
          if (ctx && masterGainRef.current) {
            triggerWarmChord(ctx, masterGainRef.current, step.midi, Math.max(0.55, barSec * 0.92), 0.92);
          }
        }, passStartMs + idx * barMs);
        timerIdsRef.current.push(id);
      });

      const endId = window.setTimeout(() => {
        if (!isPlayingRef.current) return;
        if (loopProgression) {
          schedulePass(0);
        } else {
          isPlayingRef.current = false;
          setIsPlayingSeq('none');
          setHighlight((prev) => (prev ? { ...prev, progressionStep: null } : prev));
        }
      }, passStartMs + steps.length * barMs);
      timerIdsRef.current.push(endId);
    };

    schedulePass(0);
  }, [bpm, bpmValid, ensureAudioContext, loopProgression, progressionSteps, stopPlayback]);

  // Reset active progression playback if key or progression changes mid-loop
  useEffect(() => {
    if (isPlayingSeq === 'progression') {
      stopPlayback();
    }
    setHighlight({
      label: analysis.diatonicChords[0].symbol,
      midi: [...analysis.diatonicChords[0].triadMidi],
      pitchClasses: [...analysis.diatonicChords[0].pitchClasses],
      wheelIndex: analysis.diatonicChords[0].wheelIndex,
      wheelRing: analysis.diatonicChords[0].wheelRing,
      progressionStep: null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPos, mode, enharmonic, selectedProgressionId]);

  const diatonicBySlot = useMemo(() => {
    const map = new Map<string, { roman: string; isTonic: boolean }>();
    analysis.diatonicChords.forEach((chord) => {
      map.set(`${chord.wheelIndex}:${chord.wheelRing}`, {
        roman: chord.roman,
        isTonic: chord.degree === 1,
      });
    });
    return map;
  }, [analysis.diatonicChords]);

  const activeChordDisplay = highlight?.label ?? analysis.diatonicChords[0].symbol;

  const signatureSummary =
    analysis.accidentalsCount === 0
      ? ui.accidentalsNone
      : `${analysis.accidentalsBadge} (${formatNumber(lang, analysis.accidentalsCount)} ${
          analysis.accidentalsType === 'sharp' ? ui.unitSharps : ui.unitFlats
        })`;

  const keyboardHighlightPcs = useMemo(() => {
    if (keyboardView === 'scale') return new Set(analysis.scalePitchClasses);
    return new Set(highlight?.pitchClasses ?? analysis.diatonicChords[0].pitchClasses);
  }, [analysis.diatonicChords, analysis.scalePitchClasses, highlight, keyboardView]);

  const keyboardRootPc = useMemo(() => {
    if (keyboardView === 'scale') return analysis.scalePitchClasses[0];
    return (highlight?.pitchClasses ?? analysis.diatonicChords[0].pitchClasses)[0];
  }, [analysis.diatonicChords, analysis.scalePitchClasses, highlight, keyboardView]);

  const handleWheelSelect = (posIndex: number, ring: WheelRing) => {
    const targetPos = CIRCLE_POSITIONS[posIndex];
    const sp = enharmonic === 'sharps' ? targetPos.sharps : targetPos.flats;
    if (ring === 'outer') {
      setSelectedPos(posIndex);
      setMode('major');
      const next = analyzeKey(posIndex, 'major', enharmonic);
      auditionChord(next.diatonicChords[0].symbol, next.diatonicChords[0].triadMidi, next.diatonicChords[0].pitchClasses, posIndex, 'outer');
      return;
    }
    if (ring === 'middle') {
      setSelectedPos(posIndex);
      setMode('minor');
      const next = analyzeKey(posIndex, 'minor', enharmonic);
      auditionChord(next.diatonicChords[0].symbol, next.diatonicChords[0].triadMidi, next.diatonicChords[0].pitchClasses, posIndex, 'middle');
      return;
    }
    // inner diminished slice: audition vii° (major mode) or ii° (minor mode) of that position
    setSelectedPos(posIndex);
    const next = analyzeKey(posIndex, mode, enharmonic);
    const dimChord = next.diatonicChords.find((c) => c.quality === 'diminished') ?? next.diatonicChords[6];
    auditionChord(sp.dimName, dimChord.triadMidi, dimChord.pitchClasses, posIndex, 'inner');
  };

  const cheatSheetText = useMemo(
    () =>
      buildKeySummaryText(analysis, activeProgDef.numeralsLabel, progressionSteps, {
        keyPrefix: ui.summaryKeyPrefix,
        scaleLabel: ui.summaryScaleLabel,
        signatureLabel: ui.summarySignatureLabel,
        chordsLabel: ui.summaryChordsLabel,
        progressionLabel: ui.summaryProgressionLabel,
      }),
    [
      activeProgDef.numeralsLabel,
      analysis,
      progressionSteps,
      ui.summaryChordsLabel,
      ui.summaryKeyPrefix,
      ui.summaryProgressionLabel,
      ui.summaryScaleLabel,
      ui.summarySignatureLabel,
    ],
  );

  const sliceKeyDown = (event: React.KeyboardEvent<SVGElement>, action: () => void) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      action();
    }
  };

  return (
    <div className="stack">
      {/* Live Key Summary Stats */}
      <div className="panel row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div className="stat">
          <strong dir="ltr">{analysis.keyLabel}</strong>
          <span>{ui.statKey}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">{analysis.relativeKeyLabel}</strong>
          <span>{ui.statRelative}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">{analysis.accidentalsBadge}</strong>
          <span>{ui.statSignature}</span>
        </div>
        <div className="stat">
          <strong>{mode === 'major' ? ui.modeMajor : ui.modeMinor}</strong>
          <span>{ui.statMode}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">{activeChordDisplay}</strong>
          <span>{ui.statActiveChord}</span>
        </div>
      </div>

      {!bpmValid && (
        <p className="meta" role="alert">
          {ui.bpmError}
        </p>
      )}

      {audioFallback && (
        <p className="meta" role="note">
          {ui.audioFallbackNote}
        </p>
      )}

      {/* Main Split: Circle of Fifths Wheel + Controls & Synced Keyboard */}
      <div className="split" style={{ alignItems: 'start' }}>
        {/* Left: Interactive 3-Ring Circle of Fifths */}
        <section className="panel stack">
          <div>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
              <IconMusic size={20} aria-hidden />
              {ui.wheelHeading}
            </h2>
            <p className="meta" style={{ margin: '0.3rem 0 0' }}>
              {ui.wheelHint}
            </p>
          </div>

          <div style={{ width: '100%', maxWidth: '480px', margin: '0 auto' }}>
            <svg
              viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`}
              role="img"
              aria-label={ui.wheelAria}
              style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
            >
              {/* Soft outer ring halo */}
              <circle
                cx={WHEEL_CX}
                cy={WHEEL_CY}
                r={R_OUTER_END + 6}
                fill="none"
                stroke="var(--line, #cbd5e1)"
                strokeWidth="1.5"
                strokeDasharray="3 5"
                opacity="0.65"
              />

              {CIRCLE_POSITIONS.map((pos) => {
                const startDeg = pos.index * SLICE_DEG - SLICE_DEG / 2;
                const endDeg = startDeg + SLICE_DEG;
                const midDeg = pos.index * SLICE_DEG;
                const sp = enharmonic === 'sharps' ? pos.sharps : pos.flats;
                const accBadge = formatAccidentalsBadge(sp.accidentalsCount, sp.accidentalsType);

                const outerSlot = diatonicBySlot.get(`${pos.index}:outer`);
                const midSlot = diatonicBySlot.get(`${pos.index}:middle`);
                const innerSlot = diatonicBySlot.get(`${pos.index}:inner`);

                const isOuterPlaying =
                  highlight?.wheelIndex === pos.index && highlight?.wheelRing === 'outer';
                const isMidPlaying =
                  highlight?.wheelIndex === pos.index && highlight?.wheelRing === 'middle';
                const isInnerPlaying =
                  highlight?.wheelIndex === pos.index && highlight?.wheelRing === 'inner';

                const outerFill = isOuterPlaying
                  ? '#d97706'
                  : outerSlot?.isTonic
                    ? '#2563eb'
                    : outerSlot
                      ? '#dbeafe'
                      : 'var(--surface, #f8fafc)';
                const outerTextColor =
                  isOuterPlaying || outerSlot?.isTonic
                    ? '#ffffff'
                    : outerSlot
                      ? '#1e3a8a'
                      : 'var(--text, #0f172a)';

                const midFill = isMidPlaying
                  ? '#d97706'
                  : midSlot?.isTonic
                    ? '#0f766e'
                    : midSlot
                      ? '#ccfbf1'
                      : 'var(--surface-2, #f1f5f9)';
                const midTextColor =
                  isMidPlaying || midSlot?.isTonic
                    ? '#ffffff'
                    : midSlot
                      ? '#115e59'
                      : 'var(--text, #1e293b)';

                const innerFill = isInnerPlaying
                  ? '#d97706'
                  : innerSlot
                    ? '#fef3c7'
                    : 'var(--surface, #f8fafc)';
                const innerTextColor = isInnerPlaying
                  ? '#ffffff'
                  : innerSlot
                    ? '#92400e'
                    : 'var(--muted, #475569)';

                const outerPos = polarPoint(WHEEL_CX, WHEEL_CY, (R_OUTER_START + R_OUTER_END) / 2, midDeg);
                const midPos = polarPoint(WHEEL_CX, WHEEL_CY, (R_MID_START + R_OUTER_START) / 2, midDeg);
                const innerPos = polarPoint(WHEEL_CX, WHEEL_CY, (R_INNER_START + R_MID_START) / 2, midDeg);

                const outerMajorAlt =
                  pos.isEnharmonicSplit
                    ? enharmonic === 'sharps'
                      ? pos.flats.majorName
                      : pos.sharps.majorName
                    : '';

                return (
                  <g key={pos.index}>
                    {/* Outer ring: Major key */}
                    <g
                      role="button"
                      tabIndex={0}
                      aria-label={`${sp.majorName} ${ui.modeMajor}${outerSlot ? ` (${outerSlot.roman})` : ''}`}
                      onClick={() => handleWheelSelect(pos.index, 'outer')}
                      onKeyDown={(e) => sliceKeyDown(e, () => handleWheelSelect(pos.index, 'outer'))}
                      style={{ cursor: 'pointer', outline: 'none' }}
                    >
                      <path
                        d={annularWedgePath(WHEEL_CX, WHEEL_CY, R_OUTER_START, R_OUTER_END, startDeg, endDeg)}
                        fill={outerFill}
                        stroke={isOuterPlaying ? '#92400e' : outerSlot ? '#2563eb' : 'var(--line, #cbd5e1)'}
                        strokeWidth={isOuterPlaying || outerSlot?.isTonic ? 2.4 : 1.1}
                      />
                      <text
                        x={outerPos.x}
                        y={outerSlot ? outerPos.y - 5 : outerMajorAlt ? outerPos.y - 3 : outerPos.y + 5}
                        textAnchor="middle"
                        fontSize={sp.majorName.length > 1 ? 15 : 17}
                        fontWeight={outerSlot?.isTonic || isOuterPlaying ? 800 : 700}
                        fill={outerTextColor}
                        style={{ pointerEvents: 'none', fontVariantNumeric: 'tabular-nums' }}
                      >
                        {sp.majorName}
                      </text>
                      {outerSlot ? (
                        <text
                          x={outerPos.x}
                          y={outerPos.y + 12}
                          textAnchor="middle"
                          fontSize={10.5}
                          fontWeight={700}
                          fill={outerTextColor}
                          opacity={isOuterPlaying || outerSlot.isTonic ? 0.95 : 0.85}
                          style={{ pointerEvents: 'none', fontVariantNumeric: 'tabular-nums' }}
                        >
                          {outerSlot.roman}
                        </text>
                      ) : (
                        outerMajorAlt && (
                          <text
                            x={outerPos.x}
                            y={outerPos.y + 11}
                            textAnchor="middle"
                            fontSize={9.5}
                            fill={outerTextColor}
                            opacity={0.62}
                            style={{ pointerEvents: 'none', fontVariantNumeric: 'tabular-nums' }}
                          >
                            {outerMajorAlt}
                          </text>
                        )
                      )}
                    </g>

                    {/* Middle ring: Relative minor */}
                    <g
                      role="button"
                      tabIndex={0}
                      aria-label={`${sp.minorName} ${ui.modeMinor}${midSlot ? ` (${midSlot.roman})` : ''}`}
                      onClick={() => handleWheelSelect(pos.index, 'middle')}
                      onKeyDown={(e) => sliceKeyDown(e, () => handleWheelSelect(pos.index, 'middle'))}
                      style={{ cursor: 'pointer', outline: 'none' }}
                    >
                      <path
                        d={annularWedgePath(WHEEL_CX, WHEEL_CY, R_MID_START, R_OUTER_START, startDeg, endDeg)}
                        fill={midFill}
                        stroke={isMidPlaying ? '#92400e' : midSlot ? '#0f766e' : 'var(--line, #cbd5e1)'}
                        strokeWidth={isMidPlaying || midSlot?.isTonic ? 2.2 : 1.0}
                      />
                      <text
                        x={midPos.x}
                        y={midSlot ? midPos.y - 3 : midPos.y + 4}
                        textAnchor="middle"
                        fontSize={sp.minorName.length > 3 ? 10.5 : 12}
                        fontWeight={midSlot?.isTonic || isMidPlaying ? 800 : 600}
                        fill={midTextColor}
                        style={{ pointerEvents: 'none', fontVariantNumeric: 'tabular-nums' }}
                      >
                        {sp.minorName}
                      </text>
                      {midSlot && (
                        <text
                          x={midPos.x}
                          y={midPos.y + 11}
                          textAnchor="middle"
                          fontSize={9.5}
                          fontWeight={700}
                          fill={midTextColor}
                          opacity={0.9}
                          style={{ pointerEvents: 'none', fontVariantNumeric: 'tabular-nums' }}
                        >
                          {midSlot.roman}
                        </text>
                      )}
                    </g>

                    {/* Inner ring: Diminished vii° + accidentals count */}
                    <g
                      role="button"
                      tabIndex={0}
                      aria-label={`${sp.dimName} ${ui.qualityDim} ${accBadge}`}
                      onClick={() => handleWheelSelect(pos.index, 'inner')}
                      onKeyDown={(e) => sliceKeyDown(e, () => handleWheelSelect(pos.index, 'inner'))}
                      style={{ cursor: 'pointer', outline: 'none' }}
                    >
                      <path
                        d={annularWedgePath(WHEEL_CX, WHEEL_CY, R_INNER_START, R_MID_START, startDeg, endDeg)}
                        fill={innerFill}
                        stroke={isInnerPlaying ? '#92400e' : innerSlot ? '#d97706' : 'var(--line, #cbd5e1)'}
                        strokeWidth={isInnerPlaying || innerSlot ? 1.9 : 0.9}
                      />
                      <text
                        x={innerPos.x}
                        y={innerPos.y - 2}
                        textAnchor="middle"
                        fontSize={9.5}
                        fontWeight={innerSlot || isInnerPlaying ? 800 : 600}
                        fill={innerTextColor}
                        style={{ pointerEvents: 'none', fontVariantNumeric: 'tabular-nums' }}
                      >
                        {sp.dimName}
                      </text>
                      <text
                        x={innerPos.x}
                        y={innerPos.y + 10}
                        textAnchor="middle"
                        fontSize={8.8}
                        fill={innerTextColor}
                        opacity={0.85}
                        style={{ pointerEvents: 'none', fontVariantNumeric: 'tabular-nums' }}
                      >
                        {accBadge}
                      </text>
                    </g>
                  </g>
                );
              })}

              {/* Center hub readout */}
              <circle
                cx={WHEEL_CX}
                cy={WHEEL_CY}
                r={R_INNER_START - 4}
                fill="var(--surface, #ffffff)"
                stroke="var(--line, #cbd5e1)"
                strokeWidth="1.5"
              />
              <text
                x={WHEEL_CX}
                y={WHEEL_CY - 16}
                textAnchor="middle"
                fontSize={9.5}
                fill="var(--muted, #64748b)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {ui.wheelCenterTonic}
              </text>
              <text
                x={WHEEL_CX}
                y={WHEEL_CY + 8}
                textAnchor="middle"
                fontSize={24}
                fontWeight={800}
                fill="var(--text, #0f172a)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {analysis.keyLabel}
              </text>
              <text
                x={WHEEL_CX}
                y={WHEEL_CY + 25}
                textAnchor="middle"
                fontSize={10}
                fill="var(--muted, #475569)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {`${analysis.relativeKeyLabel} · ${analysis.accidentalsBadge}`}
              </text>
            </svg>
          </div>

          {/* Wheel color legend */}
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.85rem', fontSize: '0.82rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: 12, height: 12, borderRadius: 3, background: mode === 'major' ? '#2563eb' : '#0f766e', display: 'inline-block' }} />
              {ui.legendTonic}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: 12, height: 12, borderRadius: 3, background: '#dbeafe', border: '1px solid #2563eb', display: 'inline-block' }} />
              {ui.legendWedge}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: 12, height: 12, borderRadius: 3, background: '#fef3c7', border: '1px solid #d97706', display: 'inline-block' }} />
              {ui.legendDim}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: 12, height: 12, borderRadius: 3, background: '#d97706', display: 'inline-block' }} />
              {ui.legendPlaying}
            </span>
          </div>
        </section>

        {/* Right: Controls + Key Signature Details + Mini Piano Keyboard */}
        <div className="stack">
          <section className="panel stack">
            <div>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
                <IconSparkles size={20} aria-hidden />
                {ui.controlsHeading}
              </h2>
              <p className="meta" style={{ margin: '0.3rem 0 0' }}>
                {ui.controlsHint}
              </p>
            </div>

            {/* Focus Mode & Enharmonic Toggle */}
            <div className="pair" style={{ gap: '0.75rem' }}>
              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.statMode}</span>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`btn${mode === 'major' ? ' primary' : ''}`}
                    onClick={() => setMode('major')}
                    aria-pressed={mode === 'major'}
                  >
                    {ui.modeMajor}
                  </button>
                  <button
                    type="button"
                    className={`btn${mode === 'minor' ? ' primary' : ''}`}
                    onClick={() => setMode('minor')}
                    aria-pressed={mode === 'minor'}
                  >
                    {ui.modeMinor}
                  </button>
                </div>
              </div>

              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.enharmonicLabel}</span>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`btn${enharmonic === 'sharps' ? ' primary' : ''}`}
                    onClick={() => setEnharmonic('sharps')}
                    aria-pressed={enharmonic === 'sharps'}
                  >
                    {ui.enharmonicSharps}
                  </button>
                  <button
                    type="button"
                    className={`btn${enharmonic === 'flats' ? ' primary' : ''}`}
                    onClick={() => setEnharmonic('flats')}
                    aria-pressed={enharmonic === 'flats'}
                  >
                    {ui.enharmonicFlats}
                  </button>
                </div>
              </div>
            </div>

            {/* Playback Buttons */}
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                onClick={() =>
                  auditionChord(
                    analysis.diatonicChords[0].symbol,
                    analysis.diatonicChords[0].triadMidi,
                    analysis.diatonicChords[0].pitchClasses,
                    analysis.diatonicChords[0].wheelIndex,
                    analysis.diatonicChords[0].wheelRing,
                    1.2,
                  )
                }
              >
                <IconPlayerPlay size={18} aria-hidden />
                {ui.playChordButton}
              </button>
              <button
                type="button"
                className="btn"
                onClick={isPlayingSeq === 'scale' ? stopPlayback : handlePlayScale}
              >
                {isPlayingSeq === 'scale' ? (
                  <IconPlayerStop size={18} aria-hidden />
                ) : (
                  <IconMusic size={18} aria-hidden />
                )}
                {isPlayingSeq === 'scale' ? ui.stopButton : ui.playScaleButton}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setVolumePct((v) => (v > 0 ? 0 : DEFAULT_VOLUME_PCT))}
                aria-label={ui.volumeLabel}
              >
                {volumePct > 0 ? <IconVolume size={18} aria-hidden /> : <IconVolumeOff size={18} aria-hidden />}
                {`${formatNumber(lang, volumePct)}%`}
              </button>
            </div>

            <div className="pair" style={{ gap: '0.85rem' }}>
              <Range
                label={ui.bpmLabel}
                value={bpm}
                min={MIN_BPM}
                max={MAX_BPM}
                step={2}
                unit={` ${ui.unitBpm}`}
                onChange={setBpm}
              />
              <Range
                label={ui.volumeLabel}
                value={volumePct}
                min={MIN_VOLUME_PCT}
                max={MAX_VOLUME_PCT}
                step={5}
                unit="%"
                onChange={setVolumePct}
              />
            </div>

            {/* Key signature & scale notes readout */}
            <div className="stack" style={{ gap: '0.45rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <span className="meta">{ui.scaleNotesLabel}</span>
                <code className="output" dir="ltr" style={{ padding: '0.2rem 0.5rem' }}>
                  {analysis.scaleNotes.join(' · ')}
                </code>
              </div>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <span className="meta">{ui.signatureNotesLabel}</span>
                <code className="output" dir="ltr" style={{ padding: '0.2rem 0.5rem' }}>
                  {analysis.accidentalsList.length > 0
                    ? `${signatureSummary} — ${analysis.accidentalsList.join(', ')}`
                    : signatureSummary}
                </code>
              </div>
            </div>
          </section>

          {/* Mini Interactive Piano Keyboard */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.6rem', justifyContent: 'space-between' }}>
              <div>
                <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
                  <IconKeyboard size={20} aria-hidden />
                  {ui.keyboardHeading}
                </h2>
                <p className="meta" style={{ margin: '0.25rem 0 0' }}>
                  {ui.keyboardHint}
                </p>
              </div>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`btn${keyboardView === 'chord' ? ' primary' : ''}`}
                  onClick={() => setKeyboardView('chord')}
                  aria-pressed={keyboardView === 'chord'}
                >
                  {ui.keyboardViewChord}
                </button>
                <button
                  type="button"
                  className={`btn${keyboardView === 'scale' ? ' primary' : ''}`}
                  onClick={() => setKeyboardView('scale')}
                  aria-pressed={keyboardView === 'scale'}
                >
                  {ui.keyboardViewScale}
                </button>
              </div>
            </div>

            <div className="table-scroll">
              <svg
                viewBox={`0 0 ${piano.totalWidth} ${piano.totalHeight}`}
                role="img"
                aria-label={ui.keyboardAria}
                style={{ width: '100%', minWidth: '300px', height: 'auto', display: 'block' }}
              >
                {piano.keys.map((k) => {
                  const isActive = keyboardHighlightPcs.has(k.pitchClass);
                  const isRoot = k.pitchClass === keyboardRootPc && isActive;
                  const fill = k.isBlack
                    ? isRoot
                      ? '#d97706'
                      : isActive
                        ? '#2563eb'
                        : '#1e293b'
                    : isRoot
                      ? '#fde68a'
                      : isActive
                        ? '#bfdbfe'
                        : '#ffffff';
                  const stroke = isRoot ? '#b45309' : isActive ? '#1d4ed8' : '#64748b';
                  const textFill = k.isBlack ? '#ffffff' : '#0f172a';

                  return (
                    <g
                      key={k.midi}
                      role="button"
                      tabIndex={0}
                      aria-label={k.label}
                      onClick={() => auditionSingleNote(k.midi, k.label)}
                      onKeyDown={(e) => sliceKeyDown(e, () => auditionSingleNote(k.midi, k.label))}
                      style={{ cursor: 'pointer', outline: 'none' }}
                    >
                      <rect
                        x={k.x}
                        y={k.y}
                        width={k.width}
                        height={k.height}
                        rx={k.isBlack ? 3 : 4}
                        fill={fill}
                        stroke={stroke}
                        strokeWidth={isActive ? 1.8 : 1}
                      />
                      {isActive && (
                        <text
                          x={k.x + k.width / 2}
                          y={k.isBlack ? k.height - 10 : k.height - 12}
                          textAnchor="middle"
                          fontSize={k.isBlack ? 8.5 : 10}
                          fontWeight={700}
                          fill={textFill}
                          style={{ pointerEvents: 'none', fontVariantNumeric: 'tabular-nums' }}
                        >
                          {k.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.9rem', fontSize: '0.82rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: 12, height: 12, borderRadius: 3, background: '#fde68a', border: '1px solid #b45309', display: 'inline-block' }} />
                {ui.keyboardLegendRoot}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: 12, height: 12, borderRadius: 3, background: '#bfdbfe', border: '1px solid #1d4ed8', display: 'inline-block' }} />
                {ui.keyboardLegendActive}
              </span>
            </div>
          </section>
        </div>
      </div>

      {/* Famous Chord Progressions Player */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between' }}>
          <div>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
              <IconRefresh size={20} aria-hidden />
              {ui.progressionsHeading}
            </h2>
            <p className="meta" style={{ margin: '0.25rem 0 0' }}>
              {ui.progressionsHint}
            </p>
          </div>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.9rem' }}>
              <input
                type="checkbox"
                checked={loopProgression}
                onChange={(e) => setLoopProgression(e.target.checked)}
              />
              {ui.loopLabel}
            </label>
            <button
              type="button"
              className="btn primary"
              onClick={isPlayingSeq === 'progression' ? stopPlayback : handlePlayProgression}
              disabled={!bpmValid}
            >
              {isPlayingSeq === 'progression' ? (
                <IconPlayerStop size={18} aria-hidden />
              ) : (
                <IconPlayerPlay size={18} aria-hidden />
              )}
              {isPlayingSeq === 'progression' ? ui.stopProgressionButton : ui.playProgressionButton}
            </button>
          </div>
        </div>

        {/* 6 Progression Selector Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
            gap: '0.65rem',
          }}
        >
          {PROGRESSIONS.map((prog) => {
            const keys = PROG_META_KEYS[prog.id];
            const selected = prog.id === selectedProgressionId;
            return (
              <button
                key={prog.id}
                type="button"
                className={`btn${selected ? ' primary' : ''}`}
                onClick={() => setSelectedProgressionId(prog.id)}
                aria-pressed={selected}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  textAlign: 'start',
                  gap: '0.2rem',
                  padding: '0.7rem 0.85rem',
                  whiteSpace: 'normal',
                }}
              >
                <strong style={{ fontSize: '0.95rem' }}>{ui[keys.name]}</strong>
                <span dir="ltr" style={{ fontSize: '0.82rem', opacity: 0.9, fontVariantNumeric: 'tabular-nums' }}>
                  {prog.numeralsLabel}
                </span>
                <span style={{ fontSize: '0.78rem', opacity: 0.8, fontWeight: 400 }}>
                  {ui[keys.desc]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Live Progression Chord Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(92px, 1fr))',
            gap: '0.5rem',
          }}
        >
          {progressionSteps.map((step, idx) => {
            const isStepActive = highlight?.progressionStep === idx;
            return (
              <button
                key={`${step.barNumber}-${idx}`}
                type="button"
                className="btn"
                onClick={() => {
                  setKeyboardView('chord');
                  setHighlight({
                    label: `${step.roman} · ${step.symbol}`,
                    midi: [...step.midi],
                    pitchClasses: [...step.pitchClasses],
                    wheelIndex: step.wheelIndex,
                    wheelRing: step.wheelRing,
                    progressionStep: idx,
                  });
                  const ctx = ensureAudioContext();
                  if (ctx && masterGainRef.current) {
                    triggerWarmChord(ctx, masterGainRef.current, step.midi, 1.05, 0.94);
                  }
                }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.15rem',
                  padding: '0.55rem 0.45rem',
                  background: isStepActive ? '#d97706' : undefined,
                  color: isStepActive ? '#ffffff' : undefined,
                  borderColor: isStepActive ? '#b45309' : undefined,
                }}
              >
                <span style={{ fontSize: '0.72rem', opacity: 0.78, fontVariantNumeric: 'tabular-nums' }}>
                  {`${ui.barPrefix} ${formatNumber(lang, step.barNumber)}`}
                </span>
                <strong dir="ltr" style={{ fontSize: '1.05rem', fontVariantNumeric: 'tabular-nums' }}>
                  {step.symbol}
                </strong>
                <span dir="ltr" style={{ fontSize: '0.78rem', opacity: 0.85 }}>
                  {step.roman}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Diatonic Chords & 7th Voicings Table */}
      <section className="panel stack">
        <div>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
            <IconTable size={20} aria-hidden />
            {ui.diatonicHeading}
          </h2>
          <p className="meta" style={{ margin: '0.25rem 0 0' }}>
            {ui.diatonicHint}
          </p>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colDegree}</th>
                <th>{ui.colFunction}</th>
                <th>{ui.colTriad}</th>
                <th>{ui.colSeventh}</th>
                <th>{ui.colNotes}</th>
                <th>{ui.colAudition}</th>
              </tr>
            </thead>
            <tbody>
              {analysis.diatonicChords.map((chord) => {
                const isRowActive =
                  highlight?.wheelIndex === chord.wheelIndex &&
                  highlight?.wheelRing === chord.wheelRing &&
                  highlight?.progressionStep === null;
                return (
                  <tr
                    key={chord.degree}
                    style={{
                      background: isRowActive ? 'rgba(37, 99, 235, 0.08)' : undefined,
                    }}
                  >
                    <td dir="ltr">
                      <strong>{chord.roman}</strong>
                    </td>
                    <td>{ui[FUNCTION_UI_KEYS[chord.functionId]]}</td>
                    <td dir="ltr">
                      <strong>{chord.symbol}</strong>
                    </td>
                    <td dir="ltr">{chord.seventhSymbol}</td>
                    <td dir="ltr">
                      <code className="output" dir="ltr" style={{ padding: '0.1rem 0.4rem' }}>
                        {chord.triadNotes.join(' – ')}
                      </code>
                    </td>
                    <td>
                      <div className="actions" style={{ gap: '0.35rem', flexWrap: 'nowrap' }}>
                        <button
                          type="button"
                          className="btn"
                          aria-label={`${ui.playTriadAria} ${chord.symbol}`}
                          onClick={() => {
                            setKeyboardView('chord');
                            auditionChord(
                              chord.symbol,
                              chord.triadMidi,
                              chord.pitchClasses,
                              chord.wheelIndex,
                              chord.wheelRing,
                            );
                          }}
                          style={{ padding: '0.3rem 0.55rem', fontSize: '0.82rem' }}
                        >
                          <IconPlayerPlay size={14} aria-hidden />
                          {chord.symbol}
                        </button>
                        <button
                          type="button"
                          className="btn"
                          aria-label={`${ui.playSeventhAria} ${chord.seventhSymbol}`}
                          onClick={() => {
                            setKeyboardView('chord');
                            auditionChord(
                              chord.seventhSymbol,
                              chord.seventhMidi,
                              chord.seventhPitchClasses,
                              chord.wheelIndex,
                              chord.wheelRing,
                              1.25,
                            );
                          }}
                          style={{ padding: '0.3rem 0.55rem', fontSize: '0.82rem' }}
                        >
                          {chord.seventhSymbol}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Interchange & Modulation Suggestions */}
      <div className="split" style={{ alignItems: 'start' }}>
        <section className="panel stack">
          <div>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
              <IconSparkles size={20} aria-hidden />
              {ui.borrowedHeading}
            </h2>
            <p className="meta" style={{ margin: '0.25rem 0 0' }}>
              {ui.borrowedHint}
            </p>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colBorrowedRoman}</th>
                  <th>{ui.colBorrowedChord}</th>
                  <th>{ui.colBorrowedNotes}</th>
                  <th>{ui.colBorrowedSource}</th>
                </tr>
              </thead>
              <tbody>
                {analysis.borrowedChords.map((b) => (
                  <tr key={`${b.roman}-${b.symbol}`}>
                    <td dir="ltr">
                      <strong>{b.roman}</strong>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setKeyboardView('chord');
                          auditionChord(b.symbol, b.midi, b.pitchClasses, null, null, 1.15);
                        }}
                        style={{ padding: '0.25rem 0.55rem', fontSize: '0.84rem' }}
                      >
                        <IconPlayerPlay size={13} aria-hidden />
                        <span dir="ltr">{b.symbol}</span>
                      </button>
                    </td>
                    <td dir="ltr">{b.notes.join(' – ')}</td>
                    <td className="meta">
                      <span dir="ltr">{b.sourceKeyLabel}</span>{' '}
                      {b.sourceKind === 'parallelMajor'
                        ? ui.sourceParallelMajor
                        : b.sourceKind === 'parallelMinor'
                          ? ui.sourceParallelMinor
                          : ui.sourceHarmonicMinor}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel stack">
          <div>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
              <IconArrowsExchange size={20} aria-hidden />
              {ui.modulationHeading}
            </h2>
            <p className="meta" style={{ margin: '0.25rem 0 0' }}>
              {ui.modulationHint}
            </p>
          </div>
          <div className="stack" style={{ gap: '0.5rem' }}>
            {analysis.modulations.map((mod) => (
              <div
                key={`${mod.kind}-${mod.targetPosition}-${mod.targetMode}`}
                className="row"
                style={{
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  padding: '0.55rem 0.7rem',
                  border: '1px solid var(--line, #cbd5e1)',
                  borderRadius: '8px',
                }}
              >
                <div className="stack" style={{ gap: '0.1rem' }}>
                  <strong>
                    <span dir="ltr">{mod.keyLabel}</span> · {mod.accidentalsLabel}
                  </strong>
                  <span className="meta">
                    {`${ui[MODULATION_UI_KEYS[mod.kind]]} · ${formatSharedBadge(ui.modSharedBadge, mod.sharedNotesCount, lang)}`}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setSelectedPos(mod.targetPosition);
                    setMode(mod.targetMode);
                  }}
                >
                  {ui.modSwitchButton}
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Export / Copy Key Cheat Sheet */}
      <section className="panel stack">
        <div>
          <h2 style={{ margin: 0 }}>{ui.exportHeading}</h2>
          <p className="meta" style={{ margin: '0.25rem 0 0' }}>
            {ui.exportHint}
          </p>
        </div>
        <pre className="output" dir="ltr" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
          {cheatSheetText}
        </pre>
        <div className="actions">
          <Copy text={cheatSheetText} common={common}>
            {ui.copySummaryButton}
          </Copy>
        </div>
      </section>
    </div>
  );
}
