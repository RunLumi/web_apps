export type UnitSystem = 'imperial' | 'metric';

export type FenceStyle =
  | 'privacy'
  | 'semi-privacy'
  | 'classic-picket'
  | 'board-on-board'
  | 'split-rail';

export type BagType = '80lb' | '60lb' | '25kg' | '20kg';

export type FenceRun = {
  id: string;
  label: string;
  length: number;
  gates: number;
  gateWidth: number;
  connectedToPrev: boolean;
};

export type UnitPrices = {
  post: number;
  rail: number;
  picket: number;
  concreteBag: number;
  gateHardware: number;
  screwBox: number;
};

export type FenceInput = {
  units: UnitSystem;
  style: FenceStyle;
  runs: FenceRun[];
  closedLoop: boolean;
  height: number;
  postSpacing: number;
  railStockLength: number;
  railsPerBay: number;
  picketWidth: number;
  picketSpacing: number; // Gap (>= 0) for normal styles, or overlap (> 0) for board-on-board
  includeGatePickets: boolean;
  postWidth: number; // Actual square post width (e.g. 3.5 in for 4x4, 90 mm metric)
  holeDiameter: number;
  holeDepth: number;
  bagType: BagType;
  wastePct: number;
  prices: UnitPrices;
};

export type FenceErrorCode =
  | 'noRuns'
  | 'invalidRun'
  | 'gateExceedsRun'
  | 'invalidDimensions'
  | 'invalidPicketSpacing'
  | 'holeTooSmall'
  | 'invalidWaste'
  | 'invalidPrice';

export type RunBreakdown = {
  id: string;
  label: string;
  grossLength: number;
  gateTotalWidth: number;
  netSpan: number;
  bays: number;
  gates: number;
  connectedToPrev: boolean;
  picketsNet: number;
  railsNet: number;
};

export type BomLineItem = {
  key: 'posts' | 'rails' | 'pickets' | 'concrete' | 'gateHardware' | 'screwBoxes';
  netQty: number;
  orderQty: number;
  unitPrice: number;
  subtotal: number;
  usesWaste: boolean;
};

export type FenceEstimate = {
  units: UnitSystem;
  style: FenceStyle;
  bagType: BagType;
  bagYieldMajor: number; // cu ft (imperial) or m³ (metric)
  totalGrossLength: number;
  totalGateWidth: number;
  totalNetSpan: number;
  totalBays: number;
  totalGates: number;
  sharedCorners: number;
  totalPosts: number;
  linePosts: number;
  endCornerPosts: number;
  gatePosts: number;
  recommendedPostLength: number; // height + holeDepth rounded up to whole ft or 0.1 m
  netRails: number;
  orderRails: number;
  railBrackets: number;
  netPickets: number;
  orderPickets: number;
  picketEffectivePitch: number; // small unit (in or mm)
  holeVolumeMajor: number; // gross cylinder volume per hole (cu ft or m³)
  postDisplacedMajor: number; // submerged post volume per hole (cu ft or m³)
  concretePerHoleMajor: number; // cylinder minus post volume per hole (cu ft or m³)
  concreteTotalNetMajor: number; // cu ft or m³
  concreteTotalOrderMajor: number; // with waste, cu ft or m³
  concreteTotalCuYd: number;
  concreteTotalCuM: number;
  concreteBagsPerHoleNet: number;
  concreteBagsNet: number;
  concreteBagsOrder: number;
  netFasteners: number;
  orderFasteners: number;
  screwBoxes: number;
  wastePct: number;
  runBreakdowns: RunBreakdown[];
  bom: BomLineItem[];
  totalCost: number;
};

export type FenceResult =
  | { ok: true; value: FenceEstimate }
  | { ok: false; error: FenceErrorCode };

export const SCREWS_PER_BOX = 100;
export const METERS_PER_FOOT = 0.3048;
export const MM_PER_INCH = 25.4;
export const CUBIC_FEET_PER_CUBIC_YARD = 27;
export const CUBIC_METERS_PER_CUBIC_FOOT = 0.028316846592;
export const EPS = 1e-9;

export const BAG_YIELD_CUFT: Record<'80lb' | '60lb', number> = {
  '80lb': 0.6,
  '60lb': 0.45,
};

export const BAG_YIELD_M3: Record<'25kg' | '20kg', number> = {
  '25kg': 0.0125,
  '20kg': 0.01,
};

