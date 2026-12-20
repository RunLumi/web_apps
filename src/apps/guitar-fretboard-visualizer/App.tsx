import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconFlipHorizontal,
  IconPlayerPlay,
  IconPlayerStop,
  IconRestore,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  CHORD_IDS,
  DEFAULT_ACCIDENTAL,
  DEFAULT_CATEGORY,
  DEFAULT_CHORD_ID,
  DEFAULT_FRET_MAX,
  DEFAULT_LABEL_MODE,
  DEFAULT_ROOT_INDEX,
  DEFAULT_SCALE_ID,
  DEFAULT_TUNING_ID,
  FRET_RANGE_OPTIONS,
  INLAY_DOUBLE_FRETS,
  INLAY_SINGLE_FRETS,
  MIN_FRET,
  SCALE_IDS,
  TUNING_IDS,
  buildFretboardSnapshot,
  buildPlaybackNotes,
  getNoteName,
  validateFretWindow,
  type AccidentalMode,
  type ChordId,
  type FretRangeMax,
  type FretboardCell,
  type LabelMode,
  type PatternCategory,
  type PatternId,
  type PlaybackNote,
  type ScaleId,
  type TuningId,
} from './fretboard';

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

type ActiveAudioSession = {
  ctx: AudioContext;
  nodes: AudioNode[];
  oscillators: OscillatorNode[];
};

type PluckedInfo = {
  fullNoteName: string;
  hz: number;
  midi: number;
  stringNumber: number;
  fret: number;
  key: string;
};

const CHROMATIC_INDICES: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const LABEL_MODES: readonly LabelMode[] = ['note', 'interval', 'degree'];

const LABEL_MODE_UI_KEY: Record<LabelMode, string> = {
  note: 'labelModeNote',
  interval: 'labelModeInterval',
  degree: 'labelModeDegree',
};

const FRET_RANGE_UI_KEY: Record<FretRangeMax, string> = {
  12: 'fretRangeOption0To12',
  15: 'fretRangeOption0To15',
  22: 'fretRangeOption0To22',
};

function getPatternName(
  category: PatternCategory,
  patternId: PatternId,
  ui: Record<string, string>,
): string {
  const key = `${category}_${patternId}`;
  return ui[key] ?? patternId;
}

function getTuningName(tuningId: TuningId, ui: Record<string, string>): string {
  return ui[`tuning_${tuningId}`] ?? tuningId;
}

function createFretWidthScale(fretMax: FretRangeMax): number[] {
  // Subtle physical-feel taper while keeping higher frets readable and clickable.
  const widths: number[] = [46]; // Fret 0 (open string area outside nut)
  for (let fret = 1; fret <= fretMax; fret += 1) {
    const t = (fret - 1) / Math.max(1, fretMax - 1);
    const base = fretMax === 22 ? 54 : fretMax === 15 ? 60 : 66;
    const min = fretMax === 22 ? 36 : fretMax === 15 ? 42 : 48;
    widths.push(Math.round(base - t * (base - min)));
  }
  return widths;
}

