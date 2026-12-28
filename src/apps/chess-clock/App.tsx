import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  IconFlag,
  IconPlayerPause,
  IconPlayerPlay,
  IconRestore,
  IconVolume,
  IconVolumeOff,
} from '@tabler/icons-react';
import type { AppProps } from '../../lib/model';
import {
  CLOCK_PRESETS,
  MAX_BASE_MINUTES,
  MAX_INCREMENT_SECONDS,
  MIN_BASE_MINUTES,
  MIN_INCREMENT_SECONDS,
  TIME_CONTROL_MODES,
  createInitialClock,
  formatClockTime,
  formatDelaySeconds,
  formatTimeControlSummary,
  opponent,
  pressClockAt,
  releasesFocusAfterClick,
  resetClock,
  shortcutAction,
  tickClock,
  togglePauseAt,
  validateClockConfig,
  type ClockConfig,
  type ClockState,
  type Player,
  type TimeControlMode,
} from './clock';

const DEFAULT_CONFIG: ClockConfig = {
  baseMinutes: 3,
  incrementSeconds: 2,
  mode: 'fischer',
};

const PLAYERS: readonly Player[] = ['white', 'black'];

function parseNumericInput(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

function getModeLabel(ui: Record<string, string>, mode: TimeControlMode): string {
  if (mode === 'bronstein') return ui.modeBronstein;
  if (mode === 'simple-delay') return ui.modeSimpleDelay;
  return ui.modeFischer;
}

function getModeDescription(ui: Record<string, string>, mode: TimeControlMode): string {
  if (mode === 'bronstein') return ui.modeBronsteinDesc;
  if (mode === 'simple-delay') return ui.modeSimpleDelayDesc;
  return ui.modeFischerDesc;
}

function formatDeltaMs(deltaMs: number, secondsShort: string): string {
  const roundedSeconds = Math.round(deltaMs / 100) / 10;
  const formatted = Number.isInteger(roundedSeconds)
    ? String(roundedSeconds)
    : roundedSeconds.toFixed(1);
  return `+${formatted}${secondsShort}`;
}

export default function App({ ui }: AppProps) {
  const [clock, setClock] = useState<ClockState>(() => createInitialClock(DEFAULT_CONFIG));
  const [draftMinutes, setDraftMinutes] = useState(String(DEFAULT_CONFIG.baseMinutes));
  const [draftIncrement, setDraftIncrement] = useState(String(DEFAULT_CONFIG.incrementSeconds));
  const [draftMode, setDraftMode] = useState<TimeControlMode>(DEFAULT_CONFIG.mode);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  const lastFrameRef = useRef<number | null>(null);
  const prevFlaggedRef = useRef<Player | null>(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const clockRef = useRef(clock);
  useEffect(() => {
    clockRef.current = clock;
  }, [clock]);

  // Time not yet charged to the clock. Read it in the event, not inside a state updater.
  const takeElapsed = useCallback(() => {
    const last = lastFrameRef.current;
    if (last === null) return 0;
    const now = performance.now();
    lastFrameRef.current = now;
    return Math.max(0, now - last);
  }, []);

  useEffect(() => {
    return () => {
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      if (ctx) {
        ctx.close().catch(() => {});
      }
    };
  }, []);

  const playTone = useCallback((frequency: number, durationSec: number, gainPeak: number) => {
    if (!soundEnabledRef.current) return;
    if (typeof window === 'undefined') return;
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtor();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(frequency, now);
      gain.gain.setValueAtTime(gainPeak, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec);
    } catch {
      // Ignore blocked audio context errors in restricted browsers.
    }
  }, []);

  const playClick = useCallback(() => {
    playTone(540, 0.045, 0.09);
  }, [playTone]);

  const playFlagSound = useCallback(() => {
    playTone(220, 0.35, 0.14);
  }, [playTone]);

  useEffect(() => {
    if (clock.flaggedPlayer !== null && prevFlaggedRef.current === null) {
      playFlagSound();
    }
    prevFlaggedRef.current = clock.flaggedPlayer;
  }, [clock.flaggedPlayer, playFlagSound]);

  const isRunning =
    clock.activePlayer !== null && !clock.paused && clock.flaggedPlayer === null;
  const isMidGame = clock.activePlayer !== null && clock.flaggedPlayer === null;

  useEffect(() => {
    if (!isRunning) {
      lastFrameRef.current = null;
      return;
    }

    lastFrameRef.current = performance.now();
    let rafId = 0;

    const loop = () => {
      const delta = takeElapsed();
      if (delta > 0) {
        setClock((current) => tickClock(current, delta));
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      lastFrameRef.current = null;
    };
  }, [isRunning, takeElapsed]);

  const handlePress = useCallback(
    (player: Player) => {
      const elapsed = takeElapsed();
      setClock((current) => {
        const next = pressClockAt(current, player, elapsed);
        if (next.switched) playClick();
        return next.state;
      });
    },
    [playClick, takeElapsed],
  );

  const handleTogglePause = useCallback(() => {
    const elapsed = takeElapsed();
    setClock((current) => togglePauseAt(current, elapsed));
  }, [takeElapsed]);

  const handleReset = useCallback(() => {
    lastFrameRef.current = null;
    setValidationError(null);
    setClock((current) => resetClock(current));
  }, []);

  const handleSelectPreset = useCallback((config: ClockConfig) => {
    lastFrameRef.current = null;
    setDraftMinutes(String(config.baseMinutes));
    setDraftIncrement(String(config.incrementSeconds));
    setDraftMode(config.mode);
    setValidationError(null);
    setClock((current) => resetClock(current, config));
  }, []);

  const handleApplySettings = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const candidate: ClockConfig = {
      baseMinutes: parseNumericInput(draftMinutes),
      incrementSeconds: parseNumericInput(draftIncrement),
      mode: draftMode,
    };
    const result = validateClockConfig(candidate);
    if (!result.valid) {
      if (result.error === 'incrementSeconds') {
        setValidationError(ui.errorIncrement);
      } else {
        setValidationError(ui.errorBaseMinutes);
      }
      return;
    }
    lastFrameRef.current = null;
    setValidationError(null);
    setClock((current) => resetClock(current, candidate));
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const { preventDefault, action } = shortcutAction(
        {
          key: e.key,
          code: e.code,
          repeat: e.repeat,
          targetTag: target?.tagName,
          editable: target?.isContentEditable,
        },
        clockRef.current,
      );
      if (preventDefault) e.preventDefault();
      if (action === 'toggle-pause') handleTogglePause();
      if (action === 'press') {
        const elapsed = takeElapsed();
        setClock((current) => {
          // First shortcut press starts White's clock (pressing Black starts White).
          const next = pressClockAt(current, current.activePlayer ?? 'black', elapsed);
          if (next.switched) playClick();
          return next.state;
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePause, playClick, takeElapsed]);

  const playerShortName = (player: Player) =>
    player === 'white' ? ui.whiteLabel : ui.blackLabel;

  const statusMessage = (() => {
    if (clock.flaggedPlayer !== null) {
      const loser = playerShortName(clock.flaggedPlayer);
      const winner = playerShortName(opponent(clock.flaggedPlayer));
      return `${ui.gameOverLabel} ${loser} · ${winner}: ${ui.statusWinner}`;
    }
    if (clock.activePlayer === null) return ui.statusReady;
    if (clock.paused) return ui.statusPaused;
    return `${ui.turnAnnouncement} ${playerShortName(clock.activePlayer)}`;
  })();

  const activeControlSummary = formatTimeControlSummary(clock.config);
  const activeModeLabel = getModeLabel(ui, clock.config.mode);

  return (
    <div
      className="stack"
      onClick={(e) => {
        const button = (e.target as Element).closest('button');
        if (button && releasesFocusAfterClick(e.detail)) button.blur();
      }}
    >
      <div className="panel stack" style={{ gap: '1rem' }}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <p
            aria-live="polite"
            role="status"
            style={{ margin: 0, fontWeight: 600 }}
          >
            {statusMessage}
          </p>
          <span className="meta" style={{ fontSize: '0.875rem' }}>
            {ui.activeControlLabel}:{' '}
            <strong dir="ltr">{activeControlSummary}</strong> · {activeModeLabel}
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
            gap: '1rem',
          }}
        >
          {PLAYERS.map((player) => {
            const isWhite = player === 'white';
            const isActive = clock.activePlayer === player;
            const isFlagged = clock.flaggedPlayer === player;
            const isWinner = clock.flaggedPlayer !== null && clock.flaggedPlayer !== player;
            const isPadEnabled =
              clock.flaggedPlayer === null &&
              !clock.paused &&
              (clock.activePlayer === null || isActive);

            const padStatus = isFlagged
              ? ui.statusFlagged
              : isWinner
                ? ui.statusWinner
                : clock.activePlayer === null
                  ? ui.statusReady
                  : isActive
                    ? clock.paused
                      ? ui.statusPaused
                      : ui.statusTurn
                    : ui.statusWaiting;

            const showDelayBadge =
              clock.config.mode === 'simple-delay' &&
              isActive &&
              clock.delayRemainingMs > 0 &&
              !isFlagged;

            const lastDelta = clock.lastMoveDeltaMs[player];

            const baseBg = isWhite ? '#f8fafc' : '#0f172a';
            const baseInk = isWhite ? '#0f172a' : '#f8fafc';
            const baseSubInk = isWhite ? '#475569' : '#cbd5e1';
            const baseBorder = isWhite ? '#cbd5e1' : '#334155';

            const bg = isFlagged
              ? isWhite
                ? '#fee2e2'
                : '#450a0a'
              : baseBg;
            const ink = isFlagged
              ? isWhite
                ? '#7f1d1d'
                : '#fecaca'
              : baseInk;
            const subInk = isFlagged
              ? isWhite
                ? '#991b1b'
                : '#fca5a5'
              : baseSubInk;
            const borderColor = isFlagged
              ? '#dc2626'
              : isActive && !clock.paused
                ? 'var(--blue, #2563eb)'
                : isWinner
                  ? '#16a34a'
                  : baseBorder;

            const activeShadow =
              isActive && !clock.paused && !isFlagged
                ? '0 0 0 3px color-mix(in srgb, var(--blue, #2563eb) 32%, transparent)'
                : isFlagged
                  ? '0 0 0 3px rgba(220, 38, 38, 0.28)'
                  : 'none';

            const actionHint =
              clock.flaggedPlayer !== null || clock.paused
                ? null
                : clock.activePlayer === null
                  ? ui.tapToStartOpponent
                  : isActive
                    ? ui.tapToEndTurn
                    : null;

            return (
              <button
                key={player}
                type="button"
                data-player={player}
                disabled={!isPadEnabled}
                aria-pressed={isActive}
                onClick={() => handlePress(player)}
                style={{
                  appearance: 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  alignItems: 'stretch',
                  gap: '0.75rem',
                  width: '100%',
                  minHeight: 'clamp(190px, 28vw, 260px)',
                  padding: 'clamp(1rem, 3vw, 1.5rem)',
                  borderRadius: '1rem',
                  border: `3px solid ${borderColor}`,
                  boxShadow: activeShadow,
                  backgroundColor: bg,
                  color: ink,
                  textAlign: 'start',
                  cursor: isPadEnabled ? 'pointer' : 'not-allowed',
                  opacity:
                    clock.activePlayer !== null &&
                    !isActive &&
                    !isFlagged &&
                    !isWinner
                      ? 0.72
                      : 1,
                  transition: 'border-color 140ms ease, box-shadow 140ms ease, opacity 140ms ease',
                }}
              >
                <span
                  className="row"
                  style={{ width: '100%', flexWrap: 'wrap', gap: '0.5rem' }}
                >
                  <strong style={{ fontSize: '1.05rem', color: ink }}>
                    {isWhite ? ui.playerWhite : ui.playerBlack}
                  </strong>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      color: isFlagged
                        ? isWhite
                          ? '#b91c1c'
                          : '#fca5a5'
                        : isWinner
                          ? isWhite
                            ? '#15803d'
                            : '#86efac'
                          : subInk,
                    }}
                  >
                    {isFlagged && <IconFlag size={15} aria-hidden />}
                    {padStatus}
                  </span>
                </span>

                <span
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                    marginBlock: '0.25rem',
                  }}
                >
                  <span
                    role="timer"
                    dir="ltr"
                    style={{
                      fontSize: 'clamp(2.5rem, 8vw, 4.25rem)',
                      fontWeight: 800,
                      lineHeight: 1.05,
                      letterSpacing: '-0.02em',
                      fontVariantNumeric: 'tabular-nums',
                      color: ink,
                    }}
                  >
                    {formatClockTime(clock.remainingMs[player])}
                  </span>

                  {showDelayBadge && (
                    <span
                      style={{
                        fontSize: '0.9rem',
                        fontWeight: 700,
                        padding: '0.15rem 0.6rem',
                        borderRadius: '999px',
                        backgroundColor: isWhite ? '#dbeafe' : '#1e3a8a',
                        color: isWhite ? '#1e40af' : '#dbeafe',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {ui.delayLabel}:{' '}
                      <span dir="ltr">
                        {formatDelaySeconds(clock.delayRemainingMs)}
                        {ui.secondsShort}
                      </span>
                    </span>
                  )}
                </span>

                <span
                  className="row"
                  style={{
                    width: '100%',
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                    fontSize: '0.875rem',
                    color: subInk,
                  }}
                >
                  <span style={{ display: 'inline-flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <span>
                      {ui.movesLabel}:{' '}
                      <strong dir="ltr" style={{ color: ink, fontVariantNumeric: 'tabular-nums' }}>
                        {clock.moves[player]}
                      </strong>
                    </span>
                    {lastDelta !== null && (
                      <span>
                        {ui.lastDeltaPrefix}:{' '}
                        <strong dir="ltr" style={{ color: ink, fontVariantNumeric: 'tabular-nums' }}>
                          {formatDeltaMs(lastDelta, ui.secondsShort)}
                        </strong>
                      </span>
                    )}
                  </span>
                  {actionHint && (
                    <span style={{ fontWeight: 600, color: subInk }}>{actionHint}</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}
        >
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn primary"
              disabled={!isMidGame}
              onClick={handleTogglePause}
            >
              {clock.paused ? (
                <IconPlayerPlay size={18} aria-hidden />
              ) : (
                <IconPlayerPause size={18} aria-hidden />
              )}
              {clock.paused ? ui.resume : ui.pause}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={18} aria-hidden />
              {ui.reset}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={soundEnabled}
              onClick={() => setSoundEnabled((prev) => !prev)}
            >
              {soundEnabled ? (
                <IconVolume size={18} aria-hidden />
              ) : (
                <IconVolumeOff size={18} aria-hidden />
              )}
              {soundEnabled ? ui.soundOn : ui.soundOff}
            </button>
          </div>
          <p className="meta" style={{ margin: 0, fontSize: '0.875rem' }}>
            {ui.keyboardHint}
          </p>
        </div>
      </div>

      <div className="split">
        <div className="panel stack">
          <h2 style={{ margin: 0 }}>{ui.presetsTitle}</h2>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {CLOCK_PRESETS.map((preset) => {
              const selected =
                clock.config.baseMinutes === preset.baseMinutes &&
                clock.config.incrementSeconds === preset.incrementSeconds &&
                clock.config.mode === preset.mode;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={selected ? 'btn primary' : 'btn'}
                  aria-pressed={selected}
                  onClick={() =>
                    handleSelectPreset({
                      baseMinutes: preset.baseMinutes,
                      incrementSeconds: preset.incrementSeconds,
                      mode: preset.mode,
                    })
                  }
                >
                  {ui[preset.labelKey]}
                </button>
              );
            })}
          </div>
        </div>

        <form className="panel stack" noValidate onSubmit={handleApplySettings}>
          <h2 style={{ margin: 0 }}>{ui.settingsTitle}</h2>

          <label>
            {ui.modeLabel}
            <select
              value={draftMode}
              onChange={(e) => {
                setDraftMode(e.target.value as TimeControlMode);
                setValidationError(null);
              }}
            >
              {TIME_CONTROL_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {getModeLabel(ui, mode)}
                </option>
              ))}
            </select>
          </label>
          <p className="meta" style={{ margin: 0, fontSize: '0.875rem' }}>
            {getModeDescription(ui, draftMode)}
          </p>

          <div className="pair">
            <label>
              {ui.baseMinutesLabel}
              <input
                type="number"
                inputMode="decimal"
                min={MIN_BASE_MINUTES}
                max={MAX_BASE_MINUTES}
                step="0.5"
                value={draftMinutes}
                onChange={(e) => {
                  setDraftMinutes(e.target.value);
                  setValidationError(null);
                }}
              />
            </label>

            <label>
              {ui.incrementSecondsLabel}
              <input
                type="number"
                inputMode="decimal"
                min={MIN_INCREMENT_SECONDS}
                max={MAX_INCREMENT_SECONDS}
                step="1"
                value={draftIncrement}
                onChange={(e) => {
                  setDraftIncrement(e.target.value);
                  setValidationError(null);
                }}
              />
            </label>
          </div>

          {validationError && (
            <p role="alert" style={{ margin: 0, color: '#b91c1c', fontWeight: 600 }}>
              {validationError}
            </p>
          )}

          {isMidGame && (
            <p className="meta" style={{ margin: 0, fontSize: '0.875rem' }}>
              {ui.lockedHint}
            </p>
          )}

          <div className="actions">
            <button type="submit" className="btn primary">
              {ui.applySettings}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
