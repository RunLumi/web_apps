import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconDownload,
  IconPlayerPlay,
  IconPlayerStop,
  IconVolume,
} from '@tabler/icons-react';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_FREQUENCY,
  DEFAULT_PAN,
  DEFAULT_SAMPLE_RATE,
  DEFAULT_VOLUME_PCT,
  DEFAULT_WAVEFORM,
  DEFAULT_WAV_DURATION_SEC,
  FREQUENCY_PRESETS,
  HZ_FORMAT,
  MAX_PAN,
  MAX_VOLUME_PCT,
  MAX_WAV_DURATION_SEC,
  MIN_PAN,
  MIN_VOLUME_PCT,
  MIN_WAV_DURATION_SEC,
  WAVEFORMS,
  buildToneWavBytes,
  buildWaveformPath,
  clampPan,
  computeAcoustics,
  decimalMarkFor,
  formatFrequencyInput,
  formatPanText,
  formatWavFilename,
  hzToSliderPos,
  parseFrequencyInput,
  scaleFrequency,
  sliderPosToHz,
  type FrequencyValidationError,
  type PresetId,
  type Waveform,
} from './tone';

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

type AudioGraph = {
  ctx: AudioContext;
  osc: OscillatorNode;
  gain: GainNode;
  panner: StereoPannerNode | null;
};

const WAVEFORM_UI_KEY: Record<Waveform, string> = {
  sine: 'waveSine',
  square: 'waveSquare',
  sawtooth: 'waveSawtooth',
  triangle: 'waveTriangle',
};

const PRESET_UI_KEY: Record<PresetId, string> = {
  sub: 'presetSub',
  c4_sci: 'presetC4Sci',
  hz432: 'preset432',
  a4: 'presetA4',
  hz528: 'preset528',
  test: 'presetTest',
  hz4000: 'preset4000',
  hz8000: 'preset8000',
};

const SVG_WIDTH = 480;
const SVG_HEIGHT = 176;
const STOP_FADE_SEC = 0.035;
const START_FADE_SEC = 0.03;

function getFreqErrorText(error: FrequencyValidationError, ui: Record<string, string>): string {
  if (error === 'empty') return ui.errorEmpty;
  if (error === 'not_a_number') return ui.errorNotANumber;
  return ui.errorOutOfRange;
}

