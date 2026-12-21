/**
 * Pure TypeScript deck board, framing, joist spacing, BOM, and blueprint calculator.
 * All internal geometry and math operate in inches (1 in = 25.4 mm exact).
 * Zero React, DOM, fetch, or storage imports.
 */

export const MM_PER_INCH = 25.4;
export const INCHES_PER_FOOT = 12;
export const SQ_IN_PER_SQ_FT = 144;
export const SQ_IN_PER_SQ_M = (1000 / MM_PER_INCH) * (1000 / MM_PER_INCH);

export const NOMINAL_JOIST_THICKNESS_IN = 1.5;
export const MAX_BEAM_SPAN_IN = 144; // 12 ft max joist span per beam line
export const MAX_PIER_SPACING_IN = 96; // 8 ft max post/pier spacing along beam
export const BLOCKING_SPAN_INTERVAL_IN = 96; // 1 blocking row per 8 ft span
export const BORDER_MITER_WASTE_MULT = 1.1; // 10% miter cut allowance
export const SCREWS_PER_BOX = 350;
export const HIDDEN_CLIPS_PER_BOX = 90;
export const CONCRETE_BAGS_PER_FOOTING = 4; // 80 lb bags for ~12" x 36" pier
export const CONCRETE_M3_PER_FOOTING = 0.064; // ~300mm x 900mm pier
export const DEFAULT_FRAMING_STOCK_FT = 16;
export const DEFAULT_FRAMING_STOCK_M = 4.8;
export const MAX_SVG_SEGMENTS = 280;

export const MIN_DIM_FT = 2;
export const MAX_DIM_FT = 120;
export const MIN_DIM_M = 0.6;
export const MAX_DIM_M = 36;
export const MIN_WASTE_PCT = 5;
export const MAX_WASTE_PCT = 20;
export const MIN_GAP_IN = 0;
export const MAX_GAP_IN = 1;
export const MAX_UNIT_PRICE = 1_000_000_000;

export type DeckShape = 'rect' | 'l-shape';
export type UnitSystem = 'imperial' | 'metric';
export type BoardProfileId =
  | '5/4x6'
  | '2x6'
  | '2x4'
  | 'composite-5.5'
  | 'metric-140'
  | 'metric-120';
export type BoardGapPreset = '1/8' | '3/16' | '1/4' | 'custom';
export type DeckOrientation = 'parallel' | 'perpendicular' | 'diagonal';
export type PictureFrameMode = 'none' | 'single' | 'double';
export type JoistSpacingPreset = '12' | '16' | '24';
export type FastenerType = 'screws' | 'hidden';
export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'VND';

export type BoardProfile = {
  id: BoardProfileId;
  actualWidthIn: number;
  actualThicknessIn: number;
  material: 'wood' | 'composite';
};

export const BOARD_PROFILES: readonly BoardProfile[] = [
  { id: '5/4x6', actualWidthIn: 5.5, actualThicknessIn: 1.0, material: 'wood' },
  { id: '2x6', actualWidthIn: 5.5, actualThicknessIn: 1.5, material: 'wood' },
  { id: '2x4', actualWidthIn: 3.5, actualThicknessIn: 1.5, material: 'wood' },
  { id: 'composite-5.5', actualWidthIn: 5.5, actualThicknessIn: 1.0, material: 'composite' },
  { id: 'metric-140', actualWidthIn: 140 / MM_PER_INCH, actualThicknessIn: 25 / MM_PER_INCH, material: 'wood' },
  { id: 'metric-120', actualWidthIn: 120 / MM_PER_INCH, actualThicknessIn: 22 / MM_PER_INCH, material: 'wood' },
];

export const BOARD_PROFILE_MAP: Record<BoardProfileId, BoardProfile> = {
  '5/4x6': BOARD_PROFILES[0],
  '2x6': BOARD_PROFILES[1],
  '2x4': BOARD_PROFILES[2],
  'composite-5.5': BOARD_PROFILES[3],
  'metric-140': BOARD_PROFILES[4],
  'metric-120': BOARD_PROFILES[5],
};

export const IMPERIAL_LENGTH_PRESETS_FT: readonly number[] = [8, 10, 12, 16, 20];
export const METRIC_LENGTH_PRESETS_M: readonly number[] = [2.4, 3.0, 3.6, 4.8];

export const JOIST_SPACING_IMPERIAL_IN: Record<JoistSpacingPreset, number> = {
  '12': 12,
  '16': 16,
  '24': 24,
};

export const JOIST_SPACING_METRIC_MM: Record<JoistSpacingPreset, number> = {
  '12': 300,
  '16': 400,
  '24': 600,
};

export type DeckPricing = {
  enabled: boolean;
  currency: CurrencyCode;
  deckBoardPrice: number;
  framingPiecePrice: number;
  fastenerBoxPrice: number;
  hangerPrice: number;
  footingPrice: number;
};

export type DeckConfig = {
  shape: DeckShape;
  unitSystem: UnitSystem;
  /** Width along the ledger wall (ft in imperial, m in metric) */
  width: number;
  /** Main depth outward from ledger wall (ft in imperial, m in metric) */
  depth: number;
  /** L-shape wing width (ft or m); sits on the right side of the deck */
  extWidth: number;
  /** L-shape additional depth beyond main depth (ft or m) */
  extDepth: number;
  boardProfile: BoardProfileId;
  gapPreset: BoardGapPreset;
  /** Custom gap value (inches when imperial, mm when metric) */
  customGap: number;
  /** Stock board length (ft when imperial, m when metric) */
  boardLength: number;
  orientation: DeckOrientation;
  /** User waste percentage (5–20) */
  wastePct: number;
  pictureFrame: PictureFrameMode;
  joistSpacing: JoistSpacingPreset;
  fastenerType: FastenerType;
  pricing: DeckPricing;
};

export const DEFAULT_DECK_CONFIG: DeckConfig = {
  shape: 'rect',
  unitSystem: 'imperial',
  width: 16,
  depth: 12,
  extWidth: 8,
  extDepth: 6,
  boardProfile: '5/4x6',
  gapPreset: '3/16',
  customGap: 0.1875,
  boardLength: 16,
  orientation: 'parallel',
  wastePct: 10,
  pictureFrame: 'none',
  joistSpacing: '16',
  fastenerType: 'screws',
  pricing: {
    enabled: false,
    currency: 'USD',
    deckBoardPrice: 28,
    framingPiecePrice: 22,
    fastenerBoxPrice: 48,
    hangerPrice: 3.5,
    footingPrice: 36,
  },
};

export type DeckWarningCode =
  | 'composite_diagonal_12'
  | 'composite_24_unsupported'
  | 'wood_diagonal_spacing'
  | 'perpendicular_framing'
  | 'picture_frame_blocking'
  | 'long_joist_span';

