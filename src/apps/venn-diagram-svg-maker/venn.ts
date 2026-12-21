export type DiagramMode = '2set' | '3set';
export type LayoutMode = 'symmetric' | 'proportional';
export type ContentMode = 'notes' | 'counts';
export type ThemeMode = 'light' | 'dark';
export type FontPairing = 'sans' | 'serif' | 'mono';
export type LabelPlacement = 'inside' | 'outside';
export type RegionId = 'a' | 'b' | 'c' | 'ab' | 'ac' | 'bc' | 'abc';
export type PaletteId =
  | 'editorial-sage'
  | 'ocean-coral'
  | 'indigo-trio'
  | 'sunset-warm'
  | 'monochrome-print'
  | 'high-contrast';
export type PresetId =
  | 'ikigai-product'
  | 'design-engineering'
  | 'sql-joins'
  | 'user-overlap';
export type ExportScale = 2 | 3;

export const SVG_WIDTH = 800;
export const SVG_HEIGHT = 600;

export const BOUNDS = {
  titleMaxLen: 80,
  subtitleMaxLen: 120,
  setTitleMaxLen: 40,
  noteMaxLen: 260,
  maxLinesPerRegion: 5,
  maxLineChars: 26,
  countMin: 0,
  countMax: 1_000_000_000,
  opacityMin: 0.15,
  opacityMax: 0.85,
  opacityStep: 0.05,
  strokeMin: 0,
  strokeMax: 6,
  strokeStep: 0.5,
} as const;

export const DIAGRAM_MODES: readonly DiagramMode[] = ['2set', '3set'];
export const PALETTE_IDS: readonly PaletteId[] = [
  'editorial-sage',
  'ocean-coral',
  'indigo-trio',
  'sunset-warm',
  'monochrome-print',
  'high-contrast',
];
export const FONT_PAIRINGS: readonly FontPairing[] = ['sans', 'serif', 'mono'];
export const PRESET_IDS: readonly PresetId[] = [
  'ikigai-product',
  'design-engineering',
  'sql-joins',
  'user-overlap',
];

export interface PaletteSpec {
  id: PaletteId;
  sets: readonly [string, string, string];
  light: {
    bg: string;
    border: string;
    ink: string;
    muted: string;
    calloutBg: string;
    leader: string;
  };
  dark: {
    bg: string;
    border: string;
    ink: string;
    muted: string;
    calloutBg: string;
    leader: string;
  };
}

export const PALETTES: Record<PaletteId, PaletteSpec> = {
  'editorial-sage': {
    id: 'editorial-sage',
    sets: ['#5B8A72', '#C97B63', '#5C7A99'],
    light: {
      bg: '#FBFBF8',
      border: '#E2E4DC',
      ink: '#1F2A24',
      muted: '#5A665F',
      calloutBg: '#FFFFFF',
      leader: '#8B968F',
    },
    dark: {
      bg: '#161C19',
      border: '#2B3630',
      ink: '#EFF3F0',
      muted: '#A3B0A8',
      calloutBg: '#1F2823',
      leader: '#687A70',
    },
  },
  'ocean-coral': {
    id: 'ocean-coral',
    sets: ['#0E7C86', '#E06D53', '#D4A359'],
    light: {
      bg: '#F7FAFB',
      border: '#DCE6EA',
      ink: '#14252B',
      muted: '#536A73',
      calloutBg: '#FFFFFF',
      leader: '#8299A1',
    },
    dark: {
      bg: '#101B20',
      border: '#223640',
      ink: '#EAF3F6',
      muted: '#9AB2BC',
      calloutBg: '#17272E',
      leader: '#5F7E8A',
    },
  },
  'indigo-trio': {
    id: 'indigo-trio',
    sets: ['#4F46E5', '#9333EA', '#0891B2'],
    light: {
      bg: '#F8F9FC',
      border: '#E0E3EE',
      ink: '#181A2E',
      muted: '#585E7A',
      calloutBg: '#FFFFFF',
      leader: '#8A90AA',
    },
    dark: {
      bg: '#111322',
      border: '#272B47',
      ink: '#EEF0FB',
      muted: '#A4A9C6',
      calloutBg: '#1A1D33',
      leader: '#676E96',
    },
  },
  'sunset-warm': {
    id: 'sunset-warm',
    sets: ['#D97706', '#E11D48', '#7E22CE'],
    light: {
      bg: '#FFFBF7',
      border: '#EFE2D6',
      ink: '#291D1A',
      muted: '#6E5A52',
      calloutBg: '#FFFFFF',
      leader: '#A28B82',
    },
    dark: {
      bg: '#1C1414',
      border: '#382828',
      ink: '#FAF0EC',
      muted: '#C2A8A0',
      calloutBg: '#271C1C',
      leader: '#856B65',
    },
  },
  'monochrome-print': {
    id: 'monochrome-print',
    sets: ['#334155', '#64748B', '#94A3B8'],
    light: {
      bg: '#FFFFFF',
      border: '#CBD5E1',
      ink: '#0F172A',
      muted: '#475569',
      calloutBg: '#F8FAFC',
      leader: '#64748B',
    },
    dark: {
      bg: '#0F172A',
      border: '#334155',
      ink: '#F8FAFC',
      muted: '#94A3B8',
      calloutBg: '#1E293B',
      leader: '#64748B',
    },
  },
  'high-contrast': {
    id: 'high-contrast',
    sets: ['#0052CC', '#FF5722', '#00875A'],
    light: {
      bg: '#FFFFFF',
      border: '#1E293B',
      ink: '#0B1220',
      muted: '#334155',
      calloutBg: '#FFFFFF',
      leader: '#475569',
    },
    dark: {
      bg: '#0A0D12',
      border: '#475569',
      ink: '#FFFFFF',
      muted: '#CBD5E1',
      calloutBg: '#161B22',
      leader: '#94A3B8',
    },
  },
};

