export type Orientation = 'landscape' | 'portrait' | 'square';
export type ColorGamut = 'srgb' | 'p3' | 'rec2020';
export type PointerType = 'fine' | 'coarse' | 'none';
export type HoverType = 'hover' | 'none';
export type ColorSchemePref = 'dark' | 'light' | 'no-preference';
export type ReducedMotionPref = 'reduce' | 'no-preference';
export type ContrastPref = 'more' | 'less' | 'custom' | 'no-preference';
export type ForcedColorsPref = 'active' | 'none';

export type TailwindBreakpoint = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
export type BootstrapBreakpoint = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';
export type DensityClass = 'standard' | 'crisp' | 'hidpi' | 'ultra-hidpi';
export type DeviceCategory = 'mobile' | 'tablet' | 'laptop' | 'desktop' | 'ultrawide';

export type DisplaySnapshot = {
  viewportWidth: number;
  viewportHeight: number;
  clientWidth: number;
  clientHeight: number;
  outerWidth: number;
  outerHeight: number;
  screenWidth: number;
  screenHeight: number;
  availWidth: number;
  availHeight: number;
  dpr: number;
  colorDepth: number;
  pixelDepth: number;
  gamut: ColorGamut;
  orientation: Orientation;
  pointer: PointerType;
  hover: HoverType;
  touchPoints: number;
  colorScheme: ColorSchemePref;
  reducedMotion: ReducedMotionPref;
  contrast: ContrastPref;
  forcedColors: ForcedColorsPref;
};

export const DEFAULT_DISPLAY_SNAPSHOT: DisplaySnapshot = {
  viewportWidth: 1440,
  viewportHeight: 900,
  clientWidth: 1440,
  clientHeight: 900,
  outerWidth: 1440,
  outerHeight: 900,
  screenWidth: 1920,
  screenHeight: 1080,
  availWidth: 1920,
  availHeight: 1040,
  dpr: 1,
  colorDepth: 24,
  pixelDepth: 24,
  gamut: 'srgb',
  orientation: 'landscape',
  pointer: 'fine',
  hover: 'hover',
  touchPoints: 0,
  colorScheme: 'light',
  reducedMotion: 'no-preference',
  contrast: 'no-preference',
  forcedColors: 'none',
};

export type StandardRatio = {
  id: string;
  label: string;
  width: number;
  height: number;
  value: number;
};

export const STANDARD_ASPECT_RATIOS: readonly StandardRatio[] = [
  { id: '32:9', label: '32:9', width: 32, height: 9, value: 32 / 9 },
  { id: '21:9', label: '21:9', width: 21, height: 9, value: 21 / 9 },
  { id: '2:1', label: '2:1', width: 2, height: 1, value: 2 },
  { id: '16:9', label: '16:9', width: 16, height: 9, value: 16 / 9 },
  { id: '16:10', label: '16:10', width: 16, height: 10, value: 16 / 10 },
  { id: '3:2', label: '3:2', width: 3, height: 2, value: 3 / 2 },
  { id: '4:3', label: '4:3', width: 4, height: 3, value: 4 / 3 },
  { id: '5:4', label: '5:4', width: 5, height: 4, value: 5 / 4 },
  { id: '1:1', label: '1:1', width: 1, height: 1, value: 1 },
  { id: '4:5', label: '4:5', width: 4, height: 5, value: 4 / 5 },
  { id: '3:4', label: '3:4', width: 3, height: 4, value: 3 / 4 },
  { id: '2:3', label: '2:3', width: 2, height: 3, value: 2 / 3 },
  { id: '10:16', label: '10:16', width: 10, height: 16, value: 10 / 16 },
  { id: '9:16', label: '9:16', width: 9, height: 16, value: 9 / 16 },
  { id: '9:19.5', label: '9:19.5', width: 9, height: 19.5, value: 9 / 19.5 },
  { id: '9:20', label: '9:20', width: 9, height: 20, value: 9 / 20 },
  { id: '19.5:9', label: '19.5:9', width: 19.5, height: 9, value: 19.5 / 9 },
  { id: '20:9', label: '20:9', width: 20, height: 9, value: 20 / 9 },
];

