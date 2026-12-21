import { useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconArrowsLeftRight,
  IconCircleCheck,
  IconCode,
  IconContrast,
  IconDownload,
  IconEye,
  IconPalette,
  IconPhoto,
  IconPlus,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconWaveSine,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BOUNDS,
  COLOR_SPACES,
  COMPASS_ANGLES,
  GRADIENT_PRESETS,
  GRADIENT_TYPES,
  HUE_METHODS,
  PNG_PRESETS,
  RADIAL_SHAPES,
  RADIAL_SIZES,
  addStopAt,
  applyPreset,
  auditGradientContrast,
  buildGradientValue,
  buildLightnessCurves,
  buildResampledCssGradient,
  clamp,
  createDefaultConfig,
  distributeStops,
  duplicateStop,
  generateCssExport,
  generateSvgExport,
  generateTailwindExport,
  isPolarSpace,
  isValidHex,
  normalizeHex,
  removeStop,
  reverseStops,
  roundTo,
  sampleGradientAt,
  sortStops,
  type ColorSpace,
  type ContrastRating,
  type ExportTab,
  type GradientConfig,
  type GradientPreset,
  type GradientType,
  type HueMethod,
  type LightnessCurveResult,
  type PngPreset,
  type RadialShape,
  type RadialSize,
} from './gradient';

const TYPE_KEYS: Record<GradientType, string> = {
  linear: 'typeLinear',
  radial: 'typeRadial',
  conic: 'typeConic',
};

const SPACE_KEYS: Record<ColorSpace, string> = {
  srgb: 'spaceSrgb',
  oklab: 'spaceOklab',
  oklch: 'spaceOklch',
  hsl: 'spaceHsl',
  lab: 'spaceLab',
};

const HUE_KEYS: Record<HueMethod, string> = {
  shorter: 'hueShorter',
  longer: 'hueLonger',
};

const SHAPE_KEYS: Record<RadialShape, string> = {
  ellipse: 'shapeEllipse',
  circle: 'shapeCircle',
};

const SIZE_KEYS: Record<RadialSize, string> = {
  'farthest-corner': 'sizeFarthestCorner',
  'closest-side': 'sizeClosestSide',
  'closest-corner': 'sizeClosestCorner',
  'farthest-side': 'sizeFarthestSide',
};

const TAB_KEYS: Record<ExportTab, string> = {
  css: 'tabCss',
  tailwind: 'tabTailwind',
  svg: 'tabSvg',
};

const CHECKERBOARD_BG =
  'repeating-conic-gradient(#cbd5e1 0% 25%, #f8fafc 0% 50%) 50% / 16px 16px';

function badgeStyle(tone: 'pass' | 'warn' | 'fail' | 'neutral'): CSSProperties {
  const map = {
    pass: {
      background: 'rgba(16, 185, 129, 0.14)',
      color: '#047857',
      border: '1px solid rgba(16, 185, 129, 0.4)',
    },
    warn: {
      background: 'rgba(245, 158, 11, 0.16)',
      color: '#92400e',
      border: '1px solid rgba(245, 158, 11, 0.45)',
    },
    fail: {
      background: 'rgba(239, 68, 68, 0.14)',
      color: '#b91c1c',
      border: '1px solid rgba(239, 68, 68, 0.4)',
    },
    neutral: {
      background: 'rgba(100, 116, 139, 0.14)',
      color: 'inherit',
      border: '1px solid rgba(100, 116, 139, 0.35)',
    },
  };
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    paddingBlock: 3,
    paddingInline: 9,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 600,
    whiteSpace: 'nowrap',
    ...map[tone],
  };
}

function getWcagLabel(rating: ContrastRating, ui: Record<string, string>): { label: string; tone: 'pass' | 'warn' | 'fail' } {
  if (rating.aaa) return { label: ui.badgePassAaa, tone: 'pass' };
  if (rating.aa) return { label: ui.badgePassAa, tone: 'pass' };
  if (rating.aaLarge) return { label: ui.badgePassAaLarge, tone: 'warn' };
  return { label: ui.badgeFail, tone: 'fail' };
}

function formatRatio(lang: AppProps['lang'], ratio: number, suffix: string): string {
  return `${formatNumber(lang, ratio, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${suffix}`;
}

