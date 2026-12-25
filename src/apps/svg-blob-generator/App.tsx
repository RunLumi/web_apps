import { useId, useState } from 'react';
import { IconRestore, IconSparkles } from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  ANGLE_MAX,
  ANGLE_MIN,
  COMPLEXITY_MAX,
  COMPLEXITY_MIN,
  CONTRAST_MAX,
  CONTRAST_MIN,
  POINTS_MAX,
  POINTS_MIN,
  SEED_MAX,
  SEED_MIN,
  SIZE_MAX,
  SIZE_MIN,
  SIZE_STEP,
  STROKE_MAX,
  STROKE_MIN,
  buildSvgMarkup,
  createDefaultConfig,
  formatPathAttribute,
  generateBlob,
  isValidHex,
  normalizeHex,
  parseSeedInput,
  randomSeed,
  type BlobConfig,
  type FillMode,
  type OutputFormat,
} from './blob';

const FILL_MODES: readonly { id: FillMode; labelKey: string }[] = [
  { id: 'solid', labelKey: 'fillSolid' },
  { id: 'linear-gradient', labelKey: 'fillGradient' },
  { id: 'outline', labelKey: 'fillOutline' },
];

export default function App({ ui, common }: AppProps) {
  const [config, setConfig] = useState<BlobConfig>(createDefaultConfig);
  const [seedInput, setSeedInput] = useState<string>(String(config.seed));
  const [color1Input, setColor1Input] = useState<string>(config.color1);
  const [color2Input, setColor2Input] = useState<string>(config.color2);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('svg');

  const id = useId();
  const seedErrorId = `${id}-seed-error`;
  const color1ErrorId = `${id}-color1-error`;
  const color2ErrorId = `${id}-color2-error`;

  const seedCheck = parseSeedInput(seedInput);
  const color1Valid = isValidHex(color1Input);
  const color2Valid = config.fillMode !== 'linear-gradient' || isValidHex(color2Input);
  const hasError = !seedCheck.ok || !color1Valid || !color2Valid;

  const blob = generateBlob(config);
  const svgMarkup = buildSvgMarkup(blob.config);
  const outputText = outputFormat === 'path' ? formatPathAttribute(blob.path) : svgMarkup;
  const exportOutput = hasError ? '' : outputText;
  const exportSvg = hasError ? '' : svgMarkup;

  function handleSeedChange(raw: string) {
    setSeedInput(raw);
    const parsed = parseSeedInput(raw);
    if (parsed.ok) {
      setConfig((prev) => ({ ...prev, seed: parsed.value }));
    }
  }

  function handleRandomizeSeed() {
    const next = randomSeed();
    setSeedInput(String(next));
    setConfig((prev) => ({ ...prev, seed: next }));
  }

  function handleColor1Picker(value: string) {
    const normalized = normalizeHex(value, config.color1);
    setColor1Input(normalized);
    setConfig((prev) => ({ ...prev, color1: normalized }));
  }

  function handleColor1Text(raw: string) {
    setColor1Input(raw);
    if (isValidHex(raw)) {
      setConfig((prev) => ({ ...prev, color1: normalizeHex(raw, prev.color1) }));
    }
  }

  function handleColor2Picker(value: string) {
    const normalized = normalizeHex(value, config.color2);
    setColor2Input(normalized);
    setConfig((prev) => ({ ...prev, color2: normalized }));
  }

  function handleColor2Text(raw: string) {
    setColor2Input(raw);
    if (isValidHex(raw)) {
      setConfig((prev) => ({ ...prev, color2: normalizeHex(raw, prev.color2) }));
    }
  }

  function handleReset() {
    const defaults = createDefaultConfig();
    setConfig(defaults);
    setSeedInput(String(defaults.seed));
    setColor1Input(defaults.color1);
    setColor2Input(defaults.color2);
    setOutputFormat('svg');
  }

  const primaryColorLabel =
    config.fillMode === 'linear-gradient'
      ? ui.colorStart
      : config.fillMode === 'outline'
        ? ui.colorStroke
        : ui.colorSolid;

  const previewGradientId = `lumi-svg-blob-preview-${blob.config.seed}`;

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="row">
            <label style={{ flex: 1, minWidth: 140 }}>
              {ui.seedLabel}
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={seedInput}
                placeholder={ui.seedPlaceholder}
                aria-invalid={!seedCheck.ok}
                aria-describedby={seedCheck.ok ? undefined : seedErrorId}
                onChange={(e) => handleSeedChange(e.target.value)}
              />
            </label>
            <button type="button" className="btn primary" onClick={handleRandomizeSeed}>
              <IconSparkles size={18} aria-hidden />
              {ui.randomizeSeed}
            </button>
          </div>
          {!seedCheck.ok && (
            <p id={seedErrorId} role="alert">
              {ui.errorSeed} ({SEED_MIN}–{SEED_MAX})
            </p>
          )}
        </div>

        <div className="panel stack">
          <strong className="meta">{ui.shapeGroup}</strong>
          <Range
            label={ui.pointsLabel}
            min={POINTS_MIN}
            max={POINTS_MAX}
            value={config.points}
            onChange={(value) => setConfig((prev) => ({ ...prev, points: value }))}
          />
          <Range
            label={ui.complexityLabel}
            min={COMPLEXITY_MIN}
            max={COMPLEXITY_MAX}
            value={config.complexity}
            unit="%"
            onChange={(value) => setConfig((prev) => ({ ...prev, complexity: value }))}
          />
          <Range
            label={ui.contrastLabel}
            min={CONTRAST_MIN}
            max={CONTRAST_MAX}
            value={config.contrast}
            unit="%"
            onChange={(value) => setConfig((prev) => ({ ...prev, contrast: value }))}
          />
          <Range
            label={ui.sizeLabel}
            min={SIZE_MIN}
            max={SIZE_MAX}
            step={SIZE_STEP}
            value={config.size}
            unit="px"
            onChange={(value) => setConfig((prev) => ({ ...prev, size: value }))}
          />
        </div>

        <div className="panel stack">
          <div className="row">
            <strong className="meta">{ui.fillGroup}</strong>
            <div className="actions" role="group" aria-label={ui.fillGroup}>
              {FILL_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  className={config.fillMode === mode.id ? 'btn primary' : 'btn'}
                  aria-pressed={config.fillMode === mode.id}
                  onClick={() => setConfig((prev) => ({ ...prev, fillMode: mode.id }))}
                >
                  {ui[mode.labelKey]}
                </button>
              ))}
            </div>
          </div>

          <div className="pair">
            <div className="stack">
              <label>
                {primaryColorLabel}
                <div className="row">
                  <input
                    type="color"
                    aria-label={primaryColorLabel}
                    value={config.color1}
                    onChange={(e) => handleColor1Picker(e.target.value)}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    aria-label={ui.color1HexLabel}
                    aria-invalid={!color1Valid}
                    aria-describedby={color1Valid ? undefined : color1ErrorId}
                    value={color1Input}
                    placeholder={ui.hexPlaceholder}
                    onChange={(e) => handleColor1Text(e.target.value)}
                  />
                </div>
              </label>
              {!color1Valid && (
                <p id={color1ErrorId} role="alert">
                  {ui.errorHex}
                </p>
              )}
            </div>

            {config.fillMode === 'linear-gradient' && (
              <div className="stack">
                <label>
                  {ui.colorEnd}
                  <div className="row">
                    <input
                      type="color"
                      aria-label={ui.colorEnd}
                      value={config.color2}
                      onChange={(e) => handleColor2Picker(e.target.value)}
                    />
                    <input
                      type="text"
                      dir="ltr"
                      aria-label={ui.color2HexLabel}
                      aria-invalid={!color2Valid}
                      aria-describedby={color2Valid ? undefined : color2ErrorId}
                      value={color2Input}
                      placeholder={ui.hexPlaceholder}
                      onChange={(e) => handleColor2Text(e.target.value)}
                    />
                  </div>
                </label>
                {!color2Valid && (
                  <p id={color2ErrorId} role="alert">
                    {ui.errorHex}
                  </p>
                )}
              </div>
            )}
          </div>

          {config.fillMode === 'linear-gradient' && (
            <Range
              label={ui.angleLabel}
              min={ANGLE_MIN}
              max={ANGLE_MAX}
              value={config.gradientAngle}
              unit="°"
              onChange={(value) => setConfig((prev) => ({ ...prev, gradientAngle: value }))}
            />
          )}

          {config.fillMode === 'outline' && (
            <Range
              label={ui.strokeWidthLabel}
              min={STROKE_MIN}
              max={STROKE_MAX}
              value={config.strokeWidth}
              unit="px"
              onChange={(value) => setConfig((prev) => ({ ...prev, strokeWidth: value }))}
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
          <span className="meta">
            {blob.viewBox} · {blob.config.points} {ui.pointsUnit} · #{blob.config.seed}
          </span>
        </div>

        <div
          className="preview"
          style={{
            minHeight: 320,
            padding: 20,
            display: 'grid',
            placeItems: 'center',
            overflow: 'hidden',
          }}
        >
          <svg
            viewBox={blob.viewBox}
            xmlns="http://www.w3.org/2000/svg"
            role="img"
            aria-label={ui.previewLabel}
            style={{ width: '100%', maxWidth: 360, height: 'auto', display: 'block' }}
          >
            {blob.config.fillMode === 'linear-gradient' && (
              <defs>
                <linearGradient
                  id={previewGradientId}
                  x1={`${blob.gradient.x1}%`}
                  y1={`${blob.gradient.y1}%`}
                  x2={`${blob.gradient.x2}%`}
                  y2={`${blob.gradient.y2}%`}
                >
                  <stop offset="0%" stopColor={blob.config.color1} />
                  <stop offset="100%" stopColor={blob.config.color2} />
                </linearGradient>
              </defs>
            )}
            <path
              d={blob.path}
              fill={
                blob.config.fillMode === 'linear-gradient'
                  ? `url(#${previewGradientId})`
                  : blob.config.fillMode === 'outline'
                    ? 'none'
                    : blob.config.color1
              }
              stroke={blob.config.fillMode === 'outline' ? blob.config.color1 : undefined}
              strokeWidth={blob.config.fillMode === 'outline' ? blob.config.strokeWidth : undefined}
              strokeLinecap={blob.config.fillMode === 'outline' ? 'round' : undefined}
              strokeLinejoin={blob.config.fillMode === 'outline' ? 'round' : undefined}
            />
          </svg>
        </div>

        <div className="stack">
          <div className="row">
            <span className="meta">{ui.outputGroup}</span>
            <div className="actions" role="group" aria-label={ui.outputGroup}>
              <button
                type="button"
                className={outputFormat === 'svg' ? 'btn primary' : 'btn'}
                aria-pressed={outputFormat === 'svg'}
                onClick={() => setOutputFormat('svg')}
              >
                {ui.outputSvg}
              </button>
              <button
                type="button"
                className={outputFormat === 'path' ? 'btn primary' : 'btn'}
                aria-pressed={outputFormat === 'path'}
                onClick={() => setOutputFormat('path')}
              >
                {ui.outputPath}
              </button>
            </div>
          </div>

          <pre
            className="output"
            dir="ltr"
            style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
          >
            {outputText}
          </pre>

          <div className="actions">
            <Copy common={common} text={exportOutput}>
              {outputFormat === 'path' ? ui.copyPath : ui.copySvg}
            </Copy>
            <Download
              common={common}
              text={exportSvg}
              name={`blob-${blob.config.seed}.svg`}
              type="image/svg+xml"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
