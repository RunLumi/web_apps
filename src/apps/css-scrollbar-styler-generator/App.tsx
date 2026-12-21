import { useMemo, useState, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCode,
  IconContrast,
  IconEye,
  IconInfoCircle,
  IconMoon,
  IconPalette,
  IconRefresh,
  IconSun,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BACKDROP_HEX,
  BOUNDS,
  PRESETS,
  applyPreset,
  clampNumber,
  createDefaultConfig,
  generateBundle,
  getPreset,
  isValidHexColor,
  normalizeHex6,
  type BrowserSupportRow,
  type BrowserSupportState,
  type CompatibilityMode,
  type ContrastStatus,
  type ExportTab,
  type PresetId,
  type PreviewBackdrop,
  type ScrollbarConfig,
  type ScrollbarGutterMode,
  type ScrollbarWidthMode,
} from './scrollbar';

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  'minimal-light': 'presetMinimalLight',
  'obsidian-dark': 'presetObsidianDark',
  'floating-pill': 'presetFloatingPill',
  'thin-editorial': 'presetThinEditorial',
  'ocean-glass': 'presetOceanGlass',
  'high-contrast': 'presetHighContrast',
  'retro-os': 'presetRetroOs',
  hidden: 'presetHidden',
};

const WIDTH_OPTIONS: readonly { id: ScrollbarWidthMode; key: string }[] = [
  { id: 'auto', key: 'widthAuto' },
  { id: 'thin', key: 'widthThin' },
  { id: 'none', key: 'widthNone' },
];

const GUTTER_OPTIONS: readonly { id: ScrollbarGutterMode; key: string }[] = [
  { id: 'auto', key: 'gutterAuto' },
  { id: 'stable', key: 'gutterStable' },
  { id: 'stable both-edges', key: 'gutterBothEdges' },
];

const EXPORT_TABS: readonly { id: ExportTab; key: string }[] = [
  { id: 'cross-browser', key: 'tabCrossBrowser' },
  { id: 'standard', key: 'tabStandard' },
  { id: 'webkit', key: 'tabWebkit' },
  { id: 'tailwind', key: 'tabTailwind' },
];

const BROWSER_LABEL_KEYS: Record<BrowserSupportRow['id'], string> = {
  chrome: 'browserChrome',
  edge: 'browserEdge',
  firefox: 'browserFirefox',
  safari: 'browserSafari',
  'ios-safari': 'browserIosSafari',
};

const SUPPORT_LABEL_KEYS: Record<BrowserSupportState, string> = {
  full: 'supportFull',
  standard: 'supportStandard',
  partial: 'supportPartial',
  overlay: 'supportOverlay',
};

const CONTRAST_LABEL_KEYS: Record<ContrastStatus, string> = {
  strong: 'contrastStrong',
  pass: 'contrastPass',
  fail: 'contrastFail',
};

function formatRatio(lang: AppProps['lang'], ratio: number): string {
  return `${formatNumber(lang, ratio, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}:1`;
}

function getBadgeStyle(tone: 'ok' | 'warn' | 'fail' | 'neutral'): CSSProperties {
  if (tone === 'ok') {
    return {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      paddingBlock: 2,
      paddingInline: 8,
      borderRadius: 999,
      fontSize: 12,
      fontWeight: 600,
      background: 'rgba(16, 185, 129, 0.14)',
      color: '#047857',
      border: '1px solid rgba(16, 185, 129, 0.42)',
      whiteSpace: 'nowrap',
    };
  }
  if (tone === 'warn') {
    return {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      paddingBlock: 2,
      paddingInline: 8,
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
      paddingBlock: 2,
      paddingInline: 8,
      borderRadius: 999,
      fontSize: 12,
      fontWeight: 600,
      background: 'rgba(239, 68, 68, 0.14)',
      color: '#b91c1c',
      border: '1px solid rgba(239, 68, 68, 0.42)',
      whiteSpace: 'nowrap',
    };
  }
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    paddingBlock: 2,
    paddingInline: 8,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 600,
    background: 'rgba(100, 116, 139, 0.14)',
    color: '#334155',
    border: '1px solid rgba(100, 116, 139, 0.35)',
    whiteSpace: 'nowrap',
  };
}

function contrastTone(status: ContrastStatus): 'ok' | 'warn' | 'fail' {
  if (status === 'strong') return 'ok';
  if (status === 'pass') return 'warn';
  return 'fail';
}

function supportTone(state: BrowserSupportState): 'ok' | 'warn' | 'neutral' {
  if (state === 'full') return 'ok';
  if (state === 'standard' || state === 'partial') return 'warn';
  return 'neutral';
}