export type DeckValidationError =
  | 'invalid_width'
  | 'invalid_depth'
  | 'invalid_ext_width'
  | 'ext_width_too_wide'
  | 'invalid_ext_depth'
  | 'invalid_gap'
  | 'invalid_waste'
  | 'invalid_board_length'
  | 'deck_too_small_for_border'
  | 'invalid_price';

export type Point = { x: number; y: number };
export type Segment = { x1: number; y1: number; x2: number; y2: number };

export type CutMixEntry = {
  stockLength: number; // ft or m
  count: number;
  totalLinear: number; // ft or m
};

export type DeckCostBreakdown = {
  currency: CurrencyCode;
  deckBoardsCost: number;
  framingCost: number;
  fastenersCost: number;
  hangersCost: number;
  footingsCost: number;
  totalCost: number;
};

export type DeckBlueprint = {
  boxWidthIn: number;
  boxDepthIn: number;
  outline: Point[];
  infieldOutline: Point[];
  ledger: Segment;
  boardSegments: Segment[];
  boardSegmentsTruncated: boolean;
  borderBands: { x: number; y: number; w: number; h: number }[];
  joists: Segment[];
  beams: Segment[];
  footings: Point[];
  dimensionMeta: {
    widthIn: number;
    depthIn: number;
    extWidthIn: number;
    extDepthIn: number;
    joistSpacingIn: number;
    shape: DeckShape;
  };
};

export type DeckEstimate = {
  unitSystem: UnitSystem;
  shape: DeckShape;
  areaSqFt: number;
  areaSqM: number;
  perimeterIn: number;
  perimeterDisplay: number;
  actualBoardWidthIn: number;
  gapIn: number;
  effectivePitchIn: number;
  joistSpacingIn: number;
  stockLengthIn: number;
  stockLengthDisplay: number;
  framingStockLengthIn: number;
  framingStockLengthDisplay: number;
  infieldRowCount: number;
  infieldLinearIn: number;
  borderCourseCount: number;
  borderLinearIn: number;
  borderLinearWithWasteIn: number;
  infieldLinearWithWasteIn: number;
  totalDeckingLinearIn: number;
  totalDeckingLinearDisplay: number;
  diagonalExtraPct: number;
  deckBoardCount: number;
  selectedWastePct: number;
  cutMix: CutMixEntry[];
  cutMixTotalBoards: number;
  cutMixWastePct: number;
  joistCount: number;
  joistLinearIn: number;
  joistStockCount: number;
  ledgerLinearIn: number;
  ledgerStockCount: number;
  rimLinearIn: number;
  rimStockCount: number;
  blockingRowCount: number;
  blockingPieceCount: number;
  blockingLinearIn: number;
  blockingStockCount: number;
  beamLineCount: number;
  beamLinearIn: number; // double-ply already multiplied
  beamStockCount: number;
  footingCount: number;
  concreteBags80lb: number;
  concreteM3: number;
  totalFramingStockPieces: number;
  joistCrossings: number;
  fastenerType: FastenerType;
  fastenerCount: number;
  fastenerBoxes: number;
  borderExtraScrews: number;
  joistHangers: number;
  warnings: DeckWarningCode[];
  cost: DeckCostBreakdown | null;
  blueprint: DeckBlueprint;
};

export type DeckResult =
  | { ok: true; estimate: DeckEstimate }
  | { ok: false; error: DeckValidationError };

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function unitLengthToInches(value: number, unitSystem: UnitSystem): number {
  return unitSystem === 'imperial' ? value * INCHES_PER_FOOT : (value * 1000) / MM_PER_INCH;
}

export function inchesToUnitLength(inches: number, unitSystem: UnitSystem): number {
  return unitSystem === 'imperial' ? inches / INCHES_PER_FOOT : (inches * MM_PER_INCH) / 1000;
}

export function getLengthPresets(unitSystem: UnitSystem): readonly number[] {
  return unitSystem === 'imperial' ? IMPERIAL_LENGTH_PRESETS_FT : METRIC_LENGTH_PRESETS_M;
}

export function getJoistSpacingInches(preset: JoistSpacingPreset, unitSystem: UnitSystem): number {
  return unitSystem === 'imperial'
    ? JOIST_SPACING_IMPERIAL_IN[preset]
    : JOIST_SPACING_METRIC_MM[preset] / MM_PER_INCH;
}

export function getGapInches(config: Pick<DeckConfig, 'gapPreset' | 'customGap' | 'unitSystem'>): number {
  switch (config.gapPreset) {
    case '1/8':
      return 0.125;
    case '3/16':
      return 0.1875;
    case '1/4':
      return 0.25;
    case 'custom':
      return config.unitSystem === 'imperial' ? config.customGap : config.customGap / MM_PER_INCH;
  }
}

export function getBorderCourseCount(mode: PictureFrameMode): number {
  if (mode === 'single') return 1;
  if (mode === 'double') return 2;
  return 0;
}

export function convertDeckUnitSystem(config: DeckConfig, nextUnit: UnitSystem): DeckConfig {
  if (config.unitSystem === nextUnit) return config;

  const toNextDim = (v: number): number => {
    if (nextUnit === 'metric') return round2((v * INCHES_PER_FOOT * MM_PER_INCH) / 1000);
    return round2(((v * 1000) / MM_PER_INCH) / INCHES_PER_FOOT);
  };

  const presets = getLengthPresets(nextUnit);
  const currentLengthIn = unitLengthToInches(config.boardLength, config.unitSystem);
  let closestLen = presets[0];
  let bestDiff = Infinity;
  for (const preset of presets) {
    const diff = Math.abs(unitLengthToInches(preset, nextUnit) - currentLengthIn);
    if (diff < bestDiff) {
      bestDiff = diff;
      closestLen = preset;
    }
  }

  const nextCustomGap =
    nextUnit === 'metric'
      ? round2(config.customGap * MM_PER_INCH)
      : round2(config.customGap / MM_PER_INCH);

  const nextProfile: BoardProfileId =
    nextUnit === 'metric' && config.boardProfile === '5/4x6'
      ? 'metric-140'
      : nextUnit === 'imperial' && config.boardProfile === 'metric-140'
        ? '5/4x6'
        : config.boardProfile;

  return {
    ...config,
    unitSystem: nextUnit,
    width: toNextDim(config.width),
    depth: toNextDim(config.depth),
    extWidth: toNextDim(config.extWidth),
    extDepth: toNextDim(config.extDepth),
    customGap: nextCustomGap,
    boardLength: closestLen,
    boardProfile: nextProfile,
  };
}

