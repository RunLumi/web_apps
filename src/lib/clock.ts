import { useEffect, useState } from 'react';

// A delayed background callback must never add extra seconds to a countdown.
export function useClock(duration: number) {
  const [start, setStart] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const done = elapsed >= duration;
  const running = start !== null && !done;
  function reset() {
    setStart(null);
    setElapsed(0);
  }
  function toggle() {
    if (start !== null && !done) {
      setElapsed(Math.min(duration, Date.now() - start));
      setStart(null);
    } else {
      if (done) setElapsed(0);
      setStart(Date.now() - (done ? 0 : elapsed));
    }
  }
  useEffect(() => {
    if (start === null) return;
    function update() {
      const ms = Math.max(0, Date.now() - start!);
      setElapsed(Math.min(ms, duration));
      if (ms >= duration) setStart(null);
    }
    const timer = window.setInterval(update, 200);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [start, duration]);
  return { running, done, elapsed, reset, toggle };
}
