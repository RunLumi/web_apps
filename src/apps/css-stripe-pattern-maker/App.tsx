import { useMemo, useState, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCheck,
  IconCode,
  IconContrast,
  IconDownload,
  IconEye,
  IconInfoCircle,
  IconLayoutGrid,
  IconPalette,
  IconPhoto,
  IconRefresh,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  CURATED_PALETTES,
  PATTERN_IDS,
  QUICK_ANGLES,
  createDefaultConfig,
  generatePatternOutput,
  invertPatternColors,
  isValidClassName,
  isValidHexColor,
  normalizeHex6,
  swapPatternColors,
  validateConfig,
  type ExportTab,
  type OverlayInkMode,
  type PaletteId,
  type PatternConfig,
  type PatternId,
  type PatternPalette,
  type PreviewMode,
  type WcagGrade,
} from './pattern';

const PATTERN_LABEL_KEYS: Record<PatternId, string> = {
  'diagonal-stripes': 'patternDiagonalStripes',
  'orthogonal-stripes': 'patternOrthogonalStripes',
  'barber-double-stripe': 'patternBarberDoubleStripe',
  'cross-hatch': 'patternCrossHatch',
  'blueprint-grid': 'patternBlueprintGrid',
  'dot-matrix': 'patternDotMatrix',
  'polka-dots': 'patternPolkaDots',
  checkerboard: 'patternCheckerboard',
  'zigzag-chevron': 'patternZigzagChevron',
  'diamond-argyle': 'patternDiamondArgyle',
  'isometric-cubes': 'patternIsometricCubes',
  'paper-linen': 'patternPaperLinen',
};

const PALETTE_LABEL_KEYS: Record<PaletteId, string> = {
  blueprint: 'paletteBlueprint',
  'kraft-paper': 'paletteKraftPaper',
  matcha: 'paletteMatcha',
  'caution-tape': 'paletteCautionTape',
  'minimal-gray': 'paletteMinimalGray',
  terracotta: 'paletteTerracotta',
  midnight: 'paletteMidnight',
  'nordic-linen': 'paletteNordicLinen',
  'mint-grid': 'paletteMintGrid',
  'editorial-cream': 'paletteEditorialCream',
};

const EXPORT_TABS: readonly { id: ExportTab; key: string }[] = [
  { id: 'css', key: 'tabCss' },
  { id: 'svg-data-uri', key: 'tabSvgDataUri' },
  { id: 'svg', key: 'tabSvg' },
  { id: 'tailwind', key: 'tabTailwind' },
];

const PREVIEW_MODES: readonly { id: PreviewMode; key: string }[] = [
  { id: 'surface', key: 'previewModeSurface' },
  { id: 'card', key: 'previewModeCard' },
  { id: 'overlay', key: 'previewModeOverlay' },
];

const INK_MODES: readonly { id: OverlayInkMode; key: string }[] = [
  { id: 'auto', key: 'overlayInkAuto' },
  { id: 'dark', key: 'overlayInkDark' },
  { id: 'light', key: 'overlayInkLight' },
];

function badgeStyle(tone: 'ok' | 'warn' | 'fail' | 'neutral'): CSSProperties {
  if (tone === 'ok') {
    return {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      paddingBlock: 3,
      paddingInline: 9,
      borderRadius: 999,
      fontSize: 12,
      fontWeight: 600,
      background: 'rgba(16, 185, 129, 0.14)',
      color: '#047857',
      border: '1px solid rgba(16, 185, 129, 0.4)',
      whiteSpace: 'nowrap',
    };
  }
  if (tone === 'warn') {
    return {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      paddingBlock: 3,
      paddingInline: 9,
      borderRadius: 999,
      fontSize: 12,
      fontWeight: 600,
      background: 'rgba(245, 158, 11, 0.16)',
      color: '#92400e',
      border: '1px solid rgba(245, 158, 11, 0.45)',
      whiteSpace: 'nowrap',
    };
  }
  if (tone === 'fail') {
    return {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      paddingBlock: 3,
      paddingInline: 9,
      borderRadius: 999,
      fontSize: 12,
      fontWeight: 600,
      background: 'rgba(239, 68, 68, 0.14)',
      color: '#b91c1c',
      border: '1px solid rgba(239, 68, 68, 0.4)',
      whiteSpace: 'nowrap',
    };
  }
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    paddingBlock: 3,
    paddingInline: 9,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 600,
    background: 'rgba(100, 116, 139, 0.14)',
    color: 'inherit',
    border: '1px solid rgba(100, 116, 139, 0.35)',
    whiteSpace: 'nowrap',
  };
}