/** Build outer polygon vertices (clockwise from origin 0,0 at top-left ledger wall). */
function buildOutlinePolygon(
  shape: DeckShape,
  widthIn: number,
  depthIn: number,
  extWidthIn: number,
  extDepthIn: number,
): Point[] {
  if (shape === 'rect') {
    return [
      { x: 0, y: 0 },
      { x: widthIn, y: 0 },
      { x: widthIn, y: depthIn },
      { x: 0, y: depthIn },
    ];
  }
  const wingX = widthIn - extWidthIn;
  return [
    { x: 0, y: 0 },
    { x: widthIn, y: 0 },
    { x: widthIn, y: depthIn + extDepthIn },
    { x: wingX, y: depthIn + extDepthIn },
    { x: wingX, y: depthIn },
    { x: 0, y: depthIn },
  ];
}

/** Inset an orthogonal rect or L-shape polygon inward by `inset` inches on all edges. */
function buildInfieldPolygon(
  shape: DeckShape,
  widthIn: number,
  depthIn: number,
  extWidthIn: number,
  extDepthIn: number,
  inset: number,
): Point[] {
  if (inset <= 0) {
    return buildOutlinePolygon(shape, widthIn, depthIn, extWidthIn, extDepthIn);
  }
  if (shape === 'rect') {
    return [
      { x: inset, y: inset },
      { x: widthIn - inset, y: inset },
      { x: widthIn - inset, y: depthIn - inset },
      { x: inset, y: depthIn - inset },
    ];
  }
  const wingX = widthIn - extWidthIn;
  return [
    { x: inset, y: inset },
    { x: widthIn - inset, y: inset },
    { x: widthIn - inset, y: depthIn + extDepthIn - inset },
    { x: wingX + inset, y: depthIn + extDepthIn - inset },
    { x: wingX + inset, y: depthIn - inset },
    { x: inset, y: depthIn - inset },
  ];
}

/** Intersect a 45° line (y - x = c) with a simple orthogonal polygon, returning sorted segments inside. */
function clipDiagonalLineToPolygon(poly: Point[], c: number): Segment[] {
  const hits: Point[] = [];
  const n = poly.length;

  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];

    if (Math.abs(a.y - b.y) < 1e-9) {
      // Horizontal edge y = const -> x = y - c
      const y = a.y;
      const x = y - c;
      const minX = Math.min(a.x, b.x);
      const maxX = Math.max(a.x, b.x);
      if (x >= minX - 1e-9 && x <= maxX + 1e-9) {
        hits.push({ x: Math.max(minX, Math.min(maxX, x)), y });
      }
    } else if (Math.abs(a.x - b.x) < 1e-9) {
      // Vertical edge x = const -> y = x + c
      const x = a.x;
      const y = x + c;
      const minY = Math.min(a.y, b.y);
      const maxY = Math.max(a.y, b.y);
      if (y >= minY - 1e-9 && y <= maxY + 1e-9) {
        hits.push({ x, y: Math.max(minY, Math.min(maxY, y)) });
      }
    }
  }

  // Deduplicate corner hits and sort along the line by x
  hits.sort((p, q) => p.x - q.x || p.y - q.y);
  const unique: Point[] = [];
  for (const pt of hits) {
    const prev = unique[unique.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 1e-6) {
      unique.push(pt);
    }
  }

  const segments: Segment[] = [];
  for (let i = 0; i + 1 < unique.length; i += 2) {
    const p1 = unique[i];
    const p2 = unique[i + 1];
    if (Math.hypot(p2.x - p1.x, p2.y - p1.y) > 0.25) {
      segments.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y });
    }
  }
  return segments;
}

/**
 * Compute an optimized mixed-length stock purchase recommendation using
 * First-Fit Decreasing bin-packing over the unit system's catalog lengths.
 */
function optimizeCutMix(
  requiredRunsIn: number[],
  borderLinearWithWasteIn: number,
  unitSystem: UnitSystem,
  boardWidthIn: number,
  wastePct: number,
): { entries: CutMixEntry[]; totalBoards: number; wastePct: number } {
  const presets = getLengthPresets(unitSystem);
  const presetsIn = presets.map((p) => unitLengthToInches(p, unitSystem));
  const maxPresetIn = presetsIn[presetsIn.length - 1];

  // Expand runs longer than max catalog length into butt-joint pieces
  const pieces: number[] = [];
  const wasteFactor = 1 + wastePct / 100;
  for (const raw of requiredRunsIn) {
    if (raw <= 0.1) continue;
    let remaining = raw;
    while (remaining > maxPresetIn) {
      pieces.push(maxPresetIn);
      remaining -= maxPresetIn;
    }
    if (remaining > 0.1) {
      pieces.push(remaining);
    }
  }

  // Add border linear as approximate pieces matching largest sensible stock
  if (borderLinearWithWasteIn > 0.1) {
    let rem = borderLinearWithWasteIn;
    const prefLen = presetsIn[Math.min(presetsIn.length - 1, 3)] ?? maxPresetIn;
    while (rem > prefLen) {
      pieces.push(prefLen);
      rem -= prefLen;
    }
    if (rem > 0.1) pieces.push(rem);
  }

  // Sort descending for greedy best-fit length selection
  pieces.sort((a, b) => b - a);

  // Bins store remaining capacity in inches and chosen preset index
  const bins: { presetIdx: number; remainingIn: number }[] = [];

  for (const piece of pieces) {
    // Try fitting into an existing bin with smallest sufficient remaining space
    let bestBinIdx = -1;
    let bestRem = Infinity;
    for (let i = 0; i < bins.length; i++) {
      const rem = bins[i].remainingIn;
      if (rem >= piece && rem < bestRem) {
        bestRem = rem;
        bestBinIdx = i;
      }
    }
    if (bestBinIdx !== -1) {
      // Subtract piece + tiny kerf allowance (0.125 in)
      bins[bestBinIdx].remainingIn = Math.max(0, bins[bestBinIdx].remainingIn - piece - 0.125);
    } else {
      // Choose shortest preset length >= piece (so single board yields minimum offcut)
      let chosenIdx = presetsIn.length - 1;
      for (let p = 0; p < presetsIn.length; p++) {
        if (presetsIn[p] >= piece) {
          chosenIdx = p;
          break;
        }
      }
      bins.push({
        presetIdx: chosenIdx,
        remainingIn: Math.max(0, presetsIn[chosenIdx] - piece - 0.125),
      });
    }
  }

  // Tally by preset
  const counts = new Map<number, number>();
  let totalStockIn = 0;
  for (const bin of bins) {
    counts.set(bin.presetIdx, (counts.get(bin.presetIdx) ?? 0) + 1);
    totalStockIn += presetsIn[bin.presetIdx];
  }

  const netNeededIn =
    pieces.reduce((acc, p) => acc + p, 0) +
    (boardWidthIn > 0 ? 0 : 0); // explicit pure sum

  // Include a gentle floor check so waste percentage reflects real offcut ratio
  const actualOffcutPct =
    totalStockIn > 0 ? Math.max(0, ((totalStockIn - netNeededIn) / totalStockIn) * 100) : 0;

  const entries: CutMixEntry[] = [];
  for (let p = presets.length - 1; p >= 0; p--) {
    const count = counts.get(p) ?? 0;
    if (count > 0) {
      entries.push({
        stockLength: presets[p],
        count,
        totalLinear: round2(count * presets[p]),
      });
    }
  }

  // If no pieces (degenerate guard), return empty
  void wasteFactor;
  return {
    entries,
    totalBoards: bins.length,
    wastePct: round2(actualOffcutPct),
  };
}

