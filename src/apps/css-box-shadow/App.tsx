import { useEffect, useState } from 'react';
import { IconStack2 } from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { local, type AppProps } from '../../lib/model';
import { css, dimensions, initial, parseHash, ranges, serialize } from './shadow';

export default function App({ lang }: AppProps) {
  const tr = local(lang);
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
    x: tr('Horizontal', 'Độ lệch ngang'),
    y: tr('Vertical', 'Độ lệch dọc'),
    blur: tr('Blur', 'Độ mờ'),
    spread: tr('Spread', 'Độ lan'),
    alpha: tr('Opacity', 'Độ đậm'),
  };
  const style = css(s);
  const code = 'box-shadow: ' + style + ';';
  return (
    <div className="split">
      <div className="stack">
        {invalid && (
          <p role="alert">
            {tr(
              'Invalid settings link. Showing defaults.',
              'Liên kết không hợp lệ. Dùng cấu hình mặc định.',
            )}
          </p>
        )}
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
            {tr('Color', 'Màu')}
            <input type="color" value={s.color} onChange={(e) => set({ ...s, color: e.target.value })} />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={s.inset}
              onChange={(e) => set({ ...s, inset: e.target.checked })}
            />
            {tr('Inset', 'Bóng trong')}
          </label>
          <button
            className="btn"
            onClick={() => {
              set(initial);
              setInvalid(false);
              history.replaceState(null, '', location.pathname);
            }}
          >
            {tr('Reset', 'Đặt lại')}
          </button>
        </div>
      </div>
      <div className="stack">
        <div className="preview" style={{ minHeight: 300 }}>
          <div className="snapshot" style={{ boxShadow: style }}>
            <IconStack2 size={40} color="var(--blue)" aria-hidden />
          </div>
        </div>
        <code className="output">{code}</code>
        <div className="actions">
          <Copy lang={lang} text={code}>
            {tr('Copy CSS', 'Chép CSS')}
          </Copy>
          <Copy lang={lang} text={serialize(s)} link />
        </div>
      </div>
    </div>
  );
}