function gradeTone(grade: WcagGrade): 'ok' | 'warn' | 'fail' {
  if (grade === 'AAA' || grade === 'AA') return 'ok';
  if (grade === 'AA Large') return 'warn';
  return 'fail';
}

function formatBytes(lang: AppProps['lang'], bytes: number, unit: string): string {
  return `${formatNumber(lang, bytes, { maximumFractionDigits: 0 })} ${unit}`;
}

function formatGzip(lang: AppProps['lang'], bytes: number, prefix: string, unit: string): string {
  return `${prefix} ~${formatBytes(lang, bytes, unit)}`;
}

function formatRatio(lang: AppProps['lang'], ratio: number): string {
  return `${formatNumber(lang, ratio, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}:1`;
}

function PatternSwatch({
  config,
  patternId,
}: {
  config: PatternConfig;
  patternId: PatternId;
}) {
  const mini = useMemo(
    () =>
      generatePatternOutput({
        ...config,
        patternId,
        tileSize: Math.min(20, Math.max(12, Math.round(config.tileSize * 0.65))),
        strokeWidth: Math.min(6, Math.max(2, Math.round(config.strokeWidth * 0.6))),
      }).previewStyle,
    [config, patternId],
  );
  return (
    <span
      aria-hidden
      style={{
        display: 'inline-block',
        width: 24,
        height: 18,
        borderRadius: 4,
        border: '1px solid rgba(15, 23, 42, 0.2)',
        flexShrink: 0,
        ...mini,
      }}
    />
  );
}

