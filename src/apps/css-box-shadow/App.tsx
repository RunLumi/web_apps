import { useEffect, useState } from 'react';
import { IconStack2 } from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import { css, dimensions, initial, parseHash, ranges, serialize } from './shadow';

export default function App({ ui, common }: AppProps) {
  const [s, set] = useState(initial);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    function load() {
      if (!location.hash) return;
      const next = parseHash(location.hash.slice(1));
      setInvalid(!next);
      set(next || initial);
    }
    load();
    window.addEventListener('hashchange', load);
    return () => window.removeEventListener('hashchange', load);
  }, []);

  const labels = {
    x: ui.x,
    y: ui.y,
    blur: ui.blur,
    spread: ui.spread,
    alpha: ui.alpha,
  };
  const style = css(s);
  const code = 'box-shadow: ' + style + ';';

  return (
    <div className="split">
      <div className="stack">
        {invalid && <p role="alert">{ui.invalidLink}</p>}
        {dimensions.map((k) => (
          <Range
            key={k}
            label={labels[k]}
            min={ranges[k][0]}
            max={ranges[k][1]}
            value={s[k]}
            unit={k === 'alpha' ? '%' : 'px'}
            onChange={(v) => set({ ...s, [k]: v })}
          />
        ))}
        <div className="row">
          <label>
            {ui.color}
            <input type="color" value={s.color} onChange={(e) => set({ ...s, color: e.target.value })} />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={s.inset}
              onChange={(e) => set({ ...s, inset: e.target.checked })}
            />
            {ui.inset}
          </label>
          <button
            className="btn"
            onClick={() => {
              set(initial);
              setInvalid(false);
              history.replaceState(null, '', location.pathname);
            }}
          >
            {common.reset}
          </button>
        </div>
      </div>
      <div className="stack">
        <div className="preview" style={{ minHeight: 300 }}>
          <div className="snapshot" style={{ boxShadow: style }}>
            <IconStack2 size={40} color="var(--blue)" aria-hidden />
          </div>
        </div>
        <code className="output" dir="ltr">
          {code}
        </code>
        <div className="actions">
          <Copy common={common} text={code}>
            {ui.copyCss}
          </Copy>
          <Copy common={common} text={serialize(s)} link />
        </div>
      </div>
    </div>
  );
}
