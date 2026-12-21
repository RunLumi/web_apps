import { useEffect, useState, type CSSProperties, type PointerEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowUpRight,
  IconCheck,
  IconCode,
  IconCube,
  IconLayoutGrid,
  IconLock,
  IconMoon,
  IconMusic,
  IconPalette,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerTrackNext,
  IconRestore,
  IconShieldCheck,
  IconSparkles,
  IconStack2,
  IconStarFilled,
  IconSun,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  CARD_ARCHETYPES,
  CONTROL_TABS,
  DEPTH_PRESETS,
  EXPORT_TABS,
  KPI_SPARKLINE,
  QUICK_LIGHT_ANGLES,
  STUDIO_BOUNDS,
  STUDIO_SCENES,
  TINT_SWATCHES,
  buildCssExport,
  buildExportCode,
  buildStandaloneHtml,
  computeLayerTokens,
  computeTiltTransform,
  createDefaultConfig,
  evaluateGlassContrast,
  formatDecimal,
  getDepthPresetById,
  getRecommendedPolarity,
  getSceneById,
  getStudioStats,
  isValidHexColor,
  normalizeHex6,
  type ArchetypeId,
  type ControlTab,
  type DepthPresetId,
  type ExportTab,
  type GlassStudioConfig,
  type SceneId,
  type WcagLevel,
} from './cardStudio';

const CONTROL_TAB_KEYS: Record<ControlTab, string> = {
  component: 'tabComponent',
  surface: 'tabSurface',
  geometry: 'tabGeometry',
  export: 'tabExport',
};

const EXPORT_TAB_KEYS: Record<ExportTab, string> = {
  css: 'exportTabCss',
  tailwind: 'exportTabTailwind',
  react: 'exportTabReact',
};

const WCAG_LABEL_KEYS: Record<WcagLevel, string> = {
  AAA: 'wcagAAA',
  AA: 'wcagAA',
  'AA Large': 'wcagAALarge',
  Fail: 'wcagFail',
};

const QUICK_ANGLE_KEYS: Record<number, string> = {
  45: 'lightBottomLeft',
  135: 'lightTopLeft',
  225: 'lightTopRight',
  315: 'lightBottomRight',
};

function renderControlTabIcon(tab: ControlTab) {
  if (tab === 'component') return <IconLayoutGrid size={15} aria-hidden />;
  if (tab === 'surface') return <IconPalette size={15} aria-hidden />;
  if (tab === 'geometry') return <IconAdjustments size={15} aria-hidden />;
  return <IconCode size={15} aria-hidden />;
}

function getWcagColors(level: WcagLevel): { bg: string; fg: string; border: string } {
  if (level === 'AAA' || level === 'AA') {
    return {
      bg: 'rgba(16, 185, 129, 0.14)',
      fg: '#047857',
      border: 'rgba(16, 185, 129, 0.42)',
    };
  }
  if (level === 'AA Large') {
    return {
      bg: 'rgba(245, 158, 11, 0.16)',
      fg: '#b45309',
      border: 'rgba(245, 158, 11, 0.45)',
    };
  }
  return {
    bg: 'rgba(239, 68, 68, 0.14)',
    fg: '#b91c1c',
    border: 'rgba(239, 68, 68, 0.42)',
  };
}

