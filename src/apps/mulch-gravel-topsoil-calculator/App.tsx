import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCalculator,
  IconCircleCheck,
  IconCopy,
  IconHome,
  IconInfoCircle,
  IconPlus,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BAG_SIZE_ORDER,
  BAG_SIZES,
  BOUNDS,
  buildCsvReport,
  buildShoppingListText,
  calculateBagVsBulk,
  calculateProject,
  convertCustomDensity,
  convertPricingUnits,
  convertZoneUnits,
  createDefaultDims,
  createSampleZones,
  getScopeTotals,
  MATERIAL_ORDER,
  MATERIALS,
  roundTo,
  SHAPE_ORDER,
  validateProject,
  YD3_TO_M3,
  type BagSizeId,
  type BagVsBulkResult,
  type BedShape,
  type ComparisonScope,
  type LandscapeZone,
  type MaterialCategory,
  type MaterialId,
  type PricingInput,
  type UnitSystem,
  type ValidationIssue,
  type ValidationIssueCode,
  type ZoneDimensions,
} from './landscape';

const SHAPE_KEY: Record<BedShape, string> = {
  rectangle: 'shapeRectangle',
  circle: 'shapeCircle',
  ring: 'shapeRing',
  triangle: 'shapeTriangle',
  trapezoid: 'shapeTrapezoid',
};

const MATERIAL_KEY: Record<MaterialId, string> = {
  'hardwood-mulch': 'matHardwoodMulch',
  'cedar-mulch': 'matCedarMulch',
  'pine-bark-nuggets': 'matPineBarkNuggets',
  'rubber-mulch': 'matRubberMulch',
  'pea-gravel': 'matPeaGravel',
  'crushed-limestone': 'matCrushedLimestone',
  'river-rock': 'matRiverRock',
  'decomposed-granite': 'matDecomposedGranite',
  'topsoil-compost': 'matTopsoilCompost',
  'play-sand': 'matPlaySand',
  custom: 'matCustom',
};

const CATEGORY_KEY: Record<MaterialCategory, string> = {
  mulch: 'materialCatMulch',
  gravel: 'materialCatGravel',
  soil: 'materialCatSoil',
  custom: 'materialCatCustom',
};

const BAG_KEY: Record<BagSizeId, string> = {
  '2-cu-ft': 'bag2CuFt',
  '3-cu-ft': 'bag3CuFt',
  '40-lb': 'bag40Lb',
  '50-lb': 'bag50Lb',
  '20-l': 'bag20L',
  '40-l': 'bag40L',
  '50-l': 'bag50L',
};

const ERROR_KEY: Record<ValidationIssueCode, string> = {
  'too-many-zones': 'errTooManyZones',
  'no-zones': 'errNoZones',
  'invalid-depth': 'errInvalidDepth',
  'invalid-length': 'errInvalidLength',
  'invalid-width': 'errInvalidWidth',
  'invalid-diameter': 'errInvalidDiameter',
  'invalid-outer-diameter': 'errInvalidOuterDiameter',
  'invalid-inner-diameter': 'errInvalidInnerDiameter',
  'ring-inner-gte-outer': 'errRingInnerGteOuter',
  'invalid-base': 'errInvalidBase',
  'invalid-height': 'errInvalidHeight',
  'invalid-top-width': 'errInvalidTopWidth',
  'invalid-bottom-width': 'errInvalidBottomWidth',
  'trapezoid-zero-width': 'errTrapezoidZeroWidth',
  'invalid-custom-density': 'errInvalidCustomDensity',
  'invalid-waste': 'errInvalidWaste',
  'invalid-bag-price': 'errInvalidBagPrice',
  'invalid-bulk-price': 'errInvalidBulkPrice',
  'invalid-delivery-fee': 'errInvalidDeliveryFee',
};

const MATERIAL_CATEGORIES: readonly MaterialCategory[] = ['mulch', 'gravel', 'soil', 'custom'];