export type AspectRatioInfo = {
  simplifiedWidth: number;
  simplifiedHeight: number;
  ratioLabel: string;
  decimalRatio: number;
  nearestStandard: string;
  isExactStandard: boolean;
  orientation: Orientation;
};

export type BreakpointTier<T extends string> = {
  id: T;
  minWidth: number;
  maxWidth: number | null;
  active: boolean;
};

export type BreakpointReport = {
  width: number;
  tailwind: TailwindBreakpoint;
  bootstrap: BootstrapBreakpoint;
  tailwindTiers: BreakpointTier<TailwindBreakpoint>[];
  bootstrapTiers: BreakpointTier<BootstrapBreakpoint>[];
};

export type DevicePreset = {
  id: string;
  name: string;
  widthPx: number;
  heightPx: number;
  diagonalIn: number;
  dpr: number;
  category: DeviceCategory;
};

export const DEVICE_PRESETS: readonly DevicePreset[] = [
  {
    id: 'iphone-16-pro',
    name: 'iPhone 16 Pro',
    widthPx: 1206,
    heightPx: 2622,
    diagonalIn: 6.3,
    dpr: 3,
    category: 'mobile',
  },
  {
    id: 'pixel-9-pro',
    name: 'Pixel 9 Pro',
    widthPx: 1280,
    heightPx: 2856,
    diagonalIn: 6.3,
    dpr: 3,
    category: 'mobile',
  },
  {
    id: 'ipad-pro-13',
    name: 'iPad Pro 13"',
    widthPx: 2064,
    heightPx: 2752,
    diagonalIn: 13.0,
    dpr: 2,
    category: 'tablet',
  },
  {
    id: 'macbook-air-13',
    name: 'MacBook Air 13"',
    widthPx: 2560,
    heightPx: 1664,
    diagonalIn: 13.6,
    dpr: 2,
    category: 'laptop',
  },
  {
    id: 'macbook-pro-14',
    name: 'MacBook Pro 14"',
    widthPx: 3024,
    heightPx: 1964,
    diagonalIn: 14.2,
    dpr: 2,
    category: 'laptop',
  },
  {
    id: 'macbook-pro-16',
    name: 'MacBook Pro 16"',
    widthPx: 3456,
    heightPx: 2234,
    diagonalIn: 16.2,
    dpr: 2,
    category: 'laptop',
  },
  {
    id: 'fhd-24',
    name: '24" Full HD (1080p)',
    widthPx: 1920,
    heightPx: 1080,
    diagonalIn: 24.0,
    dpr: 1,
    category: 'desktop',
  },
  {
    id: 'uhd-27',
    name: '27" 4K UHD (Dell / LG)',
    widthPx: 3840,
    heightPx: 2160,
    diagonalIn: 27.0,
    dpr: 1.5,
    category: 'desktop',
  },
  {
    id: 'studio-display-27',
    name: 'Studio Display 27" 5K',
    widthPx: 5120,
    heightPx: 2880,
    diagonalIn: 27.0,
    dpr: 2,
    category: 'desktop',
  },
  {
    id: 'ultrawide-34',
    name: '34" Ultrawide QHD',
    widthPx: 3440,
    heightPx: 1440,
    diagonalIn: 34.0,
    dpr: 1,
    category: 'ultrawide',
  },
];

export const PPI_BOUNDS = {
  minPx: 1,
  maxPx: 32768,
  minDiagonalIn: 1,
  maxDiagonalIn: 200,
  minDpr: 0.5,
  maxDpr: 8,
} as const;

export type PpiField = 'width' | 'height' | 'diagonal' | 'dpr';
export type PpiErrorCode =
  | 'empty'
  | 'invalid_number'
  | 'non_positive'
  | 'too_small'
  | 'too_large';

