import { useId, useState } from 'react';
import { IconRestore, IconSparkles } from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  ANGLE_MAX,
  ANGLE_MIN,
  DEFAULT_PRESET,
  HORIZONTAL_KEYS,
  PRESETS,
  PREVIEW_FRAME_STYLE,
  RADIUS_MAX,
  RADIUS_MIN,
  SIZE_MAX,
  SIZE_MIN,
  SYMMETRIC_EDGES,
  VERTICAL_KEYS,
  createDefaultConfig,
  formatBackgroundValue,
  formatBlobSnippet,
  formatBorderRadiusRule,
  formatBorderRadiusValue,
  isSymmetric,
  randomizeBlob,
  setRadius,
  setSymmetricEdge,
  toSymmetric,
  validateSelector,
  type BlobConfig,
  type BlobMode,
  type OutputFormat,
  type PresetId,
  type RadiusKey,
  type SymmetricEdge,
} from './blob';

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  liquidDrop: 'presetLiquidDrop',
  pebble: 'presetPebble',
  squircle: 'presetSquircle',
  egg: 'presetEgg',
  leaf: 'presetLeaf',
  cloud: 'presetCloud',
};

const EDGE_LABEL_KEYS: Record<SymmetricEdge, string> = {
  top: 'edgeTop',
  right: 'edgeRight',
  bottom: 'edgeBottom',
  left: 'edgeLeft',
};

