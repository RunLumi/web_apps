import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IconPlayerPause, IconPlayerPlay, IconRestore } from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BPM_PRESETS,
  DEFAULT_BPM,
  computeBpmFromTaps,
  computeNoteDurations,
  SPACE_KEEPS_NATIVE_SELECTOR,
  formatDelayTableText,
  isHeldEnterRepeat,
  isSpaceTapKey,
  nextBeatAtMs,
  parseBpmInput,
  scaleBpm,
  type BpmPresetId,
  type BpmValidationError,
  type NoteId,
  type TempoMarkingKey,
} from './bpm';

const MARKING_UI_KEY: Record<TempoMarkingKey, string> = {
  largo: 'markingLargo',
  adagio: 'markingAdagio',
  andante: 'markingAndante',
  moderato: 'markingModerato',
  allegro: 'markingAllegro',
  vivace: 'markingVivace',
  presto: 'markingPresto',
  prestissimo: 'markingPrestissimo',
};

const NOTE_UI_KEY: Record<NoteId, string> = {
  '1/1': 'noteWhole',
  '1/2': 'noteHalf',
  '1/4': 'noteQuarter',
  '1/8': 'noteEighth',
  '1/16': 'noteSixteenth',
  '1/32': 'noteThirtySecond',
  '1/64': 'noteSixtyFourth',
};

const PRESET_UI_KEY: Record<BpmPresetId, string> = {
  'hip-hop': 'presetHipHop',
  standard: 'presetStandard',
  house: 'presetHouse',
  trap: 'presetTrap',
  dnb: 'presetDnb',
};

function getErrorText(error: BpmValidationError, ui: Record<string, string>): string {
  if (error === 'empty') return ui.errorEmpty;
  if (error === 'not_a_number') return ui.errorNotANumber;
  return ui.errorOutOfRange;
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest(SPACE_KEEPS_NATIVE_SELECTOR)) {
    return true;
  }
  return target instanceof HTMLElement && target.isContentEditable;
}

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

