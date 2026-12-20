import { useMemo, useState } from 'react';
import {
  IconFlipHorizontal,
  IconFlipVertical,
  IconRefresh,
  IconRestore,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  AMPLITUDE_MAX,
  AMPLITUDE_MIN,
  ANGLE_MAX,
  ANGLE_MIN,
  COMPLEXITY_MAX,
  COMPLEXITY_MIN,
  DEFAULT_CONFIG,
  HEIGHT_MAX,
  HEIGHT_MIN,
  LAYERS_MAX,
  LAYERS_MIN,
  OPACITY_MAX,
  OPACITY_MIN,
  SEED_MAX,
  SEED_MIN,
  WAVE_STYLES,
  WIDTH_MAX,
  WIDTH_MIN,
  WIDTH_PRESETS,
  generateWaveDivider,
  isLightColor,
  normalizeHexColor,
  type ExportTab,
  type WaveConfig,
  type WaveErrorCode,
  type WaveStyle,
} from './waves';

const STYLE_UI_KEYS: Record<WaveStyle, string> = {
  sine: 'styleSine',
  layered: 'styleLayered',
  peaks: 'stylePeaks',
  terraces: 'styleTerraces',
  slant: 'styleSlant',
  arch: 'styleArch',
};

const ERROR_UI_KEYS: Record<WaveErrorCode, string> = {
  INVALID_STYLE: 'errInvalidStyle',
  INVALID_SEED: 'errInvalidSeed',
  INVALID_COMPLEXITY: 'errInvalidComplexity',
  INVALID_DIMENSIONS: 'errInvalidDimensions',
  INVALID_AMPLITUDE: 'errInvalidAmplitude',
  INVALID_LAYERS: 'errInvalidLayers',
  INVALID_OPACITY: 'errInvalidOpacity',
  INVALID_ANGLE: 'errInvalidAngle',
  INVALID_COLOR: 'errInvalidColor',
};