export default function App({ ui, common }: AppProps) {
  const [config, setConfig] = useState<BlobConfig>(createDefaultConfig);
  const [mode, setMode] = useState<BlobMode>(DEFAULT_PRESET.mode);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('snippet');
  const [showGuide, setShowGuide] = useState(true);
  const [activePreset, setActivePreset] = useState<PresetId | null>(DEFAULT_PRESET.id);

  const errorId = useId();

  const edges = toSymmetric(config.radii);
  const symmetricNow = isSymmetric(config.radii);
  const selectorCheck = validateSelector(config.selector);
  const hasSelectorError = outputFormat === 'snippet' && !selectorCheck.ok;

  const radiusValue = formatBorderRadiusValue(config.radii);
  const backgroundValue = formatBackgroundValue(config.fill);
  const cssOutput =
    outputFormat === 'rule' ? formatBorderRadiusRule(config.radii) : formatBlobSnippet(config);
  const exportText = hasSelectorError ? '' : cssOutput;

  function applyPreset(presetId: PresetId) {
    const preset = PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setConfig((prev) => ({
      ...prev,
      radii: { ...preset.radii },
      width: preset.width,
      height: preset.height,
    }));
    setMode(preset.mode);
    setActivePreset(preset.id);
  }

  function handleModeChange(nextMode: BlobMode) {
    setMode(nextMode);
    if (nextMode === 'symmetric' && !isSymmetric(config.radii)) {
      setConfig((prev) => ({
        ...prev,
        radii: setSymmetricEdge(prev.radii, 'top', toSymmetric(prev.radii).top),
      }));
      setActivePreset(null);
    }
  }

  function handleEdgeChange(edge: SymmetricEdge, value: number) {
    setConfig((prev) => ({
      ...prev,
      radii: setSymmetricEdge(prev.radii, edge, value),
    }));
    setActivePreset(null);
  }

  function handleRadiusChange(key: RadiusKey, value: number) {
    setConfig((prev) => ({
      ...prev,
      radii: setRadius(prev.radii, key, value),
    }));
    setActivePreset(null);
  }

  function handleRandomize() {
    setConfig((prev) => ({
      ...prev,
      radii: randomizeBlob(undefined, mode),
    }));
    setActivePreset(null);
  }

  function handleReset() {
    setConfig(createDefaultConfig());
    setMode(DEFAULT_PRESET.mode);
    setOutputFormat('snippet');
    setShowGuide(true);
    setActivePreset(DEFAULT_PRESET.id);
  }

  return (
    <div className="split">
      <div className="stack">
        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePreset === preset.id ? 'btn primary' : 'btn'}
                aria-pressed={activePreset === preset.id}
                onClick={() => applyPreset(preset.id)}
              >
                {ui[PRESET_LABEL_KEYS[preset.id]]}
              </button>
            ))}
          </div>
        </div>

        <div className="stack">
          <span className="meta">{ui.modeLabel}</span>
          <div className="actions">
            <button
              type="button"
              className={mode === 'symmetric' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'symmetric'}
              onClick={() => handleModeChange('symmetric')}
            >
              {ui.modeSymmetric}
            </button>
            <button
              type="button"
              className={mode === 'full' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'full'}
              onClick={() => handleModeChange('full')}
            >
              {ui.modeFull}
            </button>
          </div>
          {mode === 'symmetric' && <p className="meta">{ui.symmetricHint}</p>}
        </div>

        {mode === 'symmetric' ? (
          <div className="panel stack">
            {SYMMETRIC_EDGES.map((edge) => (
              <Range
                key={edge}
                label={ui[EDGE_LABEL_KEYS[edge]]}
                min={RADIUS_MIN}
                max={RADIUS_MAX}
                value={edges[edge]}
                unit="%"
                onChange={(v) => handleEdgeChange(edge, v)}
              />
            ))}
          </div>
        ) : (
          <div className="pair">
            <div className="panel stack">
              <strong className="meta">{ui.horizontalGroup}</strong>
              {HORIZONTAL_KEYS.map((key) => (
                <Range
                  key={key}
                  label={ui[key]}
                  min={RADIUS_MIN}
                  max={RADIUS_MAX}
                  value={config.radii[key]}
                  unit="%"
                  onChange={(v) => handleRadiusChange(key, v)}
                />
              ))}
            </div>
            <div className="panel stack">
              <strong className="meta">{ui.verticalGroup}</strong>
              {VERTICAL_KEYS.map((key) => (
                <Range
                  key={key}
                  label={ui[key]}
                  min={RADIUS_MIN}
                  max={RADIUS_MAX}
                  value={config.radii[key]}
                  unit="%"
                  onChange={(v) => handleRadiusChange(key, v)}
                />
              ))}
            </div>
          </div>
        )}

        <div className="panel stack">
          <strong className="meta">{ui.sizeGroup}</strong>
          <div className="pair">
            <Range
              label={ui.width}
              min={SIZE_MIN}
              max={SIZE_MAX}
              value={config.width}
              unit="px"
              onChange={(v) => setConfig((prev) => ({ ...prev, width: v }))}
            />
            <Range
              label={ui.height}
              min={SIZE_MIN}
              max={SIZE_MAX}
              value={config.height}
              unit="px"
              onChange={(v) => setConfig((prev) => ({ ...prev, height: v }))}
            />
          </div>
        </div>

        <div className="panel stack">
          <div className="row">
            <strong className="meta">{ui.fillGroup}</strong>
            <div className="actions">
              <button
                type="button"
                className={config.fill.mode === 'solid' ? 'btn primary' : 'btn'}
                aria-pressed={config.fill.mode === 'solid'}
                onClick={() =>
                  setConfig((prev) => ({ ...prev, fill: { ...prev.fill, mode: 'solid' } }))
                }
              >
                {ui.fillSolid}
              </button>
              <button
                type="button"
                className={config.fill.mode === 'gradient' ? 'btn primary' : 'btn'}
                aria-pressed={config.fill.mode === 'gradient'}
                onClick={() =>
                  setConfig((prev) => ({ ...prev, fill: { ...prev.fill, mode: 'gradient' } }))
                }
              >
                {ui.fillGradient}
              </button>
            </div>
          </div>

          <div className="row">
            <label>
              {config.fill.mode === 'gradient' ? ui.colorStart : ui.colorSolid}
              <input
                type="color"
                value={config.fill.color}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    fill: { ...prev.fill, color: e.target.value },
                  }))
                }
              />
            </label>
            {config.fill.mode === 'gradient' && (
              <label>
                {ui.colorEnd}
                <input
                  type="color"
                  value={config.fill.colorEnd}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      fill: { ...prev.fill, colorEnd: e.target.value },
                    }))
                  }
                />
              </label>
            )}
          </div>

          {config.fill.mode === 'gradient' && (
            <Range
              label={ui.angle}
              min={ANGLE_MIN}
              max={ANGLE_MAX}
              value={config.fill.angle}
              unit="°"
              onChange={(v) =>
                setConfig((prev) => ({ ...prev, fill: { ...prev.fill, angle: v } }))
              }
            />
          )}
        </div>

        <div className="row">
          <label className="check">
            <input
              type="checkbox"
              checked={showGuide}
              onChange={(e) => setShowGuide(e.target.checked)}
            />
            {ui.showGuide}
          </label>
          <div className="actions">
            <button type="button" className="btn primary" onClick={handleRandomize}>
              <IconSparkles size={18} aria-hidden />
              {ui.randomize}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={18} aria-hidden />
              {common.reset}
            </button>
          </div>
        </div>
      </div>

      <div className="stack">
        <div className="row">
          <span className="meta">{ui.previewLabel}</span>
          <span className="meta">
            {config.width}×{config.height}px ·{' '}
            {symmetricNow ? ui.symmetryBadgeSymmetric : ui.symmetryBadgeFreeform}
          </span>
        </div>

        <div className="preview" style={PREVIEW_FRAME_STYLE}>
          <div
            style={{
              width: config.width,
              maxWidth: '100%',
              aspectRatio: `${config.width} / ${config.height}`,
              outline: showGuide ? '2px dashed currentColor' : 'none',
              outlineOffset: 0,
              position: 'relative',
              opacity: showGuide ? 1 : undefined,
            }}
          >
            <div
              role="img"
              aria-label={ui.previewLabel}
              style={{
                width: '100%',
                height: '100%',
                borderRadius: radiusValue,
                background: backgroundValue,
                transition: 'border-radius 160ms ease',
              }}
            />
          </div>
        </div>

        <div className="stack">
          <div className="row">
            <span className="meta">{ui.outputGroup}</span>
            <div className="actions">
              <button
                type="button"
                className={outputFormat === 'rule' ? 'btn primary' : 'btn'}
                aria-pressed={outputFormat === 'rule'}
                onClick={() => setOutputFormat('rule')}
              >
                {ui.outputRule}
              </button>
              <button
                type="button"
                className={outputFormat === 'snippet' ? 'btn primary' : 'btn'}
                aria-pressed={outputFormat === 'snippet'}
                onClick={() => setOutputFormat('snippet')}
              >
                {ui.outputSnippet}
              </button>
            </div>
          </div>

          {outputFormat === 'snippet' && (
            <label>
              {ui.selectorLabel}
              <input
                type="text"
                dir="ltr"
                value={config.selector}
                placeholder={ui.selectorPlaceholder}
                aria-invalid={hasSelectorError}
                aria-describedby={hasSelectorError ? errorId : undefined}
                onChange={(e) => setConfig((prev) => ({ ...prev, selector: e.target.value }))}
              />
            </label>
          )}

          {hasSelectorError && (
            <p id={errorId} role="alert">
              {ui.errorSelector}
            </p>
          )}

          {outputFormat === 'rule' ? (
            <code className="output" dir="ltr">
              {cssOutput}
            </code>
          ) : (
            <pre
              className="output"
              dir="ltr"
              style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
            >
              {cssOutput}
            </pre>
          )}

          <div className="actions">
            <Copy common={common} text={exportText}>
              {ui.copyCss}
            </Copy>
            <Download common={common} text={exportText} name="blob.css" type="text/css" />
          </div>
        </div>
      </div>
    </div>
  );
}