/** Generate evenly spaced framing positions from 0 to spanIn inclusive, guaranteeing <= spacingIn gaps. */
function buildEvenFramingPositions(spanIn: number, spacingIn: number): number[] {
  const count = Math.max(2, Math.ceil(spanIn / spacingIn) + 1);
  const positions: number[] = [];
  for (let i = 0; i < count; i++) {
    positions.push(Math.min(spanIn, i * spacingIn));
  }
  positions[count - 1] = spanIn;
  return positions;
}

export function validateDeckConfig(config: DeckConfig): DeckValidationError | null {
  const minDim = config.unitSystem === 'imperial' ? MIN_DIM_FT : MIN_DIM_M;
  const maxDim = config.unitSystem === 'imperial' ? MAX_DIM_FT : MAX_DIM_M;

  if (!Number.isFinite(config.width) || config.width < minDim || config.width > maxDim) {
    return 'invalid_width';
  }
  if (!Number.isFinite(config.depth) || config.depth < minDim || config.depth > maxDim) {
    return 'invalid_depth';
  }

  if (config.shape === 'l-shape') {
    if (!Number.isFinite(config.extWidth) || config.extWidth < minDim) {
      return 'invalid_ext_width';
    }
    const minMargin = config.unitSystem === 'imperial' ? 1 : 0.3;
    if (config.extWidth > config.width - minMargin) {
      return 'ext_width_too_wide';
    }
    if (!Number.isFinite(config.extDepth) || config.extDepth < minMargin || config.extDepth > maxDim) {
      return 'invalid_ext_depth';
    }
  }

  const gapIn = getGapInches(config);
  if (!Number.isFinite(gapIn) || gapIn < MIN_GAP_IN || gapIn > MAX_GAP_IN) {
    return 'invalid_gap';
  }

  if (
    !Number.isFinite(config.wastePct) ||
    config.wastePct < MIN_WASTE_PCT ||
    config.wastePct > MAX_WASTE_PCT
  ) {
    return 'invalid_waste';
  }

  if (!Number.isFinite(config.boardLength) || config.boardLength <= 0) {
    return 'invalid_board_length';
  }

  const profile = BOARD_PROFILE_MAP[config.boardProfile];
  const borderCourses = getBorderCourseCount(config.pictureFrame);
  const insetIn = borderCourses * (profile.actualWidthIn + gapIn);
  const widthIn = unitLengthToInches(config.width, config.unitSystem);
  const depthIn = unitLengthToInches(config.depth, config.unitSystem);
  const extWidthIn = unitLengthToInches(config.extWidth, config.unitSystem);

  if (widthIn - 2 * insetIn < 4 || depthIn - 2 * insetIn < 4) {
    return 'deck_too_small_for_border';
  }
  if (config.shape === 'l-shape' && extWidthIn - 2 * insetIn < 4) {
    return 'deck_too_small_for_border';
  }

  if (config.pricing.enabled) {
    const prices = [
      config.pricing.deckBoardPrice,
      config.pricing.framingPiecePrice,
      config.pricing.fastenerBoxPrice,
      config.pricing.hangerPrice,
      config.pricing.footingPrice,
    ];
    for (const p of prices) {
      if (!Number.isFinite(p) || p < 0 || p > MAX_UNIT_PRICE) {
        return 'invalid_price';
      }
    }
  }

  return null;
}

