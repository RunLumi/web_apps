import { useEffect, useState } from 'react';
import { IconArrowDown, IconArrowUp, IconPlus, IconStack2, IconTrash } from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  cssLayers,
  dimensions,
  initial,
  layersFromHash,
  MAX_LAYERS,
  moveLayer,
  ranges,
  serializeLayers,
  type Shadow,
} from './shadow';

export default function App({ ui, common }: AppProps) {
  const [layers, setLayers] = useState<Shadow[]>([initial]);
  const [active, setActive] = useState(0);
  const [invalid, setInvalid] = useState(false);
  const current = layers[active] ?? layers[0];

  // Once someone edits the values, the warning about a broken link no longer describes what is shown.
  const update = (next: Shadow) => {
    setInvalid(false);
    setLayers((list) => list.map((item, i) => (i === active ? next : item)));
  };

  const addLayer = () => {
    if (layers.length >= MAX_LAYERS) return;
    const base = current;
    const y = base.y + 4 <= ranges.y[1] ? base.y + 4 : Math.max(ranges.y[0], base.y - 4);
    const next = [...layers, { ...base, y }];
    setInvalid(false);
    setLayers(next);
    setActive(next.length - 1);
  };

  const reorder = (from: number, to: number) => {
    setInvalid(false);
    setLayers((list) => moveLayer(list, from, to));
    setActive((index) => (index === from ? to : index === to ? from : index));
  };

  const removeAt = (index: number) => {
    if (layers.length <= 1) return;
    const next = layers.filter((_, i) => i !== index);
    setInvalid(false);
    setLayers(next);
    setActive((prev) => (prev === index ? Math.min(index, next.length - 1) : prev > index ? prev - 1 : prev));
  };

  useEffect(() => {
    // Going back to a URL with no fragment restores the defaults, not the last link's values.
    function load() {
      const next = layersFromHash(location.hash.slice(1));
      setInvalid(next.invalid);
      setLayers(next.layers);
      setActive(0);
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
  const style = cssLayers(layers);
  const code = 'box-shadow: ' + style + ';';

  return (
    <div className="split">
      <div className="stack">
        {invalid && <p role="alert">{ui.invalidLink}</p>}
        <div className="shadow-layers-head">
          <h2>{ui.layers}</h2>
          <button
            className="btn"
            type="button"
            disabled={layers.length >= MAX_LAYERS}
            onClick={addLayer}
          >
            <IconPlus size={18} aria-hidden />
            {ui.addLayer}
          </button>
        </div>
        <ul className="shadow-layers" aria-label={ui.layers}>
          {layers.map((layer, i) => {
            const label = `${ui.layerLabel} ${i + 1}`;
            return (
              <li key={i} className={i === active ? 'shadow-layer active' : 'shadow-layer'}>
                <button
                  className="shadow-layer-select"
                  type="button"
                  aria-pressed={i === active}
                  onClick={() => setActive(i)}
                >
                  <span
                    className="shadow-layer-swatch"
                    style={{ background: layer.color }}
                    aria-hidden
                  />
                  <span>
                    {label}: {layer.x}px {layer.y}px {layer.blur}px
                    {layer.inset ? ` (${ui.inset})` : ''}
                  </span>
                </button>
                <div className="shadow-layer-actions">
                  <button
                    className="btn icon-btn"
                    type="button"
                    disabled={i === 0}
                    aria-label={`${ui.moveUp}: ${label}`}
                    onClick={() => reorder(i, i - 1)}
                  >
                    <IconArrowUp size={16} aria-hidden />
                  </button>
                  <button
                    className="btn icon-btn"
                    type="button"
                    disabled={i === layers.length - 1}
                    aria-label={`${ui.moveDown}: ${label}`}
                    onClick={() => reorder(i, i + 1)}
                  >
                    <IconArrowDown size={16} aria-hidden />
                  </button>
                  <button
                    className="btn icon-btn"
                    type="button"
                    disabled={layers.length <= 1}
                    aria-label={`${ui.removeLayer}: ${label}`}
                    onClick={() => removeAt(i)}
                  >
                    <IconTrash size={16} aria-hidden />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        {dimensions.map((k) => (
          <Range
            key={k}
            label={labels[k]}
            min={ranges[k][0]}
            max={ranges[k][1]}
            value={current[k]}
            unit={k === 'alpha' ? '%' : 'px'}
            onChange={(v) => update({ ...current, [k]: v })}
          />
        ))}
        <div className="row">
          <label>
            {ui.color}
            <input
              type="color"
              value={current.color}
              onChange={(e) => update({ ...current, color: e.target.value })}
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={current.inset}
              onChange={(e) => update({ ...current, inset: e.target.checked })}
            />
            {ui.inset}
          </label>
          <button
            className="btn"
            type="button"
            onClick={() => {
              setLayers([initial]);
              setActive(0);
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
          <Copy common={common} text={serializeLayers(layers)} link />
        </div>
      </div>
    </div>
  );
}