export const FONT_STACKS: Record<FontPairing, { heading: string; body: string }> = {
  sans: {
    heading: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    body: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  },
  serif: {
    heading: "Georgia, 'Times New Roman', Times, serif",
    body: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  },
  mono: {
    heading: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace",
    body: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace",
  },
};

export interface VennConfig {
  mode: DiagramMode;
  layoutMode: LayoutMode;
  contentMode: ContentMode;
  title: string;
  subtitle: string;
  setTitles: {
    a: string;
    b: string;
    c: string;
  };
  notes: Record<RegionId, string>;
  counts: Record<RegionId, number>;
  palette: PaletteId;
  theme: ThemeMode;
  opacity: number;
  strokeWidth: number;
  fontPairing: FontPairing;
  labelPlacement: LabelPlacement;
  showPercent: boolean;
}

export interface CircleGeom {
  id: 'a' | 'b' | 'c';
  cx: number;
  cy: number;
  r: number;
  color: string;
  labelX: number;
  labelY: number;
  labelAnchor: 'start' | 'middle' | 'end';
  title: string;
}

export interface RegionLayout {
  id: RegionId;
  x: number;
  y: number;
  maxWidth: number;
  align: 'start' | 'middle' | 'end';
  lines: string[];
  badge?: string;
  anchorX: number;
  anchorY: number;
  calloutX: number;
  calloutY: number;
  calloutAlign: 'start' | 'middle' | 'end';
  isTight: boolean;
}

export interface VennScene {
  width: number;
  height: number;
  theme: PaletteSpec['light'];
  fonts: { heading: string; body: string };
  title: string;
  subtitle: string;
  titleY: number;
  subtitleY: number;
  circles: CircleGeom[];
  regions: RegionLayout[];
  opacity: number;
  strokeWidth: number;
  labelPlacement: LabelPlacement;
  isProportionalActive: boolean;
  isZeroData: boolean;
  isDegenerate: boolean;
  proportionalError: number;
}

export interface SetMetrics {
  mode: DiagramMode;
  countAOnly: number;
  countBOnly: number;
  countCOnly: number;
  countAB: number;
  countAC: number;
  countBC: number;
  countABC: number;
  sizeA: number;
  sizeB: number;
  sizeC: number;
  union: number;
  exclusiveTotal: number;
  sharedTotal: number;
  exclusiveRatio: number;
  sharedRatio: number;
  jaccardAB: number;
  jaccardAC: number;
  jaccardBC: number;
  jaccardAll: number;
  overlapCoeffAB: number;
  proportionalError: number;
}

export interface ValidationIssue {
  field: 'title' | 'subtitle' | 'setTitle' | 'count' | 'opacity' | 'strokeWidth';
  target?: string;
  code: 'tooLong' | 'outOfRange' | 'invalidNumber';
}

export interface PresetSeed {
  id: PresetId;
  mode: DiagramMode;
  layoutMode: LayoutMode;
  contentMode: ContentMode;
  palette: PaletteId;
  theme: ThemeMode;
  fontPairing: FontPairing;
  labelPlacement: LabelPlacement;
  opacity: number;
  strokeWidth: number;
  showPercent: boolean;
  counts: Record<RegionId, number>;
}

export const PRESET_SEEDS: Record<PresetId, PresetSeed> = {
  'ikigai-product': {
    id: 'ikigai-product',
    mode: '3set',
    layoutMode: 'symmetric',
    contentMode: 'notes',
    palette: 'editorial-sage',
    theme: 'light',
    fontPairing: 'serif',
    labelPlacement: 'inside',
    opacity: 0.36,
    strokeWidth: 2,
    showPercent: true,
    counts: { a: 18, b: 14, c: 16, ab: 10, ac: 12, bc: 8, abc: 6 },
  },
  'design-engineering': {
    id: 'design-engineering',
    mode: '2set',
    layoutMode: 'symmetric',
    contentMode: 'notes',
    palette: 'ocean-coral',
    theme: 'light',
    fontPairing: 'sans',
    labelPlacement: 'inside',
    opacity: 0.38,
    strokeWidth: 2,
    showPercent: true,
    counts: { a: 24, b: 28, c: 0, ab: 16, ac: 0, bc: 0, abc: 0 },
  },
  'sql-joins': {
    id: 'sql-joins',
    mode: '2set',
    layoutMode: 'symmetric',
    contentMode: 'notes',
    palette: 'indigo-trio',
    theme: 'dark',
    fontPairing: 'mono',
    labelPlacement: 'inside',
    opacity: 0.42,
    strokeWidth: 2.5,
    showPercent: false,
    counts: { a: 350, b: 210, c: 0, ab: 640, ac: 0, bc: 0, abc: 0 },
  },
  'user-overlap': {
    id: 'user-overlap',
    mode: '2set',
    layoutMode: 'proportional',
    contentMode: 'counts',
    palette: 'sunset-warm',
    theme: 'light',
    fontPairing: 'sans',
    labelPlacement: 'inside',
    opacity: 0.38,
    strokeWidth: 2,
    showPercent: true,
    counts: { a: 420, b: 300, c: 0, ab: 180, ac: 0, bc: 0, abc: 0 },
  },
};

export interface PresetCopy {
  title: string;
  subtitle: string;
  setTitles: { a: string; b: string; c: string };
  notes: Record<RegionId, string>;
}