export function calculateDeck(config: DeckConfig): DeckResult {
  const err = validateDeckConfig(config);
  if (err) return { ok: false, error: err };

  const profile = BOARD_PROFILE_MAP[config.boardProfile];
  const gapIn = getGapInches(config);
  const effectivePitchIn = profile.actualWidthIn + gapIn;
  const joistSpacingIn = getJoistSpacingInches(config.joistSpacing, config.unitSystem);

  const widthIn = unitLengthToInches(config.width, config.unitSystem);
  const depthIn = unitLengthToInches(config.depth, config.unitSystem);
  const extWidthIn = config.shape === 'l-shape' ? unitLengthToInches(config.extWidth, config.unitSystem) : 0;
  const extDepthIn = config.shape === 'l-shape' ? unitLengthToInches(config.extDepth, config.unitSystem) : 0;
  const wingStartX = widthIn - extWidthIn;

  const boxWidthIn = widthIn;
  const boxDepthIn = depthIn + extDepthIn;

  // Area & Perimeter (outer perimeter of L-shape equals bounding box perimeter)
  const areaSqIn = widthIn * depthIn + extWidthIn * extDepthIn;
  const areaSqFt = areaSqIn / SQ_IN_PER_SQ_FT;
  const areaSqM = areaSqIn / SQ_IN_PER_SQ_M;
  const perimeterIn = 2 * (widthIn + depthIn + extDepthIn);

  const stockLengthIn = unitLengthToInches(config.boardLength, config.unitSystem);
  const framingStockLengthDisplay =
    config.unitSystem === 'imperial' ? DEFAULT_FRAMING_STOCK_FT : DEFAULT_FRAMING_STOCK_M;
  const framingStockLengthIn = unitLengthToInches(framingStockLengthDisplay, config.unitSystem);

  // Picture-frame inset
  const borderCourseCount = getBorderCourseCount(config.pictureFrame);
  const borderInsetIn = borderCourseCount * (profile.actualWidthIn + gapIn);

  const outline = buildOutlinePolygon(config.shape, widthIn, depthIn, extWidthIn, extDepthIn);
  const infieldOutline = buildInfieldPolygon(
    config.shape,
    widthIn,
    depthIn,
    extWidthIn,
    extDepthIn,
    borderInsetIn,
  );

  // Compute border bands for SVG rendering (when picture frame enabled)
  const borderBands: { x: number; y: number; w: number; h: number }[] = [];
  if (borderCourseCount > 0) {
    const bw = borderCourseCount * profile.actualWidthIn + (borderCourseCount - 1) * gapIn;
    // Top ledger edge
    borderBands.push({ x: 0, y: 0, w: widthIn, h: bw });
    // Left edge
    borderBands.push({ x: 0, y: 0, w: bw, h: depthIn });
    // Right full edge
    borderBands.push({ x: widthIn - bw, y: 0, w: bw, h: boxDepthIn });
    if (config.shape === 'rect') {
      // Bottom edge
      borderBands.push({ x: 0, y: depthIn - bw, w: widthIn, h: bw });
    } else {
      // Main bottom edge (left of wing)
      borderBands.push({ x: 0, y: depthIn - bw, w: wingStartX + bw, h: bw });
      // Wing inner left edge
      borderBands.push({ x: wingStartX, y: depthIn - bw, w: bw, h: extDepthIn + bw });
      // Wing bottom edge
      borderBands.push({ x: wingStartX, y: boxDepthIn - bw, w: extWidthIn, h: bw });
    }
  }

  // Exact infield board runs & SVG segments
  const infieldSegmentsAll: Segment[] = [];
  const requiredRunsIn: number[] = [];
  let infieldRowCount = 0;
  let infieldLinearIn = 0;
  let diagonalExtraPct = 0;

  if (config.orientation === 'parallel') {
    const mainD = Math.max(0, depthIn - 2 * borderInsetIn);
    const mainW = Math.max(0, widthIn - 2 * borderInsetIn);
    const mainRows = Math.max(1, Math.ceil(mainD / effectivePitchIn));
    infieldRowCount = mainRows;

    for (let i = 0; i < mainRows; i++) {
      const y = borderInsetIn + i * effectivePitchIn + profile.actualWidthIn / 2;
      if (y > depthIn - borderInsetIn + profile.actualWidthIn * 0.6) break;
      const clampedY = Math.min(y, depthIn - borderInsetIn - 0.1);
      infieldSegmentsAll.push({
        x1: borderInsetIn,
        y1: clampedY,
        x2: widthIn - borderInsetIn,
        y2: clampedY,
      });
      requiredRunsIn.push(mainW);
      infieldLinearIn += mainW;
    }

    if (config.shape === 'l-shape') {
      const extW = Math.max(0, extWidthIn - 2 * borderInsetIn);
      const extRows = Math.max(1, Math.ceil(extDepthIn / effectivePitchIn));
      infieldRowCount += extRows;
      for (let i = 0; i < extRows; i++) {
        const y = depthIn - borderInsetIn + i * effectivePitchIn + profile.actualWidthIn / 2;
        if (y > boxDepthIn - borderInsetIn) break;
        infieldSegmentsAll.push({
          x1: wingStartX + borderInsetIn,
          y1: y,
          x2: widthIn - borderInsetIn,
          y2: y,
        });
        requiredRunsIn.push(extW);
        infieldLinearIn += extW;
      }
    }
  } else if (config.orientation === 'perpendicular') {
    const mainW = Math.max(0, widthIn - 2 * borderInsetIn);
    const mainRows = Math.max(1, Math.ceil(mainW / effectivePitchIn));
    infieldRowCount = mainRows;

    for (let i = 0; i < mainRows; i++) {
      const x = borderInsetIn + i * effectivePitchIn + profile.actualWidthIn / 2;
      const isInWing = config.shape === 'l-shape' && x >= wingStartX + borderInsetIn;
      const segBottom = isInWing ? boxDepthIn - borderInsetIn : depthIn - borderInsetIn;
      const segLen = Math.max(0, segBottom - borderInsetIn);
      if (segLen <= 0.1) continue;
      infieldSegmentsAll.push({
        x1: Math.min(x, widthIn - borderInsetIn - 0.1),
        y1: borderInsetIn,
        x2: Math.min(x, widthIn - borderInsetIn - 0.1),
        y2: segBottom,
      });
      requiredRunsIn.push(segLen);
      infieldLinearIn += segLen;
    }
  } else {
    // 45-degree diagonal: lines y - x = c stepped perpendicularly by effectivePitchIn
    const dc = effectivePitchIn * Math.SQRT2;
    let cMin = Infinity;
    let cMax = -Infinity;
    for (const pt of infieldOutline) {
      const c = pt.y - pt.x;
      if (c < cMin) cMin = c;
      if (c > cMax) cMax = c;
    }
    const startC = cMin + dc / 2;
    for (let c = startC; c < cMax; c += dc) {
      const segs = clipDiagonalLineToPolygon(infieldOutline, c);
      for (const seg of segs) {
        const netLen = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
        // Add angled cut allowance: ~1 actual board width per diagonal segment (both 45° ends)
        const cutLen = netLen + profile.actualWidthIn;
        infieldSegmentsAll.push(seg);
        requiredRunsIn.push(cutLen);
        infieldLinearIn += cutLen;
        infieldRowCount += 1;
      }
    }

    // Compare vs straight baseline to display the real diagonal extra %
    const infieldAreaIn2 =
      Math.max(0, widthIn - 2 * borderInsetIn) * Math.max(0, depthIn - 2 * borderInsetIn) +
      (config.shape === 'l-shape'
        ? Math.max(0, extWidthIn - 2 * borderInsetIn) * extDepthIn
        : 0);
    const straightBaselineIn = infieldAreaIn2 / effectivePitchIn;
    if (straightBaselineIn > 0) {
      diagonalExtraPct = Math.max(
        0,
        round2(((infieldLinearIn - straightBaselineIn) / straightBaselineIn) * 100),
      );
    }
  }

  // Border linear footage (outer perimeter × course count × 1.10 miter waste allowance)
  const borderLinearIn = borderCourseCount * perimeterIn;
  const borderLinearWithWasteIn = borderLinearIn * (borderCourseCount > 0 ? BORDER_MITER_WASTE_MULT : 1);

  const infieldLinearWithWasteIn = infieldLinearIn * (1 + config.wastePct / 100);
  const totalDeckingLinearIn = infieldLinearWithWasteIn + borderLinearWithWasteIn;
  const deckBoardCount = Math.ceil(totalDeckingLinearIn / stockLengthIn);

  // Optimized mixed-length purchase recommendation
  const mix = optimizeCutMix(
    requiredRunsIn,
    borderLinearWithWasteIn,
    config.unitSystem,
    profile.actualWidthIn,
    config.wastePct,
  );

  // Framing: joists, ledger, rim joists, blocking, beams, footings
  const joists: Segment[] = [];
  const beams: Segment[] = [];
  const footings: Point[] = [];
  let joistCount = 0;
  let joistLinearIn = 0;
  let beamLineCount = 0;
  let beamTotalRunIn = 0;
  let beamCrossingCount = 0;

  if (config.orientation === 'perpendicular') {
    // Joists run parallel to ledger wall (along X), spaced along Y
    const mainYs = buildEvenFramingPositions(depthIn, joistSpacingIn);
    for (const y of mainYs) {
      joists.push({ x1: 0, y1: y, x2: widthIn, y2: y });
      joistCount += 1;
      joistLinearIn += widthIn;
    }
    if (config.shape === 'l-shape') {
      const extYs = buildEvenFramingPositions(extDepthIn, joistSpacingIn);
      for (let i = 1; i < extYs.length; i++) {
        const y = depthIn + extYs[i];
        joists.push({ x1: wingStartX, y1: y, x2: widthIn, y2: y });
        joistCount += 1;
        joistLinearIn += extWidthIn;
      }
    }

    // Beam lines run along Y (supporting horizontal joists)
    const beamCountX = Math.max(1, Math.ceil(widthIn / MAX_BEAM_SPAN_IN));
    beamLineCount = beamCountX;
    for (let i = 1; i <= beamCountX; i++) {
      const bx =
        beamCountX === 1
          ? Math.max(18, widthIn - 24)
          : Math.min(widthIn - 18, (widthIn / beamCountX) * i - (i === beamCountX ? 12 : 0));
      const inWing = config.shape === 'l-shape' && bx >= wingStartX;
      const bEndY = inWing ? boxDepthIn : depthIn;
      beams.push({ x1: bx, y1: 0, x2: bx, y2: bEndY });
      beamTotalRunIn += bEndY;
      beamCrossingCount += Math.ceil(bEndY / joistSpacingIn) + 1;

      const pierPositions = buildEvenFramingPositions(bEndY, MAX_PIER_SPACING_IN);
      for (const py of pierPositions) {
        footings.push({ x: bx, y: py });
      }
    }
  } else {
    // Standard framing: joists run perpendicular to ledger (along Y), spaced along X
    const xs = buildEvenFramingPositions(widthIn, joistSpacingIn);
    for (const x of xs) {
      const inWing = config.shape === 'l-shape' && x >= wingStartX - 1e-6;
      const len = inWing ? boxDepthIn : depthIn;
      joists.push({ x1: x, y1: 0, x2: x, y2: len });
      joistCount += 1;
      joistLinearIn += len;
    }

    // Beam lines run parallel to ledger (along X) at max 12 ft joist span
    const mainBeamCount = Math.max(1, Math.ceil(depthIn / MAX_BEAM_SPAN_IN));
    beamLineCount = mainBeamCount;
    for (let i = 1; i <= mainBeamCount; i++) {
      const by =
        mainBeamCount === 1
          ? Math.max(18, depthIn - 24)
          : Math.min(depthIn - 18, (depthIn / mainBeamCount) * i - (i === mainBeamCount ? 12 : 0));
      beams.push({ x1: 0, y1: by, x2: widthIn, y2: by });
      beamTotalRunIn += widthIn;
      beamCrossingCount += joistCount;

      const pierPositions = buildEvenFramingPositions(widthIn, MAX_PIER_SPACING_IN);
      for (const px of pierPositions) {
        footings.push({ x: px, y: by });
      }
    }

    if (config.shape === 'l-shape' && extDepthIn > 24) {
      beamLineCount += 1;
      const by = boxDepthIn - Math.min(18, extDepthIn * 0.25);
      beams.push({ x1: wingStartX, y1: by, x2: widthIn, y2: by });
      beamTotalRunIn += extWidthIn;
      const wingJoists = Math.ceil(extWidthIn / joistSpacingIn) + 1;
      beamCrossingCount += wingJoists;

      const pierPositions = buildEvenFramingPositions(extWidthIn, MAX_PIER_SPACING_IN);
      for (const px of pierPositions) {
        footings.push({ x: wingStartX + px, y: by });
      }
    }
  }

  void beamCrossingCount;

  const joistStockCount = Math.ceil(joistLinearIn / framingStockLengthIn);
  const ledgerLinearIn = widthIn;
  const ledgerStockCount = Math.ceil(ledgerLinearIn / framingStockLengthIn);
  const rimLinearIn = perimeterIn - widthIn; // exposed non-ledger edges
  const rimStockCount = Math.ceil(rimLinearIn / framingStockLengthIn);

  // Mid-span blocking: 1 row per 8 ft of main span (+ extra ladder blocking if picture-framed)
  const mainSpanForBlocking = config.orientation === 'perpendicular' ? widthIn : depthIn;
  const blockingRowCount = Math.max(1, Math.floor((mainSpanForBlocking - 0.1) / BLOCKING_SPAN_INTERVAL_IN));
  const standardBlockPieces = blockingRowCount * Math.max(1, joistCount - 1);
  const borderLadderBlocks =
    borderCourseCount > 0 ? Math.ceil(perimeterIn / (joistSpacingIn * 1.5)) : 0;
  const blockingPieceCount = standardBlockPieces + borderLadderBlocks;
  const blockingLinearIn = blockingPieceCount * Math.max(6, joistSpacingIn - NOMINAL_JOIST_THICKNESS_IN);
  const blockingStockCount = Math.ceil(blockingLinearIn / framingStockLengthIn);

  // Double-ply beam stock
  const beamLinearIn = beamTotalRunIn * 2;
  const beamStockCount = Math.ceil(beamLinearIn / framingStockLengthIn);

  const totalFramingStockPieces =
    joistStockCount + ledgerStockCount + rimStockCount + blockingStockCount + beamStockCount;

  const footingCount = footings.length;
  const concreteBags80lb = footingCount * CONCRETE_BAGS_PER_FOOTING;
  const concreteM3 = round2(footingCount * CONCRETE_M3_PER_FOOTING);

  // Fasteners & exact joist crossings
  let infieldCrossings = 0;
  if (config.orientation === 'diagonal') {
    for (const seg of infieldSegmentsAll) {
      const len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
      infieldCrossings += Math.ceil(len / (joistSpacingIn * Math.SQRT2)) + 1;
    }
  } else if (config.orientation === 'parallel') {
    infieldCrossings = infieldRowCount * joistCount;
  } else {
    // perpendicular boards cross joists running along X
    infieldCrossings = infieldRowCount * Math.max(2, Math.ceil(depthIn / joistSpacingIn) + 1);
  }

  const borderCrossings =
    borderCourseCount > 0 ? borderCourseCount * (Math.ceil(perimeterIn / joistSpacingIn) + 4) : 0;
  const joistCrossings = infieldCrossings + borderCrossings;

  let fastenerCount = 0;
  let borderExtraScrews = 0;
  let fastenerBoxes = 0;

  if (config.fastenerType === 'screws') {
    fastenerCount = joistCrossings * 2;
    fastenerBoxes = Math.ceil(fastenerCount / SCREWS_PER_BOX);
  } else {
    // Hidden fasteners: 1 clip per infield board-joist crossing + face screws for border/edges
    fastenerCount = infieldCrossings;
    borderExtraScrews = borderCrossings * 2;
    fastenerBoxes = Math.ceil(fastenerCount / HIDDEN_CLIPS_PER_BOX);
  }

  const joistHangers = joistCount * 2;

  // Warnings
  const warnings: DeckWarningCode[] = [];
  if (profile.material === 'composite' && config.orientation === 'diagonal' && config.joistSpacing !== '12') {
    warnings.push('composite_diagonal_12');
  } else if (profile.material === 'composite' && config.joistSpacing === '24') {
    warnings.push('composite_24_unsupported');
  } else if (
    profile.material === 'wood' &&
    config.orientation === 'diagonal' &&
    config.joistSpacing !== '12'
  ) {
    warnings.push('wood_diagonal_spacing');
  }
  if (config.orientation === 'perpendicular') {
    warnings.push('perpendicular_framing');
  }
  if (borderCourseCount > 0) {
    warnings.push('picture_frame_blocking');
  }
  if (depthIn > MAX_BEAM_SPAN_IN || (config.shape === 'l-shape' && boxDepthIn > MAX_BEAM_SPAN_IN)) {
    warnings.push('long_joist_span');
  }

  // Cost breakdown (optional)
  let cost: DeckCostBreakdown | null = null;
  if (config.pricing.enabled) {
    const deckBoardsCost = round2(deckBoardCount * config.pricing.deckBoardPrice);
    const framingCost = round2(totalFramingStockPieces * config.pricing.framingPiecePrice);
    const fastenersCost = round2(fastenerBoxes * config.pricing.fastenerBoxPrice);
    const hangersCost = round2(joistHangers * config.pricing.hangerPrice);
    const footingsCost = round2(footingCount * config.pricing.footingPrice);
    const totalCost = round2(
      deckBoardsCost + framingCost + fastenersCost + hangersCost + footingsCost,
    );
    cost = {
      currency: config.pricing.currency,
      deckBoardsCost,
      framingCost,
      fastenersCost,
      hangersCost,
      footingsCost,
      totalCost,
    };
  }

  // Safe SVG cap for board segments
  const boardSegmentsTruncated = infieldSegmentsAll.length > MAX_SVG_SEGMENTS;
  let boardSegments = infieldSegmentsAll;
  if (boardSegmentsTruncated) {
    const stride = infieldSegmentsAll.length / MAX_SVG_SEGMENTS;
    boardSegments = [];
    for (let i = 0; i < MAX_SVG_SEGMENTS; i++) {
      boardSegments.push(infieldSegmentsAll[Math.floor(i * stride)]);
    }
  }

  return {
    ok: true,
    estimate: {
      unitSystem: config.unitSystem,
      shape: config.shape,
      areaSqFt: round2(areaSqFt),
      areaSqM: round2(areaSqM),
      perimeterIn: round2(perimeterIn),
      perimeterDisplay: round2(inchesToUnitLength(perimeterIn, config.unitSystem)),
      actualBoardWidthIn: profile.actualWidthIn,
      gapIn,
      effectivePitchIn,
      joistSpacingIn,
      stockLengthIn: round2(stockLengthIn),
      stockLengthDisplay: config.boardLength,
      framingStockLengthIn: round2(framingStockLengthIn),
      framingStockLengthDisplay,
      infieldRowCount,
      infieldLinearIn: round2(infieldLinearIn),
      borderCourseCount,
      borderLinearIn: round2(borderLinearIn),
      borderLinearWithWasteIn: round2(borderLinearWithWasteIn),
      infieldLinearWithWasteIn: round2(infieldLinearWithWasteIn),
      totalDeckingLinearIn: round2(totalDeckingLinearIn),
      totalDeckingLinearDisplay: round2(inchesToUnitLength(totalDeckingLinearIn, config.unitSystem)),
      diagonalExtraPct,
      deckBoardCount,
      selectedWastePct: config.wastePct,
      cutMix: mix.entries,
      cutMixTotalBoards: mix.totalBoards,
      cutMixWastePct: mix.wastePct,
      joistCount,
      joistLinearIn: round2(joistLinearIn),
      joistStockCount,
      ledgerLinearIn: round2(ledgerLinearIn),
      ledgerStockCount,
      rimLinearIn: round2(rimLinearIn),
      rimStockCount,
      blockingRowCount,
      blockingPieceCount,
      blockingLinearIn: round2(blockingLinearIn),
      blockingStockCount,
      beamLineCount,
      beamLinearIn: round2(beamLinearIn),
      beamStockCount,
      footingCount,
      concreteBags80lb,
      concreteM3,
      totalFramingStockPieces,
      joistCrossings,
      fastenerType: config.fastenerType,
      fastenerCount,
      fastenerBoxes,
      borderExtraScrews,
      joistHangers,
      warnings,
      cost,
      blueprint: {
        boxWidthIn,
        boxDepthIn,
        outline,
        infieldOutline,
        ledger: { x1: 0, y1: 0, x2: widthIn, y2: 0 },
        boardSegments,
        boardSegmentsTruncated,
        borderBands,
        joists,
        beams,
        footings,
        dimensionMeta: {
          widthIn,
          depthIn,
          extWidthIn,
          extDepthIn,
          joistSpacingIn,
          shape: config.shape,
        },
      },
    },
  };
}

