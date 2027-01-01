import { useEffect, useRef, useState } from 'react';
import { IconMaximize, IconMinimize } from '@tabler/icons-react';
import { ClockControls } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import { useClock } from '../../lib/clock';
import { time } from '../../lib/time';
import { isSessionMinutes, presetLabel } from './session';

export default function App({ ui, common }: AppProps) {
  const [work, setWork] = useState('25');
  const [rest, setRest] = useState('5');
  const [pause, setPause] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isOverlayFullscreen, setIsOverlayFullscreen] = useState(false);
  const timerRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef(false);
  const expanded = isNativeFullscreen || isOverlayFullscreen;
  // A field is usable when it holds a whole number of minutes from 1 to 180 (see isSessionMinutes).
  const badMinutes = (n: string) => !isSessionMinutes(n);
  const valid = !badMinutes(work) && !badMinutes(rest);
  const duration = valid ? Number(pause ? rest : work) * 60000 : 60000;
  const clock = useClock(duration);
  const remaining = time(Math.ceil((duration - clock.elapsed) / 1000));
  const status = clock.done ? ui.timesUp : pause ? ui.break : ui.focus;

  useEffect(() => {
    if (!clock.running && !clock.elapsed) return;
    const title = document.title;
    document.title = remaining + ' · ' + status;
    return () => {
      document.title = title;
    };
  }, [remaining, status, clock.running, clock.elapsed]);

  useEffect(() => {
    const onFullscreenChange = () => {
      const active = document.fullscreenElement === timerRef.current;
      setIsNativeFullscreen(active);
      if (!active && restoreFocusRef.current) {
        restoreFocusRef.current = false;
        toggleRef.current?.focus();
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const prevOverflow = isOverlayFullscreen ? document.body.style.overflow : '';
    if (isOverlayFullscreen) document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isNativeFullscreen && document.fullscreenElement === timerRef.current) {
        restoreFocusRef.current = true;
        void document.exitFullscreen().catch(() => {
          restoreFocusRef.current = false;
          setIsNativeFullscreen(false);
        });
        return;
      }
      if (isOverlayFullscreen) {
        setIsOverlayFullscreen(false);
        toggleRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      if (isOverlayFullscreen) document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [expanded, isNativeFullscreen, isOverlayFullscreen]);

  const toggleFullscreen = async () => {
    if (isNativeFullscreen) {
      restoreFocusRef.current = true;
      try {
        await document.exitFullscreen();
      } catch {
        restoreFocusRef.current = false;
        setIsNativeFullscreen(false);
      }
      return;
    }
    if (isOverlayFullscreen) {
      setIsOverlayFullscreen(false);
      toggleRef.current?.focus();
      return;
    }
    const el = timerRef.current;
    if (el && typeof el.requestFullscreen === 'function' && document.fullscreenEnabled !== false) {
      try {
        await el.requestFullscreen();
        return;
      } catch {
        // Fall back to a fixed viewport overlay when native fullscreen is unavailable or blocked.
      }
    }
    setIsOverlayFullscreen(true);
    toggleRef.current?.focus();
  };

  const locked = clock.running || (clock.elapsed > 0 && !clock.done);

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.sessionLength}</h2>
        <div className="pair">
          {[ui.focus, ui.break].map((name, i) => (
            <label key={i}>
              {name} ({ui.min})
              <input
                type="number"
                min={1}
                max={180}
                disabled={locked}
                value={i ? rest : work}
                aria-invalid={badMinutes(i ? rest : work)}
                aria-describedby={badMinutes(i ? rest : work) ? 'session-error' : undefined}
                onChange={(e) => {
                  clock.reset();
                  (i ? setRest : setWork)(e.target.value);
                }}
              />
            </label>
          ))}
        </div>
        <div className="actions">
          {[
            [25, 5],
            [50, 10],
            [90, 15],
          ].map(([a, b]) => (
            <button
              className="btn"
              key={a}
              disabled={locked}
              aria-pressed={+work === a && +rest === b}
              aria-label={presetLabel(a, b, { focus: ui.focus, break: ui.break, min: ui.min })}
              onClick={() => {
                clock.reset();
                setWork(String(a));
                setRest(String(b));
              }}
            >
              {a} / {b}
            </button>
          ))}
        </div>
        {!valid && (
          <p id="session-error" role="alert">
            {ui.errorRange}
          </p>
        )}
        <p>{ui.note}</p>
      </div>
      <div ref={timerRef} className={'panel timer' + (expanded ? ' fullscreen' : '')}>
        <div className="dial">
          <svg viewBox="0 0 120 120" fill="none" strokeWidth="4" aria-hidden>
            <circle cx="60" cy="60" r="56" stroke="var(--border)" />
            <circle
              cx="60"
              cy="60"
              r="56"
              stroke="var(--blue)"
              pathLength="100"
              strokeDasharray="100"
              strokeDashoffset={(100 * clock.elapsed) / duration}
            />
          </svg>
          <div>
            <p aria-live="polite">{status}</p>
            <span className="stat" role="timer">
              {valid ? remaining : '—'}
            </span>
          </div>
        </div>
        {valid && <ClockControls common={common} {...clock} />}
        <div className="actions timer-links">
          <button
            className="plain"
            type="button"
            disabled={locked}
            onClick={() => {
              clock.reset();
              setPause(!pause);
            }}
          >
            {pause ? ui.switchToFocus : ui.switchToBreak}
          </button>
          <button ref={toggleRef} className="plain" type="button" onClick={toggleFullscreen}>
            {expanded ? <IconMinimize size={18} aria-hidden /> : <IconMaximize size={18} aria-hidden />}
            {expanded ? ui.exitFullscreen : ui.fullscreen}
          </button>
        </div>
      </div>
    </div>
  );
}