function renderContrastIcon(status: ContrastStatus) {
  if (status === 'strong') return <IconCheck size={13} aria-hidden />;
  if (status === 'pass') return <IconInfoCircle size={13} aria-hidden />;
  return <IconX size={13} aria-hidden />;
}

function buildErrorText(ui: Record<string, string>, code: string | undefined): string | null {
  if (!code) return null;
  if (code === 'invalidSelector') return ui.errorSelector;
  if (code === 'invalidUtilityName') return ui.errorUtilityName;
  if (code === 'invalidHexColor') return ui.errorHexColor;
  if (code === 'invalidSizeBounds') return ui.errorSizeBounds;
  if (code === 'invalidRadiusBounds') return ui.errorRadiusBounds;
  if (code === 'invalidBorderBounds') return ui.errorBorderBounds;
  return ui.validationHint;
}

type ColorFieldProps = {
  label: string;
  hexLabel: string;
  value: string;
  disabled?: boolean;
  error?: string | null;
  onChange: (next: string) => void;
};

function ColorField({ label, hexLabel, value, disabled = false, error, onChange }: ColorFieldProps) {
  const safePicker = isValidHexColor(value) ? normalizeHex6(value) : '#64748b';
  return (
    <div className="stack" style={{ gap: 6, opacity: disabled ? 0.5 : 1 }}>
      <label className="row" style={{ gap: 8, justifyContent: 'space-between' }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>{label}</span>
        <span style={{ fontSize: 12, fontFamily: 'monospace' }} dir="ltr">
          {safePicker}
        </span>
      </label>
      <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
        <input
          type="color"
          aria-label={label}
          value={safePicker}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          style={{ width: 42, height: 36, padding: 2, cursor: disabled ? 'not-allowed' : 'pointer' }}
        />
        <input
          type="text"
          dir="ltr"
          aria-label={hexLabel}
          value={value}
          disabled={disabled}
          maxLength={7}
          onChange={(e) => onChange(e.target.value)}
          style={{ flex: 1, minWidth: 0, fontFamily: 'monospace' }}
        />
      </div>
      {error && (
        <span role="alert" style={{ fontSize: 12, color: '#b91c1c' }}>
          {error}
        </span>
      )}
    </div>
  );
}

type AnatomyDiagramProps = {
  config: ScrollbarConfig;
  backdrop: PreviewBackdrop;
  ui: Record<string, string>;
};

function AnatomyDiagram({ config, backdrop, ui }: AnatomyDiagramProps) {
  const isHidden = config.standardWidth === 'none';
  const safeWidth = clampNumber(config.webkitSize, BOUNDS.webkitSize.min, BOUNDS.webkitSize.max);
  const safeBorder = clampNumber(
    config.thumbBorderWidth,
    BOUNDS.thumbBorderWidth.min,
    BOUNDS.thumbBorderWidth.max,
  );
  const safeThumbRadius = clampNumber(
    config.thumbRadius,
    BOUNDS.thumbRadius.min,
    BOUNDS.thumbRadius.max,
  );
  const safeTrackRadius = clampNumber(
    config.trackRadius,
    BOUNDS.trackRadius.min,
    BOUNDS.trackRadius.max,
  );

  // Scale pixel dimensions proportionally for a crisp, legible diagram
  const scale = 3.2;
  const trackDrawWidth = Math.max(20, Math.min(82, safeWidth * scale));
  const borderDraw = Math.min(safeBorder * scale, (trackDrawWidth - 8) / 2);
  const thumbDrawWidth = Math.max(8, trackDrawWidth - borderDraw * 2);
  const trackX = 88 - trackDrawWidth / 2;
  const trackY = 24;
  const trackH = 148;
  const thumbX = trackX + borderDraw;
  const thumbY = trackY + 18 + borderDraw;
  const thumbH = 74;
  const trackRx = Math.min(trackDrawWidth / 2, safeTrackRadius * scale * 0.7);
  const thumbRx = Math.min(thumbDrawWidth / 2, safeThumbRadius * scale * 0.7);

  const trackFill = config.trackTransparent
    ? backdrop === 'dark'
      ? '#1e293b'
      : '#f8fafc'
    : normalizeHex6(config.trackColor, '#f1f5f9');
  const thumbFill = normalizeHex6(config.thumbColor, '#64748b');
  const hoverFill = normalizeHex6(config.thumbHoverColor, '#475569');
  const activeFill = normalizeHex6(config.thumbActiveColor, '#334155');
  const borderStroke = config.thumbBorderMatchesTrack
    ? config.trackTransparent
      ? backdrop === 'dark'
        ? '#334155'
        : '#cbd5e1'
      : trackFill
    : normalizeHex6(config.thumbBorderColor, '#f1f5f9');

  const panelBg = backdrop === 'dark' ? '#0f172a' : '#f8fafc';
  const ink = backdrop === 'dark' ? '#e2e8f0' : '#0f172a';
  const mutedInk = backdrop === 'dark' ? '#94a3b8' : '#475569';
  const guide = backdrop === 'dark' ? '#334155' : '#cbd5e1';

  return (
    <div
      style={{
        background: panelBg,
        border: `1px solid ${guide}`,
        borderRadius: 10,
        padding: 12,
        overflowX: 'auto',
      }}
    >
      <svg
        role="img"
        aria-label={ui.anatomyAriaLabel}
        viewBox="0 0 380 198"
        width="100%"
        style={{ display: 'block', maxWidth: 440, height: 'auto', marginInline: 'auto' }}
      >
        {/* Background container hint */}
        <rect
          x={14}
          y={14}
          width={352}
          height={170}
          rx={10}
          fill={backdrop === 'dark' ? '#111827' : '#ffffff'}
          stroke={guide}
          strokeWidth={1}
        />

        {/* Width caliper at top */}
        <line x1={trackX} y1={18} x2={trackX + trackDrawWidth} y2={18} stroke={ink} strokeWidth={1.2} />
        <line x1={trackX} y1={14} x2={trackX} y2={22} stroke={ink} strokeWidth={1.2} />
        <line
          x1={trackX + trackDrawWidth}
          y1={14}
          x2={trackX + trackDrawWidth}
          y2={22}
          stroke={ink}
          strokeWidth={1.2}
        />
        <text
          x={trackX + trackDrawWidth / 2}
          y={11}
          textAnchor="middle"
          fontSize={10}
          fontWeight={600}
          fill={ink}
        >
          {isHidden ? '0px' : `${safeWidth}px`}
        </text>

        {/* Track */}
        <rect
          x={trackX}
          y={trackY}
          width={trackDrawWidth}
          height={trackH}
          rx={trackRx}
          fill={trackFill}
          stroke={guide}
          strokeDasharray={config.trackTransparent ? '4 3' : undefined}
          strokeWidth={1.2}
        />

        {isHidden ? (
          <text
            x={trackX + trackDrawWidth / 2}
            y={trackY + trackH / 2}
            textAnchor="middle"
            fontSize={10}
            fontWeight={600}
            fill={mutedInk}
            transform={`rotate(-90 ${trackX + trackDrawWidth / 2} ${trackY + trackH / 2})`}
          >
            {ui.anatomyHiddenLabel}
          </text>
        ) : (
          <>
            {/* Border inset outline */}
            {safeBorder > 0 && (
              <rect
                x={trackX + 0.6}
                y={trackY + 18}
                width={trackDrawWidth - 1.2}
                height={thumbH + borderDraw * 2}
                rx={thumbRx + borderDraw * 0.5}
                fill={borderStroke}
                stroke={mutedInk}
                strokeDasharray="3 2"
                strokeWidth={0.8}
              />
            )}
            {/* Thumb */}
            <rect
              x={thumbX}
              y={thumbY}
              width={thumbDrawWidth}
              height={thumbH}
              rx={thumbRx}
              fill={thumbFill}
            />
          </>
        )}

        {/* Callout lines & legend on the right */}
        <line x1={trackX + trackDrawWidth + 4} y1={42} x2={156} y2={42} stroke={mutedInk} strokeWidth={1} />
        <circle cx={trackX + trackDrawWidth + 2} cy={42} r={2} fill={mutedInk} />
        <text x={162} y={40} fontSize={11} fontWeight={600} fill={ink}>
          {ui.anatomyTrackLabel}
        </text>
        <text x={162} y={53} fontSize={10} fill={mutedInk}>
          {config.trackTransparent ? 'transparent' : trackFill}
        </text>

        <line
          x1={trackX + trackDrawWidth / 2 + (isHidden ? 10 : thumbDrawWidth / 2)}
          y1={76}
          x2={156}
          y2={76}
          stroke={mutedInk}
          strokeWidth={1}
        />
        <circle
          cx={trackX + trackDrawWidth / 2 + (isHidden ? 10 : thumbDrawWidth / 2)}
          cy={76}
          r={2}
          fill={thumbFill}
        />
        <text x={162} y={74} fontSize={11} fontWeight={600} fill={ink}>
          {ui.anatomyThumbLabel}
        </text>
        <text x={162} y={87} fontSize={10} fill={mutedInk}>
          {isHidden ? 'display: none' : `${thumbFill} · ${ui.anatomyRadiusLabel} ${safeThumbRadius}px`}
        </text>

        <line x1={trackX + trackDrawWidth + 4} y1={112} x2={156} y2={112} stroke={mutedInk} strokeWidth={1} />
        <circle cx={trackX + trackDrawWidth + 2} cy={112} r={2} fill={mutedInk} />
        <text x={162} y={110} fontSize={11} fontWeight={600} fill={ink}>
          {ui.anatomyBorderLabel}
        </text>
        <text x={162} y={123} fontSize={10} fill={mutedInk}>
          {`${safeBorder}px · ${ui.anatomyWidthLabel} ${safeWidth}px`}
        </text>

        {/* State swatches */}
        <rect x={162} y={142} width={16} height={16} rx={4} fill={hoverFill} stroke={guide} strokeWidth={0.8} />
        <text x={184} y={154} fontSize={10} fontWeight={600} fill={ink}>
          {ui.anatomyHoverLabel}
        </text>
        <text x={184} y={166} fontSize={9.5} fill={mutedInk}>
          {hoverFill}
        </text>

        <rect x={264} y={142} width={16} height={16} rx={4} fill={activeFill} stroke={guide} strokeWidth={0.8} />
        <text x={286} y={154} fontSize={10} fontWeight={600} fill={ink}>
          {ui.anatomyActiveLabel}
        </text>
        <text x={286} y={166} fontSize={9.5} fill={mutedInk}>
          {activeFill}
        </text>
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [config, setConfig] = useState<ScrollbarConfig>(() => createDefaultConfig());
  const [backdrop, setBackdrop] = useState<PreviewBackdrop>('light');
  const [activeTab, setActiveTab] = useState<ExportTab>('cross-browser');

  const bundle = useMemo(() => generateBundle(config, backdrop), [config, backdrop]);

  const activeCode = useMemo(() => {
    if (activeTab === 'standard') return bundle.standard;
    if (activeTab === 'webkit') return bundle.webkit;
    if (activeTab === 'tailwind') return bundle.tailwind;
    return bundle.crossBrowser;
  }, [activeTab, bundle]);

  const activeStats = bundle.stats[activeTab];

  const updateConfig = <K extends keyof ScrollbarConfig>(key: K, value: ScrollbarConfig[K]) => {
    setConfig((prev) => ({
      ...prev,
      [key]: value,
      presetId: key === 'selector' || key === 'compatibilityMode' || key === 'tailwindUtilityName'
        ? prev.presetId
        : 'custom',
    }));
  };

  const handleSelectPreset = (id: PresetId) => {
    const preset = getPreset(id);
    setConfig((prev) => applyPreset(prev, id));
    setBackdrop(preset.backdrop);
  };

  const handleReset = () => {
    setConfig(createDefaultConfig());
    setBackdrop('light');
    setActiveTab('cross-browser');
  };

  const isDark = backdrop === 'dark';
  const previewSurface = BACKDROP_HEX[backdrop];
  const previewText = isDark ? '#e2e8f0' : '#0f172a';
  const previewMuted = isDark ? '#94a3b8' : '#475569';
  const previewBorder = isDark ? '#334155' : '#cbd5e1';
  const cardBg = isDark ? '#1e293b' : '#f8fafc';

  const safeThumb = normalizeHex6(config.thumbColor, '#64748b');
  const safeTrack = config.trackTransparent
    ? 'transparent'
    : normalizeHex6(config.trackColor, '#f1f5f9');

  const scrollableStyle = {
    scrollbarWidth: config.standardWidth,
    scrollbarColor: config.standardWidth === 'none' ? undefined : `${safeThumb} ${safeTrack}`,
    scrollbarGutter: config.scrollbarGutter,
    background: previewSurface,
    color: previewText,
    border: `1px solid ${previewBorder}`,
    borderRadius: 10,
  } as CSSProperties;

  const sampleSections = [
    { h: ui.sampleHeading1, b: ui.sampleBody1 },
    { h: ui.sampleHeading2, b: ui.sampleBody2 },
    { h: ui.sampleHeading3, b: ui.sampleBody3 },
    { h: ui.sampleHeading4, b: ui.sampleBody4 },
    { h: ui.sampleHeading5, b: ui.sampleBody5 },
  ];

  const sampleCards = [
    { title: ui.sampleCard1Title, meta: ui.sampleCard1Meta, swatch: previewSurface },
    { title: ui.sampleCard2Title, meta: ui.sampleCard2Meta, swatch: config.trackTransparent ? previewSurface : normalizeHex6(config.trackColor, '#f1f5f9') },
    { title: ui.sampleCard3Title, meta: ui.sampleCard3Meta, swatch: safeThumb },
    { title: ui.sampleCard4Title, meta: ui.sampleCard4Meta, swatch: normalizeHex6(config.thumbHoverColor, '#475569') },
    { title: ui.sampleCard5Title, meta: ui.sampleCard5Meta, swatch: normalizeHex6(config.thumbActiveColor, '#334155') },
    { title: ui.sampleCard6Title, meta: ui.sampleCard6Meta, swatch: previewBorder },
  ];

  const activeDownloadName =
    activeTab === 'tailwind'
      ? `${config.tailwindUtilityName || 'scrollbar-custom'}.css`
      : activeTab === 'standard'
        ? 'scrollbar-standard.css'
        : activeTab === 'webkit'
          ? 'scrollbar-webkit.css'
          : 'scrollbar-cross-browser.css';

  return (
    <div className="stack" style={{ gap: 18 }}>
      {/* Preset bar */}
      <section className="panel stack" style={{ gap: 12 }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div className="stack" style={{ gap: 2 }}>
            <h2 className="row" style={{ gap: 8, margin: 0, fontSize: 16 }}>
              <IconPalette size={18} aria-hidden />
              {ui.presetsGroup}
            </h2>
            <p className="meta" style={{ margin: 0 }}>
              {ui.presetsHint}
            </p>
          </div>
          <button type="button" className="btn" onClick={handleReset}>
            <IconRefresh size={16} aria-hidden />
            {ui.resetAll}
          </button>
        </div>

        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {PRESETS.map((preset) => {
            const active = config.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                className={active ? 'btn primary' : 'btn'}
                aria-pressed={active}
                onClick={() => handleSelectPreset(preset.id)}
              >
                <span
                  aria-hidden
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 999,
                    background:
                      preset.id === 'hidden'
                        ? 'repeating-linear-gradient(45deg, #94a3b8 0 2px, transparent 2px 4px)'
                        : preset.values.thumbColor,
                    border: `1px solid ${preset.values.trackColor}`,
                    flexShrink: 0,
                  }}
                />
                {ui[PRESET_LABEL_KEYS[preset.id]]}
              </button>
            );
          })}
        </div>
      </section>

      <div className="split" style={{ alignItems: 'start' }}>
        {/* Left column: Controls */}
        <div className="stack" style={{ gap: 16, minWidth: 0 }}>
          <section className="panel stack" style={{ gap: 14 }}>
            <h2 className="row" style={{ gap: 8, margin: 0, fontSize: 16 }}>
              <IconAdjustments size={18} aria-hidden />
              {ui.controlsGroup}
            </h2>

            <div className="pair" style={{ gap: 12 }}>
              <label className="stack" style={{ gap: 6, minWidth: 0 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{ui.selectorLabel}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={config.selector}
                  maxLength={BOUNDS.selectorMaxLen}
                  placeholder={ui.selectorPlaceholder}
                  onChange={(e) => updateConfig('selector', e.target.value)}
                  style={{ fontFamily: 'monospace' }}
                />
                <span className="meta" style={{ fontSize: 12 }}>
                  {ui.selectorHint}
                </span>
                {bundle.errors.selector && (
                  <span role="alert" style={{ fontSize: 12, color: '#b91c1c' }}>
                    {buildErrorText(ui, bundle.errors.selector)}
                  </span>
                )}
              </label>

              <label className="stack" style={{ gap: 6, minWidth: 0 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{ui.utilityLabel}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={config.tailwindUtilityName}
                  maxLength={BOUNDS.utilityMaxLen}
                  placeholder={ui.utilityPlaceholder}
                  onChange={(e) => updateConfig('tailwindUtilityName', e.target.value)}
                  style={{ fontFamily: 'monospace' }}
                />
                {bundle.errors.tailwindUtilityName && (
                  <span role="alert" style={{ fontSize: 12, color: '#b91c1c' }}>
                    {buildErrorText(ui, bundle.errors.tailwindUtilityName)}
                  </span>
                )}
              </label>
            </div>

            <div className="stack" style={{ gap: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{ui.compatModeLabel}</span>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                {(['supports-guard', 'universal'] as CompatibilityMode[]).map((mode) => {
                  const active = config.compatibilityMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      className={active ? 'btn primary' : 'btn'}
                      aria-pressed={active}
                      onClick={() => updateConfig('compatibilityMode', mode)}
                    >
                      {mode === 'supports-guard' ? ui.compatSupportsGuard : ui.compatUniversal}
                    </button>
                  );
                })}
              </div>
              <p className="meta" style={{ margin: 0, fontSize: 12 }}>
                {config.compatibilityMode === 'supports-guard'
                  ? ui.compatSupportsHint
                  : ui.compatUniversalHint}
              </p>
            </div>

            <div className="pair" style={{ gap: 12 }}>
              <label className="stack" style={{ gap: 6, minWidth: 0 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{ui.standardWidthLabel}</span>
                <select
                  value={config.standardWidth}
                  onChange={(e) => updateConfig('standardWidth', e.target.value as ScrollbarWidthMode)}
                >
                  {WIDTH_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {ui[opt.key]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="stack" style={{ gap: 6, minWidth: 0 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{ui.gutterLabel}</span>
                <select
                  value={config.scrollbarGutter}
                  onChange={(e) =>
                    updateConfig('scrollbarGutter', e.target.value as ScrollbarGutterMode)
                  }
                >
                  {GUTTER_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {ui[opt.key]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="stack" style={{ gap: 10 }}>
              <Range
                label={ui.webkitSizeLabel}
                value={config.webkitSize}
                min={BOUNDS.webkitSize.min}
                max={BOUNDS.webkitSize.max}
                unit={ui.unitPx}
                onChange={(val) => updateConfig('webkitSize', val)}
              />
              {bundle.errors.webkitSize && (
                <span role="alert" style={{ fontSize: 12, color: '#b91c1c' }}>
                  {buildErrorText(ui, bundle.errors.webkitSize)}
                </span>
              )}

              <Range
                label={ui.thumbRadiusLabel}
                value={config.thumbRadius}
                min={BOUNDS.thumbRadius.min}
                max={BOUNDS.thumbRadius.max}
                unit={ui.unitPx}
                onChange={(val) => updateConfig('thumbRadius', val)}
              />

              <Range
                label={ui.trackRadiusLabel}
                value={config.trackRadius}
                min={BOUNDS.trackRadius.min}
                max={BOUNDS.trackRadius.max}
                unit={ui.unitPx}
                onChange={(val) => updateConfig('trackRadius', val)}
              />

              <Range
                label={ui.thumbBorderLabel}
                value={config.thumbBorderWidth}
                min={BOUNDS.thumbBorderWidth.min}
                max={BOUNDS.thumbBorderWidth.max}
                unit={ui.unitPx}
                onChange={(val) => updateConfig('thumbBorderWidth', val)}
              />
            </div>

            <div className="stack" style={{ gap: 8 }}>
              <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={config.hideButtons}
                  onChange={(e) => updateConfig('hideButtons', e.target.checked)}
                />
                <span style={{ fontSize: 13 }}>{ui.hideButtonsLabel}</span>
              </label>
              <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={config.styleCorner}
                  onChange={(e) => updateConfig('styleCorner', e.target.checked)}
                />
                <span style={{ fontSize: 13 }}>{ui.styleCornerLabel}</span>
              </label>
            </div>
          </section>

          <section className="panel stack" style={{ gap: 14 }}>
            <h2 className="row" style={{ gap: 8, margin: 0, fontSize: 16 }}>
              <IconPalette size={18} aria-hidden />
              {ui.colorsGroup}
            </h2>

            <div className="pair" style={{ gap: 12 }}>
              <ColorField
                label={ui.thumbColorLabel}
                hexLabel={ui.thumbHexLabel}
                value={config.thumbColor}
                error={buildErrorText(ui, bundle.errors.thumbColor)}
                onChange={(val) => updateConfig('thumbColor', val)}
              />
              <ColorField
                label={ui.thumbHoverLabel}
                hexLabel={ui.thumbHoverHexLabel}
                value={config.thumbHoverColor}
                error={buildErrorText(ui, bundle.errors.thumbHoverColor)}
                onChange={(val) => updateConfig('thumbHoverColor', val)}
              />
            </div>

            <div className="pair" style={{ gap: 12 }}>
              <ColorField
                label={ui.thumbActiveLabel}
                hexLabel={ui.thumbActiveHexLabel}
                value={config.thumbActiveColor}
                error={buildErrorText(ui, bundle.errors.thumbActiveColor)}
                onChange={(val) => updateConfig('thumbActiveColor', val)}
              />
              <ColorField
                label={ui.trackColorLabel}
                hexLabel={ui.trackHexLabel}
                value={config.trackColor}
                disabled={config.trackTransparent}
                error={buildErrorText(ui, bundle.errors.trackColor)}
                onChange={(val) => updateConfig('trackColor', val)}
              />
            </div>

            <div className="stack" style={{ gap: 8 }}>
              <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={config.trackTransparent}
                  onChange={(e) => updateConfig('trackTransparent', e.target.checked)}
                />
                <span style={{ fontSize: 13 }}>{ui.trackTransparentLabel}</span>
              </label>

              <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={config.thumbBorderMatchesTrack}
                  onChange={(e) => updateConfig('thumbBorderMatchesTrack', e.target.checked)}
                />
                <span style={{ fontSize: 13 }}>{ui.borderMatchTrackLabel}</span>
              </label>
            </div>

            {!config.thumbBorderMatchesTrack && config.thumbBorderWidth > 0 && (
              <ColorField
                label={ui.borderColorLabel}
                hexLabel={ui.borderHexLabel}
                value={config.thumbBorderColor}
                error={buildErrorText(ui, bundle.errors.thumbBorderColor)}
                onChange={(val) => updateConfig('thumbBorderColor', val)}
              />
            )}
          </section>
        </div>

        {/* Right column: Preview, Anatomy, Contrast, Support Matrix */}
        <div className="stack" style={{ gap: 16, minWidth: 0 }}>
          <section className="panel stack" style={{ gap: 14 }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <h2 className="row" style={{ gap: 8, margin: 0, fontSize: 16 }}>
                <IconEye size={18} aria-hidden />
                {ui.previewGroup}
              </h2>
              <div className="row" style={{ gap: 6 }} role="group" aria-label={ui.previewBackdropLabel}>
                <button
                  type="button"
                  className={backdrop === 'light' ? 'btn primary' : 'btn'}
                  aria-pressed={backdrop === 'light'}
                  onClick={() => setBackdrop('light')}
                >
                  <IconSun size={15} aria-hidden />
                  {ui.backdropLight}
                </button>
                <button
                  type="button"
                  className={backdrop === 'dark' ? 'btn primary' : 'btn'}
                  aria-pressed={backdrop === 'dark'}
                  onClick={() => setBackdrop('dark')}
                >
                  <IconMoon size={15} aria-hidden />
                  {ui.backdropDark}
                </button>
              </div>
            </div>

            {config.standardWidth === 'none' && (
              <div style={getBadgeStyle('warn')}>
                <IconAlertTriangle size={14} aria-hidden />
                {ui.previewHiddenBadge}
              </div>
            )}

            <div className="stack" style={{ gap: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{ui.previewVerticalTitle}</span>
              <div
                tabIndex={0}
                style={{
                  ...scrollableStyle,
                  height: 196,
                  overflowY: 'auto',
                  padding: 14,
                }}
              >
                <div className="stack" style={{ gap: 12 }}>
                  {sampleSections.map((item) => (
                    <article
                      key={item.h}
                      style={{
                        background: cardBg,
                        border: `1px solid ${previewBorder}`,
                        borderRadius: 8,
                        padding: 10,
                      }}
                    >
                      <h3 style={{ margin: '0 0 4px', fontSize: 14, color: previewText }}>{item.h}</h3>
                      <p style={{ margin: 0, fontSize: 13, color: previewMuted, lineHeight: 1.45 }}>
                        {item.b}
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            </div>

            <div className="stack" style={{ gap: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{ui.previewHorizontalTitle}</span>
              <div
                tabIndex={0}
                style={{
                  ...scrollableStyle,
                  overflowX: 'auto',
                  padding: 12,
                }}
              >
                <div className="row" style={{ gap: 10, flexWrap: 'nowrap', width: 'max-content' }}>
                  {sampleCards.map((card) => (
                    <div
                      key={card.title}
                      style={{
                        width: 144,
                        flexShrink: 0,
                        background: cardBg,
                        border: `1px solid ${previewBorder}`,
                        borderRadius: 8,
                        padding: 10,
                      }}
                    >
                      <div className="row" style={{ gap: 8, alignItems: 'center', marginBottom: 6 }}>
                        <span
                          aria-hidden
                          style={{
                            width: 16,
                            height: 16,
                            borderRadius: 4,
                            background: card.swatch,
                            border: `1px solid ${previewBorder}`,
                            flexShrink: 0,
                          }}
                        />
                        <span style={{ fontSize: 11, fontWeight: 600, color: previewMuted }}>
                          {ui.sampleCardLabel}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: previewText }}>{card.title}</div>
                      <div style={{ fontSize: 12, color: previewMuted }}>{card.meta}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <p className="meta" style={{ margin: 0, fontSize: 12 }}>
              {ui.previewNote}
            </p>
          </section>

          <section className="panel stack" style={{ gap: 10 }}>
            <h2 className="row" style={{ gap: 8, margin: 0, fontSize: 16 }}>
              <IconCode size={18} aria-hidden />
              {ui.anatomyGroup}
            </h2>
            <AnatomyDiagram config={config} backdrop={backdrop} ui={ui} />
          </section>

          <section className="panel stack" style={{ gap: 12 }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 className="row" style={{ gap: 8, margin: 0, fontSize: 16 }}>
                <IconContrast size={18} aria-hidden />
                {ui.contrastGroup}
              </h2>
              <span className="meta" style={{ fontSize: 12 }}>
                {ui.contrastEffectiveTrack}{' '}
                <code dir="ltr">{bundle.contrast.effectiveTrackHex}</code>
              </span>
            </div>

            <div className="pair" style={{ gap: 10 }}>
              <div className="stat" style={{ minWidth: 0 }}>
                <span className="meta">{ui.contrastThumbTrack}</span>
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong>{formatRatio(lang, bundle.contrast.thumbVsTrack.ratio)}</strong>
                  <span style={getBadgeStyle(contrastTone(bundle.contrast.thumbVsTrack.status))}>
                    {renderContrastIcon(bundle.contrast.thumbVsTrack.status)}
                    {ui[CONTRAST_LABEL_KEYS[bundle.contrast.thumbVsTrack.status]]}
                  </span>
                </div>
              </div>

              <div className="stat" style={{ minWidth: 0 }}>
                <span className="meta">{ui.contrastHoverTrack}</span>
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong>{formatRatio(lang, bundle.contrast.hoverVsTrack.ratio)}</strong>
                  <span style={getBadgeStyle(contrastTone(bundle.contrast.hoverVsTrack.status))}>
                    {renderContrastIcon(bundle.contrast.hoverVsTrack.status)}
                    {ui[CONTRAST_LABEL_KEYS[bundle.contrast.hoverVsTrack.status]]}
                  </span>
                </div>
              </div>
            </div>

            <div className="stat" style={{ minWidth: 0 }}>
              <span className="meta">{ui.contrastActiveTrack}</span>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <strong>{formatRatio(lang, bundle.contrast.activeVsTrack.ratio)}</strong>
                <span style={getBadgeStyle(contrastTone(bundle.contrast.activeVsTrack.status))}>
                  {renderContrastIcon(bundle.contrast.activeVsTrack.status)}
                  {ui[CONTRAST_LABEL_KEYS[bundle.contrast.activeVsTrack.status]]}
                </span>
              </div>
            </div>

            <p className="meta" style={{ margin: 0, fontSize: 12 }}>
              {config.standardWidth === 'none'
                ? ui.contrastHiddenNote
                : bundle.contrast.allPass
                  ? ui.contrastAllPassNote
                  : ui.contrastFailNote}
            </p>
          </section>

          <section className="panel stack" style={{ gap: 10 }}>
            <h2 className="row" style={{ gap: 8, margin: 0, fontSize: 16 }}>
              <IconInfoCircle size={18} aria-hidden />
              {ui.matrixGroup}
            </h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.matrixColBrowser}</th>
                    <th>{ui.matrixColVersion}</th>
                    <th>{ui.matrixColSupport}</th>
                  </tr>
                </thead>
                <tbody>
                  {bundle.browsers.map((row) => (
                    <tr key={row.id}>
                      <td>{ui[BROWSER_LABEL_KEYS[row.id]]}</td>
                      <td dir="ltr" style={{ fontFamily: 'monospace' }}>
                        {row.version}
                      </td>
                      <td>
                        <span style={getBadgeStyle(supportTone(row.state))}>
                          {ui[SUPPORT_LABEL_KEYS[row.state]]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {config.compatibilityMode === 'universal' && (
              <p className="meta" style={{ margin: 0, fontSize: 12 }}>
                {ui.matrixFootnote}
              </p>
            )}
          </section>
        </div>
      </div>

      {/* Code Export Panel */}
      <section className="panel stack" style={{ gap: 14 }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <h2 className="row" style={{ gap: 8, margin: 0, fontSize: 16 }}>
            <IconCode size={18} aria-hidden />
            {ui.outputGroup}
          </h2>
          <div className="actions">
            <Copy text={activeCode} common={common}>
              {ui.copyCode}
            </Copy>
            <Download text={activeCode} name={activeDownloadName} type="text/css" common={common} />
          </div>
        </div>

        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }} role="tablist" aria-label={ui.outputGroup}>
          {EXPORT_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={active ? 'btn primary' : 'btn'}
                onClick={() => setActiveTab(tab.id)}
              >
                {ui[tab.key]}
              </button>
            );
          })}
        </div>

        {!bundle.isValid && (
          <div role="alert" style={getBadgeStyle('fail')}>
            <IconAlertTriangle size={14} aria-hidden />
            {ui.validationHint}
          </div>
        )}

        <div className="pair" style={{ gap: 10 }}>
          <div className="stat">
            <span className="meta">{ui.statBytes}</span>
            <strong>
              {formatNumber(lang, activeStats.bytes)} {ui.unitBytes}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statGzip}</span>
            <strong>
              ~{formatNumber(lang, activeStats.gzipEstimate)} {ui.unitBytes}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statLines}</span>
            <strong>
              {formatNumber(lang, activeStats.lines)} {ui.unitLines}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statCompat}</span>
            <strong>
              {config.compatibilityMode === 'supports-guard'
                ? ui.statStrategyGuard
                : ui.statStrategyUniversal}
            </strong>
          </div>
        </div>

        <pre
          className="output"
          dir="ltr"
          style={{
            margin: 0,
            overflowX: 'auto',
            whiteSpace: 'pre',
            textAlign: 'start',
            lineHeight: 1.5,
          }}
        >
          <code>{activeCode}</code>
        </pre>
      </section>
    </div>
  );
}