function StyleGlyph({ style }: { style: WaveStyle }) {
  if (style === 'sine') {
    return (
      <svg viewBox="0 0 40 16" width="32" height="13" aria-hidden="true" style={{ flexShrink: 0 }}>
        <path
          d="M0 9C6 2 14 2 20 9C26 15 34 15 40 7L40 16L0 16Z"
          fill="currentColor"
          fillOpacity={0.85}
        />
      </svg>
    );
  }
  if (style === 'layered') {
    return (
      <svg viewBox="0 0 40 16" width="32" height="13" aria-hidden="true" style={{ flexShrink: 0 }}>
        <path
          d="M0 5C8 1 16 9 25 5C32 2 37 5 40 4L40 16L0 16Z"
          fill="currentColor"
          fillOpacity={0.3}
        />
        <path
          d="M0 9C9 5 18 12 28 8C34 5 37 9 40 8L40 16L0 16Z"
          fill="currentColor"
          fillOpacity={0.58}
        />
        <path
          d="M0 12C10 9 22 14 32 11C36 10 38 12 40 11L40 16L0 16Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (style === 'peaks') {
    return (
      <svg viewBox="0 0 40 16" width="32" height="13" aria-hidden="true" style={{ flexShrink: 0 }}>
        <path d="M0 13L8 4L16 11L25 3L33 10L40 6L40 16L0 16Z" fill="currentColor" />
      </svg>
    );
  }
  if (style === 'terraces') {
    return (
      <svg viewBox="0 0 40 16" width="32" height="13" aria-hidden="true" style={{ flexShrink: 0 }}>
        <path d="M0 12L10 12L10 8L22 8L22 5L31 5L31 10L40 10L40 16L0 16Z" fill="currentColor" />
      </svg>
    );
  }
  if (style === 'slant') {
    return (
      <svg viewBox="0 0 40 16" width="32" height="13" aria-hidden="true" style={{ flexShrink: 0 }}>
        <path d="M0 3L40 13L40 16L0 16Z" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 16" width="32" height="13" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d="M0 13C10 2 30 2 40 13L40 16L0 16Z" fill="currentColor" />
    </svg>
  );
}

function nextSeedValue(current: number): number {
  const safe = Number.isFinite(current) ? Math.floor(Math.abs(current)) : 42;
  const candidate = (Math.imul(safe + 1, 1664525) + 1013904223) >>> 0;
  return candidate % (SEED_MAX + 1);
}

export default function App({ lang, ui, common }: AppProps) {
  const [config, setConfig] = useState<WaveConfig>(() => ({ ...DEFAULT_CONFIG }));
  const [seedInput, setSeedInput] = useState<string>(String(DEFAULT_CONFIG.seed));
  const [widthInput, setWidthInput] = useState<string>(String(DEFAULT_CONFIG.width));
  const [exportTab, setExportTab] = useState<ExportTab>('svg');

  const result = useMemo(() => generateWaveDivider(config), [config]);

  const handleStyleSelect = (style: WaveStyle) => {
    setConfig((prev) => ({
      ...prev,
      style,
      layerCount: style === 'layered' && prev.layerCount === 1 ? 3 : prev.layerCount,
    }));
  };

  const handleSeedChange = (raw: string) => {
    setSeedInput(raw);
    const parsed = raw.trim() === '' ? Number.NaN : Number(raw);
    setConfig((prev) => ({ ...prev, seed: parsed }));
  };

  const handleRandomSeed = () => {
    const next = nextSeedValue(config.seed);
    setSeedInput(String(next));
    setConfig((prev) => ({ ...prev, seed: next }));
  };

  const handleWidthChange = (raw: string) => {
    setWidthInput(raw);
    const parsed = raw.trim() === '' ? Number.NaN : Number(raw);
    setConfig((prev) => ({ ...prev, width: parsed }));
  };

  const handleWidthPreset = (w: number) => {
    setWidthInput(String(w));
    setConfig((prev) => ({ ...prev, width: w }));
  };

  const handleReset = () => {
    setConfig({ ...DEFAULT_CONFIG });
    setSeedInput(String(DEFAULT_CONFIG.seed));
    setWidthInput(String(DEFAULT_CONFIG.width));
  };

  const generated = result.ok ? result.value : null;
  const activeOutput = generated
    ? exportTab === 'svg'
      ? generated.svg
      : exportTab === 'css'
        ? generated.css
        : generated.jsx
    : '';
  const activeCopyLabel =
    exportTab === 'svg' ? ui.copySvgBtn : exportTab === 'css' ? ui.copyCssBtn : ui.copyJsxBtn;

  const flipStateText =
    config.flipX && config.flipY
      ? ui.flipBoth
      : config.flipX
        ? ui.flipXOnly
        : config.flipY
          ? ui.flipYOnly
          : ui.flipNone;

  const safeTopHex = normalizeHexColor(config.topColor) ?? DEFAULT_CONFIG.topColor;
  const safeBottomHex = normalizeHexColor(config.bottomColor) ?? DEFAULT_CONFIG.bottomColor;
  const safeGradHex = normalizeHexColor(config.gradientColor) ?? DEFAULT_CONFIG.gradientColor;

  const waveCssBg = config.useGradient
    ? `linear-gradient(${(config.gradientAngle + 90) % 360}deg, ${safeBottomHex}, ${safeGradHex})`
    : safeBottomHex;

  const heroSurface = config.flipY ? waveCssBg : safeTopHex;
  const lowerSurface = config.flipY ? safeTopHex : waveCssBg;
  const heroIsLight = config.flipY
    ? config.useGradient
      ? isLightColor(safeBottomHex) && isLightColor(safeGradHex)
      : isLightColor(safeBottomHex)
    : isLightColor(safeTopHex);
  const lowerIsLight = config.flipY
    ? isLightColor(safeTopHex)
    : config.useGradient
      ? isLightColor(safeBottomHex) && isLightColor(safeGradHex)
      : isLightColor(safeBottomHex);

  const heroText = heroIsLight ? '#0f172a' : '#f8fafc';
  const heroMuted = heroIsLight ? 'rgba(15, 23, 42, 0.72)' : 'rgba(248, 250, 252, 0.78)';
  const heroBadgeBg = heroIsLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.14)';

  const lowerText = lowerIsLight ? '#0f172a' : '#f8fafc';
  const lowerMuted = lowerIsLight ? 'rgba(15, 23, 42, 0.72)' : 'rgba(248, 250, 252, 0.8)';
  const lowerCardBg = lowerIsLight ? 'rgba(15, 23, 42, 0.06)' : 'rgba(255, 255, 255, 0.14)';

  const opacityRampText = generated
    ? generated.layers.map((l) => String(l.opacity)).join(' → ')
    : '—';

  const previewSvgHeight = Math.min(180, Math.max(48, Number.isFinite(config.height) ? config.height : 160));

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.stylesLabel}</span>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={16} aria-hidden />
              {ui.resetBtn}
            </button>
          </div>
          <div className="pair" role="group" aria-label={ui.stylesLabel}>
            {WAVE_STYLES.map((style) => {
              const active = config.style === style;
              return (
                <button
                  key={style}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => handleStyleSelect(style)}
                  style={{
                    justifyContent: 'flex-start',
                    gap: 8,
                    paddingInline: 12,
                  }}
                >
                  <StyleGlyph style={style} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {ui[STYLE_UI_KEYS[style]]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="panel stack">
          <span className="meta">{ui.geometryLabel}</span>

          <div className="row" style={{ alignItems: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
            <label style={{ flex: '1 1 160px' }}>
              {ui.seedLabel}
              <input
                type="number"
                dir="ltr"
                min={SEED_MIN}
                max={SEED_MAX}
                step={1}
                value={seedInput}
                onChange={(e) => handleSeedChange(e.target.value)}
              />
            </label>
            <button type="button" className="btn" onClick={handleRandomSeed}>
              <IconRefresh size={16} aria-hidden />
              {ui.randomizeBtn}
            </button>
          </div>

          <Range
            label={ui.complexityLabel}
            min={COMPLEXITY_MIN}
            max={COMPLEXITY_MAX}
            step={1}
            value={config.complexity}
            onChange={(value) => setConfig((prev) => ({ ...prev, complexity: value }))}
          />
          <Range
            label={ui.heightLabel}
            min={HEIGHT_MIN}
            max={HEIGHT_MAX}
            step={4}
            unit={ui.unitPx}
            value={config.height}
            onChange={(value) => setConfig((prev) => ({ ...prev, height: value }))}
          />
          <Range
            label={ui.amplitudeLabel}
            min={AMPLITUDE_MIN}
            max={AMPLITUDE_MAX}
            step={1}
            unit="%"
            value={config.amplitude}
            onChange={(value) => setConfig((prev) => ({ ...prev, amplitude: value }))}
          />
          <Range
            label={ui.layersLabel}
            min={LAYERS_MIN}
            max={LAYERS_MAX}
            step={1}
            value={config.layerCount}
            onChange={(value) => setConfig((prev) => ({ ...prev, layerCount: value }))}
          />

          <div style={{ opacity: config.layerCount > 1 ? 1 : 0.6 }}>
            <Range
              label={ui.opacityStartLabel}
              min={OPACITY_MIN}
              max={OPACITY_MAX}
              step={0.05}
              value={config.opacityStart}
              onChange={(value) => setConfig((prev) => ({ ...prev, opacityStart: value }))}
            />
            {config.layerCount === 1 && (
              <p className="meta" style={{ margin: '4px 0 0', fontSize: 12 }}>
                {ui.opacitySingleHint}
              </p>
            )}
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <label>
              {ui.viewBoxWidthLabel}
              <input
                type="number"
                dir="ltr"
                min={WIDTH_MIN}
                max={WIDTH_MAX}
                step={10}
                value={widthInput}
                onChange={(e) => handleWidthChange(e.target.value)}
              />
            </label>
            <div className="actions" role="group" aria-label={ui.widthPresetsLabel}>
              {WIDTH_PRESETS.map((w) => (
                <button
                  key={w}
                  type="button"
                  className={config.width === w ? 'btn primary' : 'btn'}
                  aria-pressed={config.width === w}
                  onClick={() => handleWidthPreset(w)}
                  style={{ padding: '4px 10px', fontSize: 12.5 }}
                >
                  <span dir="ltr">{w}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.flipLabel}</span>
            <div className="actions">
              <button
                type="button"
                className={config.flipX ? 'btn primary' : 'btn'}
                aria-pressed={config.flipX}
                onClick={() => setConfig((prev) => ({ ...prev, flipX: !prev.flipX }))}
              >
                <IconFlipHorizontal size={16} aria-hidden />
                {ui.flipHorizontal}
              </button>
              <button
                type="button"
                className={config.flipY ? 'btn primary' : 'btn'}
                aria-pressed={config.flipY}
                onClick={() => setConfig((prev) => ({ ...prev, flipY: !prev.flipY }))}
              >
                <IconFlipVertical size={16} aria-hidden />
                {ui.flipVertical}
              </button>
            </div>
          </div>
        </div>

        <div className="panel stack">
          <span className="meta">{ui.colorsLabel}</span>

          <div className="pair">
            <label>
              {ui.topColorLabel}
              <div className="row" style={{ gap: 8 }}>
                <input
                  type="color"
                  aria-label={ui.topColorLabel}
                  value={safeTopHex}
                  onChange={(e) => setConfig((prev) => ({ ...prev, topColor: e.target.value }))}
                  style={{ width: 42, height: 36, padding: 2, flexShrink: 0 }}
                />
                <input
                  type="text"
                  dir="ltr"
                  maxLength={7}
                  value={config.topColor}
                  onChange={(e) => setConfig((prev) => ({ ...prev, topColor: e.target.value }))}
                  style={{ minWidth: 0, flex: 1 }}
                />
              </div>
            </label>

            <label>
              {ui.bottomColorLabel}
              <div className="row" style={{ gap: 8 }}>
                <input
                  type="color"
                  aria-label={ui.bottomColorLabel}
                  value={safeBottomHex}
                  onChange={(e) => setConfig((prev) => ({ ...prev, bottomColor: e.target.value }))}
                  style={{ width: 42, height: 36, padding: 2, flexShrink: 0 }}
                />
                <input
                  type="text"
                  dir="ltr"
                  maxLength={7}
                  value={config.bottomColor}
                  onChange={(e) => setConfig((prev) => ({ ...prev, bottomColor: e.target.value }))}
                  style={{ minWidth: 0, flex: 1 }}
                />
              </div>
            </label>
          </div>

          <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <input
              type="checkbox"
              checked={config.useGradient}
              onChange={(e) => setConfig((prev) => ({ ...prev, useGradient: e.target.checked }))}
            />
            <span>{ui.gradientToggle}</span>
          </label>

          {config.useGradient && (
            <div className="stack">
              <label>
                {ui.gradientEndLabel}
                <div className="row" style={{ gap: 8 }}>
                  <input
                    type="color"
                    aria-label={ui.gradientEndLabel}
                    value={safeGradHex}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, gradientColor: e.target.value }))
                    }
                    style={{ width: 42, height: 36, padding: 2, flexShrink: 0 }}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={7}
                    value={config.gradientColor}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, gradientColor: e.target.value }))
                    }
                    style={{ minWidth: 0, flex: 1 }}
                  />
                </div>
              </label>

              <Range
                label={ui.gradientAngleLabel}
                min={ANGLE_MIN}
                max={ANGLE_MAX}
                step={5}
                unit="°"
                value={config.gradientAngle}
                onChange={(value) => setConfig((prev) => ({ ...prev, gradientAngle: value }))}
              />
            </div>
          )}
        </div>

        {!result.ok && <p role="alert">{ui[ERROR_UI_KEYS[result.error]]}</p>}
      </div>

      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.previewLabel}</span>
            {generated && (
              <span className="meta" dir="ltr">
                {generated.viewBox}
              </span>
            )}
          </div>

          <div
            style={{
              borderRadius: 12,
              overflow: 'hidden',
              border: '1px solid rgba(128, 128, 128, 0.25)',
              boxShadow: '0 10px 26px rgba(15, 23, 42, 0.14)',
              background: lowerSurface,
            }}
          >
            <div
              style={{
                background: heroSurface,
                color: heroText,
                padding: '22px 20px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 600,
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                    color: heroMuted,
                  }}
                >
                  {ui.previewEyebrow}
                </span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: heroBadgeBg,
                    color: heroText,
                  }}
                >
                  {ui.previewBadge}
                </span>
              </div>
              <div style={{ fontSize: 19, fontWeight: 700, lineHeight: 1.25 }}>
                {ui.previewHeading}
              </div>
              <div style={{ fontSize: 13, lineHeight: 1.45, color: heroMuted, maxWidth: 520 }}>
                {ui.previewSubcopy}
              </div>
            </div>

            {generated && (
              <div
                style={{
                  background: safeTopHex,
                  lineHeight: 0,
                  marginTop: -1,
                  marginBottom: -1,
                }}
              >
                <svg
                  role="img"
                  aria-label={ui.previewAriaLabel}
                  viewBox={generated.viewBox}
                  preserveAspectRatio="none"
                  style={{
                    display: 'block',
                    width: '100%',
                    height: `clamp(52px, 14vw, ${previewSvgHeight}px)`,
                  }}
                >
                  {config.useGradient && (
                    <defs>
                      <linearGradient
                        id="swg-preview-grad"
                        x1={generated.gradientCoords.x1}
                        y1={generated.gradientCoords.y1}
                        x2={generated.gradientCoords.x2}
                        y2={generated.gradientCoords.y2}
                      >
                        <stop offset="0%" stopColor={generated.bottomColor} />
                        <stop offset="100%" stopColor={generated.gradientColor} />
                      </linearGradient>
                    </defs>
                  )}
                  {generated.layers.map((layer) => (
                    <path
                      key={layer.index}
                      d={layer.d}
                      fill={config.useGradient ? 'url(#swg-preview-grad)' : generated.bottomColor}
                      fillOpacity={layer.opacity < 1 ? layer.opacity : undefined}
                    />
                  ))}
                </svg>
              </div>
            )}

            <div
              style={{
                background: lowerSurface,
                color: lowerText,
                padding: '14px 20px 22px',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 700 }}>{ui.previewSectionTitle}</div>
              <div style={{ fontSize: 12.5, lineHeight: 1.45, color: lowerMuted }}>
                {ui.previewSectionBody}
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: 8,
                  paddingTop: 4,
                }}
              >
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    style={{
                      height: 30,
                      borderRadius: 8,
                      background: lowerCardBg,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {generated && (
          <div className="panel">
            <div className="pair">
              <div className="stat">
                <span>{ui.statViewBox}</span>
                <strong dir="ltr">{`${generated.width} × ${generated.height}`}</strong>
              </div>
              <div className="stat">
                <span>{ui.statLayers}</span>
                <strong dir="ltr" style={{ fontSize: 'clamp(14px, 2.2vw, 17px)' }}>
                  {opacityRampText}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statSvgBytes}</span>
                <strong dir="ltr">
                  {`${formatNumber(lang, generated.svgBytes)} ${ui.unitBytes}`}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statCssBytes}</span>
                <strong dir="ltr">
                  {`${formatNumber(lang, generated.cssBytes)} ${ui.unitBytes}`}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statCommands}</span>
                <strong dir="ltr">{formatNumber(lang, generated.commandCount)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statFlipState}</span>
                <strong>{flipStateText}</strong>
              </div>
            </div>
          </div>
        )}

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.exportLabel}</span>
            <div className="actions" role="tablist" aria-label={ui.exportLabel}>
              {(
                [
                  { id: 'svg', label: ui.tabSvg },
                  { id: 'css', label: ui.tabCss },
                  { id: 'jsx', label: ui.tabJsx },
                ] as readonly { id: ExportTab; label: string }[]
              ).map((tab) => {
                const selected = exportTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className={selected ? 'btn primary' : 'btn'}
                    onClick={() => setExportTab(tab.id)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <pre
            className="output"
            dir="ltr"
            style={{
              margin: 0,
              maxHeight: 260,
              overflow: 'auto',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-all',
              fontSize: 12.5,
              lineHeight: 1.5,
            }}
          >
            <code dir="ltr">{activeOutput}</code>
          </pre>

          <div className="actions">
            <Copy common={common} text={activeOutput}>
              {activeCopyLabel}
            </Copy>
            <Download
              common={common}
              text={generated?.svg ?? ''}
              name={generated?.downloadName ?? 'wave-divider.svg'}
              type="image/svg+xml"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
