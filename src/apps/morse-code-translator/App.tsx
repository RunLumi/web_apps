import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IconDownload, IconPlayerPlay, IconPlayerStop } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_FARNSWORTH_WPM,
  DEFAULT_FREQUENCY_HZ,
  DEFAULT_SAMPLE_RATE,
  DEFAULT_TEXT,
  DEFAULT_VOLUME_PCT,
  DEFAULT_WPM,
  ITU_MORSE_ENTRIES,
  MAX_FREQUENCY_HZ,
  MAX_VOLUME_PCT,
  MAX_WPM,
  MIN_FARNSWORTH_WPM,
  MIN_FREQUENCY_HZ,
  MIN_VOLUME_PCT,
  MIN_WPM,
  MORSE_PRESETS,
  buildTimingSchedule,
  decodeMorseToText,
  encodeTextToMorse,
  findActiveEvent,
  formatMorseWavFilename,
  generateMorseWav,
  type MorseCharGroup,
  type MorseError,
  type MorseMode,
  type MorseToken,
  type PresetId,
  type TimingEvent,
  type TimingSchedule,
} from './morse';

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

type AudioSession = {
  ctx: AudioContext;
  osc: OscillatorNode;
  gain: GainNode;
};

const PRESET_UI_KEY: Record<PresetId, string> = {
  sos: 'presetSos',
  cq: 'presetCq',
  hello: 'presetHello',
  regards: 'presetRegards',
};

const GROUP_UI_KEY: Record<MorseCharGroup, string> = {
  letter: 'referenceLetters',
  digit: 'referenceDigits',
  punctuation: 'referencePunctuation',
};

const GROUPS: readonly MorseCharGroup[] = ['letter', 'digit', 'punctuation'];
const AUDIO_RAMP_SEC = 0.005;
const AUDIO_LEAD_SEC = 0.025;
const DEFAULT_MORSE_TEXT = (() => {
  const res = encodeTextToMorse(DEFAULT_TEXT);
  return res.ok ? res.morse : '... --- ...';
})();

function getErrorText(error: MorseError, ui: Record<string, string>): string {
  if (error === 'input_too_long') return ui.errorInputTooLong;
  if (error === 'invalid_morse_chars') return ui.errorInvalidMorseChars;
  if (error === 'wav_too_long') return ui.errorWavTooLong;
  return ui.errorWav;
}