export default function App({ lang, ui, common }: AppProps) {
  const [rootIndex, setRootIndex] = useState<number>(DEFAULT_ROOT_INDEX);
  const [accidental, setAccidental] = useState<AccidentalMode>(DEFAULT_ACCIDENTAL);
  const [category, setCategory] = useState<PatternCategory>(DEFAULT_CATEGORY);
  const [scaleId, setScaleId] = useState<ScaleId>(DEFAULT_SCALE_ID);
  const [chordId, setChordId] = useState<ChordId>(DEFAULT_CHORD_ID);
  const [tuningId, setTuningId] = useState<TuningId>(DEFAULT_TUNING_ID);
  const [fretMax, setFretMax] = useState<FretRangeMax>(DEFAULT_FRET_MAX);
  const [labelMode, setLabelMode] = useState<LabelMode>(DEFAULT_LABEL_MODE);
  const [leftHanded, setLeftHanded] = useState<boolean>(false);
  const [windowEnabled, setWindowEnabled] = useState<boolean>(false);
  const [windowStartInput, setWindowStartInput] = useState<string>('5');
  const [windowEndInput, setWindowEndInput] = useState<string>('8');

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioUnavailable, setAudioUnavailable] = useState<boolean>(false);
  const [lastPlucked, setLastPlucked] = useState<PluckedInfo | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const audioRef = useRef<ActiveAudioSession | null>(null);
  const stopTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const [activePulseKey, setActivePulseKey] = useState<string | null>(null);

  const activePatternId: PatternId = category === 'scale' ? scaleId : chordId;

  const parsedWindow = useMemo(() => {
    const hasStart = windowStartInput.trim() !== '';
    const hasEnd = windowEndInput.trim() !== '';
    const startNum = hasStart ? Number(windowStartInput) : Number.NaN;
    const endNum = hasEnd ? Number(windowEndInput) : Number.NaN;
    const valid = hasStart && hasEnd && validateFretWindow(startNum, endNum, fretMax);
    return {
      start: startNum,
      end: endNum,
      valid,
    };
  }, [fretMax, windowEndInput, windowStartInput]);

  const snapshotResult = useMemo(() => {
    const useWindow = windowEnabled && parsedWindow.valid;
    return buildFretboardSnapshot({
      rootIndex,
      category,
      patternId: activePatternId,
      tuningId,
      fretMax,
      accidental,
      labelMode,
      windowEnabled: useWindow,
      windowStart: useWindow ? parsedWindow.start : 5,
      windowEnd: useWindow ? parsedWindow.end : Math.min(8, fretMax),
    });
  }, [
    accidental,
    activePatternId,
    category,
    fretMax,
    labelMode,
    parsedWindow.end,
    parsedWindow.start,
    parsedWindow.valid,
    rootIndex,
    tuningId,
    windowEnabled,
  ]);

  const snapshot = snapshotResult.ok ? snapshotResult.data : null;

  const windowError = useMemo(() => {
    if (windowEnabled && !parsedWindow.valid) {
      return ui.errorInvalidWindow;
    }
    if (!snapshotResult.ok) {
      return snapshotResult.error === 'invalid_window' ? ui.errorInvalidWindow : ui.errorGeneric;
    }
    return null;
  }, [parsedWindow.valid, snapshotResult, ui.errorGeneric, ui.errorInvalidWindow, windowEnabled]);

  const stopAudio = useCallback(() => {
    if (stopTimerRef.current !== null) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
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
        // Already stopped
      }
      try {
        osc.disconnect();
      } catch {
        // Already disconnected
      }
    }
    for (const node of active.nodes) {
      try {
        node.disconnect();
      } catch {
        // Already disconnected
      }
    }
    active.ctx.close().catch(() => {});
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      stopAudio();
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, [stopAudio]);

  const playSequence = useCallback(
    (notes: readonly PlaybackNote[], masterGainLevel: number) => {
      stopAudio();
      if (notes.length === 0 || typeof window === 'undefined') {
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
      master.gain.setValueAtTime(masterGainLevel, ctx.currentTime);
      master.connect(ctx.destination);

      const oscillators: OscillatorNode[] = [];
      const nodes: AudioNode[] = [master];
      const baseTime = ctx.currentTime + 0.025;
      let maxEndOffset = 0;

      for (const note of notes) {
        const startTime = baseTime + note.delaySec;
        const stopTime = startTime + note.durationSec;
        if (note.delaySec + note.durationSec > maxEndOffset) {
          maxEndOffset = note.delaySec + note.durationSec;
        }

        // Blend warm triangle fundamental with filtered sawtooth attack for a plucked string tone.
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        const brightFreq = Math.min(4600, Math.max(850, note.hz * 8));
        const warmFreq = Math.max(320, note.hz * 1.9);
        filter.frequency.setValueAtTime(brightFreq, startTime);
        filter.frequency.exponentialRampToValueAtTime(warmFreq, startTime + Math.min(0.55, note.durationSec));
        filter.Q.setValueAtTime(1.1, startTime);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, startTime);
        env.gain.linearRampToValueAtTime(0.85, startTime + 0.005);
        env.gain.exponentialRampToValueAtTime(0.0008, stopTime);

        const bodyOsc = ctx.createOscillator();
        bodyOsc.type = 'triangle';
        bodyOsc.frequency.setValueAtTime(note.hz, startTime);

        const bodyGain = ctx.createGain();
        bodyGain.gain.setValueAtTime(0.68, startTime);

        const harmonicOsc = ctx.createOscillator();
        harmonicOsc.type = 'sawtooth';
        harmonicOsc.frequency.setValueAtTime(note.hz, startTime);

        const harmonicGain = ctx.createGain();
        harmonicGain.gain.setValueAtTime(0.28, startTime);

        bodyOsc.connect(bodyGain);
        harmonicOsc.connect(harmonicGain);
        bodyGain.connect(filter);
        harmonicGain.connect(filter);
        filter.connect(env);
        env.connect(master);

        bodyOsc.start(startTime);
        harmonicOsc.start(startTime);
        bodyOsc.stop(stopTime + 0.03);
        harmonicOsc.stop(stopTime + 0.03);

        oscillators.push(bodyOsc, harmonicOsc);
        nodes.push(bodyGain, harmonicGain, filter, env);
      }

      audioRef.current = { ctx, nodes, oscillators };
      setAudioUnavailable(false);
      setIsPlaying(true);

      stopTimerRef.current = window.setTimeout(() => {
        stopTimerRef.current = null;
        stopAudio();
      }, Math.round((maxEndOffset + 0.18) * 1000));
    },
    [stopAudio],
  );

  const handlePluckCell = useCallback(
    (cell: FretboardCell) => {
      const key = `${cell.stringNumber}-${cell.fret}`;
      setLastPlucked({
        fullNoteName: cell.fullNoteName,
        hz: cell.hz,
        midi: cell.midi,
        stringNumber: cell.stringNumber,
        fret: cell.fret,
        key,
      });
      setActivePulseKey(key);
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
      pulseTimerRef.current = window.setTimeout(() => {
        setActivePulseKey(null);
      }, 420);

      playSequence(
        [
          {
            midi: cell.midi,
            hz: cell.hz,
            noteName: cell.noteName,
            fullNoteName: cell.fullNoteName,
            stringNumber: cell.stringNumber,
            fret: cell.fret,
            delaySec: 0,
            durationSec: 1.25,
          },
        ],
        0.34,
      );
    },
    [playSequence],
  );

  const handlePlayPattern = useCallback(() => {
    if (!snapshot) return;
    if (isPlaying) {
      stopAudio();
      return;
    }
    const notes = buildPlaybackNotes(snapshot);
    const gainLevel = snapshot.pattern.category === 'chord' ? 0.18 : 0.3;
    playSequence(notes, gainLevel);
  }, [isPlaying, playSequence, snapshot, stopAudio]);

  const handleFretRangeChange = (nextMax: FretRangeMax) => {
    setFretMax(nextMax);
    const startNum = Number(windowStartInput);
    const endNum = Number(windowEndInput);
    if (Number.isInteger(endNum) && endNum > nextMax) {
      setWindowEndInput(String(nextMax));
    }
    if (Number.isInteger(startNum) && startNum > nextMax) {
      setWindowStartInput(String(Math.max(0, nextMax - 3)));
    }
  };

  const handleTuningChange = (nextTuning: TuningId) => {
    setTuningId(nextTuning);
    if (nextTuning === 'eb-standard') {
      setAccidental('flat');
    }
  };

  const handleReset = () => {
    stopAudio();
    setRootIndex(DEFAULT_ROOT_INDEX);
    setAccidental(DEFAULT_ACCIDENTAL);
    setCategory(DEFAULT_CATEGORY);
    setScaleId(DEFAULT_SCALE_ID);
    setChordId(DEFAULT_CHORD_ID);
    setTuningId(DEFAULT_TUNING_ID);
    setFretMax(DEFAULT_FRET_MAX);
    setLabelMode(DEFAULT_LABEL_MODE);
    setLeftHanded(false);
    setWindowEnabled(false);
    setWindowStartInput('5');
    setWindowEndInput('8');
    setLastPlucked(null);
  };

  const fmtHz = useCallback(
    (hz: number) =>
      formatNumber(lang, hz, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    [lang],
  );

  const activePatternLabel = getPatternName(category, activePatternId, ui);
  const currentRootName = getNoteName(rootIndex, accidental);

  const summaryText = useMemo(() => {
    if (!snapshot) return '';
    const notesList = snapshot.pattern.notes.map((n) => n.noteName).join(', ');
    const lines = [
      `${ui.summaryTitle}: ${snapshot.rootName} ${activePatternLabel}`,
      `${ui.summaryFormulaLabel}: ${snapshot.pattern.formula}`,
      `${ui.summaryNotesLabel}: ${notesList}`,
      `${ui.summaryTuningLabel}: ${snapshot.tuningLabel}`,
      `${ui.summaryRangeLabel}: ${MIN_FRET}–${snapshot.fretMax}`,
      `${ui.summaryPositionsLabel}: ${snapshot.activePositionCount}`,
    ];
    if (snapshot.windowEnabled) {
      lines.push(
        `${ui.summaryWindowLabel}: ${snapshot.windowStart}–${snapshot.windowEnd} (${snapshot.windowPositionCount})`,
      );
    }
    return lines.join('\n');
  }, [activePatternLabel, snapshot, ui]);

  // SVG Geometry calculations
  const svgGeometry = useMemo(() => {
    if (!snapshot) return null;
    const stringCount = snapshot.strings.length;
    const fretWidths = createFretWidthScale(snapshot.fretMax);
    const padLeft = 36;
    const padRight = 36;
    const padTop = 32;
    const padBottom = 36;
    const stringGap = stringCount === 4 ? 38 : 31;
    const boardHeight = (stringCount - 1) * stringGap;
    const boardTop = padTop;
    const boardBottom = boardTop + boardHeight;
    const totalFretsWidth = fretWidths.reduce((sum, w) => sum + w, 0);
    const svgWidth = padLeft + totalFretsWidth + padRight;
    const svgHeight = padTop + boardHeight + padBottom;

    // Precompute x-start and width of each fret column for right-handed orientation.
    const rhStart: number[] = [];
    let cursor = padLeft;
    for (let f = 0; f <= snapshot.fretMax; f += 1) {
      rhStart.push(cursor);
      cursor += fretWidths[f];
    }

    const getFretXRange = (fret: number): { x: number; width: number; center: number } => {
      const width = fretWidths[fret];
      const x = leftHanded
        ? padLeft + totalFretsWidth - (rhStart[fret] - padLeft + width)
        : rhStart[fret];
      return { x, width, center: x + width / 2 };
    };

    const getStringY = (rowIndex: number): number => boardTop + rowIndex * stringGap;

    const nutX = leftHanded ? padLeft + totalFretsWidth - fretWidths[0] : padLeft + fretWidths[0];
    const fretAreaX = leftHanded ? padLeft : padLeft + fretWidths[0];
    const fretAreaWidth = totalFretsWidth - fretWidths[0];

    return {
      svgWidth,
      svgHeight,
      padLeft,
      padTop,
      padBottom,
      stringGap,
      boardTop,
      boardBottom,
      boardHeight,
      nutX,
      fretAreaX,
      fretAreaWidth,
      getFretXRange,
      getStringY,
      markerRadius: Math.min(12.5, Math.max(10, stringGap * 0.37)),
    };
  }, [leftHanded, snapshot]);

  const patternList: readonly PatternId[] = category === 'scale' ? SCALE_IDS : CHORD_IDS;

  return (
    <div className="stack">
      <div className="split">
        <div className="panel stack">
          <div className="row">
            <h2>{ui.controlsHeading}</h2>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={16} aria-hidden />
              {ui.resetButton}
            </button>
          </div>

          <div className="stack">
            <span className="meta">{ui.categoryLabel}</span>
            <div className="actions">
              <button
                type="button"
                className={category === 'scale' ? 'btn primary' : 'btn'}
                aria-pressed={category === 'scale'}
                onClick={() => {
                  stopAudio();
                  setCategory('scale');
                }}
              >
                {ui.categoryScale} ({formatNumber(lang, SCALE_IDS.length)})
              </button>
              <button
                type="button"
                className={category === 'chord' ? 'btn primary' : 'btn'}
                aria-pressed={category === 'chord'}
                onClick={() => {
                  stopAudio();
                  setCategory('chord');
                }}
              >
                {ui.categoryChord} ({formatNumber(lang, CHORD_IDS.length)})
              </button>
            </div>
          </div>

          <div className="stack">
            <div className="row">
              <span className="meta">{ui.rootLabel}</span>
              <div className="actions" style={{ gap: '0.35rem' }}>
                <button
                  type="button"
                  className={accidental === 'sharp' ? 'btn primary' : 'btn'}
                  aria-pressed={accidental === 'sharp'}
                  onClick={() => setAccidental('sharp')}
                  style={{ padding: '0.25rem 0.6rem', fontSize: '0.82rem' }}
                >
                  {ui.accidentalSharp}
                </button>
                <button
                  type="button"
                  className={accidental === 'flat' ? 'btn primary' : 'btn'}
                  aria-pressed={accidental === 'flat'}
                  onClick={() => setAccidental('flat')}
                  style={{ padding: '0.25rem 0.6rem', fontSize: '0.82rem' }}
                >
                  {ui.accidentalFlat}
                </button>
              </div>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
                gap: '0.35rem',
              }}
            >
              {CHROMATIC_INDICES.map((pc) => {
                const name = getNoteName(pc, accidental);
                const selected = pc === rootIndex;
                return (
                  <button
                    key={pc}
                    type="button"
                    className={selected ? 'btn primary' : 'btn'}
                    aria-pressed={selected}
                    onClick={() => setRootIndex(pc)}
                    style={{
                      padding: '0.4rem 0.25rem',
                      justifyContent: 'center',
                      fontWeight: selected ? 700 : 500,
                    }}
                  >
                    <span dir="ltr">{name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pair">
            <label>
              {ui.patternLabel}
              <select
                value={activePatternId}
                onChange={(e) => {
                  stopAudio();
                  const next = e.target.value;
                  if (category === 'scale') {
                    setScaleId(next as ScaleId);
                  } else {
                    setChordId(next as ChordId);
                  }
                }}
              >
                {patternList.map((id) => (
                  <option key={id} value={id}>
                    {getPatternName(category, id, ui)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {ui.tuningLabel}
              <select
                value={tuningId}
                onChange={(e) => handleTuningChange(e.target.value as TuningId)}
              >
                {TUNING_IDS.map((id) => (
                  <option key={id} value={id}>
                    {getTuningName(id, ui)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pair">
            <div className="stack">
              <span className="meta">{ui.fretRangeLabel}</span>
              <div className="actions" style={{ gap: '0.35rem' }}>
                {FRET_RANGE_OPTIONS.map((maxFret) => (
                  <button
                    key={maxFret}
                    type="button"
                    className={fretMax === maxFret ? 'btn primary' : 'btn'}
                    aria-pressed={fretMax === maxFret}
                    onClick={() => handleFretRangeChange(maxFret)}
                  >
                    <span dir="ltr">{ui[FRET_RANGE_UI_KEY[maxFret]]}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="stack">
              <span className="meta">{ui.labelModeLabel}</span>
              <div className="actions" style={{ gap: '0.35rem' }}>
                {LABEL_MODES.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={labelMode === mode ? 'btn primary' : 'btn'}
                    aria-pressed={labelMode === mode}
                    onClick={() => setLabelMode(mode)}
                  >
                    {ui[LABEL_MODE_UI_KEY[mode]]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="stack">
            <label
              className="row"
              style={{ cursor: 'pointer', justifyContent: 'flex-start', gap: '0.5rem' }}
            >
              <input
                type="checkbox"
                checked={leftHanded}
                onChange={(e) => setLeftHanded(e.target.checked)}
              />
              <IconFlipHorizontal size={17} aria-hidden />
              <span>{ui.leftHandedLabel}</span>
            </label>

            <label
              className="row"
              style={{ cursor: 'pointer', justifyContent: 'flex-start', gap: '0.5rem' }}
            >
              <input
                type="checkbox"
                checked={windowEnabled}
                onChange={(e) => setWindowEnabled(e.target.checked)}
              />
              <span>{ui.windowToggleLabel}</span>
            </label>

            {windowEnabled && (
              <div className="stack">
                <div className="pair">
                  <label>
                    {ui.windowStartLabel}
                    <input
                      type="number"
                      min={MIN_FRET}
                      max={fretMax}
                      step={1}
                      value={windowStartInput}
                      onChange={(e) => setWindowStartInput(e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.windowEndLabel}
                    <input
                      type="number"
                      min={MIN_FRET}
                      max={fretMax}
                      step={1}
                      value={windowEndInput}
                      onChange={(e) => setWindowEndInput(e.target.value)}
                    />
                  </label>
                </div>
                <p className="meta">{ui.windowHint}</p>
              </div>
            )}

            {windowError && <p role="alert">{windowError}</p>}
          </div>
        </div>

        <div className="panel stack">
          <div className="row">
            <h2>
              <span dir="ltr">{currentRootName}</span> {activePatternLabel}
            </h2>
            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={!snapshot}
                onClick={handlePlayPattern}
              >
                {isPlaying ? (
                  <IconPlayerStop size={18} aria-hidden />
                ) : (
                  <IconPlayerPlay size={18} aria-hidden />
                )}
                {isPlaying
                  ? ui.stopAudioButton
                  : category === 'scale'
                    ? ui.playScaleButton
                    : ui.strumChordButton}
              </button>
              <Copy text={summaryText} common={common}>
                {ui.copySummaryButton}
              </Copy>
            </div>
          </div>

          {snapshot && (
            <div className="pair">
              <div className="stat">
                <strong dir="ltr">
                  {snapshot.rootName}: {snapshot.pattern.formula}
                </strong>
                <span>{ui.statFormulaLabel}</span>
              </div>
              <div className="stat">
                <strong dir="ltr">{formatNumber(lang, snapshot.pattern.notes.length)}</strong>
                <span>{ui.statNoteCountLabel}</span>
              </div>
              <div className="stat">
                <strong dir="ltr">{snapshot.tuningLabel}</strong>
                <span>{ui.statTuningLabel}</span>
              </div>
              <div className="stat">
                <strong dir="ltr">
                  {formatNumber(lang, snapshot.activePositionCount)}
                  {snapshot.windowEnabled
                    ? ` (${formatNumber(lang, snapshot.windowPositionCount)} ${ui.positionsInWindowSuffix})`
                    : ''}
                </strong>
                <span>{ui.statPositionsLabel}</span>
              </div>
            </div>
          )}

          <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
            <div className="actions" style={{ gap: '0.85rem', fontSize: '0.85rem' }}>
              <span className="row" style={{ gap: '0.35rem', justifyContent: 'flex-start' }}>
                <span
                  aria-hidden
                  style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '999px',
                    background: 'var(--accent, #2563eb)',
                    display: 'inline-block',
                  }}
                />
                <span>{ui.legendRoot}</span>
              </span>
              <span className="row" style={{ gap: '0.35rem', justifyContent: 'flex-start' }}>
                <span
                  aria-hidden
                  style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '999px',
                    background: '#f8fafc',
                    border: '2px solid #475569',
                    display: 'inline-block',
                  }}
                />
                <span>{ui.legendTone}</span>
              </span>
              {snapshot?.windowEnabled && (
                <span className="row" style={{ gap: '0.35rem', justifyContent: 'flex-start' }}>
                  <span
                    aria-hidden
                    style={{
                      width: '14px',
                      height: '12px',
                      borderRadius: '3px',
                      background: 'var(--accent, #2563eb)',
                      opacity: 0.25,
                      border: '1px solid var(--accent, #2563eb)',
                      display: 'inline-block',
                    }}
                  />
                  <span>{ui.legendWindow}</span>
                </span>
              )}
              <span className="row" style={{ gap: '0.35rem', justifyContent: 'flex-start' }}>
                <span
                  aria-hidden
                  style={{
                    width: '18px',
                    height: '4px',
                    borderRadius: '2px',
                    background: '#c99763',
                    display: 'inline-block',
                  }}
                />
                <span>{ui.legendWound}</span>
              </span>
            </div>

            <div className="meta" aria-live="polite">
              {lastPlucked ? (
                <>
                  {ui.lastPluckedLabel}:{' '}
                  <code className="output" dir="ltr">
                    {lastPlucked.fullNoteName} · {fmtHz(lastPlucked.hz)} {ui.hzUnit} (
                    {ui.stringShortLabel} {formatNumber(lang, lastPlucked.stringNumber)},{' '}
                    {ui.fretShortLabel} {formatNumber(lang, lastPlucked.fret)})
                  </code>
                </>
              ) : (
                ui.clickToPluckHint
              )}
            </div>
          </div>

          {audioUnavailable && (
            <p role="note" className="meta">
              {ui.audioUnavailable}
            </p>
          )}
        </div>
      </div>

      {snapshot && svgGeometry && (
        <div className="panel stack">
          <div className="row">
            <h2>{ui.fretboardHeading}</h2>
            <span className="meta" dir="ltr">
              {snapshot.rootName} {activePatternLabel} · {MIN_FRET}–{snapshot.fretMax}
            </span>
          </div>

          <div className="table-scroll" style={{ direction: 'ltr' }}>
            <svg
              role="group"
              aria-label={ui.fretboardAria}
              viewBox={`0 0 ${svgGeometry.svgWidth} ${svgGeometry.svgHeight}`}
              style={{
                direction: 'ltr',
                display: 'block',
                width: '100%',
                height: 'auto',
                minWidth: `${Math.min(760, Math.round(svgGeometry.svgWidth * 0.78))}px`,
                userSelect: 'none',
              }}
            >
              {/* Fingerboard wood background */}
              <rect
                x={svgGeometry.fretAreaX}
                y={svgGeometry.boardTop - 16}
                width={svgGeometry.fretAreaWidth}
                height={svgGeometry.boardHeight + 32}
                rx={6}
                fill="#29201a"
                stroke="#4a3b31"
                strokeWidth={1.5}
              />

              {/* Subtle horizontal grain sheen */}
              <rect
                x={svgGeometry.fretAreaX + 1}
                y={svgGeometry.boardTop - 15}
                width={Math.max(0, svgGeometry.fretAreaWidth - 2)}
                height={Math.round((svgGeometry.boardHeight + 30) * 0.42)}
                rx={5}
                fill="#ffffff"
                opacity={0.035}
              />

              {/* Position window highlight band */}
              {snapshot.windowEnabled && (() => {
                const startRange = svgGeometry.getFretXRange(snapshot.windowStart);
                const endRange = svgGeometry.getFretXRange(snapshot.windowEnd);
                const winX = Math.min(startRange.x, endRange.x);
                const winMaxX = Math.max(
                  startRange.x + startRange.width,
                  endRange.x + endRange.width,
                );
                return (
                  <rect
                    x={winX}
                    y={svgGeometry.boardTop - 16}
                    width={winMaxX - winX}
                    height={svgGeometry.boardHeight + 32}
                    fill="var(--accent, #2563eb)"
                    opacity={0.18}
                    stroke="var(--accent, #2563eb)"
                    strokeWidth={1.5}
                    strokeOpacity={0.75}
                    rx={3}
                  />
                );
              })()}

              {/* Pearl inlay dots */}
              {INLAY_SINGLE_FRETS.filter((f) => f <= snapshot.fretMax).map((fret) => {
                const { center } = svgGeometry.getFretXRange(fret);
                const midY = svgGeometry.boardTop + svgGeometry.boardHeight / 2;
                return (
                  <circle
                    key={`inlay-${fret}`}
                    cx={center}
                    cy={midY}
                    r={6}
                    fill="#ede6d6"
                    opacity={0.72}
                  />
                );
              })}

              {INLAY_DOUBLE_FRETS.filter((f) => f <= snapshot.fretMax).map((fret) => {
                const { center } = svgGeometry.getFretXRange(fret);
                const upperY = svgGeometry.boardTop + svgGeometry.boardHeight * 0.25;
                const lowerY = svgGeometry.boardTop + svgGeometry.boardHeight * 0.75;
                return (
                  <g key={`inlay-double-${fret}`}>
                    <circle cx={center} cy={upperY} r={6} fill="#ede6d6" opacity={0.78} />
                    <circle cx={center} cy={lowerY} r={6} fill="#ede6d6" opacity={0.78} />
                  </g>
                );
              })}

              {/* Fret wires */}
              {Array.from({ length: snapshot.fretMax }, (_, idx) => idx + 1).map((fret) => {
                const range = svgGeometry.getFretXRange(fret);
                const wireX = leftHanded ? range.x : range.x + range.width;
                return (
                  <line
                    key={`wire-${fret}`}
                    x1={wireX}
                    y1={svgGeometry.boardTop - 16}
                    x2={wireX}
                    y2={svgGeometry.boardBottom + 16}
                    stroke="#b8bec8"
                    strokeWidth={2}
                  />
                );
              })}

              {/* Bone nut separating open strings from fret 1 */}
              <rect
                x={svgGeometry.nutX - 4}
                y={svgGeometry.boardTop - 17}
                width={8}
                height={svgGeometry.boardHeight + 34}
                rx={2}
                fill="#f4efe3"
                stroke="#b5ab98"
                strokeWidth={1}
              />

              {/* Fret numbers along bottom */}
              {Array.from({ length: snapshot.fretMax + 1 }, (_, fret) => {
                const { center } = svgGeometry.getFretXRange(fret);
                const isInlay =
                  INLAY_SINGLE_FRETS.includes(fret) || INLAY_DOUBLE_FRETS.includes(fret);
                return (
                  <text
                    key={`fret-num-${fret}`}
                    x={center}
                    y={svgGeometry.svgHeight - 8}
                    textAnchor="middle"
                    fontSize={isInlay ? 12 : 11}
                    fontWeight={isInlay || fret === 0 ? 700 : 500}
                    fill="currentColor"
                    opacity={isInlay || fret === 0 ? 0.92 : 0.62}
                  >
                    {fret === 0 ? ui.openStringLabel : String(fret)}
                  </text>
                );
              })}

              {/* Strings (wound vs plain steel) */}
              {snapshot.strings.map((row, rowIdx) => {
                const y = svgGeometry.getStringY(rowIdx);
                const sideLabelX = leftHanded
                  ? svgGeometry.svgWidth - 16
                  : 16;
                return (
                  <g key={`str-${row.stringNumber}`}>
                    <text
                      x={sideLabelX}
                      y={y + 4}
                      textAnchor="middle"
                      fontSize={12}
                      fontWeight={700}
                      fill="currentColor"
                      opacity={0.85}
                    >
                      {row.openNoteName}
                    </text>
                    <line
                      x1={svgGeometry.fretAreaX}
                      y1={y}
                      x2={svgGeometry.fretAreaX + svgGeometry.fretAreaWidth}
                      y2={y}
                      stroke={row.isWound ? '#c99763' : '#d8dee6'}
                      strokeWidth={row.strokeWidth}
                    />
                    {row.isWound && (
                      <line
                        x1={svgGeometry.fretAreaX}
                        y1={y}
                        x2={svgGeometry.fretAreaX + svgGeometry.fretAreaWidth}
                        y2={y}
                        stroke="#7a5632"
                        strokeWidth={Math.max(1, row.strokeWidth - 0.8)}
                        strokeDasharray="2 2.5"
                        opacity={0.65}
                      />
                    )}
                  </g>
                );
              })}

              {/* Interactive fret cells & note markers */}
              {snapshot.strings.map((row, rowIdx) => {
                const y = svgGeometry.getStringY(rowIdx);
                return row.cells.map((cell) => {
                  const range = svgGeometry.getFretXRange(cell.fret);
                  const key = `${cell.stringNumber}-${cell.fret}`;
                  const isPulsing = activePulseKey === key;
                  const isHovered = hoveredKey === key;
                  const markerOpacity = !cell.isActive ? 0 : cell.inWindow ? 1 : 0.34;
                  const labelText = cell.isActive ? cell.label : cell.noteName;
                  const ariaText = `${ui.stringShortLabel} ${cell.stringNumber}, ${ui.fretShortLabel} ${cell.fret}, ${cell.fullNoteName} (${fmtHz(cell.hz)} ${ui.hzUnit})${cell.interval ? `, ${cell.interval}` : ''}`;

                  return (
                    <g
                      key={key}
                      role="button"
                      tabIndex={0}
                      aria-label={ariaText}
                      onClick={() => handlePluckCell(cell)}
                      onMouseEnter={() => setHoveredKey(key)}
                      onMouseLeave={() => setHoveredKey(null)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handlePluckCell(cell);
                        }
                      }}
                      style={{ cursor: 'pointer', outline: 'none' }}
                    >
                      {/* Full-cell click target */}
                      <rect
                        x={range.x}
                        y={y - svgGeometry.stringGap / 2}
                        width={range.width}
                        height={svgGeometry.stringGap}
                        fill={isHovered && !cell.isActive ? 'rgba(255,255,255,0.14)' : 'transparent'}
                        rx={3}
                      />

                      {/* Hover ghost note for inactive frets */}
                      {!cell.isActive && isHovered && (
                        <g style={{ pointerEvents: 'none' }}>
                          <circle
                            cx={range.center}
                            cy={y}
                            r={svgGeometry.markerRadius - 1}
                            fill="#0f172a"
                            stroke="#cbd5e1"
                            strokeWidth={1.2}
                            opacity={0.9}
                          />
                          <text
                            x={range.center}
                            y={y + 3.5}
                            textAnchor="middle"
                            fontSize={10}
                            fontWeight={600}
                            fill="#f8fafc"
                          >
                            {labelText}
                          </text>
                        </g>
                      )}

                      {/* Pulse ring when plucked */}
                      {isPulsing && (
                        <circle
                          cx={range.center}
                          cy={y}
                          r={svgGeometry.markerRadius + 5}
                          fill="none"
                          stroke={cell.isRoot ? '#ffffff' : 'var(--accent, #2563eb)'}
                          strokeWidth={2.5}
                          opacity={0.9}
                        />
                      )}

                      {/* Active scale or chord marker */}
                      {cell.isActive && (
                        <g opacity={markerOpacity} style={{ pointerEvents: 'none' }}>
                          <circle
                            cx={range.center}
                            cy={y}
                            r={cell.isRoot ? svgGeometry.markerRadius + 1 : svgGeometry.markerRadius}
                            fill={cell.isRoot ? 'var(--accent, #2563eb)' : '#f8fafc'}
                            stroke={cell.isRoot ? '#ffffff' : '#334155'}
                            strokeWidth={cell.isRoot ? 2 : 1.5}
                          />
                          <text
                            x={range.center}
                            y={y + 3.8}
                            textAnchor="middle"
                            fontSize={labelText.length > 2 ? 9.2 : 10.6}
                            fontWeight={700}
                            fill={cell.isRoot ? '#ffffff' : '#0f172a'}
                          >
                            {labelText}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                });
              })}
            </svg>
          </div>
        </div>
      )}

      {snapshot && (
        <div className="panel stack">
          <div className="row">
            <h2>{ui.breakdownHeading}</h2>
            <code className="output" dir="ltr">
              {snapshot.rootName}: {snapshot.pattern.formula}
            </code>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">{ui.colNote}</th>
                  <th scope="col">{ui.colInterval}</th>
                  <th scope="col">{ui.colDegree}</th>
                  <th scope="col">{ui.colSemitones}</th>
                  <th scope="col">{ui.colRole}</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.pattern.notes.map((row) => (
                  <tr key={`${row.interval}-${row.semitones}`}>
                    <td>
                      <code className="output" dir="ltr">
                        {row.noteName}
                      </code>
                    </td>
                    <td dir="ltr">
                      <strong>{row.interval}</strong>
                    </td>
                    <td dir="ltr">{row.degree}</td>
                    <td dir="ltr">+{formatNumber(lang, row.semitones)}</td>
                    <td>{row.isRoot ? ui.roleRoot : ui.roleTone}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
