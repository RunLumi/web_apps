import { useMemo, useState } from 'react';
import {
  IconArrowsExchange,
  IconDownload,
  IconRefresh,
  IconRestore,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_CONFIG,
  OPACITY_MAX,
  OPACITY_MIN,
  PALETTE_PRESETS,
  PATTERN_IDS,
  PNG_SCALES,
  ROTATION_OPTIONS,
  SCALE_MAX,
  SCALE_MIN,
  STROKE_MAX,
  STROKE_MIN,
  computePngDimensions,
  generateHarmonyPalette,
  generateTilePattern,
  isLightColor,
  normalizeHexColor,
  swapPaletteColors,
  type ExportTab,
  type GeneratedPattern,
  type PalettePresetId,
  type PatternErrorCode,
  type PatternId,
  type PngScale,
  type TileConfig,
  type TileElement,
} from './patterns';

const PATTERN_UI_KEYS: Record<PatternId, string> = {
  'polka-dots': 'patPolkaDots',
  'isometric-cubes': 'patIsometricCubes',
  'hexagon-honeycomb': 'patHexagonHoneycomb',
  'herringbone-chevron': 'patHerringboneChevron',
  'seigaiha-waves': 'patSeigaihaWaves',
  'diamond-argyle': 'patDiamondArgyle',
  'bauhaus-arcs': 'patBauhausArcs',
  'graph-grid': 'patGraphGrid',
  'crosshatch-stripes': 'patCrosshatchStripes',
  'moroccan-cross': 'patMoroccanCross',
};

const PRESET_UI_KEYS: Record<PalettePresetId, string> = {
  blueprint: 'presetBlueprint',
  terracotta: 'presetTerracotta',
  'nordic-sage': 'presetNordicSage',
  'midnight-gold': 'presetMidnightGold',
  'paper-ink': 'presetPaperInk',
  'retro-pastel': 'presetRetroPastel',
};

const ERROR_UI_KEYS: Record<PatternErrorCode, string> = {
  INVALID_PATTERN: 'errInvalidPattern',
  INVALID_SCALE: 'errInvalidScale',
  INVALID_STROKE: 'errInvalidStroke',
  INVALID_ROTATION: 'errInvalidRotation',
  INVALID_OPACITY: 'errInvalidOpacity',
  INVALID_COLOR: 'errInvalidColor',
};

function renderElement(el: TileElement, index: number) {
  if (el.kind === 'circle') {
    return (
      <circle
        key={index}
        cx={el.cx}
        cy={el.cy}
        r={el.r}
        fill={el.fill}
        fillOpacity={el.fillOpacity}
        stroke={el.stroke}
        strokeWidth={el.strokeWidth}
        strokeOpacity={el.strokeOpacity}
      />
    );
  }
  if (el.kind === 'polygon') {
    return (
      <polygon
        key={index}
        points={el.points}
        fill={el.fill}
        fillOpacity={el.fillOpacity}
        stroke={el.stroke}
        strokeWidth={el.strokeWidth}
        strokeOpacity={el.strokeOpacity}
        strokeLinejoin={el.strokeLinejoin}
      />
    );
  }
  return (
    <path
      key={index}
      d={el.d}
      fill={el.fill}
      fillOpacity={el.fillOpacity}
      stroke={el.stroke}
      strokeWidth={el.strokeWidth}
      strokeOpacity={el.strokeOpacity}
      strokeLinecap={el.strokeLinecap}
      strokeLinejoin={el.strokeLinejoin}
      strokeDasharray={el.strokeDasharray}
    />
  );
}

function PatternThumb({
  pattern,
  foreground,
  accent,
  background,
}: {
  pattern: PatternId;
  foreground: string;
  accent: string;
  background: string;
}) {
  const thumbResult = useMemo(
    () =>
      generateTilePattern({
        pattern,
        scale: 32,
        strokeWidth: 1.5,
        rotation: 0,
        foreground,
        accent,
        background,
        opacity: 1,
      }),
    [pattern, foreground, accent, background],
  );

  if (!thumbResult.ok) return null;
  const g = thumbResult.value;
  return (
    <svg
      viewBox={`0 0 ${g.tileWidth} ${g.tileHeight}`}
      width="32"
      height="24"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{
        flexShrink: 0,
        borderRadius: 4,
        border: '1px solid rgba(128, 128, 128, 0.35)',
        display: 'block',
      }}
    >
      <rect width={g.tileWidth} height={g.tileHeight} fill={g.background} />
      {g.elements.map(renderElement)}
    </svg>
  );
}