export function applyPreset(seed: PresetSeed, copy: PresetCopy): VennConfig {
  return {
    mode: seed.mode,
    layoutMode: seed.layoutMode,
    contentMode: seed.contentMode,
    title: copy.title,
    subtitle: copy.subtitle,
    setTitles: { ...copy.setTitles },
    notes: { ...copy.notes },
    counts: { ...seed.counts },
    palette: seed.palette,
    theme: seed.theme,
    opacity: seed.opacity,
    strokeWidth: seed.strokeWidth,
    fontPairing: seed.fontPairing,
    labelPlacement: seed.labelPlacement,
    showPercent: seed.showPercent,
  };
}

export function activeRegionIds(mode: DiagramMode): readonly RegionId[] {
  return mode === '2set' ? ['a', 'b', 'ab'] : ['a', 'b', 'c', 'ab', 'ac', 'bc', 'abc'];
}

export function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function sanitizeCount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(clamp(value, BOUNDS.countMin, BOUNDS.countMax));
}

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function formatCompactNumber(value: number): string {
  const n = sanitizeCount(value);
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return n.toLocaleString('en-US');
}

/**
 * Exact area of intersection between two circles of radii r1, r2 separated by center distance d.
 */
export function circleIntersectionArea(r1: number, r2: number, d: number): number {
  if (r1 <= 0 || r2 <= 0) return 0;
  if (d >= r1 + r2) return 0;
  if (d <= Math.abs(r1 - r2)) {
    const rMin = Math.min(r1, r2);
    return Math.PI * rMin * rMin;
  }
  const cosA = clamp((d * d + r1 * r1 - r2 * r2) / (2 * d * r1), -1, 1);
  const cosB = clamp((d * d + r2 * r2 - r1 * r1) / (2 * d * r2), -1, 1);
  const part1 = r1 * r1 * Math.acos(cosA);
  const part2 = r2 * r2 * Math.acos(cosB);
  const radicand = Math.max(
    0,
    (-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2),
  );
  return Math.max(0, part1 + part2 - 0.5 * Math.sqrt(radicand));
}

/**
 * Solves center distance d such that circleIntersectionArea(r1, r2, d) === targetOverlap
 * using deterministic binary search over [|r1 - r2|, r1 + r2].
 */
export function solveCircleDistance(r1: number, r2: number, targetOverlap: number): number {
  if (r1 <= 0 || r2 <= 0) return r1 + r2;
  const maxArea = Math.PI * Math.min(r1, r2) ** 2;
  if (targetOverlap <= 0) return r1 + r2;
  if (targetOverlap >= maxArea) return Math.abs(r1 - r2);

  let lo = Math.abs(r1 - r2);
  let hi = r1 + r2;
  for (let i = 0; i < 64; i++) {
    const mid = (lo + hi) / 2;
    const area = circleIntersectionArea(r1, r2, mid);
    if (area > targetOverlap) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) / 2;
}

export function validateConfig(config: VennConfig): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (config.title.length > BOUNDS.titleMaxLen) {
    issues.push({ field: 'title', code: 'tooLong' });
  }
  if (config.subtitle.length > BOUNDS.subtitleMaxLen) {
    issues.push({ field: 'subtitle', code: 'tooLong' });
  }
  const setKeys: readonly ('a' | 'b' | 'c')[] = config.mode === '2set' ? ['a', 'b'] : ['a', 'b', 'c'];
  for (const key of setKeys) {
    if (config.setTitles[key].length > BOUNDS.setTitleMaxLen) {
      issues.push({ field: 'setTitle', target: key, code: 'tooLong' });
    }
  }
  for (const key of activeRegionIds(config.mode)) {
    const val = config.counts[key];
    if (!Number.isFinite(val)) {
      issues.push({ field: 'count', target: key, code: 'invalidNumber' });
    } else if (val < BOUNDS.countMin || val > BOUNDS.countMax) {
      issues.push({ field: 'count', target: key, code: 'outOfRange' });
    }
  }
  if (
    !Number.isFinite(config.opacity) ||
    config.opacity < BOUNDS.opacityMin ||
    config.opacity > BOUNDS.opacityMax
  ) {
    issues.push({ field: 'opacity', code: 'outOfRange' });
  }
  if (
    !Number.isFinite(config.strokeWidth) ||
    config.strokeWidth < BOUNDS.strokeMin ||
    config.strokeWidth > BOUNDS.strokeMax
  ) {
    issues.push({ field: 'strokeWidth', code: 'outOfRange' });
  }
  return issues;
}

export interface Proportional2SetResult {
  ax: number;
  ay: number;
  ar: number;
  bx: number;
  by: number;
  br: number;
  distance: number;
  isZeroData: boolean;
  isDegenerate: boolean;
  isDisjoint: boolean;
  isNested: boolean;
  proportionalError: number;
}