export type StylePreset = {
  style: FenceStyle;
  imperial: {
    height: number;
    railsPerBay: number;
    picketWidth: number;
    picketSpacing: number;
    holeDepth: number;
  };
  metric: {
    height: number;
    railsPerBay: number;
    picketWidth: number;
    picketSpacing: number;
    holeDepth: number;
  };
};

export const STYLE_PRESETS: Record<FenceStyle, StylePreset> = {
  privacy: {
    style: 'privacy',
    imperial: { height: 6, railsPerBay: 3, picketWidth: 5.5, picketSpacing: 0.25, holeDepth: 24 },
    metric: { height: 1.8, railsPerBay: 3, picketWidth: 140, picketSpacing: 6, holeDepth: 600 },
  },
  'semi-privacy': {
    style: 'semi-privacy',
    imperial: { height: 6, railsPerBay: 3, picketWidth: 5.5, picketSpacing: 1.5, holeDepth: 24 },
    metric: { height: 1.8, railsPerBay: 3, picketWidth: 140, picketSpacing: 38, holeDepth: 600 },
  },
  'classic-picket': {
    style: 'classic-picket',
    imperial: { height: 4, railsPerBay: 2, picketWidth: 3.5, picketSpacing: 2.5, holeDepth: 20 },
    metric: { height: 1.2, railsPerBay: 2, picketWidth: 89, picketSpacing: 64, holeDepth: 500 },
  },
  'board-on-board': {
    style: 'board-on-board',
    imperial: { height: 6, railsPerBay: 3, picketWidth: 5.5, picketSpacing: 1, holeDepth: 24 },
    metric: { height: 1.8, railsPerBay: 3, picketWidth: 140, picketSpacing: 25, holeDepth: 600 },
  },
  'split-rail': {
    style: 'split-rail',
    imperial: { height: 4, railsPerBay: 3, picketWidth: 5.5, picketSpacing: 0, holeDepth: 24 },
    metric: { height: 1.2, railsPerBay: 3, picketWidth: 140, picketSpacing: 0, holeDepth: 600 },
  },
};

export const DEFAULT_PRICES: UnitPrices = {
  post: 18.5,
  rail: 6.75,
  picket: 2.85,
  concreteBag: 6.5,
  gateHardware: 28,
  screwBox: 11,
};

export const DEFAULT_FENCE_INPUT: FenceInput = {
  units: 'imperial',
  style: 'privacy',
  runs: [
    {
      id: 'run-1',
      label: 'Run 1',
      length: 100,
      gates: 1,
      gateWidth: 4,
      connectedToPrev: false,
    },
  ],
  closedLoop: false,
  height: 6,
  postSpacing: 8,
  railStockLength: 8,
  railsPerBay: 3,
  picketWidth: 5.5,
  picketSpacing: 0.25,
  includeGatePickets: true,
  postWidth: 3.5,
  holeDiameter: 10,
  holeDepth: 24,
  bagType: '80lb',
  wastePct: 10,
  prices: { ...DEFAULT_PRICES },
};

function ceilEps(value: number): number {
  if (value <= 0) return 0;
  return Math.ceil(value - EPS);
}

function roundTo(value: number, decimals: number = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + EPS) * factor) / factor;
}

export function getBagYieldMajor(bagType: BagType, units: UnitSystem): number {
  if (units === 'imperial') {
    if (bagType === '60lb') return BAG_YIELD_CUFT['60lb'];
    if (bagType === '80lb') return BAG_YIELD_CUFT['80lb'];
    // Cross-unit fallback if mismatched bag type is supplied
    const m3 = bagType === '20kg' ? BAG_YIELD_M3['20kg'] : BAG_YIELD_M3['25kg'];
    return m3 / CUBIC_METERS_PER_CUBIC_FOOT;
  }
  if (bagType === '20kg') return BAG_YIELD_M3['20kg'];
  if (bagType === '25kg') return BAG_YIELD_M3['25kg'];
  const cuft = bagType === '60lb' ? BAG_YIELD_CUFT['60lb'] : BAG_YIELD_CUFT['80lb'];
  return cuft * CUBIC_METERS_PER_CUBIC_FOOT;
}

