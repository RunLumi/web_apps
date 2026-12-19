import { useEffect, useState } from 'react';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  cloneState,
  formatTextShadowCss,
  formatTextShadowValue,
  INITIAL_STATE,
  MAX_LAYERS,
  parseState,
  PRESET_KEYS,
  PRESETS,
  RANGES,
  serializeState,
  statesEqual,
  type PresetKey,
  type TextShadowLayer,
  type TextShadowState,
} from './shadow';

export default function App({ ui, common }: AppProps) {
  const [state, setState] = useState<TextShadowState>(() => cloneState(INITIAL_STATE));
  const [activeIdx, setActiveIdx] = useState(0);
  const [previewText, setPreviewText] = useState(ui.defaultPreviewText);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    function loadFromHash() {
      if (!location.hash) return;
      const parsed = parseState(location.hash.slice(1));
      if (!parsed) {
        setInvalid(true);
        setState(cloneState(INITIAL_STATE));
        setActiveIdx(0);
        return;
      }
      setInvalid(false);
      setState(parsed);
      setActiveIdx((prev) => Math.min(prev, parsed.layers.length - 1));
    }

    loadFromHash();
    window.addEventListener('hashchange', loadFromHash);
    return () => window.removeEventListener('hashchange', loadFromHash);
  }, []);

  const presetLabels: Record<PresetKey, string> = {
    soft: ui.presetSoft,
    neon: ui.presetNeon,
    retro: ui.presetRetro,
    extrude: ui.presetExtrude,
  };

  const safeIdx = Math.min(activeIdx, state.layers.length - 1);
  const currentLayer = state.layers[safeIdx];

  function updateLayer(patch: Partial<TextShadowLayer>) {
    setInvalid(false);
    setState((prev) => ({
      ...prev,
      layers: prev.layers.map((layer, idx) => (idx === safeIdx ? { ...layer, ...patch } : layer)),
    }));
  }

  function applyPreset(key: PresetKey) {
    setInvalid(false);
    setState(cloneState(PRESETS[key]));
    setActiveIdx(0);
  }

  function addLayer() {
    if (state.layers.length >= MAX_LAYERS) return;
    setInvalid(false);
    const nextLayer: TextShadowLayer = {
      ...currentLayer,
      blur: Math.min(RANGES.blur[1], currentLayer.blur + 12),
    };
    setState((prev) => ({
      ...prev,
      layers: [...prev.layers, nextLayer],
    }));
    setActiveIdx(state.layers.length);
  }

  function removeLayer() {
    if (state.layers.length <= 1) return;
    setInvalid(false);
    setState((prev) => ({
      ...prev,
      layers: prev.layers.filter((_, idx) => idx !== safeIdx),
    }));
    setActiveIdx(Math.max(0, safeIdx - 1));
  }

  function resetAll() {
    setInvalid(false);
    setState(cloneState(INITIAL_STATE));
    setActiveIdx(0);
    setPreviewText(ui.defaultPreviewText);
    history.replaceState(null, '', location.pathname);
  }

  const shadowValue = formatTextShadowValue(state.layers);
  const cssRule = formatTextShadowCss(state.layers);

  return (
    <div className="split">
      <div className="stack">
        {invalid && <p role="alert">{ui.invalidLink}</p>}

        <div className="stack">
          <span className="field-title">{ui.presets}</span>
          <div className="actions" role="group" aria-label={ui.presets}>
            {PRESET_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                className="btn"
                aria-pressed={statesEqual(state, PRESETS[key])}
                onClick={() => applyPreset(key)}
              >
                {presetLabels[key]}
              </button>
            ))}
          </div>
        </div>

        <label>
          {ui.previewText}
          <input
            type="text"
            value={previewText}
            maxLength={80}
            placeholder={ui.defaultPreviewText}
            onChange={(e) => setPreviewText(e.target.value)}
          />
        </label>

        <div className="pair">
          <label>
            {ui.textColor}
            <div className="row">
              <input
                type="color"
                aria-label={ui.textColor}
                value={state.textColor}
                onChange={(e) => {
                  setInvalid(false);
                  setState((prev) => ({ ...prev, textColor: e.target.value }));
                }}
              />
              <span className="meta" dir="ltr">
                {state.textColor}
              </span>
            </div>
          </label>
          <label>
            {ui.bgColor}
            <div className="row">
              <input
                type="color"
                aria-label={ui.bgColor}
                value={state.bgColor}
                onChange={(e) => {
                  setInvalid(false);
                  setState((prev) => ({ ...prev, bgColor: e.target.value }));
                }}
              />
              <span className="meta" dir="ltr">
                {state.bgColor}
              </span>
            </div>
          </label>
        </div>

        <div className="panel stack">
          <div className="row">
            <span className="field-title">
              {ui.layers} ({state.layers.length}/{MAX_LAYERS})
            </span>
            <div className="actions">
              <button
                type="button"
                className="btn"
                disabled={state.layers.length >= MAX_LAYERS}
                onClick={addLayer}
              >
                <IconPlus size={16} aria-hidden />
                {ui.addLayer}
              </button>
              <button
                type="button"
                className="btn"
                disabled={state.layers.length <= 1}
                onClick={removeLayer}
              >
                <IconTrash size={16} aria-hidden />
                {ui.removeLayer}
              </button>
            </div>
          </div>

          <div className="actions" role="group" aria-label={ui.layers}>
            {state.layers.map((layer, idx) => (
              <button
                key={idx}
                type="button"
                className="btn"
                aria-pressed={idx === safeIdx}
                onClick={() => setActiveIdx(idx)}
              >
                <span
                  aria-hidden
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: '50%',
                    backgroundColor: layer.color,
                    border: '1px solid var(--strong)',
                    flexShrink: 0,
                  }}
                />
                {ui.layer} {idx + 1}
              </button>
            ))}
          </div>

          <Range
            label={ui.x}
            min={RANGES.x[0]}
            max={RANGES.x[1]}
            value={currentLayer.x}
            unit="px"
            onChange={(v) => updateLayer({ x: v })}
          />
          <Range
            label={ui.y}
            min={RANGES.y[0]}
            max={RANGES.y[1]}
            value={currentLayer.y}
            unit="px"
            onChange={(v) => updateLayer({ y: v })}
          />
          <Range
            label={ui.blur}
            min={RANGES.blur[0]}
            max={RANGES.blur[1]}
            value={currentLayer.blur}
            unit="px"
            onChange={(v) => updateLayer({ blur: v })}
          />
          <Range
            label={ui.alpha}
            min={RANGES.alpha[0]}
            max={RANGES.alpha[1]}
            value={currentLayer.alpha}
            unit="%"
            onChange={(v) => updateLayer({ alpha: v })}
          />

          <div className="row">
            <label>
              {ui.layerColor}
              <div className="row">
                <input
                  type="color"
                  aria-label={ui.layerColor}
                  value={currentLayer.color}
                  onChange={(e) => updateLayer({ color: e.target.value })}
                />
                <span className="meta" dir="ltr">
                  {currentLayer.color}
                </span>
              </div>
            </label>
            <button type="button" className="btn" onClick={resetAll}>
              {common.reset}
            </button>
          </div>
        </div>
      </div>

      <div className="stack">
        <div
          className="preview"
          style={{
            minHeight: 300,
            backgroundColor: state.bgColor,
            backgroundImage: 'none',
            padding: 24,
          }}
        >
          <p
            style={{
              margin: 0,
              color: state.textColor,
              textShadow: shadowValue,
              fontSize: 'clamp(32px, 5vw, 58px)',
              fontWeight: 800,
              lineHeight: 1.15,
              letterSpacing: '0.02em',
              textAlign: 'center',
              overflowWrap: 'anywhere',
              maxWidth: '100%',
            }}
          >
            {previewText || ui.defaultPreviewText}
          </p>
        </div>

        <code className="output" dir="ltr">
          {cssRule}
        </code>

        <div className="actions">
          <Copy common={common} text={cssRule}>
            {ui.copyCss}
          </Copy>
          <Copy common={common} text={serializeState(state)} link />
        </div>
      </div>
    </div>
  );
}