export type PpiMetrics = {
  widthPx: number;
  heightPx: number;
  diagonalIn: number;
  dpr: number;
  diagonalPx: number;
  truePpi: number;
  logicalPpi: number;
  dotPitchMm: number;
  widthIn: number;
  heightIn: number;
  widthCm: number;
  heightCm: number;
  diagonalCm: number;
  areaSqIn: number;
  areaSqCm: number;
  totalPixels: number;
  megapixels: number;
  aspectRatio: AspectRatioInfo;
  retinaDistanceIn: number;
  retinaDistanceCm: number;
  optimalScale: number;
  densityClass: DensityClass;
};

export type PpiResult =
  | { ok: true; value: PpiMetrics }
  | { ok: false; error: PpiErrorCode; field: PpiField };

export type ComparisonFrame = {
  id: 'live' | 'uhd-4k' | 'qhd-1440p' | 'fhd-1080p' | 'mobile';
  width: number;
  height: number;
  isLive: boolean;
  scaledX: number;
  scaledY: number;
  scaledWidth: number;
  scaledHeight: number;
  areaRatioVsLive: number;
};

export type QaReportPayload = {
  generatedAt: string;
  viewport: {
    innerWidth: number;
    innerHeight: number;
    clientWidth: number;
    clientHeight: number;
    outerWidth: number;
    outerHeight: number;
    aspectRatio: string;
    nearestStandardRatio: string;
    orientation: Orientation;
  };
  screen: {
    cssWidth: number;
    cssHeight: number;
    estimatedPhysicalWidth: number;
    estimatedPhysicalHeight: number;
    dpr: number;
    colorDepth: number;
    pixelDepth: number;
    gamut: ColorGamut;
  };
  breakpoints: {
    tailwind: TailwindBreakpoint;
    bootstrap: BootstrapBreakpoint;
  };
  capabilities: {
    pointer: PointerType;
    hover: HoverType;
    touchPoints: number;
  };
  preferences: {
    colorScheme: ColorSchemePref;
    reducedMotion: ReducedMotionPref;
    contrast: ContrastPref;
    forcedColors: ForcedColorsPref;
  };
  ppiCalculator: {
    presetName: string | null;
    widthPx: number;
    heightPx: number;
    diagonalIn: number;
    dpr: number;
    truePpi: number;
    logicalPpi: number;
    dotPitchMm: number;
    widthIn: number;
    heightIn: number;
    widthCm: number;
    heightCm: number;
    megapixels: number;
    retinaDistanceIn: number;
    retinaDistanceCm: number;
    optimalScale: number;
    densityClass: DensityClass;
  } | null;
};

export type QaReportLabels = {
  title: string;
  viewport: string;
  client: string;
  outer: string;
  aspectRatio: string;
  orientation: string;
  screenCss: string;
  physicalEst: string;
  dpr: string;
  colorGamut: string;
  colorDepth: string;
  tailwind: string;
  bootstrap: string;
  pointer: string;
  hover: string;
  touchPoints: string;
  colorScheme: string;
  reducedMotion: string;
  contrast: string;
  forcedColors: string;
  ppiSection: string;
  preset: string;
  resolution: string;
  diagonal: string;
  truePpi: string;
  logicalPpi: string;
  dotPitch: string;
  physicalSize: string;
  megapixels: string;
  retinaDistance: string;
  optimalScale: string;
};

const INCH_TO_CM = 2.54;
const INCH_TO_MM = 25.4;
// Visual acuity constant for 1 arcminute (half-angle = 0.5 / 60 deg):
// d = 1 / (2 * PPI * tan(0.5 / 60 * pi / 180)) = RETINA_ACUITY_FACTOR / PPI
const RETINA_ACUITY_FACTOR = 1 / (2 * Math.tan(((0.5 / 60) * Math.PI) / 180));

export const TAILWIND_TIERS: readonly { id: TailwindBreakpoint; minWidth: number; maxWidth: number | null }[] = [
  { id: 'xs', minWidth: 0, maxWidth: 639 },
  { id: 'sm', minWidth: 640, maxWidth: 767 },
  { id: 'md', minWidth: 768, maxWidth: 1023 },
  { id: 'lg', minWidth: 1024, maxWidth: 1279 },
  { id: 'xl', minWidth: 1280, maxWidth: 1535 },
  { id: '2xl', minWidth: 1536, maxWidth: null },
];

