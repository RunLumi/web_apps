import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCalculator,
  IconChevronDown,
  IconChevronUp,
  IconInfoCircle,
  IconRestore,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildFbaCsv,
  buildSensitivityCurve,
  buildSummaryText,
  calculateFbaComparison,
  CATEGORY_ORDER,
  cmToIn,
  DEFAULT_FBA_INPUT,
  inToCm,
  kgToLb,
  lbToKg,
  MAX_DIM_IN,
  MAX_MONEY,
  MAX_MONTHLY_UNITS,
  MAX_MONTHS,
  MAX_PCT,
  MAX_WEIGHT_LB,
  PRODUCT_PRESET_ORDER,
  PRODUCT_PRESETS,
  solveTargetPrice,
  type CategoryId,
  type ChannelBreakdown,
  type FbaInput,
  type FulfillmentMode,
  type PpcMode,
  type ProductPresetId,
  type SensitivityPoint,
  type SizeTierId,
  type StorageSeason,
  type TargetMode,
  type UnitSystem,
} from './fba';

type FormStrings = {
  sellingPrice: string;
  customReferralPct: string;
  length: string;
  width: string;
  height: string;
  weight: string;
  unitCost: string;
  freightDutyPerUnit: string;
  prepPackagingPerUnit: string;
  inboundPlacementPerUnit: string;
  lowInventoryFeePerUnit: string;
  storageMonths: string;
  storageOffPeakStdRate: string;
  storagePeakStdRate: string;
  storageOffPeakOverRate: string;
  storagePeakOverRate: string;
  fbaFeeOverride: string;
  fbmShippingCost: string;
  fbmPickPackCost: string;
  ppcAcosPct: string;
  ppcSpendPerUnit: string;
  returnRatePct: string;
};

const CATEGORY_LABEL_KEYS: Record<CategoryId, string> = {
  'amazon-device': 'catAmazonDevice',
  'home-kitchen': 'catHomeKitchen',
  electronics: 'catElectronics',
  apparel: 'catApparel',
  'beauty-health': 'catBeautyHealth',
  toys: 'catToys',
  books: 'catBooks',
  automotive: 'catAutomotive',
  grocery: 'catGrocery',
  pet: 'catPet',
  sports: 'catSports',
  custom: 'catCustom',
};

const PRESET_LABEL_KEYS: Record<ProductPresetId, string> = {
  'desk-lamp': 'presetDeskLamp',
  'baking-mat': 'presetBakingMat',
  'water-bottle': 'presetWaterBottle',
  'electronics-hub': 'presetElectronicsHub',
};

const TIER_LABEL_KEYS: Record<SizeTierId, string> = {
  'small-standard': 'tierSmallStandard',
  'large-standard': 'tierLargeStandard',
  'large-bulky': 'tierLargeBulky',
  'extra-large-0-50': 'tierExtraLarge050',
  'extra-large-50-70': 'tierExtraLarge5070',
  'extra-large-70-150': 'tierExtraLarge70150',
  'extra-large-150-plus': 'tierExtraLarge150Plus',
};

function toDisplayDim(inches: number, unit: UnitSystem): string {
  const val = unit === 'metric' ? inToCm(inches) : inches;
  return Number(val.toFixed(2)).toString();
}

function toDisplayWeight(lb: number, unit: UnitSystem): string {
  const val = unit === 'metric' ? lbToKg(lb) : lb;
  return Number(val.toFixed(3)).toString();
}

function toFormStrings(input: FbaInput, unit: UnitSystem): FormStrings {
  return {
    sellingPrice: String(input.sellingPrice),
    customReferralPct: String(input.customReferralPct),
    length: toDisplayDim(input.lengthIn, unit),
    width: toDisplayDim(input.widthIn, unit),
    height: toDisplayDim(input.heightIn, unit),
    weight: toDisplayWeight(input.weightLb, unit),
    unitCost: String(input.unitCost),
    freightDutyPerUnit: String(input.freightDutyPerUnit),
    prepPackagingPerUnit: String(input.prepPackagingPerUnit),
    inboundPlacementPerUnit: String(input.inboundPlacementPerUnit),
    lowInventoryFeePerUnit: String(input.lowInventoryFeePerUnit),
    storageMonths: String(input.storageMonths),
    storageOffPeakStdRate: String(input.storageOffPeakStdRate),
    storagePeakStdRate: String(input.storagePeakStdRate),
    storageOffPeakOverRate: String(input.storageOffPeakOverRate),
    storagePeakOverRate: String(input.storagePeakOverRate),
    fbaFeeOverride: input.fbaFeeOverride === null ? '' : String(input.fbaFeeOverride),
    fbmShippingCost: String(input.fbmShippingCost),
    fbmPickPackCost: String(input.fbmPickPackCost),
    ppcAcosPct: String(input.ppcAcosPct),
    ppcSpendPerUnit: String(input.ppcSpendPerUnit),
    returnRatePct: String(input.returnRatePct),
  };
}

