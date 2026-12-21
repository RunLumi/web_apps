import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconBrightnessHalf,
  IconCheck,
  IconCode,
  IconContrast,
  IconEye,
  IconInfoCircle,
  IconMoon,
  IconPalette,
  IconRefresh,
  IconSparkles,
  IconSun,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DIRECTION_PRESETS,
  NEUMORPH_BOUNDS,
  OUTPUT_TABS,
  PALETTES,
  PREVIEW_MODES,
  SHAPES,
  buildOutputForTab,
  computeNeumorph,
  createDefaultConfig,
  formatDecimal,
  getExportFilename,
  getExportMimeType,
  isValidHexColor,
  normalizeAngle,
  normalizeHex6,
  type NeumorphConfig,
  type OutputTab,
  type PaletteId,
  type PalettePreset,
  type PreviewMode,
  type WcagLevel,
} from './neumorph';

const WCAG_LABEL_KEYS: Record<WcagLevel, string> = {
  AAA: 'wcagLevelAAA',
  AA: 'wcagLevelAA',
  'AA Large': 'wcagLevelAALarge',
  Fail: 'wcagLevelFail',
};

function getWcagBadgeColors(level: WcagLevel): { bg: string; fg: string; border: string } {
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
  if (level === 'AAA' || level === 'AA') {
    return <IconCheck size={14} aria-hidden />;
  }
  if (level === 'AA Large') {
    return <IconAlertTriangle size={14} aria-hidden />;
  }
  return <IconX size={14} aria-hidden />;
}