export function convertBagType(bagType: BagType, nextUnits: UnitSystem): BagType {
  if (nextUnits === 'metric') {
    if (bagType === '60lb') return '20kg';
    if (bagType === '80lb') return '25kg';
    return bagType;
  }
  if (bagType === '20kg') return '60lb';
  if (bagType === '25kg') return '80lb';
  return bagType;
}

export function convertFenceInputUnits(input: FenceInput, nextUnits: UnitSystem): FenceInput {
  if (input.units === nextUnits) return input;
  const lenFactor = nextUnits === 'metric' ? METERS_PER_FOOT : 1 / METERS_PER_FOOT;
  const smallFactor = nextUnits === 'metric' ? MM_PER_INCH : 1 / MM_PER_INCH;
  const lenDecimals = nextUnits === 'metric' ? 2 : 2;
  const smallDecimals = nextUnits === 'metric' ? 0 : 2;

  return {
    ...input,
    units: nextUnits,
    bagType: convertBagType(input.bagType, nextUnits),
    runs: input.runs.map((run) => ({
      ...run,
      length: roundTo(run.length * lenFactor, lenDecimals),
      gateWidth: roundTo(run.gateWidth * lenFactor, lenDecimals),
    })),
    height: roundTo(input.height * lenFactor, lenDecimals),
    postSpacing: roundTo(input.postSpacing * lenFactor, lenDecimals),
    railStockLength: roundTo(input.railStockLength * lenFactor, lenDecimals),
    picketWidth: roundTo(input.picketWidth * smallFactor, smallDecimals),
    picketSpacing: roundTo(input.picketSpacing * smallFactor, smallDecimals),
    postWidth: roundTo(input.postWidth * smallFactor, smallDecimals),
    holeDiameter: roundTo(input.holeDiameter * smallFactor, smallDecimals),
    holeDepth: roundTo(input.holeDepth * smallFactor, smallDecimals),
  };
}

export function applyStylePreset(input: FenceInput, style: FenceStyle): FenceInput {
  const preset = STYLE_PRESETS[style][input.units];
  return {
    ...input,
    style,
    height: preset.height,
    railsPerBay: preset.railsPerBay,
    picketWidth: preset.picketWidth,
    picketSpacing: preset.picketSpacing,
    holeDepth: preset.holeDepth,
  };
}

function isFinitePositive(n: number, max: number = 100000): boolean {
  return Number.isFinite(n) && n > 0 && n <= max;
}

function isFiniteNonNegative(n: number, max: number = 100000): boolean {
  return Number.isFinite(n) && n >= 0 && n <= max;
}