export type BomExportLabels = {
  colCategory: string;
  colItem: string;
  colQty: string;
  colUnit: string;
  colNotes: string;
  colSubtotal: string;
  catDecking: string;
  catFraming: string;
  catHardware: string;
  catFoundation: string;
  itemDeckBoards: string;
  itemCutMix: string;
  itemJoists: string;
  itemLedger: string;
  itemRimJoists: string;
  itemBlocking: string;
  itemBeams: string;
  itemFastenersScrews: string;
  itemFastenersHidden: string;
  itemBorderScrews: string;
  itemHangers: string;
  itemFootings: string;
  itemConcrete: string;
  unitPieces: string;
  unitBoxes: string;
  unitBags: string;
  unitM3: string;
  unitLengthShort: string;
  unitAreaSq: string;
  headerTitle: string;
  totalEstimate: string;
  noteStockLen: string;
  noteLinear: string;
  noteFramingLen: string;
  notePier: string;
  noteFastenerBox: string;
  noteHangers: string;
  noteBorderMiter: string;
  noteMixWaste: string;
};

export type BomRow = {
  category: string;
  item: string;
  quantity: number;
  unit: string;
  notes: string;
  subtotal: number | null;
};

function fmtTpl(tpl: string, vars: Record<string, string | number>): string {
  return tpl.replace(/\{(\w+)\}/g, (m, k) =>
    Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m,
  );
}