function SingleTileDiagram({
  svgDataUri,
  tileWidth,
  tileHeight,
  angle,
  pxUnit,
  degUnit,
  unitLabel,
  alt,
}: {
  svgDataUri: string;
  tileWidth: number;
  tileHeight: number;
  angle: number;
  pxUnit: string;
  degUnit: string;
  unitLabel: string;
  alt: string;
}) {
  const maxBox = 96;
  const aspect = tileWidth / Math.max(1, tileHeight);
  const drawW = aspect >= 1 ? maxBox : Math.round(maxBox * aspect);
  const drawH = aspect >= 1 ? Math.round(maxBox / aspect) : maxBox;
  const originX = 110 - drawW / 2;
  const originY = 78 - drawH / 2;
  const numStyle: CSSProperties = { fontVariantNumeric: 'tabular-nums' };

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: 260,
        aspectRatio: '220 / 156',
        borderRadius: 10,
        border: '1px solid rgba(100, 116, 139, 0.28)',
        background: 'rgba(148, 163, 184, 0.08)',
        overflow: 'hidden',
      }}
    >
      <img
        src={svgDataUri}
        alt=""
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: `${(originX / 220) * 100}%`,
          top: `${(originY / 156) * 100}%`,
          width: `${(drawW / 220) * 100}%`,
          height: `${(drawH / 156) * 100}%`,
          borderRadius: 2,
          objectFit: 'fill',
          pointerEvents: 'none',
        }}
      />
      <svg
        viewBox="0 0 220 156"
        role="img"
        aria-label={alt}
        style={{
          position: 'relative',
          display: 'block',
          width: '100%',
          height: '100%',
        }}
      >

      <rect
        x={originX - 4}
        y={originY - 4}
        width={drawW + 8}
        height={drawH + 8}
        rx={4}
        fill="none"
        stroke="rgba(100, 116, 139, 0.45)"
        strokeWidth={1}
        strokeDasharray="4 3"
      />

      <rect
        x={originX}
        y={originY}
        width={drawW}
        height={drawH}
        fill="none"
        stroke="#0f766e"
        strokeWidth={1.5}
      />

      <line
        x1={originX}
        y1={originY - 12}
        x2={originX + drawW}
        y2={originY - 12}
        stroke="currentColor"
        strokeOpacity={0.45}
        strokeWidth={1}
      />
      <line
        x1={originX}
        y1={originY - 16}
        x2={originX}
        y2={originY - 8}
        stroke="currentColor"
        strokeOpacity={0.45}
        strokeWidth={1}
      />
      <line
        x1={originX + drawW}
        y1={originY - 16}
        x2={originX + drawW}
        y2={originY - 8}
        stroke="currentColor"
        strokeOpacity={0.45}
        strokeWidth={1}
      />
      <text
        x={110}
        y={originY - 16}
        textAnchor="middle"
        fontSize={10}
        fontWeight={600}
        fill="currentColor"
        style={numStyle}
      >
        {`${tileWidth}${pxUnit}`}
      </text>

      <line
        x1={originX - 12}
        y1={originY}
        x2={originX - 12}
        y2={originY + drawH}
        stroke="currentColor"
        strokeOpacity={0.45}
        strokeWidth={1}
      />
      <line
        x1={originX - 16}
        y1={originY}
        x2={originX - 8}
        y2={originY}
        stroke="currentColor"
        strokeOpacity={0.45}
        strokeWidth={1}
      />
      <line
        x1={originX - 16}
        y1={originY + drawH}
        x2={originX - 8}
        y2={originY + drawH}
        stroke="currentColor"
        strokeOpacity={0.45}
        strokeWidth={1}
      />
      <text
        x={originX - 18}
        y={78}
        textAnchor="end"
        dominantBaseline="middle"
        fontSize={10}
        fontWeight={600}
        fill="currentColor"
        style={numStyle}
      >
        {`${tileHeight}${pxUnit}`}
      </text>

      <text
        x={110}
        y={originY + drawH + 22}
        textAnchor="middle"
        fontSize={10}
        fill="currentColor"
        fillOpacity={0.78}
        style={numStyle}
      >
        {`${unitLabel}: ${tileWidth}×${tileHeight}${pxUnit} · ${angle}${degUnit}`}
      </text>
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const [config, setConfig] = useState<PatternConfig>(() => createDefaultConfig());
  const [classInput, setClassInput] = useState<string>(config.className);
  const [primaryInput, setPrimaryInput] = useState<string>(config.primaryColor);
  const [secondaryInput, setSecondaryInput] = useState<string>(config.secondaryColor);
  const [baseInput, setBaseInput] = useState<string>(config.baseColor);
  const [exportTab, setExportTab] = useState<ExportTab>('css');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('surface');
  const [showTileBoundary, setShowTileBoundary] = useState<boolean>(true);
  const [overlayInkMode, setOverlayInkMode] = useState<OverlayInkMode>('auto');
  const [pngError, setPngError] = useState<boolean>(false);

  const output = useMemo(() => generatePatternOutput(config), [config]);
  const errors = useMemo(() => validateConfig(config), [config]);

  const classValid = isValidClassName(classInput);
  const primaryValid = isValidHexColor(primaryInput);
  const secondaryValid = isValidHexColor(secondaryInput);
  const baseValid = isValidHexColor(baseInput);

  const activeCode =
    exportTab === 'css'
      ? output.css
      : exportTab === 'svg-data-uri'
        ? output.svgDataUriCss
        : exportTab === 'svg'
          ? output.svg
          : output.tailwind;

  const downloadName =
    exportTab === 'svg' ? `${output.safeClassName}.svg` : `${output.safeClassName}.css`;
  const downloadMime = exportTab === 'svg' ? 'image/svg+xml' : 'text/css';

  const overlayInkColor =
    overlayInkMode === 'dark'
      ? output.contrast.darkInkHex
      : overlayInkMode === 'light'
        ? output.contrast.lightInkHex
        : output.contrast.bestInkHex;
  const overlayRatio =
    overlayInkMode === 'dark'
      ? output.contrast.darkRatio
      : overlayInkMode === 'light'
        ? output.contrast.lightRatio
        : output.contrast.bestRatio;
  const overlayGrade =
    overlayInkMode === 'dark'
      ? output.contrast.darkGrade
      : overlayInkMode === 'light'
        ? output.contrast.lightGrade
        : output.contrast.grade;

  function updateConfig(patch: Partial<PatternConfig>) {
    setPngError(false);
    setConfig((prev) => ({ ...prev, ...patch }));
  }

  function applyPalette(palette: PatternPalette) {
    setPngError(false);
    setPrimaryInput(palette.primaryColor);
    setSecondaryInput(palette.secondaryColor);
    setBaseInput(palette.baseColor);
    setConfig((prev) => ({
      ...prev,
      primaryColor: palette.primaryColor,
      secondaryColor: palette.secondaryColor,
      baseColor: palette.baseColor,
    }));
  }

  function handleHexInput(
    field: 'primaryColor' | 'secondaryColor' | 'baseColor',
    raw: string,
    setText: (v: string) => void,
  ) {
    setText(raw);
    if (isValidHexColor(raw)) {
      updateConfig({ [field]: normalizeHex6(raw, config[field]) });
    }
  }

  function handleSwapColors() {
    const next = swapPatternColors(config);
    setPrimaryInput(next.primaryColor);
    setSecondaryInput(next.secondaryColor);
    setConfig(next);
    setPngError(false);
  }

  function handleInvertColors() {
    const next = invertPatternColors(config);
    setPrimaryInput(next.primaryColor);
    setSecondaryInput(next.secondaryColor);
    setBaseInput(next.baseColor);
    setConfig(next);
    setPngError(false);
  }

  function handleReset() {
    const fresh = createDefaultConfig();
    setConfig(fresh);
    setClassInput(fresh.className);
    setPrimaryInput(fresh.primaryColor);
    setSecondaryInput(fresh.secondaryColor);
    setBaseInput(fresh.baseColor);
    setExportTab('css');
    setPreviewMode('surface');
    setShowTileBoundary(true);
    setOverlayInkMode('auto');
    setPngError(false);
  }

  function handleDownloadPng() {
    setPngError(false);
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setPngError(true);
      return;
    }

    const img = new Image();
    img.onload = () => {
      try {
        ctx.fillStyle = normalizeHex6(config.baseColor, '#f0fdfa');
        ctx.fillRect(0, 0, size, size);
        const pattern = ctx.createPattern(img, 'repeat');
        if (!pattern) {
          setPngError(true);
          return;
        }
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, size, size);
        canvas.toBlob((blob) => {
          if (!blob) {
            setPngError(true);
            return;
          }
          const objectUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = objectUrl;
          a.download = `${output.safeClassName}-512x512.png`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
        }, 'image/png');
      } catch {
        setPngError(true);
      }
    };
    img.onerror = () => setPngError(true);
    img.src = output.svgDataUri;
  }

  const stageStyle: CSSProperties = {
    position: 'relative',
    minHeight: 280,
    borderRadius: 12,
    border: '1px solid rgba(100, 116, 139, 0.35)',
    overflow: 'hidden',
    display: 'grid',
    placeItems: 'center',
    padding: 20,
    ...output.previewStyle,
  };

  return (
    <div className="split" dir={dir}>
      {/* Controls Column */}
      <div className="stack">
        {/* Pattern Presets */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconLayoutGrid size={18} aria-hidden />
              {ui.galleryGroup}
            </strong>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetAll}
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
              gap: 8,
            }}
          >
            {PATTERN_IDS.map((id) => {
              const active = config.patternId === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={`btn${active ? ' primary' : ''}`}
                  aria-pressed={active}
                  style={{ justifyContent: 'flex-start', gap: 8, paddingInline: 10 }}
                  onClick={() => updateConfig({ patternId: id })}
                >
                  <PatternSwatch config={config} patternId={id} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {ui[PATTERN_LABEL_KEYS[id]]}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Geometry & Rhythm */}
        <section className="panel stack">
          <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
            <IconAdjustments size={18} aria-hidden />
            {ui.geometryGroup}
          </strong>

          <Range
            label={ui.angleLabel}
            value={config.angle}
            min={BOUNDS.angleMin}
            max={BOUNDS.angleMax}
            step={1}
            unit={ui.degUnit}
            onChange={(value) => updateConfig({ angle: value })}
          />

          <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="meta">{ui.quickAnglesLabel}</span>
            {QUICK_ANGLES.map((deg) => (
              <button
                key={deg}
                type="button"
                className={`btn${config.angle === deg ? ' primary' : ''}`}
                aria-pressed={config.angle === deg}
                style={{ paddingBlock: 4, paddingInline: 10, fontSize: 13 }}
                onClick={() => updateConfig({ angle: deg })}
              >
                {`${deg}${ui.degUnit}`}
              </button>
            ))}
          </div>

          <Range
            label={ui.strokeWidthLabel}
            value={config.strokeWidth}
            min={BOUNDS.strokeMin}
            max={BOUNDS.strokeMax}
            step={1}
            unit={ui.pxUnit}
            onChange={(value) => updateConfig({ strokeWidth: value })}
          />

          <Range
            label={ui.tileSizeLabel}
            value={config.tileSize}
            min={BOUNDS.tileMin}
            max={BOUNDS.tileMax}
            step={2}
            unit={ui.pxUnit}
            onChange={(value) => updateConfig({ tileSize: value })}
          />

          <Range
            label={ui.opacityLabel}
            value={config.opacity}
            min={BOUNDS.opacityMin}
            max={BOUNDS.opacityMax}
            step={5}
            unit={ui.percentUnit}
            onChange={(value) => updateConfig({ opacity: value })}
          />

          <label className="stack" style={{ gap: 4 }}>
            <span className="meta">{ui.classNameLabel}</span>
            <input
              type="text"
              dir="ltr"
              value={classInput}
              placeholder={ui.classNamePlaceholder}
              aria-invalid={!classValid}
              onChange={(e) => {
                const raw = e.target.value;
                setClassInput(raw);
                if (isValidClassName(raw)) updateConfig({ className: raw.trim() });
              }}
            />
          </label>
          {(!classValid || errors.className) && (
            <p role="alert" className="meta" style={{ color: '#b91c1c', margin: 0 }}>
              {ui.errorClassName}
            </p>
          )}
          {errors.angle && (
            <p role="alert" className="meta" style={{ color: '#b91c1c', margin: 0 }}>
              {ui.errorAngle}
            </p>
          )}
          {errors.strokeWidth && (
            <p role="alert" className="meta" style={{ color: '#b91c1c', margin: 0 }}>
              {ui.errorStrokeWidth}
            </p>
          )}
          {errors.tileSize && (
            <p role="alert" className="meta" style={{ color: '#b91c1c', margin: 0 }}>
              {ui.errorTileSize}
            </p>
          )}
          {errors.opacity && (
            <p role="alert" className="meta" style={{ color: '#b91c1c', margin: 0 }}>
              {ui.errorOpacity}
            </p>
          )}
        </section>

        {/* Colors & Curated Palettes */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconPalette size={18} aria-hidden />
              {ui.colorsGroup}
            </strong>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className="btn" onClick={handleSwapColors}>
                <IconArrowsExchange size={16} aria-hidden />
                {ui.swapColorsButton}
              </button>
              <button type="button" className="btn" onClick={handleInvertColors}>
                <IconContrast size={16} aria-hidden />
                {ui.invertColorsButton}
              </button>
            </div>
          </div>

          <div className="stack" style={{ gap: 8 }}>
            <span className="meta">{ui.palettesLabel}</span>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))',
                gap: 6,
              }}
            >
              {CURATED_PALETTES.map((palette) => {
                const active =
                  normalizeHex6(config.primaryColor) === palette.primaryColor &&
                  normalizeHex6(config.secondaryColor) === palette.secondaryColor &&
                  normalizeHex6(config.baseColor) === palette.baseColor;
                return (
                  <button
                    key={palette.id}
                    type="button"
                    className={`btn${active ? ' primary' : ''}`}
                    aria-pressed={active}
                    style={{ justifyContent: 'flex-start', gap: 8, paddingInline: 9, fontSize: 13 }}
                    onClick={() => applyPalette(palette)}
                  >
                    <span
                      aria-hidden
                      style={{
                        display: 'inline-flex',
                        width: 24,
                        height: 14,
                        borderRadius: 4,
                        overflow: 'hidden',
                        border: '1px solid rgba(15, 23, 42, 0.25)',
                        flexShrink: 0,
                      }}
                    >
                      <span style={{ flex: 1, background: palette.primaryColor }} />
                      <span style={{ flex: 1, background: palette.secondaryColor }} />
                      <span style={{ flex: 1, background: palette.baseColor }} />
                    </span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {ui[PALETTE_LABEL_KEYS[palette.id]]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pair" style={{ flexWrap: 'wrap' }}>
            <label className="stack" style={{ gap: 4, minWidth: 110, flex: 1 }}>
              <span className="meta">{ui.primaryColorLabel}</span>
              <div className="row" style={{ gap: 6, alignItems: 'center' }}>
                <input
                  type="color"
                  aria-label={ui.primaryColorLabel}
                  value={normalizeHex6(config.primaryColor, '#0f766e')}
                  onChange={(e) => {
                    setPrimaryInput(e.target.value);
                    updateConfig({ primaryColor: e.target.value });
                  }}
                />
                <input
                  type="text"
                  dir="ltr"
                  value={primaryInput}
                  aria-invalid={!primaryValid}
                  style={{ minWidth: 0, flex: 1 }}
                  onChange={(e) => handleHexInput('primaryColor', e.target.value, setPrimaryInput)}
                />
              </div>
            </label>

            <label className="stack" style={{ gap: 4, minWidth: 110, flex: 1 }}>
              <span className="meta">{ui.secondaryColorLabel}</span>
              <div className="row" style={{ gap: 6, alignItems: 'center' }}>
                <input
                  type="color"
                  aria-label={ui.secondaryColorLabel}
                  value={normalizeHex6(config.secondaryColor, '#5eead4')}
                  onChange={(e) => {
                    setSecondaryInput(e.target.value);
                    updateConfig({ secondaryColor: e.target.value });
                  }}
                />
                <input
                  type="text"
                  dir="ltr"
                  value={secondaryInput}
                  aria-invalid={!secondaryValid}
                  style={{ minWidth: 0, flex: 1 }}
                  onChange={(e) => handleHexInput('secondaryColor', e.target.value, setSecondaryInput)}
                />
              </div>
            </label>
          </div>

          <label className="stack" style={{ gap: 4 }}>
            <span className="meta">{ui.baseColorLabel}</span>
            <div className="row" style={{ gap: 6, alignItems: 'center' }}>
              <input
                type="color"
                aria-label={ui.baseColorLabel}
                value={normalizeHex6(config.baseColor, '#f0fdfa')}
                onChange={(e) => {
                  setBaseInput(e.target.value);
                  updateConfig({ baseColor: e.target.value });
                }}
              />
              <input
                type="text"
                dir="ltr"
                value={baseInput}
                aria-invalid={!baseValid}
                style={{ minWidth: 0, flex: 1 }}
                onChange={(e) => handleHexInput('baseColor', e.target.value, setBaseInput)}
              />
            </div>
          </label>

          <label className="row" style={{ gap: 8, alignItems: 'center', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.useSecondary}
              onChange={(e) => updateConfig({ useSecondary: e.target.checked })}
            />
            <span>{ui.useSecondaryLabel}</span>
          </label>

          {(!primaryValid || !secondaryValid || !baseValid) && (
            <p role="alert" className="meta" style={{ color: '#b91c1c', margin: 0 }}>
              {ui.errorHexColor}
            </p>
          )}
        </section>
      </div>

      {/* Preview & Export Column */}
      <div className="stack">
        {/* Live Full-Bleed Preview Stage */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconEye size={18} aria-hidden />
              {ui.previewGroup}
            </strong>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <span style={badgeStyle('ok')}>
                <IconCheck size={13} aria-hidden />
                {ui.badgeZeroJs}
              </span>
              <span style={badgeStyle('neutral')}>
                <IconSparkles size={13} aria-hidden />
                {ui.badgeSeamless}
              </span>
            </div>
          </div>

          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {PREVIEW_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  className={`btn${previewMode === mode.id ? ' primary' : ''}`}
                  aria-pressed={previewMode === mode.id}
                  onClick={() => setPreviewMode(mode.id)}
                >
                  {ui[mode.key]}
                </button>
              ))}
            </div>

            <label className="row" style={{ gap: 6, alignItems: 'center', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={showTileBoundary}
                onChange={(e) => setShowTileBoundary(e.target.checked)}
              />
              <span className="meta">{ui.showTileBoundaryLabel}</span>
            </label>
          </div>

          {previewMode === 'overlay' && (
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="meta">{ui.overlayInkLabel}</span>
              {INK_MODES.map((ink) => (
                <button
                  key={ink.id}
                  type="button"
                  className={`btn${overlayInkMode === ink.id ? ' primary' : ''}`}
                  aria-pressed={overlayInkMode === ink.id}
                  style={{ paddingBlock: 4, paddingInline: 10, fontSize: 13 }}
                  onClick={() => setOverlayInkMode(ink.id)}
                >
                  {ui[ink.key]}
                </button>
              ))}
            </div>
          )}

          <div style={stageStyle}>
            {showTileBoundary && (
              <div
                aria-hidden
                style={{
                  position: 'absolute',
                  insetBlockStart: 0,
                  insetInlineStart: 0,
                  width: output.tile.width,
                  height: output.tile.height,
                  border: '2px dashed #ef4444',
                  background: 'rgba(239, 68, 68, 0.08)',
                  pointerEvents: 'none',
                  zIndex: 3,
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    insetBlockStart: output.tile.height + 4,
                    insetInlineStart: 2,
                    fontSize: 11,
                    fontWeight: 700,
                    paddingBlock: 2,
                    paddingInline: 6,
                    borderRadius: 999,
                    background: '#ef4444',
                    color: '#ffffff',
                    whiteSpace: 'nowrap',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {`${ui.tileBoundaryTag} · ${output.tile.width}×${output.tile.height}${ui.pxUnit}`}
                </span>
              </div>
            )}

            {previewMode === 'card' && (
              <div
                style={{
                  width: '100%',
                  maxWidth: 360,
                  padding: 20,
                  borderRadius: 12,
                  background: 'rgba(255, 255, 255, 0.94)',
                  color: '#0f172a',
                  border: '1px solid rgba(15, 23, 42, 0.14)',
                  boxShadow: '0 12px 28px rgba(15, 23, 42, 0.12)',
                  zIndex: 2,
                }}
              >
                <span style={badgeStyle('neutral')}>{ui.cardBadge}</span>
                <p style={{ fontSize: 18, fontWeight: 700, marginBlock: '10px 6px' }}>
                  {ui.cardTitle}
                </p>
                <p style={{ fontSize: 14, lineHeight: 1.5, opacity: 0.8, marginBlock: '0 14px' }}>
                  {ui.cardBody}
                </p>
                <span
                  style={{
                    display: 'inline-block',
                    paddingBlock: 6,
                    paddingInline: 12,
                    borderRadius: 8,
                    background: normalizeHex6(config.primaryColor, '#0f766e'),
                    color: '#ffffff',
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  {ui.cardAction}
                </span>
              </div>
            )}

            {previewMode === 'overlay' && (
              <div
                style={{
                  width: '100%',
                  maxWidth: 460,
                  textAlign: 'center',
                  color: overlayInkColor,
                  padding: 16,
                  zIndex: 2,
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    paddingBlock: 3,
                    paddingInline: 10,
                    borderRadius: 999,
                    border: '1px solid currentColor',
                    fontSize: 12,
                    fontWeight: 700,
                    marginBlockEnd: 10,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {`${ui.overlayEyebrow} · ${formatRatio(lang, overlayRatio)} (${overlayGrade})`}
                </span>
                <p style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.25, marginBlock: '0 8px' }}>
                  {ui.overlayHeading}
                </p>
                <p style={{ fontSize: 14, lineHeight: 1.55, margin: 0 }}>{ui.overlayBody}</p>
              </div>
            )}
          </div>
        </section>

        {/* Single-Tile Geometry + WCAG Contrast Row */}
        <div className="pair" style={{ alignItems: 'stretch' }}>
          <section className="panel stack" style={{ alignItems: 'center', textAlign: 'center' }}>
            <strong className="row" style={{ gap: 6, alignItems: 'center', alignSelf: 'stretch' }}>
              <IconInfoCircle size={18} aria-hidden />
              {ui.tileInspectorGroup}
            </strong>
            <SingleTileDiagram
              svgDataUri={output.svgDataUri}
              tileWidth={output.tile.width}
              tileHeight={output.tile.height}
              angle={config.angle}
              pxUnit={ui.pxUnit}
              degUnit={ui.degUnit}
              unitLabel={ui.tileUnitLabel}
              alt={ui.tileInspectorAlt}
            />
            <span className="meta">{ui.tileInspectorCaption}</span>
          </section>

          <section className="panel stack">
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconContrast size={18} aria-hidden />
              {ui.contrastGroup}
            </strong>

            <div className="row" style={{ alignItems: 'center', gap: 10 }}>
              <span
                aria-hidden
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 8,
                  border: '1px solid rgba(15, 23, 42, 0.22)',
                  background: output.contrast.averageHex,
                  flexShrink: 0,
                }}
              />
              <div className="stack" style={{ gap: 2 }}>
                <span className="meta">{ui.contrastAvgLabel}</span>
                <code dir="ltr" style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                  {output.contrast.averageHex}
                </code>
              </div>
            </div>

            <div className="stat">
              <span className="meta">{ui.contrastDarkInkLabel}</span>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatRatio(lang, output.contrast.darkRatio)}
                </strong>
                <span style={badgeStyle(gradeTone(output.contrast.darkGrade))}>
                  {output.contrast.darkGrade}
                </span>
              </div>
            </div>

            <div className="stat">
              <span className="meta">{ui.contrastLightInkLabel}</span>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatRatio(lang, output.contrast.lightRatio)}
                </strong>
                <span style={badgeStyle(gradeTone(output.contrast.lightGrade))}>
                  {output.contrast.lightGrade}
                </span>
              </div>
            </div>

            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span className="meta">{ui.contrastBestLabel}</span>
              <span style={badgeStyle(gradeTone(output.contrast.grade))}>
                {output.contrast.bestInkTone === 'dark' ? ui.contrastToneDark : ui.contrastToneLight}
              </span>
            </div>
          </section>
        </div>

        {/* Export Tabs & Output */}
        <section className="panel stack">
          <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
            <IconCode size={18} aria-hidden />
            {ui.exportGroup}
          </strong>

          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {EXPORT_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`btn${exportTab === tab.id ? ' primary' : ''}`}
                aria-pressed={exportTab === tab.id}
                onClick={() => setExportTab(tab.id)}
              >
                {ui[tab.key]}
              </button>
            ))}
          </div>

          <pre
            dir="ltr"
            className="output"
            style={{
              margin: 0,
              maxHeight: 260,
              overflow: 'auto',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              fontSize: 12.5,
            }}
          >
            {activeCode}
          </pre>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <Copy text={activeCode} common={common} />
            <Download
              common={common}
              text={activeCode}
              name={downloadName}
              type={downloadMime}
            />
            <button type="button" className="btn" onClick={handleDownloadPng}>
              <IconPhoto size={18} aria-hidden />
              <IconDownload size={14} aria-hidden />
              {ui.downloadPngButton}
            </button>
          </div>

          {pngError && (
            <p role="alert" className="row meta" style={{ color: '#b91c1c', gap: 6, margin: 0 }}>
              <IconAlertTriangle size={16} aria-hidden />
              {ui.pngExportError}
            </p>
          )}
          <span className="meta">{ui.copyPngHint}</span>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
              gap: 8,
            }}
          >
            <div className="stat">
              <span className="meta">{ui.statCssSize}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatBytes(lang, output.metrics.css.bytes, ui.bytesUnit)}
              </strong>
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatGzip(lang, output.metrics.css.gzipBytes, ui.statGzipPrefix, ui.bytesUnit)}
              </span>
            </div>
            <div className="stat">
              <span className="meta">{ui.statDataUriSize}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatBytes(lang, output.metrics.svgDataUriCss.bytes, ui.bytesUnit)}
              </strong>
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatGzip(lang, output.metrics.svgDataUriCss.gzipBytes, ui.statGzipPrefix, ui.bytesUnit)}
              </span>
            </div>
            <div className="stat">
              <span className="meta">{ui.statSvgSize}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatBytes(lang, output.metrics.svg.bytes, ui.bytesUnit)}
              </strong>
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatGzip(lang, output.metrics.svg.gzipBytes, ui.statGzipPrefix, ui.bytesUnit)}
              </span>
            </div>
            <div className="stat">
              <span className="meta">{ui.statTailwindSize}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatBytes(lang, output.metrics.tailwind.bytes, ui.bytesUnit)}
              </strong>
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatGzip(lang, output.metrics.tailwind.gzipBytes, ui.statGzipPrefix, ui.bytesUnit)}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
