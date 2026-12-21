export const PHI = (1 + Math.sqrt(5)) / 2;
export const SILVER_RATIO = 1 + Math.sqrt(2);

export type RatioId =
  | 'golden'
  | 'silver'
  | 'perfect-fifth'
  | 'augmented-fourth'
  | 'perfect-fourth'
  | 'major-third'
  | 'minor-third'
  | 'major-second'
  | 'custom';

export type UnitId = 'px' | 'rem' | 'pt';
export type RoundingMode = 'exact' | 'half' | 'integer' | 'grid4' | 'grid8';
export type OrientationMode = 'horizontal' | 'vertical' | 'mirror';
export type LayoutColumns = 'two' | 'three';
export type ExportFormat = 'css' | 'tailwind' | 'json';

export type SemanticRole =
  | 'micro'
  | 'caption'
  | 'body'
  | 'lead'
  | 'h4'
  | 'h3'
  | 'h2'
  | 'h1'
  | 'display'
  | 'hero';

export type RatioPreset = {
  id: RatioId;
  value: number;
  symbol: string;
  labelKey: string;
};

export const RATIO_PRESETS: readonly RatioPreset[] = [
  { id: 'golden', value: PHI, symbol: 'φ', labelKey: 'ratioGolden' },
  { id: 'silver', value: SILVER_RATIO, symbol: '1+√2', labelKey: 'ratioSilver' },
  { id: 'perfect-fifth', value: 1.5, symbol: '3:2', labelKey: 'ratioPerfectFifth' },
  { id: 'augmented-fourth', value: Math.SQRT2, symbol: '√2', labelKey: 'ratioAugmentedFourth' },
  { id: 'perfect-fourth', value: 4 / 3, symbol: '4:3', labelKey: 'ratioPerfectFourth' },
  { id: 'major-third', value: 1.25, symbol: '5:4', labelKey: 'ratioMajorThird' },
  { id: 'minor-third', value: 1.2, symbol: '6:5', labelKey: 'ratioMinorThird' },
  { id: 'major-second', value: 1.125, symbol: '9:8', labelKey: 'ratioMajorSecond' },
  { id: 'custom', value: PHI, symbol: 'x', labelKey: 'ratioCustom' },
] as const;

export const CONTAINER_PRESETS = [1440, 1280, 1024, 768, 390] as const;
export const FIBONACCI_NUMBERS = [1, 1, 2, 3, 5, 8, 13, 21, 34, 55] as const;

export const BOUNDS = {
  minBasePx: 1,
  maxBasePx: 200,
  minBaseRem: 0.1,
  maxBaseRem: 12,
  minRootPx: 8,
  maxRootPx: 32,
  minCustomRatio: 1.05,
  maxCustomRatio: 2.5,
  minStepsDown: 0,
  maxStepsDown: 3,
  minStepsUp: 1,
  maxStepsUp: 8,
  minDepth: 1,
  maxDepth: 9,
  minContainerWidth: 280,
  maxContainerWidth: 2560,
  minGutter: 0,
  maxGutter: 96,
  minSplitPct: 20,
  maxSplitPct: 85,
} as const;

export type ScaleInput = {
  ratioId: RatioId;
  customRatio: number;
  baseValue: number;
  unit: UnitId;
  rootPx: number;
  rounding: RoundingMode;
  stepsDown: number;
  stepsUp: number;
};

export const DEFAULT_SCALE_INPUT: ScaleInput = {
  ratioId: 'golden',
  customRatio: 1.618,
  baseValue: 16,
  unit: 'px',
  rootPx: 16,
  rounding: 'exact',
  stepsDown: 2,
  stepsUp: 6,
};

export type ScaleStep = {
  step: number;
  token: string;
  multiplier: number;
  rawPx: number;
  px: number;
  rem: number;
  pt: number;
  displayValue: number;
  role: SemanticRole;
  lineHeightTight: number;
  lineHeightBalanced: number;
  lineHeightRelaxed: number;
  trackingEm: number;
  spacingPx: number;
};