function fmtNum(lang: AppProps['lang'], value: number, digits = 2): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtUsd(lang: AppProps['lang'], value: number, digits = 2): string {
  return formatNumber(lang, value, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function defaultPricingForMaterial(materialId: MaterialId, unitSystem: UnitSystem): PricingInput {
  const spec = MATERIALS[materialId];
  return {
    bagSizeId: unitSystem === 'imperial' ? spec.defaultBagImperial : spec.defaultBagMetric,
    bagPrice: spec.defaultBagPriceUsd,
    bulkPricePerUnit:
      unitSystem === 'imperial'
        ? spec.defaultBulkPriceYd3
        : roundTo(spec.defaultBulkPriceYd3 / YD3_TO_M3, 2),
    deliveryFee: 65,
  };
}

function parseInputNum(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

function BedDiagramSvg({
  zone,
  unitSystem,
  lang,
  ui,
}: {
  zone: LandscapeZone;
  unitSystem: UnitSystem;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const mat = MATERIALS[zone.materialId];
  const lenUnit = unitSystem === 'imperial' ? ui.unitLenImp : ui.unitLenMet;
  const depthUnit = unitSystem === 'imperial' ? ui.unitDepthImp : ui.unitDepthMet;

  const width = 560;
  const height = 220;
  const planX = 24;
  const planY = 26;
  const planW = 356;
  const planH = 166;
  const cx = planX + planW / 2;
  const cy = planY + planH / 2;

  const d = zone.dims;
  const safePos = (v: number, fallback = 1) => (Number.isFinite(v) && v > 0 ? v : fallback);
  const safeNonNeg = (v: number) => (Number.isFinite(v) && v >= 0 ? v : 0);

  let shapeNode: React.ReactNode = null;
  let callouts: React.ReactNode = null;

  const labelStyle = {
    direction: 'ltr' as const,
    fontVariantNumeric: 'tabular-nums' as const,
    fontSize: 12,
    fontWeight: 600,
    fill: 'currentColor',
  };

  const maxDrawW = planW - 76;
  const maxDrawH = planH - 52;

  if (zone.shape === 'rectangle') {
    const rw = safePos(d.length, 10);
    const rh = safePos(d.width, 6);
    const scale = Math.min(maxDrawW / rw, maxDrawH / rh);
    const dw = Math.max(24, rw * scale);
    const dh = Math.max(20, rh * scale);
    const x0 = cx - dw / 2;
    const y0 = cy - dh / 2;
    shapeNode = (
      <rect
        x={x0}
        y={y0}
        width={dw}
        height={dh}
        rx={4}
        fill={mat.color}
        fillOpacity={0.28}
        stroke={mat.color}
        strokeWidth={2.5}
      />
    );
    callouts = (
      <>
        <line x1={x0} y1={y0 - 10} x2={x0 + dw} y2={y0 - 10} stroke={mat.accent} strokeWidth={1.5} />
        <text x={cx} y={y0 - 15} textAnchor="middle" style={labelStyle}>
          {fmtNum(lang, safeNonNeg(d.length), 1)} {lenUnit}
        </text>
        <line x1={x0 + dw + 10} y1={y0} x2={x0 + dw + 10} y2={y0 + dh} stroke={mat.accent} strokeWidth={1.5} />
        <text x={x0 + dw + 16} y={cy + 4} textAnchor="start" style={labelStyle}>
          {fmtNum(lang, safeNonNeg(d.width), 1)} {lenUnit}
        </text>
      </>
    );
  } else if (zone.shape === 'circle') {
    const r = Math.min(maxDrawW, maxDrawH) / 2;
    shapeNode = (
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill={mat.color}
        fillOpacity={0.28}
        stroke={mat.color}
        strokeWidth={2.5}
      />
    );
    callouts = (
      <>
        <line x1={cx - r} y1={cy} x2={cx + r} y2={cy} stroke={mat.color} strokeWidth={1.5} strokeDasharray="4 3" />
        <circle cx={cx} cy={cy} r={2.5} fill={mat.color} />
        <text x={cx} y={cy - 8} textAnchor="middle" style={labelStyle}>
          Ø {fmtNum(lang, safeNonNeg(d.diameter), 1)} {lenUnit}
        </text>
      </>
    );
  } else if (zone.shape === 'ring') {
    const outer = safePos(d.outerDiameter, 8);
    const inner = Math.min(safeNonNeg(d.innerDiameter), outer * 0.92);
    const rOuter = Math.min(maxDrawW, maxDrawH) / 2;
    const rInner = Math.max(8, (inner / outer) * rOuter);
    shapeNode = (
      <>
        <circle
          cx={cx}
          cy={cy}
          r={rOuter}
          fill={mat.color}
          fillOpacity={0.3}
          stroke={mat.color}
          strokeWidth={2.5}
        />
        <circle
          cx={cx}
          cy={cy}
          r={rInner}
          fill="var(--surface, #ffffff)"
          stroke={mat.accent}
          strokeWidth={2}
          strokeDasharray="4 3"
        />
      </>
    );
    callouts = (
      <>
        <line x1={cx - rOuter} y1={cy - rOuter - 8} x2={cx + rOuter} y2={cy - rOuter - 8} stroke={mat.accent} strokeWidth={1.5} />
        <text x={cx} y={cy - rOuter - 12} textAnchor="middle" style={labelStyle}>
          Ø {fmtNum(lang, safeNonNeg(d.outerDiameter), 1)} {lenUnit}
        </text>
        <text x={cx} y={cy + 4} textAnchor="middle" style={{ ...labelStyle, fontSize: 11 }}>
          Ø {fmtNum(lang, safeNonNeg(d.innerDiameter), 1)}
        </text>
      </>
    );
  } else if (zone.shape === 'triangle') {
    const base = safePos(d.base, 10);
    const h = safePos(d.height, 8);
    const scale = Math.min(maxDrawW / base, maxDrawH / h);
    const dw = Math.max(28, base * scale);
    const dh = Math.max(24, h * scale);
    const x0 = cx - dw / 2;
    const y0 = cy - dh / 2;
    const pts = `${x0},${y0} ${x0},${y0 + dh} ${x0 + dw},${y0 + dh}`;
    shapeNode = (
      <>
        <polygon
          points={pts}
          fill={mat.color}
          fillOpacity={0.28}
          stroke={mat.color}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        <rect x={x0} y={y0 + dh - 10} width={10} height={10} fill="none" stroke={mat.color} strokeWidth={1.4} />
      </>
    );
    callouts = (
      <>
        <text x={cx} y={y0 + dh + 18} textAnchor="middle" style={labelStyle}>
          {fmtNum(lang, safeNonNeg(d.base), 1)} {lenUnit}
        </text>
        <text x={x0 - 8} y={cy + 4} textAnchor="end" style={labelStyle}>
          {fmtNum(lang, safeNonNeg(d.height), 1)} {lenUnit}
        </text>
      </>
    );
  } else {
    const topW = safeNonNeg(d.topWidth);
    const botW = safeNonNeg(d.bottomWidth);
    const maxW = Math.max(topW, botW, 1);
    const h = safePos(d.height, 12);
    const scaleX = maxDrawW / maxW;
    const scaleY = maxDrawH / h;
    const dTop = Math.max(8, topW * scaleX);
    const dBot = Math.max(8, botW * scaleX);
    const dh = Math.max(36, Math.min(maxDrawH, h * scaleY * 1.4 > maxDrawH ? maxDrawH : Math.max(54, h * scaleY)));
    const y0 = cy - dh / 2;
    const y1 = cy + dh / 2;
    const pts = `${cx - dTop / 2},${y0} ${cx + dTop / 2},${y0} ${cx + dBot / 2},${y1} ${cx - dBot / 2},${y1}`;
    shapeNode = (
      <polygon
        points={pts}
        fill={mat.color}
        fillOpacity={0.28}
        stroke={mat.color}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
    );
    callouts = (
      <>
        <text x={cx} y={y0 - 8} textAnchor="middle" style={labelStyle}>
          {fmtNum(lang, topW, 1)} {lenUnit}
        </text>
        <text x={cx} y={y1 + 17} textAnchor="middle" style={labelStyle}>
          {fmtNum(lang, botW, 1)} {lenUnit}
        </text>
        <line
          x1={cx + Math.max(dTop, dBot) / 2 + 10}
          y1={y0}
          x2={cx + Math.max(dTop, dBot) / 2 + 10}
          y2={y1}
          stroke={mat.accent}
          strokeWidth={1.5}
        />
        <text x={cx + Math.max(dTop, dBot) / 2 + 16} y={cy + 4} textAnchor="start" style={labelStyle}>
          {fmtNum(lang, safeNonNeg(d.height), 1)} {lenUnit}
        </text>
      </>
    );
  }

  // Depth profile side bar (right side of SVG)
  const barX = 414;
  const barY = 38;
  const barW = 122;
  const maxLayerH = 92;
  const refMaxDepth = unitSystem === 'imperial' ? 12 : 30;
  const depthSafe = Number.isFinite(zone.depth) && zone.depth > 0 ? zone.depth : 0;
  const layerH = Math.max(12, Math.min(maxLayerH, (depthSafe / refMaxDepth) * maxLayerH));
  const subBaseH = 38;
  const layerBottom = barY + maxLayerH;
  const layerTop = layerBottom - layerH;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ui.diagramAria}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      <rect
        x={planX}
        y={planY}
        width={planW}
        height={planH}
        rx={10}
        fill="currentColor"
        fillOpacity={0.03}
        stroke="currentColor"
        strokeOpacity={0.14}
      />
      {[0.25, 0.5, 0.75].map((f) => (
        <g key={f}>
          <line
            x1={planX + planW * f}
            y1={planY}
            x2={planX + planW * f}
            y2={planY + planH}
            stroke="currentColor"
            strokeOpacity={0.06}
          />
          <line
            x1={planX}
            y1={planY + planH * f}
            x2={planX + planW}
            y2={planY + planH * f}
            stroke="currentColor"
            strokeOpacity={0.06}
          />
        </g>
      ))}
      {shapeNode}
      {callouts}

      <line
        x1={396}
        y1={planY}
        x2={396}
        y2={planY + planH}
        stroke="currentColor"
        strokeOpacity={0.15}
        strokeDasharray="3 3"
      />
      <text x={barX + barW / 2} y={24} textAnchor="middle" style={{ ...labelStyle, fontSize: 12 }}>
        {ui.diagramDepthTitle}
      </text>
      <rect
        x={barX}
        y={layerTop}
        width={barW}
        height={layerH}
        rx={3}
        fill={mat.color}
        fillOpacity={0.55}
        stroke={mat.color}
        strokeWidth={1.8}
      />
      <rect
        x={barX}
        y={layerBottom}
        width={barW}
        height={subBaseH}
        rx={3}
        fill="currentColor"
        fillOpacity={0.08}
        stroke="currentColor"
        strokeOpacity={0.2}
      />
      <text x={barX + barW / 2} y={layerBottom + subBaseH / 2 + 4} textAnchor="middle" style={{ ...labelStyle, fontSize: 11, fillOpacity: 0.75 }}>
        {ui.diagramSubbaseLabel}
      </text>
      <text x={barX + barW / 2} y={layerBottom + subBaseH + 22} textAnchor="middle" style={{ ...labelStyle, fontSize: 13 }}>
        {fmtNum(lang, depthSafe, 1)} {depthUnit}
      </text>
    </svg>
  );
}

function BreakEvenBarSvg({
  comparison,
  unitSystem,
  lang,
  ui,
}: {
  comparison: BagVsBulkResult;
  unitSystem: UnitSystem;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const volUnit = unitSystem === 'imperial' ? ui.unitVolImp : ui.unitVolMet;
  const currentVol = unitSystem === 'imperial' ? comparison.volumeYd3 : comparison.volumeM3;
  const be = comparison.breakEvenVolumeDisplay;
  if (comparison.breakEvenReason !== 'crossing' || be === null || be <= 0) {
    return null;
  }

  const maxScale = Math.max(be * 1.6, currentVol * 1.25, 1);
  const barX = 16;
  const barW = 468;
  const barY = 30;
  const barH = 18;
  const beX = barX + (be / maxScale) * barW;
  const curX = barX + Math.min(1, currentVol / maxScale) * barW;

  const txtStyle = {
    direction: 'ltr' as const,
    fontVariantNumeric: 'tabular-nums' as const,
    fontSize: 11,
    fontWeight: 600,
    fill: 'currentColor',
  };

  return (
    <svg
      viewBox="0 0 500 72"
      role="img"
      aria-label={`${ui.breakEvenLabel}: ${fmtNum(lang, be, 2)} ${volUnit}`}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      <rect x={barX} y={barY} width={Math.max(0, beX - barX)} height={barH} rx={4} fill="#3b82f6" fillOpacity={0.32} />
      <rect x={beX} y={barY} width={Math.max(0, barX + barW - beX)} height={barH} rx={4} fill="#16a34a" fillOpacity={0.32} />
      <line x1={beX} y1={barY - 6} x2={beX} y2={barY + barH + 6} stroke="currentColor" strokeWidth={2} />
      <text x={beX} y={barY - 10} textAnchor="middle" style={txtStyle}>
        {fmtNum(lang, be, 2)} {volUnit}
      </text>
      <circle cx={curX} cy={barY + barH / 2} r={7} fill="#f59e0b" stroke="#ffffff" strokeWidth={2} />
      <text x={barX} y={barY + barH + 20} textAnchor="start" style={{ ...txtStyle, fillOpacity: 0.72 }}>
        0 {volUnit}
      </text>
      <text x={barX + barW} y={barY + barH + 20} textAnchor="end" style={{ ...txtStyle, fillOpacity: 0.72 }}>
        {fmtNum(lang, maxScale, 1)} {volUnit}
      </text>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const uid = useId();

  const initialSampleLabels = {
    frontBed: ui.sampleFrontBed,
    treeWell: ui.sampleTreeWell,
    gravelPath: ui.sampleGravelPath,
  };

  const [unitSystem, setUnitSystem] = useState<UnitSystem>('imperial');
  const [zones, setZones] = useState<LandscapeZone[]>(() =>
    createSampleZones('imperial', initialSampleLabels),
  );
  const [activeZoneId, setActiveZoneId] = useState<string>('zone-front-bed');
  const [wastePct, setWastePct] = useState<number>(BOUNDS.defaultWastePct);
  const [customDensityDisplay, setCustomDensityDisplay] = useState<number>(
    MATERIALS.custom.densityLbYd3,
  );
  const [scope, setScope] = useState<ComparisonScope>('active-material');
  const [pricing, setPricing] = useState<PricingInput>(() =>
    defaultPricingForMaterial('hardwood-mulch', 'imperial'),
  );
  const [nextSeq, setNextSeq] = useState<number>(4);

  const activeZone = useMemo(
    () => zones.find((z) => z.id === activeZoneId) ?? zones[0],
    [zones, activeZoneId],
  );

  const issues: ValidationIssue[] = useMemo(
    () =>
      validateProject({
        zones,
        unitSystem,
        customDensityDisplay,
        wastePct,
        pricing,
      }),
    [zones, unitSystem, customDensityDisplay, wastePct, pricing],
  );

  const project = useMemo(
    () => calculateProject(zones, unitSystem, wastePct, customDensityDisplay),
    [zones, unitSystem, wastePct, customDensityDisplay],
  );

  const scopeTotals = useMemo(
    () => getScopeTotals(project, scope, activeZone?.id ?? ''),
    [project, scope, activeZone],
  );

  const comparison = useMemo(
    () =>
      calculateBagVsBulk({
        scope,
        unitSystem,
        volumeM3: scopeTotals.volumeM3,
        weightKg: scopeTotals.weightKg,
        pricing,
      }),
    [scope, unitSystem, scopeTotals, pricing],
  );

  const lenUnit = unitSystem === 'imperial' ? ui.unitLenImp : ui.unitLenMet;
  const areaUnit = unitSystem === 'imperial' ? ui.unitAreaImp : ui.unitAreaMet;
  const depthUnit = unitSystem === 'imperial' ? ui.unitDepthImp : ui.unitDepthMet;
  const volUnit = unitSystem === 'imperial' ? ui.unitVolImp : ui.unitVolMet;
  const wtUnit = unitSystem === 'imperial' ? ui.unitWtImp : ui.unitWtMet;
  const densityUnit = unitSystem === 'imperial' ? ui.unitDensityImp : ui.unitDensityMet;

  const materialName = (id: MaterialId) => ui[MATERIAL_KEY[id]];
  const shapeName = (s: BedShape) => ui[SHAPE_KEY[s]];
  const bagName = (id: BagSizeId) => ui[BAG_KEY[id]];

  const shoppingListText = useMemo(
    () =>
      buildShoppingListText({
        unitSystem,
        wastePct,
        project,
        comparison,
        materialName,
        shapeName,
        bagName,
        labels: {
          title: ui.exportTitle,
          waste: ui.exportWaste,
          zonesHeading: ui.exportZonesHeading,
          materialsHeading: ui.exportMaterialsHeading,
          comparisonHeading: ui.exportComparisonHeading,
          bagsLabel: ui.exportBags,
          bulkExactLabel: ui.exportBulkExact,
          bulkOrderLabel: ui.exportBulkOrder,
          breakEvenLabel: ui.exportBreakEven,
          winnerBags: ui.winnerBagsMsg,
          winnerBulk: ui.winnerBulkMsg,
          winnerTie: ui.winnerTieMsg,
          alwaysBags: ui.breakEvenAlwaysBags,
          alwaysBulk: ui.breakEvenAlwaysBulk,
          totalLine: ui.exportTotalLine,
        },
      }),
    [unitSystem, wastePct, project, comparison, ui],
  );

  const csvReport = useMemo(
    () =>
      buildCsvReport({
        unitSystem,
        wastePct,
        project,
        materialName,
        shapeName,
      }),
    [unitSystem, wastePct, project, ui],
  );

  const switchUnitSystem = (next: UnitSystem) => {
    if (next === unitSystem) return;
    setZones((prev) => prev.map((z) => convertZoneUnits(z, unitSystem, next)));
    setPricing((prev) => convertPricingUnits(prev, unitSystem, next));
    setCustomDensityDisplay((prev) => convertCustomDensity(prev, unitSystem, next));
    setUnitSystem(next);
  };

  const updateZone = (id: string, patch: Partial<LandscapeZone>) => {
    setZones((prev) => prev.map((z) => (z.id === id ? { ...z, ...patch } : z)));
  };

  const updateZoneDim = (id: string, key: keyof ZoneDimensions, value: number) => {
    setZones((prev) =>
      prev.map((z) => (z.id === id ? { ...z, dims: { ...z.dims, [key]: value } } : z)),
    );
  };

  const addZone = () => {
    if (zones.length >= BOUNDS.maxZones) return;
    const id = `zone-${nextSeq}`;
    const matId: MaterialId = activeZone?.materialId ?? 'hardwood-mulch';
    const mat = MATERIALS[matId];
    const newZone: LandscapeZone = {
      id,
      name: `${ui.zoneDefaultPrefix} ${nextSeq}`,
      shape: 'rectangle',
      materialId: matId,
      depth: unitSystem === 'imperial' ? mat.defaultDepthIn : mat.defaultDepthCm,
      dims: createDefaultDims(unitSystem),
    };
    setZones((prev) => [...prev, newZone]);
    setActiveZoneId(id);
    setNextSeq((n) => n + 1);
  };

  const duplicateZone = (source: LandscapeZone) => {
    if (zones.length >= BOUNDS.maxZones) return;
    const id = `zone-${nextSeq}`;
    const copy: LandscapeZone = {
      ...source,
      id,
      name: `${source.name} (${nextSeq})`,
      dims: { ...source.dims },
    };
    setZones((prev) => [...prev, copy]);
    setActiveZoneId(id);
    setNextSeq((n) => n + 1);
  };

  const removeZone = (id: string) => {
    if (zones.length <= 1) return;
    const remaining = zones.filter((z) => z.id !== id);
    setZones(remaining);
    if (activeZoneId === id && remaining[0]) {
      setActiveZoneId(remaining[0].id);
    }
  };

  const loadSampleYard = () => {
    const sample = createSampleZones(unitSystem, initialSampleLabels);
    setZones(sample);
    setActiveZoneId(sample[0].id);
    setWastePct(BOUNDS.defaultWastePct);
    setPricing(defaultPricingForMaterial('hardwood-mulch', unitSystem));
    setNextSeq(4);
  };

  const resetToSingleBed = () => {
    const single: LandscapeZone = {
      id: 'zone-1',
      name: `${ui.zoneDefaultPrefix} 1`,
      shape: 'rectangle',
      materialId: 'hardwood-mulch',
      depth: unitSystem === 'imperial' ? 3 : 7.5,
      dims: createDefaultDims(unitSystem),
    };
    setZones([single]);
    setActiveZoneId(single.id);
    setWastePct(BOUNDS.defaultWastePct);
    setPricing(defaultPricingForMaterial('hardwood-mulch', unitSystem));
    setNextSeq(2);
  };

  const numVal = (v: number) => (Number.isFinite(v) ? v : '');

  const totalDisplayVol =
    unitSystem === 'imperial' ? project.totalAdjustedVolumeYd3 : project.totalAdjustedVolumeM3;
  const totalDisplayArea =
    unitSystem === 'imperial' ? project.totalAreaSqFt : project.totalAreaM2;
  const totalDisplayWt =
    unitSystem === 'imperial' ? project.totalShortTons : project.totalMetricTonnes;
  const altVolText =
    unitSystem === 'imperial'
      ? `${fmtNum(lang, project.totalAdjustedVolumeCuFt, 1)} cu ft`
      : `${fmtNum(lang, project.totalAdjustedVolumeLiters, 0)} L`;

  return (
    <div className="stack" dir={dir}>
      <div className="panel row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
        <div className="actions" role="group" aria-label={ui.unitSystemLabel}>
          <button
            type="button"
            className={`btn${unitSystem === 'imperial' ? ' primary' : ''}`}
            aria-pressed={unitSystem === 'imperial'}
            onClick={() => switchUnitSystem('imperial')}
          >
            <IconArrowsExchange size={16} aria-hidden />
            {ui.unitImperial}
          </button>
          <button
            type="button"
            className={`btn${unitSystem === 'metric' ? ' primary' : ''}`}
            aria-pressed={unitSystem === 'metric'}
            onClick={() => switchUnitSystem('metric')}
          >
            <IconArrowsExchange size={16} aria-hidden />
            {ui.unitMetric}
          </button>
        </div>
        <div className="actions">
          <button type="button" className="btn" onClick={loadSampleYard}>
            <IconSparkles size={16} aria-hidden />
            {ui.sampleYardBtn}
          </button>
          <button type="button" className="btn" onClick={resetToSingleBed}>
            <IconRefresh size={16} aria-hidden />
            {ui.clearAddSingleBtn}
          </button>
        </div>
      </div>

      {issues.length > 0 && (
        <div className="panel" role="alert" style={{ borderColor: '#dc2626' }}>
          <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start', alignItems: 'center' }}>
            <IconAlertTriangle size={18} aria-hidden />
            <strong>{ui.errHeading}</strong>
          </div>
          <ul style={{ margin: '0.5rem 0 0', paddingInlineStart: '1.25rem' }}>
            {issues.map((issue, idx) => (
              <li key={`${issue.code}-${issue.zoneId ?? idx}`}>
                {issue.zoneName ? `${issue.zoneName}: ` : ''}
                {ui[ERROR_KEY[issue.code]]}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="split">
        <div className="stack">
          <section className="panel stack" aria-labelledby={`${uid}-zones`}>
            <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <h2 id={`${uid}-zones`} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <IconHome size={18} aria-hidden />
                  {ui.zonesHeading}
                </h2>
                <p className="meta" style={{ margin: '0.2rem 0 0' }}>{ui.zonesSub}</p>
              </div>
              <button
                type="button"
                className="btn primary"
                disabled={zones.length >= BOUNDS.maxZones}
                onClick={addZone}
              >
                <IconPlus size={16} aria-hidden />
                {ui.addZoneBtn}
              </button>
            </div>

            <div className="stack" style={{ gap: '0.5rem' }}>
              {zones.map((z) => {
                const res = project.zones.find((r) => r.zoneId === z.id);
                const mat = MATERIALS[z.materialId];
                const isActive = activeZone?.id === z.id;
                const zVol = res
                  ? unitSystem === 'imperial'
                    ? res.adjustedVolumeYd3
                    : res.adjustedVolumeM3
                  : 0;
                return (
                  <div
                    key={z.id}
                    className="row"
                    style={{
                      padding: '0.55rem 0.7rem',
                      borderRadius: '8px',
                      border: `1.5px solid ${isActive ? mat.color : 'var(--border, rgba(128,128,128,0.28))'}`,
                      background: isActive ? 'rgba(128,128,128,0.08)' : 'transparent',
                      gap: '0.5rem',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                    }}
                  >
                    <button
                      type="button"
                      className="btn"
                      aria-pressed={isActive}
                      onClick={() => setActiveZoneId(z.id)}
                      style={{
                        flex: '1 1 160px',
                        justifyContent: 'flex-start',
                        border: 'none',
                        background: 'transparent',
                        padding: '0.2rem',
                        textAlign: 'start',
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: 11,
                          height: 11,
                          borderRadius: '50%',
                          background: mat.color,
                          flexShrink: 0,
                          display: 'inline-block',
                        }}
                      />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        <strong>{z.name}</strong>
                        <span className="meta" style={{ display: 'block', fontSize: '0.82rem' }}>
                          {shapeName(z.shape)} · {materialName(z.materialId)}
                        </span>
                      </span>
                    </button>
                    <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', fontSize: '0.9rem' }}>
                      {fmtNum(lang, zVol, 2)} {volUnit}
                    </strong>
                    <div className="actions" style={{ gap: '0.3rem' }}>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.duplicateZoneBtn} ${z.name}`}
                        title={ui.duplicateZoneBtn}
                        disabled={zones.length >= BOUNDS.maxZones}
                        onClick={() => duplicateZone(z)}
                        style={{ padding: '0.35rem 0.45rem' }}
                      >
                        <IconCopy size={15} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.removeZoneBtn} ${z.name}`}
                        title={ui.removeZoneBtn}
                        disabled={zones.length <= 1}
                        onClick={() => removeZone(z.id)}
                        style={{ padding: '0.35rem 0.45rem' }}
                      >
                        <IconTrash size={15} aria-hidden />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {activeZone && (
            <section className="panel stack" aria-labelledby={`${uid}-editor`}>
              <h2 id={`${uid}-editor`} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconAdjustments size={18} aria-hidden />
                {ui.activeZoneHeading}
              </h2>

              <div className="pair">
                <label>
                  {ui.zoneNameLabel}
                  <input
                    type="text"
                    value={activeZone.name}
                    maxLength={60}
                    onChange={(e) => updateZone(activeZone.id, { name: e.target.value })}
                  />
                </label>
                <label>
                  {ui.shapeLabel}
                  <select
                    value={activeZone.shape}
                    onChange={(e) => updateZone(activeZone.id, { shape: e.target.value as BedShape })}
                  >
                    {SHAPE_ORDER.map((shape) => (
                      <option key={shape} value={shape}>
                        {shapeName(shape)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {activeZone.shape === 'rectangle' && (
                <div className="pair">
                  <label>
                    {ui.dimLength} ({lenUnit})
                    <input
                      type="number"
                      step="any"
                      min={0}
                      max={unitSystem === 'imperial' ? BOUNDS.maxDimImperial : BOUNDS.maxDimMetric}
                      value={numVal(activeZone.dims.length)}
                      onChange={(e) => updateZoneDim(activeZone.id, 'length', parseInputNum(e.target.value))}
                    />
                  </label>
                  <label>
                    {ui.dimWidth} ({lenUnit})
                    <input
                      type="number"
                      step="any"
                      min={0}
                      max={unitSystem === 'imperial' ? BOUNDS.maxDimImperial : BOUNDS.maxDimMetric}
                      value={numVal(activeZone.dims.width)}
                      onChange={(e) => updateZoneDim(activeZone.id, 'width', parseInputNum(e.target.value))}
                    />
                  </label>
                </div>
              )}

              {activeZone.shape === 'circle' && (
                <label>
                  {ui.dimDiameter} ({lenUnit})
                  <input
                    type="number"
                    step="any"
                    min={0}
                    max={unitSystem === 'imperial' ? BOUNDS.maxDimImperial : BOUNDS.maxDimMetric}
                    value={numVal(activeZone.dims.diameter)}
                    onChange={(e) => updateZoneDim(activeZone.id, 'diameter', parseInputNum(e.target.value))}
                  />
                </label>
              )}

              {activeZone.shape === 'ring' && (
                <div className="pair">
                  <label>
                    {ui.dimOuterDiameter} ({lenUnit})
                    <input
                      type="number"
                      step="any"
                      min={0}
                      max={unitSystem === 'imperial' ? BOUNDS.maxDimImperial : BOUNDS.maxDimMetric}
                      value={numVal(activeZone.dims.outerDiameter)}
                      onChange={(e) => updateZoneDim(activeZone.id, 'outerDiameter', parseInputNum(e.target.value))}
                    />
                  </label>
                  <label>
                    {ui.dimInnerDiameter} ({lenUnit})
                    <input
                      type="number"
                      step="any"
                      min={0}
                      max={unitSystem === 'imperial' ? BOUNDS.maxDimImperial : BOUNDS.maxDimMetric}
                      value={numVal(activeZone.dims.innerDiameter)}
                      onChange={(e) => updateZoneDim(activeZone.id, 'innerDiameter', parseInputNum(e.target.value))}
                    />
                  </label>
                </div>
              )}

              {activeZone.shape === 'triangle' && (
                <div className="pair">
                  <label>
                    {ui.dimBase} ({lenUnit})
                    <input
                      type="number"
                      step="any"
                      min={0}
                      max={unitSystem === 'imperial' ? BOUNDS.maxDimImperial : BOUNDS.maxDimMetric}
                      value={numVal(activeZone.dims.base)}
                      onChange={(e) => updateZoneDim(activeZone.id, 'base', parseInputNum(e.target.value))}
                    />
                  </label>
                  <label>
                    {ui.dimHeight} ({lenUnit})
                    <input
                      type="number"
                      step="any"
                      min={0}
                      max={unitSystem === 'imperial' ? BOUNDS.maxDimImperial : BOUNDS.maxDimMetric}
                      value={numVal(activeZone.dims.height)}
                      onChange={(e) => updateZoneDim(activeZone.id, 'height', parseInputNum(e.target.value))}
                    />
                  </label>
                </div>
              )}

              {activeZone.shape === 'trapezoid' && (
                <div className="stack" style={{ gap: '0.6rem' }}>
                  <div className="pair">
                    <label>
                      {ui.dimTopWidth} ({lenUnit})
                      <input
                        type="number"
                        step="any"
                        min={0}
                        max={unitSystem === 'imperial' ? BOUNDS.maxDimImperial : BOUNDS.maxDimMetric}
                        value={numVal(activeZone.dims.topWidth)}
                        onChange={(e) => updateZoneDim(activeZone.id, 'topWidth', parseInputNum(e.target.value))}
                      />
                    </label>
                    <label>
                      {ui.dimBottomWidth} ({lenUnit})
                      <input
                        type="number"
                        step="any"
                        min={0}
                        max={unitSystem === 'imperial' ? BOUNDS.maxDimImperial : BOUNDS.maxDimMetric}
                        value={numVal(activeZone.dims.bottomWidth)}
                        onChange={(e) => updateZoneDim(activeZone.id, 'bottomWidth', parseInputNum(e.target.value))}
                      />
                    </label>
                  </div>
                  <label>
                    {ui.dimHeight} ({lenUnit})
                    <input
                      type="number"
                      step="any"
                      min={0}
                      max={unitSystem === 'imperial' ? BOUNDS.maxDimImperial : BOUNDS.maxDimMetric}
                      value={numVal(activeZone.dims.height)}
                      onChange={(e) => updateZoneDim(activeZone.id, 'height', parseInputNum(e.target.value))}
                    />
                  </label>
                </div>
              )}

              <div className="pair">
                <label>
                  {ui.materialLabel}
                  <select
                    value={activeZone.materialId}
                    onChange={(e) => updateZone(activeZone.id, { materialId: e.target.value as MaterialId })}
                  >
                    {MATERIAL_CATEGORIES.map((cat) => (
                      <optgroup key={cat} label={ui[CATEGORY_KEY[cat]]}>
                        {MATERIAL_ORDER.filter((id) => MATERIALS[id].category === cat).map((id) => (
                          <option key={id} value={id}>
                            {materialName(id)}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>

                <label>
                  {ui.depthLabel} ({depthUnit})
                  <div className="row" style={{ gap: '0.4rem' }}>
                    <input
                      type="number"
                      step="any"
                      min={unitSystem === 'imperial' ? BOUNDS.minDepthIn : BOUNDS.minDepthCm}
                      max={unitSystem === 'imperial' ? BOUNDS.maxDepthIn : BOUNDS.maxDepthCm}
                      value={numVal(activeZone.depth)}
                      onChange={(e) => updateZone(activeZone.id, { depth: parseInputNum(e.target.value) })}
                    />
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        const mat = MATERIALS[activeZone.materialId];
                        updateZone(activeZone.id, {
                          depth: unitSystem === 'imperial' ? mat.defaultDepthIn : mat.defaultDepthCm,
                        });
                      }}
                    >
                      {ui.applyRecommendedDepth}
                    </button>
                  </div>
                </label>
              </div>

              {activeZone.materialId === 'custom' && (
                <label>
                  {ui.customDensityLabel} ({densityUnit})
                  <input
                    type="number"
                    step="any"
                    min={unitSystem === 'imperial' ? BOUNDS.minCustomDensityLbYd3 : BOUNDS.minCustomDensityKgM3}
                    max={unitSystem === 'imperial' ? BOUNDS.maxCustomDensityLbYd3 : BOUNDS.maxCustomDensityKgM3}
                    value={numVal(customDensityDisplay)}
                    onChange={(e) => setCustomDensityDisplay(parseInputNum(e.target.value))}
                  />
                </label>
              )}

              <Range
                label={`${ui.wasteLabel} (${formatPercent(lang, wastePct / 100)})`}
                value={wastePct}
                min={BOUNDS.minWastePct}
                max={BOUNDS.maxWastePct}
                step={1}
                unit="%"
                onChange={setWastePct}
              />
            </section>
          )}
        </div>

        <div className="stack">
          <section className="panel stack" aria-labelledby={`${uid}-summary`}>
            <h2 id={`${uid}-summary`} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconCalculator size={18} aria-hidden />
              {ui.summaryHeading}
            </h2>
            <div className="pair">
              <div className="stat">
                <span className="meta">{ui.kpiVolumeLabel}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {fmtNum(lang, totalDisplayVol, 2)} {volUnit}
                </strong>
                <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {ui.kpiAltVolumePrefix}: {altVolText}
                </span>
              </div>
              <div className="stat">
                <span className="meta">{ui.kpiWeightLabel}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {fmtNum(lang, totalDisplayWt, 2)} {wtUnit}
                </strong>
                <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {unitSystem === 'imperial'
                    ? `${fmtNum(lang, project.totalWeightLb, 0)} lb`
                    : `${fmtNum(lang, project.totalWeightKg, 0)} kg`}
                </span>
              </div>
              <div className="stat">
                <span className="meta">{ui.kpiAreaLabel}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {fmtNum(lang, totalDisplayArea, 1)} {areaUnit}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.kpiZonesLabel}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {project.zones.length} / {project.groups.length}
                </strong>
                <span className="meta">{ui.kpiRecommendedHint}</span>
              </div>
            </div>
          </section>

          {activeZone && (
            <section className="panel stack" aria-labelledby={`${uid}-diagram`}>
              <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                <h2 id={`${uid}-diagram`} style={{ margin: 0 }}>
                  {ui.diagramHeading}
                </h2>
                <span className="meta">
                  {activeZone.name} · {materialName(activeZone.materialId)}
                </span>
              </div>
              <BedDiagramSvg zone={activeZone} unitSystem={unitSystem} lang={lang} ui={ui} />
            </section>
          )}

          <section className="panel stack" aria-labelledby={`${uid}-bagbulk`}>
            <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 id={`${uid}-bagbulk`} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconCircleCheck size={18} aria-hidden />
                {ui.bagBulkHeading}
              </h2>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  const targetMat =
                    scopeTotals.materialId === 'mixed'
                      ? (activeZone?.materialId ?? 'hardwood-mulch')
                      : scopeTotals.materialId;
                  setPricing(defaultPricingForMaterial(targetMat, unitSystem));
                }}
              >
                {ui.loadTypicalPricingBtn}
              </button>
            </div>

            <div className="pair">
              <label>
                {ui.scopeLabel}
                <select value={scope} onChange={(e) => setScope(e.target.value as ComparisonScope)}>
                  <option value="active-material">{ui.scopeActiveMaterial}</option>
                  <option value="active-zone">{ui.scopeActiveZone}</option>
                  <option value="all-zones">{ui.scopeAllZones}</option>
                </select>
              </label>
              <label>
                {ui.bagSizeLabel}
                <select
                  value={pricing.bagSizeId}
                  onChange={(e) =>
                    setPricing((p) => ({ ...p, bagSizeId: e.target.value as BagSizeId }))
                  }
                >
                  {BAG_SIZE_ORDER.map((id) => (
                    <option key={id} value={id}>
                      {bagName(id)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {scopeTotals.materialId === 'mixed' && (
              <p className="meta" style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', margin: 0 }}>
                <IconInfoCircle size={16} aria-hidden />
                {ui.mixedMaterialsNote}
              </p>
            )}

            <div className="pair">
              <label>
                {ui.bagPriceLabel}
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={BOUNDS.maxBagPrice}
                  value={numVal(pricing.bagPrice)}
                  onChange={(e) => setPricing((p) => ({ ...p, bagPrice: parseInputNum(e.target.value) }))}
                />
              </label>
              <label>
                {ui.bulkPriceLabel} (/{volUnit})
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={BOUNDS.maxBulkPrice}
                  value={numVal(pricing.bulkPricePerUnit)}
                  onChange={(e) =>
                    setPricing((p) => ({ ...p, bulkPricePerUnit: parseInputNum(e.target.value) }))
                  }
                />
              </label>
              <label>
                {ui.deliveryFeeLabel}
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={BOUNDS.maxDeliveryFee}
                  value={numVal(pricing.deliveryFee)}
                  onChange={(e) =>
                    setPricing((p) => ({ ...p, deliveryFee: parseInputNum(e.target.value) }))
                  }
                />
              </label>
            </div>

            <div className="pair">
              <div
                className="stat"
                style={{
                  borderColor: comparison.cheaperOption === 'bagged' ? '#16a34a' : undefined,
                  borderWidth: comparison.cheaperOption === 'bagged' ? 2 : 1,
                }}
              >
                <span className="row" style={{ width: '100%', alignItems: 'center' }}>
                  <span className="meta">{ui.baggedCardTitle}</span>
                  {comparison.cheaperOption === 'bagged' && (
                    <strong style={{ color: '#16a34a', fontSize: '0.8rem' }}>{ui.badgeCheaper}</strong>
                  )}
                  {comparison.cheaperOption === 'tie' && (
                    <strong className="meta" style={{ fontSize: '0.8rem' }}>{ui.badgeTie}</strong>
                  )}
                </span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {fmtUsd(lang, comparison.baggedTotalCost)}
                </strong>
                <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {comparison.bagsNeeded} {ui.bagsCountSuffix} · {bagName(comparison.bagSizeId)}
                </span>
                <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {ui.bagUnitPriceLabel}: {fmtUsd(lang, comparison.bagCostPerDisplayUnit)}/{volUnit}
                </span>
              </div>

              <div
                className="stat"
                style={{
                  borderColor: comparison.cheaperOption === 'bulk' ? '#16a34a' : undefined,
                  borderWidth: comparison.cheaperOption === 'bulk' ? 2 : 1,
                }}
              >
                <span className="row" style={{ width: '100%', alignItems: 'center' }}>
                  <span className="meta">{ui.bulkCardTitle}</span>
                  {comparison.cheaperOption === 'bulk' && (
                    <strong style={{ color: '#16a34a', fontSize: '0.8rem' }}>{ui.badgeCheaper}</strong>
                  )}
                  {comparison.cheaperOption === 'tie' && (
                    <strong className="meta" style={{ fontSize: '0.8rem' }}>{ui.badgeTie}</strong>
                  )}
                </span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {fmtUsd(lang, comparison.bulkExactCost)}
                </strong>
                <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {ui.bulkExactLabel}: {fmtNum(lang, unitSystem === 'imperial' ? comparison.volumeYd3 : comparison.volumeM3, 2)} {volUnit}
                </span>
                <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {ui.bulkRoundedLabel}: {fmtNum(lang, comparison.bulkRecommendedUnits, 1)} {volUnit} = {fmtUsd(lang, comparison.bulkRecommendedCost)}
                </span>
              </div>
            </div>

            <div className="panel" style={{ padding: '0.7rem 0.9rem' }}>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {comparison.cheaperOption === 'bulk'
                  ? `${ui.winnerBulkMsg} ${fmtUsd(lang, comparison.savings)} (${ui.vsExactSuffix})`
                  : comparison.cheaperOption === 'bagged'
                    ? `${ui.winnerBagsMsg} ${fmtUsd(lang, comparison.savings)} (${ui.vsExactSuffix})`
                    : ui.winnerTieMsg}
              </strong>
              <p className="meta" style={{ margin: '0.25rem 0 0', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {ui.roundedNoteLabel}{' '}
                {comparison.recommendedCheaperOption === 'bulk'
                  ? `${ui.winnerBulkMsg} ${fmtUsd(lang, comparison.recommendedSavings)}`
                  : comparison.recommendedCheaperOption === 'bagged'
                    ? `${ui.winnerBagsMsg} ${fmtUsd(lang, comparison.recommendedSavings)}`
                    : ui.winnerTieMsg}
              </p>
            </div>

            <div className="stack" style={{ gap: '0.25rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <strong>{ui.breakEvenLabel}</strong>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {comparison.breakEvenReason === 'crossing' && comparison.breakEvenVolumeDisplay !== null
                    ? `${fmtNum(lang, comparison.breakEvenVolumeDisplay, 2)} ${volUnit} (${comparison.breakEvenBags ?? 0} ${ui.breakEvenBagsSuffix})`
                    : comparison.breakEvenReason === 'bags-always-cheaper'
                      ? ui.breakEvenAlwaysBags
                      : comparison.breakEvenReason === 'bulk-always-cheaper'
                        ? ui.breakEvenAlwaysBulk
                        : ui.breakEvenZeroVolume}
                </strong>
              </div>
              <BreakEvenBarSvg comparison={comparison} unitSystem={unitSystem} lang={lang} ui={ui} />
              {comparison.breakEvenReason === 'crossing' && (
                <p className="meta" style={{ margin: 0 }}>{ui.breakEvenExplain}</p>
              )}
              {BAG_SIZES[pricing.bagSizeId].kind === 'weight' && (
                <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  1 {bagName(pricing.bagSizeId)} ≈ {fmtNum(lang, unitSystem === 'imperial' ? comparison.bagVolumeM3 / 0.028316846592 : comparison.bagVolumeM3 * 1000, 2)}{' '}
                  {unitSystem === 'imperial' ? 'cu ft' : 'L'}
                </span>
              )}
            </div>
          </section>
        </div>
      </div>

      <section className="panel stack" aria-labelledby={`${uid}-materials-table`}>
        <h2 id={`${uid}-materials-table`} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <IconTable size={18} aria-hidden />
          {ui.shoppingListHeading}
        </h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colMaterial}</th>
                <th>{ui.colZones}</th>
                <th>{ui.colArea}</th>
                <th>{ui.colExactVol}</th>
                <th>{ui.colBulkOrder}</th>
                <th>{ui.colWeight}</th>
                <th>{ui.colDensity}</th>
              </tr>
            </thead>
            <tbody>
              {project.groups.map((g) => {
                const mat = MATERIALS[g.materialId];
                return (
                  <tr key={g.materialId}>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                        <span
                          aria-hidden="true"
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            background: mat.color,
                            display: 'inline-block',
                          }}
                        />
                        {materialName(g.materialId)}
                      </span>
                    </td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>{g.zoneCount}</td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtNum(lang, unitSystem === 'imperial' ? g.areaSqFt : g.areaM2, 1)} {areaUnit}
                    </td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtNum(lang, unitSystem === 'imperial' ? g.adjustedVolumeYd3 : g.adjustedVolumeM3, 2)} {volUnit}
                    </td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      <strong>
                        {fmtNum(lang, unitSystem === 'imperial' ? g.recommendedBulkYd3 : g.recommendedBulkM3, 1)} {volUnit}
                      </strong>
                    </td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtNum(lang, unitSystem === 'imperial' ? g.shortTons : g.metricTonnes, 2)} {wtUnit}
                    </td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtNum(lang, unitSystem === 'imperial' ? g.densityLbYd3 : g.densityKgM3, 0)} {densityUnit}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel stack" aria-labelledby={`${uid}-zones-table`}>
        <h2 id={`${uid}-zones-table`} style={{ margin: 0 }}>{ui.zoneTableHeading}</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colZone}</th>
                <th>{ui.colShape}</th>
                <th>{ui.colMaterial}</th>
                <th>{ui.colArea}</th>
                <th>{ui.colDepth}</th>
                <th>{ui.colVolume}</th>
                <th>{ui.colWeight}</th>
              </tr>
            </thead>
            <tbody>
              {project.zones.map((z) => (
                <tr key={z.zoneId}>
                  <td>{z.name}</td>
                  <td>{shapeName(z.shape)}</td>
                  <td>{materialName(z.materialId)}</td>
                  <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {fmtNum(lang, unitSystem === 'imperial' ? z.areaSqFt : z.areaM2, 1)} {areaUnit}
                  </td>
                  <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {fmtNum(lang, unitSystem === 'imperial' ? z.depthIn : z.depthCm, 1)} {depthUnit}
                  </td>
                  <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {fmtNum(lang, unitSystem === 'imperial' ? z.adjustedVolumeYd3 : z.adjustedVolumeM3, 2)} {volUnit}
                  </td>
                  <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {fmtNum(lang, unitSystem === 'imperial' ? z.shortTons : z.metricTonnes, 2)} {wtUnit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel stack" aria-labelledby={`${uid}-export`}>
        <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 id={`${uid}-export`} style={{ margin: 0 }}>{ui.exportHeading}</h2>
          <div className="actions">
            <Copy text={shoppingListText} common={common}>
              {ui.copyShoppingListBtn}
            </Copy>
            <Download
              common={common}
              text={csvReport}
              name="mulch-gravel-topsoil-plan.csv"
              type="text/csv"
            />
          </div>
        </div>
        <pre
          className="output"
          dir="ltr"
          style={{
            margin: 0,
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
            fontVariantNumeric: 'tabular-nums',
            fontSize: '0.85rem',
          }}
        >
          {shoppingListText}
        </pre>
        <p className="meta" style={{ margin: 0 }}>{ui.privacyNote}</p>
      </section>
    </div>
  );
}