export const BOOTSTRAP_TIERS: readonly { id: BootstrapBreakpoint; minWidth: number; maxWidth: number | null }[] = [
  { id: 'xs', minWidth: 0, maxWidth: 575 },
  { id: 'sm', minWidth: 576, maxWidth: 767 },
  { id: 'md', minWidth: 768, maxWidth: 991 },
  { id: 'lg', minWidth: 992, maxWidth: 1199 },
  { id: 'xl', minWidth: 1200, maxWidth: 1399 },
  { id: 'xxl', minWidth: 1400, maxWidth: null },
];

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  if (!Number.isFinite(x) || !Number.isFinite(y)) return 1;
  if (x === 0) return y || 1;
  if (y === 0) return x || 1;
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

export function getOrientation(width: number, height: number): Orientation {
  if (width > height) return 'landscape';
  if (height > width) return 'portrait';
  return 'square';
}

export function simplifyAspectRatio(width: number, height: number): AspectRatioInfo {
  const safeW = Math.max(1, Math.round(Number.isFinite(width) ? width : 1));
  const safeH = Math.max(1, Math.round(Number.isFinite(height) ? height : 1));
  const divisor = gcd(safeW, safeH);
  const simplifiedWidth = safeW / divisor;
  const simplifiedHeight = safeH / divisor;
  const decimalRatio = safeW / safeH;

  let nearest = STANDARD_ASPECT_RATIOS[0];
  let bestDiff = Math.abs(Math.log(decimalRatio / nearest.value));
  for (let i = 1; i < STANDARD_ASPECT_RATIOS.length; i += 1) {
    const candidate = STANDARD_ASPECT_RATIOS[i];
    const diff = Math.abs(Math.log(decimalRatio / candidate.value));
    if (diff < bestDiff) {
      bestDiff = diff;
      nearest = candidate;
    }
  }

  const isExactStandard = Math.abs(decimalRatio - nearest.value) < 0.005;

  return {
    simplifiedWidth,
    simplifiedHeight,
    ratioLabel: `${simplifiedWidth}:${simplifiedHeight}`,
    decimalRatio,
    nearestStandard: nearest.label,
    isExactStandard,
    orientation: getOrientation(safeW, safeH),
  };
}

export function calculateEstimatedPhysicalPixels(
  cssWidth: number,
  cssHeight: number,
  dpr: number,
): { width: number; height: number } {
  const safeDpr = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  return {
    width: Math.round(Math.max(0, cssWidth) * safeDpr),
    height: Math.round(Math.max(0, cssHeight) * safeDpr),
  };
}

export function classifyBreakpoints(viewportWidth: number): BreakpointReport {
  const width = Math.max(0, Math.round(Number.isFinite(viewportWidth) ? viewportWidth : 0));

  let tailwind: TailwindBreakpoint = 'xs';
  for (const tier of TAILWIND_TIERS) {
    if (width >= tier.minWidth) tailwind = tier.id;
  }

  let bootstrap: BootstrapBreakpoint = 'xs';
  for (const tier of BOOTSTRAP_TIERS) {
    if (width >= tier.minWidth) bootstrap = tier.id;
  }

  return {
    width,
    tailwind,
    bootstrap,
    tailwindTiers: TAILWIND_TIERS.map((tier) => ({
      ...tier,
      active: tier.id === tailwind,
    })),
    bootstrapTiers: BOOTSTRAP_TIERS.map((tier) => ({
      ...tier,
      active: tier.id === bootstrap,
    })),
  };
}

export function calculateRetinaDistance(ppi: number): { inches: number; cm: number } {
  const safePpi = Number.isFinite(ppi) && ppi > 0 ? ppi : 1;
  const inches = RETINA_ACUITY_FACTOR / safePpi;
  return {
    inches,
    cm: inches * INCH_TO_CM,
  };
}

