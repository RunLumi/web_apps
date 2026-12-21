import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCode,
  IconContrast,
  IconCopy,
  IconDice5,
  IconEye,
  IconLayoutGrid,
  IconLock,
  IconLockOpen,
  IconPalette,
  IconRefresh,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  COLOR_MODELS,
  CVD_MODES,
  DARK_HEX,
  EXPORT_FORMATS,
  HARMONY_RULES,
  STARTER_PRESETS,
  WHITE_HEX,
  applyPreset,
  assignUiRoles,
  buildContrastMatrix,
  buildWheelSegments,
  clamp,
  createDefaultConfig,
  exportCss,
  exportJson,
  exportScss,
  exportSvgCard,
  exportTailwindV4,
  formatHsl,
  formatOklch,
  formatRgb,
  generatePalette,
  hexToRgb,
  hslToRgb,
  isValidHex,
  normalizeHex,
  oklchToRgb,
  randomizeUnlockedConfig,
  rgbToHex,
  rgbToHsl,
  rgbToOklch,
  simulateCvd,
  usesSpreadAngle,
  wrapHue,
  type ColorModel,
  type ContrastRating,
  type CvdMode,
  type ExportFormat,
  type HarmonyConfig,
  type HarmonyRule,
  type PalettePreset,
  type PaletteSwatch,
} from './harmony';

const RULE_LABEL_KEYS: Record<HarmonyRule, string> = {
  complementary: 'ruleComplementary',
  analogous: 'ruleAnalogous',
  triadic: 'ruleTriadic',
  'split-complementary': 'ruleSplitComplementary',
  tetradic: 'ruleTetradic',
  square: 'ruleSquare',
  monochromatic: 'ruleMonochromatic',
};

const MODEL_LABEL_KEYS: Record<ColorModel, string> = {
  oklch: 'modelOklch',
  hsl: 'modelHsl',
};

const CVD_LABEL_KEYS: Record<CvdMode, string> = {
  normal: 'cvdNormal',
  protanopia: 'cvdProtanopia',
  deuteranopia: 'cvdDeuteranopia',
  tritanopia: 'cvdTritanopia',
  achromatopsia: 'cvdAchromatopsia',
};

const EXPORT_LABEL_KEYS: Record<ExportFormat, string> = {
  css: 'tabCss',
  tailwind: 'tabTailwind',
  json: 'tabJson',
  scss: 'tabScss',
  svg: 'tabSvg',
};

function badgeStyle(tone: 'pass' | 'warn' | 'fail' | 'neutral'): CSSProperties {
  const palette = {
    pass: {
      background: 'rgba(16, 185, 129, 0.14)',
      color: '#047857',
      border: '1px solid rgba(16, 185, 129, 0.38)',
    },
    warn: {
      background: 'rgba(245, 158, 11, 0.16)',
      color: '#92400e',
      border: '1px solid rgba(245, 158, 11, 0.44)',
    },
    fail: {
      background: 'rgba(239, 68, 68, 0.14)',
      color: '#b91c1c',
      border: '1px solid rgba(239, 68, 68, 0.36)',
    },
    neutral: {
      background: 'rgba(100, 116, 139, 0.12)',
      color: 'inherit',
      border: '1px solid rgba(100, 116, 139, 0.28)',
    },
  };
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    paddingBlock: 2,
    paddingInline: 8,
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 600,
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
    ...palette[tone],
  };
}

function getContrastBadge(
  rating: ContrastRating,
  ui: Record<string, string>,
): { label: string; tone: 'pass' | 'warn' | 'fail' } {
  if (rating.aaa) return { label: ui.wcagAaa, tone: 'pass' };
  if (rating.aa) return { label: ui.wcagAa, tone: 'pass' };
  if (rating.aaLarge) return { label: ui.wcagAaLarge, tone: 'warn' };
  return { label: ui.wcagFail, tone: 'fail' };
}

function formatRatio(lang: AppProps['lang'], ratio: number, ratioSuffix: string): string {
  return `${formatNumber(lang, ratio, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${ratioSuffix}`;
}