function formatDimension(lang: AppProps['lang'], w: number, h: number, unit: string): string {
  const fw = formatNumber(lang, w);
  const fh = formatNumber(lang, h);
  return `${fw} × ${fh} ${unit}`;
}

async function downloadSeamlessPng(generated: GeneratedPattern, scaleFactor: PngScale): Promise<void> {
  const dims = computePngDimensions(generated.outputWidth, generated.outputHeight, scaleFactor);
  const svgBlob = new Blob([generated.standaloneSvg], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('PNG_IMAGE_LOAD_FAILED'));
      image.src = blobUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = dims.width;
    canvas.height = dims.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('PNG_CONTEXT_FAILED');

    ctx.fillStyle = generated.background;
    ctx.fillRect(0, 0, dims.width, dims.height);
    ctx.drawImage(img, 0, 0, dims.width, dims.height);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('PNG_BLOB_FAILED'));
      }, 'image/png');
    });

    const pngUrl = URL.createObjectURL(pngBlob);
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `${generated.downloadPngBaseName}-${scaleFactor}x.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(pngUrl), 30000);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [config, setConfig] = useState<TileConfig>(() => ({ ...DEFAULT_CONFIG }));
  const [harmonyStep, setHarmonyStep] = useState<number>(1);
  const [exportTab, setExportTab] = useState<ExportTab>('css');
  const [pngScale, setPngScale] = useState<PngScale>(2);
  const [pngError, setPngError] = useState<boolean>(false);

  const result = useMemo(() => generateTilePattern(config), [config]);
  const generated = result.ok ? result.value : null;

  const safeFg = normalizeHexColor(config.foreground) ?? DEFAULT_CONFIG.foreground;
  const safeAccent = normalizeHexColor(config.accent) ?? DEFAULT_CONFIG.accent;
  const safeBg = normalizeHexColor(config.background) ?? DEFAULT_CONFIG.background;

  const handleReset = () => {
    setConfig({ ...DEFAULT_CONFIG });
    setHarmonyStep(1);
    setPngError(false);
  };

  const handleSwapColors = () => {
    setConfig((prev) => swapPaletteColors(prev));
    setPngError(false);
  };

  const handleRandomizeHarmony = () => {
    const palette = generateHarmonyPalette(harmonyStep);
    setHarmonyStep((prev) => prev + 1);
    setConfig((prev) => ({
      ...prev,
      foreground: palette.foreground,
      accent: palette.accent,
      background: palette.background,
    }));
    setPngError(false);
  };

  const handleApplyPreset = (presetId: PalettePresetId) => {
    const found = PALETTE_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setConfig((prev) => ({
      ...prev,
      foreground: found.foreground,
      accent: found.accent,
      background: found.background,
    }));
    setPngError(false);
  };

  const handleDownloadPng = async () => {
    if (!generated) return;
    setPngError(false);
    try {
      await downloadSeamlessPng(generated, pngScale);
    } catch {
      setPngError(true);
    }
  };

  const activeOutput = generated
    ? exportTab === 'css'
      ? generated.cssSnippet
      : generated.standaloneSvg
    : '';
  const activeCopyLabel = exportTab === 'css' ? ui.copyCssBtn : ui.copySvgBtn;

  const pngDims = generated
    ? computePngDimensions(generated.outputWidth, generated.outputHeight, pngScale)
    : null;

  const matIsLight = generated ? !isLightColor(generated.background) : true;
  const seamStroke = matIsLight ? 'rgba(15, 23, 42, 0.55)' : 'rgba(248, 250, 252, 0.65)';
  const matBg = matIsLight ? '#e2e8f0' : '#0f172a';
  const matBorder = matIsLight ? 'rgba(15, 23, 42, 0.2)' : 'rgba(248, 250, 252, 0.22)';

  const blueprintPad = generated ? Math.max(12, Math.round(Math.max(generated.tileWidth, generated.tileHeight) * 0.22)) : 16;
  const bpW = generated ? generated.tileWidth + blueprintPad * 2 : 100;
  const bpH = generated ? generated.tileHeight + blueprintPad * 2 : 100;

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.patternsLabel}</span>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={16} aria-hidden />
              {ui.resetBtn}
            </button>
          </div>

          <div className="pair" role="group" aria-label={ui.patternsLabel}>
            {PATTERN_IDS.map((pattern) => {
              const active = config.pattern === pattern;
              return (
                <button
                  key={pattern}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => setConfig((prev) => ({ ...prev, pattern }))}
                  style={{
                    justifyContent: 'flex-start',
                    gap: 8,
                    paddingInline: 10,
                    minWidth: 0,
                  }}
                >
                  <PatternThumb
                    pattern={pattern}
                    foreground={safeFg}
                    accent={safeAccent}
                    background={safeBg}
                  />
                  <span
                    style={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      fontSize: 13,
                    }}
                  >
                    {ui[PATTERN_UI_KEYS[pattern]]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="panel stack">
          <span className="meta">{ui.parametersLabel}</span>

          <Range
            label={ui.scaleLabel}
            min={SCALE_MIN}
            max={SCALE_MAX}
            step={2}
            unit={ui.unitPx}
            value={config.scale}
            onChange={(value) => setConfig((prev) => ({ ...prev, scale: value }))}
          />

          <Range
            label={ui.strokeLabel}
            min={STROKE_MIN}
            max={STROKE_MAX}
            step={0.5}
            unit={ui.unitPx}
            value={config.strokeWidth}
            onChange={(value) => setConfig((prev) => ({ ...prev, strokeWidth: value }))}
          />

          <Range
            label={ui.opacityLabel}
            min={OPACITY_MIN}
            max={OPACITY_MAX}
            step={0.05}
            value={config.opacity}
            onChange={(value) => setConfig((prev) => ({ ...prev, opacity: value }))}
          />

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.rotationLabel}</span>
            <div className="actions" role="group" aria-label={ui.rotationLabel}>
              {ROTATION_OPTIONS.map((angle) => {
                const active = config.rotation === angle;
                return (
                  <button
                    key={angle}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => setConfig((prev) => ({ ...prev, rotation: angle }))}
                    style={{ padding: '6px 12px' }}
                  >
                    <span dir="ltr">{`${angle}°`}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.colorsLabel}</span>
            <div className="actions">
              <button type="button" className="btn" onClick={handleSwapColors}>
                <IconArrowsExchange size={16} aria-hidden />
                {ui.swapColorsBtn}
              </button>
              <button type="button" className="btn" onClick={handleRandomizeHarmony}>
                <IconRefresh size={16} aria-hidden />
                {ui.randomizeBtn}
              </button>
            </div>
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.presetsLabel}</span>
            <div className="pair" role="group" aria-label={ui.presetsLabel}>
              {PALETTE_PRESETS.map((preset) => {
                const active =
                  safeBg === preset.background &&
                  safeFg === preset.foreground &&
                  safeAccent === preset.accent;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => handleApplyPreset(preset.id)}
                    style={{ justifyContent: 'flex-start', gap: 8, paddingInline: 10 }}
                  >
                    <span
                      aria-hidden="true"
                      style={{ display: 'inline-flex', gap: 2, flexShrink: 0 }}
                    >
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: '50%',
                          background: preset.background,
                          border: '1px solid rgba(128,128,128,0.45)',
                        }}
                      />
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: '50%',
                          background: preset.foreground,
                          border: '1px solid rgba(128,128,128,0.45)',
                        }}
                      />
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: '50%',
                          background: preset.accent,
                          border: '1px solid rgba(128,128,128,0.45)',
                        }}
                      />
                    </span>
                    <span
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        fontSize: 13,
                      }}
                    >
                      {ui[PRESET_UI_KEYS[preset.id]]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="stack" style={{ gap: 10 }}>
            <label>
              {ui.foregroundLabel}
              <div className="row" style={{ gap: 8 }}>
                <input
                  type="color"
                  aria-label={ui.foregroundLabel}
                  value={safeFg}
                  onChange={(e) => setConfig((prev) => ({ ...prev, foreground: e.target.value }))}
                  style={{ width: 42, height: 36, padding: 2, flexShrink: 0 }}
                />
                <input
                  type="text"
                  dir="ltr"
                  maxLength={7}
                  value={config.foreground}
                  onChange={(e) => setConfig((prev) => ({ ...prev, foreground: e.target.value }))}
                  style={{ minWidth: 0, flex: 1 }}
                />
              </div>
            </label>

            <label>
              {ui.accentLabel}
              <div className="row" style={{ gap: 8 }}>
                <input
                  type="color"
                  aria-label={ui.accentLabel}
                  value={safeAccent}
                  onChange={(e) => setConfig((prev) => ({ ...prev, accent: e.target.value }))}
                  style={{ width: 42, height: 36, padding: 2, flexShrink: 0 }}
                />
                <input
                  type="text"
                  dir="ltr"
                  maxLength={7}
                  value={config.accent}
                  onChange={(e) => setConfig((prev) => ({ ...prev, accent: e.target.value }))}
                  style={{ minWidth: 0, flex: 1 }}
                />
              </div>
            </label>

            <label>
              {ui.backgroundLabel}
              <div className="row" style={{ gap: 8 }}>
                <input
                  type="color"
                  aria-label={ui.backgroundLabel}
                  value={safeBg}
                  onChange={(e) => setConfig((prev) => ({ ...prev, background: e.target.value }))}
                  style={{ width: 42, height: 36, padding: 2, flexShrink: 0 }}
                />
                <input
                  type="text"
                  dir="ltr"
                  maxLength={7}
                  value={config.background}
                  onChange={(e) => setConfig((prev) => ({ ...prev, background: e.target.value }))}
                  style={{ minWidth: 0, flex: 1 }}
                />
              </div>
            </label>
          </div>
        </div>

        {!result.ok && <p role="alert">{ui[ERROR_UI_KEYS[result.error]]}</p>}
      </div>

      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.previewWallLabel}</span>
            {generated && (
              <span className="meta" dir="ltr">
                {`${formatNumber(lang, generated.rotation)}°`}
              </span>
            )}
          </div>

          <div
            style={{
              position: 'relative',
              height: 230,
              borderRadius: 12,
              overflow: 'hidden',
              border: '1px solid rgba(128, 128, 128, 0.28)',
              backgroundColor: generated?.background ?? safeBg,
              ...(generated && !generated.usesPatternTransform
                ? {
                    backgroundImage: generated.cssDataUri,
                    backgroundRepeat: 'repeat',
                    backgroundSize: `${generated.outputWidth}px ${generated.outputHeight}px`,
                  }
                : {}),
            }}
          >
            {generated && generated.usesPatternTransform && (
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  width: '260%',
                  height: '260%',
                  left: '-80%',
                  top: '-80%',
                  backgroundColor: generated.background,
                  backgroundImage: generated.tileDataUri,
                  backgroundRepeat: 'repeat',
                  backgroundSize: `${generated.tileWidth}px ${generated.tileHeight}px`,
                  transform: `rotate(${generated.rotation}deg)`,
                  transformOrigin: 'center center',
                }}
              />
            )}
          </div>
          <span className="meta" style={{ fontSize: 12.5 }}>
            {ui.previewWallHint}
          </span>
        </div>

        {generated && (
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <span className="meta">{ui.blueprintLabel}</span>
              <span className="meta" dir="ltr">
                {formatDimension(lang, generated.tileWidth, generated.tileHeight, ui.unitPx)}
              </span>
            </div>

            <div
              style={{
                borderRadius: 10,
                background: matBg,
                border: `1px solid ${matBorder}`,
                padding: 12,
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <svg
                role="img"
                aria-label={ui.blueprintAriaLabel}
                viewBox={`${-blueprintPad} ${-blueprintPad} ${bpW} ${bpH}`}
                style={{
                  width: '100%',
                  maxWidth: 260,
                  height: 180,
                  display: 'block',
                }}
              >
                <defs>
                  <clipPath id="stpm-unit-clip">
                    <rect x={0} y={0} width={generated.tileWidth} height={generated.tileHeight} />
                  </clipPath>
                </defs>
                <rect
                  x={0}
                  y={0}
                  width={generated.tileWidth}
                  height={generated.tileHeight}
                  fill={generated.background}
                />
                <g clipPath="url(#stpm-unit-clip)">{generated.elements.map(renderElement)}</g>
                <rect
                  x={0}
                  y={0}
                  width={generated.tileWidth}
                  height={generated.tileHeight}
                  fill="none"
                  stroke={seamStroke}
                  strokeWidth={Math.max(0.8, blueprintPad * 0.06)}
                  strokeDasharray={`${Math.max(2, blueprintPad * 0.22)} ${Math.max(2, blueprintPad * 0.16)}`}
                />
                {[
                  [0, 0],
                  [generated.tileWidth, 0],
                  [0, generated.tileHeight],
                  [generated.tileWidth, generated.tileHeight],
                ].map(([cx, cy], idx) => (
                  <circle
                    key={idx}
                    cx={cx}
                    cy={cy}
                    r={Math.max(1.6, blueprintPad * 0.12)}
                    fill={seamStroke}
                  />
                ))}
              </svg>
            </div>

            <span className="meta" style={{ fontSize: 12.5 }}>
              {generated.rotation !== 0 ? ui.blueprintRotationNote : ui.blueprintSeamNote}
            </span>
          </div>
        )}

        {generated && (
          <div className="panel">
            <div className="pair">
              <div className="stat">
                <span>{ui.statTileSize}</span>
                <strong dir="ltr">
                  {formatDimension(lang, generated.tileWidth, generated.tileHeight, ui.unitPx)}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statViewBox}</span>
                <strong dir="ltr" style={{ fontSize: 'clamp(13px, 2vw, 16px)' }}>
                  {generated.viewBox}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statElements}</span>
                <strong dir="ltr">{formatNumber(lang, generated.elements.length)}</strong>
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
                <span>{ui.statPngSize}</span>
                <strong dir="ltr">
                  {pngDims ? formatDimension(lang, pngDims.width, pngDims.height, ui.unitPx) : '—'}
                </strong>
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
                  { id: 'css', label: ui.tabCss },
                  { id: 'svg', label: ui.tabSvg },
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
              maxHeight: 220,
              overflow: 'auto',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-all',
              fontSize: 12.5,
              lineHeight: 1.5,
            }}
          >
            <code dir="ltr">{activeOutput}</code>
          </pre>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <Copy common={common} text={activeOutput}>
              {activeCopyLabel}
            </Copy>
            <Download
              common={common}
              text={generated?.standaloneSvg ?? ''}
              name={generated?.downloadSvgName ?? 'tile-pattern.svg'}
              type="image/svg+xml"
            />
          </div>

          <div className="row" style={{ flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
            <span className="meta">{ui.pngScaleLabel}</span>
            <div className="actions" role="group" aria-label={ui.pngScaleLabel}>
              {PNG_SCALES.map((scaleFactor) => {
                const active = pngScale === scaleFactor;
                return (
                  <button
                    key={scaleFactor}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => setPngScale(scaleFactor)}
                    style={{ padding: '5px 10px', fontSize: 13 }}
                  >
                    <span dir="ltr">{`${scaleFactor}×`}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="btn primary"
              disabled={!generated}
              onClick={handleDownloadPng}
            >
              <IconDownload size={18} aria-hidden />
              {ui.downloadPngBtn}
            </button>
          </div>

          {pngError && <p role="alert">{ui.errPngExport}</p>}
        </div>
      </div>
    </div>
  );
}
