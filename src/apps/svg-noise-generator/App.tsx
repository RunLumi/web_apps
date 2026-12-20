import { useState } from 'react';
import { IconEye, IconEyeOff, IconLock, IconLockOpen, IconRestore, IconSparkles } from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  ANGLE_MAX,
  ANGLE_MIN,
  BASE_FREQ_MAX,
  BASE_FREQ_MIN,
  BASE_FREQ_STEP,
  BLEND_MODES,
  BRIGHTNESS_MAX,
  BRIGHTNESS_MIN,
  BRIGHTNESS_STEP,
  CONTRAST_MAX,
  CONTRAST_MIN,
  CONTRAST_STEP,
  NOISE_TYPES,
  OCTAVES_MAX,
  OCTAVES_MIN,
  OPACITY_MAX,
  OPACITY_MIN,
  OPACITY_STEP,
  OUTPUT_TABS,
  PRESETS,
  SEED_MAX,
  SEED_MIN,
  STITCH_MODES,
  TILE_SIZE_MAX,
  TILE_SIZE_MIN,
  TILE_SIZE_STEP,
  buildCssOverlay,
  buildOutputForTab,
  buildSurfaceBackground,
  createDefaultConfig,
  createDefaultSurface,
  getNoiseStats,
  isValidHex,
  normalizeHex,
  parseFrequencyInput,
  parseSeedInput,
  randomSeed,
  type BlendMode,
  type NoiseConfig,
  type NoisePreset,
  type OutputTab,
  type PresetId,
  type SurfaceConfig,
} from './noise';

const OUTPUT_TAB_LABEL_KEYS: Record<OutputTab, string> = {
  svg: 'tabSvg',
  dataUri: 'tabDataUri',
  overlayCss: 'tabOverlayCss',
  tailwind: 'tabTailwind',
};

const TYPE_LABEL_KEYS: Record<NoiseConfig['type'], string> = {
  fractalNoise: 'typeFractalNoise',
  turbulence: 'typeTurbulence',
};

const STITCH_LABEL_KEYS: Record<NoiseConfig['stitchTiles'], string> = {
  stitch: 'stitchOn',
  noStitch: 'stitchOff',
};