export function calculateFence(input: FenceInput): FenceResult {
  if (!Array.isArray(input.runs) || input.runs.length === 0) {
    return { ok: false, error: 'noRuns' };
  }

  if (
    !isFinitePositive(input.height, 100) ||
    !isFinitePositive(input.postSpacing, 100) ||
    !isFinitePositive(input.railStockLength, 100) ||
    !Number.isInteger(input.railsPerBay) ||
    input.railsPerBay < 1 ||
    input.railsPerBay > 8 ||
    !isFinitePositive(input.postWidth, 1000) ||
    !isFinitePositive(input.holeDiameter, 2000) ||
    !isFinitePositive(input.holeDepth, 5000)
  ) {
    return { ok: false, error: 'invalidDimensions' };
  }

  // A square post of width w fits diagonally in a circular hole of diameter D only when D > w * sqrt(2)
  if (input.holeDiameter <= input.postWidth * Math.SQRT2) {
    return { ok: false, error: 'holeTooSmall' };
  }

  if (!Number.isFinite(input.wastePct) || input.wastePct < 0 || input.wastePct > 50) {
    return { ok: false, error: 'invalidWaste' };
  }

  const prices = input.prices;
  if (
    !isFiniteNonNegative(prices.post, 1000000) ||
    !isFiniteNonNegative(prices.rail, 1000000) ||
    !isFiniteNonNegative(prices.picket, 1000000) ||
    !isFiniteNonNegative(prices.concreteBag, 1000000) ||
    !isFiniteNonNegative(prices.gateHardware, 1000000) ||
    !isFiniteNonNegative(prices.screwBox, 1000000)
  ) {
    return { ok: false, error: 'invalidPrice' };
  }

  const hasPickets = input.style !== 'split-rail';
  let picketEffectivePitch = 0;

  if (hasPickets) {
    if (
      !isFinitePositive(input.picketWidth, 1000) ||
      !isFiniteNonNegative(input.picketSpacing, 1000)
    ) {
      return { ok: false, error: 'invalidPicketSpacing' };
    }
    picketEffectivePitch =
      input.style === 'board-on-board'
        ? input.picketWidth - input.picketSpacing
        : input.picketWidth + input.picketSpacing;

    if (picketEffectivePitch <= 0) {
      return { ok: false, error: 'invalidPicketSpacing' };
    }
  }

  const smallPerMajor = input.units === 'imperial' ? 12 : 1000;
  const runBreakdowns: RunBreakdown[] = [];

  let totalGrossLength = 0;
  let totalGateWidth = 0;
  let totalNetSpan = 0;
  let totalBays = 0;
  let totalGates = 0;
  let sharedCorners = 0;
  let netPickets = 0;
  let netRails = 0;

  for (let i = 0; i < input.runs.length; i += 1) {
    const run = input.runs[i];
    if (
      !isFinitePositive(run.length, 50000) ||
      !Number.isInteger(run.gates) ||
      run.gates < 0 ||
      run.gates > 50 ||
      !isFiniteNonNegative(run.gateWidth, 500) ||
      (run.gates > 0 && run.gateWidth <= 0)
    ) {
      return { ok: false, error: 'invalidRun' };
    }

    const gateTotalWidth = run.gates * run.gateWidth;
    if (gateTotalWidth > run.length + EPS) {
      return { ok: false, error: 'gateExceedsRun' };
    }

    const netSpan = Math.max(0, run.length - gateTotalWidth);
    const bays = netSpan > EPS ? ceilEps(netSpan / input.postSpacing) : 0;

    // If rail stock length is shorter than post spacing, calculate stock lengths needed by linear span
    const railsFromBays = bays * input.railsPerBay;
    const railsFromLength =
      netSpan > EPS ? ceilEps((netSpan * input.railsPerBay) / input.railStockLength) : 0;
    const runRails = Math.max(railsFromBays, railsFromLength);

    const picketSpanMajor = input.includeGatePickets ? run.length : netSpan;
    const runPickets =
      hasPickets && picketSpanMajor > EPS
        ? ceilEps((picketSpanMajor * smallPerMajor) / picketEffectivePitch)
        : 0;

    const connected = i > 0 && run.connectedToPrev;
    if (connected) sharedCorners += 1;

    totalGrossLength += run.length;
    totalGateWidth += gateTotalWidth;
    totalNetSpan += netSpan;
    totalBays += bays;
    totalGates += run.gates;
    netRails += runRails;
    netPickets += runPickets;

    runBreakdowns.push({
      id: run.id,
      label: run.label,
      grossLength: run.length,
      gateTotalWidth,
      netSpan,
      bays,
      gates: run.gates,
      connectedToPrev: connected,
      picketsNet: runPickets,
      railsNet: runRails,
    });
  }

  if (input.closedLoop && input.runs.length >= 2) {
    sharedCorners += 1;
  }

  // Exact structural post counting across runs, gates, and shared corners
  const totalPosts = Math.max(
    input.runs.length > 0 && totalNetSpan === 0 && totalGates === 0 ? 1 : 0,
    totalBays + totalGates + input.runs.length - sharedCorners,
  );
  const rawGatePosts = totalGates * 2;
  const gatePosts = Math.min(totalPosts, rawGatePosts);
  const rawEndCornerPosts = Math.max(0, 2 * input.runs.length - sharedCorners);
  const endCornerPosts = Math.min(Math.max(0, totalPosts - gatePosts), rawEndCornerPosts);
  const linePosts = Math.max(0, totalPosts - gatePosts - endCornerPosts);

  const holeDepthMajor = input.holeDepth / smallPerMajor;
  const recommendedPostLength =
    input.units === 'imperial'
      ? Math.ceil(input.height + holeDepthMajor - EPS)
      : roundTo(Math.ceil((input.height + holeDepthMajor - EPS) * 10) / 10, 1);

  const wasteFactor = 1 + input.wastePct / 100;
  const orderRails = netRails > 0 ? ceilEps(netRails * wasteFactor) : 0;
  const railBrackets = totalBays * input.railsPerBay * 2;
  const orderPickets = netPickets > 0 ? ceilEps(netPickets * wasteFactor) : 0;

  // Concrete volume per hole = (cylinder area - submerged square post area) * hole depth
  const radiusSmall = input.holeDiameter / 2;
  const holeAreaSmall2 = Math.PI * radiusSmall * radiusSmall;
  const postAreaSmall2 = input.postWidth * input.postWidth;
  const small3PerMajor3 = smallPerMajor ** 3;

  const holeVolumeMajor = (holeAreaSmall2 * input.holeDepth) / small3PerMajor3;
  const postDisplacedMajor = (postAreaSmall2 * input.holeDepth) / small3PerMajor3;
  const concretePerHoleMajor = Math.max(0, holeVolumeMajor - postDisplacedMajor);

  const concreteTotalNetMajor = concretePerHoleMajor * totalPosts;
  const concreteTotalOrderMajor = concreteTotalNetMajor * wasteFactor;

  const concreteTotalCuYd =
    input.units === 'imperial'
      ? concreteTotalOrderMajor / CUBIC_FEET_PER_CUBIC_YARD
      : concreteTotalOrderMajor / CUBIC_METERS_PER_CUBIC_FOOT / CUBIC_FEET_PER_CUBIC_YARD;
  const concreteTotalCuM =
    input.units === 'imperial'
      ? concreteTotalOrderMajor * CUBIC_METERS_PER_CUBIC_FOOT
      : concreteTotalOrderMajor;

  const bagYieldMajor = getBagYieldMajor(input.bagType, input.units);
  const concreteBagsPerHoleNet = concretePerHoleMajor / bagYieldMajor;
  const concreteBagsNet = concreteTotalNetMajor > EPS ? ceilEps(concreteTotalNetMajor / bagYieldMajor) : 0;
  const concreteBagsOrder =
    concreteTotalOrderMajor > EPS ? ceilEps(concreteTotalOrderMajor / bagYieldMajor) : 0;

  // Fasteners: 2 screws/nails per rail per picket
  const netFasteners = hasPickets ? netPickets * 2 * input.railsPerBay : 0;
  const orderFasteners = hasPickets ? ceilEps(netFasteners * wasteFactor) : 0;
  const screwBoxes = orderFasteners > 0 ? ceilEps(orderFasteners / SCREWS_PER_BOX) : 0;

  const bom: BomLineItem[] = [
    {
      key: 'posts',
      netQty: totalPosts,
      orderQty: totalPosts,
      unitPrice: prices.post,
      subtotal: roundTo(totalPosts * prices.post, 2),
      usesWaste: false,
    },
    {
      key: 'rails',
      netQty: netRails,
      orderQty: orderRails,
      unitPrice: prices.rail,
      subtotal: roundTo(orderRails * prices.rail, 2),
      usesWaste: true,
    },
    {
      key: 'pickets',
      netQty: netPickets,
      orderQty: orderPickets,
      unitPrice: prices.picket,
      subtotal: roundTo(orderPickets * prices.picket, 2),
      usesWaste: true,
    },
    {
      key: 'concrete',
      netQty: concreteBagsNet,
      orderQty: concreteBagsOrder,
      unitPrice: prices.concreteBag,
      subtotal: roundTo(concreteBagsOrder * prices.concreteBag, 2),
      usesWaste: true,
    },
    {
      key: 'gateHardware',
      netQty: totalGates,
      orderQty: totalGates,
      unitPrice: prices.gateHardware,
      subtotal: roundTo(totalGates * prices.gateHardware, 2),
      usesWaste: false,
    },
    {
      key: 'screwBoxes',
      netQty: netFasteners > 0 ? ceilEps(netFasteners / SCREWS_PER_BOX) : 0,
      orderQty: screwBoxes,
      unitPrice: prices.screwBox,
      subtotal: roundTo(screwBoxes * prices.screwBox, 2),
      usesWaste: true,
    },
  ];

  const totalCost = roundTo(
    bom.reduce((sum, item) => sum + item.subtotal, 0),
    2,
  );

  return {
    ok: true,
    value: {
      units: input.units,
      style: input.style,
      bagType: input.bagType,
      bagYieldMajor,
      totalGrossLength: roundTo(totalGrossLength, 2),
      totalGateWidth: roundTo(totalGateWidth, 2),
      totalNetSpan: roundTo(totalNetSpan, 2),
      totalBays,
      totalGates,
      sharedCorners,
      totalPosts,
      linePosts,
      endCornerPosts,
      gatePosts,
      recommendedPostLength,
      netRails,
      orderRails,
      railBrackets,
      netPickets,
      orderPickets,
      picketEffectivePitch,
      holeVolumeMajor,
      postDisplacedMajor,
      concretePerHoleMajor,
      concreteTotalNetMajor,
      concreteTotalOrderMajor,
      concreteTotalCuYd,
      concreteTotalCuM,
      concreteBagsPerHoleNet,
      concreteBagsNet,
      concreteBagsOrder,
      netFasteners,
      orderFasteners,
      screwBoxes,
      wastePct: input.wastePct,
      runBreakdowns,
      bom,
      totalCost,
    },
  };
}