function groupEntriesByWord(tokens: readonly MorseToken[]): MorseToken[][] {
  const words: MorseToken[][] = [];
  for (const token of tokens) {
    while (words.length <= token.wordIndex) {
      words.push([]);
    }
    words[token.wordIndex].push(token);
  }
  return words.filter((w) => w.length > 0);
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<MorseMode>('encode');
  const [textInput, setTextInput] = useState<string>(DEFAULT_TEXT);
  const [morseInput, setMorseInput] = useState<string>(DEFAULT_MORSE_TEXT);
  const [stripDiacritics, setStripDiacritics] = useState<boolean>(true);
  const [charWpm, setCharWpm] = useState<number>(DEFAULT_WPM);
  const [effectiveWpm, setEffectiveWpm] = useState<number>(DEFAULT_FARNSWORTH_WPM);
  const [frequencyHz, setFrequencyHz] = useState<number>(DEFAULT_FREQUENCY_HZ);
  const [volumePct, setVolumePct] = useState<number>(DEFAULT_VOLUME_PCT);
  const [loop, setLoop] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [activeEvent, setActiveEvent] = useState<TimingEvent | null>(null);
  const [audioUnavailable, setAudioUnavailable] = useState<boolean>(false);
  const [wavError, setWavError] = useState<MorseError | null>(null);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  const audioRef = useRef<AudioSession | null>(null);
  const rafRef = useRef<number | null>(null);
  const loopStartMsRef = useRef<number>(0);
  const playingRef = useRef<boolean>(false);
  const loopRef = useRef<boolean>(loop);
  const scheduleRef = useRef<TimingSchedule | null>(null);
  const freqRef = useRef<number>(frequencyHz);
  const volRef = useRef<number>(volumePct);

  useEffect(() => {
    loopRef.current = loop;
  }, [loop]);

  useEffect(() => {
    freqRef.current = frequencyHz;
    if (audioRef.current) {
      try {
        audioRef.current.osc.frequency.setTargetAtTime(
          frequencyHz,
          audioRef.current.ctx.currentTime,
          0.01,
        );
      } catch {
        // Ignore live update errors on closed contexts
      }
    }
  }, [frequencyHz]);

  useEffect(() => {
    volRef.current = volumePct;
  }, [volumePct]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
    return undefined;
  }, []);

  const translation = useMemo(() => {
    if (mode === 'encode') {
      const res = encodeTextToMorse(textInput, { stripDiacritics });
      if (!res.ok) {
        return {
          ok: false as const,
          error: res.error,
        };
      }
      return {
        ok: true as const,
        output: res.morse,
        tokens: res.tokens,
        warnings: res.unsupported,
        warningKind: 'unsupported' as const,
        charCount: res.charCount,
        wordCount: res.wordCount,
        ditCount: res.ditCount,
        dahCount: res.dahCount,
        symbolCount: res.symbolCount,
      };
    }

    const res = decodeMorseToText(morseInput);
    if (!res.ok) {
      return {
        ok: false as const,
        error: res.error,
      };
    }
    return {
      ok: true as const,
      output: res.text,
      tokens: res.tokens,
      warnings: res.unknownCodes,
      warningKind: 'unknown' as const,
      charCount: res.charCount,
      wordCount: res.wordCount,
      ditCount: res.ditCount,
      dahCount: res.dahCount,
      symbolCount: res.symbolCount,
    };
  }, [mode, textInput, morseInput, stripDiacritics]);

  const scheduleResult = useMemo(() => {
    if (!translation.ok) return null;
    const safeEff = Math.min(effectiveWpm, charWpm);
    return buildTimingSchedule(translation.tokens, charWpm, safeEff);
  }, [translation, charWpm, effectiveWpm]);

  const schedule = scheduleResult && scheduleResult.ok ? scheduleResult.schedule : null;

  useEffect(() => {
    scheduleRef.current = schedule;
  }, [schedule]);

  const closeAudio = useCallback(() => {
    const session = audioRef.current;
    if (!session) return;
    audioRef.current = null;
    try {
      session.osc.stop();
    } catch {
      // Oscillator may already be stopped
    }
    try {
      session.osc.disconnect();
      session.gain.disconnect();
    } catch {
      // Ignore teardown disconnect errors
    }
    try {
      session.ctx.close().catch(() => {});
    } catch {
      // Ignore close errors
    }
  }, []);

  const stopPlayback = useCallback(() => {
    playingRef.current = false;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    closeAudio();
    setIsPlaying(false);
    setActiveEvent(null);
  }, [closeAudio]);

  const startAudioPass = useCallback(
    (activeSchedule: TimingSchedule) => {
      closeAudio();
      const AudioCtx =
        typeof window !== 'undefined'
          ? window.AudioContext || (window as AudioWindow).webkitAudioContext
          : undefined;
      if (!AudioCtx) {
        setAudioUnavailable(true);
        return;
      }

      let ctx: AudioContext;
      try {
        ctx = new AudioCtx();
      } catch {
        setAudioUnavailable(true);
        return;
      }

      try {
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freqRef.current, ctx.currentTime);
        gain.gain.setValueAtTime(0, ctx.currentTime);

        const targetGain = Math.max(0, Math.min(1, volRef.current / 100));
        const baseTime = ctx.currentTime + AUDIO_LEAD_SEC;

        for (const ev of activeSchedule.events) {
          if (!ev.on) continue;
          const startSec = baseTime + ev.startMs / 1000;
          const endSec = baseTime + ev.endMs / 1000;
          const ramp = Math.min(AUDIO_RAMP_SEC, (endSec - startSec) / 2);

          gain.gain.setValueAtTime(0, startSec);
          gain.gain.linearRampToValueAtTime(targetGain, startSec + ramp);
          gain.gain.setValueAtTime(targetGain, Math.max(startSec + ramp, endSec - ramp));
          gain.gain.linearRampToValueAtTime(0, endSec);
        }

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime);
        osc.stop(baseTime + activeSchedule.totalDurationMs / 1000 + 0.05);

        audioRef.current = { ctx, osc, gain };
        setAudioUnavailable(false);
      } catch {
        try {
          ctx.close().catch(() => {});
        } catch {
          // Ignore close errors
        }
        setAudioUnavailable(true);
      }
    },
    [closeAudio],
  );

  const startPlayback = useCallback(() => {
    const activeSchedule = scheduleRef.current;
    if (!activeSchedule || activeSchedule.totalDurationMs <= 0) return;

    stopPlayback();
    playingRef.current = true;
    setIsPlaying(true);
    setWavError(null);
    loopStartMsRef.current = performance.now() + AUDIO_LEAD_SEC * 1000;
    startAudioPass(activeSchedule);

    const tick = (now: number) => {
      if (!playingRef.current) return;
      const currentSchedule = scheduleRef.current;
      if (!currentSchedule || currentSchedule.totalDurationMs <= 0) {
        stopPlayback();
        return;
      }

      const elapsedMs = now - loopStartMsRef.current;
      if (elapsedMs >= currentSchedule.totalDurationMs) {
        if (loopRef.current) {
          loopStartMsRef.current = now + AUDIO_LEAD_SEC * 1000;
          setActiveEvent(null);
          startAudioPass(currentSchedule);
          rafRef.current = window.requestAnimationFrame(tick);
          return;
        }
        stopPlayback();
        return;
      }

      const event = elapsedMs >= 0 ? findActiveEvent(currentSchedule, elapsedMs) : null;
      setActiveEvent((prev) => {
        if (prev === event) return prev;
        if (!prev || !event) return event;
        if (prev.startMs === event.startMs && prev.endMs === event.endMs) return prev;
        return event;
      });
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, [startAudioPass, stopPlayback]);

  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, [stopPlayback]);

  const handleCharWpmChange = (nextWpm: number) => {
    const clamped = Math.max(MIN_WPM, Math.min(MAX_WPM, nextWpm));
    setCharWpm(clamped);
    if (effectiveWpm > clamped) {
      setEffectiveWpm(clamped);
    }
    if (isPlaying) stopPlayback();
  };

  const handleEffectiveWpmChange = (nextEff: number) => {
    const clamped = Math.max(MIN_FARNSWORTH_WPM, Math.min(charWpm, nextEff));
    setEffectiveWpm(clamped);
    if (isPlaying) stopPlayback();
  };

  const handleModeSwitch = (nextMode: MorseMode) => {
    if (nextMode === mode) return;
    stopPlayback();
    setWavError(null);
    if (nextMode === 'decode' && translation.ok && translation.output) {
      setMorseInput(translation.output);
    } else if (nextMode === 'encode' && translation.ok && translation.output) {
      setTextInput(translation.output);
    }
    setMode(nextMode);
  };

  const handlePresetClick = (presetText: string) => {
    stopPlayback();
    setWavError(null);
    if (mode === 'encode') {
      setTextInput(presetText);
    } else {
      const encoded = encodeTextToMorse(presetText);
      if (encoded.ok) {
        setMorseInput(encoded.morse);
      }
    }
  };

  const handleDownloadWav = () => {
    if (!schedule || schedule.totalDurationMs <= 0) {
      setWavError('empty_schedule');
      return;
    }
    const res = generateMorseWav(schedule, frequencyHz, volumePct / 100, DEFAULT_SAMPLE_RATE);
    if (!res.ok) {
      setWavError(res.error);
      return;
    }
    setWavError(null);
    const bytes = new Uint8Array(res.bytes.byteLength);
    bytes.set(res.bytes);
    const blob = new Blob([bytes], { type: 'audio/wav' });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = formatMorseWavFilename(charWpm, frequencyHz);
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
  };

  const words = useMemo(
    () => (translation.ok ? groupEntriesByWord(translation.tokens) : []),
    [translation],
  );

  const activeToken =
    activeEvent && activeEvent.tokenIndex >= 0 && translation.ok
      ? translation.tokens[activeEvent.tokenIndex] ?? null
      : null;

  const isLampOn = Boolean(isPlaying && activeEvent && activeEvent.on);
  const canPlay = Boolean(schedule && schedule.totalDurationMs > 0);
  const outputText = translation.ok ? translation.output : '';

  const fmtDitMs = formatNumber(lang, 1200 / charWpm, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  });
  const fmtTotalSec = formatNumber(lang, schedule ? schedule.totalDurationMs / 1000 : 0, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  // Changes with every dit and dah, so it stays outside the live region.
  const statusDetail = useMemo(() => {
    if (!isPlaying || !activeEvent) return '';
    if (activeEvent.on && activeToken) {
      const symLabel = activeEvent.symbol === '.' ? ui.ditShort : ui.dahShort;
      return ` · ${activeToken.char} (${symLabel})`;
    }
    return ` · ${ui.statusGap}`;
  }, [activeEvent, activeToken, isPlaying, ui]);

  const groupedReference = useMemo(() => {
    return GROUPS.map((group) => ({
      group,
      entries: ITU_MORSE_ENTRIES.filter((entry) => entry.group === group),
    }));
  }, []);

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <h2>{ui.controlsHeading}</h2>

          <div className="actions" role="group" aria-label={ui.modeGroupAria}>
            <button
              type="button"
              className={mode === 'encode' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'encode'}
              onClick={() => handleModeSwitch('encode')}
            >
              {ui.modeTextToMorse}
            </button>
            <button
              type="button"
              className={mode === 'decode' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'decode'}
              onClick={() => handleModeSwitch('decode')}
            >
              {ui.modeMorseToText}
            </button>
          </div>

          <div className="stack">
            <span className="meta">{ui.presetsLabel}</span>
            <div className="actions">
              {MORSE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="btn"
                  onClick={() => handlePresetClick(preset.text)}
                >
                  {ui[PRESET_UI_KEY[preset.id]]}
                </button>
              ))}
            </div>
          </div>

          {mode === 'encode' ? (
            <div className="stack">
              <label>
                {ui.inputTextLabel}
                <textarea
                  rows={4}
                  value={textInput}
                  placeholder={ui.inputTextPlaceholder}
                  aria-invalid={!translation.ok}
                  onChange={(e) => {
                    stopPlayback();
                    setWavError(null);
                    setTextInput(e.target.value);
                  }}
                />
              </label>
              <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={stripDiacritics}
                  onChange={(e) => {
                    stopPlayback();
                    setStripDiacritics(e.target.checked);
                  }}
                />
                <span>{ui.stripDiacriticsLabel}</span>
              </label>
            </div>
          ) : (
            <label>
              {ui.inputMorseLabel}
              <textarea
                rows={4}
                dir="ltr"
                value={morseInput}
                placeholder={ui.inputMorsePlaceholder}
                aria-invalid={!translation.ok}
                style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
                onChange={(e) => {
                  stopPlayback();
                  setWavError(null);
                  setMorseInput(e.target.value);
                }}
              />
            </label>
          )}

          {!translation.ok && <p role="alert">{getErrorText(translation.error, ui)}</p>}

          {translation.ok && translation.warnings.length > 0 && (
            <p className="meta" role="alert">
              {translation.warningKind === 'unsupported'
                ? ui.warningUnsupported
                : ui.warningUnknownCodes}{' '}
              <code dir="ltr">{translation.warnings.join(' ')}</code>
            </p>
          )}

          <div className="panel stack">
            <div className="pair">
              <label className="range">
                <span className="row">
                  {ui.charWpmLabel}
                  <strong dir="ltr">
                    {formatNumber(lang, charWpm)} {ui.wpmUnit}
                  </strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.charWpmLabel}
                  min={MIN_WPM}
                  max={MAX_WPM}
                  step={1}
                  value={charWpm}
                  onChange={(e) => handleCharWpmChange(Number(e.target.value))}
                />
              </label>

              <label className="range">
                <span className="row">
                  {ui.effectiveWpmLabel}
                  <strong dir="ltr">
                    {formatNumber(lang, Math.min(effectiveWpm, charWpm))} {ui.wpmUnit}
                  </strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.effectiveWpmLabel}
                  min={MIN_FARNSWORTH_WPM}
                  max={charWpm}
                  step={1}
                  value={Math.min(effectiveWpm, charWpm)}
                  onChange={(e) => handleEffectiveWpmChange(Number(e.target.value))}
                />
              </label>
            </div>

            <div className="pair">
              <label className="range">
                <span className="row">
                  {ui.freqLabel}
                  <strong dir="ltr">
                    {formatNumber(lang, frequencyHz)} {ui.hzUnit}
                  </strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.freqLabel}
                  min={MIN_FREQUENCY_HZ}
                  max={MAX_FREQUENCY_HZ}
                  step={10}
                  value={frequencyHz}
                  onChange={(e) => setFrequencyHz(Number(e.target.value))}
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

            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
              <input
                type="checkbox"
                checked={loop}
                onChange={(e) => setLoop(e.target.checked)}
              />
              <span>{ui.loopLabel}</span>
            </label>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.outputHeading}</h2>

          <div
            className="row"
            style={{
              gap: '1rem',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              padding: '0.75rem 1rem',
              borderRadius: '0.75rem',
              border: `2px solid ${isLampOn ? '#f59e0b' : 'var(--border, currentColor)'}`,
              background: isLampOn ? 'rgba(245, 158, 11, 0.14)' : 'transparent',
              transition: reducedMotion ? 'none' : 'background-color 45ms ease, border-color 45ms ease',
            }}
          >
            <div className="row" style={{ gap: '0.85rem', alignItems: 'center' }}>
              <div
                role="img"
                aria-label={ui.lampAria}
                style={{
                  width: '2.75rem',
                  height: '2.75rem',
                  borderRadius: '9999px',
                  flexShrink: 0,
                  border: `2px solid ${isLampOn ? '#fbbf24' : 'var(--border, currentColor)'}`,
                  background: isLampOn
                    ? '#fbbf24'
                    : 'rgba(148, 163, 184, 0.25)',
                  boxShadow:
                    !reducedMotion && isLampOn
                      ? '0 0 18px rgba(251, 191, 36, 0.85), 0 0 40px rgba(245, 158, 11, 0.45)'
                      : 'none',
                  transition: reducedMotion
                    ? 'none'
                    : 'background-color 35ms linear, box-shadow 35ms linear',
                }}
              />
              <div className="stack" style={{ gap: '0.15rem' }}>
                <strong style={{ letterSpacing: '0.04em' }}>
                  {isLampOn ? ui.lampOnLabel : ui.lampOffLabel}
                </strong>
                <span className="meta">
                  <span role="status">{isPlaying ? ui.statusPlaying : ui.statusIdle}</span>
                  {statusDetail}
                </span>
              </div>
            </div>

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={!canPlay && !isPlaying}
                aria-pressed={isPlaying}
                onClick={() => (isPlaying ? stopPlayback() : startPlayback())}
              >
                {isPlaying ? (
                  <IconPlayerStop size={18} aria-hidden />
                ) : (
                  <IconPlayerPlay size={18} aria-hidden />
                )}
                {isPlaying ? ui.stopButton : ui.playButton}
              </button>
            </div>
          </div>

          {reducedMotion && <p className="meta">{ui.statusReducedMotion}</p>}
          {audioUnavailable && <p className="meta" role="note">{ui.audioUnavailableNote}</p>}

          <div className="pair">
            <div className="stat" dir="ltr">
              <strong>
                {fmtDitMs} {ui.msUnit}
              </strong>
              <span>{ui.statDitLabel}</span>
            </div>
            <div className="stat" dir="ltr">
              <strong>
                {fmtTotalSec} {ui.secUnit}
              </strong>
              <span>{ui.statDurationLabel}</span>
            </div>
          </div>

          <div className="pair">
            <div className="stat" dir="ltr">
              <strong>
                {formatNumber(lang, translation.ok ? translation.charCount : 0)} /{' '}
                {formatNumber(lang, translation.ok ? translation.wordCount : 0)}
              </strong>
              <span>{ui.statCharsWordsLabel}</span>
            </div>
            <div className="stat" dir="ltr">
              <strong>
                {formatNumber(lang, translation.ok ? translation.symbolCount : 0)} (
                {formatNumber(lang, translation.ok ? translation.ditCount : 0)} +{' '}
                {formatNumber(lang, translation.ok ? translation.dahCount : 0)})
              </strong>
              <span>{ui.statSymbolsLabel}</span>
            </div>
          </div>

          <div className="stack">
            <span className="meta">
              {mode === 'encode' ? ui.outputMorseLabel : ui.outputTextLabel}
            </span>
            {outputText ? (
              <code
                className="output"
                dir="ltr"
                style={{
                  display: 'block',
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'anywhere',
                  wordBreak: 'break-word',
                  padding: '0.75rem 0.9rem',
                  fontSize: mode === 'encode' ? '1.1rem' : '1rem',
                  letterSpacing: mode === 'encode' ? '0.08em' : '0.02em',
                }}
              >
                {outputText}
              </code>
            ) : (
              <p className="meta">{ui.outputEmpty}</p>
            )}
          </div>

          {words.length > 0 && (
            <div className="stack">
              <span className="meta">{ui.timelineLabel}</span>
              <div
                dir="ltr"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '0.45rem',
                  alignItems: 'center',
                }}
              >
                {words.map((wordTokens, wIdx) => (
                  <div
                    key={wIdx}
                    style={{
                      display: 'inline-flex',
                      flexWrap: 'wrap',
                      gap: '0.25rem',
                      alignItems: 'center',
                    }}
                  >
                    {wIdx > 0 && (
                      <span
                        aria-hidden
                        style={{
                          padding: '0 0.25rem',
                          opacity: 0.45,
                          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                        }}
                      >
                        /
                      </span>
                    )}
                    {wordTokens.map((token) => {
                      const isTokenActive =
                        isPlaying &&
                        activeEvent !== null &&
                        activeEvent.tokenIndex === token.tokenIndex;
                      return (
                        <span
                          key={token.tokenIndex}
                          style={{
                            display: 'inline-flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            padding: '0.2rem 0.4rem',
                            borderRadius: '0.4rem',
                            border: `1px solid ${
                              isTokenActive ? '#f59e0b' : 'var(--border, currentColor)'
                            }`,
                            background: isTokenActive
                              ? 'rgba(245, 158, 11, 0.2)'
                              : 'transparent',
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                            fontSize: '0.85rem',
                            lineHeight: 1.25,
                          }}
                        >
                          <strong>{token.char}</strong>
                          <span>
                            {token.code.split('').map((sym, sIdx) => {
                              const isSymActive =
                                isTokenActive &&
                                activeEvent !== null &&
                                activeEvent.on &&
                                activeEvent.symbolIndex === sIdx;
                              return (
                                <span
                                  key={sIdx}
                                  style={{
                                    padding: '0 1px',
                                    borderRadius: '2px',
                                    background: isSymActive ? '#fbbf24' : 'transparent',
                                    color: isSymActive ? '#111827' : 'inherit',
                                    fontWeight: isSymActive ? 700 : 400,
                                  }}
                                >
                                  {sym}
                                </span>
                              );
                            })}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="actions">
            <Copy text={outputText} common={common} />
            <Download
              common={common}
              text={outputText}
              name={mode === 'encode' ? 'morse-code.txt' : 'decoded-text.txt'}
            />
            <button
              type="button"
              className="btn primary"
              disabled={!canPlay}
              onClick={handleDownloadWav}
            >
              <IconDownload size={18} aria-hidden />
              {ui.downloadWavButton}
            </button>
          </div>
          <p className="meta">{ui.wavMeta}</p>
          {wavError && <p role="alert">{getErrorText(wavError, ui)}</p>}
        </div>
      </div>

      <details className="panel stack">
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{ui.referenceHeading}</summary>
        <div className="stack" style={{ marginTop: '0.75rem' }}>
          {groupedReference.map(({ group, entries }) => {
            const rows: [typeof entries[number], (typeof entries)[number] | null][] = [];
            for (let i = 0; i < entries.length; i += 2) {
              rows.push([entries[i], entries[i + 1] ?? null]);
            }
            return (
              <div key={group} className="stack">
                <h3>{ui[GROUP_UI_KEY[group]]}</h3>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">{ui.referenceCharCol}</th>
                        <th scope="col">{ui.referenceCodeCol}</th>
                        <th scope="col">{ui.referenceCharCol}</th>
                        <th scope="col">{ui.referenceCodeCol}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(([left, right]) => (
                        <tr key={left.char}>
                          <td>
                            <strong dir="ltr">{left.char}</strong>
                          </td>
                          <td>
                            <code className="output" dir="ltr">
                              {left.code}
                            </code>
                          </td>
                          <td>{right ? <strong dir="ltr">{right.char}</strong> : ''}</td>
                          <td>
                            {right ? (
                              <code className="output" dir="ltr">
                                {right.code}
                              </code>
                            ) : (
                              ''
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      </details>
    </div>
  );
}