export function calculateOptimalScale(ppi: number, diagonalIn: number): number {
  if (diagonalIn <= 7.5) {
    if (ppi >= 380) return 3;
    if (ppi >= 260) return 2;
    return 1.5;
  }
  if (diagonalIn <= 13.5 && ppi >= 200) {
    return 2;
  }
  if (ppi >= 195) return 2;
  if (ppi >= 150) return 1.5;
  if (ppi >= 115) return 1.25;
  return 1;
}

export function classifyDensity(ppi: number): DensityClass {
  if (ppi >= 300) return 'ultra-hidpi';
  if (ppi >= 195) return 'hidpi';
  if (ppi >= 125) return 'crisp';
  return 'standard';
}

export function calculatePpiMetrics(
  widthPx: number,
  heightPx: number,
  diagonalIn: number,
  dpr = 1,
): PpiMetrics {
  const diagonalPx = Math.hypot(widthPx, heightPx);
  const truePpi = diagonalPx / diagonalIn;
  const logicalPpi = truePpi / dpr;
  const dotPitchMm = INCH_TO_MM / truePpi;

  const angle = Math.atan2(heightPx, widthPx);
  const widthIn = diagonalIn * Math.cos(angle);
  const heightIn = diagonalIn * Math.sin(angle);
  const widthCm = widthIn * INCH_TO_CM;
  const heightCm = heightIn * INCH_TO_CM;
  const diagonalCm = diagonalIn * INCH_TO_CM;
  const areaSqIn = widthIn * heightIn;
  const areaSqCm = widthCm * heightCm;

  const totalPixels = widthPx * heightPx;
  const megapixels = totalPixels / 1_000_000;
  const aspectRatio = simplifyAspectRatio(widthPx, heightPx);
  const retina = calculateRetinaDistance(truePpi);
  const optimalScale = calculateOptimalScale(truePpi, diagonalIn);
  const densityClass = classifyDensity(truePpi);

  return {
    widthPx,
    heightPx,
    diagonalIn,
    dpr,
    diagonalPx,
    truePpi,
    logicalPpi,
    dotPitchMm,
    widthIn,
    heightIn,
    widthCm,
    heightCm,
    diagonalCm,
    areaSqIn,
    areaSqCm,
    totalPixels,
    megapixels,
    aspectRatio,
    retinaDistanceIn: retina.inches,
    retinaDistanceCm: retina.cm,
    optimalScale,
    densityClass,
  };
}

function parseBoundedNumber(
  raw: string,
  field: PpiField,
  min: number,
  max: number,
): { ok: true; value: number } | { ok: false; error: PpiErrorCode; field: PpiField } {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return { ok: false, error: 'empty', field };
  if (!/^-?\d*\.?\d+$/.test(trimmed)) return { ok: false, error: 'invalid_number', field };
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return { ok: false, error: 'invalid_number', field };
  if (value <= 0) return { ok: false, error: 'non_positive', field };
  if (value < min) return { ok: false, error: 'too_small', field };
  if (value > max) return { ok: false, error: 'too_large', field };
  return { ok: true, value };
}

export function parseAndCalculatePpi(
  widthInput: string,
  heightInput: string,
  diagonalInput: string,
  dprInput: string,
): PpiResult {
  const w = parseBoundedNumber(widthInput, 'width', PPI_BOUNDS.minPx, PPI_BOUNDS.maxPx);
  if (!w.ok) return w;
  const h = parseBoundedNumber(heightInput, 'height', PPI_BOUNDS.minPx, PPI_BOUNDS.maxPx);
  if (!h.ok) return h;
  const d = parseBoundedNumber(
    diagonalInput,
    'diagonal',
    PPI_BOUNDS.minDiagonalIn,
    PPI_BOUNDS.maxDiagonalIn,
  );
  if (!d.ok) return d;
  const r = parseBoundedNumber(dprInput, 'dpr', PPI_BOUNDS.minDpr, PPI_BOUNDS.maxDpr);
  if (!r.ok) return r;

  return {
    ok: true,
    value: calculatePpiMetrics(Math.round(w.value), Math.round(h.value), d.value, r.value),
  };
}

export function getDevicePresetById(id: string): DevicePreset | undefined {
  return DEVICE_PRESETS.find((preset) => preset.id === id);
}