function parseNum(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function formatUsd(lang: AppProps['lang'], value: number): string {
  const absFormatted = formatNumber(lang, Math.abs(value), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${value < 0 ? '-' : ''}$${absFormatted}`;
}

function formatPct2(lang: AppProps['lang'], pct: number): string {
  return formatNumber(lang, pct / 100, {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDec(lang: AppProps['lang'], value: number, digits = 2): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

type WaterfallSegment = {
  key: string;
  label: string;
  value: number;
  color: string;
};

function WaterfallSvg({
  lang,
  channel,
  ui,
}: {
  lang: AppProps['lang'];
  channel: ChannelBreakdown;
  ui: Record<string, string>;
}) {
  const clipId = useId();
  const isLoss = channel.netProfit < 0;
  const totalScale = Math.max(isLoss ? channel.totalCosts : channel.sellingPrice, 0.01);
  const storageAndMisc =
    channel.storageFee + channel.inboundPlacementFee + channel.lowInventoryFee;

  const segments: WaterfallSegment[] = [
    { key: 'cogs', label: ui.legendCogs, value: channel.landedCogs, color: '#64748b' },
    { key: 'referral', label: ui.legendReferral, value: channel.referralFee, color: '#d97706' },
    {
      key: 'fulfill',
      label: ui.legendFulfillment,
      value: channel.fulfillmentFee,
      color: '#0284c7',
    },
    ...(storageAndMisc > 0
      ? [
          {
            key: 'storage',
            label: ui.legendStorage,
            value: storageAndMisc,
            color: '#0891b2',
          },
        ]
      : []),
    { key: 'ads', label: ui.legendAds, value: channel.ppcCost, color: '#7c3aed' },
    { key: 'returns', label: ui.legendReturns, value: channel.returnCost, color: '#e11d48' },
    isLoss
      ? {
          key: 'loss',
          label: ui.legendLoss,
          value: Math.abs(channel.netProfit),
          color: '#dc2626',
        }
      : {
          key: 'profit',
          label: ui.legendProfit,
          value: channel.netProfit,
          color: '#059669',
        },
  ];

  const barX = 12;
  const barY = 16;
  const barW = 496;
  const barH = 38;
  let cursor = barX;

  const visibleSegments: WaterfallSegment[] = segments.filter((s) => s.value > 0);
  const rects = visibleSegments.map((seg) => {
    const segW = Math.max(0, (seg.value / totalScale) * barW);
    const x = cursor;
    cursor += segW;
    return { ...seg, x, w: segW };
  });

  const rows = Math.ceil(segments.length / 2);
  const svgHeight = 76 + rows * 22;

  return (
    <svg
      viewBox={`0 0 520 ${svgHeight}`}
      width="100%"
      role="img"
      aria-label={ui.waterfallAria}
      style={{ display: 'block', maxWidth: '100%' }}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={barX} y={barY} width={barW} height={barH} rx={8} />
        </clipPath>
      </defs>
      <rect
        x={barX}
        y={barY}
        width={barW}
        height={barH}
        rx={8}
        fill="rgba(148, 163, 184, 0.18)"
      />
      <g clipPath={`url(#${clipId})`}>
        {rects.map((seg) => (
          <rect
            key={seg.key}
            x={seg.x}
            y={barY}
            width={seg.w}
            height={barH}
            fill={seg.color}
          />
        ))}
      </g>
      {rects.map((seg) => {
        const share = (seg.value / totalScale) * 100;
        if (seg.w < 42) return null;
        return (
          <text
            key={`${seg.key}-pct`}
            x={seg.x + seg.w / 2}
            y={barY + barH / 2 + 4}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="#ffffff"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {Math.round(share)}%
          </text>
        );
      })}
      {segments.map((seg, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const lx = 12 + col * 255;
        const ly = 72 + row * 22;
        return (
          <g key={`${seg.key}-leg`} transform={`translate(${lx}, ${ly})`}>
            <rect x={0} y={0} width={11} height={11} rx={3} fill={seg.color} />
            <text
              x={17}
              y={10}
              fontSize="11.5"
              fill="currentColor"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {seg.label}: {formatUsd(lang, seg.value)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function ProfitCurveSvg({
  lang,
  points,
  currentPrice,
  breakEvenFba,
  breakEvenFbm,
  ui,
}: {
  lang: AppProps['lang'];
  points: SensitivityPoint[];
  currentPrice: number;
  breakEvenFba: number | null;
  breakEvenFbm: number | null;
  ui: Record<string, string>;
}) {
  if (points.length < 2) return null;

  const padL = 52;
  const padR = 16;
  const padT = 24;
  const padB = 34;
  const width = 520;
  const height = 230;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const minX = points[0].price;
  const maxX = points[points.length - 1].price;
  const spanX = Math.max(maxX - minX, 1);

  const allY = points.flatMap((p) => [p.fbaProfit, p.fbmProfit]);
  const rawMinY = Math.min(-5, ...allY);
  const rawMaxY = Math.max(10, ...allY);
  const minY = Math.floor(rawMinY / 5) * 5;
  const maxY = Math.ceil(rawMaxY / 5) * 5;
  const spanY = Math.max(maxY - minY, 10);

  const xPos = (price: number) => padL + ((price - minX) / spanX) * plotW;
  const yPos = (val: number) => padT + ((maxY - val) / spanY) * plotH;

  const fbaPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${xPos(p.price).toFixed(1)},${yPos(p.fbaProfit).toFixed(1)}`)
    .join(' ');
  const fbmPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${xPos(p.price).toFixed(1)},${yPos(p.fbmProfit).toFixed(1)}`)
    .join(' ');

  const rawTicks: number[] = [minY, Math.round((minY + maxY) / 2), 0, maxY];
  const yTicks = rawTicks.filter((v, i, arr) => arr.indexOf(v) === i);
  const zeroY = yPos(0);
  const showCurrent = currentPrice >= minX && currentPrice <= maxX;
  const showBeFba = breakEvenFba !== null && breakEvenFba >= minX && breakEvenFba <= maxX;
  const showBeFbm = breakEvenFbm !== null && breakEvenFbm >= minX && breakEvenFbm <= maxX;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      role="img"
      aria-label={ui.curveAria}
      style={{ display: 'block', maxWidth: '100%' }}
    >
      {yTicks.map((tick) => {
        const y = yPos(tick);
        return (
          <g key={`yt-${tick}`}>
            <line
              x1={padL}
              y1={y}
              x2={width - padR}
              y2={y}
              stroke="currentColor"
              strokeOpacity={tick === 0 ? 0.5 : 0.14}
              strokeDasharray={tick === 0 ? '4 4' : undefined}
            />
            <text
              x={padL - 8}
              y={y + 4}
              textAnchor="end"
              fontSize="10.5"
              fill="currentColor"
              fillOpacity={0.78}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {formatUsd(lang, tick)}
            </text>
          </g>
        );
      })}

      <path d={fbmPath} fill="none" stroke="#d97706" strokeWidth={2.2} strokeDasharray="5 3" />
      <path d={fbaPath} fill="none" stroke="#059669" strokeWidth={2.6} />

      {showBeFbm && breakEvenFbm !== null && (
        <circle cx={xPos(breakEvenFbm)} cy={zeroY} r={4} fill="#d97706" />
      )}

      {showBeFba && breakEvenFba !== null && (() => {
        const bx = xPos(breakEvenFba);
        const anchor = bx < padL + 58 ? 'start' : bx > width - padR - 58 ? 'end' : 'middle';
        return (
          <g>
            <line
              x1={bx}
              y1={padT}
              x2={bx}
              y2={padT + plotH}
              stroke="#dc2626"
              strokeWidth={1.3}
              strokeDasharray="3 3"
            />
            <circle cx={bx} cy={zeroY} r={4.5} fill="#dc2626" />
            <text
              x={bx}
              y={padT - 8}
              textAnchor={anchor}
              fontSize="10"
              fontWeight="600"
              fill="#dc2626"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {ui.markerBreakEven}: {formatUsd(lang, breakEvenFba)}
            </text>
          </g>
        );
      })()}

      {showCurrent && (
        <g>
          <line
            x1={xPos(currentPrice)}
            y1={padT}
            x2={xPos(currentPrice)}
            y2={padT + plotH}
            stroke="#0284c7"
            strokeWidth={1.2}
            strokeOpacity={0.6}
            strokeDasharray="2 3"
          />
          <circle
            cx={xPos(currentPrice)}
            cy={yPos(
              points.reduce((best, p) =>
                Math.abs(p.price - currentPrice) < Math.abs(best.price - currentPrice) ? p : best,
              ).fbaProfit,
            )}
            r={4.5}
            fill="#0284c7"
          />
        </g>
      )}

      <text
        x={padL}
        y={height - 10}
        fontSize="10.5"
        fill="currentColor"
        fillOpacity={0.78}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {formatUsd(lang, minX)}
      </text>
      <text
        x={padL + plotW / 2}
        y={height - 10}
        textAnchor="middle"
        fontSize="10.5"
        fill="currentColor"
        fillOpacity={0.78}
      >
        {ui.axisPrice}
      </text>
      <text
        x={width - padR}
        y={height - 10}
        textAnchor="end"
        fontSize="10.5"
        fill="currentColor"
        fillOpacity={0.78}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {formatUsd(lang, maxX)}
      </text>

      <g transform={`translate(${padL}, ${padT + 6})`}>
        <rect x={0} y={0} width={11} height={3} fill="#059669" rx={1.5} />
        <text x={16} y={4.5} fontSize="10.5" fill="currentColor">
          {ui.legendFba}
        </text>
        <rect x={95} y={0} width={11} height={3} fill="#d97706" rx={1.5} />
        <text x={111} y={4.5} fontSize="10.5" fill="currentColor">
          {ui.legendFbm}
        </text>
        {showCurrent && (
          <>
            <circle cx={196} cy={1.5} r={3.5} fill="#0284c7" />
            <text x={204} y={4.5} fontSize="10.5" fill="currentColor">
              {ui.markerCurrent}
            </text>
          </>
        )}
      </g>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('imperial');
  const [activeMode, setActiveMode] = useState<FulfillmentMode>('fba');
  const [preset, setPreset] = useState<ProductPresetId | null>('desk-lamp');
  const [category, setCategory] = useState<CategoryId>(DEFAULT_FBA_INPUT.category);
  const [storageSeason, setStorageSeason] = useState<StorageSeason>(
    DEFAULT_FBA_INPUT.storageSeason,
  );
  const [ppcMode, setPpcMode] = useState<PpcMode>(DEFAULT_FBA_INPUT.ppcMode);
  const [monthlyUnits, setMonthlyUnits] = useState<number>(DEFAULT_FBA_INPUT.monthlyUnits);
  const [form, setForm] = useState<FormStrings>(() =>
    toFormStrings(DEFAULT_FBA_INPUT, 'imperial'),
  );
  const [scheduleExpanded, setScheduleExpanded] = useState<boolean>(false);
  const [solverMode, setSolverMode] = useState<TargetMode>('margin');
  const [targetProfitRaw, setTargetProfitRaw] = useState<string>('10');
  const [targetMarginRaw, setTargetMarginRaw] = useState<string>('25');

  const input: FbaInput = useMemo(() => {
    const rawL = parseNum(form.length);
    const rawW = parseNum(form.width);
    const rawH = parseNum(form.height);
    const rawWt = parseNum(form.weight);
    const overrideRaw = form.fbaFeeOverride.trim();

    return {
      sellingPrice: parseNum(form.sellingPrice),
      category,
      customReferralPct: parseNum(form.customReferralPct),
      lengthIn: unitSystem === 'metric' ? cmToIn(rawL) : rawL,
      widthIn: unitSystem === 'metric' ? cmToIn(rawW) : rawW,
      heightIn: unitSystem === 'metric' ? cmToIn(rawH) : rawH,
      weightLb: unitSystem === 'metric' ? kgToLb(rawWt) : rawWt,
      unitCost: parseNum(form.unitCost),
      freightDutyPerUnit: parseNum(form.freightDutyPerUnit),
      prepPackagingPerUnit: parseNum(form.prepPackagingPerUnit),
      inboundPlacementPerUnit: parseNum(form.inboundPlacementPerUnit),
      lowInventoryFeePerUnit: parseNum(form.lowInventoryFeePerUnit),
      storageSeason,
      storageMonths: parseNum(form.storageMonths),
      storageOffPeakStdRate: parseNum(form.storageOffPeakStdRate),
      storagePeakStdRate: parseNum(form.storagePeakStdRate),
      storageOffPeakOverRate: parseNum(form.storageOffPeakOverRate),
      storagePeakOverRate: parseNum(form.storagePeakOverRate),
      fbaFeeOverride: overrideRaw === '' ? null : Number(overrideRaw),
      fbmShippingCost: parseNum(form.fbmShippingCost),
      fbmPickPackCost: parseNum(form.fbmPickPackCost),
      ppcMode,
      ppcAcosPct: parseNum(form.ppcAcosPct),
      ppcSpendPerUnit: parseNum(form.ppcSpendPerUnit),
      returnRatePct: parseNum(form.returnRatePct),
      monthlyUnits,
    };
  }, [form, unitSystem, category, storageSeason, ppcMode, monthlyUnits]);

  const result = useMemo(() => calculateFbaComparison(input), [input]);
  const curve = useMemo(() => buildSensitivityCurve(input, 29), [input]);
  const solverTargetVal = parseNum(
    solverMode === 'profit' ? targetProfitRaw : targetMarginRaw,
  );
  const solverResult = useMemo(
    () => solveTargetPrice(input, activeMode, solverMode, solverTargetVal),
    [input, activeMode, solverMode, solverTargetVal],
  );

  const tierLabel = result ? ui[TIER_LABEL_KEYS[result.size.tier]] : '';
  const activeChannel = result ? (activeMode === 'fba' ? result.fba : result.fbm) : null;
  const activeBreakEven = result
    ? activeMode === 'fba'
      ? result.breakEvenFba
      : result.breakEvenFbm
    : null;

  const csv = useMemo(
    () => (curve.length > 0 ? buildFbaCsv(curve, ui) : ''),
    [curve, ui],
  );
  const summaryText = useMemo(
    () => (result ? buildSummaryText(result, activeMode, tierLabel, ui) : ''),
    [result, activeMode, tierLabel, ui],
  );

  const updateField = (key: keyof FormStrings) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (
      key !== 'storageOffPeakStdRate' &&
      key !== 'storagePeakStdRate' &&
      key !== 'storageOffPeakOverRate' &&
      key !== 'storagePeakOverRate' &&
      key !== 'fbaFeeOverride' &&
      key !== 'lowInventoryFeePerUnit' &&
      key !== 'storageMonths'
    ) {
      setPreset(null);
    }
  };

  const toggleUnitSystem = (next: UnitSystem) => {
    if (next === unitSystem) return;
    const rawL = parseNum(form.length);
    const rawW = parseNum(form.width);
    const rawH = parseNum(form.height);
    const rawWt = parseNum(form.weight);
    const lenIn = unitSystem === 'metric' ? cmToIn(rawL) : rawL;
    const widIn = unitSystem === 'metric' ? cmToIn(rawW) : rawW;
    const heiIn = unitSystem === 'metric' ? cmToIn(rawH) : rawH;
    const wtLb = unitSystem === 'metric' ? kgToLb(rawWt) : rawWt;

    setUnitSystem(next);
    setForm((prev) => ({
      ...prev,
      length: Number.isFinite(lenIn) ? toDisplayDim(lenIn, next) : prev.length,
      width: Number.isFinite(widIn) ? toDisplayDim(widIn, next) : prev.width,
      height: Number.isFinite(heiIn) ? toDisplayDim(heiIn, next) : prev.height,
      weight: Number.isFinite(wtLb) ? toDisplayWeight(wtLb, next) : prev.weight,
    }));
  };

  const applyPreset = (id: ProductPresetId) => {
    const p = PRODUCT_PRESETS[id].values;
    setPreset(id);
    setCategory(p.category);
    setPpcMode(p.ppcMode);
    setMonthlyUnits(p.monthlyUnits);
    setForm((prev) => ({
      ...prev,
      sellingPrice: String(p.sellingPrice),
      length: toDisplayDim(p.lengthIn, unitSystem),
      width: toDisplayDim(p.widthIn, unitSystem),
      height: toDisplayDim(p.heightIn, unitSystem),
      weight: toDisplayWeight(p.weightLb, unitSystem),
      unitCost: String(p.unitCost),
      freightDutyPerUnit: String(p.freightDutyPerUnit),
      prepPackagingPerUnit: String(p.prepPackagingPerUnit),
      inboundPlacementPerUnit: String(p.inboundPlacementPerUnit),
      fbmShippingCost: String(p.fbmShippingCost),
      fbmPickPackCost: String(p.fbmPickPackCost),
      ppcAcosPct: String(p.ppcAcosPct),
      ppcSpendPerUnit: String(p.ppcSpendPerUnit),
      returnRatePct: String(p.returnRatePct),
      fbaFeeOverride: '',
    }));
  };

  const applySolvedPrice = () => {
    if (solverResult.requiredPrice === null) return;
    setPreset(null);
    setForm((prev) => ({
      ...prev,
      sellingPrice: solverResult.requiredPrice!.toFixed(2),
    }));
  };

  const resetAll = () => {
    setUnitSystem('imperial');
    setActiveMode('fba');
    setPreset('desk-lamp');
    setCategory(DEFAULT_FBA_INPUT.category);
    setStorageSeason(DEFAULT_FBA_INPUT.storageSeason);
    setPpcMode(DEFAULT_FBA_INPUT.ppcMode);
    setMonthlyUnits(DEFAULT_FBA_INPUT.monthlyUnits);
    setForm(toFormStrings(DEFAULT_FBA_INPUT, 'imperial'));
    setSolverMode('margin');
    setTargetProfitRaw('10');
    setTargetMarginRaw('25');
  };

  const dimUnit = unitSystem === 'metric' ? 'cm' : 'in';
  const weightUnit = unitSystem === 'metric' ? 'kg' : 'lb';
  const dimMax = unitSystem === 'metric' ? Math.round(inToCm(MAX_DIM_IN)) : MAX_DIM_IN;
  const weightMax = unitSystem === 'metric' ? Math.round(lbToKg(MAX_WEIGHT_LB)) : MAX_WEIGHT_LB;

  const comparisonRows = result
    ? [
        {
          label: `${ui.referralFee} (${formatDec(lang, result.fba.referralRatePct, 1)}%)`,
          fba: formatUsd(lang, result.fba.referralFee),
          fbm: formatUsd(lang, result.fbm.referralFee),
        },
        {
          label: ui.fbaFulfillmentFee,
          fba: formatUsd(lang, result.fba.fulfillmentFee),
          fbm: '—',
        },
        {
          label: ui.fbmFulfillmentCost,
          fba: '—',
          fbm: formatUsd(lang, result.fbm.fulfillmentFee),
        },
        {
          label: ui.inboundFeeRow,
          fba: formatUsd(lang, result.fba.inboundPlacementFee),
          fbm: '—',
        },
        ...(result.fba.lowInventoryFee > 0
          ? [
              {
                label: ui.lowInventoryRow,
                fba: formatUsd(lang, result.fba.lowInventoryFee),
                fbm: '—',
              },
            ]
          : []),
        {
          label: ui.storageFee,
          fba: formatUsd(lang, result.fba.storageFee),
          fbm: '—',
        },
        {
          label: ui.totalMarketplaceFees,
          fba: formatUsd(lang, result.fba.totalMarketplaceFees),
          fbm: formatUsd(lang, result.fbm.totalMarketplaceFees),
          strong: true,
        },
        {
          label: ui.landedCogsLabel,
          fba: formatUsd(lang, result.fba.landedCogs),
          fbm: formatUsd(lang, result.fbm.landedCogs),
        },
        {
          label: ui.ppcCost,
          fba: formatUsd(lang, result.fba.ppcCost),
          fbm: formatUsd(lang, result.fbm.ppcCost),
        },
        {
          label: `${ui.returnCost} (${ui.refundAdminNote}: ${formatUsd(lang, result.fba.refundAdminFee)})`,
          fba: formatUsd(lang, result.fba.returnCost),
          fbm: formatUsd(lang, result.fbm.returnCost),
        },
        {
          label: ui.totalCosts,
          fba: formatUsd(lang, result.fba.totalCosts),
          fbm: formatUsd(lang, result.fbm.totalCosts),
          strong: true,
        },
        {
          label: ui.netProfitRow,
          fba: formatUsd(lang, result.fba.netProfit),
          fbm: formatUsd(lang, result.fbm.netProfit),
          strong: true,
        },
        {
          label: ui.netMarginRow,
          fba: formatPct2(lang, result.fba.netMarginPct),
          fbm: formatPct2(lang, result.fbm.netMarginPct),
        },
        {
          label: ui.roiRow,
          fba: formatPct2(lang, result.fba.roiPct),
          fbm: formatPct2(lang, result.fbm.roiPct),
        },
        {
          label: ui.breakEvenRow,
          fba:
            result.breakEvenFba !== null
              ? formatUsd(lang, result.breakEvenFba)
              : ui.notAvailable,
          fbm:
            result.breakEvenFbm !== null
              ? formatUsd(lang, result.breakEvenFbm)
              : ui.notAvailable,
        },
        {
          label: ui.monthlyProfitRow,
          fba: formatUsd(lang, result.fba.monthlyProfit),
          fbm: formatUsd(lang, result.fbm.monthlyProfit),
          strong: true,
        },
        {
          label: ui.annualProfitRow,
          fba: formatUsd(lang, result.fba.annualProfit),
          fbm: formatUsd(lang, result.fbm.annualProfit),
        },
      ]
    : [];

  return (
    <div className="split" dir={dir}>
      <div className="stack">
        <h2>
          <IconCalculator size={20} aria-hidden /> {ui.inputsHeading}
        </h2>

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.presetsLabel}>
            {PRODUCT_PRESET_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                className={preset === id ? 'btn primary' : 'btn'}
                aria-pressed={preset === id}
                onClick={() => applyPreset(id)}
              >
                {ui[PRESET_LABEL_KEYS[id]]}
              </button>
            ))}
          </div>
        </div>

        <div className="stack">
          <span className="meta">{ui.unitSystemLabel}</span>
          <div className="actions" role="group" aria-label={ui.unitSystemLabel}>
            <button
              type="button"
              className={unitSystem === 'imperial' ? 'btn primary' : 'btn'}
              aria-pressed={unitSystem === 'imperial'}
              onClick={() => toggleUnitSystem('imperial')}
            >
              <IconArrowsExchange size={16} aria-hidden /> {ui.unitImperial}
            </button>
            <button
              type="button"
              className={unitSystem === 'metric' ? 'btn primary' : 'btn'}
              aria-pressed={unitSystem === 'metric'}
              onClick={() => toggleUnitSystem('metric')}
            >
              <IconArrowsExchange size={16} aria-hidden /> {ui.unitMetric}
            </button>
          </div>
        </div>

        <h3>{ui.pricingHeading}</h3>
        <div className="pair">
          <label>
            {ui.sellingPrice}
            <input
              type="number"
              min={0}
              max={MAX_MONEY}
              step="any"
              value={form.sellingPrice}
              onChange={(e) => updateField('sellingPrice')(e.target.value)}
            />
          </label>
          <label>
            {ui.categoryLabel}
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as CategoryId);
                setPreset(null);
              }}
            >
              {CATEGORY_ORDER.map((id) => (
                <option key={id} value={id}>
                  {ui[CATEGORY_LABEL_KEYS[id]]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {category === 'custom' && (
          <label>
            {ui.customReferralPct}
            <input
              type="number"
              min={0}
              max={MAX_PCT}
              step="any"
              value={form.customReferralPct}
              onChange={(e) => updateField('customReferralPct')(e.target.value)}
            />
          </label>
        )}

        <h3>{ui.packageHeading}</h3>
        <div className="pair">
          <label>
            {ui.lengthLabel} ({dimUnit})
            <input
              type="number"
              min={0.01}
              max={dimMax}
              step="any"
              value={form.length}
              onChange={(e) => updateField('length')(e.target.value)}
            />
          </label>
          <label>
            {ui.widthLabel} ({dimUnit})
            <input
              type="number"
              min={0.01}
              max={dimMax}
              step="any"
              value={form.width}
              onChange={(e) => updateField('width')(e.target.value)}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.heightLabel} ({dimUnit})
            <input
              type="number"
              min={0.01}
              max={dimMax}
              step="any"
              value={form.height}
              onChange={(e) => updateField('height')(e.target.value)}
            />
          </label>
          <label>
            {ui.weightLabel} ({weightUnit})
            <input
              type="number"
              min={0.01}
              max={weightMax}
              step="any"
              value={form.weight}
              onChange={(e) => updateField('weight')(e.target.value)}
            />
          </label>
        </div>

        {result && (
          <div className="panel stack">
            <div className="row">
              <span className="meta">{ui.sizeTierLabel}</span>
              <strong>{tierLabel}</strong>
            </div>
            <div className="row">
              <span className="meta">{ui.dimWeightLabel}</span>
              <span dir="ltr">{formatDec(lang, result.size.dimWeightLb, 2)} lb</span>
            </div>
            <div className="row">
              <span className="meta">{ui.shippingWeightLabel}</span>
              <strong dir="ltr">{formatDec(lang, result.size.shippingWeightLb, 2)} lb</strong>
            </div>
            <div className="row">
              <span className="meta">{ui.cubicFeetLabel}</span>
              <span dir="ltr">
                {formatDec(lang, result.size.cubicFeet, 4)} {ui.cuFtUnit}
              </span>
            </div>
            <div className="row">
              <span className="meta">{ui.lengthGirthLabel}</span>
              <span dir="ltr">{formatDec(lang, result.size.lengthPlusGirthIn, 1)} in</span>
            </div>
            <p className="meta" role="status">
              <IconInfoCircle size={15} aria-hidden />{' '}
              {result.size.usedDimWeight
                ? ui.dimWeightUsedBadge
                : ui.actualWeightUsedBadge}
            </p>
          </div>
        )}

        <h3>{ui.costsHeading}</h3>
        <div className="pair">
          <label>
            {ui.unitCost}
            <input
              type="number"
              min={0}
              max={MAX_MONEY}
              step="any"
              value={form.unitCost}
              onChange={(e) => updateField('unitCost')(e.target.value)}
            />
          </label>
          <label>
            {ui.freightDuty}
            <input
              type="number"
              min={0}
              max={MAX_MONEY}
              step="any"
              value={form.freightDutyPerUnit}
              onChange={(e) => updateField('freightDutyPerUnit')(e.target.value)}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.prepPackaging}
            <input
              type="number"
              min={0}
              max={MAX_MONEY}
              step="any"
              value={form.prepPackagingPerUnit}
              onChange={(e) => updateField('prepPackagingPerUnit')(e.target.value)}
            />
          </label>
          <label>
            {ui.returnRatePct}
            <input
              type="number"
              min={0}
              max={MAX_PCT}
              step="any"
              value={form.returnRatePct}
              onChange={(e) => updateField('returnRatePct')(e.target.value)}
            />
          </label>
        </div>

        <div className="stack">
          <span className="meta">{ui.ppcModeLabel}</span>
          <div className="actions" role="group" aria-label={ui.ppcModeLabel}>
            <button
              type="button"
              className={ppcMode === 'acos' ? 'btn primary' : 'btn'}
              aria-pressed={ppcMode === 'acos'}
              onClick={() => setPpcMode('acos')}
            >
              {ui.ppcModeAcos}
            </button>
            <button
              type="button"
              className={ppcMode === 'unit' ? 'btn primary' : 'btn'}
              aria-pressed={ppcMode === 'unit'}
              onClick={() => setPpcMode('unit')}
            >
              {ui.ppcModeUnit}
            </button>
          </div>
          {ppcMode === 'acos' ? (
            <label>
              {ui.ppcAcosPct}
              <input
                type="number"
                min={0}
                max={MAX_PCT}
                step="any"
                value={form.ppcAcosPct}
                onChange={(e) => updateField('ppcAcosPct')(e.target.value)}
              />
            </label>
          ) : (
            <label>
              {ui.ppcSpendPerUnit}
              <input
                type="number"
                min={0}
                max={MAX_MONEY}
                step="any"
                value={form.ppcSpendPerUnit}
                onChange={(e) => updateField('ppcSpendPerUnit')(e.target.value)}
              />
            </label>
          )}
        </div>

        <div className="stack">
          <span className="meta">{ui.storageSeasonLabel}</span>
          <div className="actions" role="group" aria-label={ui.storageSeasonLabel}>
            <button
              type="button"
              className={storageSeason === 'off-peak' ? 'btn primary' : 'btn'}
              aria-pressed={storageSeason === 'off-peak'}
              onClick={() => setStorageSeason('off-peak')}
            >
              {ui.seasonOffPeak}
            </button>
            <button
              type="button"
              className={storageSeason === 'peak' ? 'btn primary' : 'btn'}
              aria-pressed={storageSeason === 'peak'}
              onClick={() => setStorageSeason('peak')}
            >
              {ui.seasonPeak}
            </button>
          </div>
        </div>

        <Range
          label={ui.monthlyUnits}
          value={monthlyUnits}
          min={10}
          max={Math.min(MAX_MONTHLY_UNITS, 5000)}
          step={10}
          onChange={setMonthlyUnits}
        />

        <h3>{ui.fbmHeading}</h3>
        <div className="pair">
          <label>
            {ui.fbmShippingCost}
            <input
              type="number"
              min={0}
              max={MAX_MONEY}
              step="any"
              value={form.fbmShippingCost}
              onChange={(e) => updateField('fbmShippingCost')(e.target.value)}
            />
          </label>
          <label>
            {ui.fbmPickPackCost}
            <input
              type="number"
              min={0}
              max={MAX_MONEY}
              step="any"
              value={form.fbmPickPackCost}
              onChange={(e) => updateField('fbmPickPackCost')(e.target.value)}
            />
          </label>
        </div>

        <button
          type="button"
          className="btn"
          aria-expanded={scheduleExpanded}
          onClick={() => setScheduleExpanded((v) => !v)}
        >
          <IconAdjustments size={18} aria-hidden />
          {ui.toggleFeeSchedule}
          {scheduleExpanded ? (
            <IconChevronUp size={16} aria-hidden />
          ) : (
            <IconChevronDown size={16} aria-hidden />
          )}
        </button>

        {scheduleExpanded && (
          <div className="panel stack">
            <h3>{ui.feeScheduleHeading}</h3>
            <p className="meta">{ui.feeScheduleNote}</p>
            <div className="pair">
              <label>
                {ui.inboundPlacement}
                <input
                  type="number"
                  min={0}
                  max={MAX_MONEY}
                  step="any"
                  value={form.inboundPlacementPerUnit}
                  onChange={(e) => updateField('inboundPlacementPerUnit')(e.target.value)}
                />
              </label>
              <label>
                {ui.lowInventoryFee}
                <input
                  type="number"
                  min={0}
                  max={MAX_MONEY}
                  step="any"
                  value={form.lowInventoryFeePerUnit}
                  onChange={(e) => updateField('lowInventoryFeePerUnit')(e.target.value)}
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.storageMonths}
                <input
                  type="number"
                  min={0}
                  max={MAX_MONTHS}
                  step="any"
                  value={form.storageMonths}
                  onChange={(e) => updateField('storageMonths')(e.target.value)}
                />
              </label>
              <label>
                {ui.fbaFeeOverride}
                <input
                  type="number"
                  min={0}
                  max={MAX_MONEY}
                  step="any"
                  value={form.fbaFeeOverride}
                  onChange={(e) => updateField('fbaFeeOverride')(e.target.value)}
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.storageOffPeakStd}
                <input
                  type="number"
                  min={0}
                  max={MAX_MONEY}
                  step="any"
                  value={form.storageOffPeakStdRate}
                  onChange={(e) => updateField('storageOffPeakStdRate')(e.target.value)}
                />
              </label>
              <label>
                {ui.storagePeakStd}
                <input
                  type="number"
                  min={0}
                  max={MAX_MONEY}
                  step="any"
                  value={form.storagePeakStdRate}
                  onChange={(e) => updateField('storagePeakStdRate')(e.target.value)}
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.storageOffPeakOver}
                <input
                  type="number"
                  min={0}
                  max={MAX_MONEY}
                  step="any"
                  value={form.storageOffPeakOverRate}
                  onChange={(e) => updateField('storageOffPeakOverRate')(e.target.value)}
                />
              </label>
              <label>
                {ui.storagePeakOver}
                <input
                  type="number"
                  min={0}
                  max={MAX_MONEY}
                  step="any"
                  value={form.storagePeakOverRate}
                  onChange={(e) => updateField('storagePeakOverRate')(e.target.value)}
                />
              </label>
            </div>
          </div>
        )}

        <div className="panel stack">
          <h3>
            <IconSparkles size={18} aria-hidden /> {ui.solverHeading}
          </h3>
          <div className="actions" role="group" aria-label={ui.solverModeLabel}>
            <button
              type="button"
              className={solverMode === 'profit' ? 'btn primary' : 'btn'}
              aria-pressed={solverMode === 'profit'}
              onClick={() => setSolverMode('profit')}
            >
              {ui.solverProfit}
            </button>
            <button
              type="button"
              className={solverMode === 'margin' ? 'btn primary' : 'btn'}
              aria-pressed={solverMode === 'margin'}
              onClick={() => setSolverMode('margin')}
            >
              {ui.solverMargin}
            </button>
          </div>
          {solverMode === 'profit' ? (
            <label>
              {ui.solverTargetProfitInput}
              <input
                type="number"
                min={0}
                max={MAX_MONEY}
                step="any"
                value={targetProfitRaw}
                onChange={(e) => setTargetProfitRaw(e.target.value)}
              />
            </label>
          ) : (
            <label>
              {ui.solverTargetMarginInput}
              <input
                type="number"
                min={0}
                max={95}
                step="any"
                value={targetMarginRaw}
                onChange={(e) => setTargetMarginRaw(e.target.value)}
              />
            </label>
          )}

          {solverResult.requiredPrice !== null && solverResult.projected ? (
            <div className="stack" aria-live="polite">
              <div className="row">
                <span className="meta">{ui.solverResultLabel}</span>
                <strong dir="ltr">{formatUsd(lang, solverResult.requiredPrice)}</strong>
              </div>
              <div className="row">
                <span className="meta">{ui.solverVerifiedProfit}</span>
                <span dir="ltr">{formatUsd(lang, solverResult.projected.netProfit)}</span>
              </div>
              <div className="row">
                <span className="meta">{ui.solverVerifiedMargin}</span>
                <span dir="ltr">{formatPct2(lang, solverResult.projected.netMarginPct)}</span>
              </div>
              <div className="actions">
                <button type="button" className="btn primary" onClick={applySolvedPrice}>
                  {ui.solverApplyPrice}
                </button>
              </div>
            </div>
          ) : (
            <p role="alert" className="meta">
              {ui.solverUnreachable}
            </p>
          )}
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={resetAll}>
            <IconRestore size={18} aria-hidden />
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>

        <div className="actions" role="group" aria-label={ui.modeLabel}>
          <button
            type="button"
            className={activeMode === 'fba' ? 'btn primary' : 'btn'}
            aria-pressed={activeMode === 'fba'}
            onClick={() => setActiveMode('fba')}
          >
            {ui.modeFba}
          </button>
          <button
            type="button"
            className={activeMode === 'fbm' ? 'btn primary' : 'btn'}
            aria-pressed={activeMode === 'fbm'}
            onClick={() => setActiveMode('fbm')}
          >
            {ui.modeFbm}
          </button>
        </div>

        {result && activeChannel ? (
          <div className="stack" aria-live="polite">
            <div className="stack">
              <span>{ui.netProfitLabel}</span>
              <span className="stat" dir="ltr">
                {formatUsd(lang, activeChannel.netProfit)}
              </span>
              <p className="meta" role="status">
                {Math.abs(result.profitDeltaFbaMinusFbm) < 0.005
                  ? ui.advantageTie
                  : result.profitDeltaFbaMinusFbm > 0
                    ? `${ui.advantageFba} ${formatUsd(lang, result.profitDeltaFbaMinusFbm)}${ui.perUnit}`
                    : `${ui.advantageFbm} ${formatUsd(lang, Math.abs(result.profitDeltaFbaMinusFbm))}${ui.perUnit}`}
              </p>
              {activeChannel.minReferralApplied && (
                <p className="meta" role="status">
                  {ui.minReferralBadge}
                </p>
              )}
              {activeChannel.netProfit < 0 && (
                <p className="meta" role="alert">
                  <IconAlertTriangle size={15} aria-hidden /> {ui.lossBadge}
                </p>
              )}
            </div>

            <div className="row">
              <span className="meta">{ui.netMarginLabel}</span>
              <strong dir="ltr">{formatPct2(lang, activeChannel.netMarginPct)}</strong>
            </div>
            <div className="row">
              <span className="meta">{ui.roiLabel}</span>
              <strong dir="ltr">{formatPct2(lang, activeChannel.roiPct)}</strong>
            </div>
            <div className="row">
              <span className="meta">{ui.effectiveFeePct}</span>
              <strong dir="ltr">{formatPct2(lang, activeChannel.effectiveFeePct)}</strong>
            </div>
            <div className="row">
              <span className="meta">{ui.breakEvenPrice}</span>
              <strong dir="ltr">
                {activeBreakEven !== null ? formatUsd(lang, activeBreakEven) : ui.notAvailable}
              </strong>
            </div>
            <div className="row">
              <span className="meta">{ui.monthlyRevenue}</span>
              <strong dir="ltr">{formatUsd(lang, activeChannel.monthlyRevenue)}</strong>
            </div>
            <div className="row">
              <span className="meta">{ui.monthlyProfit}</span>
              <strong dir="ltr">{formatUsd(lang, activeChannel.monthlyProfit)}</strong>
            </div>
            <div className="row">
              <span className="meta">{ui.annualProfit}</span>
              <strong dir="ltr">{formatUsd(lang, activeChannel.annualProfit)}</strong>
            </div>

            <h3>{ui.waterfallHeading}</h3>
            <WaterfallSvg lang={lang} channel={activeChannel} ui={ui} />

            <h3>{ui.curveHeading}</h3>
            <ProfitCurveSvg
              lang={lang}
              points={curve}
              currentPrice={input.sellingPrice}
              breakEvenFba={result.breakEvenFba}
              breakEvenFbm={result.breakEvenFbm}
              ui={ui}
            />

            <h3>{ui.comparisonHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colMetric}</th>
                    <th>{ui.colFba}</th>
                    <th>{ui.colFbm}</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonRows.map((row) => (
                    <tr key={row.label}>
                      <td>{row.strong ? <strong>{row.label}</strong> : row.label}</td>
                      <td dir="ltr">{row.strong ? <strong>{row.fba}</strong> : row.fba}</td>
                      <td dir="ltr">{row.strong ? <strong>{row.fbm}</strong> : row.fbm}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Download
                common={common}
                text={'\ufeff' + csv}
                name="amazon-fba-sensitivity.csv"
                type="text/csv"
              />
              <Copy common={common} text={summaryText}>
                {ui.copySummary}
              </Copy>
            </div>
          </div>
        ) : (
          <p role="alert">{ui.errorInvalid}</p>
        )}
      </div>
    </div>
  );
}
