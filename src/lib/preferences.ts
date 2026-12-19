import { useEffect, useState } from 'react';

const key = 'lumi.webapps.saved.v1';
const event = 'lumi:bookmarks';
function read() {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (Array.isArray(data)) return new Set<string>(data.filter((x) => typeof x === 'string'));
  } catch {
    /* Storage is optional. */
  }
  return new Set<string>();
}
export function useSaved() {
  const [saved, setSaved] = useState(new Set<string>());
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    function sync() {
      setSaved(read());
    }
    sync();
    window.addEventListener(event, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(event, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  function toggle(slug: string) {
    const next = read();
    if (next.has(slug)) next.delete(slug);
    else next.add(slug);
    try {
      localStorage.setItem(key, JSON.stringify([...next]));
      setFailed(false);
      window.dispatchEvent(new Event(event));
    } catch {
      setFailed(true);
    }
  }
  return { saved, toggle, failed };
}
