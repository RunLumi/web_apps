import { useEffect, useState } from 'react';
import { ClockControls } from '../../components/Controls';
import { local, type AppProps } from '../../lib/model';
import { useClock } from '../../lib/clock';
import { time } from '../../lib/time';

export default function App({ lang }: AppProps) {
  const tr = local(lang);
  const [work, setWork] = useState('25');
  const [rest, setRest] = useState('5');
  const [pause, setPause] = useState(false);
  const valid = [work, rest].every((n) => Number.isInteger(+n) && +n >= 1 && +n <= 180);
  const duration = valid ? Number(pause ? rest : work) * 60000 : 60000;
  const clock = useClock(duration);
  const remaining = time(Math.ceil((duration - clock.elapsed) / 1000));
  const focus = tr('Focus', 'Tập trung');
  const breakTime = tr('Break', 'Nghỉ');
  const status = clock.done ? tr('Time’s up', 'Hết giờ') : pause ? breakTime : focus;
  useEffect(() => {
    if (!clock.running && !clock.elapsed) return;
    const title = document.title;
    document.title = remaining + ' · ' + status;
    return () => {
      document.title = title;
    };
  }, [remaining, status, clock.running, clock.elapsed]);
  const locked = clock.running || (clock.elapsed > 0 && !clock.done);
  return (
    <div className="split">
      <div className="stack">
        <h2>{tr('Session length', 'Thời gian')}</h2>
        <div className="pair">
          {[focus, breakTime].map((name, i) => (
            <label key={i}>
              {name} ({tr('min', 'phút')})
              <input
                type="number"
                min={1}
                max={180}
                disabled={locked}
                value={i ? rest : work}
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
          <p role="alert">{tr('Use 1 to 180 whole minutes.', 'Nhập số phút nguyên từ 1 đến 180.')}</p>
        )}
        <p>
          {tr(
            'Silent countdown. Keep this tab open. Reset to change a running interval.',
            'Đếm ngược im lặng. Giữ thẻ này mở. Đặt lại để đổi thời lượng đang chạy.',
          )}
        </p>
      </div>
      <div className="panel timer">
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
        {valid && <ClockControls lang={lang} {...clock} />}
        <button
          className="plain"
          disabled={locked}
          onClick={() => {
            clock.reset();
            setPause(!pause);
          }}
        >
          {pause
            ? tr('Switch to focus', 'Chuyển sang tập trung')
            : tr('Switch to break', 'Chuyển sang nghỉ')}
        </button>
      </div>
    </div>
  );
}