export type ValidationErrorKey =
  | 'errBaseInvalid'
  | 'errRootInvalid'
  | 'errRatioInvalid'
  | 'errStepsInvalid'
  | 'errContainerInvalid'
  | 'errGutterInvalid'
  | 'errSplitInvalid';

export function resolveRatio(ratioId: RatioId, customRatio: number): number {
  if (ratioId === 'custom') return customRatio;
  const preset = RATIO_PRESETS.find((item) => item.id === ratioId);
  return preset ? preset.value : PHI;
}

export function roundClean(value: number, digits = 4): number {
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function toPx(value: number, unit: UnitId, rootPx: number): number {
  if (unit === 'rem') return value * rootPx;
  if (unit === 'pt') return value * (4 / 3);
  return value;
}

export function fromPx(px: number, unit: UnitId, rootPx: number): number {
  if (unit === 'rem') return px / rootPx;
  if (unit === 'pt') return px * 0.75;
  return px;
}

export function applyRoundingPx(rawPx: number, mode: RoundingMode): number {
  switch (mode) {
    case 'half':
      return Math.max(0.5, Math.round(rawPx * 2) / 2);
    case 'integer':
      return Math.max(1, Math.round(rawPx));
    case 'grid4':
      return Math.max(4, Math.round(rawPx / 4) * 4);
    case 'grid8':
      return Math.max(8, Math.round(rawPx / 8) * 8);
    case 'exact':
    default:
      return roundClean(rawPx, 4);
  }
}

export function validateScaleInput(input: ScaleInput): ValidationErrorKey[] {
  const errors: ValidationErrorKey[] = [];

  if (!Number.isFinite(input.rootPx) || input.rootPx < BOUNDS.minRootPx || input.rootPx > BOUNDS.maxRootPx) {
    errors.push('errRootInvalid');
  }

  const minBase = input.unit === 'rem' ? BOUNDS.minBaseRem : BOUNDS.minBasePx;
  const maxBase = input.unit === 'rem' ? BOUNDS.maxBaseRem : BOUNDS.maxBasePx;
  if (!Number.isFinite(input.baseValue) || input.baseValue < minBase || input.baseValue > maxBase) {
    errors.push('errBaseInvalid');
  }

  const ratio = resolveRatio(input.ratioId, input.customRatio);
  if (!Number.isFinite(ratio) || ratio < BOUNDS.minCustomRatio || ratio > BOUNDS.maxCustomRatio) {
    errors.push('errRatioInvalid');
  }

  if (
    !Number.isInteger(input.stepsDown) ||
    input.stepsDown < BOUNDS.minStepsDown ||
    input.stepsDown > BOUNDS.maxStepsDown ||
    !Number.isInteger(input.stepsUp) ||
    input.stepsUp < BOUNDS.minStepsUp ||
    input.stepsUp > BOUNDS.maxStepsUp
  ) {
    errors.push('errStepsInvalid');
  }

  return errors;
}

export function semanticRoleForStep(step: number): SemanticRole {
  if (step <= -2) return 'micro';
  if (step === -1) return 'caption';
  if (step === 0) return 'body';
  if (step === 1) return 'lead';
  if (step === 2) return 'h4';
  if (step === 3) return 'h3';
  if (step === 4) return 'h2';
  if (step === 5) return 'h1';
  if (step === 6) return 'display';
  return 'hero';
}

export function recommendedLineHeights(px: number): {
  tight: number;
  balanced: number;
  relaxed: number;
  trackingEm: number;
} {
  if (px <= 12) {
    return { tight: 1.25, balanced: 1.4, relaxed: 1.55, trackingEm: 0.02 };
  }
  if (px <= 18) {
    return { tight: 1.35, balanced: 1.5, relaxed: 1.62, trackingEm: 0 };
  }
  if (px <= 28) {
    return { tight: 1.2, balanced: 1.35, relaxed: 1.5, trackingEm: -0.01 };
  }
  if (px <= 44) {
    return { tight: 1.12, balanced: 1.22, relaxed: 1.35, trackingEm: -0.018 };
  }
  if (px <= 72) {
    return { tight: 1.06, balanced: 1.14, relaxed: 1.24, trackingEm: -0.025 };
  }
  return { tight: 1.02, balanced: 1.08, relaxed: 1.16, trackingEm: -0.032 };
}

export function stepTokenSuffix(step: number): string {
  return step < 0 ? `n${Math.abs(step)}` : String(step);
}

export function generateModularScale(input: ScaleInput): ScaleStep[] {
  const ratio = resolveRatio(input.ratioId, input.customRatio);
  const basePx = toPx(input.baseValue, input.unit, input.rootPx);
  const rows: ScaleStep[] = [];

  for (let step = -input.stepsDown; step <= input.stepsUp; step += 1) {
    const multiplier = ratio ** step;
    const rawPx = basePx * multiplier;
    const px = applyRoundingPx(rawPx, input.rounding);
    const rem = roundClean(px / input.rootPx, 4);
    const pt = roundClean(px * 0.75, 2);
    const displayValue = roundClean(fromPx(px, input.unit, input.rootPx), input.unit === 'rem' ? 4 : 2);
    const lh = recommendedLineHeights(px);
    const spacingPx = Math.max(4, Math.round(px / 4) * 4);

    rows.push({
      step,
      token: stepTokenSuffix(step),
      multiplier: roundClean(multiplier, 4),
      rawPx: roundClean(rawPx, 4),
      px,
      rem,
      pt,
      displayValue,
      role: semanticRoleForStep(step),
      lineHeightTight: lh.tight,
      lineHeightBalanced: lh.balanced,
      lineHeightRelaxed: lh.relaxed,
      trackingEm: lh.trackingEm,
      spacingPx,
    });
  }

  return rows;
}

export type SpiralBox = {
  index: number;
  side: 'left' | 'top' | 'right' | 'bottom';
  x: number;
  y: number;
  size: number;
  pctOfTotal: number;
  fibonacciLabel: number;
  ratioFromStart: number;
  arcPath: string;
  labelX: number;
  labelY: number;
  color: string;
};

export type GoldenSpiralGeometry = {
  viewWidth: number;
  viewHeight: number;
  orientation: OrientationMode;
  boxes: SpiralBox[];
  fullSpiralPath: string;
  majorLinePos: number;
};

const SPIRAL_PALETTE = [
  '#2563eb',
  '#4f46e5',
  '#0f766e',
  '#0284c7',
  '#7c3aed',
  '#059669',
  '#d97706',
  '#e11d48',
  '#475569',
] as const;

type SideDir = 'left' | 'top' | 'right' | 'bottom';
const SIDE_SEQUENCE: readonly SideDir[] = ['left', 'top', 'right', 'bottom'];

export function buildGoldenSpiralGeometry(
  depth: number,
  orientation: OrientationMode = 'horizontal',
  baseHeight = 400,
): GoldenSpiralGeometry {
  const clampedDepth = Math.max(BOUNDS.minDepth, Math.min(BOUNDS.maxDepth, Math.round(depth)));
  const rawW = baseHeight * PHI;
  const rawH = baseHeight;

  let rx = 0;
  let ry = 0;
  let rw = rawW;
  let rh = rawH;

  const boxes: SpiralBox[] = [];
  const totalArea = rawW * rawH;

  for (let i = 0; i < clampedDepth; i += 1) {
    const side = SIDE_SEQUENCE[i % 4];
    const size = side === 'left' || side === 'right' ? rh : rw;

    let bx = rx;
    let by = ry;

    if (side === 'left') {
      bx = rx;
      by = ry;
      rx += size;
      rw -= size;
    } else if (side === 'top') {
      bx = rx;
      by = ry;
      ry += size;
      rh -= size;
    } else if (side === 'right') {
      bx = rx + rw - size;
      by = ry;
      rw -= size;
    } else {
      bx = rx;
      by = ry + rh - size;
      rh -= size;
    }

    // Arc endpoints inside canonical landscape space (sweep = 1 clockwise)
    let sx = bx;
    let sy = by;
    let ex = bx;
    let ey = by;
    if (side === 'left') {
      sx = bx;
      sy = by + size;
      ex = bx + size;
      ey = by;
    } else if (side === 'top') {
      sx = bx;
      sy = by;
      ex = bx + size;
      ey = by + size;
    } else if (side === 'right') {
      sx = bx + size;
      sy = by;
      ex = bx;
      ey = by + size;
    } else {
      sx = bx + size;
      sy = by + size;
      ex = bx;
      ey = by;
    }

    const transformPt = (px: number, py: number): [number, number] => {
      if (orientation === 'mirror') return [rawW - px, py];
      if (orientation === 'vertical') return [rawH - py, px];
      return [px, py];
    };

    const [tsx, tsy] = transformPt(sx, sy);
    const [tex, tey] = transformPt(ex, ey);
    const [tbx1, tby1] = transformPt(bx, by);
    const [tbx2, tby2] = transformPt(bx + size, by + size);
    const tx = Math.min(tbx1, tbx2);
    const ty = Math.min(tby1, tby2);

    const sweep = orientation === 'mirror' ? 0 : 1;
    const arcPath = `M ${roundClean(tsx, 2)} ${roundClean(tsy, 2)} A ${roundClean(size, 2)} ${roundClean(size, 2)} 0 0 ${sweep} ${roundClean(tex, 2)} ${roundClean(tey, 2)}`;

    const fibIndex = Math.max(0, clampedDepth - 1 - i);
    const fibNum = FIBONACCI_NUMBERS[fibIndex] ?? 1;

    boxes.push({
      index: i + 1,
      side,
      x: roundClean(tx, 2),
      y: roundClean(ty, 2),
      size: roundClean(size, 2),
      pctOfTotal: roundClean(((size * size) / totalArea) * 100, 2),
      fibonacciLabel: fibNum,
      ratioFromStart: roundClean(size / baseHeight, 4),
      arcPath,
      labelX: roundClean(tx + size / 2, 2),
      labelY: roundClean(ty + size / 2, 2),
      color: SPIRAL_PALETTE[i % SPIRAL_PALETTE.length],
    });
  }

  const fullSpiralPath = boxes
    .map((box, idx) => {
      if (idx === 0) return box.arcPath;
      const aIndex = box.arcPath.indexOf('A');
      return box.arcPath.slice(aIndex);
    })
    .join(' ');

  const viewWidth = orientation === 'vertical' ? rawH : rawW;
  const viewHeight = orientation === 'vertical' ? rawW : rawH;
  const majorLinePos =
    orientation === 'mirror'
      ? roundClean(rawW - baseHeight, 2)
      : roundClean(baseHeight, 2);

  return {
    viewWidth: roundClean(viewWidth, 2),
    viewHeight: roundClean(viewHeight, 2),
    orientation,
    boxes,
    fullSpiralPath,
    majorLinePos,
  };
}

export type LayoutInput = {
  containerWidth: number;
  gutterPx: number;
  columns: LayoutColumns;
  majorSplitPct: number;
  ratio: number;
  rounding: RoundingMode;
};

export type LayoutColumnSpec = {
  id: 'main' | 'rail' | 'aside';
  widthPx: number;
  pctOfInner: number;
  pctOfTotal: number;
};

export type PaddingRhythmStep = {
  key: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  px: number;
  rem: number;
};

export type CardRatioPreview = {
  landscapeWidth: number;
  landscapeHeight: number;
  portraitWidth: number;
  portraitHeight: number;
  ratioLabel: string;
};

export type LayoutResult = {
  containerWidth: number;
  gutterPx: number;
  gutterTotalPx: number;
  innerWidthPx: number;
  columns: LayoutColumnSpec[];
  majorSplitPct: number;
  minorSplitPct: number;
  cardPreview: CardRatioPreview;
  paddingRhythm: PaddingRhythmStep[];
};

export function idealMajorSplitPct(ratio: number): number {
  return roundClean((ratio / (1 + ratio)) * 100, 2);
}

export function validateLayoutInput(
  containerWidth: number,
  gutterPx: number,
  majorSplitPct: number,
): ValidationErrorKey[] {
  const errors: ValidationErrorKey[] = [];
  if (
    !Number.isFinite(containerWidth) ||
    containerWidth < BOUNDS.minContainerWidth ||
    containerWidth > BOUNDS.maxContainerWidth
  ) {
    errors.push('errContainerInvalid');
  }
  if (
    !Number.isFinite(gutterPx) ||
    gutterPx < BOUNDS.minGutter ||
    gutterPx > BOUNDS.maxGutter ||
    (Number.isFinite(containerWidth) && gutterPx * 2 >= containerWidth * 0.5)
  ) {
    errors.push('errGutterInvalid');
  }
  if (
    !Number.isFinite(majorSplitPct) ||
    majorSplitPct < BOUNDS.minSplitPct ||
    majorSplitPct > BOUNDS.maxSplitPct
  ) {
    errors.push('errSplitInvalid');
  }
  return errors;
}

export function calculateLayoutSplits(input: LayoutInput, basePx: number, rootPx: number): LayoutResult {
  const numGutters = input.columns === 'two' ? 1 : 2;
  const gutterTotalPx = input.gutterPx * numGutters;
  const innerWidthPx = Math.max(1, input.containerWidth - gutterTotalPx);
  const majorFraction = input.majorSplitPct / 100;
  const minorFraction = 1 - majorFraction;

  const columns: LayoutColumnSpec[] = [];

  if (input.columns === 'two') {
    const mainPx = Math.round(innerWidthPx * majorFraction);
    const asidePx = innerWidthPx - mainPx;
    columns.push(
      {
        id: 'main',
        widthPx: mainPx,
        pctOfInner: roundClean((mainPx / innerWidthPx) * 100, 2),
        pctOfTotal: roundClean((mainPx / input.containerWidth) * 100, 2),
      },
      {
        id: 'aside',
        widthPx: asidePx,
        pctOfInner: roundClean((asidePx / innerWidthPx) * 100, 2),
        pctOfTotal: roundClean((asidePx / input.containerWidth) * 100, 2),
      },
    );
  } else {
    // Nested harmonic split: remaining minor column splits again by the same major/minor proportion
    const mainPx = Math.round(innerWidthPx * majorFraction);
    const remainingPx = innerWidthPx - mainPx;
    const railPx = Math.round(remainingPx * majorFraction);
    const asidePx = remainingPx - railPx;

    columns.push(
      {
        id: 'main',
        widthPx: mainPx,
        pctOfInner: roundClean((mainPx / innerWidthPx) * 100, 2),
        pctOfTotal: roundClean((mainPx / input.containerWidth) * 100, 2),
      },
      {
        id: 'rail',
        widthPx: railPx,
        pctOfInner: roundClean((railPx / innerWidthPx) * 100, 2),
        pctOfTotal: roundClean((railPx / input.containerWidth) * 100, 2),
      },
      {
        id: 'aside',
        widthPx: asidePx,
        pctOfInner: roundClean((asidePx / innerWidthPx) * 100, 2),
        pctOfTotal: roundClean((asidePx / input.containerWidth) * 100, 2),
      },
    );
  }

  const landscapeWidth = Math.min(360, Math.round(columns[0].widthPx));
  const landscapeHeight = Math.round(landscapeWidth / input.ratio);
  const portraitWidth = 180;
  const portraitHeight = Math.round(portraitWidth * input.ratio);

  const rhythmKeys: readonly ('xs' | 'sm' | 'md' | 'lg' | 'xl')[] = ['xs', 'sm', 'md', 'lg', 'xl'];
  const paddingRhythm: PaddingRhythmStep[] = rhythmKeys.map((key, idx) => {
    const step = idx - 2; // -2, -1, 0, +1, +2
    const px = applyRoundingPx(basePx * input.ratio ** step, input.rounding);
    return {
      key,
      px,
      rem: roundClean(px / rootPx, 4),
    };
  });

  return {
    containerWidth: input.containerWidth,
    gutterPx: input.gutterPx,
    gutterTotalPx,
    innerWidthPx,
    columns,
    majorSplitPct: roundClean(input.majorSplitPct, 2),
    minorSplitPct: roundClean(minorFraction * 100, 2),
    cardPreview: {
      landscapeWidth,
      landscapeHeight,
      portraitWidth,
      portraitHeight,
      ratioLabel: `${roundClean(input.ratio, 3)}:1`,
    },
    paddingRhythm,
  };
}

export function exportTokens(
  format: ExportFormat,
  scale: readonly ScaleStep[],
  input: ScaleInput,
  layout: LayoutResult,
): string {
  const ratio = resolveRatio(input.ratioId, input.customRatio);
  const ratioStr = roundClean(ratio, 6);
  const unitSuffix = input.unit;

  if (format === 'css') {
    const lines: string[] = [
      ':root {',
      `  /* Harmonic scale ratio: ${ratioStr} | Base: ${input.baseValue}${unitSuffix} (root ${input.rootPx}px) */`,
      `  --ratio-value: ${ratioStr};`,
      `  --ratio-base: ${input.baseValue}${unitSuffix};`,
      '',
      '  /* Modular scale steps */',
      ...scale.map(
        (s) => `  --ratio-step-${s.token}: ${s.displayValue}${unitSuffix}; /* ${s.role} · ${s.px}px */`,
      ),
      '',
      '  /* Harmonic spacing rhythm */',
      ...layout.paddingRhythm.map((p) => `  --space-ratio-${p.key}: ${p.px}px; /* ${p.rem}rem */`),
      '',
      '  /* Split layout proportions */',
      `  --layout-container: ${layout.containerWidth}px;`,
      `  --layout-gutter: ${layout.gutterPx}px;`,
      ...layout.columns.map(
        (c) => `  --layout-${c.id}: ${c.pctOfInner}%; /* ${c.widthPx}px */`,
      ),
      '}',
    ];
    return lines.join('\n');
  }

  if (format === 'tailwind') {
    const lines: string[] = [
      '@theme {',
      `  /* Harmonic scale ratio: ${ratioStr} */`,
      ...scale.map(
        (s) => `  --text-scale-${s.token}: ${s.rem}rem; /* ${s.px}px */`,
      ),
      ...scale.map(
        (s) => `  --text-scale-${s.token}--line-height: ${s.lineHeightBalanced};`,
      ),
      '',
      '  /* Harmonic spacing */',
      ...layout.paddingRhythm.map(
        (p) => `  --spacing-ratio-${p.key}: ${p.rem}rem;`,
      ),
      '',
      '  /* Aspect ratio token */',
      `  --aspect-harmonic: ${roundClean(ratio, 4)} / 1;`,
      '}',
    ];
    return lines.join('\n');
  }

  const payload = {
    $meta: {
      ratio: ratioStr,
      ratioPreset: input.ratioId,
      base: `${input.baseValue}${unitSuffix}`,
      rootPx: input.rootPx,
      rounding: input.rounding,
    },
    scale: Object.fromEntries(
      scale.map((s) => [
        `step-${s.token}`,
        {
          $type: 'dimension',
          $value: `${s.displayValue}${unitSuffix}`,
          px: s.px,
          rem: s.rem,
          pt: s.pt,
          multiplier: s.multiplier,
          role: s.role,
          lineHeight: {
            tight: s.lineHeightTight,
            balanced: s.lineHeightBalanced,
            relaxed: s.lineHeightRelaxed,
          },
          letterSpacing: `${s.trackingEm}em`,
        },
      ]),
    ),
    spacing: Object.fromEntries(
      layout.paddingRhythm.map((p) => [
        p.key,
        {
          $type: 'dimension',
          $value: `${p.px}px`,
          rem: `${p.rem}rem`,
        },
      ]),
    ),
    layout: {
      containerWidth: `${layout.containerWidth}px`,
      gutter: `${layout.gutterPx}px`,
      majorSplitPct: layout.majorSplitPct,
      minorSplitPct: layout.minorSplitPct,
      columns: layout.columns,
    },
  };

  return JSON.stringify(payload, null, 2);
}