export default function App({ ui, common }: AppProps) {
  const [config, setConfig] = useState<NoiseConfig>(createDefaultConfig);
  const [surface, setSurface] = useState<SurfaceConfig>(createDefaultSurface);
  const [activePresetId, setActivePresetId] = useState<PresetId | null>('film-grain');
  const [outputTab, setOutputTab] = useState<OutputTab>('svg');
  const [showGrain, setShowGrain] = useState(true);

  const [seedInput, setSeedInput] = useState<string>(String(config.seed));
  const [freqXInput, setFreqXInput] = useState<string>(String(config.baseFreqX));
  const [freqYInput, setFreqYInput] = useState<string>(String(config.baseFreqY));
  const [color1Input, setColor1Input] = useState<string>(surface.color1);
  const [color2Input, setColor2Input] = useState<string>(surface.color2);

  const seedCheck = parseSeedInput(seedInput);
  const freqXCheck = parseFrequencyInput(freqXInput, 'x');
  const freqYCheck = config.lockFreq ? freqXCheck : parseFrequencyInput(freqYInput, 'y');
  const color1Valid = isValidHex(color1Input);
  const color2Valid = surface.mode !== 'gradient' || isValidHex(color2Input);
  const hasError = !seedCheck.ok || !freqXCheck.ok || !freqYCheck.ok || !color1Valid || !color2Valid;

  const stats = getNoiseStats(config);
  const outputText = buildOutputForTab(config, outputTab);
  const cssOverlayText = buildCssOverlay(config);
  const exportOutput = hasError ? '' : outputText;
  const exportSvg = hasError ? '' : stats.svgMarkup;
  const exportCss = hasError ? '' : cssOverlayText;

  const surfaceBackground = buildSurfaceBackground(surface);

  function applyPreset(preset: NoisePreset) {
    setActivePresetId(preset.id);
    setConfig({ ...preset.config });
    setSurface({ ...preset.surface });
    setSeedInput(String(preset.config.seed));
    setFreqXInput(String(preset.config.baseFreqX));
    setFreqYInput(String(preset.config.baseFreqY));
    setColor1Input(preset.surface.color1);
    setColor2Input(preset.surface.color2);
    setShowGrain(true);
  }

  function updateConfig(patch: Partial<NoiseConfig>) {
    setActivePresetId(null);
    setConfig((prev) => ({ ...prev, ...patch }));
  }

  function handleSeedText(raw: string) {
    setSeedInput(raw);
    const parsed = parseSeedInput(raw);
    if (parsed.ok) {
      updateConfig({ seed: parsed.value });
    }
  }

  function handleRandomizeSeed() {
    const next = randomSeed();
    setSeedInput(String(next));
    updateConfig({ seed: next });
  }

  function handleFreqXRange(value: number) {
    const text = String(value);
    setFreqXInput(text);
    if (config.lockFreq) {
      setFreqYInput(text);
      updateConfig({ baseFreqX: value, baseFreqY: value });
    } else {
      updateConfig({ baseFreqX: value });
    }
  }

  function handleFreqXText(raw: string) {
    setFreqXInput(raw);
    const parsed = parseFrequencyInput(raw, 'x');
    if (parsed.ok) {
      if (config.lockFreq) {
        setFreqYInput(String(parsed.value));
        updateConfig({ baseFreqX: parsed.value, baseFreqY: parsed.value });
      } else {
        updateConfig({ baseFreqX: parsed.value });
      }
    }
  }

  function handleFreqYRange(value: number) {
    setFreqYInput(String(value));
    updateConfig({ baseFreqY: value });
  }

  function handleFreqYText(raw: string) {
    setFreqYInput(raw);
    const parsed = parseFrequencyInput(raw, 'y');
    if (parsed.ok) {
      updateConfig({ baseFreqY: parsed.value });
    }
  }

  function handleToggleLock() {
    setActivePresetId(null);
    setConfig((prev) => {
      const nextLock = !prev.lockFreq;
      if (nextLock) {
        setFreqYInput(String(prev.baseFreqX));
        return { ...prev, lockFreq: true, baseFreqY: prev.baseFreqX };
      }
      return { ...prev, lockFreq: false };
    });
  }

  function handleColor1Picker(value: string) {
    const normalized = normalizeHex(value, surface.color1);
    setColor1Input(normalized);
    setSurface((prev) => ({ ...prev, color1: normalized }));
  }

  function handleColor1Text(raw: string) {
    setColor1Input(raw);
    if (isValidHex(raw)) {
      setSurface((prev) => ({ ...prev, color1: normalizeHex(raw, prev.color1) }));
    }
  }

  function handleColor2Picker(value: string) {
    const normalized = normalizeHex(value, surface.color2);
    setColor2Input(normalized);
    setSurface((prev) => ({ ...prev, color2: normalized }));
  }

  function handleColor2Text(raw: string) {
    setColor2Input(raw);
    if (isValidHex(raw)) {
      setSurface((prev) => ({ ...prev, color2: normalizeHex(raw, prev.color2) }));
    }
  }

  function handleReset() {
    applyPreset(PRESETS[0]);
    setOutputTab('svg');
  }

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <strong className="meta">{ui.presetsGroup}</strong>
          <div className="actions">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePresetId === preset.id ? 'btn primary' : 'btn'}
                aria-pressed={activePresetId === preset.id}
                onClick={() => applyPreset(preset)}
              >
                {ui[preset.labelKey]}
              </button>
            ))}
          </div>
        </div>

        <div className="panel stack">
          <strong className="meta">{ui.turbulenceGroup}</strong>

          <div className="row">
            <span className="meta">{ui.noiseTypeLabel}</span>
            <div className="actions">
              {NOISE_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  className={config.type === type ? 'btn primary' : 'btn'}
                  aria-pressed={config.type === type}
                  onClick={() => updateConfig({ type })}
                >
                  {ui[TYPE_LABEL_KEYS[type]]}
                </button>
              ))}
            </div>
          </div>

          <div className="stack">
            <div className="row">
              <span className="meta">{ui.freqXLabel}</span>
              <button
                type="button"
                className={config.lockFreq ? 'btn primary' : 'btn'}
                aria-pressed={config.lockFreq}
                onClick={handleToggleLock}
              >
                {config.lockFreq ? <IconLock size={16} aria-hidden /> : <IconLockOpen size={16} aria-hidden />}
                {ui.lockFreqLabel}
              </button>
            </div>
            <div className="pair">
              <div className="stack">
                <Range
                  label={ui.freqXLabel}
                  min={BASE_FREQ_MIN}
                  max={BASE_FREQ_MAX}
                  step={BASE_FREQ_STEP}
                  value={config.baseFreqX}
                  onChange={handleFreqXRange}
                />
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  aria-label={ui.freqXLabel}
                  aria-invalid={!freqXCheck.ok}
                  value={freqXInput}
                  onChange={(e) => handleFreqXText(e.target.value)}
                />
                {!freqXCheck.ok && <p role="alert">{ui.errorFreqX}</p>}
              </div>

              <div className="stack">
                <Range
                  label={ui.freqYLabel}
                  min={BASE_FREQ_MIN}
                  max={BASE_FREQ_MAX}
                  step={BASE_FREQ_STEP}
                  value={config.lockFreq ? config.baseFreqX : config.baseFreqY}
                  onChange={handleFreqYRange}
                />
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  aria-label={ui.freqYLabel}
                  aria-invalid={!freqYCheck.ok}
                  disabled={config.lockFreq}
                  value={config.lockFreq ? freqXInput : freqYInput}
                  onChange={(e) => handleFreqYText(e.target.value)}
                />
                {!config.lockFreq && !freqYCheck.ok && <p role="alert">{ui.errorFreqY}</p>}
              </div>
            </div>
          </div>

          <Range
            label={ui.octavesLabel}
            min={OCTAVES_MIN}
            max={OCTAVES_MAX}
            step={1}
            value={config.numOctaves}
            onChange={(value) => updateConfig({ numOctaves: value })}
          />

          <div className="row">
            <label style={{ flex: 1, minWidth: 120 }}>
              {ui.seedLabel}
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={seedInput}
                placeholder={ui.seedPlaceholder}
                aria-invalid={!seedCheck.ok}
                onChange={(e) => handleSeedText(e.target.value)}
              />
            </label>
            <button type="button" className="btn primary" onClick={handleRandomizeSeed}>
              <IconSparkles size={18} aria-hidden />
              {ui.randomizeSeed}
            </button>
          </div>
          {!seedCheck.ok && (
            <p role="alert">
              {ui.errorSeed} ({SEED_MIN}–{SEED_MAX})
            </p>
          )}

          <div className="row">
            <span className="meta">{ui.stitchLabel}</span>
            <div className="actions">
              {STITCH_MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={config.stitchTiles === mode ? 'btn primary' : 'btn'}
                  aria-pressed={config.stitchTiles === mode}
                  onClick={() => updateConfig({ stitchTiles: mode })}
                >
                  {ui[STITCH_LABEL_KEYS[mode]]}
                </button>
              ))}
            </div>
          </div>

          <Range
            label={ui.tileSizeLabel}
            min={TILE_SIZE_MIN}
            max={TILE_SIZE_MAX}
            step={TILE_SIZE_STEP}
            unit="px"
            value={config.tileSize}
            onChange={(value) => updateConfig({ tileSize: value })}
          />
        </div>

        <div className="panel stack">
          <strong className="meta">{ui.appearanceGroup}</strong>

          <div className="row">
            <span className="meta">{ui.colorModeLabel}</span>
            <div className="actions">
              <button
                type="button"
                className={config.monochrome ? 'btn primary' : 'btn'}
                aria-pressed={config.monochrome}
                onClick={() => updateConfig({ monochrome: true })}
              >
                {ui.colorMono}
              </button>
              <button
                type="button"
                className={!config.monochrome ? 'btn primary' : 'btn'}
                aria-pressed={!config.monochrome}
                onClick={() => updateConfig({ monochrome: false })}
              >
                {ui.colorChroma}
              </button>
            </div>
          </div>

          <Range
            label={ui.opacityLabel}
            min={OPACITY_MIN}
            max={OPACITY_MAX}
            step={OPACITY_STEP}
            value={config.opacity}
            onChange={(value) => updateConfig({ opacity: value })}
          />

          <Range
            label={ui.contrastLabel}
            min={CONTRAST_MIN}
            max={CONTRAST_MAX}
            step={CONTRAST_STEP}
            value={config.contrast}
            onChange={(value) => updateConfig({ contrast: value })}
          />

          <Range
            label={ui.brightnessLabel}
            min={BRIGHTNESS_MIN}
            max={BRIGHTNESS_MAX}
            step={BRIGHTNESS_STEP}
            value={config.brightness}
            onChange={(value) => updateConfig({ brightness: value })}
          />

          <label>
            {ui.blendModeLabel}
            <select
              value={config.blendMode}
              onChange={(e) => updateConfig({ blendMode: e.target.value as BlendMode })}
            >
              {BLEND_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {mode}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="panel stack">
          <div className="row">
            <strong className="meta">{ui.surfaceGroup}</strong>
            <div className="actions">
              <button
                type="button"
                className={surface.mode === 'gradient' ? 'btn primary' : 'btn'}
                aria-pressed={surface.mode === 'gradient'}
                onClick={() => setSurface((prev) => ({ ...prev, mode: 'gradient' }))}
              >
                {ui.surfaceGradient}
              </button>
              <button
                type="button"
                className={surface.mode === 'solid' ? 'btn primary' : 'btn'}
                aria-pressed={surface.mode === 'solid'}
                onClick={() => setSurface((prev) => ({ ...prev, mode: 'solid' }))}
              >
                {ui.surfaceSolid}
              </button>
            </div>
          </div>

          <div className="pair">
            <div className="stack">
              <label>
                {ui.surfaceColor1}
                <div className="row">
                  <input
                    type="color"
                    aria-label={ui.surfaceColor1}
                    value={surface.color1}
                    onChange={(e) => handleColor1Picker(e.target.value)}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    aria-label={ui.color1HexLabel}
                    aria-invalid={!color1Valid}
                    value={color1Input}
                    placeholder={ui.hexPlaceholder}
                    onChange={(e) => handleColor1Text(e.target.value)}
                  />
                </div>
              </label>
              {!color1Valid && <p role="alert">{ui.errorHex}</p>}
            </div>

            {surface.mode === 'gradient' && (
              <div className="stack">
                <label>
                  {ui.surfaceColor2}
                  <div className="row">
                    <input
                      type="color"
                      aria-label={ui.surfaceColor2}
                      value={surface.color2}
                      onChange={(e) => handleColor2Picker(e.target.value)}
                    />
                    <input
                      type="text"
                      dir="ltr"
                      aria-label={ui.color2HexLabel}
                      aria-invalid={!color2Valid}
                      value={color2Input}
                      placeholder={ui.hexPlaceholder}
                      onChange={(e) => handleColor2Text(e.target.value)}
                    />
                  </div>
                </label>
                {!color2Valid && <p role="alert">{ui.errorHex}</p>}
              </div>
            )}
          </div>

          {surface.mode === 'gradient' && (
            <Range
              label={ui.surfaceAngle}
              min={ANGLE_MIN}
              max={ANGLE_MAX}
              unit="°"
              value={surface.angle}
              onChange={(value) => setSurface((prev) => ({ ...prev, angle: value }))}
            />
          )}
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={handleReset}>
            <IconRestore size={18} aria-hidden />
            {common.reset}
          </button>
        </div>
      </div>

      <div className="stack">
        <div className="row">
          <span className="meta">{ui.previewLabel}</span>
          <div className="actions">
            <span className="meta" dir="ltr">
              {config.tileSize}×{config.tileSize}px · {config.blendMode}
            </span>
            <button
              type="button"
              className={showGrain ? 'btn primary' : 'btn'}
              aria-pressed={showGrain}
              onClick={() => setShowGrain((prev) => !prev)}
            >
              {showGrain ? <IconEye size={16} aria-hidden /> : <IconEyeOff size={16} aria-hidden />}
              {showGrain ? ui.toggleGrainOn : ui.toggleGrainOff}
            </button>
          </div>
        </div>

        <div
          className="preview"
          role="img"
          aria-label={ui.previewLabel}
          style={{
            position: 'relative',
            isolation: 'isolate',
            minHeight: 300,
            borderRadius: 16,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            padding: 24,
            background: surfaceBackground,
          }}
        >
          {showGrain && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                backgroundImage: `url("${stats.dataUri}")`,
                backgroundRepeat: 'repeat',
                backgroundSize: `${config.tileSize}px ${config.tileSize}px`,
                mixBlendMode: config.blendMode,
                opacity: 1,
                zIndex: 2,
              }}
            />
          )}

          <div
            style={{
              position: 'relative',
              zIndex: 1,
              maxWidth: 340,
              padding: '16px 20px',
              borderRadius: 12,
              background: 'rgba(15, 23, 42, 0.36)',
              backdropFilter: 'blur(8px)',
              color: '#f8fafc',
              border: '1px solid rgba(255, 255, 255, 0.22)',
            }}
          >
            <div
              style={{
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                opacity: 0.9,
                marginBottom: 4,
              }}
            >
              {ui.previewCardBadge}
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.25 }}>
              {ui.previewCardTitle}
            </div>
            <div style={{ fontSize: 13, opacity: 0.92, marginTop: 4, lineHeight: 1.45 }}>
              {ui.previewCardSubtitle}
            </div>
          </div>
        </div>

        <div className="pair">
          <div className="stat">
            <span>{ui.statNoiseType}</span>
            <strong dir="ltr">{stats.type}</strong>
          </div>
          <div className="stat">
            <span>{ui.statBaseFreq}</span>
            <strong dir="ltr">{stats.baseFrequency}</strong>
          </div>
          <div className="stat">
            <span>{ui.statSvgSize}</span>
            <strong dir="ltr">
              {stats.svgBytes} {ui.bytesUnit}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statDataUriSize}</span>
            <strong dir="ltr">
              {stats.dataUriBytes} {ui.bytesUnit}
            </strong>
          </div>
        </div>

        <div className="panel stack">
          <div className="row">
            <strong className="meta">{ui.outputGroup}</strong>
            <div className="actions">
              {OUTPUT_TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={outputTab === tab ? 'btn primary' : 'btn'}
                  aria-pressed={outputTab === tab}
                  onClick={() => setOutputTab(tab)}
                >
                  {ui[OUTPUT_TAB_LABEL_KEYS[tab]]}
                </button>
              ))}
            </div>
          </div>

          <pre
            className="output"
            dir="ltr"
            style={{
              margin: 0,
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              maxHeight: 280,
              overflowY: 'auto',
            }}
          >
            {outputText}
          </pre>

          <div className="actions">
            <Copy common={common} text={exportOutput}>
              {ui.copyCode}
            </Copy>
            <Download
              common={common}
              text={exportSvg}
              name={`noise-${config.seed}.svg`}
              type="image/svg+xml"
            />
            <Download
              common={common}
              text={exportCss}
              name={`noise-${config.seed}.css`}
              type="text/css"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