export function computeProportional2SetCircles(
  countAOnly: number,
  countBOnly: number,
  countAB: number,
  box: { cx: number; cy: number; maxWidth: number; maxHeight: number },
): Proportional2SetResult {
  const aOnly = sanitizeCount(countAOnly);
  const bOnly = sanitizeCount(countBOnly);
  const ab = sanitizeCount(countAB);
  const totalA = aOnly + ab;
  const totalB = bOnly + ab;
  const union = aOnly + bOnly + ab;

  if (union === 0) {
    const r = Math.min(box.maxHeight / 2, box.maxWidth / 3.4);
    const d = r * 1.05;
    return {
      ax: box.cx - d / 2,
      ay: box.cy,
      ar: r,
      bx: box.cx + d / 2,
      by: box.cy,
      br: r,
      distance: d,
      isZeroData: true,
      isDegenerate: false,
      isDisjoint: false,
      isNested: false,
      proportionalError: 0,
    };
  }

  // Handle single empty circle cleanly
  if (totalA === 0 || totalB === 0) {
    const r = Math.min(box.maxHeight / 2, box.maxWidth / 2);
    return {
      ax: totalA > 0 ? box.cx : box.cx - r * 0.5,
      ay: box.cy,
      ar: totalA > 0 ? r : 0,
      bx: totalB > 0 ? box.cx : box.cx + r * 0.5,
      by: box.cy,
      br: totalB > 0 ? r : 0,
      distance: 0,
      isZeroData: false,
      isDegenerate: true,
      isDisjoint: false,
      isNested: false,
      proportionalError: 0,
    };
  }

  const rA0 = Math.sqrt(totalA / Math.PI);
  const rB0 = Math.sqrt(totalB / Math.PI);
  const isDisjoint = ab === 0;
  const isNested = aOnly === 0 || bOnly === 0;

  // Give disjoint circles a clean visual separation in unit space
  const d0 = isDisjoint
    ? rA0 + rB0 + 0.16 * Math.max(rA0, rB0)
    : solveCircleDistance(rA0, rB0, ab);

  const minX0 = Math.min(-rA0, d0 - rB0);
  const maxX0 = Math.max(rA0, d0 + rB0);
  const rawW = maxX0 - minX0;
  const rawH = 2 * Math.max(rA0, rB0);

  const scale = Math.min(box.maxWidth / rawW, box.maxHeight / rawH);
  const ar = rA0 * scale;
  const br = rB0 * scale;
  const distance = d0 * scale;

  const rawMidX = (minX0 + maxX0) / 2;
  const ax = box.cx - rawMidX * scale;
  const bx = ax + distance;

  const actualOverlap = isDisjoint ? 0 : circleIntersectionArea(ar, br, distance);
  const unionArea = Math.PI * ar * ar + Math.PI * br * br - actualOverlap;
  const actualRatioA = unionArea > 0 ? (Math.PI * ar * ar) / unionArea : 0;
  const actualRatioB = unionArea > 0 ? (Math.PI * br * br) / unionArea : 0;
  const actualRatioAB = unionArea > 0 ? actualOverlap / unionArea : 0;

  const errA = Math.abs(actualRatioA - totalA / union);
  const errB = Math.abs(actualRatioB - totalB / union);
  const errAB = Math.abs(actualRatioAB - ab / union);
  const proportionalError = Math.max(errA, errB, errAB);

  return {
    ax,
    ay: box.cy,
    ar,
    bx,
    by: box.cy,
    br,
    distance,
    isZeroData: false,
    isDegenerate: false,
    isDisjoint,
    isNested,
    proportionalError,
  };
}

export function computeSetMetrics(config: VennConfig): SetMetrics {
  const is3 = config.mode === '3set';
  const countAOnly = sanitizeCount(config.counts.a);
  const countBOnly = sanitizeCount(config.counts.b);
  const countCOnly = is3 ? sanitizeCount(config.counts.c) : 0;
  const countAB = sanitizeCount(config.counts.ab);
  const countAC = is3 ? sanitizeCount(config.counts.ac) : 0;
  const countBC = is3 ? sanitizeCount(config.counts.bc) : 0;
  const countABC = is3 ? sanitizeCount(config.counts.abc) : 0;

  const sizeA = countAOnly + countAB + countAC + countABC;
  const sizeB = countBOnly + countAB + countBC + countABC;
  const sizeC = is3 ? countCOnly + countAC + countBC + countABC : 0;
  const union = countAOnly + countBOnly + countCOnly + countAB + countAC + countBC + countABC;
  const exclusiveTotal = countAOnly + countBOnly + countCOnly;
  const sharedTotal = union - exclusiveTotal;

  const abIntersection = countAB + countABC;
  const abUnion = sizeA + sizeB - abIntersection;
  const acIntersection = countAC + countABC;
  const acUnion = sizeA + sizeC - acIntersection;
  const bcIntersection = countBC + countABC;
  const bcUnion = sizeB + sizeC - bcIntersection;

  const minAB = Math.min(sizeA, sizeB);
  const proportionalError =
    config.mode === '2set' && config.layoutMode === 'proportional'
      ? computeProportional2SetCircles(countAOnly, countBOnly, countAB, {
          cx: SVG_WIDTH / 2,
          cy: 340,
          maxWidth: 620,
          maxHeight: 330,
        }).proportionalError
      : 0;

  return {
    mode: config.mode,
    countAOnly,
    countBOnly,
    countCOnly,
    countAB,
    countAC,
    countBC,
    countABC,
    sizeA,
    sizeB,
    sizeC,
    union,
    exclusiveTotal,
    sharedTotal,
    exclusiveRatio: union > 0 ? exclusiveTotal / union : 0,
    sharedRatio: union > 0 ? sharedTotal / union : 0,
    jaccardAB: abUnion > 0 ? abIntersection / abUnion : 0,
    jaccardAC: is3 && acUnion > 0 ? acIntersection / acUnion : 0,
    jaccardBC: is3 && bcUnion > 0 ? bcIntersection / bcUnion : 0,
    jaccardAll: union > 0 ? (is3 ? countABC : countAB) / union : 0,
    overlapCoeffAB: minAB > 0 ? abIntersection / minAB : 0,
    proportionalError,
  };
}