function renderGradientToCanvas(config: GradientConfig, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const sampleStops = (count: number) => {
    const ordered = sortStops(config.stops);
    const minP = config.repeating ? (ordered[0]?.position ?? 0) : 0;
    const maxP = config.repeating ? (ordered[ordered.length - 1]?.position ?? 100) : 100;
    const list: { offset: number; color: string }[] = [];
    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1);
      const pos = minP + (maxP - minP) * t;
      const s = sampleGradientAt(ordered, pos, config.colorSpace, config.hueMethod);
      list.push({
        offset: clamp(t, 0, 1),
        color: `rgba(${s.rgb.r}, ${s.rgb.g}, ${s.rgb.b}, ${roundTo(s.alpha, 3)})`,
      });
    }
    return list;
  };

  if (config.type === 'linear') {
    const rad = ((config.angle - 90) * Math.PI) / 180;
    const halfDiag =
      Math.abs((width / 2) * Math.cos(rad)) + Math.abs((height / 2) * Math.sin(rad));
    const cx = width / 2;
    const cy = height / 2;
    const x0 = cx - Math.cos(rad) * halfDiag;
    const y0 = cy - Math.sin(rad) * halfDiag;
    const x1 = cx + Math.cos(rad) * halfDiag;
    const y1 = cy + Math.sin(rad) * halfDiag;
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const s of sampleStops(33)) grad.addColorStop(s.offset, s.color);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return canvas;
  }

  if (config.type === 'radial') {
    const cx = (config.posX / 100) * width;
    const cy = (config.posY / 100) * height;
    const dxNear = Math.min(cx, width - cx);
    const dyNear = Math.min(cy, height - cy);
    const dxFar = Math.max(cx, width - cx);
    const dyFar = Math.max(cy, height - cy);
    let r = Math.hypot(dxFar, dyFar);
    if (config.radialSize === 'closest-side') r = Math.min(dxNear, dyNear);
    else if (config.radialSize === 'farthest-side') r = Math.max(dxFar, dyFar);
    else if (config.radialSize === 'closest-corner') r = Math.hypot(dxNear, dyNear);
    const safeR = Math.max(8, r);
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, safeR);
    for (const s of sampleStops(33)) grad.addColorStop(s.offset, s.color);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return canvas;
  }

  // Conic gradient
  const cx = (config.posX / 100) * width;
  const cy = (config.posY / 100) * height;
  const startRad = ((config.angle - 90) * Math.PI) / 180;
  if (typeof ctx.createConicGradient === 'function') {
    const grad = ctx.createConicGradient(startRad, cx, cy);
    for (const s of sampleStops(49)) grad.addColorStop(s.offset, s.color);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else {
    const radius = Math.hypot(width, height) * 1.2;
    const slices = 180;
    const ordered = sortStops(config.stops);
    for (let i = 0; i < slices; i += 1) {
      const a0 = startRad + (i / slices) * Math.PI * 2;
      const a1 = startRad + ((i + 1.1) / slices) * Math.PI * 2;
      const s = sampleGradientAt(ordered, (i / (slices - 1)) * 100, config.colorSpace, config.hueMethod);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, a0, a1);
      ctx.closePath();
      ctx.fillStyle = `rgba(${s.rgb.r}, ${s.rgb.g}, ${s.rgb.b}, ${roundTo(s.alpha, 3)})`;
      ctx.fill();
    }
  }
  return canvas;
}

function AngleDial({
  angle,
  ariaLabel,
  onChange,
}: {
  angle: number;
  ariaLabel: string;
  onChange: (next: number) => void;
}) {
  const dialRef = useRef<SVGSVGElement | null>(null);

  function updateFromPointer(e: PointerEvent<SVGSVGElement>) {
    const el = dialRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;
    onChange(Math.round(deg) % 360);
  }

  const rad = ((angle - 90) * Math.PI) / 180;
  const r = 24;
  const hx = 34 + Math.cos(rad) * r;
  const hy = 34 + Math.sin(rad) * r;

  return (
    <svg
      ref={dialRef}
      width={68}
      height={68}
      viewBox="0 0 68 68"
      role="img"
      aria-label={ariaLabel}
      style={{
        display: 'block',
        flexShrink: 0,
        cursor: 'grab',
        touchAction: 'none',
        userSelect: 'none',
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromPointer(e);
      }}
      onPointerMove={(e) => {
        if (e.buttons !== 1) return;
        updateFromPointer(e);
      }}
    >
      <circle cx={34} cy={34} r={30} fill="none" stroke="currentColor" strokeOpacity={0.25} strokeWidth={2} />
      <line x1={34} y1={34} x2={hx} y2={hy} stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" />
      <circle cx={34} cy={34} r={3} fill="currentColor" fillOpacity={0.5} />
      <circle cx={hx} cy={hy} r={5.5} fill="#0f766e" stroke="#ffffff" strokeWidth={2} />
    </svg>
  );
}