function escapeCsvCell(value: string | number): string {
  const s = String(value);
  if (/[",\r\n]/.test(s)) {
    return '"' + s.replaceAll('"', '""') + '"';
  }
  return s;
}

export function bomItemLabel(key: BomLineItem['key'], ui: Record<string, string>): string {
  switch (key) {
    case 'posts':
      return ui.bomPosts ?? 'Posts';
    case 'rails':
      return ui.bomRails ?? 'Rails';
    case 'pickets':
      return ui.bomPickets ?? 'Pickets';
    case 'concrete':
      return ui.bomConcrete ?? 'Concrete bags';
    case 'gateHardware':
      return ui.bomGateHardware ?? 'Gate hardware kits';
    case 'screwBoxes':
      return ui.bomScrewBoxes ?? 'Fastener boxes';
    default:
      return key;
  }
}

export function buildFenceCsv(estimate: FenceEstimate, ui: Record<string, string>): string {
  const header = [
    ui.csvItem ?? 'Item',
    ui.csvNetQty ?? 'Net Qty',
    ui.csvOrderQty ?? 'Order Qty',
    ui.csvUnitPrice ?? 'Unit Price',
    ui.csvSubtotal ?? 'Subtotal',
  ]
    .map(escapeCsvCell)
    .join(',');

  const rows: string[] = estimate.bom.map((item) =>
    [
      bomItemLabel(item.key, ui),
      item.netQty,
      item.orderQty,
      item.unitPrice.toFixed(2),
      item.subtotal.toFixed(2),
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  rows.push(
    [ui.totalCostLabel ?? 'Total estimate', '', '', '', estimate.totalCost.toFixed(2)]
      .map(escapeCsvCell)
      .join(','),
  );

  return [header, ...rows].join('\n');
}

export function buildShoppingListText(
  estimate: FenceEstimate,
  ui: Record<string, string>,
): string {
  const lenUnit = estimate.units === 'imperial' ? (ui.unitFt ?? 'ft') : (ui.unitM ?? 'm');
  const volUnit = estimate.units === 'imperial' ? (ui.unitCuFt ?? 'cu ft') : (ui.unitCuM ?? 'm³');

  const lines: string[] = [
    `${ui.summaryTitle ?? 'Fence Material Estimate'}`,
    `${ui.totalLengthLabel ?? 'Total length'}: ${estimate.totalGrossLength} ${lenUnit} (${estimate.totalNetSpan} ${lenUnit} ${ui.netShort ?? 'net'}, ${estimate.totalBays} ${ui.unitBays ?? 'bays'}, ${estimate.totalGates} ${ui.unitGates ?? 'gates'})`,
    `${ui.recommendedPostLabel ?? 'Post stock length'}: ${estimate.recommendedPostLength} ${lenUnit}`,
    `${ui.concretePerHoleLabel ?? 'Concrete per hole'}: ${estimate.concretePerHoleMajor.toFixed(3)} ${volUnit} (${estimate.concreteBagsPerHoleNet.toFixed(2)} ${ui.unitBags ?? 'bags'})`,
    '',
  ];

  for (const item of estimate.bom) {
    if (item.orderQty === 0 && item.key !== 'posts') continue;
    lines.push(
      `- ${bomItemLabel(item.key, ui)}: ${item.orderQty} (${ui.netShort ?? 'net'} ${item.netQty}) × ${item.unitPrice.toFixed(2)} = ${item.subtotal.toFixed(2)}`,
    );
  }

  lines.push('');
  lines.push(`${ui.totalCostLabel ?? 'Estimated total cost'}: ${estimate.totalCost.toFixed(2)}`);
  return lines.join('\n');
}