export function buildComparisonFrames(
  liveWidth: number,
  liveHeight: number,
  canvasWidth = 420,
  canvasHeight = 230,
  padding = 16,
): ComparisonFrame[] {
  const safeW = Math.max(1, Math.round(liveWidth));
  const safeH = Math.max(1, Math.round(liveHeight));
  const liveArea = safeW * safeH;

  const refs: { id: ComparisonFrame['id']; width: number; height: number; isLive: boolean }[] = [
    { id: 'uhd-4k', width: 3840, height: 2160, isLive: false },
    { id: 'qhd-1440p', width: 2560, height: 1440, isLive: false },
    { id: 'fhd-1080p', width: 1920, height: 1080, isLive: false },
    { id: 'live', width: safeW, height: safeH, isLive: true },
    { id: 'mobile', width: 390, height: 844, isLive: false },
  ];

  const maxRefW = Math.max(...refs.map((r) => r.width));
  const maxRefH = Math.max(...refs.map((r) => r.height));
  const usableW = Math.max(10, canvasWidth - padding * 2);
  const usableH = Math.max(10, canvasHeight - padding * 2);
  const scale = Math.min(usableW / maxRefW, usableH / maxRefH);

  return refs.map((ref) => {
    const scaledWidth = Math.max(4, ref.width * scale);
    const scaledHeight = Math.max(4, ref.height * scale);
    const scaledX = padding;
    const scaledY = canvasHeight - padding - scaledHeight;
    return {
      ...ref,
      scaledX,
      scaledY,
      scaledWidth,
      scaledHeight,
      areaRatioVsLive: (ref.width * ref.height) / liveArea,
    };
  });
}