export function buildBomRows(est: DeckEstimate, labels: BomExportLabels): BomRow[] {
  const isImp = est.unitSystem === 'imperial';
  const rows: BomRow[] = [
    {
      category: labels.catDecking,
      item: labels.itemDeckBoards,
      quantity: est.deckBoardCount,
      unit: labels.unitPieces,
      notes: [
        fmtTpl(labels.noteStockLen, { len: est.stockLengthDisplay, unit: labels.unitLengthShort }),
        fmtTpl(labels.noteLinear, { len: est.totalDeckingLinearDisplay, unit: labels.unitLengthShort }),
        est.borderCourseCount > 0 ? labels.noteBorderMiter : '',
      ]
        .filter(Boolean)
        .join(' · '),
      subtotal: est.cost ? est.cost.deckBoardsCost : null,
    },
    {
      category: labels.catDecking,
      item: labels.itemCutMix,
      quantity: est.cutMixTotalBoards,
      unit: labels.unitPieces,
      notes:
        est.cutMix
          .map((e) => `${e.count}× ${e.stockLength} ${labels.unitLengthShort}`)
          .join(' + ') + ` (${fmtTpl(labels.noteMixWaste, { pct: est.cutMixWastePct })})`,
      subtotal: null,
    },
    {
      category: labels.catFraming,
      item: labels.itemJoists,
      quantity: est.joistStockCount,
      unit: labels.unitPieces,
      notes: `${est.joistCount} ${labels.unitPieces} · ${fmtTpl(labels.noteFramingLen, {
        len: est.framingStockLengthDisplay,
        unit: labels.unitLengthShort,
      })}`,
      subtotal: null,
    },
    {
      category: labels.catFraming,
      item: labels.itemLedger,
      quantity: est.ledgerStockCount,
      unit: labels.unitPieces,
      notes: fmtTpl(labels.noteLinear, {
        len: round2(inchesToUnitLength(est.ledgerLinearIn, est.unitSystem)),
        unit: labels.unitLengthShort,
      }),
      subtotal: null,
    },
    {
      category: labels.catFraming,
      item: labels.itemRimJoists,
      quantity: est.rimStockCount,
      unit: labels.unitPieces,
      notes: fmtTpl(labels.noteLinear, {
        len: round2(inchesToUnitLength(est.rimLinearIn, est.unitSystem)),
        unit: labels.unitLengthShort,
      }),
      subtotal: null,
    },
    {
      category: labels.catFraming,
      item: labels.itemBlocking,
      quantity: est.blockingStockCount,
      unit: labels.unitPieces,
      notes: `${est.blockingPieceCount} ${labels.unitPieces}`,
      subtotal: null,
    },
    {
      category: labels.catFraming,
      item: labels.itemBeams,
      quantity: est.beamStockCount,
      unit: labels.unitPieces,
      notes: `${est.beamLineCount}× (${fmtTpl(labels.noteLinear, {
        len: round2(inchesToUnitLength(est.beamLinearIn, est.unitSystem)),
        unit: labels.unitLengthShort,
      })})`,
      subtotal: est.cost ? est.cost.framingCost : null,
    },
    {
      category: labels.catHardware,
      item: est.fastenerType === 'screws' ? labels.itemFastenersScrews : labels.itemFastenersHidden,
      quantity: est.fastenerBoxes,
      unit: labels.unitBoxes,
      notes: fmtTpl(labels.noteFastenerBox, {
        count: est.fastenerCount,
        perBox: est.fastenerType === 'screws' ? SCREWS_PER_BOX : HIDDEN_CLIPS_PER_BOX,
      }),
      subtotal: est.cost ? est.cost.fastenersCost : null,
    },
  ];

  if (est.borderExtraScrews > 0) {
    rows.push({
      category: labels.catHardware,
      item: labels.itemBorderScrews,
      quantity: est.borderExtraScrews,
      unit: labels.unitPieces,
      notes: labels.noteBorderMiter,
      subtotal: null,
    });
  }

  rows.push(
    {
      category: labels.catHardware,
      item: labels.itemHangers,
      quantity: est.joistHangers,
      unit: labels.unitPieces,
      notes: labels.noteHangers,
      subtotal: est.cost ? est.cost.hangersCost : null,
    },
    {
      category: labels.catFoundation,
      item: labels.itemFootings,
      quantity: est.footingCount,
      unit: labels.unitPieces,
      notes: labels.notePier,
      subtotal: est.cost ? est.cost.footingsCost : null,
    },
    {
      category: labels.catFoundation,
      item: labels.itemConcrete,
      quantity: isImp ? est.concreteBags80lb : est.concreteM3,
      unit: isImp ? labels.unitBags : labels.unitM3,
      notes: `${est.footingCount} × ${isImp ? `${CONCRETE_BAGS_PER_FOOTING} ${labels.unitBags}` : `${CONCRETE_M3_PER_FOOTING} ${labels.unitM3}`}`,
      subtotal: null,
    },
  );

  return rows;
}