function LightnessCurveChart({
  curve,
  ariaLabel,
  peakLabel,
  unitPercent,
  lang,
}: {
  curve: LightnessCurveResult;
  ariaLabel: string;
  peakLabel: string;
  unitPercent: string;
  lang: AppProps['lang'];
}) {
  const width = 460;
  const height = 164;
  const padL = 38;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toX = (pos: number) => padL + (pos / 100) * plotW;
  const toY = (lPct: number) => padT + (1 - clamp(lPct, 0, 100) / 100) * plotH;

  const okPath = curve.samples
    .map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(s.pos).toFixed(1)} ${toY(s.oklabL).toFixed(1)}`)
    .join(' ');
  const srgbPath = curve.samples
    .map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(s.pos).toFixed(1)} ${toY(s.srgbL).toFixed(1)}`)
    .join(' ');

  const peakSample =
    curve.samples.reduce((best, item) =>
      Math.abs(item.oklabL - item.srgbL) > Math.abs(best.oklabL - best.srgbL) ? item : best,
    ) ?? curve.samples[0];
  const peakX = toX(peakSample.pos);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ariaLabel}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {[0, 25, 50, 75, 100].map((tick) => {
        const y = toY(tick);
        return (
          <g key={tick}>
            <line
              x1={padL}
              y1={y}
              x2={width - padR}
              y2={y}
              stroke="currentColor"
              strokeOpacity={0.12}
              strokeWidth={1}
            />
            <text
              x={padL - 6}
              y={y + 4}
              textAnchor="end"
              fill="currentColor"
              fillOpacity={0.62}
              fontSize={10}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {formatNumber(lang, tick)}
            </text>
          </g>
        );
      })}

      {[0, 25, 50, 75, 100].map((tick) => (
        <text
          key={tick}
          x={toX(tick)}
          y={height - 6}
          textAnchor="middle"
          fill="currentColor"
          fillOpacity={0.62}
          fontSize={10}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {formatNumber(lang, tick)}
          {unitPercent}
        </text>
      ))}

      {curve.maxDeltaL >= 1 && (
        <line
          x1={peakX}
          y1={padT}
          x2={peakX}
          y2={height - padB}
          stroke="#d97706"
          strokeOpacity={0.55}
          strokeWidth={1.2}
          strokeDasharray="3 3"
        />
      )}

      <path
        d={srgbPath}
        fill="none"
        stroke="#64748b"
        strokeWidth={2}
        strokeDasharray="5 4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={okPath}
        fill="none"
        stroke="#0f766e"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {curve.maxDeltaL >= 1 && (
        <>
          <circle cx={peakX} cy={toY(peakSample.srgbL)} r={3.5} fill="#64748b" />
          <circle cx={peakX} cy={toY(peakSample.oklabL)} r={3.8} fill="#0f766e" />
          <text
            x={clamp(peakX, padL + 42, width - padR - 42)}
            y={padT - 4}
            textAnchor="middle"
            fill="#b45309"
            fontSize={10}
            fontWeight={600}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {peakLabel} {formatNumber(lang, curve.deadZonePeakPos)}
            {unitPercent}
          </text>
        </>
      )}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [config, setConfig] = useState<GradientConfig>(() => createDefaultConfig());
  const [selectedId, setSelectedId] = useState<string>(() => config.stops[0].id);
  const [hexDraft, setHexDraft] = useState<string>(() => config.stops[0].color);
  const [exportTab, setExportTab] = useState<ExportTab>('css');
  const [compareSrgb, setCompareSrgb] = useState<boolean>(false);
  const [pngStatus, setPngStatus] = useState<{ tone: 'pass' | 'fail'; message: string } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  const orderedStops = useMemo(() => sortStops(config.stops), [config.stops]);
  const selectedStop =
    orderedStops.find((s) => s.id === selectedId) ?? orderedStops[0];

  const hexValid = isValidHex(hexDraft);
  const activePreviewGradient = useMemo(
    () =>
      compareSrgb
        ? buildResampledCssGradient(config, 'srgb', 21)
        : buildGradientValue(config),
    [config, compareSrgb],
  );
  const stopBarGradient = useMemo(
    () =>
      buildResampledCssGradient(
        { ...config, type: 'linear', angle: 90, repeating: false },
        config.colorSpace,
        21,
      ),
    [config],
  );
  const stripSrgbGradient = useMemo(
    () =>
      buildResampledCssGradient(
        { ...config, type: 'linear', angle: 90, repeating: false },
        'srgb',
        25,
      ),
    [config],
  );
  const stripActiveGradient = useMemo(
    () =>
      buildResampledCssGradient(
        { ...config, type: 'linear', angle: 90, repeating: false },
        config.colorSpace,
        25,
      ),
    [config],
  );

  const lightnessCurve = useMemo(() => buildLightnessCurves(orderedStops, 41), [orderedStops]);
  const contrastAudit = useMemo(() => auditGradientContrast(config, 21), [config]);

  const cssCode = useMemo(() => generateCssExport(config), [config]);
  const tailwindCode = useMemo(() => generateTailwindExport(config), [config]);
  const svgCode = useMemo(() => generateSvgExport(config, 1200, 630), [config]);

  const activeExportText =
    exportTab === 'css' ? cssCode : exportTab === 'tailwind' ? tailwindCode : svgCode;
  const activeExportFile =
    exportTab === 'css' ? 'gradient.css' : exportTab === 'tailwind' ? 'gradient-tailwind.css' : 'gradient.svg';
  const activeExportMime = exportTab === 'svg' ? 'image/svg+xml' : 'text/css';

  const hasTransparency = orderedStops.some((s) => s.alpha < 0.999);
  const polarActive = isPolarSpace(config.colorSpace);

  function selectStop(id: string, stopsList = config.stops) {
    const found = stopsList.find((s) => s.id === id) ?? stopsList[0];
    if (!found) return;
    setSelectedId(found.id);
    setHexDraft(found.color);
  }

  function updateConfig(patch: Partial<GradientConfig>) {
    setConfig((prev) => ({ ...prev, ...patch }));
  }

  function updateStop(id: string, patch: Partial<GradientConfig['stops'][number]>) {
    setConfig((prev) => ({
      ...prev,
      stops: sortStops(prev.stops.map((s) => (s.id === id ? { ...s, ...patch } : s))),
    }));
  }

  function handlePreset(preset: GradientPreset) {
    const next = applyPreset(preset);
    setConfig(next);
    setSelectedId(next.stops[0].id);
    setHexDraft(next.stops[0].color);
    setCompareSrgb(false);
    setPngStatus(null);
  }

  function handleReset() {
    const fresh = createDefaultConfig();
    setConfig(fresh);
    setSelectedId(fresh.stops[0].id);
    setHexDraft(fresh.stops[0].color);
    setCompareSrgb(false);
    setExportTab('css');
    setPngStatus(null);
  }

  function getPercentFromClientX(clientX: number): number {
    const el = barRef.current;
    if (!el) return 50;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return 50;
    return clamp(Math.round(((clientX - rect.left) / rect.width) * 100), 0, 100);
  }

  function handleBarPointerDown(e: PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).dataset.stopHandle === 'true') return;
    if (config.stops.length >= BOUNDS.maxStops) return;
    const pos = getPercentFromClientX(e.clientX);
    const nextStops = addStopAt(config.stops, pos, config.colorSpace, config.hueMethod);
    const added = nextStops.find((s) => !config.stops.some((old) => old.id === s.id));
    setConfig((prev) => ({ ...prev, stops: nextStops }));
    if (added) selectStop(added.id, nextStops);
  }

  function handleExportPng(preset: PngPreset) {
    try {
      const canvas = renderGradientToCanvas(config, preset.width, preset.height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            setPngStatus({ tone: 'fail', message: ui.pngError });
            return;
          }
          const href = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = href;
          a.download = `gradient-${preset.width}x${preset.height}.png`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(href), 30000);
          setPngStatus({ tone: 'pass', message: `${ui.pngSuccess} (${preset.width}×${preset.height})` });
        },
        'image/png',
      );
    } catch {
      setPngStatus({ tone: 'fail', message: ui.pngError });
    }
  }

  const whiteBadge = getWcagLabel(contrastAudit.white.worstRating, ui);
  const darkBadge = getWcagLabel(contrastAudit.dark.worstRating, ui);
  const whiteAvgBadge = getWcagLabel(contrastAudit.white.avgRating, ui);
  const darkAvgBadge = getWcagLabel(contrastAudit.dark.avgRating, ui);

  const overlayTextHex = contrastAudit.recommended === 'white' ? '#ffffff' : '#0f172a';
  const overlayBtnBg = contrastAudit.recommended === 'white' ? '#ffffff' : '#0f172a';
  const overlayBtnFg = contrastAudit.recommended === 'white' ? '#0f172a' : '#ffffff';

  return (
    <div className="split">
      {/* Left Column: Controls */}
      <div className="stack">
        {/* Gradient Type & Interpolation Space */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconPalette size={18} aria-hidden />
              {ui.typeGroup}
            </strong>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetAll}
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: 8,
            }}
          >
            {GRADIENT_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                className={`btn${config.type === t ? ' primary' : ''}`}
                aria-pressed={config.type === t}
                onClick={() => updateConfig({ type: t })}
              >
                {ui[TYPE_KEYS[t]]}
              </button>
            ))}
          </div>

          <label className="row" style={{ gap: 8, alignItems: 'center', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.repeating}
              onChange={(e) => updateConfig({ repeating: e.target.checked })}
            />
            <span>{ui.repeatingLabel}</span>
          </label>

          <hr style={{ border: 0, borderBlockStart: '1px solid currentColor', opacity: 0.12, marginBlock: 2 }} />

          <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
            <IconSparkles size={18} aria-hidden />
            {ui.colorSpaceGroup}
          </strong>

          <div className={polarActive ? 'pair' : 'stack'} style={{ gap: 10 }}>
            <label className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.colorSpaceLabel}</span>
              <select
                value={config.colorSpace}
                onChange={(e) => updateConfig({ colorSpace: e.target.value as ColorSpace })}
              >
                {COLOR_SPACES.map((sp) => (
                  <option key={sp} value={sp}>
                    {ui[SPACE_KEYS[sp]]}
                  </option>
                ))}
              </select>
            </label>

            {polarActive && (
              <label className="stack" style={{ gap: 4 }}>
                <span className="meta">{ui.hueMethodLabel}</span>
                <select
                  value={config.hueMethod}
                  onChange={(e) => updateConfig({ hueMethod: e.target.value as HueMethod })}
                >
                  {HUE_METHODS.map((hm) => (
                    <option key={hm} value={hm}>
                      {ui[HUE_KEYS[hm]]}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </section>

        {/* Geometry Controls */}
        <section className="panel stack">
          <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
            <IconAdjustments size={18} aria-hidden />
            {ui.geometryGroup}
          </strong>

          {(config.type === 'linear' || config.type === 'conic') && (
            <div className="stack" style={{ gap: 10 }}>
              <div className="row" style={{ gap: 14, alignItems: 'center' }}>
                <AngleDial
                  angle={config.angle}
                  ariaLabel={ui.compassAriaLabel}
                  onChange={(next) => updateConfig({ angle: next })}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Range
                    label={config.type === 'linear' ? ui.angleLabel : ui.startAngleLabel}
                    value={config.angle}
                    min={BOUNDS.angleMin}
                    max={BOUNDS.angleMax}
                    unit={ui.unitDeg}
                    onChange={(next) => updateConfig({ angle: next })}
                  />
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                  gap: 6,
                }}
              >
                {COMPASS_ANGLES.map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    className={`btn${config.angle === deg ? ' primary' : ''}`}
                    style={{ paddingInline: 6, justifyContent: 'center', fontVariantNumeric: 'tabular-nums' }}
                    onClick={() => updateConfig({ angle: deg })}
                  >
                    {deg}
                    {ui.unitDeg}
                  </button>
                ))}
              </div>
            </div>
          )}

          {config.type === 'radial' && (
            <div className="pair" style={{ gap: 10 }}>
              <label className="stack" style={{ gap: 4 }}>
                <span className="meta">{ui.radialShapeLabel}</span>
                <select
                  value={config.radialShape}
                  onChange={(e) => updateConfig({ radialShape: e.target.value as RadialShape })}
                >
                  {RADIAL_SHAPES.map((sh) => (
                    <option key={sh} value={sh}>
                      {ui[SHAPE_KEYS[sh]]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="stack" style={{ gap: 4 }}>
                <span className="meta">{ui.radialSizeLabel}</span>
                <select
                  value={config.radialSize}
                  onChange={(e) => updateConfig({ radialSize: e.target.value as RadialSize })}
                >
                  {RADIAL_SIZES.map((sz) => (
                    <option key={sz} value={sz}>
                      {ui[SIZE_KEYS[sz]]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {(config.type === 'radial' || config.type === 'conic') && (
            <div className="pair" style={{ gap: 10 }}>
              <Range
                label={config.type === 'radial' ? ui.posXLabel : ui.originXLabel}
                value={config.posX}
                min={0}
                max={100}
                unit={ui.unitPercent}
                onChange={(next) => updateConfig({ posX: next })}
              />
              <Range
                label={config.type === 'radial' ? ui.posYLabel : ui.originYLabel}
                value={config.posY}
                min={0}
                max={100}
                unit={ui.unitPercent}
                onChange={(next) => updateConfig({ posY: next })}
              />
            </div>
          )}
        </section>

        {/* Interactive Color Stops */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconArrowsLeftRight size={18} aria-hidden />
              {ui.stopsGroup}
            </strong>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {orderedStops.length}/{BOUNDS.maxStops} {ui.stopsCountLabel}
            </span>
          </div>

          <span className="meta">{ui.stopsHint}</span>

          {/* Interactive Track Bar */}
          <div
            ref={barRef}
            aria-label={ui.stopBarAria}
            onPointerDown={handleBarPointerDown}
            style={{
              position: 'relative',
              height: 36,
              borderRadius: 10,
              cursor: orderedStops.length < BOUNDS.maxStops ? 'copy' : 'default',
              background: CHECKERBOARD_BG,
              border: '1px solid rgba(15, 23, 42, 0.2)',
              touchAction: 'none',
              userSelect: 'none',
              marginBlock: 6,
            }}
          >
            <div
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: 9,
                background: stopBarGradient,
                pointerEvents: 'none',
              }}
            />

            {orderedStops.map((stop) => {
              const isSelected = stop.id === selectedStop.id;
              return (
                <button
                  key={stop.id}
                  type="button"
                  data-stop-handle="true"
                  aria-label={`${ui.stopHandleAria} ${stop.color} ${stop.position}${ui.unitPercent}`}
                  aria-pressed={isSelected}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDraggingId(stop.id);
                    selectStop(stop.id);
                  }}
                  onPointerMove={(e) => {
                    if (draggingId !== stop.id) return;
                    const pos = getPercentFromClientX(e.clientX);
                    updateStop(stop.id, { position: pos });
                  }}
                  onPointerUp={() => {
                    if (draggingId === stop.id) setDraggingId(null);
                  }}
                  onPointerCancel={() => setDraggingId(null)}
                  onKeyDown={(e) => {
                    const step = e.shiftKey ? 5 : 1;
                    if (e.key === 'ArrowLeft') {
                      e.preventDefault();
                      updateStop(stop.id, { position: clamp(stop.position - step, 0, 100) });
                    } else if (e.key === 'ArrowRight') {
                      e.preventDefault();
                      updateStop(stop.id, { position: clamp(stop.position + step, 0, 100) });
                    }
                  }}
                  style={{
                    position: 'absolute',
                    top: '50%',
                    left: `${stop.position}%`,
                    transform: 'translate(-50%, -50%)',
                    width: isSelected ? 24 : 20,
                    height: isSelected ? 40 : 32,
                    padding: 0,
                    borderRadius: 7,
                    background: stop.color,
                    border: isSelected ? '3px solid #0f172a' : '2px solid #ffffff',
                    boxShadow: '0 2px 6px rgba(15, 23, 42, 0.35)',
                    cursor: 'ew-resize',
                    zIndex: isSelected ? 3 : 2,
                  }}
                />
              );
            })}
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: 6 }}>
            <button
              type="button"
              className="btn"
              disabled={orderedStops.length >= BOUNDS.maxStops}
              onClick={() => {
                const next = addStopAt(orderedStops, 50, config.colorSpace, config.hueMethod);
                const added = next.find((s) => !orderedStops.some((old) => old.id === s.id));
                setConfig((prev) => ({ ...prev, stops: next }));
                if (added) selectStop(added.id, next);
              }}
            >
              <IconPlus size={16} aria-hidden />
              {ui.addStop}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setConfig((prev) => ({ ...prev, stops: reverseStops(prev.stops) }))}
            >
              <IconArrowsExchange size={16} aria-hidden />
              {ui.reverseStops}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setConfig((prev) => ({ ...prev, stops: distributeStops(prev.stops) }))}
            >
              {ui.distributeStops}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setConfig((prev) => ({ ...prev, stops: sortStops(prev.stops) }))}
            >
              {ui.sortStops}
            </button>
          </div>

          {/* Selected Stop Editor */}
          <div
            className="stack"
            style={{
              padding: 12,
              borderRadius: 10,
              border: '1px solid rgba(100, 116, 139, 0.25)',
              gap: 10,
            }}
          >
            <div
              className="row"
              style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
            >
              <strong style={{ fontSize: 13 }}>
                {ui.selectedStopLabel}: <span dir="ltr">{selectedStop.color}</span> ({selectedStop.position}
                {ui.unitPercent})
              </strong>
              <div className="row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="btn"
                  disabled={orderedStops.length >= BOUNDS.maxStops}
                  onClick={() => {
                    const next = duplicateStop(orderedStops, selectedStop.id);
                    const added = next.find((s) => !orderedStops.some((old) => old.id === s.id));
                    setConfig((prev) => ({ ...prev, stops: next }));
                    if (added) selectStop(added.id, next);
                  }}
                >
                  {ui.duplicateStop}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={orderedStops.length <= BOUNDS.minStops}
                  onClick={() => {
                    const next = removeStop(orderedStops, selectedStop.id);
                    setConfig((prev) => ({ ...prev, stops: next }));
                    selectStop(next[0].id, next);
                  }}
                >
                  <IconTrash size={16} aria-hidden />
                  {ui.deleteStop}
                </button>
              </div>
            </div>

            <div className="pair" style={{ gap: 10, alignItems: 'end' }}>
              <label className="stack" style={{ gap: 4 }}>
                <span className="meta">{ui.stopColorLabel}</span>
                <input
                  type="color"
                  aria-label={ui.stopColorLabel}
                  value={normalizeHex(selectedStop.color)}
                  onChange={(e) => {
                    const hex = normalizeHex(e.target.value);
                    setHexDraft(hex);
                    updateStop(selectedStop.id, { color: hex });
                  }}
                  style={{ width: '100%', height: 40, padding: 2, cursor: 'pointer' }}
                />
              </label>

              <label className="stack" style={{ gap: 4 }}>
                <span className="meta">{ui.stopHexLabel}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={hexDraft}
                  aria-invalid={!hexValid}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setHexDraft(raw);
                    if (isValidHex(raw)) {
                      updateStop(selectedStop.id, { color: normalizeHex(raw) });
                    }
                  }}
                />
              </label>
            </div>

            {!hexValid && (
              <p role="alert" style={{ color: '#b91c1c', fontSize: 13, margin: 0 }}>
                {ui.errorHex}
              </p>
            )}

            <div className="pair" style={{ gap: 10 }}>
              <Range
                label={ui.stopPositionLabel}
                value={Math.round(selectedStop.position)}
                min={0}
                max={100}
                unit={ui.unitPercent}
                onChange={(next) => updateStop(selectedStop.id, { position: next })}
              />
              <Range
                label={ui.stopAlphaLabel}
                value={Math.round(selectedStop.alpha * 100)}
                min={0}
                max={100}
                unit={ui.unitPercent}
                onChange={(next) => updateStop(selectedStop.id, { alpha: roundTo(next / 100, 2) })}
              />
            </div>
          </div>
        </section>

        {/* 12 Curated Designer Presets */}
        <section className="panel stack">
          <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
            <IconPalette size={18} aria-hidden />
            {ui.presetsGroup}
          </strong>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(128px, 1fr))',
              gap: 8,
            }}
          >
            {GRADIENT_PRESETS.map((preset) => {
              const pCfg = applyPreset(preset);
              const swatchCss = buildResampledCssGradient(pCfg, pCfg.colorSpace, 9);
              return (
                <button
                  key={preset.id}
                  type="button"
                  className="btn"
                  onClick={() => handlePreset(preset)}
                  style={{
                    flexDirection: 'column',
                    alignItems: 'stretch',
                    gap: 6,
                    padding: 6,
                    textAlign: 'start',
                  }}
                >
                  <span
                    aria-hidden
                    style={{
                      display: 'block',
                      height: 36,
                      borderRadius: 6,
                      background: swatchCss,
                      border: '1px solid rgba(15, 23, 42, 0.14)',
                    }}
                  />
                  <span style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.2 }}>{ui[preset.nameKey]}</span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Right Column: Live Preview, Contrast Audit, Perceptual Curve, Export */}
      <div className="stack">
        {/* Live Preview Canvas */}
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
              {config.colorSpace !== 'srgb' && (
                <span style={badgeStyle('pass')}>{ui.badgeModernSpace}: {config.colorSpace.toUpperCase()}</span>
              )}
              <span style={badgeStyle('neutral')}>
                {contrastAudit.recommended === 'white' ? ui.badgeRecommendedWhite : ui.badgeRecommendedDark}
              </span>
            </div>
          </div>

          <div
            style={{
              position: 'relative',
              minHeight: 240,
              borderRadius: 12,
              overflow: 'hidden',
              background: hasTransparency ? CHECKERBOARD_BG : undefined,
              border: '1px solid rgba(15, 23, 42, 0.18)',
            }}
          >
            <div
              role="img"
              aria-label={ui.previewAria}
              style={{
                position: 'absolute',
                inset: 0,
                background: activePreviewGradient,
              }}
            />

            {config.showOverlay && (
              <div
                style={{
                  position: 'relative',
                  zIndex: 2,
                  padding: 28,
                  minHeight: 240,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'flex-start',
                  gap: 10,
                  color: overlayTextHex,
                }}
              >
                <div style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.2 }}>{ui.overlayHeadline}</div>
                <p style={{ margin: 0, maxWidth: 420, fontSize: 14, lineHeight: 1.5, opacity: 0.92 }}>
                  {ui.overlayBody}
                </p>
                <span
                  style={{
                    marginBlockStart: 4,
                    display: 'inline-block',
                    paddingBlock: 8,
                    paddingInline: 16,
                    borderRadius: 8,
                    background: overlayBtnBg,
                    color: overlayBtnFg,
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  {ui.overlayCta}
                </span>
              </div>
            )}
          </div>

          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <label className="row" style={{ gap: 8, alignItems: 'center', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={config.showOverlay}
                onChange={(e) => updateConfig({ showOverlay: e.target.checked })}
              />
              <span>{ui.overlayToggle}</span>
            </label>

            {config.colorSpace !== 'srgb' && (
              <div className="row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className={`btn${!compareSrgb ? ' primary' : ''}`}
                  aria-pressed={!compareSrgb}
                  onClick={() => setCompareSrgb(false)}
                >
                  {ui.compareActiveLabel} ({config.colorSpace.toUpperCase()})
                </button>
                <button
                  type="button"
                  className={`btn${compareSrgb ? ' primary' : ''}`}
                  aria-pressed={compareSrgb}
                  onClick={() => setCompareSrgb(true)}
                >
                  {ui.compareSrgbLabel}
                </button>
              </div>
            )}
          </div>
        </section>

        {/* WCAG Contrast Audit */}
        <section className="panel stack">
          <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
            <IconContrast size={18} aria-hidden />
            {ui.contrastGroup}
          </strong>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.contrastColInk}</th>
                  <th>{ui.contrastColWorst}</th>
                  <th>{ui.contrastColAvg}</th>
                  <th>{ui.contrastColStatus}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{ui.inkWhite}</td>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                    <strong>{formatRatio(lang, contrastAudit.white.worstRatio, ui.ratioSuffix)}</strong>
                    <div className="meta">
                      {ui.worstAtPrefix} {contrastAudit.white.worstPos}
                      {ui.unitPercent} (<span dir="ltr">{contrastAudit.white.worstStopHex}</span>)
                    </div>
                  </td>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                    <strong>{formatRatio(lang, contrastAudit.white.avgRatio, ui.ratioSuffix)}</strong>
                    <div className="meta">{whiteAvgBadge.label}</div>
                  </td>
                  <td>
                    <span style={badgeStyle(whiteBadge.tone)}>{whiteBadge.label}</span>
                  </td>
                </tr>
                <tr>
                  <td>{ui.inkDark}</td>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                    <strong>{formatRatio(lang, contrastAudit.dark.worstRatio, ui.ratioSuffix)}</strong>
                    <div className="meta">
                      {ui.worstAtPrefix} {contrastAudit.dark.worstPos}
                      {ui.unitPercent} (<span dir="ltr">{contrastAudit.dark.worstStopHex}</span>)
                    </div>
                  </td>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                    <strong>{formatRatio(lang, contrastAudit.dark.avgRatio, ui.ratioSuffix)}</strong>
                    <div className="meta">{darkAvgBadge.label}</div>
                  </td>
                  <td>
                    <span style={badgeStyle(darkBadge.tone)}>{darkBadge.label}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Perceptual Lightness Curve & Dead-Zone Detector */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconWaveSine size={18} aria-hidden />
              {ui.curveGroup}
            </strong>
            <span style={badgeStyle(lightnessCurve.hasDeadZone ? 'warn' : 'pass')}>
              {lightnessCurve.hasDeadZone ? (
                <IconAlertTriangle size={14} aria-hidden />
              ) : (
                <IconCircleCheck size={14} aria-hidden />
              )}
              {lightnessCurve.hasDeadZone ? ui.curveBadgeDeadZone : ui.curveBadgeSmooth}
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: 8,
            }}
          >
            <div className="stat">
              <span className="meta">{ui.curveStatMaxDelta}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, lightnessCurve.maxDeltaL, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}
                {ui.unitPercent}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.curveStatSrgbMidC}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, lightnessCurve.srgbMidChroma, {
                  minimumFractionDigits: 3,
                  maximumFractionDigits: 3,
                })}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.curveStatOklchMidC}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, lightnessCurve.oklchMidChroma, {
                  minimumFractionDigits: 3,
                  maximumFractionDigits: 3,
                })}
              </strong>
            </div>
          </div>

          <LightnessCurveChart
            curve={lightnessCurve}
            ariaLabel={ui.curveSvgAria}
            peakLabel={ui.curvePeakPrefix}
            unitPercent={ui.unitPercent}
            lang={lang}
          />

          <div className="row" style={{ gap: 16, flexWrap: 'wrap', fontSize: 12 }}>
            <span className="row" style={{ gap: 6, alignItems: 'center' }}>
              <span style={{ display: 'inline-block', width: 16, height: 3, background: '#0f766e', borderRadius: 2 }} />
              {ui.curveLegendOklab}
            </span>
            <span className="row" style={{ gap: 6, alignItems: 'center' }}>
              <span
                style={{
                  display: 'inline-block',
                  width: 16,
                  height: 0,
                  borderBlockStart: '2px dashed #64748b',
                }}
              />
              {ui.curveLegendSrgb}
            </span>
          </div>

          {/* Side-by-side comparison strips */}
          <div className="pair" style={{ gap: 10 }}>
            <div className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.compareStripSrgb}</span>
              <div
                aria-hidden
                style={{
                  height: 22,
                  borderRadius: 6,
                  background: stripSrgbGradient,
                  border: '1px solid rgba(15, 23, 42, 0.14)',
                }}
              />
            </div>
            <div className="stack" style={{ gap: 4 }}>
              <span className="meta">
                {ui.compareStripActive} ({config.colorSpace.toUpperCase()})
              </span>
              <div
                aria-hidden
                style={{
                  height: 22,
                  borderRadius: 6,
                  background: stripActiveGradient,
                  border: '1px solid rgba(15, 23, 42, 0.14)',
                }}
              />
            </div>
          </div>

          <p className="meta" style={{ margin: 0 }}>
            {ui.curveCaption}
          </p>
        </section>

        {/* Export Studio */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconCode size={18} aria-hidden />
              {ui.exportGroup}
            </strong>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: 8,
            }}
          >
            {(['css', 'tailwind', 'svg'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                className={`btn${exportTab === tab ? ' primary' : ''}`}
                aria-pressed={exportTab === tab}
                onClick={() => setExportTab(tab)}
              >
                {ui[TAB_KEYS[tab]]}
              </button>
            ))}
          </div>

          {exportTab === 'css' && (
            <label className="row" style={{ gap: 8, alignItems: 'center', cursor: 'pointer' }}>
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
              maxHeight: 240,
              overflow: 'auto',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            <code className="output">{activeExportText}</code>
          </pre>

          <div className="actions" style={{ flexWrap: 'wrap', gap: 8 }}>
            <Copy text={activeExportText} common={common} />
            <Download text={activeExportText} name={activeExportFile} type={activeExportMime} common={common} />
          </div>

          <hr style={{ border: 0, borderBlockStart: '1px solid currentColor', opacity: 0.12, marginBlock: 2 }} />

          <div className="stack" style={{ gap: 8 }}>
            <strong className="row" style={{ gap: 6, alignItems: 'center', fontSize: 13 }}>
              <IconPhoto size={17} aria-hidden />
              {ui.pngExportLabel}
            </strong>
            <div className="actions" style={{ flexWrap: 'wrap', gap: 8 }}>
              {PNG_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="btn"
                  onClick={() => handleExportPng(preset)}
                >
                  <IconDownload size={16} aria-hidden />
                  {ui[preset.labelKey]}
                </button>
              ))}
            </div>
            {pngStatus && (
              <p
                role={pngStatus.tone === 'fail' ? 'alert' : 'status'}
                style={{
                  margin: 0,
                  fontSize: 13,
                  color: pngStatus.tone === 'fail' ? '#b91c1c' : '#047857',
                }}
              >
                {pngStatus.message}
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