export default function App({ lang, ui, common }: AppProps) {
  const [bpm, setBpm] = useState<number>(DEFAULT_BPM);
  const [bpmInput, setBpmInput] = useState<string>(String(DEFAULT_BPM));
  const [inputError, setInputError] = useState<BpmValidationError | null>(null);
  const [taps, setTaps] = useState<number[]>([]);
  const [tapWasReset, setTapWasReset] = useState(false);
  const [tapPulse, setTapPulse] = useState(false);

  const [metronomeOn, setMetronomeOn] = useState(false);
  const [metronomeError, setMetronomeError] = useState(false);

  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;

  const tapsRef = useRef<number[]>(taps);
  tapsRef.current = taps;

  const audioCtxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const beatRef = useRef<number>(0);
  const pulseTimerRef = useRef<number | null>(null);

  const tapResult = useMemo(() => computeBpmFromTaps(taps), [taps]);
  const durations = useMemo(() => computeNoteDurations(bpm), [bpm]);

  const stopMetronome = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (audioCtxRef.current) {
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      ctx.close().catch(() => {});
    }
    beatRef.current = 0;
  }, []);

  const playClick = useCallback((ctx: AudioContext, accented: boolean) => {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accented ? 1040 : 760, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(accented ? 0.2 : 0.12, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }, []);

  useEffect(() => {
    if (!metronomeOn) {
      stopMetronome();
      return;
    }

    const AudioCtx = window.AudioContext || (window as AudioWindow).webkitAudioContext;
    if (!AudioCtx) {
      setMetronomeError(true);
      setMetronomeOn(false);
      return;
    }

    let cancelled = false;
    let ctx: AudioContext;
    try {
      ctx = new AudioCtx();
    } catch {
      setMetronomeError(true);
      setMetronomeOn(false);
      return;
    }

    audioCtxRef.current = ctx;
    beatRef.current = 0;
    setMetronomeError(false);

    let beatAt = performance.now();
    const tick = () => {
      if (cancelled) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      playClick(ctx, beatRef.current % 4 === 0);
      beatRef.current = (beatRef.current + 1) % 4;

      const intervalMs = Math.max(200, Math.min(3000, 60000 / bpmRef.current));
      const now = performance.now();
      beatAt = nextBeatAtMs(beatAt, now, intervalMs);
      timerRef.current = window.setTimeout(tick, beatAt - now);
    };

    tick();

    return () => {
      cancelled = true;
      stopMetronome();
    };
  }, [metronomeOn, playClick, stopMetronome]);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
      stopMetronome();
    };
  }, [stopMetronome]);

  const applyBpm = useCallback((nextBpm: number) => {
    const clean = Math.round(nextBpm * 100) / 100;
    setBpm(clean);
    setBpmInput(String(clean));
    setInputError(null);
  }, []);

  const handleTap = useCallback(() => {
    const now = performance.now();
    setTapPulse(true);
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    pulseTimerRef.current = window.setTimeout(() => setTapPulse(false), 120);

    const computed = computeBpmFromTaps([...tapsRef.current, now]);
    tapsRef.current = computed.activeTimestampsMs;
    setTaps(computed.activeTimestampsMs);
    setTapWasReset(computed.wasReset);
    if (computed.bpmRounded !== null) {
      setBpm(computed.bpmRounded);
      setBpmInput(String(computed.bpmRounded));
      setInputError(null);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isSpaceTapKey(e)) return;
      if (isInteractiveTarget(e.target)) return;
      e.preventDefault();
      handleTap();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTap]);

  const handleResetTaps = () => {
    tapsRef.current = [];
    setTaps([]);
    setTapWasReset(false);
  };

  const handleBpmInputChange = (raw: string) => {
    setBpmInput(raw);
    const parsed = parseBpmInput(raw);
    if (!parsed.ok) {
      setInputError(parsed.error);
      return;
    }
    setInputError(null);
    setBpm(parsed.bpm);
    tapsRef.current = [];
    setTaps([]);
    setTapWasReset(false);
  };

  const handleScale = (factor: 0.5 | 2) => {
    const scaled = scaleBpm(bpm, factor);
    if (!scaled.ok) {
      setInputError(scaled.error);
      return;
    }
    tapsRef.current = [];
    setTaps([]);
    setTapWasReset(false);
    applyBpm(scaled.bpm);
  };

  const handlePreset = (presetBpm: number) => {
    tapsRef.current = [];
    setTaps([]);
    setTapWasReset(false);
    applyBpm(presetBpm);
  };

  const canHalve = scaleBpm(bpm, 0.5).ok;
  const canDouble = scaleBpm(bpm, 2).ok;

  const fmtMs = useCallback(
    (ms: number) =>
      formatNumber(lang, ms, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    [lang],
  );

  const fmtReverbMs = useCallback(
    (ms: number) =>
      formatNumber(lang, ms, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 2,
      }),
    [lang],
  );

  const fmtHz = useCallback(
    (hz: number) =>
      formatNumber(lang, hz, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    [lang],
  );

  const fmtBpm = useCallback(
    (val: number) =>
      formatNumber(lang, val, {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }),
    [lang],
  );

  const copyText = useMemo(() => {
    if (!durations.ok) return '';
    return formatDelayTableText(
      durations,
      {
        header: ui.copyHeader,
        noteCol: ui.noteCol,
        straightCol: ui.straightCol,
        dottedCol: ui.dottedCol,
        tripletCol: ui.tripletCol,
        reverbHeader: ui.reverbHeading,
        noteNames: {
          '1/1': ui.noteWhole,
          '1/2': ui.noteHalf,
          '1/4': ui.noteQuarter,
          '1/8': ui.noteEighth,
          '1/16': ui.noteSixteenth,
          '1/32': ui.noteThirtySecond,
          '1/64': ui.noteSixtyFourth,
        },
        reverbItems: {
          tight: ui.reverbPreDelayTight,
          short: ui.reverbPreDelayShort,
          medium: ui.reverbPreDelayMedium,
          halfBar: ui.reverbDecayHalfBar,
          oneBar: ui.reverbDecayOneBar,
          twoBars: ui.reverbDecayTwoBars,
        },
      },
      { bpm: fmtBpm, ms: fmtMs, reverbMs: fmtReverbMs, hz: fmtHz },
    );
  }, [durations, ui, fmtBpm, fmtMs, fmtReverbMs, fmtHz]);

  const markingLabel = durations.ok ? ui[MARKING_UI_KEY[durations.tempoMarking.key]] : '';
  const quarterRow = durations.ok ? durations.rows.find((r) => r.id === '1/4') : undefined;

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.tempoHeading}</h2>

        <div className="panel stack">
          <div className="stat" dir="ltr" role="status">
            <strong>{fmtBpm(bpm)}</strong>
            <span>{ui.bpmUnit}</span>
          </div>
          {durations.ok && quarterRow && (
            <p className="meta">
              {markingLabel} · {ui.quarterSummaryPrefix}:{' '}
              <span dir="ltr">
                {fmtMs(quarterRow.straight.ms)} {ui.msUnit} ({fmtHz(quarterRow.straight.hz)}{' '}
                {ui.hzUnit})
              </span>
            </p>
          )}
        </div>

        <button
          type="button"
          className="btn primary"
          onClick={handleTap}
          onKeyDown={(e) => {
            if (isHeldEnterRepeat(e)) e.preventDefault();
          }}
          style={{
            minHeight: '4.5rem',
            width: '100%',
            justifyContent: 'center',
            fontSize: '1.15rem',
            touchAction: 'manipulation',
            transform: tapPulse ? 'scale(0.985)' : undefined,
          }}
        >
          {ui.tapButton}
        </button>
        <p className="meta">{ui.tapHint}</p>

        <div className="actions">
          <button
            type="button"
            className="btn"
            onClick={handleResetTaps}
            disabled={taps.length === 0}
          >
            <IconRestore size={18} aria-hidden />
            {ui.resetTaps}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setMetronomeError(false);
              setMetronomeOn((on) => !on);
            }}
          >
            {metronomeOn ? (
              <IconPlayerPause size={18} aria-hidden />
            ) : (
              <IconPlayerPlay size={18} aria-hidden />
            )}
            {metronomeOn ? ui.metronomeOn : ui.metronomeOff}
          </button>
        </div>

        {metronomeError && <p role="alert">{ui.metronomeError}</p>}

        <div className="panel stack" aria-live="polite">
          {tapWasReset && tapResult.tapCount === 1 && (
            <p className="meta">{ui.tapResetNotice}</p>
          )}
          {tapResult.clamped && <p className="meta">{ui.clampedNotice}</p>}
          {tapResult.bpmExact === null ? (
            <p className="meta">
              {ui.tapsLabel}: <strong dir="ltr">{formatNumber(lang, tapResult.tapCount)}</strong> —{' '}
              {ui.tapReady}
            </p>
          ) : (
            <div className="pair" aria-live="off">
              <div className="meta">
                {ui.tapsLabel}:{' '}
                <strong dir="ltr">{formatNumber(lang, tapResult.windowTapCount)}</strong>
              </div>
              <div className="meta">
                {ui.stabilityLabel}:{' '}
                <strong dir="ltr">
                  {formatNumber(lang, tapResult.stabilityPct ?? 0, {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}
                  %
                </strong>
              </div>
              <div className="meta">
                {ui.avgLabel}:{' '}
                <strong dir="ltr">
                  {fmtMs(tapResult.avgIntervalMs ?? 0)} {ui.msUnit}
                </strong>
              </div>
              <div className="meta">
                {ui.minLabel} / {ui.maxLabel}:{' '}
                <strong dir="ltr">
                  {fmtMs(tapResult.minIntervalMs ?? 0)} / {fmtMs(tapResult.maxIntervalMs ?? 0)}{' '}
                  {ui.msUnit}
                </strong>
              </div>
            </div>
          )}
        </div>

        <div className="pair">
          <label>
            {ui.bpmInputLabel}
            <input
              type="text"
              inputMode="decimal"
              value={bpmInput}
              placeholder={ui.bpmPlaceholder}
              aria-invalid={inputError !== null}
              onChange={(e) => handleBpmInputChange(e.target.value)}
            />
          </label>
          <div className="actions" style={{ alignItems: 'flex-end' }}>
            <button
              type="button"
              className="btn"
              aria-label={ui.halfAria}
              disabled={!canHalve}
              onClick={() => handleScale(0.5)}
            >
              {ui.halfButton}
            </button>
            <button
              type="button"
              className="btn"
              aria-label={ui.doubleAria}
              disabled={!canDouble}
              onClick={() => handleScale(2)}
            >
              {ui.doubleButton}
            </button>
          </div>
        </div>

        {inputError && <p role="alert">{getErrorText(inputError, ui)}</p>}

        <div className="stack">
          <p className="meta">{ui.presetsLabel}</p>
          <div className="actions">
            {BPM_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                aria-pressed={bpm === preset.bpm}
                onClick={() => handlePreset(preset.bpm)}
              >
                {ui[PRESET_UI_KEY[preset.id]]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="panel stack">
        <div className="row">
          <h2>{ui.tableHeading}</h2>
          <Copy common={common} text={copyText} />
        </div>

        {durations.ok && (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{ui.noteCol}</th>
                    <th scope="col">{ui.straightCol}</th>
                    <th scope="col">{ui.dottedCol}</th>
                    <th scope="col">{ui.tripletCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {durations.rows.map((row) => (
                    <tr key={row.id}>
                      <th scope="row">{ui[NOTE_UI_KEY[row.id]]}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {fmtMs(row.straight.ms)} {ui.msUnit}
                        </code>
                        <div className="meta" dir="ltr">
                          {fmtHz(row.straight.hz)} {ui.hzUnit}
                        </div>
                      </td>
                      <td>
                        <code className="output" dir="ltr">
                          {fmtMs(row.dotted.ms)} {ui.msUnit}
                        </code>
                        <div className="meta" dir="ltr">
                          {fmtHz(row.dotted.hz)} {ui.hzUnit}
                        </div>
                      </td>
                      <td>
                        <code className="output" dir="ltr">
                          {fmtMs(row.triplet.ms)} {ui.msUnit}
                        </code>
                        <div className="meta" dir="ltr">
                          {fmtHz(row.triplet.hz)} {ui.hzUnit}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="stack">
              <h3>{ui.reverbHeading}</h3>
              <div className="table-scroll">
                <table>
                  <tbody>
                    <tr>
                      <th scope="row">{ui.reverbPreDelayTight}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {fmtReverbMs(durations.reverb.preDelayTightMs)} {ui.msUnit}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.reverbPreDelayShort}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {fmtReverbMs(durations.reverb.preDelayShortMs)} {ui.msUnit}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.reverbPreDelayMedium}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {fmtReverbMs(durations.reverb.preDelayMediumMs)} {ui.msUnit}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.reverbDecayHalfBar}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {fmtReverbMs(durations.reverb.decayHalfBarMs)} {ui.msUnit}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.reverbDecayOneBar}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {fmtReverbMs(durations.reverb.decayOneBarMs)} {ui.msUnit}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">{ui.reverbDecayTwoBars}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {fmtReverbMs(durations.reverb.decayTwoBarsMs)} {ui.msUnit}
                        </code>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