export default function App({ lang, ui }: AppProps) {
  const [freq, setFreq] = useState<number>(DEFAULT_FREQUENCY);
  const [freqInput, setFreqInput] = useState<string>(String(DEFAULT_FREQUENCY));
  const [inputError, setInputError] = useState<FrequencyValidationError | null>(null);
  const [waveform, setWaveform] = useState<Waveform>(DEFAULT_WAVEFORM);
  const [volumePct, setVolumePct] = useState<number>(DEFAULT_VOLUME_PCT);
  const [pan, setPan] = useState<number>(DEFAULT_PAN);
  const [durationSec, setDurationSec] = useState<number>(DEFAULT_WAV_DURATION_SEC);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<boolean>(false);
  const [wavError, setWavError] = useState<boolean>(false);

  const audioRef = useRef<AudioGraph | null>(null);
  const stopTimerRef = useRef<number | null>(null);

  const clearStopTimer = useCallback(() => {
    if (stopTimerRef.current !== null) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
  }, []);

  const destroyAudioImmediately = useCallback(() => {
    clearStopTimer();
    const graph = audioRef.current;
    if (!graph) return;
    audioRef.current = null;
    try {
      graph.osc.stop();
    } catch {
      // Oscillator may already be stopped
    }
    try {
      graph.osc.disconnect();
      graph.gain.disconnect();
      graph.panner?.disconnect();
    } catch {
      // Ignore disconnect errors during teardown
    }
    graph.ctx.close().catch(() => {});
  }, [clearStopTimer]);

  const stopTone = useCallback(() => {
    clearStopTimer();
    const graph = audioRef.current;
    if (!graph) {
      setIsPlaying(false);
      return;
    }

    audioRef.current = null;
    const now = graph.ctx.currentTime;
    try {
      graph.gain.gain.cancelScheduledValues(now);
      graph.gain.gain.setValueAtTime(Math.max(0.0001, graph.gain.gain.value), now);
      graph.gain.gain.linearRampToValueAtTime(0.0001, now + STOP_FADE_SEC);
      graph.osc.stop(now + STOP_FADE_SEC + 0.01);
    } catch {
      try {
        graph.osc.stop();
      } catch {
        // Ignore if already stopped
      }
    }

    stopTimerRef.current = window.setTimeout(() => {
      stopTimerRef.current = null;
      try {
        graph.osc.disconnect();
        graph.gain.disconnect();
        graph.panner?.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      graph.ctx.close().catch(() => {});
    }, Math.round((STOP_FADE_SEC + 0.06) * 1000));

    setIsPlaying(false);
  }, [clearStopTimer]);

  const startTone = useCallback(() => {
    destroyAudioImmediately();

    const AudioCtx = window.AudioContext || (window as AudioWindow).webkitAudioContext;
    if (!AudioCtx) {
      setAudioError(true);
      setIsPlaying(false);
      return;
    }

    let ctx: AudioContext;
    try {
      ctx = new AudioCtx();
    } catch {
      setAudioError(true);
      setIsPlaying(false);
      return;
    }

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;

    osc.type = waveform;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);

    const targetGain = Math.max(0, Math.min(1, volumePct / 100));
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(targetGain, ctx.currentTime + START_FADE_SEC);

    osc.connect(gain);
    if (panner) {
      panner.pan.setValueAtTime(clampPan(pan), ctx.currentTime);
      gain.connect(panner);
      panner.connect(ctx.destination);
    } else {
      gain.connect(ctx.destination);
    }

    osc.start(ctx.currentTime);
    audioRef.current = { ctx, osc, gain, panner };
    setAudioError(false);
    setIsPlaying(true);
  }, [destroyAudioImmediately, freq, pan, volumePct, waveform]);

  const togglePlayback = () => {
    if (isPlaying) {
      stopTone();
    } else {
      startTone();
    }
  };

  useEffect(() => {
    const graph = audioRef.current;
    if (!graph) return;
    const now = graph.ctx.currentTime;
    graph.osc.frequency.setTargetAtTime(freq, now, 0.015);
  }, [freq]);

  useEffect(() => {
    const graph = audioRef.current;
    if (!graph) return;
    graph.osc.type = waveform;
  }, [waveform]);

  useEffect(() => {
    const graph = audioRef.current;
    if (!graph) return;
    const now = graph.ctx.currentTime;
    const targetGain = Math.max(0, Math.min(1, volumePct / 100));
    graph.gain.gain.cancelScheduledValues(now);
    graph.gain.gain.setTargetAtTime(targetGain, now, 0.02);
  }, [volumePct]);

  useEffect(() => {
    const graph = audioRef.current;
    if (!graph || !graph.panner) return;
    const now = graph.ctx.currentTime;
    graph.panner.pan.setTargetAtTime(clampPan(pan), now, 0.015);
  }, [pan]);

  useEffect(() => {
    return () => {
      destroyAudioImmediately();
    };
  }, [destroyAudioImmediately]);

  const applyFrequency = (nextHz: number) => {
    const clean = Math.round(nextHz * 100) / 100;
    setFreq(clean);
    setFreqInput(formatFrequencyInput(clean, decimalMarkFor(lang)));
    setInputError(null);
    setWavError(false);
  };

  const handleFreqInputChange = (raw: string) => {
    setFreqInput(raw);
    const parsed = parseFrequencyInput(raw, decimalMarkFor(lang));
    if (!parsed.ok) {
      setInputError(parsed.error);
      return;
    }
    setInputError(null);
    setFreq(parsed.hz);
    setWavError(false);
  };

  const handleFreqSliderChange = (pos: number) => {
    const nextHz = sliderPosToHz(pos);
    applyFrequency(nextHz);
  };

  const handleScale = (factor: 0.5 | 2) => {
    const scaled = scaleFrequency(freq, factor);
    if (!scaled.ok) {
      setInputError(scaled.error);
      return;
    }
    applyFrequency(scaled.hz);
  };

  const handleDownloadWav = () => {
    const res = buildToneWavBytes(freq, waveform, durationSec, volumePct / 100, DEFAULT_SAMPLE_RATE);
    if (!res.ok) {
      setWavError(true);
      return;
    }
    setWavError(false);
    const copy = new Uint8Array(res.bytes.byteLength);
    copy.set(res.bytes);
    const blob = new Blob([copy], { type: 'audio/wav' });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = formatWavFilename(freq, waveform, durationSec);
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
  };

  const acoustics = useMemo(() => computeAcoustics(freq), [freq]);
  const waveformPath = useMemo(
    () => buildWaveformPath(waveform, SVG_WIDTH, SVG_HEIGHT, 2, 240, 18),
    [waveform],
  );
  const sliderPos = useMemo(() => hzToSliderPos(freq), [freq]);
  const canHalve = scaleFrequency(freq, 0.5).ok;
  const canDouble = scaleFrequency(freq, 2).ok;

  const fmtHz = useCallback((value: number) => formatNumber(lang, value, HZ_FORMAT), [lang]);

  const fmtMs = useCallback(
    (value: number) =>
      formatNumber(lang, value, {
        minimumFractionDigits: 3,
        maximumFractionDigits: 3,
      }),
    [lang],
  );

  const fmtLen = useCallback(
    (value: number) =>
      formatNumber(lang, value, {
        minimumFractionDigits: value < 10 ? 3 : 2,
        maximumFractionDigits: value < 10 ? 3 : 2,
      }),
    [lang],
  );

  const panLabelText = useMemo(
    () => formatPanText(lang, pan, { left: ui.panLeft, center: ui.panCenter, right: ui.panRight }),
    [lang, pan, ui.panCenter, ui.panLeft, ui.panRight],
  );

  const centsLabelText = useMemo(() => {
    if (!acoustics.ok) return '';
    const cents = acoustics.data.note.cents;
    if (cents === 0) return ui.inTune;
    const sign = cents > 0 ? '+' : '';
    return `${sign}${formatNumber(lang, cents, { minimumFractionDigits: 0, maximumFractionDigits: 1 })} ${ui.centsUnit}`;
  }, [acoustics, lang, ui.centsUnit, ui.inTune]);

  const expectedWavBytes = 44 + Math.round(durationSec * DEFAULT_SAMPLE_RATE) * 2;
  const expectedWavKb = expectedWavBytes / 1024;

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.controlsHeading}</h2>

        <div className="panel stack">
          <div className="row">
            <div className="stat" dir="ltr">
              <strong>{fmtHz(freq)}</strong>
              <span>{ui.hzUnit}</span>
            </div>
            {acoustics.ok && (
              <div className="stat" dir="ltr">
                <strong>{acoustics.data.note.name}</strong>
                <span>{ui[WAVEFORM_UI_KEY[waveform]]}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            className="btn primary"
            aria-pressed={isPlaying}
            onClick={togglePlayback}
            style={{
              minHeight: '3.75rem',
              width: '100%',
              justifyContent: 'center',
              fontSize: '1.1rem',
              touchAction: 'manipulation',
            }}
          >
            {isPlaying ? (
              <IconPlayerStop size={22} aria-hidden />
            ) : (
              <IconPlayerPlay size={22} aria-hidden />
            )}
            {isPlaying ? ui.stopButton : ui.playButton}
          </button>

          <p className="meta" aria-live="polite">
            <IconVolume size={16} aria-hidden style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.35rem' }} />
            {isPlaying ? ui.playingStatus : ui.stoppedStatus} ·{' '}
            <strong dir="ltr">
              {fmtHz(freq)} {ui.hzUnit}
            </strong>{' '}
            · {ui[WAVEFORM_UI_KEY[waveform]]}
          </p>

          {audioError && <p role="alert">{ui.audioError}</p>}
        </div>

        <p className="meta" role="note">
          <strong>{ui.safetyTitle}</strong> {ui.safetyBody}
        </p>

        <div className="stack">
          <span className="meta">{ui.waveformLabel}</span>
          <div className="actions">
            {WAVEFORMS.map((wf) => (
              <button
                key={wf}
                type="button"
                className="btn"
                aria-pressed={waveform === wf}
                onClick={() => setWaveform(wf)}
              >
                {ui[WAVEFORM_UI_KEY[wf]]}
              </button>
            ))}
          </div>
        </div>

        <div className="pair">
          <label>
            {ui.freqInputLabel}
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={freqInput}
              placeholder={ui.freqPlaceholder}
              aria-invalid={inputError !== null}
              onChange={(e) => handleFreqInputChange(e.target.value)}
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

        {inputError && <p role="alert">{getFreqErrorText(inputError, ui)}</p>}

        <label className="range">
          <span className="row">
            {ui.freqSliderLabel}
            <strong dir="ltr">
              {fmtHz(freq)} {ui.hzUnit}
            </strong>
          </span>
          <input
            type="range"
            aria-label={ui.freqSliderLabel}
            aria-valuetext={`${fmtHz(freq)} ${ui.hzUnit}`}
            min={0}
            max={1000}
            step={1}
            value={sliderPos}
            onChange={(e) => handleFreqSliderChange(Number(e.target.value))}
          />
        </label>

        <div className="pair">
          <label className="range">
            <span className="row">
              {ui.volumeLabel}
              <strong dir="ltr">{formatPercent(lang, volumePct / 100)}</strong>
            </span>
            <input
              type="range"
              aria-label={ui.volumeLabel}
              aria-valuetext={formatPercent(lang, volumePct / 100)}
              min={MIN_VOLUME_PCT}
              max={MAX_VOLUME_PCT}
              step={1}
              value={volumePct}
              onChange={(e) => setVolumePct(Number(e.target.value))}
            />
          </label>

          <label className="range">
            <span className="row">
              {ui.panLabel}
              <strong dir="ltr">{panLabelText}</strong>
            </span>
            <input
              type="range"
              aria-label={ui.panLabel}
              aria-valuetext={panLabelText}
              min={MIN_PAN}
              max={MAX_PAN}
              step={0.05}
              value={pan}
              onChange={(e) => setPan(clampPan(Number(e.target.value)))}
            />
          </label>
        </div>

        {pan !== 0 && (
          <div className="actions">
            <button type="button" className="btn" onClick={() => setPan(DEFAULT_PAN)}>
              {ui.panCenterButton}
            </button>
          </div>
        )}

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            {FREQUENCY_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                aria-pressed={Math.abs(freq - preset.hz) < 0.01}
                onClick={() => applyFrequency(preset.hz)}
              >
                {ui[PRESET_UI_KEY[preset.id]]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="panel stack">
        <div className="row">
          <h2>{ui.previewHeading}</h2>
          <span className="meta">{ui.cyclesLabel}</span>
        </div>

        <div
          dir="ltr"
          style={{
            border: '1px solid var(--border, currentColor)',
            borderRadius: '0.6rem',
            padding: '0.5rem',
            overflow: 'hidden',
          }}
        >
          <svg
            role="img"
            aria-label={ui.waveformChartAria}
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            style={{ width: '100%', height: 'auto', display: 'block' }}
          >
            <line
              x1={0}
              y1={SVG_HEIGHT / 2}
              x2={SVG_WIDTH}
              y2={SVG_HEIGHT / 2}
              stroke="currentColor"
              strokeOpacity={0.25}
              strokeDasharray="4 4"
            />
            <line
              x1={SVG_WIDTH / 2}
              y1={0}
              x2={SVG_WIDTH / 2}
              y2={SVG_HEIGHT}
              stroke="currentColor"
              strokeOpacity={0.18}
              strokeDasharray="4 4"
            />
            <path
              d={waveformPath}
              fill="none"
              stroke="var(--accent, currentColor)"
              strokeWidth={3}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {acoustics.ok && (
          <>
            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <th scope="row">{ui.noteLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {acoustics.data.note.name}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.targetHzLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {fmtHz(acoustics.data.note.targetHz)} {ui.hzUnit}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.centsLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {centsLabelText}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.periodLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {fmtMs(acoustics.data.periodMs)} {ui.msUnit}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.wavelengthLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {fmtLen(acoustics.data.wavelengthMeters)} {ui.mUnit} (
                        {fmtLen(acoustics.data.wavelengthFeet)} {ui.ftUnit})
                      </code>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="meta">{ui.speedOfSoundNote}</p>
          </>
        )}

        <div className="stack">
          <h3>{ui.wavHeading}</h3>
          <label className="range">
            <span className="row">
              {ui.wavDurationLabel}
              <strong dir="ltr">
                {formatNumber(lang, durationSec)} {ui.secUnit}
              </strong>
            </span>
            <input
              type="range"
              aria-label={ui.wavDurationLabel}
              min={MIN_WAV_DURATION_SEC}
              max={MAX_WAV_DURATION_SEC}
              step={1}
              value={durationSec}
              onChange={(e) => {
                setDurationSec(Number(e.target.value));
                setWavError(false);
              }}
            />
          </label>
          <div className="actions">
            <button type="button" className="btn primary" onClick={handleDownloadWav}>
              <IconDownload size={18} aria-hidden />
              {ui.wavButton}
            </button>
          </div>
          <p className="meta">
            {ui.wavMeta} ·{' '}
            <span dir="ltr">
              ~{formatNumber(lang, expectedWavKb, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}{' '}
              {ui.kibUnit}
            </span>
          </p>
          {wavError && <p role="alert">{ui.errorWav}</p>}
        </div>
      </div>
    </div>
  );
}