function arcSegmentPath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number,
): string {
  const sRad = ((startDeg - 90) * Math.PI) / 180;
  const eRad = ((endDeg - 90 + 0.35) * Math.PI) / 180;
  const x1 = cx + Math.cos(sRad) * outerR;
  const y1 = cy + Math.sin(sRad) * outerR;
  const x2 = cx + Math.cos(eRad) * outerR;
  const y2 = cy + Math.sin(eRad) * outerR;
  const x3 = cx + Math.cos(eRad) * innerR;
  const y3 = cy + Math.sin(eRad) * innerR;
  const x4 = cx + Math.cos(sRad) * innerR;
  const y4 = cy + Math.sin(sRad) * innerR;
  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 0 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function HarmonyColorWheel({
  model,
  swatches,
  baseHue,
  oklchL,
  oklchC,
  hslS,
  hslL,
  rule,
  ariaLabel,
  unitDeg,
  lang,
  onPickHue,
}: {
  model: ColorModel;
  swatches: readonly PaletteSwatch[];
  baseHue: number;
  oklchL: number;
  oklchC: number;
  hslS: number;
  hslL: number;
  rule: HarmonyRule;
  ariaLabel: string;
  unitDeg: string;
  lang: AppProps['lang'];
  onPickHue: (hue: number) => void;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const size = 256;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = 114;
  const innerR = 84;
  const nodeR = (outerR + innerR) / 2;

  const segments = useMemo(
    () => buildWheelSegments(model, oklchL, oklchC, hslS, hslL, 72),
    [model, oklchL, oklchC, hslS, hslL],
  );

  function updateFromPointer(e: PointerEvent<SVGSVGElement>) {
    const el = svgRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const deg = wrapHue((Math.atan2(dy, dx) * 180) / Math.PI + 90);
    onPickHue(Math.round(deg));
  }

  const points = swatches.map((sw, idx) => {
    const radius =
      rule === 'monochromatic'
        ? clamp(innerR - 4 - idx * 11, 28, innerR - 4)
        : nodeR;
    const rad = ((sw.angle - 90) * Math.PI) / 180;
    return {
      swatch: sw,
      x: cx + Math.cos(rad) * radius,
      y: cy + Math.sin(rad) * radius,
      isBase: rule === 'monochromatic' ? idx === 2 : sw.hueOffset === 0,
    };
  });

  const polygonPoints =
    points.length >= 3 && rule !== 'monochromatic'
      ? points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
      : null;

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={ariaLabel}
      style={{
        width: '100%',
        maxWidth: 256,
        height: 'auto',
        display: 'block',
        marginInline: 'auto',
        cursor: 'crosshair',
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
      <circle cx={cx} cy={cy} r={outerR + 4} fill="none" stroke="currentColor" strokeOpacity={0.12} strokeWidth={1.5} />
      {segments.map((seg) => (
        <path
          key={seg.startAngle}
          d={arcSegmentPath(cx, cy, innerR, outerR, seg.startAngle, seg.endAngle)}
          fill={seg.hex}
        />
      ))}
      <circle cx={cx} cy={cy} r={innerR - 2} fill="none" stroke="currentColor" strokeOpacity={0.12} strokeWidth={1} />

      {polygonPoints && (
        <polygon
          points={polygonPoints}
          fill="currentColor"
          fillOpacity={0.08}
          stroke="currentColor"
          strokeOpacity={0.55}
          strokeWidth={2}
          strokeLinejoin="round"
        />
      )}

      {points.map((pt) => (
        <line
          key={`line-${pt.swatch.id}`}
          x1={cx}
          y1={cy}
          x2={pt.x}
          y2={pt.y}
          stroke="currentColor"
          strokeOpacity={pt.isBase ? 0.65 : 0.28}
          strokeWidth={pt.isBase ? 2 : 1.4}
          strokeDasharray={pt.isBase ? undefined : '4 3'}
        />
      ))}

      <circle cx={cx} cy={cy} r={24} fill="currentColor" fillOpacity={0.06} />
      <text
        x={cx}
        y={cy + 4}
        textAnchor="middle"
        fill="currentColor"
        fontSize={12}
        fontWeight={700}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {formatNumber(lang, Math.round(baseHue))}
        {unitDeg}
      </text>

      {points.map((pt) => (
        <g key={`dot-${pt.swatch.id}`}>
          {pt.isBase && (
            <circle
              cx={pt.x}
              cy={pt.y}
              r={13}
              fill="none"
              stroke="currentColor"
              strokeOpacity={0.85}
              strokeWidth={2}
            />
          )}
          <circle
            cx={pt.x}
            cy={pt.y}
            r={pt.isBase ? 9 : 7.5}
            fill={pt.swatch.hex}
            stroke="#ffffff"
            strokeWidth={2.5}
          />
        </g>
      ))}
    </svg>
  );
}

function QuickCopyButton({
  value,
  label,
  copiedLabel,
  ariaLabel,
  inkColor,
}: {
  value: string;
  label: string;
  copiedLabel: string;
  ariaLabel: string;
  inkColor?: string;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [value]);

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(id);
  }, [copied]);

  return (
    <button
      type="button"
      className="btn"
      aria-label={ariaLabel}
      aria-live="polite"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
        } catch {
          setCopied(false);
        }
      }}
      style={{
        paddingBlock: 4,
        paddingInline: 8,
        fontSize: 11,
        gap: 4,
        minHeight: 28,
        color: inkColor,
      }}
    >
      {copied ? <IconCheck size={13} aria-hidden /> : <IconCopy size={13} aria-hidden />}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const localeDir = getLocale(lang).dir;
  const [config, setConfig] = useState<HarmonyConfig>(() => createDefaultConfig());
  const [hexDraft, setHexDraft] = useState<string>(() => config.baseHex);
  const [lockedSwatches, setLockedSwatches] = useState<PaletteSwatch[]>(() =>
    generatePalette(createDefaultConfig()),
  );
  const [exportFormat, setExportFormat] = useState<ExportFormat>('css');
  const [activeCvd, setActiveCvd] = useState<CvdMode>('normal');

  const swatches = useMemo(
    () => generatePalette(config, lockedSwatches),
    [config, lockedSwatches],
  );

  // Keep locked state array aligned with latest generated swatches whenever rule/base changes
  useEffect(() => {
    setLockedSwatches((prev) =>
      swatches.map((sw, idx) =>
        prev[idx]?.locked ? { ...prev[idx], id: sw.id, index: idx, name: sw.name } : sw,
      ),
    );
  }, [config.baseHex, config.rule, config.model, config.spread, config.seed]);

  const baseRgb = useMemo(() => hexToRgb(config.baseHex), [config.baseHex]);
  const baseOklch = useMemo(() => rgbToOklch(baseRgb), [baseRgb]);
  const baseHsl = useMemo(() => rgbToHsl(baseRgb), [baseRgb]);

  const contrastMatrix = useMemo(() => buildContrastMatrix(swatches), [swatches]);
  const uiRoles = useMemo(() => assignUiRoles(swatches), [swatches]);

  const hexValid = isValidHex(hexDraft);
  const spreadActive = usesSpreadAngle(config.rule);
  const lockedCount = lockedSwatches.filter((s, idx) => idx < swatches.length && s.locked).length;

  const cssCode = useMemo(
    () => exportCss(swatches, config.rule, config.model),
    [swatches, config.rule, config.model],
  );
  const tailwindCode = useMemo(
    () => exportTailwindV4(swatches, config.rule, config.model),
    [swatches, config.rule, config.model],
  );
  const jsonCode = useMemo(
    () => exportJson(swatches, config.rule, config.model, config.spread),
    [swatches, config.rule, config.model, config.spread],
  );
  const scssCode = useMemo(
    () => exportScss(swatches, config.rule, config.model),
    [swatches, config.rule, config.model],
  );
  const svgCode = useMemo(
    () => exportSvgCard(swatches, config.rule, config.model),
    [swatches, config.rule, config.model],
  );

  const exportMap: Record<ExportFormat, { text: string; file: string; mime: string }> = {
    css: { text: cssCode, file: 'harmony-palette.css', mime: 'text/css' },
    tailwind: { text: tailwindCode, file: 'harmony-tailwind.css', mime: 'text/css' },
    json: { text: jsonCode, file: 'harmony-palette.json', mime: 'application/json' },
    scss: { text: scssCode, file: 'harmony-palette.scss', mime: 'text/x-scss' },
    svg: { text: svgCode, file: 'harmony-palette.svg', mime: 'image/svg+xml' },
  };
  const currentExport = exportMap[exportFormat];

  function commitHex(nextHex: string) {
    setConfig((prev) => ({ ...prev, baseHex: nextHex }));
    setHexDraft(nextHex);
  }

  function handleHexInput(raw: string) {
    setHexDraft(raw);
    const normalized = normalizeHex(raw);
    if (normalized) {
      setConfig((prev) => ({ ...prev, baseHex: normalized }));
    }
  }

  function handlePickHue(nextHue: number) {
    if (config.model === 'oklch') {
      const { rgb } = oklchToRgb({ l: baseOklch.l, c: baseOklch.c, h: nextHue });
      commitHex(rgbToHex(rgb));
    } else {
      const rgb = hslToRgb({ h: nextHue, s: baseHsl.s, l: baseHsl.l });
      commitHex(rgbToHex(rgb));
    }
  }

  function handleOklchLightness(nextL: number) {
    const { rgb } = oklchToRgb({ l: nextL, c: baseOklch.c, h: baseOklch.h });
    commitHex(rgbToHex(rgb));
  }

  function handleOklchChroma(nextC: number) {
    const { rgb } = oklchToRgb({ l: baseOklch.l, c: nextC, h: baseOklch.h });
    commitHex(rgbToHex(rgb));
  }

  function handleHslSat(nextS: number) {
    const rgb = hslToRgb({ h: baseHsl.h, s: nextS, l: baseHsl.l });
    commitHex(rgbToHex(rgb));
  }

  function handleHslLight(nextL: number) {
    const rgb = hslToRgb({ h: baseHsl.h, s: baseHsl.s, l: nextL });
    commitHex(rgbToHex(rgb));
  }

  function toggleLock(index: number) {
    setLockedSwatches((prev) =>
      swatches.map((sw, idx) => {
        const currentLocked = prev[idx]?.locked ?? sw.locked;
        if (idx === index) {
          return { ...sw, locked: !currentLocked };
        }
        return currentLocked ? { ...prev[idx], id: sw.id, index: idx, name: sw.name } : sw;
      }),
    );
  }

  function handleRandomize() {
    const next = randomizeUnlockedConfig(config);
    setConfig(next);
    setHexDraft(next.baseHex);
  }

  function handlePreset(preset: PalettePreset) {
    const next = applyPreset(preset, config.seed);
    setLockedSwatches(generatePalette(next));
    setConfig(next);
    setHexDraft(next.baseHex);
  }

  function handleReset() {
    const fresh = createDefaultConfig();
    setLockedSwatches(generatePalette(fresh));
    setConfig(fresh);
    setHexDraft(fresh.baseHex);
    setActiveCvd('normal');
    setExportFormat('css');
  }

  const wheelHue = config.model === 'oklch' ? baseOklch.h : baseHsl.h;

  return (
    <div className="split" dir={localeDir}>
      {/* Left Column: Controls & Wheel */}
      <div className="stack">
        {/* Color Wheel & Base Color */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconPalette size={18} aria-hidden />
              {ui.wheelSection}
            </strong>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className="btn primary" onClick={handleRandomize}>
                <IconDice5 size={16} aria-hidden />
                {ui.randomizeBtn}
              </button>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRefresh size={16} aria-hidden />
                {ui.resetBtn}
              </button>
            </div>
          </div>

          <HarmonyColorWheel
            model={config.model}
            swatches={swatches}
            baseHue={wheelHue}
            oklchL={baseOklch.l}
            oklchC={baseOklch.c}
            hslS={baseHsl.s}
            hslL={baseHsl.l}
            rule={config.rule}
            ariaLabel={ui.wheelAria}
            unitDeg={ui.unitDeg}
            lang={lang}
            onPickHue={handlePickHue}
          />
          <p className="meta" style={{ margin: 0, textAlign: 'center' }}>
            {ui.wheelHint}
          </p>

          <div className="pair" style={{ gap: 10, alignItems: 'end' }}>
            <label className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.baseColorPickerLabel}</span>
              <input
                type="color"
                aria-label={ui.baseColorPickerLabel}
                value={config.baseHex}
                onChange={(e) => commitHex(e.target.value)}
                style={{ width: '100%', height: 40, padding: 2, cursor: 'pointer' }}
              />
            </label>
            <label className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.baseHexLabel}</span>
              <input
                type="text"
                dir="ltr"
                value={hexDraft}
                aria-label={ui.baseHexLabel}
                aria-invalid={!hexValid}
                placeholder={ui.baseHexPlaceholder}
                onChange={(e) => handleHexInput(e.target.value)}
                style={{ fontFamily: 'ui-monospace, monospace' }}
              />
            </label>
          </div>
          {!hexValid && (
            <div
              role="alert"
              className="row"
              style={{
                gap: 6,
                alignItems: 'center',
                color: '#b91c1c',
                fontSize: 13,
              }}
            >
              <IconAlertTriangle size={16} aria-hidden />
              <span>{ui.errorHex}</span>
            </div>
          )}

          <Range
            label={ui.hueSliderLabel}
            value={Math.round(wheelHue)}
            min={BOUNDS.hueMin}
            max={BOUNDS.hueMax}
            unit={ui.unitDeg}
            onChange={handlePickHue}
          />

          {config.model === 'oklch' ? (
            <div className="pair" style={{ gap: 10 }}>
              <Range
                label={ui.lightnessLabel}
                value={Math.round(baseOklch.l * 100)}
                min={Math.round(BOUNDS.oklchLMin * 100)}
                max={Math.round(BOUNDS.oklchLMax * 100)}
                unit={ui.unitPercent}
                onChange={(v) => handleOklchLightness(v / 100)}
              />
              <Range
                label={ui.chromaLabel}
                value={Math.round(baseOklch.c * 1000) / 1000}
                min={BOUNDS.oklchCMin}
                max={BOUNDS.oklchCMax}
                step={0.005}
                onChange={handleOklchChroma}
              />
            </div>
          ) : (
            <div className="pair" style={{ gap: 10 }}>
              <Range
                label={ui.saturationLabel}
                value={Math.round(baseHsl.s)}
                min={BOUNDS.hslSMin}
                max={BOUNDS.hslSMax}
                unit={ui.unitPercent}
                onChange={handleHslSat}
              />
              <Range
                label={ui.lightnessLabel}
                value={Math.round(baseHsl.l)}
                min={BOUNDS.hslLMin}
                max={BOUNDS.hslLMax}
                unit={ui.unitPercent}
                onChange={handleHslLight}
              />
            </div>
          )}
        </section>

        {/* Harmony Rules & Color Model */}
        <section className="panel stack">
          <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
            <IconAdjustments size={18} aria-hidden />
            {ui.harmonySection}
          </strong>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.modelLabel}</span>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 8,
              }}
            >
              {COLOR_MODELS.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`btn${config.model === m ? ' primary' : ''}`}
                  aria-pressed={config.model === m}
                  onClick={() => setConfig((prev) => ({ ...prev, model: m }))}
                >
                  {ui[MODEL_LABEL_KEYS[m]]}
                </button>
              ))}
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {config.model === 'oklch' ? ui.modelOklchHint : ui.modelHslHint}
            </p>
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.ruleLabel}</span>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 6,
              }}
            >
              {HARMONY_RULES.map((rule) => (
                <button
                  key={rule}
                  type="button"
                  className={`btn${config.rule === rule ? ' primary' : ''}`}
                  aria-pressed={config.rule === rule}
                  onClick={() => setConfig((prev) => ({ ...prev, rule }))}
                  style={{
                    justifyContent: 'center',
                    paddingInline: 8,
                    fontSize: 13,
                    gridColumn: rule === 'monochromatic' ? '1 / -1' : undefined,
                  }}
                >
                  {ui[RULE_LABEL_KEYS[rule]]}
                </button>
              ))}
            </div>
          </div>

          {spreadActive && (
            <Range
              label={ui.spreadLabel}
              value={config.spread}
              min={BOUNDS.spreadMin}
              max={BOUNDS.spreadMax}
              unit={ui.unitDeg}
              onChange={(nextSpread) => setConfig((prev) => ({ ...prev, spread: nextSpread }))}
            />
          )}

          {lockedCount > 0 && (
            <p className="meta" style={{ margin: 0 }}>
              {formatNumber(lang, lockedCount)} {ui.lockedCountSuffix}
            </p>
          )}
        </section>

        {/* Starter Presets */}
        <section className="panel stack">
          <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
            <IconSparkles size={18} aria-hidden />
            {ui.presetsSection}
          </strong>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 8,
            }}
          >
            {STARTER_PRESETS.map((preset) => {
              const active =
                config.baseHex.toLowerCase() === preset.hex.toLowerCase() &&
                config.rule === preset.rule &&
                config.model === preset.model;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`btn${active ? ' primary' : ''}`}
                  onClick={() => handlePreset(preset)}
                  style={{ justifyContent: 'flex-start', gap: 8, paddingInline: 10 }}
                >
                  <span
                    aria-hidden
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 4,
                      background: preset.hex,
                      border: '1px solid rgba(15, 23, 42, 0.2)',
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {ui[preset.labelKey]}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Right Column: Palette, CVD, Live Preview, Contrast Matrix, Export */}
      <div className="stack">
        {/* Generated Swatches + 5-Step Ramps */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconLayoutGrid size={18} aria-hidden />
              {ui.paletteSection}
            </strong>
            <span style={badgeStyle('neutral')}>
              {ui[RULE_LABEL_KEYS[config.rule]]} · {ui[MODEL_LABEL_KEYS[config.model]]}
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
              gap: 10,
            }}
          >
            {swatches.map((sw, idx) => {
              const displayedRgb = simulateCvd(sw.rgb, activeCvd);
              const displayedHex = rgbToHex(displayedRgb);
              const isLocked = lockedSwatches[idx]?.locked ?? false;
              const ink = sw.bestInk === 'white' ? WHITE_HEX : DARK_HEX;
              const wBadge = getContrastBadge(sw.wcagWhite, ui);
              const dBadge = getContrastBadge(sw.wcagDark, ui);
              const offsetText =
                sw.hueOffset === 0
                  ? `${formatNumber(lang, 0)}${ui.unitDeg}`
                  : `${sw.hueOffset > 0 ? '+' : ''}${formatNumber(lang, sw.hueOffset)}${ui.unitDeg}`;
              return (
                <article
                  key={sw.id}
                  style={{
                    border: '1px solid rgba(100, 116, 139, 0.25)',
                    borderRadius: 12,
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <div
                    style={{
                      background: displayedHex,
                      color: ink,
                      padding: 12,
                      minHeight: 112,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div
                      className="row"
                      style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6 }}
                    >
                      <span
                        dir="ltr"
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          opacity: 0.9,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {formatNumber(lang, Math.round(sw.angle))}
                        {ui.unitDeg} ({offsetText})
                      </span>
                      <button
                        type="button"
                        className="btn"
                        aria-pressed={isLocked}
                        aria-label={isLocked ? ui.unlockSwatchAria : ui.lockSwatchAria}
                        onClick={() => toggleLock(idx)}
                        style={{
                          paddingBlock: 3,
                          paddingInline: 6,
                          minHeight: 26,
                          background: isLocked ? 'rgba(15, 23, 42, 0.4)' : 'rgba(255, 255, 255, 0.22)',
                          color: ink,
                          borderColor: 'rgba(255, 255, 255, 0.35)',
                        }}
                      >
                        {isLocked ? <IconLock size={14} aria-hidden /> : <IconLockOpen size={14} aria-hidden />}
                      </button>
                    </div>
                    <div>
                      <div
                        dir="ltr"
                        style={{
                          fontFamily: 'ui-monospace, monospace',
                          fontSize: 16,
                          fontWeight: 700,
                          letterSpacing: '0.02em',
                        }}
                      >
                        {sw.hex.toUpperCase()}
                      </div>
                      <div
                        dir="ltr"
                        style={{
                          fontFamily: 'ui-monospace, monospace',
                          fontSize: 11,
                          opacity: 0.9,
                          marginTop: 2,
                        }}
                      >
                        {formatOklch(sw.oklch)}
                      </div>
                    </div>
                  </div>

                  {/* 5-step tint/shade ramp */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
                      height: 28,
                    }}
                  >
                    {sw.ramp.map((st) => {
                      const rampHex = rgbToHex(simulateCvd(st.rgb, activeCvd));
                      return (
                        <div
                          key={st.step}
                          title={`${st.step}: ${st.hex}`}
                          style={{ background: rampHex }}
                        />
                      );
                    })}
                  </div>

                  <div className="stack" style={{ padding: 8, gap: 6 }}>
                    <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                      <QuickCopyButton
                        value={sw.hex}
                        label={ui.copyHex}
                        copiedLabel={ui.copiedShort}
                        ariaLabel={`${ui.copyHex} ${sw.hex}`}
                      />
                      <QuickCopyButton
                        value={formatOklch(sw.oklch)}
                        label={ui.copyOklch}
                        copiedLabel={ui.copiedShort}
                        ariaLabel={`${ui.copyOklch} ${sw.hex}`}
                      />
                      <QuickCopyButton
                        value={formatRgb(sw.rgb)}
                        label={ui.copyRgb}
                        copiedLabel={ui.copiedShort}
                        ariaLabel={`${ui.copyRgb} ${sw.hex}`}
                      />
                    </div>
                    <div className="row" style={{ gap: 4, flexWrap: 'wrap', fontSize: 11 }}>
                      <span style={badgeStyle(wBadge.tone)}>
                        {ui.vsWhiteShort} {formatRatio(lang, sw.wcagWhite.ratio, ui.ratioSuffix)}
                      </span>
                      <span style={badgeStyle(dBadge.tone)}>
                        {ui.vsDarkShort} {formatRatio(lang, sw.wcagDark.ratio, ui.ratioSuffix)}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Color-Vision Simulation Strip */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconEye size={18} aria-hidden />
              {ui.cvdSection}
            </strong>
            <span className="meta">{ui.cvdHint}</span>
          </div>

          <div className="stack" style={{ gap: 8 }}>
            {CVD_MODES.map((mode) => {
              const selected = activeCvd === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setActiveCvd(mode)}
                  aria-pressed={selected}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '125px minmax(0, 1fr)',
                    alignItems: 'center',
                    gap: 10,
                    padding: 6,
                    borderRadius: 10,
                    border: selected
                      ? '2px solid #0f766e'
                      : '1px solid rgba(100, 116, 139, 0.25)',
                    background: 'transparent',
                    color: 'inherit',
                    cursor: 'pointer',
                    textAlign: 'start',
                  }}
                >
                  <span style={{ fontSize: 12, fontWeight: selected ? 700 : 500 }}>
                    {ui[CVD_LABEL_KEYS[mode]]}
                  </span>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${swatches.length}, minmax(0, 1fr))`,
                      height: 26,
                      borderRadius: 6,
                      overflow: 'hidden',
                    }}
                  >
                    {swatches.map((sw) => (
                      <div
                        key={`${mode}-${sw.id}`}
                        style={{ background: rgbToHex(simulateCvd(sw.rgb, mode)) }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Live 60-30-10 UI Preview Card */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconSparkles size={18} aria-hidden />
              {ui.uiPreviewSection}
            </strong>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <span style={badgeStyle('neutral')}>
                {formatPercent(lang, 0.6)} {ui.roleDominant}
              </span>
              <span style={badgeStyle('neutral')}>
                {formatPercent(lang, 0.3)} {ui.roleSecondary}
              </span>
              <span style={badgeStyle('neutral')}>
                {formatPercent(lang, 0.1)} {ui.roleAccent}
              </span>
            </div>
          </div>

          <div
            style={{
              background: uiRoles.dominantBg,
              color: uiRoles.dominantText,
              border: `1px solid ${uiRoles.dominantBorder}`,
              borderRadius: 14,
              padding: 18,
              display: 'grid',
              gap: 14,
            }}
          >
            {/* Hero banner */}
            <div
              style={{
                background: uiRoles.secondaryBg,
                color: uiRoles.secondaryText,
                borderRadius: 12,
                padding: 18,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <span
                style={{
                  alignSelf: 'flex-start',
                  background: uiRoles.accentBg,
                  color: uiRoles.accentText,
                  paddingBlock: 3,
                  paddingInline: 10,
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                {ui.previewBadge}
              </span>
              <div style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.25 }}>
                {ui.previewHeadline}
              </div>
              <p style={{ margin: 0, fontSize: 14, opacity: 0.9 }}>{ui.previewSubtext}</p>
            </div>

            {/* Inner card */}
            <div
              style={{
                background: uiRoles.dominantSurface,
                border: `1px solid ${uiRoles.dominantBorder}`,
                borderRadius: 12,
                padding: 16,
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div className="stack" style={{ gap: 4, minWidth: 180, flex: 1 }}>
                <strong style={{ color: uiRoles.dominantText, fontSize: 15 }}>
                  {ui.previewCardTitle}
                </strong>
                <span style={{ color: uiRoles.dominantMuted, fontSize: 13 }}>
                  {ui.previewCardBody}
                </span>
              </div>
              <button
                type="button"
                style={{
                  background: uiRoles.accentBg,
                  color: uiRoles.accentText,
                  border: 0,
                  borderRadius: 9,
                  paddingBlock: 10,
                  paddingInline: 16,
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: 'default',
                }}
              >
                {ui.previewCta}
              </button>
            </div>
          </div>
        </section>

        {/* Pairwise WCAG Contrast Matrix */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconContrast size={18} aria-hidden />
              {ui.contrastSection}
            </strong>
            <span className="meta">{ui.contrastHint}</span>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colSwatch}</th>
                  <th>{ui.colWhite}</th>
                  <th>{ui.colDark}</th>
                  {swatches.map((sw) => (
                    <th key={`hdr-${sw.id}`} dir="ltr" style={{ fontFamily: 'ui-monospace, monospace', fontSize: 11 }}>
                      {sw.hex.toUpperCase()}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {contrastMatrix.map((row) => {
                  const wBadge = getContrastBadge(row.vsWhite, ui);
                  const dBadge = getContrastBadge(row.vsDark, ui);
                  return (
                    <tr key={`row-${row.swatchId}`}>
                      <td>
                        <div className="row" style={{ gap: 6, alignItems: 'center' }}>
                          <span
                            aria-hidden
                            style={{
                              width: 14,
                              height: 14,
                              borderRadius: 4,
                              background: row.hex,
                              border: '1px solid rgba(15, 23, 42, 0.2)',
                              flexShrink: 0,
                            }}
                          />
                          <code dir="ltr" style={{ fontSize: 12 }}>
                            {row.hex.toUpperCase()}
                          </code>
                        </div>
                      </td>
                      <td>
                        <span style={badgeStyle(wBadge.tone)}>
                          {formatRatio(lang, row.vsWhite.ratio, ui.ratioSuffix)} {wBadge.label}
                        </span>
                      </td>
                      <td>
                        <span style={badgeStyle(dBadge.tone)}>
                          {formatRatio(lang, row.vsDark.ratio, ui.ratioSuffix)} {dBadge.label}
                        </span>
                      </td>
                      {row.vsSiblings.map((cell) => {
                        const same = cell.targetId === row.swatchId;
                        const cellBadge = getContrastBadge(cell.rating, ui);
                        return (
                          <td key={`${row.swatchId}-${cell.targetId}`}>
                            {same ? (
                              <span className="meta">{ui.matrixSelf}</span>
                            ) : (
                              <span style={badgeStyle(cellBadge.tone)}>
                                {formatRatio(lang, cell.rating.ratio, ui.ratioSuffix)}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Export Panel */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconCode size={18} aria-hidden />
              {ui.exportSection}
            </strong>
          </div>

          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {EXPORT_FORMATS.map((fmt) => (
              <button
                key={fmt}
                type="button"
                className={`btn${exportFormat === fmt ? ' primary' : ''}`}
                aria-pressed={exportFormat === fmt}
                onClick={() => setExportFormat(fmt)}
              >
                {ui[EXPORT_LABEL_KEYS[fmt]]}
              </button>
            ))}
          </div>

          <pre
            className="output"
            dir="ltr"
            style={{
              maxHeight: 280,
              overflow: 'auto',
              whiteSpace: 'pre',
              fontSize: 12,
              lineHeight: 1.5,
            }}
          >
            <code dir="ltr">{currentExport.text}</code>
          </pre>

          <div className="actions">
            <Copy text={currentExport.text} common={common} />
            <Download
              common={common}
              text={currentExport.text}
              name={currentExport.file}
              type={currentExport.mime}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