function renderWcagIcon(level: WcagLevel) {
  if (level === 'AAA' || level === 'AA') return <IconCheck size={14} aria-hidden />;
  if (level === 'AA Large') return <IconAlertTriangle size={14} aria-hidden />;
  return <IconX size={14} aria-hidden />;
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const [config, setConfig] = useState<GlassStudioConfig>(() => createDefaultConfig());
  const [tintInput, setTintInput] = useState<string>(() => createDefaultConfig().tintColor);
  const [activeTab, setActiveTab] = useState<ControlTab>('component');
  const [exportTab, setExportTab] = useState<ExportTab>('css');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);
  const [pointerOffset, setPointerOffset] = useState<{ nx: number; ny: number; active: boolean }>({
    nx: 0,
    ny: 0,
    active: false,
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setPrefersReducedMotion(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const activeScene = getSceneById(config.sceneId);
  const tokens = computeLayerTokens(config);
  const contrast = evaluateGlassContrast(config);
  const stats = getStudioStats(config);
  const cssCode = buildCssExport(config);
  const exportCode = buildExportCode(config, exportTab);
  const htmlCode = buildStandaloneHtml(config, ui.cardPricingTitle);
  const tintValid = isValidHexColor(tintInput);

  const effectiveTiltEnabled = config.tiltEnabled && !prefersReducedMotion;
  const tilt = computeTiltTransform(
    pointerOffset.active ? pointerOffset.nx : 0,
    pointerOffset.active ? pointerOffset.ny : 0,
    {
      tiltEnabled: effectiveTiltEnabled,
      tiltMax: config.tiltMax,
      perspective: config.perspective,
    },
  );

  const ctaTextColor = config.textPolarity === 'light' ? '#0f172a' : '#f8fafc';
  const subtleBorder =
    config.textPolarity === 'light' ? 'rgba(255, 255, 255, 0.22)' : 'rgba(15, 23, 42, 0.16)';
  const subtleFill =
    config.textPolarity === 'light' ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.08)';

  const layer2Offset = config.explodedLayers ? config.layerGap : 0;
  const layer3Offset = config.explodedLayers ? config.layerGap * 1.7 : 0;

  const baseCardStyle: CSSProperties = {
    position: 'relative',
    width: '100%',
    maxWidth: 344,
    boxSizing: 'border-box',
    padding: tokens.radii.padding,
    borderRadius: tokens.radii.outerRadius,
    color: contrast.textColor,
    backgroundColor: tokens.base.background,
    backgroundImage: tokens.base.specularOverlay,
    backdropFilter: tokens.base.backdropFilter,
    WebkitBackdropFilter: tokens.base.backdropFilter,
    borderStyle: 'solid',
    borderWidth: tokens.base.borderWidth,
    borderTopColor: tokens.base.borderTopColor,
    borderRightColor: tokens.base.borderRightColor,
    borderBottomColor: tokens.base.borderBottomColor,
    borderLeftColor: tokens.base.borderLeftColor,
    boxShadow: tokens.base.boxShadow,
    transformStyle: 'preserve-3d',
    transform: config.explodedLayers
      ? `perspective(${config.perspective}px) rotateX(12deg) rotateY(${dir === 'rtl' ? 14 : -14}deg)`
      : pointerOffset.active && effectiveTiltEnabled
        ? tilt.transform
        : 'none',
    transition: pointerOffset.active
      ? 'transform 90ms ease-out, box-shadow 200ms ease'
      : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 220ms ease',
  };

  const innerPanelStyle: CSSProperties = {
    position: 'relative',
    padding: tokens.inner.padding,
    borderRadius: tokens.inner.radius,
    backgroundColor: tokens.inner.background,
    border: `1px solid ${tokens.inner.borderColor}`,
    backdropFilter: tokens.inner.backdropFilter,
    WebkitBackdropFilter: tokens.inner.backdropFilter,
    transform: config.explodedLayers
      ? `translateZ(${layer2Offset}px) translateY(${-Math.round(layer2Offset * 0.25)}px)`
      : 'none',
    boxShadow: config.explodedLayers
      ? '0 14px 28px -12px rgba(2, 6, 23, 0.42)'
      : 'none',
    transition: 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 240ms ease',
  };

  const elevatedCtaStyle: CSSProperties = {
    position: 'relative',
    width: '100%',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: '11px 16px',
    fontWeight: 700,
    fontSize: 14,
    cursor: 'pointer',
    color: ctaTextColor,
    backgroundColor: tokens.elevated.background,
    borderRadius: tokens.elevated.radius,
    border: `1px solid ${tokens.elevated.borderColor}`,
    boxShadow: config.explodedLayers
      ? `${tokens.elevated.boxShadow}, 0 22px 34px -14px rgba(2, 6, 23, 0.55)`
      : tokens.elevated.boxShadow,
    transform: config.explodedLayers
      ? `translateZ(${layer3Offset}px) translateY(${-Math.round(layer3Offset * 0.2)}px)`
      : 'none',
    transition: 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 240ms ease',
  };

  const chipStyle: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '4px 10px',
    borderRadius: tokens.radii.chipRadius,
    fontSize: 12,
    fontWeight: 600,
    backgroundColor: subtleFill,
    border: `1px solid ${subtleBorder}`,
    color: contrast.textColor,
  };

  const layerBadgeStyle: CSSProperties = {
    position: 'absolute',
    top: -10,
    insetInlineEnd: 8,
    padding: '2px 7px',
    borderRadius: 999,
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: '0.02em',
    backgroundColor: '#0f172a',
    color: '#f8fafc',
    border: '1px solid rgba(56, 189, 248, 0.65)',
    pointerEvents: 'none',
    zIndex: 6,
  };

  function updateConfig(patch: Partial<GlassStudioConfig>) {
    setConfig((prev) => ({ ...prev, ...patch }));
  }

  function applyDepthPreset(id: DepthPresetId) {
    const preset = getDepthPresetById(id);
    updateConfig({
      depthPreset: preset.id,
      tintOpacity: preset.tintOpacity,
      blur: preset.blur,
      saturation: preset.saturation,
      borderWidth: preset.borderWidth,
      borderStrength: preset.borderStrength,
    });
  }

  function selectScene(sceneId: SceneId) {
    const scene = getSceneById(sceneId);
    setTintInput(scene.recommendedTint);
    updateConfig({
      sceneId: scene.id,
      textPolarity: scene.recommendedPolarity,
      tintColor: scene.recommendedTint,
      tintOpacity: scene.recommendedPolarity === 'dark' ? 0.64 : 0.56,
    });
  }

  function handleReset() {
    const fresh = createDefaultConfig();
    setConfig(fresh);
    setTintInput(fresh.tintColor);
    setPointerOffset({ nx: 0, ny: 0, active: false });
  }

  function handleTintText(raw: string) {
    setTintInput(raw);
    if (isValidHexColor(raw)) {
      updateConfig({ tintColor: normalizeHex6(raw, config.tintColor) });
    }
  }

  function handleTintPicker(raw: string) {
    const hex = normalizeHex6(raw, config.tintColor);
    setTintInput(hex);
    updateConfig({ tintColor: hex });
  }

  function handleAutoContrast() {
    const best = getRecommendedPolarity(config);
    updateConfig({ textPolarity: best });
  }

  function handleStagePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!effectiveTiltEnabled || config.explodedLayers) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    setPointerOffset({ nx, ny, active: true });
  }

  function handleStagePointerLeave() {
    setPointerOffset({ nx: 0, ny: 0, active: false });
  }

  function renderArchetypeBody(id: ArchetypeId) {
    if (id === 'pricing') {
      return (
        <div className="stack" style={{ gap: 14 }}>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <span style={chipStyle}>
              <IconStarFilled size={12} aria-hidden />
              {ui.cardPricingBadge}
            </span>
            <span style={{ fontSize: 12, color: contrast.mutedTextColor, fontWeight: 600 }}>
              {ui.cardPricingTitle}
            </span>
          </div>

          <div style={innerPanelStyle}>
            {config.explodedLayers && <span style={layerBadgeStyle}>{ui.layerInnerTag}</span>}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 10 }}>
              <span style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums' }}>
                {ui.cardPricingPrice}
              </span>
              <span style={{ fontSize: 13, color: contrast.mutedTextColor }}>
                {ui.cardPricingPeriod}
              </span>
            </div>
            <div className="stack" style={{ gap: 7 }}>
              {[ui.cardPricingFeature1, ui.cardPricingFeature2, ui.cardPricingFeature3].map((feat) => (
                <div key={feat} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <IconCheck size={15} aria-hidden />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>

          <button type="button" style={elevatedCtaStyle}>
            {config.explodedLayers && <span style={layerBadgeStyle}>{ui.layerElevatedTag}</span>}
            <span>{ui.cardPricingCta}</span>
            <IconArrowUpRight size={16} aria-hidden />
          </button>
        </div>
      );
    }

    if (id === 'profile') {
      return (
        <div className="stack" style={{ gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              aria-hidden="true"
              style={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                background: activeScene.accentGradient,
                padding: 2,
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  borderRadius: '50%',
                  backgroundColor: config.textPolarity === 'light' ? '#0f172a' : '#f8fafc',
                  color: config.textPolarity === 'light' ? '#f8fafc' : '#0f172a',
                  display: 'grid',
                  placeItems: 'center',
                  fontWeight: 800,
                  fontSize: 16,
                }}
              >
                MA
              </div>
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 16, lineHeight: 1.2 }}>{ui.cardProfileName}</div>
              <div style={{ fontSize: 13, color: contrast.mutedTextColor }}>{ui.cardProfileRole}</div>
            </div>
          </div>

          <div style={innerPanelStyle}>
            {config.explodedLayers && <span style={layerBadgeStyle}>{ui.layerInnerTag}</span>}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, textAlign: 'center' }}>
              {[
                { label: ui.cardProfileStat1Label, val: ui.cardProfileStat1Val },
                { label: ui.cardProfileStat2Label, val: ui.cardProfileStat2Val },
                { label: ui.cardProfileStat3Label, val: ui.cardProfileStat3Val },
              ].map((stat) => (
                <div key={stat.label}>
                  <div style={{ fontSize: 17, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                    {stat.val}
                  </div>
                  <div style={{ fontSize: 11, color: contrast.mutedTextColor }}>{stat.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button type="button" style={elevatedCtaStyle}>
              {config.explodedLayers && <span style={layerBadgeStyle}>{ui.layerElevatedTag}</span>}
              <span>{ui.cardProfileFollow}</span>
            </button>
            <button
              type="button"
              style={{
                ...chipStyle,
                justifyContent: 'center',
                padding: '10px 12px',
                borderRadius: tokens.radii.buttonRadius,
                cursor: 'pointer',
                fontSize: 14,
              }}
            >
              {ui.cardProfileMessage}
            </button>
          </div>
        </div>
      );
    }

    if (id === 'kpi') {
      return (
        <div className="stack" style={{ gap: 14 }}>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: contrast.mutedTextColor }}>
              {ui.cardKpiTitle}
            </span>
            <span style={chipStyle} dir="ltr">
              {ui.cardKpiDelta}
            </span>
          </div>

          <div style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums' }}>
            {ui.cardKpiValue}
          </div>

          <div style={innerPanelStyle}>
            {config.explodedLayers && <span style={layerBadgeStyle}>{ui.layerInnerTag}</span>}
            <div
              aria-hidden="true"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(8, minmax(0, 1fr))',
                alignItems: 'end',
                gap: 6,
                height: 68,
              }}
            >
              {KPI_SPARKLINE.map((pct, idx) => (
                <div
                  key={idx}
                  style={{
                    height: `${pct}%`,
                    borderRadius: Math.max(3, Math.round(tokens.radii.chipRadius * 0.65)),
                    background:
                      idx === KPI_SPARKLINE.length - 1
                        ? activeScene.accentGradient
                        : subtleBorder,
                  }}
                />
              ))}
            </div>
            <div className="row" style={{ marginTop: 10, fontSize: 12, color: contrast.mutedTextColor }}>
              <span>{ui.cardKpiPeriod}</span>
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>{ui.cardKpiTarget}</span>
            </div>
          </div>

          <button type="button" style={elevatedCtaStyle}>
            {config.explodedLayers && <span style={layerBadgeStyle}>{ui.layerElevatedTag}</span>}
            <span>{ui.cardNotifOpen}</span>
            <IconArrowUpRight size={15} aria-hidden />
          </button>
        </div>
      );
    }

    if (id === 'player') {
      return (
        <div className="stack" style={{ gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              aria-hidden="true"
              style={{
                width: 56,
                height: 56,
                borderRadius: Math.max(6, tokens.radii.innerRadius),
                background: activeScene.accentGradient,
                display: 'grid',
                placeItems: 'center',
                color: '#f8fafc',
                flexShrink: 0,
                boxShadow: '0 8px 18px -6px rgba(2, 6, 23, 0.45)',
              }}
            >
              <IconMusic size={24} aria-hidden />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 16, lineHeight: 1.2 }}>{ui.cardPlayerTrack}</div>
              <div style={{ fontSize: 12, color: contrast.mutedTextColor, marginTop: 2 }}>
                {ui.cardPlayerArtist}
              </div>
            </div>
          </div>

          <div style={innerPanelStyle}>
            {config.explodedLayers && <span style={layerBadgeStyle}>{ui.layerInnerTag}</span>}
            <div
              style={{
                height: 6,
                borderRadius: 999,
                backgroundColor: subtleFill,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: '43%',
                  height: '100%',
                  borderRadius: 999,
                  background: activeScene.accentGradient,
                }}
              />
            </div>
            <div
              className="row"
              dir="ltr"
              style={{ marginTop: 8, fontSize: 11, color: contrast.mutedTextColor, fontVariantNumeric: 'tabular-nums' }}
            >
              <span>{ui.cardPlayerElapsed}</span>
              <span>{ui.cardPlayerDuration}</span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr 1fr', gap: 8, alignItems: 'center' }}>
            <button
              type="button"
              aria-label={ui.cardPlayerPlayAria}
              onClick={() => setIsPlaying((p) => !p)}
              style={{
                ...chipStyle,
                justifyContent: 'center',
                padding: '10px 8px',
                borderRadius: tokens.radii.buttonRadius,
                cursor: 'pointer',
                transform: 'scaleX(-1)',
              }}
            >
              <IconPlayerTrackNext size={16} aria-hidden />
            </button>
            <button
              type="button"
              aria-label={isPlaying ? ui.cardPlayerPauseAria : ui.cardPlayerPlayAria}
              onClick={() => setIsPlaying((p) => !p)}
              style={elevatedCtaStyle}
            >
              {config.explodedLayers && <span style={layerBadgeStyle}>{ui.layerElevatedTag}</span>}
              {isPlaying ? <IconPlayerPause size={18} aria-hidden /> : <IconPlayerPlay size={18} aria-hidden />}
            </button>
            <button
              type="button"
              aria-label={ui.cardPlayerPlayAria}
              onClick={() => setIsPlaying(true)}
              style={{
                ...chipStyle,
                justifyContent: 'center',
                padding: '10px 8px',
                borderRadius: tokens.radii.buttonRadius,
                cursor: 'pointer',
              }}
            >
              <IconPlayerTrackNext size={16} aria-hidden />
            </button>
          </div>
        </div>
      );
    }

    if (id === 'auth') {
      return (
        <div className="stack" style={{ gap: 13 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              aria-hidden="true"
              style={{
                width: 34,
                height: 34,
                borderRadius: Math.max(6, tokens.radii.chipRadius),
                background: activeScene.accentGradient,
                display: 'grid',
                placeItems: 'center',
                color: '#f8fafc',
              }}
            >
              <IconLock size={17} aria-hidden />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16, lineHeight: 1.2 }}>{ui.cardAuthHeading}</div>
              <div style={{ fontSize: 12, color: contrast.mutedTextColor }}>{ui.cardAuthSub}</div>
            </div>
          </div>

          <div style={innerPanelStyle}>
            {config.explodedLayers && <span style={layerBadgeStyle}>{ui.layerInnerTag}</span>}
            <div className="stack" style={{ gap: 9 }}>
              <label className="stack" style={{ gap: 4, fontSize: 12 }}>
                <span>{ui.cardAuthEmailLabel}</span>
                <input
                  type="email"
                  dir="ltr"
                  readOnly
                  value={ui.cardAuthEmailPlaceholder}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '8px 10px',
                    borderRadius: Math.max(4, tokens.radii.chipRadius),
                    border: `1px solid ${subtleBorder}`,
                    backgroundColor: subtleFill,
                    color: contrast.textColor,
                    fontSize: 13,
                  }}
                />
              </label>
              <label className="stack" style={{ gap: 4, fontSize: 12 }}>
                <span>{ui.cardAuthPasswordLabel}</span>
                <input
                  type="password"
                  readOnly
                  value="••••••••••"
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '8px 10px',
                    borderRadius: Math.max(4, tokens.radii.chipRadius),
                    border: `1px solid ${subtleBorder}`,
                    backgroundColor: subtleFill,
                    color: contrast.textColor,
                    fontSize: 13,
                  }}
                />
              </label>
            </div>
          </div>

          <div style={{ textAlign: 'center', fontSize: 11, color: contrast.mutedTextColor }}>
            {ui.cardAuthDivider}
          </div>

          <button type="button" style={elevatedCtaStyle}>
            {config.explodedLayers && <span style={layerBadgeStyle}>{ui.layerElevatedTag}</span>}
            <IconShieldCheck size={16} aria-hidden />
            <span>{ui.cardAuthSubmit}</span>
          </button>
        </div>
      );
    }

    // notification stack archetype
    return (
      <div className="stack" style={{ gap: 14 }}>
        <div className="row" style={{ gap: 8 }}>
          <span style={chipStyle}>
            <IconStack2 size={13} aria-hidden />
            {ui.cardNotifApp}
          </span>
          <span style={{ fontSize: 12, color: contrast.mutedTextColor }}>{ui.cardNotifTime}</span>
        </div>

        <div style={innerPanelStyle}>
          {config.explodedLayers && <span style={layerBadgeStyle}>{ui.layerInnerTag}</span>}
          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{ui.cardNotifTitle}</div>
          <div style={{ fontSize: 13, lineHeight: 1.45, color: contrast.mutedTextColor }}>
            {ui.cardNotifBody}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.25fr', gap: 10 }}>
          <button
            type="button"
            style={{
              ...chipStyle,
              justifyContent: 'center',
              padding: '10px 12px',
              borderRadius: tokens.radii.buttonRadius,
              cursor: 'pointer',
              fontSize: 13,
            }}
          >
            {ui.cardNotifDismiss}
          </button>
          <button type="button" style={elevatedCtaStyle}>
            {config.explodedLayers && <span style={layerBadgeStyle}>{ui.layerElevatedTag}</span>}
            <span>{ui.cardNotifOpen}</span>
          </button>
        </div>
      </div>
    );
  }

  const worstColors = getWcagColors(contrast.worstLevel);
  const formatRatio = (val: number) =>
    formatNumber(lang, val, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const concentricWarningText = ui.concentricWarning.replace(
    '{min}',
    String(tokens.radii.recommendedMinOuter),
  );

  return (
    <div className="split" dir={dir}>
      {/* Left Column: 4-tab Studio Controls */}
      <div className="stack">
        {/* Accessible Control Tab Bar */}
        <div
          className="panel"
          style={{ padding: 8 }}
          role="tablist"
          aria-label={ui.archetypeGroup}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6 }}>
            {CONTROL_TABS.map((tab) => {
              const selected = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={selected ? 'btn primary' : 'btn'}
                  onClick={() => setActiveTab(tab)}
                  style={{ justifyContent: 'center', gap: 6, width: '100%' }}
                >
                  {renderControlTabIcon(tab)}
                  <span>{ui[CONTROL_TAB_KEYS[tab]]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Tab Panel */}
        <div className="panel stack" role="tabpanel">
          {activeTab === 'component' && (
            <>
              <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                <strong className="meta">{ui.archetypeGroup}</strong>
                <button type="button" className="btn" onClick={handleReset}>
                  <IconRestore size={15} aria-hidden />
                  {ui.resetBtn}
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                {CARD_ARCHETYPES.map((arch) => {
                  const selected = config.archetype === arch.id;
                  return (
                    <button
                      key={arch.id}
                      type="button"
                      className={selected ? 'btn primary' : 'btn'}
                      aria-pressed={selected}
                      onClick={() => updateConfig({ archetype: arch.id })}
                      style={{
                        flexDirection: 'column',
                        alignItems: 'flex-start',
                        textAlign: 'start',
                        padding: '10px 12px',
                        height: 'auto',
                        gap: 2,
                      }}
                    >
                      <span style={{ fontWeight: 700, fontSize: 13 }}>{ui[arch.labelKey]}</span>
                    </button>
                  );
                })}
              </div>

              <hr style={{ border: 0, borderTop: '1px solid var(--line, rgba(148,163,184,0.25))', margin: '2px 0' }} />

              <strong className="meta">{ui.sceneGroup}</strong>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                {STUDIO_SCENES.map((scene) => {
                  const selected = config.sceneId === scene.id;
                  return (
                    <button
                      key={scene.id}
                      type="button"
                      className={selected ? 'btn primary' : 'btn'}
                      aria-pressed={selected}
                      onClick={() => selectScene(scene.id)}
                      style={{ justifyContent: 'flex-start', gap: 8, padding: '8px 10px' }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 6,
                          flexShrink: 0,
                          backgroundColor: scene.backgroundColor,
                          backgroundImage: scene.accentGradient,
                          border: '1px solid rgba(255,255,255,0.45)',
                        }}
                      />
                      <span style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {ui[scene.labelKey]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <hr style={{ border: 0, borderTop: '1px solid var(--line, rgba(148,163,184,0.25))', margin: '2px 0' }} />

              <strong className="meta">{ui.depthGroup}</strong>
              <div className="actions">
                {DEPTH_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={config.depthPreset === preset.id ? 'btn primary' : 'btn'}
                    aria-pressed={config.depthPreset === preset.id}
                    onClick={() => applyDepthPreset(preset.id)}
                  >
                    {ui[preset.labelKey]}
                  </button>
                ))}
              </div>

              <hr style={{ border: 0, borderTop: '1px solid var(--line, rgba(148,163,184,0.25))', margin: '2px 0' }} />

              <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                <strong className="meta">{ui.polarityGroup}</strong>
                <button type="button" className="btn" onClick={handleAutoContrast}>
                  <IconSparkles size={15} aria-hidden />
                  {ui.autoContrastBtn}
                </button>
              </div>
              <div className="actions">
                <button
                  type="button"
                  className={config.textPolarity === 'light' ? 'btn primary' : 'btn'}
                  aria-pressed={config.textPolarity === 'light'}
                  onClick={() => updateConfig({ textPolarity: 'light' })}
                >
                  <IconSun size={15} aria-hidden />
                  {ui.polarityLight}
                </button>
                <button
                  type="button"
                  className={config.textPolarity === 'dark' ? 'btn primary' : 'btn'}
                  aria-pressed={config.textPolarity === 'dark'}
                  onClick={() => updateConfig({ textPolarity: 'dark' })}
                >
                  <IconMoon size={15} aria-hidden />
                  {ui.polarityDark}
                </button>
              </div>
            </>
          )}

          {activeTab === 'surface' && (
            <>
              <strong className="meta">{ui.surfaceControlsGroup}</strong>

              <label className="range">
                <span className="row">
                  {ui.blurLabel}
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>{config.blur}px</strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.blurLabel}
                  min={STUDIO_BOUNDS.blur.min}
                  max={STUDIO_BOUNDS.blur.max}
                  step={STUDIO_BOUNDS.blur.step}
                  value={config.blur}
                  onChange={(e) => updateConfig({ blur: Number(e.target.value) })}
                />
              </label>

              <label className="range">
                <span className="row">
                  {ui.saturationLabel}
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatPercent(lang, config.saturation / 100)}
                  </strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.saturationLabel}
                  min={STUDIO_BOUNDS.saturation.min}
                  max={STUDIO_BOUNDS.saturation.max}
                  step={STUDIO_BOUNDS.saturation.step}
                  value={config.saturation}
                  onChange={(e) => updateConfig({ saturation: Number(e.target.value) })}
                />
              </label>

              <label className="range">
                <span className="row">
                  {ui.tintOpacityLabel}
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatPercent(lang, config.tintOpacity)}
                  </strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.tintOpacityLabel}
                  min={STUDIO_BOUNDS.tintOpacity.min}
                  max={STUDIO_BOUNDS.tintOpacity.max}
                  step={STUDIO_BOUNDS.tintOpacity.step}
                  value={config.tintOpacity}
                  onChange={(e) => updateConfig({ tintOpacity: Number(e.target.value) })}
                />
              </label>

              <div className="stack" style={{ gap: 6 }}>
                <span className="meta">{ui.tintColorLabel}</span>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <input
                    type="color"
                    aria-label={ui.tintColorLabel}
                    value={normalizeHex6(config.tintColor)}
                    onChange={(e) => handleTintPicker(e.target.value)}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    aria-label={ui.tintHexLabel}
                    aria-invalid={!tintValid}
                    value={tintInput}
                    onChange={(e) => handleTintText(e.target.value)}
                    style={{ flex: 1, minWidth: 0, maxWidth: 150 }}
                  />
                </div>
                <div className="actions" style={{ gap: 6 }}>
                  {TINT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`${ui.tintColorLabel} ${hex}`}
                      onClick={() => handleTintPicker(hex)}
                      style={{
                        width: 24,
                        height: 24,
                        padding: 0,
                        borderRadius: 999,
                        cursor: 'pointer',
                        backgroundColor: hex,
                        border:
                          normalizeHex6(config.tintColor) === hex
                            ? '2px solid var(--accent, #2563eb)'
                            : '1px solid rgba(148, 163, 184, 0.55)',
                      }}
                    />
                  ))}
                </div>
                {!tintValid && <p role="alert">{ui.errorHexColor}</p>}
              </div>

              <hr style={{ border: 0, borderTop: '1px solid var(--line, rgba(148,163,184,0.25))', margin: '2px 0' }} />

              <strong className="meta">{ui.borderLightGroup}</strong>

              <div className="pair">
                <label className="range">
                  <span className="row">
                    {ui.borderWidthLabel}
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatDecimal(config.borderWidth, 1)}px
                    </strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.borderWidthLabel}
                    min={STUDIO_BOUNDS.borderWidth.min}
                    max={STUDIO_BOUNDS.borderWidth.max}
                    step={STUDIO_BOUNDS.borderWidth.step}
                    value={config.borderWidth}
                    onChange={(e) => updateConfig({ borderWidth: Number(e.target.value) })}
                  />
                </label>

                <label className="range">
                  <span className="row">
                    {ui.borderStrengthLabel}
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatPercent(lang, config.borderStrength)}
                    </strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.borderStrengthLabel}
                    min={STUDIO_BOUNDS.borderStrength.min}
                    max={STUDIO_BOUNDS.borderStrength.max}
                    step={STUDIO_BOUNDS.borderStrength.step}
                    value={config.borderStrength}
                    onChange={(e) => updateConfig({ borderStrength: Number(e.target.value) })}
                  />
                </label>
              </div>

              <label className="range">
                <span className="row">
                  {ui.lightAngleLabel}
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {tokens.light.angle}°
                  </strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.lightAngleLabel}
                  min={STUDIO_BOUNDS.lightAngle.min}
                  max={STUDIO_BOUNDS.lightAngle.max}
                  step={STUDIO_BOUNDS.lightAngle.step}
                  value={config.lightAngle}
                  onChange={(e) => updateConfig({ lightAngle: Number(e.target.value) })}
                />
              </label>

              <div className="actions" style={{ gap: 6 }}>
                {QUICK_LIGHT_ANGLES.map((angle) => (
                  <button
                    key={angle}
                    type="button"
                    className={tokens.light.angle === angle ? 'btn primary' : 'btn'}
                    onClick={() => updateConfig({ lightAngle: angle })}
                    style={{ fontSize: 12, padding: '6px 10px' }}
                  >
                    {ui[QUICK_ANGLE_KEYS[angle]]}
                  </button>
                ))}
              </div>

              <div className="pair" style={{ fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
                <div className="meta">
                  {ui.rimReadoutTop}: <strong dir="ltr">{formatDecimal(tokens.light.topBorderAlpha, 3)}</strong>
                </div>
                <div className="meta">
                  {ui.rimReadoutLeft}: <strong dir="ltr">{formatDecimal(tokens.light.leftBorderAlpha, 3)}</strong>
                </div>
                <div className="meta">
                  {ui.rimReadoutRight}: <strong dir="ltr">{formatDecimal(tokens.light.rightBorderAlpha, 3)}</strong>
                </div>
                <div className="meta">
                  {ui.rimReadoutBottom}: <strong dir="ltr">{formatDecimal(tokens.light.bottomBorderAlpha, 3)}</strong>
                </div>
              </div>
            </>
          )}

          {activeTab === 'geometry' && (
            <>
              <strong className="meta">{ui.geometryGroup}</strong>

              <label className="range">
                <span className="row">
                  {ui.outerRadiusLabel}
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {tokens.radii.outerRadius}px
                  </strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.outerRadiusLabel}
                  min={STUDIO_BOUNDS.outerRadius.min}
                  max={STUDIO_BOUNDS.outerRadius.max}
                  step={STUDIO_BOUNDS.outerRadius.step}
                  value={config.outerRadius}
                  onChange={(e) => updateConfig({ outerRadius: Number(e.target.value) })}
                />
              </label>

              <label className="range">
                <span className="row">
                  {ui.paddingLabel}
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {tokens.radii.padding}px
                  </strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.paddingLabel}
                  min={STUDIO_BOUNDS.padding.min}
                  max={STUDIO_BOUNDS.padding.max}
                  step={STUDIO_BOUNDS.padding.step}
                  value={config.padding}
                  onChange={(e) => updateConfig({ padding: Number(e.target.value) })}
                />
              </label>

              <label className="range">
                <span className="row">
                  {ui.innerPaddingLabel}
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {tokens.radii.innerPadding}px
                  </strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.innerPaddingLabel}
                  min={STUDIO_BOUNDS.innerPadding.min}
                  max={STUDIO_BOUNDS.innerPadding.max}
                  step={STUDIO_BOUNDS.innerPadding.step}
                  value={config.innerPadding}
                  onChange={(e) => updateConfig({ innerPadding: Number(e.target.value) })}
                />
              </label>

              <div
                style={{
                  padding: 10,
                  borderRadius: 12,
                  border: '1px solid var(--line, rgba(148,163,184,0.28))',
                  backgroundColor: 'rgba(148,163,184,0.08)',
                  fontSize: 12,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <div className="meta" style={{ marginBottom: 4 }}>{ui.concentricFormulaLabel}</div>
                <code dir="ltr" style={{ display: 'block', fontWeight: 700, fontSize: 12 }}>
                  inner = max(0, {tokens.radii.outerRadius} - {tokens.radii.padding}) = {tokens.radii.innerRadius}px
                </code>
                <div className="pair" style={{ marginTop: 8, gap: 6 }}>
                  <span className="meta">
                    {ui.concentricChipLabel}: <strong dir="ltr">{tokens.radii.chipRadius}px</strong>
                  </span>
                  <span className="meta">
                    {ui.concentricButtonLabel}: <strong dir="ltr">{tokens.radii.buttonRadius}px</strong>
                  </span>
                  <span className="meta">
                    {ui.concentricOpticalRatio}: <strong dir="ltr">{formatDecimal(tokens.radii.opticalRatio, 2)}</strong>
                  </span>
                </div>
              </div>

              {!tokens.radii.isExactConcentric && (
                <p role="alert" style={{ margin: 0, fontSize: 13 }}>
                  {concentricWarningText}
                </p>
              )}

              <hr style={{ border: 0, borderTop: '1px solid var(--line, rgba(148,163,184,0.25))', margin: '2px 0' }} />

              <strong className="meta">{ui.stageTogglesGroup}</strong>
              <div className="stack" style={{ gap: 8 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 14 }}>
                  <input
                    type="checkbox"
                    checked={config.showGeometryOverlay}
                    onChange={(e) => updateConfig({ showGeometryOverlay: e.target.checked })}
                  />
                  <span>{ui.toggleGeometryOverlay}</span>
                </label>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 14 }}>
                  <input
                    type="checkbox"
                    checked={config.explodedLayers}
                    onChange={(e) => updateConfig({ explodedLayers: e.target.checked })}
                  />
                  <span>{ui.toggleExplodedLayers}</span>
                </label>

                {config.explodedLayers && (
                  <label className="range">
                    <span className="row">
                      {ui.layerGapLabel}
                      <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {config.layerGap}px
                      </strong>
                    </span>
                    <input
                      type="range"
                      aria-label={ui.layerGapLabel}
                      min={STUDIO_BOUNDS.layerGap.min}
                      max={STUDIO_BOUNDS.layerGap.max}
                      step={STUDIO_BOUNDS.layerGap.step}
                      value={config.layerGap}
                      onChange={(e) => updateConfig({ layerGap: Number(e.target.value) })}
                    />
                  </label>
                )}
              </div>

              <hr style={{ border: 0, borderTop: '1px solid var(--line, rgba(148,163,184,0.25))', margin: '2px 0' }} />

              <strong className="meta">{ui.tiltGroup}</strong>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 14 }}>
                <input
                  type="checkbox"
                  checked={config.tiltEnabled}
                  onChange={(e) => updateConfig({ tiltEnabled: e.target.checked })}
                />
                <span>{ui.toggleTilt}</span>
              </label>

              {prefersReducedMotion && (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.reducedMotionNote}
                </p>
              )}

              <div className="pair">
                <label className="range">
                  <span className="row">
                    {ui.tiltMaxLabel}
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {config.tiltMax}°
                    </strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.tiltMaxLabel}
                    min={STUDIO_BOUNDS.tiltMax.min}
                    max={STUDIO_BOUNDS.tiltMax.max}
                    step={STUDIO_BOUNDS.tiltMax.step}
                    value={config.tiltMax}
                    onChange={(e) => updateConfig({ tiltMax: Number(e.target.value) })}
                  />
                </label>

                <label className="range">
                  <span className="row">
                    {ui.perspectiveLabel}
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {config.perspective}px
                    </strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.perspectiveLabel}
                    min={STUDIO_BOUNDS.perspective.min}
                    max={STUDIO_BOUNDS.perspective.max}
                    step={STUDIO_BOUNDS.perspective.step}
                    value={config.perspective}
                    onChange={(e) => updateConfig({ perspective: Number(e.target.value) })}
                  />
                </label>
              </div>
            </>
          )}

          {activeTab === 'export' && (
            <>
              <strong className="meta">{ui.exportGroup}</strong>
              <div className="actions">
                {EXPORT_TABS.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    className={exportTab === tab ? 'btn primary' : 'btn'}
                    aria-pressed={exportTab === tab}
                    onClick={() => setExportTab(tab)}
                  >
                    {ui[EXPORT_TAB_KEYS[tab]]}
                  </button>
                ))}
              </div>

              {exportTab === 'css' && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={config.includeFallback}
                    onChange={(e) => updateConfig({ includeFallback: e.target.checked })}
                  />
                  <span>{ui.includeFallbackLabel}</span>
                </label>
              )}

              <pre
                dir="ltr"
                style={{
                  margin: 0,
                  maxHeight: 280,
                  overflow: 'auto',
                  padding: 12,
                  borderRadius: 12,
                  border: '1px solid var(--line, rgba(148,163,184,0.28))',
                  backgroundColor: 'rgba(15, 23, 42, 0.06)',
                  fontSize: 12,
                  lineHeight: 1.5,
                }}
              >
                <code className="output" dir="ltr" style={{ whiteSpace: 'pre', display: 'block' }}>
                  {exportCode}
                </code>
              </pre>

              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <Copy text={exportCode} common={common}>
                  {ui.copyCodeBtn}
                </Copy>
                <Download
                  common={common}
                  text={cssCode}
                  name="glass-card-studio.css"
                  type="text/css"
                />
                <Download
                  common={common}
                  text={htmlCode}
                  name="glass-card-preview.html"
                  type="text/html"
                />
              </div>

              <p className="meta" style={{ margin: 0, fontSize: 12 }}>
                {ui.downloadHtmlNote}
              </p>
            </>
          )}
        </div>
      </div>

      {/* Right Column: Live Interactive Stage, Stats, WCAG Readability */}
      <div className="stack">
        {/* Stage Header Bar */}
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          <strong className="meta">{ui.stageLabel}</strong>
          <div className="actions" style={{ gap: 6 }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '3px 10px',
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 700,
                backgroundColor: worstColors.bg,
                color: worstColors.fg,
                border: `1px solid ${worstColors.border}`,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {renderWcagIcon(contrast.worstLevel)}
              <span dir="ltr">{formatRatio(contrast.worstRatio)}:1</span>
              <span>{ui[WCAG_LABEL_KEYS[contrast.worstLevel]]}</span>
            </span>
          </div>
        </div>

        {/* Quick Stage View Pills */}
        <div className="actions" style={{ gap: 6 }}>
          <button
            type="button"
            className={config.tiltEnabled ? 'btn primary' : 'btn'}
            aria-pressed={config.tiltEnabled}
            onClick={() => updateConfig({ tiltEnabled: !config.tiltEnabled })}
            style={{ fontSize: 12, padding: '6px 10px' }}
          >
            <IconCube size={14} aria-hidden />
            {ui.toggleTilt}
          </button>
          <button
            type="button"
            className={config.showGeometryOverlay ? 'btn primary' : 'btn'}
            aria-pressed={config.showGeometryOverlay}
            onClick={() => updateConfig({ showGeometryOverlay: !config.showGeometryOverlay })}
            style={{ fontSize: 12, padding: '6px 10px' }}
          >
            <IconAdjustments size={14} aria-hidden />
            {ui.toggleGeometryOverlay}
          </button>
          <button
            type="button"
            className={config.explodedLayers ? 'btn primary' : 'btn'}
            aria-pressed={config.explodedLayers}
            onClick={() => updateConfig({ explodedLayers: !config.explodedLayers })}
            style={{ fontSize: 12, padding: '6px 10px' }}
          >
            <IconStack2 size={14} aria-hidden />
            {ui.toggleExplodedLayers}
          </button>
        </div>

        {/* Live Pure-CSS Scene Stage */}
        <div
          onPointerMove={handleStagePointerMove}
          onPointerLeave={handleStagePointerLeave}
          style={{
            position: 'relative',
            width: '100%',
            minHeight: 380,
            padding: '44px 20px',
            borderRadius: 20,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            boxSizing: 'border-box',
            border: '1px solid var(--line, rgba(148, 163, 184, 0.3))',
            backgroundColor: activeScene.backgroundColor,
            backgroundImage: activeScene.backgroundImage,
            perspective: config.perspective,
          }}
        >
          {/* Floating backdrop orbs for unmistakable frosted refraction */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: '10%',
              insetInlineStart: '9%',
              width: 148,
              height: 148,
              borderRadius: '50%',
              backgroundImage: activeScene.orbPrimary,
              opacity: 0.88,
              pointerEvents: 'none',
            }}
          />
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              bottom: '8%',
              insetInlineEnd: '8%',
              width: 162,
              height: 162,
              borderRadius: 34,
              transform: 'rotate(22deg)',
              backgroundImage: activeScene.orbSecondary,
              opacity: 0.82,
              pointerEvents: 'none',
            }}
          />

          {/* Stacked card container (with ghost cards for Notification archetype) */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: 344,
              paddingTop: config.archetype === 'notification' ? 24 : 0,
              zIndex: 2,
            }}
          >
            {config.archetype === 'notification' && (
              <>
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 24,
                    right: 24,
                    height: 64,
                    borderRadius: tokens.ghostBack2.radius,
                    backgroundColor: tokens.ghostBack2.background,
                    border: `1px solid ${tokens.ghostBack2.borderColor}`,
                    backdropFilter: tokens.inner.backdropFilter,
                    WebkitBackdropFilter: tokens.inner.backdropFilter,
                    transform: config.explodedLayers ? 'translateY(-14px) scale(0.92)' : 'scale(0.94)',
                    transition: 'transform 260ms ease',
                  }}
                />
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    top: 12,
                    left: 12,
                    right: 12,
                    height: 64,
                    borderRadius: tokens.ghostBack1.radius,
                    backgroundColor: tokens.ghostBack1.background,
                    border: `1px solid ${tokens.ghostBack1.borderColor}`,
                    backdropFilter: tokens.inner.backdropFilter,
                    WebkitBackdropFilter: tokens.inner.backdropFilter,
                    transform: config.explodedLayers ? 'translateY(-7px) scale(0.96)' : 'scale(0.97)',
                    transition: 'transform 260ms ease',
                  }}
                />
              </>
            )}

            {/* Primary Layer 1 Glass Card */}
            <article style={baseCardStyle}>
              {config.explodedLayers && <span style={layerBadgeStyle}>{ui.layerBaseTag}</span>}

              {/* Dynamic Pointer Specular Glare Sheen */}
              {effectiveTiltEnabled && pointerOffset.active && !config.explodedLayers && (
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: Math.max(0, tokens.radii.outerRadius - tokens.base.borderWidth),
                    backgroundImage: `radial-gradient(circle at ${tilt.glareX}% ${tilt.glareY}%, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.06) 28%, transparent 62%)`,
                    pointerEvents: 'none',
                  }}
                />
              )}

              {/* Optional Concentric Corner Radius Geometry Overlay */}
              {config.showGeometryOverlay && (
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: -1,
                    borderRadius: tokens.radii.outerRadius,
                    border: '1.5px dashed rgba(56, 189, 248, 0.92)',
                    pointerEvents: 'none',
                    zIndex: 5,
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      inset: tokens.radii.padding,
                      borderRadius: tokens.radii.innerRadius,
                      border: '1.5px dashed rgba(251, 191, 36, 0.95)',
                    }}
                  />
                  <span
                    dir="ltr"
                    style={{
                      position: 'absolute',
                      top: 6,
                      insetInlineStart: 10,
                      padding: '1px 6px',
                      borderRadius: 999,
                      fontSize: 10,
                      fontWeight: 700,
                      backgroundColor: 'rgba(15, 23, 42, 0.85)',
                      color: '#38bdf8',
                    }}
                  >
                    {ui.overlayOuterTag}: {tokens.radii.outerRadius}px
                  </span>
                  <span
                    dir="ltr"
                    style={{
                      position: 'absolute',
                      bottom: 6,
                      insetInlineEnd: 10,
                      padding: '1px 6px',
                      borderRadius: 999,
                      fontSize: 10,
                      fontWeight: 700,
                      backgroundColor: 'rgba(15, 23, 42, 0.85)',
                      color: '#fbbf24',
                    }}
                  >
                    {ui.overlayPadTag}: {tokens.radii.padding}px · {ui.overlayInnerTag}: {tokens.radii.innerRadius}px
                  </span>
                </div>
              )}

              {renderArchetypeBody(config.archetype)}
            </article>
          </div>

          <p
            style={{
              margin: '18px 0 0',
              fontSize: 12,
              textAlign: 'center',
              color:
                activeScene.recommendedPolarity === 'light'
                  ? 'rgba(248, 250, 252, 0.82)'
                  : 'rgba(15, 23, 42, 0.78)',
              zIndex: 2,
            }}
          >
            {config.explodedLayers ? ui.stageHintExploded : ui.stageHintTilt}
          </p>
        </div>

        {/* 4 Summary Stat Tiles */}
        <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(128px, 1fr))' }}>
          <div className="stat">
            <span className="meta">{ui.statInnerRadius}</span>
            <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {stats.innerRadius}px
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statWorstContrast}</span>
            <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatRatio(stats.worstRatio)}:1
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statMidContrast}</span>
            <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatRatio(stats.midRatio)}:1
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statCssBytes}</span>
            <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {stats.cssBytes} {ui.bytesUnit}
            </strong>
          </div>
        </div>

        {/* WCAG 2.1 Contrast Audit Table */}
        <div className="panel stack" style={{ gap: 10 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <strong className="meta">{ui.wcagSectionTitle}</strong>
            <button type="button" className="btn" onClick={handleAutoContrast} style={{ fontSize: 12, padding: '5px 10px' }}>
              <IconSparkles size={14} aria-hidden />
              {ui.autoContrastBtn}
            </button>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.wcagColSample}</th>
                  <th>{ui.wcagColComposited}</th>
                  <th>{ui.wcagColRatio}</th>
                  <th>{ui.wcagColGrade}</th>
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    label: ui.wcagSampleMid,
                    sampleHex: activeScene.midHex,
                    compHex: contrast.midComposited,
                    ratio: contrast.midRatio,
                    level: contrast.midLevel,
                  },
                  {
                    label: ui.wcagSampleLight,
                    sampleHex: activeScene.lightHex,
                    compHex: contrast.lightComposited,
                    ratio: contrast.lightRatio,
                    level: contrast.lightLevel,
                  },
                  {
                    label: ui.wcagSampleDark,
                    sampleHex: activeScene.darkHex,
                    compHex: contrast.darkComposited,
                    ratio: contrast.darkRatio,
                    level: contrast.darkLevel,
                  },
                ].map((row) => {
                  const colors = getWcagColors(row.level);
                  return (
                    <tr key={row.label}>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <span
                            aria-hidden="true"
                            style={{
                              width: 14,
                              height: 14,
                              borderRadius: 4,
                              backgroundColor: row.sampleHex,
                              border: '1px solid rgba(148,163,184,0.5)',
                              flexShrink: 0,
                            }}
                          />
                          <span>{row.label}</span>
                        </span>
                      </td>
                      <td dir="ltr">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <span
                            aria-hidden="true"
                            style={{
                              width: 14,
                              height: 14,
                              borderRadius: 4,
                              backgroundColor: row.compHex,
                              border: '1px solid rgba(148,163,184,0.5)',
                              flexShrink: 0,
                            }}
                          />
                          <code dir="ltr" style={{ fontSize: 12 }}>{row.compHex}</code>
                        </span>
                      </td>
                      <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>
                        {formatRatio(row.ratio)}:1
                      </td>
                      <td>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '2px 8px',
                            borderRadius: 999,
                            fontSize: 12,
                            fontWeight: 700,
                            backgroundColor: colors.bg,
                            color: colors.fg,
                            border: `1px solid ${colors.border}`,
                          }}
                        >
                          {renderWcagIcon(row.level)}
                          <span>{ui[WCAG_LABEL_KEYS[row.level]]}</span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="meta" style={{ margin: 0, fontSize: 12 }}>
            {contrast.aaPass ? ui.wcagPassSummary : ui.wcagFailSummary}
          </p>
        </div>
      </div>
    </div>
  );
}