function splitNoteLines(raw: string, maxLines: number, maxChars: number): string[] {
  const cleaned = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (cleaned.length === 0) return [];
  return cleaned.slice(0, maxLines).map((line) => {
    if (line.length <= maxChars) return line;
    return `${line.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
  });
}

function formatRegionValue(
  count: number,
  union: number,
  showPercent: boolean,
): string[] {
  const num = formatCompactNumber(count);
  if (!showPercent || union <= 0) return [num];
  const pct = Math.round((sanitizeCount(count) / union) * 100);
  return [num, `${pct}%`];
}

function regionLinesFor(
  id: RegionId,
  config: VennConfig,
  metrics: SetMetrics,
  maxLines: number,
  maxChars: number,
): string[] {
  if (config.contentMode === 'counts') {
    return formatRegionValue(config.counts[id], metrics.union, config.showPercent);
  }
  return splitNoteLines(config.notes[id], maxLines, maxChars);
}

/**
 * Returns the exact anchor position inside A∩B \ C for a symmetric equilateral 3-set Venn diagram.
 * Centers the anchor halfway between C's outer boundary and the A∩B outer intersection tip.
 */
function symmetricPairAnchor(
  cx: number,
  cy: number,
  triR: number,
  r: number,
  angleFromCenterRad: number,
): { x: number; y: number } {
  const halfSide = (Math.sqrt(3) / 2) * triR;
  const distMidFromOpp = 1.5 * triR;
  const outerSpan = Math.sqrt(Math.max(0, r * r - halfSide * halfSide));
  const oppX = cx - triR * Math.cos(angleFromCenterRad);
  const oppY = cy - triR * Math.sin(angleFromCenterRad);
  const dMin = r;
  const dMax = distMidFromOpp + outerSpan;
  const dMid = (dMin + dMax) / 2;
  return {
    x: oppX + dMid * Math.cos(angleFromCenterRad),
    y: oppY + dMid * Math.sin(angleFromCenterRad),
  };
}

/**
 * Returns the exact anchor position inside A \ (B∪C) for a symmetric equilateral 3-set Venn diagram.
 */
function symmetricExclusiveAnchor(
  cx: number,
  cy: number,
  triR: number,
  r: number,
  angleRad: number,
): { x: number; y: number } {
  const cX = cx + triR * Math.cos(angleRad);
  const cY = cy + triR * Math.sin(angleRad);
  const dOuter = triR + r;
  // Approximate inner boundary of the other two circles along the symmetry axis
  const halfSide = (Math.sqrt(3) / 2) * triR;
  const dInner = Math.sqrt(Math.max(0, r * r - halfSide * halfSide)) - 0.5 * triR;
  const distFromCenter = (Math.max(0, dInner) + dOuter) / 2;
  // Keep comfortably inside own circle
  const clampedDist = Math.min(distFromCenter, triR + r * 0.52);
  void cX;
  void cY;
  return {
    x: cx + clampedDist * Math.cos(angleRad),
    y: cy + clampedDist * Math.sin(angleRad),
  };
}

export function computeVennScene(config: VennConfig): VennScene {
  const palette = PALETTES[config.palette] ?? PALETTES['editorial-sage'];
  const theme = config.theme === 'dark' ? palette.dark : palette.light;
  const fonts = FONT_STACKS[config.fontPairing] ?? FONT_STACKS.sans;
  const metrics = computeSetMetrics(config);

  const hasTitle = config.title.trim().length > 0;
  const hasSubtitle = config.subtitle.trim().length > 0;
  const titleY = hasTitle ? 44 : 0;
  const subtitleY = hasTitle ? 70 : hasSubtitle ? 44 : 0;
  const headerBottom = hasTitle && hasSubtitle ? 88 : hasTitle || hasSubtitle ? 64 : 24;

  const usableTop = headerBottom + (config.labelPlacement === 'outside' ? 28 : 34);
  const usableBottom = SVG_HEIGHT - (config.labelPlacement === 'outside' ? 32 : 28);
  const cy = (usableTop + usableBottom) / 2;
  const availH = usableBottom - usableTop;
  const isProportionalActive = config.mode === '2set' && config.layoutMode === 'proportional';

  const opacity = clamp(config.opacity, BOUNDS.opacityMin, BOUNDS.opacityMax);
  const strokeWidth = clamp(config.strokeWidth, BOUNDS.strokeMin, BOUNDS.strokeMax);

  if (config.mode === '2set') {
    const inside2SetW = config.labelPlacement === 'outside' ? 420 : 600;
    const inside2SetH = Math.min(availH - 26, config.labelPlacement === 'outside' ? 290 : 340);

    let ax = SVG_WIDTH / 2 - 96;
    let ay = cy;
    let ar = 158;
    let bx = SVG_WIDTH / 2 + 96;
    let by = cy;
    let br = 158;
    let isZeroData = false;
    let isDegenerate = false;
    let proportionalError = 0;

    if (isProportionalActive) {
      const prop = computeProportional2SetCircles(
        metrics.countAOnly,
        metrics.countBOnly,
        metrics.countAB,
        {
          cx: SVG_WIDTH / 2,
          cy,
          maxWidth: inside2SetW,
          maxHeight: inside2SetH,
        },
      );
      ax = prop.ax;
      ay = prop.ay;
      ar = prop.ar;
      bx = prop.bx;
      by = prop.by;
      br = prop.br;
      isZeroData = prop.isZeroData;
      isDegenerate = prop.isDegenerate;
      proportionalError = prop.proportionalError;
    } else {
      ar = Math.min(162, inside2SetH / 2);
      br = ar;
      const d = ar * 1.16;
      ax = SVG_WIDTH / 2 - d / 2;
      bx = SVG_WIDTH / 2 + d / 2;
    }

    const circles: CircleGeom[] = [
      {
        id: 'a',
        cx: ax,
        cy: ay,
        r: ar,
        color: palette.sets[0],
        labelX: ax,
        labelY: ay - Math.max(ar, 26) - 14,
        labelAnchor: 'middle',
        title: config.setTitles.a.trim(),
      },
      {
        id: 'b',
        cx: bx,
        cy: by,
        r: br,
        color: palette.sets[1],
        labelX: bx,
        labelY: by - Math.max(br, 26) - 14,
        labelAnchor: 'middle',
        title: config.setTitles.b.trim(),
      },
    ];

    // If circles are close horizontally (nested/nearly equal centers), nudge set titles to opposite sides
    if (Math.abs(bx - ax) < 88) {
      circles[0].labelX = ax - ar * 0.35;
      circles[0].labelAnchor = 'end';
      circles[1].labelX = bx + br * 0.35;
      circles[1].labelAnchor = 'start';
    }

    // Exact horizontal spans for each 2-set region
    const leftEdgeA = ax - ar;
    const rightEdgeA = ax + ar;
    const leftEdgeB = bx - br;
    const rightEdgeB = bx + br;

    const aOnlyRight = br > 0 ? Math.min(rightEdgeA, leftEdgeB) : rightEdgeA;
    const aOnlyWidth = Math.max(0, aOnlyRight - leftEdgeA);
    const aOnlyX = aOnlyWidth > 18 ? (leftEdgeA + aOnlyRight) / 2 : ax - ar * 0.6;

    const bOnlyLeft = ar > 0 ? Math.max(leftEdgeB, rightEdgeA) : leftEdgeB;
    const bOnlyWidth = Math.max(0, rightEdgeB - bOnlyLeft);
    const bOnlyX = bOnlyWidth > 18 ? (bOnlyLeft + rightEdgeB) / 2 : bx + br * 0.6;

    const abLeft = Math.max(leftEdgeA, leftEdgeB);
    const abRight = Math.min(rightEdgeA, rightEdgeB);
    const abWidth = Math.max(0, abRight - abLeft);
    const abX = abWidth > 0 ? (abLeft + abRight) / 2 : (ax + bx) / 2;

    // Handle nested case where one circle sits completely inside the other
    let aPosX = aOnlyX;
    let bPosX = bOnlyX;
    let aIsTight = aOnlyWidth < 46;
    let bIsTight = bOnlyWidth < 46;
    const abIsTight = abWidth < 42;

    if (abWidth > 0 && br > 0 && ar > 0 && Math.abs(bx - ax) <= Math.abs(ar - br) + 1) {
      if (ar >= br) {
        // B is inside A
        aPosX = ax - (ar + br) * 0.42;
        if (aPosX < leftEdgeA + 28) aPosX = ax;
        bPosX = bx;
        aIsTight = ar - br < 34;
        bIsTight = br < 30;
      } else {
        // A is inside B
        bPosX = bx + (br + ar) * 0.42;
        if (bPosX > rightEdgeB - 28) bPosX = bx;
        aPosX = ax;
        bIsTight = br - ar < 34;
        aIsTight = ar < 30;
      }
    }

    const regionDefs: {
      id: RegionId;
      x: number;
      y: number;
      maxWidth: number;
      calloutX: number;
      calloutY: number;
      calloutAlign: 'start' | 'middle' | 'end';
      isTight: boolean;
    }[] = [
      {
        id: 'a',
        x: aPosX,
        y: ay,
        maxWidth: Math.max(70, Math.min(180, aOnlyWidth > 18 ? aOnlyWidth - 12 : ar)),
        calloutX: 36,
        calloutY: cy - 10,
        calloutAlign: 'start',
        isTight: aIsTight,
      },
      {
        id: 'ab',
        x: abX,
        y: ay,
        maxWidth: Math.max(60, Math.min(160, abWidth > 0 ? abWidth - 10 : 80)),
        calloutX: SVG_WIDTH / 2,
        calloutY: Math.min(SVG_HEIGHT - 36, ay + Math.max(ar, br) + 46),
        calloutAlign: 'middle',
        isTight: abIsTight,
      },
      {
        id: 'b',
        x: bPosX,
        y: by,
        maxWidth: Math.max(70, Math.min(180, bOnlyWidth > 18 ? bOnlyWidth - 12 : br)),
        calloutX: SVG_WIDTH - 36,
        calloutY: cy - 10,
        calloutAlign: 'end',
        isTight: bIsTight,
      },
    ];

    const regions: RegionLayout[] = regionDefs.map((def) => {
      const lines = regionLinesFor(
        def.id,
        config,
        metrics,
        config.labelPlacement === 'outside' ? 4 : BOUNDS.maxLinesPerRegion,
        config.labelPlacement === 'outside' ? 22 : def.id === 'ab' ? 18 : 22,
      );
      return {
        id: def.id,
        x: def.x,
        y: def.y,
        maxWidth: def.maxWidth,
        align: 'middle',
        lines,
        anchorX: def.x,
        anchorY: def.y,
        calloutX: def.calloutX,
        calloutY: def.calloutY,
        calloutAlign: def.calloutAlign,
        isTight: def.isTight,
      };
    });

    return {
      width: SVG_WIDTH,
      height: SVG_HEIGHT,
      theme,
      fonts,
      title: config.title.trim(),
      subtitle: config.subtitle.trim(),
      titleY,
      subtitleY,
      circles,
      regions,
      opacity,
      strokeWidth,
      labelPlacement: config.labelPlacement,
      isProportionalActive,
      isZeroData,
      isDegenerate,
      proportionalError,
    };
  }

  // Symmetric 3-set equilateral Venn diagram
  const centerX = SVG_WIDTH / 2;
  const radius = config.labelPlacement === 'outside' ? 114 : 132;
  const triR = radius * 0.63;
  // Vertical offset to balance triangle visually around cy (triangle extends r+triR up, r+triR/2 down)
  const centerY = cy + triR * 0.22;

  const angleA = -Math.PI / 2;
  const angleB = (5 * Math.PI) / 6;
  const angleC = Math.PI / 6;

  const ax = centerX + triR * Math.cos(angleA);
  const ay = centerY + triR * Math.sin(angleA);
  const bx = centerX + triR * Math.cos(angleB);
  const by = centerY + triR * Math.sin(angleB);
  const cx3 = centerX + triR * Math.cos(angleC);
  const cy3 = centerY + triR * Math.sin(angleC);

  const circles: CircleGeom[] = [
    {
      id: 'a',
      cx: ax,
      cy: ay,
      r: radius,
      color: palette.sets[0],
      labelX: ax,
      labelY: ay - radius - 14,
      labelAnchor: 'middle',
      title: config.setTitles.a.trim(),
    },
    {
      id: 'b',
      cx: bx,
      cy: by,
      r: radius,
      color: palette.sets[1],
      labelX: bx - radius * 0.72,
      labelY: by + radius * 0.76,
      labelAnchor: 'end',
      title: config.setTitles.b.trim(),
    },
    {
      id: 'c',
      cx: cx3,
      cy: cy3,
      r: radius,
      color: palette.sets[2],
      labelX: cx3 + radius * 0.72,
      labelY: cy3 + radius * 0.76,
      labelAnchor: 'start',
      title: config.setTitles.c.trim(),
    },
  ];

  const exA = symmetricExclusiveAnchor(centerX, centerY, triR, radius, angleA);
  const exB = symmetricExclusiveAnchor(centerX, centerY, triR, radius, angleB);
  const exC = symmetricExclusiveAnchor(centerX, centerY, triR, radius, angleC);

  // Pairwise anchors lie along opposite rays of C, B, A
  const pairAB = symmetricPairAnchor(centerX, centerY, triR, radius, angleC + Math.PI);
  const pairAC = symmetricPairAnchor(centerX, centerY, triR, radius, angleB + Math.PI);
  const pairBC = symmetricPairAnchor(centerX, centerY, triR, radius, angleA + Math.PI);

  const threeSetDefs: {
    id: RegionId;
    x: number;
    y: number;
    maxWidth: number;
    calloutX: number;
    calloutY: number;
    calloutAlign: 'start' | 'middle' | 'end';
    maxLines: number;
    maxChars: number;
  }[] = [
    {
      id: 'a',
      x: exA.x,
      y: exA.y,
      maxWidth: 130,
      calloutX: 34,
      calloutY: usableTop + 34,
      calloutAlign: 'start',
      maxLines: 3,
      maxChars: 20,
    },
    {
      id: 'b',
      x: exB.x - 4,
      y: exB.y + 4,
      maxWidth: 120,
      calloutX: 34,
      calloutY: usableBottom - 44,
      calloutAlign: 'start',
      maxLines: 3,
      maxChars: 20,
    },
    {
      id: 'c',
      x: exC.x + 4,
      y: exC.y + 4,
      maxWidth: 120,
      calloutX: SVG_WIDTH - 34,
      calloutY: usableBottom - 44,
      calloutAlign: 'end',
      maxLines: 3,
      maxChars: 20,
    },
    {
      id: 'ab',
      x: pairAB.x,
      y: pairAB.y,
      maxWidth: 96,
      calloutX: 34,
      calloutY: centerY - 26,
      calloutAlign: 'start',
      maxLines: 2,
      maxChars: 17,
    },
    {
      id: 'ac',
      x: pairAC.x,
      y: pairAC.y,
      maxWidth: 96,
      calloutX: SVG_WIDTH - 34,
      calloutY: usableTop + 34,
      calloutAlign: 'end',
      maxLines: 2,
      maxChars: 17,
    },
    {
      id: 'bc',
      x: pairBC.x,
      y: pairBC.y,
      maxWidth: 96,
      calloutX: SVG_WIDTH / 2,
      calloutY: SVG_HEIGHT - 28,
      calloutAlign: 'middle',
      maxLines: 2,
      maxChars: 17,
    },
    {
      id: 'abc',
      x: centerX,
      y: centerY,
      maxWidth: 88,
      calloutX: SVG_WIDTH - 34,
      calloutY: centerY - 26,
      calloutAlign: 'end',
      maxLines: 3,
      maxChars: 16,
    },
  ];

  const regions: RegionLayout[] = threeSetDefs.map((def) => ({
    id: def.id,
    x: def.x,
    y: def.y,
    maxWidth: def.maxWidth,
    align: 'middle',
    lines: regionLinesFor(
      def.id,
      config,
      metrics,
      config.labelPlacement === 'outside' ? 3 : def.maxLines,
      config.labelPlacement === 'outside' ? 21 : def.maxChars,
    ),
    anchorX: def.x,
    anchorY: def.y,
    calloutX: def.calloutX,
    calloutY: def.calloutY,
    calloutAlign: def.calloutAlign,
    isTight: false,
  }));

  return {
    width: SVG_WIDTH,
    height: SVG_HEIGHT,
    theme,
    fonts,
    title: config.title.trim(),
    subtitle: config.subtitle.trim(),
    titleY,
    subtitleY,
    circles,
    regions,
    opacity,
    strokeWidth,
    labelPlacement: config.labelPlacement,
    isProportionalActive: false,
    isZeroData: false,
    isDegenerate: false,
    proportionalError: 0,
  };
}

export function buildVennSvg(
  config: VennConfig,
  options?: { ariaLabel?: string },
): string {
  const scene = computeVennScene(config);
  const ariaLabel = options?.ariaLabel || scene.title || 'Venn diagram';
  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${scene.width} ${scene.height}" width="${scene.width}" height="${scene.height}" role="img" aria-label="${escapeXml(ariaLabel)}">`,
  );

  // Clean background frame
  parts.push(
    `  <rect x="0" y="0" width="${scene.width}" height="${scene.height}" rx="18" fill="${scene.theme.bg}" />`,
  );
  parts.push(
    `  <rect x="1" y="1" width="${scene.width - 2}" height="${scene.height - 2}" rx="17" fill="none" stroke="${scene.theme.border}" stroke-width="1.5" />`,
  );

  // Header
  if (scene.title) {
    parts.push(
      `  <text x="${scene.width / 2}" y="${scene.titleY}" text-anchor="middle" fill="${scene.theme.ink}" font-family="${escapeXml(scene.fonts.heading)}" font-size="26" font-weight="700" letter-spacing="-0.02em">${escapeXml(scene.title)}</text>`,
    );
  }
  if (scene.subtitle) {
    parts.push(
      `  <text x="${scene.width / 2}" y="${scene.subtitleY}" text-anchor="middle" fill="${scene.theme.muted}" font-family="${escapeXml(scene.fonts.body)}" font-size="14" font-weight="400">${escapeXml(scene.subtitle)}</text>`,
    );
  }

  // Circle fills
  for (const c of scene.circles) {
    if (c.r <= 0) continue;
    parts.push(
      `  <circle cx="${c.cx.toFixed(2)}" cy="${c.cy.toFixed(2)}" r="${c.r.toFixed(2)}" fill="${c.color}" fill-opacity="${scene.opacity.toFixed(2)}" />`,
    );
  }

  // Crisp circle strokes layered on top for editorial precision
  if (scene.strokeWidth > 0) {
    for (const c of scene.circles) {
      if (c.r <= 0) continue;
      parts.push(
        `  <circle cx="${c.cx.toFixed(2)}" cy="${c.cy.toFixed(2)}" r="${c.r.toFixed(2)}" fill="none" stroke="${c.color}" stroke-width="${scene.strokeWidth.toFixed(2)}" stroke-opacity="0.9" />`,
      );
    }
  }

  // Set titles
  for (const c of scene.circles) {
    if (!c.title) continue;
    parts.push(
      `  <text x="${c.labelX.toFixed(2)}" y="${c.labelY.toFixed(2)}" text-anchor="${c.labelAnchor}" fill="${scene.theme.ink}" font-family="${escapeXml(scene.fonts.heading)}" font-size="15" font-weight="700">${escapeXml(c.title)}</text>`,
    );
  }

  // Region labels or outside callouts
  for (const region of scene.regions) {
    if (region.lines.length === 0) continue;
    const isCount = config.contentMode === 'counts';
    const fontSize = isCount
      ? region.isTight
        ? 14
        : region.id === 'abc'
          ? 16
          : 20
      : region.id === 'abc' || region.id === 'ab' || region.id === 'ac' || region.id === 'bc'
        ? 11.5
        : 12.5;
    const lineHeight = isCount ? fontSize * 1.18 : fontSize * 1.32;
    const totalH = (region.lines.length - 1) * lineHeight;

    if (scene.labelPlacement === 'outside') {
      const startX =
        region.calloutAlign === 'start'
          ? region.calloutX + 10
          : region.calloutAlign === 'end'
            ? region.calloutX - 10
            : region.calloutX;
      parts.push(
        `  <line x1="${region.anchorX.toFixed(2)}" y1="${region.anchorY.toFixed(2)}" x2="${startX.toFixed(2)}" y2="${region.calloutY.toFixed(2)}" stroke="${scene.theme.leader}" stroke-width="1.25" stroke-dasharray="3 3" />`,
      );
      parts.push(
        `  <circle cx="${region.anchorX.toFixed(2)}" cy="${region.anchorY.toFixed(2)}" r="3.2" fill="${scene.theme.ink}" />`,
      );
      const baseY = region.calloutY - totalH / 2 + fontSize * 0.35;
      region.lines.forEach((line, idx) => {
        const y = baseY + idx * lineHeight;
        const weight = isCount && idx === 0 ? '700' : idx === 0 && !isCount ? '600' : '500';
        const size = isCount && idx === 1 ? 12 : Math.min(fontSize, 13.5);
        const fill = isCount && idx === 1 ? scene.theme.muted : scene.theme.ink;
        const tabular = isCount ? ' style="font-variant-numeric: tabular-nums;"' : '';
        parts.push(
          `  <text x="${region.calloutX.toFixed(2)}" y="${y.toFixed(2)}" text-anchor="${region.calloutAlign}" fill="${fill}" font-family="${escapeXml(scene.fonts.body)}" font-size="${size.toFixed(1)}" font-weight="${weight}"${tabular}>${escapeXml(line)}</text>`,
        );
      });
    } else {
      const baseY = region.y - totalH / 2 + fontSize * 0.35;
      region.lines.forEach((line, idx) => {
        const y = baseY + idx * lineHeight;
        const weight = isCount && idx === 0 ? '700' : region.id === 'abc' ? '700' : '600';
        const size = isCount && idx === 1 ? 12.5 : fontSize;
        const fill = isCount && idx === 1 ? scene.theme.muted : scene.theme.ink;
        const tabular = isCount ? ' style="font-variant-numeric: tabular-nums;"' : '';
        parts.push(
          `  <text x="${region.x.toFixed(2)}" y="${y.toFixed(2)}" text-anchor="${region.align}" fill="${fill}" font-family="${escapeXml(scene.fonts.body)}" font-size="${size.toFixed(1)}" font-weight="${weight}"${tabular}>${escapeXml(line)}</text>`,
        );
      });
    }
  }

  parts.push('</svg>');
  return parts.join('\n');
}

export function slugifyFilename(title: string): string {
  const cleaned = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || 'venn-diagram';
}