function escapeCsvCell(value: string | number): string {
  const s = String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildBomCsv(est: DeckEstimate, labels: BomExportLabels): string {
  const rows = buildBomRows(est, labels);
  const headers = [
    labels.colCategory,
    labels.colItem,
    labels.colQty,
    labels.colUnit,
    labels.colNotes,
  ];
  if (est.cost) headers.push(labels.colSubtotal);

  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const r of rows) {
    const cells: (string | number)[] = [r.category, r.item, r.quantity, r.unit, r.notes];
    if (est.cost) {
      cells.push(r.subtotal !== null ? `${r.subtotal} ${est.cost.currency}` : '');
    }
    lines.push(cells.map(escapeCsvCell).join(','));
  }
  if (est.cost) {
    lines.push(
      [
        labels.totalEstimate,
        '',
        '',
        '',
        '',
        `${est.cost.totalCost} ${est.cost.currency}`,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }
  return lines.join('\r\n');
}

export function buildBomText(est: DeckEstimate, labels: BomExportLabels): string {
  const area = est.unitSystem === 'imperial' ? est.areaSqFt : est.areaSqM;
  const rows = buildBomRows(est, labels);
  const out: string[] = [
    labels.headerTitle,
    `${area} ${labels.unitAreaSq} | ${est.perimeterDisplay} ${labels.unitLengthShort}`,
    '',
  ];
  for (const r of rows) {
    const priceSuffix =
      est.cost && r.subtotal !== null ? ` | ${r.subtotal} ${est.cost.currency}` : '';
    out.push(`[${r.category}] ${r.item}: ${r.quantity} ${r.unit} — ${r.notes}${priceSuffix}`);
  }
  if (est.cost) {
    out.push('');
    out.push(`${labels.totalEstimate}: ${est.cost.totalCost} ${est.cost.currency}`);
  }
  return out.join('\n');
}