function round(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function buildQaReport(
  snapshot: DisplaySnapshot,
  ppi: PpiMetrics | null,
  selectedPresetName: string | null = null,
  generatedAtIso = '2026-01-01T00:00:00.000Z',
): QaReportPayload {
  const viewportRatio = simplifyAspectRatio(snapshot.viewportWidth, snapshot.viewportHeight);
  const physical = calculateEstimatedPhysicalPixels(
    snapshot.screenWidth,
    snapshot.screenHeight,
    snapshot.dpr,
  );
  const breakpoints = classifyBreakpoints(snapshot.viewportWidth);

  return {
    generatedAt: generatedAtIso,
    viewport: {
      innerWidth: snapshot.viewportWidth,
      innerHeight: snapshot.viewportHeight,
      clientWidth: snapshot.clientWidth,
      clientHeight: snapshot.clientHeight,
      outerWidth: snapshot.outerWidth,
      outerHeight: snapshot.outerHeight,
      aspectRatio: viewportRatio.ratioLabel,
      nearestStandardRatio: viewportRatio.nearestStandard,
      orientation: viewportRatio.orientation,
    },
    screen: {
      cssWidth: snapshot.screenWidth,
      cssHeight: snapshot.screenHeight,
      estimatedPhysicalWidth: physical.width,
      estimatedPhysicalHeight: physical.height,
      dpr: round(snapshot.dpr, 2),
      colorDepth: snapshot.colorDepth,
      pixelDepth: snapshot.pixelDepth,
      gamut: snapshot.gamut,
    },
    breakpoints: {
      tailwind: breakpoints.tailwind,
      bootstrap: breakpoints.bootstrap,
    },
    capabilities: {
      pointer: snapshot.pointer,
      hover: snapshot.hover,
      touchPoints: snapshot.touchPoints,
    },
    preferences: {
      colorScheme: snapshot.colorScheme,
      reducedMotion: snapshot.reducedMotion,
      contrast: snapshot.contrast,
      forcedColors: snapshot.forcedColors,
    },
    ppiCalculator: ppi
      ? {
          presetName: selectedPresetName,
          widthPx: ppi.widthPx,
          heightPx: ppi.heightPx,
          diagonalIn: round(ppi.diagonalIn, 2),
          dpr: round(ppi.dpr, 2),
          truePpi: round(ppi.truePpi, 2),
          logicalPpi: round(ppi.logicalPpi, 2),
          dotPitchMm: round(ppi.dotPitchMm, 3),
          widthIn: round(ppi.widthIn, 2),
          heightIn: round(ppi.heightIn, 2),
          widthCm: round(ppi.widthCm, 2),
          heightCm: round(ppi.heightCm, 2),
          megapixels: round(ppi.megapixels, 2),
          retinaDistanceIn: round(ppi.retinaDistanceIn, 2),
          retinaDistanceCm: round(ppi.retinaDistanceCm, 2),
          optimalScale: ppi.optimalScale,
          densityClass: ppi.densityClass,
        }
      : null,
  };
}

export function formatQaReportText(report: QaReportPayload, labels: QaReportLabels): string {
  const lines = [
    labels.title,
    '='.repeat(Math.min(48, Math.max(12, labels.title.length))),
    `${labels.viewport}: ${report.viewport.innerWidth} × ${report.viewport.innerHeight} px`,
    `${labels.client}: ${report.viewport.clientWidth} × ${report.viewport.clientHeight} px`,
    `${labels.outer}: ${report.viewport.outerWidth} × ${report.viewport.outerHeight} px`,
    `${labels.aspectRatio}: ${report.viewport.aspectRatio} (~${report.viewport.nearestStandardRatio})`,
    `${labels.orientation}: ${report.viewport.orientation}`,
    `${labels.screenCss}: ${report.screen.cssWidth} × ${report.screen.cssHeight} px`,
    `${labels.physicalEst}: ${report.screen.estimatedPhysicalWidth} × ${report.screen.estimatedPhysicalHeight} px`,
    `${labels.dpr}: ${report.screen.dpr}×`,
    `${labels.colorGamut}: ${report.screen.gamut.toUpperCase()}`,
    `${labels.colorDepth}: ${report.screen.colorDepth}-bit`,
    `${labels.tailwind}: ${report.breakpoints.tailwind}`,
    `${labels.bootstrap}: ${report.breakpoints.bootstrap}`,
    `${labels.pointer}: ${report.capabilities.pointer}`,
    `${labels.hover}: ${report.capabilities.hover}`,
    `${labels.touchPoints}: ${report.capabilities.touchPoints}`,
    `${labels.colorScheme}: ${report.preferences.colorScheme}`,
    `${labels.reducedMotion}: ${report.preferences.reducedMotion}`,
    `${labels.contrast}: ${report.preferences.contrast}`,
    `${labels.forcedColors}: ${report.preferences.forcedColors}`,
  ];

  if (report.ppiCalculator) {
    const p = report.ppiCalculator;
    lines.push(
      '',
      labels.ppiSection,
      '-'.repeat(Math.min(36, Math.max(12, labels.ppiSection.length))),
    );
    if (p.presetName) lines.push(`${labels.preset}: ${p.presetName}`);
    lines.push(
      `${labels.resolution}: ${p.widthPx} × ${p.heightPx} px`,
      `${labels.diagonal}: ${p.diagonalIn}"`,
      `${labels.truePpi}: ${p.truePpi.toFixed(2)} PPI`,
      `${labels.logicalPpi}: ${p.logicalPpi.toFixed(2)} PPI (@${p.dpr}×)`,
      `${labels.dotPitch}: ${p.dotPitchMm.toFixed(3)} mm`,
      `${labels.physicalSize}: ${p.widthIn.toFixed(2)} × ${p.heightIn.toFixed(2)} in (${p.widthCm.toFixed(2)} × ${p.heightCm.toFixed(2)} cm)`,
      `${labels.megapixels}: ${p.megapixels.toFixed(2)} MP`,
      `${labels.retinaDistance}: ${p.retinaDistanceIn.toFixed(2)} in (${p.retinaDistanceCm.toFixed(2)} cm)`,
      `${labels.optimalScale}: ${p.optimalScale}× (${Math.round(p.optimalScale * 100)}%)`,
    );
  }

  return lines.join('\n');
}

export function formatTrimmed(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '0';
  return value.toFixed(maxDecimals).replace(/\.?0+$/, '');
}
