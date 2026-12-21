import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconClipboard,
  IconCode,
  IconContrast,
  IconEye,
  IconFocusCentered,
  IconInfoCircle,
  IconPalette,
  IconRefresh,
  IconSparkles,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  BACKDROPS,
  COLOR_PALETTE,
  COLOR_PRESET_ORDER,
  CONFIG_BOUNDS,
  CROSSHAIR_PRESETS,
  DEFAULT_CONFIG,
  analyzeContrastAllMaps,
  buildCrosshairGeometry,
  buildExportFileContent,
  clampConfig,
  decodeCs2ShareCode,
  encodeCs2ShareCode,
  getPresetConfig,
  isValidHexColor,
  normalizeHexColor,
  resolveCrosshairHex,
  type BackdropId,
  type ColorPresetId,
  type ContrastStatus,
  type CrosshairConfig,
  type ExportTabId,
  type PresetId,
} from './crosshair';

function formatNumber(lang: AppProps['lang'], value: number, decimals = 2): string {
  try {
    return new Intl.NumberFormat(lang, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value);
  } catch {
    return value.toFixed(decimals);
  }
}

function formatPercent(lang: AppProps['lang'], fraction: number): string {
  const safe = Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : 0;
  try {
    return new Intl.NumberFormat(lang, {
      style: 'percent',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(safe);
  } catch {
    return `${Math.round(safe * 100)}%`;
  }
}

function getPresetLabel(ui: Record<string, string>, id: PresetId): string {
  switch (id) {
    case 'classic-cyan':
      return ui.presetClassicCyan;
    case 'pro-green-dot':
      return ui.presetProGreenDot;
    case 'crisp-t':
      return ui.presetCrispT;
    case 'high-contrast-white':
      return ui.presetHighContrastWhite;
    case 'valorant-thin':
      return ui.presetValorantThin;
    case 'shotgun-wide':
      return ui.presetShotgunWide;
    case 'minimal-micro':
      return ui.presetMinimalMicro;
    case 'dynamic-spray':
      return ui.presetDynamicSpray;
  }
}

function getBackdropLabel(ui: Record<string, string>, id: BackdropId): string {
  switch (id) {
    case 'dust':
      return ui.backdropDust;
    case 'mirage':
      return ui.backdropMirage;
    case 'night':
      return ui.backdropNight;
    case 'sky':
      return ui.backdropSky;
    case 'grid':
      return ui.backdropGrid;
  }
}

function getColorLabel(ui: Record<string, string>, id: ColorPresetId): string {
  switch (id) {
    case 'green':
      return ui.colorGreen;
    case 'cyan':
      return ui.colorCyan;
    case 'yellow':
      return ui.colorYellow;
    case 'white':
      return ui.colorWhite;
    case 'pink':
      return ui.colorPink;
    case 'red':
      return ui.colorRed;
    case 'custom':
      return ui.colorCustom;
  }
}

function getContrastStatusLabel(ui: Record<string, string>, status: ContrastStatus): string {
  switch (status) {
    case 'excellent':
      return ui.statusExcellent;
    case 'good':
      return ui.statusGood;
    case 'caution':
      return ui.statusCaution;
    case 'poor':
      return ui.statusPoor;
  }
}

function getStatusBadgeStyle(status: ContrastStatus): CSSProperties {
  switch (status) {
    case 'excellent':
      return { background: '#047857', color: '#ffffff' };
    case 'good':
      return { background: '#0f766e', color: '#ffffff' };
    case 'caution':
      return { background: '#b45309', color: '#ffffff' };
    case 'poor':
      return { background: '#b91c1c', color: '#ffffff' };
  }
}

function getBackdropStageStyle(id: BackdropId): CSSProperties {
  switch (id) {
    case 'dust':
      return {
        backgroundColor: '#d9be93',
        backgroundImage: [
          'radial-gradient(circle at 78% 18%, rgba(255, 248, 220, 0.92) 0%, rgba(255, 236, 179, 0.38) 28%, transparent 56%)',
          'linear-gradient(180deg, #ead7b7 0%, #dfc499 48%, #c7a677 50%, #d4b589 72%, #b59264 100%)',
          'linear-gradient(125deg, transparent 58%, rgba(120, 86, 48, 0.28) 58.5%, rgba(92, 66, 36, 0.38) 100%)',
        ].join(', '),
      };
    case 'mirage':
      return {
        backgroundColor: '#a8644c',
        backgroundImage: [
          'radial-gradient(circle at 50% 42%, rgba(242, 198, 162, 0.3) 0%, transparent 58%)',
          'repeating-linear-gradient(0deg, rgba(64, 30, 20, 0.22) 0px, rgba(64, 30, 20, 0.22) 1px, transparent 1px, transparent 22px)',
          'repeating-linear-gradient(90deg, rgba(64, 30, 20, 0.16) 0px, rgba(64, 30, 20, 0.16) 1px, transparent 1px, transparent 44px)',
          'linear-gradient(180deg, #bd775d 0%, #a8644c 52%, #7d4534 100%)',
        ].join(', '),
      };
    case 'night':
      return {
        backgroundColor: '#151c26',
        backgroundImage: [
          'radial-gradient(circle at 50% 35%, rgba(71, 95, 130, 0.42) 0%, rgba(21, 28, 38, 0.9) 62%, #090d14 100%)',
          'linear-gradient(90deg, rgba(0, 0, 0, 0.55) 0%, transparent 24%, transparent 76%, rgba(0, 0, 0, 0.55) 100%)',
          'linear-gradient(180deg, #101722 0%, #1d2736 52%, #0e131b 100%)',
        ].join(', '),
      };
    case 'sky':
      return {
        backgroundColor: '#ebf2f8',
        backgroundImage: [
          'radial-gradient(circle at 50% 42%, rgba(255, 255, 255, 0.98) 0%, rgba(235, 244, 255, 0.88) 42%, rgba(190, 219, 245, 0.78) 100%)',
          'linear-gradient(180deg, #cfe4f7 0%, #edf4fa 55%, #ffffff 100%)',
        ].join(', '),
      };
    case 'grid':
      return {
        backgroundColor: '#2f353d',
        backgroundImage: [
          'linear-gradient(rgba(255, 255, 255, 0.1) 1px, transparent 1px)',
          'linear-gradient(90deg, rgba(255, 255, 255, 0.1) 1px, transparent 1px)',
          'linear-gradient(rgba(255, 255, 255, 0.04) 1px, transparent 1px)',
          'linear-gradient(90deg, rgba(255, 255, 255, 0.04) 1px, transparent 1px)',
          'radial-gradient(circle at 50% 50%, #3a424d 0%, #242930 100%)',
        ].join(', '),
        backgroundSize: '64px 64px, 64px 64px, 16px 16px, 16px 16px, 100% 100%',
      };
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [config, setConfig] = useState<CrosshairConfig>(() => getPresetConfig('classic-cyan'));
  const [activePreset, setActivePreset] = useState<PresetId | null>('classic-cyan');
  const [backdrop, setBackdrop] = useState<BackdropId>('dust');
  const [zoom, setZoom] = useState<1 | 2>(1);
  const [aimFollow, setAimFollow] = useState<boolean>(true);
  const [recoilEnabled, setRecoilEnabled] = useState<boolean>(true);
  const [showSilhouette, setShowSilhouette] = useState<boolean>(true);
  const [exportTab, setExportTab] = useState<ExportTabId>('cs2');

  const [hexDraft, setHexDraft] = useState<string>(DEFAULT_CONFIG.customHex);
  const [hexError, setHexError] = useState<string | null>(null);

  const [decodeInput, setDecodeInput] = useState<string>('');
  const [decodeStatus, setDecodeStatus] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );

  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);
  const [spreadOffset, setSpreadOffset] = useState<number>(0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const spreadRef = useRef<number>(0);
  const firingHeldRef = useRef<boolean>(false);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);

  const updateConfig = useCallback((patch: Partial<CrosshairConfig>) => {
    setActivePreset(null);
    setConfig((prev) => clampConfig({ ...prev, ...patch }));
  }, []);

  const applyPreset = useCallback((presetId: PresetId) => {
    const next = getPresetConfig(presetId);
    setConfig(next);
    setActivePreset(presetId);
    setHexDraft(next.customHex);
    setHexError(null);
    setDecodeStatus(null);
  }, []);

  const resetToDefault = useCallback(() => {
    const next = clampConfig(DEFAULT_CONFIG);
    setConfig(next);
    setActivePreset('classic-cyan');
    setHexDraft(next.customHex);
    setHexError(null);
    setDecodeStatus(null);
    spreadRef.current = 0;
    setSpreadOffset(0);
  }, []);

  // Smooth recoil decay animation loop
  const ensureRecoilLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    lastFrameRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const step = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastFrameRef.current) / 1000));
      lastFrameRef.current = ts;
      if (firingHeldRef.current) {
        spreadRef.current = Math.min(12, spreadRef.current + dt * 28);
      } else {
        spreadRef.current = Math.max(0, spreadRef.current - dt * 26);
      }
      setSpreadOffset(Math.round(spreadRef.current * 10) / 10);
      if (firingHeldRef.current || spreadRef.current > 0.05) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        spreadRef.current = 0;
        setSpreadOffset(0);
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(step);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handleStagePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!aimFollow || !stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      setPointerPos({
        x: Math.min(rect.width - 8, Math.max(8, e.clientX - rect.left)),
        y: Math.min(rect.height - 8, Math.max(8, e.clientY - rect.top)),
      });
    },
    [aimFollow],
  );

  const handleStagePointerLeave = useCallback(() => {
    firingHeldRef.current = false;
    setPointerPos(null);
  }, []);

  const handleStagePointerDown = useCallback(() => {
    if (!recoilEnabled) return;
    firingHeldRef.current = true;
    const kick = config.outerEnabled || config.firingError ? 8.5 : 5.5;
    spreadRef.current = Math.min(14, Math.max(spreadRef.current + kick * 0.65, kick));
    setSpreadOffset(Math.round(spreadRef.current * 10) / 10);
    ensureRecoilLoop();
  }, [config.firingError, config.outerEnabled, ensureRecoilLoop, recoilEnabled]);

  const handleStagePointerUp = useCallback(() => {
    firingHeldRef.current = false;
  }, []);

  const handleHexInputChange = useCallback(
    (raw: string) => {
      setHexDraft(raw);
      const trimmed = raw.trim();
      const candidate = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
      if (isValidHexColor(candidate)) {
        setHexError(null);
        updateConfig({
          colorPreset: 'custom',
          customHex: normalizeHexColor(candidate, config.customHex),
        });
      } else {
        setHexError(ui.customHexError);
      }
    },
    [config.customHex, ui.customHexError, updateConfig],
  );

  const handleDecodeSubmit = useCallback(() => {
    const result = decodeCs2ShareCode(decodeInput);
    if (!result.ok) {
      if (result.error === 'dictionary') {
        setDecodeStatus({ kind: 'error', text: ui.decodeErrDictionary });
      } else if (result.error === 'checksum') {
        setDecodeStatus({ kind: 'error', text: ui.decodeErrChecksum });
      } else {
        setDecodeStatus({ kind: 'error', text: ui.decodeErrFormat });
      }
      return;
    }
    setConfig(result.config);
    setActivePreset(null);
    setHexDraft(result.config.customHex);
    setHexError(null);
    setDecodeStatus({ kind: 'success', text: ui.decodeSuccess });
  }, [decodeInput, ui.decodeErrChecksum, ui.decodeErrDictionary, ui.decodeErrFormat, ui.decodeSuccess]);

  const geometry = useMemo(
    () => buildCrosshairGeometry(config, { spreadOffset, scale: zoom }),
    [config, spreadOffset, zoom],
  );

  const contrastResults = useMemo(() => analyzeContrastAllMaps(config), [config]);
  const hasAnyContrastWarning = useMemo(
    () => contrastResults.some((item) => item.warning),
    [contrastResults],
  );

  const shareCode = useMemo(() => encodeCs2ShareCode(config), [config]);
  const exportArtifact = useMemo(
    () => buildExportFileContent(config, exportTab),
    [config, exportTab],
  );
  const svgPreviewGeometry = useMemo(
    () => buildCrosshairGeometry(config, { spreadOffset: 0, scale: 1 }),
    [config],
  );

  const activeHex = resolveCrosshairHex(config);
  const crosshairSvgSize = zoom === 2 ? 220 : 140;
  const crosshairHalf = crosshairSvgSize / 2;

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      {/* Top 8 Pro Archetype Presets */}
      <section className="panel stack" style={{ gap: '0.75rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
        >
          <span
            className="row"
            style={{ gap: '0.45rem', fontWeight: 700, fontSize: '0.95rem', alignItems: 'center' }}
          >
            <IconSparkles size={18} aria-hidden />
            {ui.presetsTitle}
          </span>
          <button
            type="button"
            className="btn"
            onClick={resetToDefault}
            style={{ fontSize: '0.85rem', padding: '0.35rem 0.7rem' }}
          >
            <IconRefresh size={16} aria-hidden />
            {ui.resetBtn}
          </button>
        </div>

        <div
          className="actions"
          role="group"
          aria-label={ui.presetsTitle}
          style={{ flexWrap: 'wrap', gap: '0.4rem' }}
        >
          {CROSSHAIR_PRESETS.map((preset) => {
            const isSelected = activePreset === preset.id;
            const swatch = resolveCrosshairHex(preset.config);
            return (
              <button
                key={preset.id}
                type="button"
                className={isSelected ? 'btn primary' : 'btn'}
                aria-pressed={isSelected}
                onClick={() => applyPreset(preset.id)}
                style={{ fontSize: '0.82rem', padding: '0.38rem 0.65rem', gap: '0.4rem' }}
              >
                <span
                  aria-hidden
                  style={{
                    display: 'inline-block',
                    width: '0.65rem',
                    height: '0.65rem',
                    borderRadius: '999px',
                    backgroundColor: swatch,
                    border: '1px solid rgba(0, 0, 0, 0.45)',
                    flexShrink: 0,
                  }}
                />
                {getPresetLabel(ui, preset.id)}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split Stage + Precision Controls */}
      <div className="split" style={{ alignItems: 'start', gap: '1.25rem' }}>
        {/* Left: Interactive Multi-Map Preview Stage + Contrast Analyzer */}
        <div className="stack" style={{ gap: '1.25rem', minWidth: 0 }}>
          <section className="panel stack" style={{ gap: '0.85rem', minWidth: 0 }}>
            <div
              className="row"
              style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
            >
              <span
                className="row"
                style={{ gap: '0.45rem', fontWeight: 700, fontSize: '0.98rem', alignItems: 'center' }}
              >
                <IconFocusCentered size={19} aria-hidden />
                {ui.stageTitle}
              </span>
              <div className="actions" role="group" aria-label={ui.zoomLabel} style={{ gap: '0.35rem' }}>
                <button
                  type="button"
                  className={zoom === 1 ? 'btn primary' : 'btn'}
                  aria-pressed={zoom === 1}
                  onClick={() => setZoom(1)}
                  style={{ fontSize: '0.8rem', padding: '0.3rem 0.55rem' }}
                >
                  {ui.zoom1x}
                </button>
                <button
                  type="button"
                  className={zoom === 2 ? 'btn primary' : 'btn'}
                  aria-pressed={zoom === 2}
                  onClick={() => setZoom(2)}
                  style={{ fontSize: '0.8rem', padding: '0.3rem 0.55rem' }}
                >
                  {ui.zoom2x}
                </button>
              </div>
            </div>

            {/* 5 Procedural Map Backdrop Switcher */}
            <div
              className="actions"
              role="group"
              aria-label={ui.backdropLabel}
              style={{ flexWrap: 'wrap', gap: '0.35rem' }}
            >
              {BACKDROPS.map((item) => {
                const selected = backdrop === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={selected ? 'btn primary' : 'btn'}
                    aria-pressed={selected}
                    onClick={() => setBackdrop(item.id)}
                    style={{ fontSize: '0.8rem', padding: '0.32rem 0.58rem', gap: '0.35rem' }}
                  >
                    <span
                      aria-hidden
                      style={{
                        display: 'inline-block',
                        width: '0.7rem',
                        height: '0.7rem',
                        borderRadius: '3px',
                        backgroundColor: item.sampleHex,
                        border: '1px solid rgba(0, 0, 0, 0.35)',
                        flexShrink: 0,
                      }}
                    />
                    {getBackdropLabel(ui, item.id)}
                  </button>
                );
              })}
            </div>

            {/* Stage Behavior Toggles */}
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              <button
                type="button"
                className={aimFollow ? 'btn primary' : 'btn'}
                aria-pressed={aimFollow}
                onClick={() => {
                  setAimFollow((prev) => !prev);
                  setPointerPos(null);
                }}
                style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem' }}
              >
                <IconEye size={15} aria-hidden />
                {ui.toggleAimFollow}
              </button>
              <button
                type="button"
                className={recoilEnabled ? 'btn primary' : 'btn'}
                aria-pressed={recoilEnabled}
                onClick={() => setRecoilEnabled((prev) => !prev)}
                style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem' }}
              >
                <IconSparkles size={15} aria-hidden />
                {ui.toggleRecoil}
              </button>
              <button
                type="button"
                className={showSilhouette ? 'btn primary' : 'btn'}
                aria-pressed={showSilhouette}
                onClick={() => setShowSilhouette((prev) => !prev)}
                style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem' }}
              >
                <IconFocusCentered size={15} aria-hidden />
                {ui.toggleSilhouette}
              </button>
            </div>

            {/* Interactive Stage */}
            <div
              ref={stageRef}
              role="img"
              aria-label={ui.stageAria}
              onPointerMove={handleStagePointerMove}
              onPointerLeave={handleStagePointerLeave}
              onPointerDown={handleStagePointerDown}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerUp}
              style={{
                ...getBackdropStageStyle(backdrop),
                position: 'relative',
                width: '100%',
                minHeight: '300px',
                height: 'clamp(280px, 42vw, 380px)',
                borderRadius: '12px',
                overflow: 'hidden',
                border: '1px solid var(--border, rgba(127,127,127,0.3))',
                cursor: aimFollow ? 'none' : 'crosshair',
                userSelect: 'none',
                touchAction: 'manipulation',
              }}
            >
              {/* Headshot / Target Silhouette Rings */}
              {showSilhouette && (
                <svg
                  viewBox="-160 -120 320 240"
                  aria-hidden
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    pointerEvents: 'none',
                  }}
                >
                  {/* Torso silhouette */}
                  <ellipse
                    cx="0"
                    cy="92"
                    rx={zoom === 2 ? 78 : 48}
                    ry={zoom === 2 ? 92 : 58}
                    fill={backdrop === 'night' || backdrop === 'grid' ? 'rgba(148, 163, 184, 0.22)' : 'rgba(30, 41, 59, 0.2)'}
                    stroke={backdrop === 'night' || backdrop === 'grid' ? 'rgba(226, 232, 240, 0.35)' : 'rgba(15, 23, 42, 0.32)'}
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />
                  {/* Headshot circle */}
                  <circle
                    cx="0"
                    cy="0"
                    r={zoom === 2 ? 32 : 18}
                    fill={backdrop === 'night' || backdrop === 'grid' ? 'rgba(226, 232, 240, 0.14)' : 'rgba(15, 23, 42, 0.14)'}
                    stroke={backdrop === 'night' || backdrop === 'grid' ? 'rgba(226, 232, 240, 0.55)' : 'rgba(15, 23, 42, 0.45)'}
                    strokeWidth="1.5"
                  />
                  {/* Outer calibration rings */}
                  <circle
                    cx="0"
                    cy="0"
                    r={zoom === 2 ? 64 : 38}
                    fill="none"
                    stroke={backdrop === 'night' || backdrop === 'grid' ? 'rgba(226, 232, 240, 0.22)' : 'rgba(15, 23, 42, 0.18)'}
                    strokeWidth="1"
                    strokeDasharray="3 5"
                  />
                </svg>
              )}

              {/* Live Crosshair Reticle SVG (single source of truth geometry) */}
              <svg
                width={crosshairSvgSize}
                height={crosshairSvgSize}
                viewBox={`${-crosshairHalf} ${-crosshairHalf} ${crosshairSvgSize} ${crosshairSvgSize}`}
                aria-hidden
                style={{
                  position: 'absolute',
                  left: pointerPos ? `${pointerPos.x}px` : '50%',
                  top: pointerPos ? `${pointerPos.y}px` : '50%',
                  transform: 'translate(-50%, -50%)',
                  pointerEvents: 'none',
                  overflow: 'visible',
                }}
              >
                {geometry.outlines.map((r) => (
                  <rect
                    key={r.id}
                    x={r.x}
                    y={r.y}
                    width={r.width}
                    height={r.height}
                    fill={r.fill}
                    fillOpacity={r.opacity}
                    shapeRendering="crispEdges"
                  />
                ))}
                {geometry.fills.map((r) => (
                  <rect
                    key={r.id}
                    x={r.x}
                    y={r.y}
                    width={r.width}
                    height={r.height}
                    fill={r.fill}
                    fillOpacity={r.opacity}
                    shapeRendering="crispEdges"
                  />
                ))}
              </svg>

              {/* Compact Bottom HUD */}
              <div
                dir="ltr"
                style={{
                  position: 'absolute',
                  left: '0.65rem',
                  right: '0.65rem',
                  bottom: '0.55rem',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: '0.4rem',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  pointerEvents: 'none',
                }}
              >
                <span
                  style={{
                    background: 'rgba(15, 23, 42, 0.78)',
                    color: '#f8fafc',
                    padding: '0.22rem 0.5rem',
                    borderRadius: '6px',
                  }}
                >
                  {ui.stageHudColor}: {activeHex} · {ui.stageHudGap}: {config.innerGap}
                </span>
                <span
                  style={{
                    background: 'rgba(15, 23, 42, 0.78)',
                    color: '#f8fafc',
                    padding: '0.22rem 0.5rem',
                    borderRadius: '6px',
                  }}
                >
                  {ui.stageHudZoom}: {zoom}x · {ui.stageHudSpread}: +{formatNumber(lang, spreadOffset, 1)} {ui.unitPx}
                </span>
              </div>
            </div>

            <p className="meta" style={{ margin: 0 }}>
              <IconInfoCircle size={15} aria-hidden style={{ verticalAlign: 'text-bottom' }} />{' '}
              {ui.stageTip}
            </p>
          </section>

          {/* Real Contrast Visibility Analyzer across all 5 maps */}
          <section className="panel stack" style={{ gap: '0.75rem', minWidth: 0 }}>
            <div className="stack" style={{ gap: '0.2rem' }}>
              <span
                className="row"
                style={{ gap: '0.45rem', fontWeight: 700, fontSize: '0.96rem', alignItems: 'center' }}
              >
                <IconContrast size={18} aria-hidden />
                {ui.contrastTitle}
              </span>
              <span className="meta">{ui.contrastSubtitle}</span>
            </div>

            {hasAnyContrastWarning ? (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  gap: '0.5rem',
                  alignItems: 'flex-start',
                  padding: '0.6rem 0.75rem',
                  borderRadius: '8px',
                  background: 'rgba(185, 28, 28, 0.1)',
                  border: '1px solid rgba(185, 28, 28, 0.45)',
                  fontSize: '0.85rem',
                }}
              >
                <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0, color: '#b91c1c' }} />
                <span>{ui.contrastWarningBanner}</span>
              </div>
            ) : (
              <div
                style={{
                  display: 'flex',
                  gap: '0.5rem',
                  alignItems: 'center',
                  padding: '0.5rem 0.75rem',
                  borderRadius: '8px',
                  background: 'rgba(4, 120, 87, 0.1)',
                  border: '1px solid rgba(4, 120, 87, 0.38)',
                  fontSize: '0.85rem',
                }}
              >
                <IconCheck size={17} aria-hidden style={{ flexShrink: 0, color: '#047857' }} />
                <span>{ui.contrastAllClear}</span>
              </div>
            )}

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colBackdrop}</th>
                    <th>{ui.colFillRatio}</th>
                    <th>{ui.colEffectiveRatio}</th>
                    <th>{ui.colScore}</th>
                    <th>{ui.colStatus}</th>
                  </tr>
                </thead>
                <tbody>
                  {contrastResults.map((row) => (
                    <tr
                      key={row.backdropId}
                      style={{
                        background:
                          backdrop === row.backdropId ? 'rgba(59, 130, 246, 0.08)' : undefined,
                      }}
                    >
                      <td>
                        <button
                          type="button"
                          onClick={() => setBackdrop(row.backdropId)}
                          style={{
                            all: 'unset',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            fontWeight: backdrop === row.backdropId ? 700 : 500,
                          }}
                        >
                          <span
                            aria-hidden
                            style={{
                              width: '0.9rem',
                              height: '0.9rem',
                              borderRadius: '4px',
                              backgroundColor: row.sampleHex,
                              border: '1px solid rgba(0, 0, 0, 0.3)',
                              display: 'inline-block',
                              flexShrink: 0,
                            }}
                          />
                          {getBackdropLabel(ui, row.backdropId)}
                        </button>
                      </td>
                      <td dir="ltr">{formatNumber(lang, row.fillRatio, 2)}:1</td>
                      <td dir="ltr">
                        <strong>{formatNumber(lang, row.effectiveRatio, 2)}:1</strong>
                      </td>
                      <td dir="ltr">{formatPercent(lang, row.score / 100)}</td>
                      <td>
                        <span
                          style={{
                            ...getStatusBadgeStyle(row.status),
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            padding: '0.18rem 0.5rem',
                            borderRadius: '999px',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {row.warning && <IconAlertTriangle size={12} aria-hidden />}
                          {getContrastStatusLabel(ui, row.status)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Right: Precision Geometry & Palette Controls */}
        <section className="panel stack" style={{ gap: '1rem', minWidth: 0 }}>
          <span
            className="row"
            style={{ gap: '0.45rem', fontWeight: 700, fontSize: '0.98rem', alignItems: 'center' }}
          >
            <IconAdjustments size={19} aria-hidden />
            {ui.controlsTitle}
          </span>

          {/* Color Palette */}
          <div className="stack" style={{ gap: '0.5rem' }}>
            <span
              className="row"
              style={{ gap: '0.35rem', fontSize: '0.88rem', fontWeight: 600, alignItems: 'center' }}
            >
              <IconPalette size={16} aria-hidden />
              {ui.paletteTitle}
            </span>
            <div
              className="actions"
              role="group"
              aria-label={ui.paletteTitle}
              style={{ flexWrap: 'wrap', gap: '0.35rem' }}
            >
              {COLOR_PRESET_ORDER.map((preset) => {
                const selected = config.colorPreset === preset;
                const swatchHex =
                  preset === 'custom' ? config.customHex : COLOR_PALETTE[preset];
                return (
                  <button
                    key={preset}
                    type="button"
                    className={selected ? 'btn primary' : 'btn'}
                    aria-pressed={selected}
                    onClick={() => updateConfig({ colorPreset: preset })}
                    style={{ fontSize: '0.78rem', padding: '0.3rem 0.55rem', gap: '0.35rem' }}
                  >
                    <span
                      aria-hidden
                      style={{
                        display: 'inline-block',
                        width: '0.7rem',
                        height: '0.7rem',
                        borderRadius: '999px',
                        backgroundColor: swatchHex,
                        border: '1px solid rgba(0, 0, 0, 0.4)',
                      }}
                    />
                    {getColorLabel(ui, preset)}
                  </button>
                );
              })}
            </div>

            <div className="pair" style={{ gap: '0.6rem', alignItems: 'end' }}>
              <label style={{ fontSize: '0.82rem' }}>
                {ui.customPickerLabel}
                <input
                  type="color"
                  value={activeHex}
                  onChange={(e) => {
                    const nextHex = normalizeHexColor(e.target.value, config.customHex);
                    setHexDraft(nextHex);
                    setHexError(null);
                    updateConfig({ colorPreset: 'custom', customHex: nextHex });
                  }}
                  style={{ width: '100%', height: '2.3rem', padding: '0.15rem', cursor: 'pointer' }}
                />
              </label>
              <label style={{ fontSize: '0.82rem' }}>
                {ui.customHexLabel}
                <input
                  type="text"
                  dir="ltr"
                  value={hexDraft}
                  placeholder="#00FFAA"
                  maxLength={7}
                  onChange={(e) => handleHexInputChange(e.target.value)}
                />
              </label>
            </div>
            {hexError && (
              <div
                role="alert"
                style={{
                  fontSize: '0.8rem',
                  color: '#b91c1c',
                  display: 'flex',
                  gap: '0.35rem',
                  alignItems: 'center',
                }}
              >
                <IconAlertTriangle size={14} aria-hidden />
                <span>{hexError}</span>
              </div>
            )}
          </div>

          {/* Structure Mode Toggles */}
          <div className="stack" style={{ gap: '0.45rem' }}>
            <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>{ui.togglesLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              <button
                type="button"
                className={config.innerEnabled ? 'btn primary' : 'btn'}
                aria-pressed={config.innerEnabled}
                onClick={() => updateConfig({ innerEnabled: !config.innerEnabled })}
                style={{ fontSize: '0.78rem', padding: '0.3rem 0.58rem' }}
              >
                {ui.toggleInnerLines}
              </button>
              <button
                type="button"
                className={config.tShape ? 'btn primary' : 'btn'}
                aria-pressed={config.tShape}
                onClick={() => updateConfig({ tShape: !config.tShape })}
                style={{ fontSize: '0.78rem', padding: '0.3rem 0.58rem' }}
              >
                {ui.toggleTShape}
              </button>
              <button
                type="button"
                className={config.dotEnabled ? 'btn primary' : 'btn'}
                aria-pressed={config.dotEnabled}
                onClick={() => updateConfig({ dotEnabled: !config.dotEnabled })}
                style={{ fontSize: '0.78rem', padding: '0.3rem 0.58rem' }}
              >
                {ui.toggleDot}
              </button>
              <button
                type="button"
                className={config.outlineEnabled ? 'btn primary' : 'btn'}
                aria-pressed={config.outlineEnabled}
                onClick={() => updateConfig({ outlineEnabled: !config.outlineEnabled })}
                style={{ fontSize: '0.78rem', padding: '0.3rem 0.58rem' }}
              >
                {ui.toggleOutline}
              </button>
              <button
                type="button"
                className={config.outerEnabled ? 'btn primary' : 'btn'}
                aria-pressed={config.outerEnabled}
                onClick={() => updateConfig({ outerEnabled: !config.outerEnabled })}
                style={{ fontSize: '0.78rem', padding: '0.3rem 0.58rem' }}
              >
                {ui.toggleOuterLines}
              </button>
              <button
                type="button"
                className={config.movementError ? 'btn primary' : 'btn'}
                aria-pressed={config.movementError}
                onClick={() => updateConfig({ movementError: !config.movementError })}
                style={{ fontSize: '0.78rem', padding: '0.3rem 0.58rem' }}
              >
                {ui.toggleMovementError}
              </button>
              <button
                type="button"
                className={config.firingError ? 'btn primary' : 'btn'}
                aria-pressed={config.firingError}
                onClick={() => updateConfig({ firingError: !config.firingError })}
                style={{ fontSize: '0.78rem', padding: '0.3rem 0.58rem' }}
              >
                {ui.toggleFiringError}
              </button>
            </div>
          </div>

          {/* Inner Line Sliders */}
          <div className="stack" style={{ gap: '0.55rem' }}>
            <strong style={{ fontSize: '0.86rem' }}>{ui.sectionInner}</strong>
            <Range
              label={ui.labelInnerLength}
              value={config.innerLength}
              min={CONFIG_BOUNDS.innerLength.min}
              max={CONFIG_BOUNDS.innerLength.max}
              step={CONFIG_BOUNDS.innerLength.step}
              onChange={(innerLength) => updateConfig({ innerLength })}
            />
            <Range
              label={ui.labelInnerThickness}
              value={config.innerThickness}
              min={CONFIG_BOUNDS.innerThickness.min}
              max={CONFIG_BOUNDS.innerThickness.max}
              step={CONFIG_BOUNDS.innerThickness.step}
              onChange={(innerThickness) => updateConfig({ innerThickness })}
            />
            <Range
              label={ui.labelInnerGap}
              value={config.innerGap}
              min={CONFIG_BOUNDS.innerGap.min}
              max={CONFIG_BOUNDS.innerGap.max}
              step={CONFIG_BOUNDS.innerGap.step}
              onChange={(innerGap) => updateConfig({ innerGap })}
            />
            <Range
              label={ui.labelOpacity}
              value={config.opacity}
              min={CONFIG_BOUNDS.opacity.min}
              max={CONFIG_BOUNDS.opacity.max}
              step={CONFIG_BOUNDS.opacity.step}
              onChange={(opacity) => updateConfig({ opacity })}
            />
          </div>

          {/* Outline Sliders */}
          {config.outlineEnabled && (
            <div className="stack" style={{ gap: '0.55rem' }}>
              <strong style={{ fontSize: '0.86rem' }}>{ui.sectionOutline}</strong>
              <Range
                label={ui.labelOutlineThickness}
                value={config.outlineThickness}
                min={CONFIG_BOUNDS.outlineThickness.min}
                max={CONFIG_BOUNDS.outlineThickness.max}
                step={CONFIG_BOUNDS.outlineThickness.step}
                onChange={(outlineThickness) => updateConfig({ outlineThickness })}
              />
              <Range
                label={ui.labelOutlineOpacity}
                value={config.outlineOpacity}
                min={CONFIG_BOUNDS.outlineOpacity.min}
                max={CONFIG_BOUNDS.outlineOpacity.max}
                step={CONFIG_BOUNDS.outlineOpacity.step}
                onChange={(outlineOpacity) => updateConfig({ outlineOpacity })}
              />
            </div>
          )}

          {/* Center Dot Sliders */}
          {config.dotEnabled && (
            <div className="stack" style={{ gap: '0.55rem' }}>
              <strong style={{ fontSize: '0.86rem' }}>{ui.sectionDot}</strong>
              <Range
                label={ui.labelDotSize}
                value={config.dotSize}
                min={CONFIG_BOUNDS.dotSize.min}
                max={CONFIG_BOUNDS.dotSize.max}
                step={CONFIG_BOUNDS.dotSize.step}
                onChange={(dotSize) => updateConfig({ dotSize })}
              />
              <Range
                label={ui.labelDotOpacity}
                value={config.dotOpacity}
                min={CONFIG_BOUNDS.dotOpacity.min}
                max={CONFIG_BOUNDS.dotOpacity.max}
                step={CONFIG_BOUNDS.dotOpacity.step}
                onChange={(dotOpacity) => updateConfig({ dotOpacity })}
              />
            </div>
          )}

          {/* Outer Error Line Sliders */}
          {config.outerEnabled && (
            <div className="stack" style={{ gap: '0.55rem' }}>
              <strong style={{ fontSize: '0.86rem' }}>{ui.sectionOuter}</strong>
              <Range
                label={ui.labelOuterLength}
                value={config.outerLength}
                min={CONFIG_BOUNDS.outerLength.min}
                max={CONFIG_BOUNDS.outerLength.max}
                step={CONFIG_BOUNDS.outerLength.step}
                onChange={(outerLength) => updateConfig({ outerLength })}
              />
              <Range
                label={ui.labelOuterThickness}
                value={config.outerThickness}
                min={CONFIG_BOUNDS.outerThickness.min}
                max={CONFIG_BOUNDS.outerThickness.max}
                step={CONFIG_BOUNDS.outerThickness.step}
                onChange={(outerThickness) => updateConfig({ outerThickness })}
              />
              <Range
                label={ui.labelOuterGap}
                value={config.outerGap}
                min={CONFIG_BOUNDS.outerGap.min}
                max={CONFIG_BOUNDS.outerGap.max}
                step={CONFIG_BOUNDS.outerGap.step}
                onChange={(outerGap) => updateConfig({ outerGap })}
              />
              <Range
                label={ui.labelOuterOpacity}
                value={config.outerOpacity}
                min={CONFIG_BOUNDS.outerOpacity.min}
                max={CONFIG_BOUNDS.outerOpacity.max}
                step={CONFIG_BOUNDS.outerOpacity.step}
                onChange={(outerOpacity) => updateConfig({ outerOpacity })}
              />
            </div>
          )}
        </section>
      </div>

      {/* Export Codes & CS2 Share Code Lab */}
      <section className="panel stack" style={{ gap: '1rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}
        >
          <span
            className="row"
            style={{ gap: '0.45rem', fontWeight: 700, fontSize: '1rem', alignItems: 'center' }}
          >
            <IconCode size={19} aria-hidden />
            {ui.exportTitle}
          </span>

          <div
            className="actions"
            role="tablist"
            aria-label={ui.exportTabsAria}
            style={{ flexWrap: 'wrap', gap: '0.35rem' }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={exportTab === 'cs2'}
              className={exportTab === 'cs2' ? 'btn primary' : 'btn'}
              onClick={() => setExportTab('cs2')}
              style={{ fontSize: '0.82rem', padding: '0.35rem 0.65rem' }}
            >
              {ui.tabCs2}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={exportTab === 'valorant'}
              className={exportTab === 'valorant' ? 'btn primary' : 'btn'}
              onClick={() => setExportTab('valorant')}
              style={{ fontSize: '0.82rem', padding: '0.35rem 0.65rem' }}
            >
              {ui.tabValorant}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={exportTab === 'svg'}
              className={exportTab === 'svg' ? 'btn primary' : 'btn'}
              onClick={() => setExportTab('svg')}
              style={{ fontSize: '0.82rem', padding: '0.35rem 0.65rem' }}
            >
              {ui.tabSvg}
            </button>
          </div>
        </div>

        {exportTab === 'valorant' && config.innerGap < 0 && (
          <div className="meta" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconInfoCircle size={15} aria-hidden />
            <span>{ui.valorantGapNote}</span>
          </div>
        )}

        <pre
          dir="ltr"
          className="output"
          style={{
            margin: 0,
            overflowX: 'auto',
            whiteSpace: exportTab === 'valorant' ? 'pre-wrap' : 'pre',
            wordBreak: exportTab === 'valorant' ? 'break-all' : 'normal',
            fontSize: '0.82rem',
            lineHeight: 1.5,
          }}
        >
          {exportArtifact.text}
        </pre>

        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <Copy text={exportArtifact.text} common={common} />
          <Download
            common={common}
            text={exportArtifact.text}
            name={exportArtifact.filename}
            type={exportArtifact.mimeType}
          />
        </div>

        {exportTab === 'svg' && (
          <div className="stack" style={{ gap: '0.45rem' }}>
            <span className="meta">{ui.svgPreviewLabel}</span>
            <div
              role="img"
              aria-label={ui.svgPreviewAria}
              style={{
                width: '128px',
                height: '128px',
                borderRadius: '10px',
                border: '1px solid var(--border, rgba(127,127,127,0.3))',
                backgroundImage:
                  'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
                backgroundSize: '16px 16px',
                backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0',
                backgroundColor: '#f1f5f9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="128" height="128" viewBox="-64 -64 128 128" aria-hidden>
                {svgPreviewGeometry.outlines.map((r) => (
                  <rect
                    key={r.id}
                    x={r.x}
                    y={r.y}
                    width={r.width}
                    height={r.height}
                    fill={r.fill}
                    fillOpacity={r.opacity}
                    shapeRendering="crispEdges"
                  />
                ))}
                {svgPreviewGeometry.fills.map((r) => (
                  <rect
                    key={r.id}
                    x={r.x}
                    y={r.y}
                    width={r.width}
                    height={r.height}
                    fill={r.fill}
                    fillOpacity={r.opacity}
                    shapeRendering="crispEdges"
                  />
                ))}
              </svg>
            </div>
          </div>
        )}

        {/* CS2 Bit-Packed Share Code Encoder & Decoder */}
        <div
          className="stack"
          style={{
            gap: '0.75rem',
            paddingTop: '0.85rem',
            borderTop: '1px solid var(--border, rgba(127,127,127,0.25))',
          }}
        >
          <span
            className="row"
            style={{ gap: '0.45rem', fontWeight: 700, fontSize: '0.96rem', alignItems: 'center' }}
          >
            <IconClipboard size={18} aria-hidden />
            {ui.shareCodeTitle}
          </span>
          <span className="meta">{ui.shareCodeHelp}</span>

          <div
            className="row"
            style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}
          >
            <div className="stack" style={{ gap: '0.25rem', flex: '1 1 240px', minWidth: 0 }}>
              <span className="meta">{ui.shareCodeLabel}</span>
              <code
                className="output"
                dir="ltr"
                style={{
                  display: 'block',
                  overflowX: 'auto',
                  fontSize: '0.92rem',
                  fontWeight: 700,
                }}
              >
                {shareCode}
              </code>
            </div>
            <Copy text={shareCode} common={common} />
          </div>

          <div className="pair" style={{ gap: '0.6rem', alignItems: 'end' }}>
            <label style={{ fontSize: '0.85rem' }}>
              {ui.decodeLabel}
              <input
                type="text"
                dir="ltr"
                value={decodeInput}
                placeholder={ui.decodePlaceholder}
                onChange={(e) => {
                  setDecodeInput(e.target.value);
                  setDecodeStatus(null);
                }}
              />
            </label>
            <button
              type="button"
              className="btn primary"
              onClick={handleDecodeSubmit}
              disabled={!decodeInput.trim()}
            >
              <IconCode size={17} aria-hidden />
              {ui.decodeBtn}
            </button>
          </div>

          {decodeStatus && (
            <div
              role={decodeStatus.kind === 'error' ? 'alert' : 'status'}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.55rem 0.75rem',
                borderRadius: '8px',
                fontSize: '0.84rem',
                background:
                  decodeStatus.kind === 'error'
                    ? 'rgba(185, 28, 28, 0.1)'
                    : 'rgba(4, 120, 87, 0.1)',
                border:
                  decodeStatus.kind === 'error'
                    ? '1px solid rgba(185, 28, 28, 0.45)'
                    : '1px solid rgba(4, 120, 87, 0.4)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                {decodeStatus.kind === 'error' ? (
                  <IconAlertTriangle size={16} aria-hidden />
                ) : (
                  <IconCheck size={16} aria-hidden />
                )}
                {decodeStatus.text}
              </span>
              <button
                type="button"
                className="btn"
                aria-label={ui.dismissAlert}
                onClick={() => setDecodeStatus(null)}
                style={{ padding: '0.2rem 0.4rem' }}
              >
                <IconX size={14} aria-hidden />
              </button>
            </div>
          )}
        </div>
      </section>

      <p className="meta" style={{ margin: 0 }}>
        {ui.privacyNote}
      </p>
    </div>
  );
}