function formatRatio(lang: AppProps['lang'], ratio: number): string {
  return formatNumber(lang, ratio, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function pointerToAngle(clientX: number, clientY: number, rect: DOMRect): number {
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dx = clientX - cx;
  const dy = clientY - cy;
  const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return normalizeAngle(deg);
}

export default function App({ lang, ui, common }: AppProps) {
  const [config, setConfig] = useState<NeumorphConfig>(() => createDefaultConfig());
  const [activePaletteId, setActivePaletteId] = useState<PaletteId | null>(PALETTES[0].id);
  const [baseInput, setBaseInput] = useState<string>(PALETTES[0].baseColor);
  const [textInput, setTextInput] = useState<string>(PALETTES[0].textColor);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('card');
  const [outputTab, setOutputTab] = useState<OutputTab>('css-vars');

  // Interactive component preview states
  const [cardPressed, setCardPressed] = useState<boolean>(false);
  const [activeButtonIdx, setActiveButtonIdx] = useState<number>(2);
  const [toggleOn, setToggleOn] = useState<boolean>(true);
  const [inputQuery, setInputQuery] = useState<string>('');
  const [musicPlaying, setMusicPlaying] = useState<boolean>(true);
  const [musicTrackIdx, setMusicTrackIdx] = useState<number>(0);

  const dialRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef<boolean>(false);

  const state = computeNeumorph(config);
  const outputCode = buildOutputForTab(state, outputTab);
  const exportFilename = getExportFilename(outputTab);
  const exportMime = getExportMimeType(outputTab);

  const baseValid = isValidHexColor(baseInput);
  const textValid = isValidHexColor(textInput);
  const wcagColors = getWcagBadgeColors(state.contrast.level);

  const isDarkSurface = state.colors.baseLab.L < 0.5;
  const accentColor = isDarkSurface ? '#60a5fa' : '#2563eb';
  const mutedInk = isDarkSurface ? 'rgba(241, 245, 249, 0.72)' : 'rgba(15, 23, 42, 0.66)';

  const scaledPreviewDistance = Math.max(3, Math.round(config.distance * 0.55));
  const scaledPreviewBlur = Math.max(6, Math.round(config.blur * 0.55));
  const insetSmallShadow = `inset ${Math.round(state.vector.lightX * -scaledPreviewDistance)}px ${Math.round(state.vector.lightY * -scaledPreviewDistance)}px ${scaledPreviewBlur}px ${state.colors.darkCss}, inset ${Math.round(state.vector.lightX * scaledPreviewDistance)}px ${Math.round(state.vector.lightY * scaledPreviewDistance)}px ${scaledPreviewBlur}px ${state.colors.lightCss}`;
  const raisedSmallShadow = `${Math.round(state.vector.lightX * -scaledPreviewDistance)}px ${Math.round(state.vector.lightY * -scaledPreviewDistance)}px ${scaledPreviewBlur}px ${state.colors.darkCss}, ${Math.round(state.vector.lightX * scaledPreviewDistance)}px ${Math.round(state.vector.lightY * scaledPreviewDistance)}px ${scaledPreviewBlur}px ${state.colors.lightCss}`;

  const effectiveCardShadow = cardPressed
    ? `inset ${state.vector.shadowX}px ${state.vector.shadowY}px ${config.blur}px ${state.colors.darkCss}, inset ${state.vector.highlightX}px ${state.vector.highlightY}px ${config.blur}px ${state.colors.lightCss}`
    : state.boxShadow;

  function updateConfig(patch: Partial<NeumorphConfig>) {
    setConfig((prev) => ({ ...prev, ...patch }));
  }

  function applyPalette(preset: PalettePreset) {
    setActivePaletteId(preset.id);
    setBaseInput(preset.baseColor);
    setTextInput(preset.textColor);
    setConfig((prev) => ({
      ...prev,
      baseColor: preset.baseColor,
      textColor: preset.textColor,
      intensity: preset.intensity,
      distance: preset.distance,
      blur: preset.blur,
      radius: preset.radius,
    }));
  }

  function handleReset() {
    const def = createDefaultConfig();
    setActivePaletteId(PALETTES[0].id);
    setBaseInput(def.baseColor);
    setTextInput(def.textColor);
    setConfig(def);
    setCardPressed(false);
    setToggleOn(true);
    setMusicPlaying(true);
  }

  function handleBaseText(raw: string) {
    setBaseInput(raw);
    if (isValidHexColor(raw)) {
      setActivePaletteId(null);
      updateConfig({ baseColor: normalizeHex6(raw, config.baseColor) });
    }
  }

  function handleBasePicker(raw: string) {
    const hex = normalizeHex6(raw, config.baseColor);
    setActivePaletteId(null);
    setBaseInput(hex);
    updateConfig({ baseColor: hex });
  }

  function handleTextText(raw: string) {
    setTextInput(raw);
    if (isValidHexColor(raw)) {
      updateConfig({ textColor: normalizeHex6(raw, config.textColor) });
    }
  }

  function handleTextPicker(raw: string) {
    const hex = normalizeHex6(raw, config.textColor);
    setTextInput(hex);
    updateConfig({ textColor: hex });
  }

  function handleAutoInk() {
    const ink = state.contrast.recommendedInk;
    setTextInput(ink);
    updateConfig({ textColor: ink });
  }

  function updateAngleFromPointer(clientX: number, clientY: number) {
    const el = dialRef.current;
    if (!el) return;
    const nextAngle = pointerToAngle(clientX, clientY, el.getBoundingClientRect());
    updateConfig({ angle: nextAngle });
  }

  function handleDialPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    draggingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    updateAngleFromPointer(event.clientX, event.clientY);
  }

  function handleDialPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    updateAngleFromPointer(event.clientX, event.clientY);
  }

  function handleDialPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  const warmthLabel =
    config.warmth === 0
      ? ui.warmthNeutral
      : config.warmth > 0
        ? ui.warmthWarm
        : ui.warmthCool;

  const wcagNoteKey = state.contrast.aaPass
    ? 'wcagPassNote'
    : state.contrast.aaLargePass
      ? 'wcagLargeNote'
      : 'wcagFailNote';

  // SVG Light Vector & Elevation Diagram geometry (220x220 viewBox)
  const cx = 110;
  const cy = 110;
  const orbitR = 76;
  const orbX = cx + state.vector.lightX * orbitR;
  const orbY = cy + state.vector.lightY * orbitR;
  const castMag = 10 + (config.distance / NEUMORPH_BOUNDS.distance.max) * 20;
  const castDx = -state.vector.lightX * castMag;
  const castDy = -state.vector.lightY * castMag;
  const diagramAria = ui.diagramAria.replace('{angle}', String(state.vector.angle));

  const swatchItems = [
    { label: ui.swatchHighlight, hex: state.colors.lightHex, value: state.colors.lightCss },
    ...(config.shape === 'convex' || config.shape === 'concave'
      ? [{ label: ui.swatchFaceLight, hex: state.colors.surfaceLightHex, value: state.colors.surfaceLightHex }]
      : []),
    { label: ui.swatchBase, hex: state.colors.baseHex, value: state.colors.baseHex },
    ...(config.shape === 'convex' || config.shape === 'concave'
      ? [{ label: ui.swatchFaceDark, hex: state.colors.surfaceDarkHex, value: state.colors.surfaceDarkHex }]
      : []),
    { label: ui.swatchShadow, hex: state.colors.darkHex, value: state.colors.darkCss },
  ];

  const musicProgress = musicTrackIdx === 0 ? 64 : musicTrackIdx === 1 ? 38 : 82;

  return (
    <div className="split">
      {/* Left column: Palettes, Surface Controls, Light Vector Dial */}
      <div className="stack">
        {/* Curated Palettes */}
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <strong className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconPalette size={16} aria-hidden />
              {ui.palettesGroup}
            </strong>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRefresh size={15} aria-hidden />
              {ui.resetAll}
            </button>
          </div>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {PALETTES.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePaletteId === preset.id ? 'btn primary' : 'btn'}
                aria-pressed={activePaletteId === preset.id}
                onClick={() => applyPalette(preset)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: 999,
                    backgroundColor: preset.baseColor,
                    border: '1px solid rgba(148, 163, 184, 0.7)',
                    display: 'inline-block',
                    flexShrink: 0,
                  }}
                />
                {ui[preset.labelKey]}
              </button>
            ))}
          </div>
        </div>

        {/* Surface Shape & Light Controls */}
        <div className="panel stack">
          <strong className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <IconAdjustments size={16} aria-hidden />
            {ui.controlsGroup}
          </strong>

          {/* Base & Ink Hex Inputs */}
          <div className="pair">
            <div className="stack" style={{ gap: 6, minWidth: 0 }}>
              <span className="meta">{ui.baseColorLabel}</span>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="color"
                  aria-label={ui.baseColorLabel}
                  value={state.colors.baseHex}
                  onChange={(e) => handleBasePicker(e.target.value)}
                />
                <input
                  type="text"
                  dir="ltr"
                  aria-label={ui.baseHexLabel}
                  aria-invalid={!baseValid}
                  value={baseInput}
                  onChange={(e) => handleBaseText(e.target.value)}
                  style={{ flex: 1, minWidth: 0 }}
                />
              </div>
              {!baseValid && <p role="alert">{ui.errorHexColor}</p>}
            </div>

            <div className="stack" style={{ gap: 6, minWidth: 0 }}>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <span className="meta">{ui.textColorLabel}</span>
                <button
                  type="button"
                  className="btn"
                  onClick={handleAutoInk}
                  style={{ padding: '4px 10px', fontSize: 12 }}
                >
                  <IconSparkles size={14} aria-hidden />
                  {ui.autoInkButton}
                </button>
              </div>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="color"
                  aria-label={ui.textColorLabel}
                  value={state.config.textColor}
                  onChange={(e) => handleTextPicker(e.target.value)}
                />
                <input
                  type="text"
                  dir="ltr"
                  aria-label={ui.textHexLabel}
                  aria-invalid={!textValid}
                  value={textInput}
                  onChange={(e) => handleTextText(e.target.value)}
                  style={{ flex: 1, minWidth: 0 }}
                />
              </div>
              {!textValid && <p role="alert">{ui.errorHexColor}</p>}
            </div>
          </div>

          {(state.colors.isVeryLight || state.colors.isVeryDark) && (
            <p
              className="meta"
              style={{
                margin: 0,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 6,
                padding: '8px 10px',
                borderRadius: 10,
                border: '1px solid var(--line, rgba(148, 163, 184, 0.35))',
              }}
            >
              <IconInfoCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden />
              <span>{state.colors.isVeryLight ? ui.luminanceNoteLight : ui.luminanceNoteDark}</span>
            </p>
          )}

          {/* 4 Surface Shapes */}
          <div className="stack" style={{ gap: 6 }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconBrightnessHalf size={15} aria-hidden />
              {ui.shapeGroup}
            </span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {SHAPES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={config.shape === item.id ? 'btn primary' : 'btn'}
                  aria-pressed={config.shape === item.id}
                  onClick={() => updateConfig({ shape: item.id })}
                >
                  {ui[item.labelKey]}
                </button>
              ))}
            </div>
          </div>

          {/* 4 Light Directions */}
          <div className="stack" style={{ gap: 6 }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconSun size={15} aria-hidden />
              {ui.lightGroup}
            </span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {DIRECTION_PRESETS.map((dir) => (
                <button
                  key={dir.id}
                  type="button"
                  className={state.activeDirection === dir.id ? 'btn primary' : 'btn'}
                  aria-pressed={state.activeDirection === dir.id}
                  onClick={() => updateConfig({ angle: dir.angle })}
                >
                  {ui[dir.labelKey]}
                </button>
              ))}
            </div>
          </div>

          {/* Sliders */}
          <div className="pair">
            <label className="range">
              <span className="row">
                {ui.sizeLabel}
                <strong dir="ltr">{config.size}px</strong>
              </span>
              <input
                type="range"
                aria-label={ui.sizeLabel}
                min={NEUMORPH_BOUNDS.size.min}
                max={NEUMORPH_BOUNDS.size.max}
                step={NEUMORPH_BOUNDS.size.step}
                value={config.size}
                onChange={(e) => updateConfig({ size: Number(e.target.value) })}
              />
            </label>

            <label className="range">
              <span className="row">
                {ui.radiusLabel}
                <strong dir="ltr">{config.radius}px</strong>
              </span>
              <input
                type="range"
                aria-label={ui.radiusLabel}
                min={NEUMORPH_BOUNDS.radius.min}
                max={NEUMORPH_BOUNDS.radius.max}
                step={NEUMORPH_BOUNDS.radius.step}
                value={config.radius}
                onChange={(e) => updateConfig({ radius: Number(e.target.value) })}
              />
            </label>
          </div>

          <div className="pair">
            <label className="range">
              <span className="row">
                {ui.distanceLabel}
                <strong dir="ltr">{config.distance}px</strong>
              </span>
              <input
                type="range"
                aria-label={ui.distanceLabel}
                min={NEUMORPH_BOUNDS.distance.min}
                max={NEUMORPH_BOUNDS.distance.max}
                step={NEUMORPH_BOUNDS.distance.step}
                value={config.distance}
                onChange={(e) => {
                  const nextDist = Number(e.target.value);
                  updateConfig({ distance: nextDist, blur: Math.min(NEUMORPH_BOUNDS.blur.max, nextDist * 2) });
                }}
              />
            </label>

            <label className="range">
              <span className="row">
                {ui.blurLabel}
                <strong dir="ltr">{config.blur}px</strong>
              </span>
              <input
                type="range"
                aria-label={ui.blurLabel}
                min={NEUMORPH_BOUNDS.blur.min}
                max={NEUMORPH_BOUNDS.blur.max}
                step={NEUMORPH_BOUNDS.blur.step}
                value={config.blur}
                onChange={(e) => updateConfig({ blur: Number(e.target.value) })}
              />
            </label>
          </div>

          <div className="pair">
            <label className="range">
              <span className="row">
                {ui.intensityLabel}
                <strong dir="ltr">{formatPercent(lang, config.intensity)}</strong>
              </span>
              <input
                type="range"
                aria-label={ui.intensityLabel}
                min={NEUMORPH_BOUNDS.intensity.min}
                max={NEUMORPH_BOUNDS.intensity.max}
                step={NEUMORPH_BOUNDS.intensity.step}
                value={config.intensity}
                onChange={(e) => updateConfig({ intensity: Number(e.target.value) })}
              />
            </label>

            <label className="range">
              <span className="row">
                {ui.opacityLabel}
                <strong dir="ltr">{formatPercent(lang, config.opacity)}</strong>
              </span>
              <input
                type="range"
                aria-label={ui.opacityLabel}
                min={NEUMORPH_BOUNDS.opacity.min}
                max={NEUMORPH_BOUNDS.opacity.max}
                step={NEUMORPH_BOUNDS.opacity.step}
                value={config.opacity}
                onChange={(e) => updateConfig({ opacity: Number(e.target.value) })}
              />
            </label>
          </div>

          <div className="pair">
            <label className="range">
              <span className="row">
                {ui.angleLabel}
                <strong dir="ltr">{state.vector.angle}°</strong>
              </span>
              <input
                type="range"
                aria-label={ui.angleLabel}
                min={NEUMORPH_BOUNDS.angle.min}
                max={NEUMORPH_BOUNDS.angle.max}
                step={NEUMORPH_BOUNDS.angle.step}
                value={state.vector.angle}
                onChange={(e) => updateConfig({ angle: Number(e.target.value) })}
              />
            </label>

            <label className="range">
              <span className="row">
                {ui.warmthLabel}
                <strong>
                  <span dir="ltr">{config.warmth > 0 ? `+${config.warmth}` : config.warmth}</span>{' '}
                  ({warmthLabel})
                </strong>
              </span>
              <input
                type="range"
                aria-label={ui.warmthLabel}
                min={NEUMORPH_BOUNDS.warmth.min}
                max={NEUMORPH_BOUNDS.warmth.max}
                step={NEUMORPH_BOUNDS.warmth.step}
                value={config.warmth}
                onChange={(e) => updateConfig({ warmth: Number(e.target.value) })}
              />
            </label>
          </div>
        </div>

        {/* Interactive SVG Light Vector & Elevation Diagram */}
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <strong className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconSun size={15} aria-hidden />
              {ui.diagramGroup}
            </strong>
            <span className="meta" dir="ltr">
              {state.vector.angle}° · ({state.vector.shadowX}px, {state.vector.shadowY}px)
            </span>
          </div>

          <div
            ref={dialRef}
            onPointerDown={handleDialPointerDown}
            onPointerMove={handleDialPointerMove}
            onPointerUp={handleDialPointerUp}
            onPointerCancel={handleDialPointerUp}
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              cursor: 'grab',
              touchAction: 'none',
              userSelect: 'none',
              padding: '4px 0',
            }}
          >
            <svg
              role="img"
              aria-label={diagramAria}
              viewBox="0 0 220 220"
              width="210"
              height="210"
              style={{ maxWidth: '100%', height: 'auto', display: 'block' }}
            >
              {/* Outer degree track */}
              <circle
                cx={cx}
                cy={cy}
                r={orbitR}
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.2"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              {/* Cardinal ticks */}
              <line x1={cx} y1={24} x2={cx} y2={34} stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
              <line x1={cx} y1={186} x2={cx} y2={196} stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
              <line x1={24} y1={cy} x2={34} y2={cy} stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
              <line x1={186} y1={cy} x2={196} y2={cy} stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
              <text x={cx} y={17} textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.6">0°</text>
              <text x={208} y={cy + 3.5} textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.6">90°</text>
              <text x={cx} y={211} textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.6">180°</text>
              <text x={11} y={cy + 3.5} textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.6">270°</text>

              {/* Cast shadow projection */}
              <rect
                x={cx - 26 + castDx}
                y={cy - 26 + castDy}
                width="52"
                height="52"
                rx="14"
                fill={state.colors.darkHex}
                opacity="0.88"
                stroke="currentColor"
                strokeOpacity="0.18"
                strokeWidth="1"
              />

              {/* Highlight rim facing light */}
              <rect
                x={cx - 26 - castDx * 0.32}
                y={cy - 26 - castDy * 0.32}
                width="52"
                height="52"
                rx="14"
                fill={state.colors.lightHex}
                opacity="0.82"
              />

              {/* Central sculpted element */}
              <rect
                x={cx - 26}
                y={cy - 26}
                width="52"
                height="52"
                rx="14"
                fill={state.colors.baseHex}
                stroke="currentColor"
                strokeOpacity="0.24"
                strokeWidth="1.2"
              />

              {/* Light ray dashed vector */}
              <line
                x1={orbX}
                y1={orbY}
                x2={cx}
                y2={cy}
                stroke="#f59e0b"
                strokeWidth="2"
                strokeDasharray="4 3"
              />

              {/* Cast shadow direction vector */}
              <line
                x1={cx}
                y1={cy}
                x2={cx + castDx}
                y2={cy + castDy}
                stroke="#64748b"
                strokeWidth="2"
                strokeOpacity="0.85"
              />
              <circle cx={cx + castDx} cy={cy + castDy} r="3.5" fill="#64748b" />

              {/* Draggable sun orb */}
              <circle
                cx={orbX}
                cy={orbY}
                r="11"
                fill="#fbbf24"
                stroke="#92400e"
                strokeWidth="2"
              />
              <circle cx={orbX} cy={orbY} r="4.5" fill="#fef3c7" />
            </svg>
          </div>

          <div className="row" style={{ flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <IconSun size={14} style={{ color: '#d97706' }} aria-hidden />
              {ui.diagramLegendLight}
            </span>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <IconMoon size={14} style={{ color: '#64748b' }} aria-hidden />
              {ui.diagramLegendShadow}
            </span>
          </div>
          <p className="meta" style={{ margin: 0, textAlign: 'center' }}>
            {ui.diagramHint}
          </p>
        </div>
      </div>

      {/* Right column: Live UI Component Kit Stage, Derived Palette, WCAG, Export Code */}
      <div className="stack">
        {/* Component Kit Preview Mode Switcher */}
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          <strong className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <IconEye size={16} aria-hidden />
            {ui.previewGroup}
          </strong>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {PREVIEW_MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                className={previewMode === mode.id ? 'btn primary' : 'btn'}
                aria-pressed={previewMode === mode.id}
                onClick={() => setPreviewMode(mode.id)}
              >
                {ui[mode.labelKey]}
              </button>
            ))}
          </div>
        </div>

        {/* Live Tactile Canvas */}
        <div
          style={{
            width: '100%',
            minHeight: 360,
            padding: '44px 24px',
            borderRadius: 24,
            backgroundColor: state.colors.baseHex,
            color: state.config.textColor,
            border: '1px solid var(--line, rgba(148, 163, 184, 0.25))',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            boxSizing: 'border-box',
            overflow: 'hidden',
            transition: 'background-color 180ms ease',
          }}
        >
          {previewMode === 'card' && (
            <div
              style={{
                width: '100%',
                maxWidth: Math.max(240, Math.min(config.size + 40, 360)),
                minHeight: Math.max(170, Math.min(config.size, 280)),
                padding: 24,
                borderRadius: config.radius,
                background: cardPressed ? state.colors.baseHex : state.background,
                boxShadow: effectiveCardShadow,
                color: state.config.textColor,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 14,
                boxSizing: 'border-box',
                transition: 'box-shadow 180ms ease, border-radius 160ms ease',
              }}
            >
              <div className="stack" style={{ gap: 8 }}>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: mutedInk,
                  }}
                >
                  {ui.cardBadge}
                </span>
                <strong style={{ fontSize: 20, lineHeight: 1.25 }}>{ui.cardTitle}</strong>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: mutedInk }}>
                  {ui.cardBody}
                </p>
              </div>
              <div className="row" style={{ flexWrap: 'wrap', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setCardPressed((p) => !p)}
                  aria-pressed={cardPressed}
                  style={{
                    border: 0,
                    cursor: 'pointer',
                    padding: '9px 18px',
                    borderRadius: Math.max(8, Math.min(config.radius, 999)),
                    background: state.colors.baseHex,
                    color: state.config.textColor,
                    fontWeight: 600,
                    fontSize: 13,
                    boxShadow: cardPressed ? raisedSmallShadow : insetSmallShadow,
                  }}
                >
                  {ui.cardAction}
                </button>
                <span dir="ltr" style={{ fontSize: 12, fontWeight: 600, color: mutedInk }}>
                  {config.radius}px · {config.distance}px
                </span>
              </div>
            </div>
          )}

          {previewMode === 'buttons' && (
            <div className="stack" style={{ alignItems: 'center', gap: 24, width: '100%' }}>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  gap: 20,
                }}
              >
                <button
                  type="button"
                  aria-pressed={activeButtonIdx === 0}
                  onClick={() => setActiveButtonIdx(0)}
                  style={{
                    border: 0,
                    cursor: 'pointer',
                    padding: '14px 26px',
                    borderRadius: config.radius,
                    background: activeButtonIdx === 0 ? state.colors.baseHex : state.background,
                    color: activeButtonIdx === 0 ? accentColor : state.config.textColor,
                    fontWeight: 700,
                    fontSize: 14,
                    boxShadow: activeButtonIdx === 0 ? insetSmallShadow : raisedSmallShadow,
                    transition: 'box-shadow 160ms ease, color 160ms ease',
                  }}
                >
                  {ui.buttonPrimary}
                </button>

                <button
                  type="button"
                  aria-pressed={activeButtonIdx === 1}
                  aria-label={ui.buttonSoft}
                  onClick={() => setActiveButtonIdx(1)}
                  style={{
                    border: 0,
                    cursor: 'pointer',
                    width: 52,
                    height: 52,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 999,
                    background: activeButtonIdx === 1 ? state.colors.baseHex : state.background,
                    color: activeButtonIdx === 1 ? accentColor : state.config.textColor,
                    boxShadow: activeButtonIdx === 1 ? insetSmallShadow : raisedSmallShadow,
                    transition: 'box-shadow 160ms ease, color 160ms ease',
                  }}
                >
                  <IconSparkles size={20} aria-hidden />
                </button>

                <button
                  type="button"
                  aria-pressed={activeButtonIdx === 2}
                  onClick={() => setActiveButtonIdx(2)}
                  style={{
                    border: 0,
                    cursor: 'pointer',
                    padding: '14px 24px',
                    borderRadius: config.radius,
                    background: activeButtonIdx === 2 ? state.colors.baseHex : state.background,
                    color: activeButtonIdx === 2 ? accentColor : state.config.textColor,
                    fontWeight: 700,
                    fontSize: 14,
                    boxShadow: activeButtonIdx === 2 ? insetSmallShadow : raisedSmallShadow,
                    transition: 'box-shadow 160ms ease, color 160ms ease',
                  }}
                >
                  {ui.buttonPressed}
                </button>
              </div>
              <p style={{ margin: 0, fontSize: 13, color: mutedInk, textAlign: 'center' }}>
                {ui.buttonStatusHint}
              </p>
            </div>
          )}

          {previewMode === 'toggle' && (
            <div
              style={{
                width: '100%',
                maxWidth: 320,
                padding: 24,
                borderRadius: config.radius,
                background: state.background,
                boxShadow: state.boxShadow,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
                boxSizing: 'border-box',
              }}
            >
              <div className="stack" style={{ gap: 2 }}>
                <strong style={{ fontSize: 15 }}>{ui.toggleLabel}</strong>
                <span style={{ fontSize: 12, color: mutedInk }}>
                  {toggleOn ? ui.toggleOn : ui.toggleOff}
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={toggleOn}
                aria-label={ui.toggleLabel}
                onClick={() => setToggleOn((v) => !v)}
                style={{
                  position: 'relative',
                  width: 72,
                  height: 38,
                  padding: 4,
                  border: 0,
                  borderRadius: 999,
                  cursor: 'pointer',
                  background: state.colors.baseHex,
                  boxShadow: insetSmallShadow,
                  display: 'flex',
                  alignItems: 'center',
                  flexShrink: 0,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 999,
                    background: toggleOn ? accentColor : state.background,
                    boxShadow: raisedSmallShadow,
                    transform: toggleOn ? 'translateX(34px)' : 'translateX(0px)',
                    transition: 'transform 180ms ease, background-color 180ms ease',
                    display: 'inline-block',
                  }}
                />
              </button>
            </div>
          )}

          {previewMode === 'input' && (
            <div
              style={{
                width: '100%',
                maxWidth: 360,
                padding: 22,
                borderRadius: config.radius,
                background: state.background,
                boxShadow: state.boxShadow,
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
                boxSizing: 'border-box',
              }}
            >
              <label
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: mutedInk,
                }}
              >
                {ui.inputLabel}
              </label>
              <input
                type="text"
                value={inputQuery}
                placeholder={ui.inputPlaceholder}
                aria-label={ui.inputLabel}
                onChange={(e) => setInputQuery(e.target.value)}
                style={{
                  width: '100%',
                  minWidth: 0,
                  border: 0,
                  outline: 'none',
                  padding: '12px 16px',
                  fontSize: 14,
                  borderRadius: Math.max(8, Math.min(config.radius, 999)),
                  background: state.colors.baseHex,
                  color: state.config.textColor,
                  boxShadow: insetSmallShadow,
                  boxSizing: 'border-box',
                }}
              />
              <button
                type="button"
                onClick={() => setInputQuery('')}
                style={{
                  alignSelf: 'flex-end',
                  border: 0,
                  cursor: 'pointer',
                  padding: '10px 20px',
                  borderRadius: Math.max(8, Math.min(config.radius, 999)),
                  background: state.background,
                  color: accentColor,
                  fontWeight: 700,
                  fontSize: 13,
                  boxShadow: raisedSmallShadow,
                }}
              >
                {ui.inputSubmit}
              </button>
            </div>
          )}

          {previewMode === 'music' && (
            <div
              style={{
                width: '100%',
                maxWidth: 300,
                padding: 24,
                borderRadius: config.radius,
                background: state.background,
                boxShadow: state.boxShadow,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 16,
                boxSizing: 'border-box',
              }}
            >
              {/* Sculpted Vinyl Disc */}
              <div
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: 999,
                  background: `radial-gradient(circle at 35% 35%, ${accentColor}, ${state.colors.darkHex})`,
                  boxShadow: raisedSmallShadow,
                  border: `6px solid ${state.colors.baseHex}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <div
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 999,
                    background: state.colors.baseHex,
                    boxShadow: insetSmallShadow,
                  }}
                />
              </div>

              <div style={{ textAlign: 'center' }}>
                <strong style={{ display: 'block', fontSize: 16 }}>{ui.musicTrack}</strong>
                <span style={{ fontSize: 12, color: mutedInk }}>
                  {ui.musicArtist} · {musicPlaying ? ui.musicPlaying : ui.musicPaused}
                </span>
              </div>

              {/* Inset Progress Bar */}
              <div
                aria-hidden="true"
                style={{
                  width: '100%',
                  height: 10,
                  borderRadius: 999,
                  background: state.colors.baseHex,
                  boxShadow: insetSmallShadow,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${musicProgress}%`,
                    height: '100%',
                    borderRadius: 999,
                    background: accentColor,
                    transition: 'width 200ms ease',
                  }}
                />
              </div>

              {/* Transport Controls */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <button
                  type="button"
                  onClick={() => setMusicTrackIdx((i) => (i + 2) % 3)}
                  style={{
                    border: 0,
                    cursor: 'pointer',
                    padding: '10px 14px',
                    borderRadius: 999,
                    background: state.background,
                    color: state.config.textColor,
                    fontSize: 12,
                    fontWeight: 600,
                    boxShadow: raisedSmallShadow,
                  }}
                >
                  {ui.musicPrev}
                </button>
                <button
                  type="button"
                  onClick={() => setMusicPlaying((p) => !p)}
                  aria-pressed={musicPlaying}
                  style={{
                    border: 0,
                    cursor: 'pointer',
                    padding: '12px 20px',
                    borderRadius: 999,
                    background: musicPlaying ? state.colors.baseHex : state.background,
                    color: accentColor,
                    fontSize: 13,
                    fontWeight: 700,
                    boxShadow: musicPlaying ? insetSmallShadow : raisedSmallShadow,
                  }}
                >
                  {musicPlaying ? ui.musicPause : ui.musicPlay}
                </button>
                <button
                  type="button"
                  onClick={() => setMusicTrackIdx((i) => (i + 1) % 3)}
                  style={{
                    border: 0,
                    cursor: 'pointer',
                    padding: '10px 14px',
                    borderRadius: 999,
                    background: state.background,
                    color: state.config.textColor,
                    fontSize: 12,
                    fontWeight: 600,
                    boxShadow: raisedSmallShadow,
                  }}
                >
                  {ui.musicNext}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Key Stats Strip */}
        <div className="pair">
          <div className="stat">
            <span className="meta">{ui.statAngle}</span>
            <strong dir="ltr">{state.vector.angle}°</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statOffset}</span>
            <strong dir="ltr">
              {state.vector.shadowX}px / {state.vector.shadowY}px
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statContrast}</span>
            <strong dir="ltr">
              {formatRatio(lang, state.contrast.ratio)}:1 ({ui[WCAG_LABEL_KEYS[state.contrast.level]]})
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statBaseL}</span>
            <strong dir="ltr">{formatDecimal(state.colors.baseLab.L * 100, 1)}%</strong>
          </div>
        </div>

        {/* Derived OKLab Swatches */}
        <div className="panel stack">
          <strong className="meta">{ui.derivedColorsGroup}</strong>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
              gap: 10,
            }}
          >
            {swatchItems.map((sw) => (
              <div
                key={sw.label}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    height: 36,
                    borderRadius: 10,
                    backgroundColor: sw.hex,
                    border: '1px solid rgba(148, 163, 184, 0.4)',
                  }}
                />
                <span className="meta" style={{ fontSize: 12 }}>
                  {sw.label}
                </span>
                <code className="output" dir="ltr" style={{ fontSize: 11, padding: '2px 6px' }}>
                  {sw.hex}
                </code>
              </div>
            ))}
          </div>
        </div>

        {/* WCAG 2.1 Surface Contrast Checker */}
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <strong className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconContrast size={16} aria-hidden />
              {ui.contrastGroup}
            </strong>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '3px 10px',
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 700,
                backgroundColor: wcagColors.bg,
                color: wcagColors.fg,
                border: `1px solid ${wcagColors.border}`,
              }}
            >
              {renderWcagIcon(state.contrast.level)}
              <span dir="ltr">{formatRatio(lang, state.contrast.ratio)}:1</span>
              <span>{ui[WCAG_LABEL_KEYS[state.contrast.level]]}</span>
            </span>
          </div>

          <div className="table-scroll">
            <table>
              <tbody>
                <tr>
                  <td>{ui.wcagCurrentLabel}</td>
                  <td dir="ltr">{state.contrast.textHex}</td>
                  <td dir="ltr">{formatRatio(lang, state.contrast.ratio)}:1</td>
                  <td>{ui[WCAG_LABEL_KEYS[state.contrast.level]]}</td>
                </tr>
                <tr>
                  <td>{ui.wcagDarkInkLabel}</td>
                  <td dir="ltr">{state.contrast.darkInkHex}</td>
                  <td dir="ltr">{formatRatio(lang, state.contrast.darkInkRatio)}:1</td>
                  <td>{state.contrast.darkInkRatio >= 4.5 ? ui.wcagLevelAA : ui.wcagLevelFail}</td>
                </tr>
                <tr>
                  <td>{ui.wcagLightInkLabel}</td>
                  <td dir="ltr">{state.contrast.lightInkHex}</td>
                  <td dir="ltr">{formatRatio(lang, state.contrast.lightInkRatio)}:1</td>
                  <td>{state.contrast.lightInkRatio >= 4.5 ? ui.wcagLevelAA : ui.wcagLevelFail}</td>
                </tr>
                <tr>
                  <td>{ui.wcagRecommendedLabel}</td>
                  <td dir="ltr">
                    <strong>{state.contrast.recommendedInk}</strong>
                  </td>
                  <td dir="ltr">
                    <strong>{formatRatio(lang, state.contrast.recommendedRatio)}:1</strong>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn"
                      onClick={handleAutoInk}
                      style={{ padding: '4px 10px', fontSize: 12 }}
                    >
                      {ui.autoInkButton}
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="meta" style={{ margin: 0 }}>
            {ui[wcagNoteKey]}
          </p>
        </div>

        {/* Export Code & Design Tokens */}
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <strong className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconCode size={16} aria-hidden />
              {ui.outputGroup}
            </strong>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {OUTPUT_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={outputTab === tab.id ? 'btn primary' : 'btn'}
                  aria-pressed={outputTab === tab.id}
                  onClick={() => setOutputTab(tab.id)}
                >
                  {ui[tab.labelKey]}
                </button>
              ))}
            </div>
          </div>

          <pre
            dir="ltr"
            style={{
              margin: 0,
              padding: 14,
              borderRadius: 12,
              overflowX: 'auto',
              fontSize: 12.5,
              lineHeight: 1.55,
              maxWidth: '100%',
              boxSizing: 'border-box',
              background: 'rgba(15, 23, 42, 0.06)',
              border: '1px solid var(--line, rgba(148, 163, 184, 0.3))',
            }}
          >
            <code dir="ltr">{outputCode}</code>
          </pre>

          {outputTab === 'tailwind' && (
            <p className="meta" style={{ margin: 0 }}>
              {ui.tailwindHint}
            </p>
          )}

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <Copy text={outputCode} common={common}>
              {ui.copyCode}
            </Copy>
            <Download text={outputCode} name={exportFilename} type={exportMime} common={common} />
          </div>
        </div>
      </div>
    </div>
  );
}
