export type RatioPresetId =
  | 'minor-second'
  | 'major-second'
  | 'minor-third'
  | 'major-third'
  | 'perfect-fourth'
  | 'augmented-fourth'
  | 'perfect-fifth'
  | 'golden-ratio'
  | 'custom';

export type NamingPresetId = 'semantic' | 'tshirt' | 'numeric';
export type FontPairingId = 'editorial' | 'geometric' | 'humanist' | 'neo-grotesque' | 'mono-tech';
export type ExportFormatId = 'css' | 'tailwind' | 'scss' | 'tokens';
export type PreviewModeId = 'waterfall' | 'article';
export type RootRemPx = 16 | 10;

export type RatioPreset = {
  id: Exclude<RatioPresetId, 'custom'>;
  ratio: number;
  interval: string;
};

export type FontPairing = {
  id: FontPairingId;
  displayStack: string;
  bodyStack: string;
  monoStack: string;
};

export type TypeScaleConfig = {
  desktopBasePx: number;
  mobileBasePx: number;
  desktopRatioPreset: RatioPresetId;
  desktopCustomRatio: number;
  mobileRatioPreset: RatioPresetId;
  mobileCustomRatio: number;
  fluidEnabled: boolean;
  minViewportPx: number;
  maxViewportPx: number;
  rootRemPx: RootRemPx;
  stepsAbove: number;
  stepsBelow: number;
  namingPreset: NamingPresetId;
  fontPairing: FontPairingId;
  roundPx: boolean;
};

export type ScaleStep = {
  index: number;
  name: string;
  desktopPx: number;
  mobilePx: number;
  desktopRem: number;
  mobileRem: number;
  lineHeight: number;
  letterSpacingEm: number;
  measureCh: number;
  isBase: boolean;
  clampCss: string;
  cssValue: string;
  sizeDeltaRatio: number;
  fluidSlopeVw: number;
  fluidInterceptRem: number;
};

export type ValidationErrors = {
  desktopBasePx?: boolean;
  mobileBasePx?: boolean;
  desktopRatio?: boolean;
  mobileRatio?: boolean;
  minViewportPx?: boolean;
  maxViewportPx?: boolean;
  viewportOrder?: boolean;
  stepsAbove?: boolean;
  stepsBelow?: boolean;
  rootRemPx?: boolean;
};

export type ComputedScale = {
  desktopRatio: number;
  mobileRatio: number;
  steps: ScaleStep[]; // Ordered largest -> smallest
  stepsAscending: ScaleStep[]; // Ordered smallest -> largest (for SVG curve)
  minPx: number;
  maxPx: number;
  scaleRangeFactor: number;
  hasErrors: boolean;
  errors: ValidationErrors;
};

export const BOUNDS = {
  baseMinPx: 12,
  baseMaxPx: 24,
  ratioMin: 1.05,
  ratioMax: 2.0,
  minViewportMinPx: 320,
  minViewportMaxPx: 640,
  maxViewportMinPx: 768,
  maxViewportMaxPx: 1920,
  stepsAboveMin: 3,
  stepsAboveMax: 8,
  stepsBelowMin: 0,
  stepsBelowMax: 3,
  sampleTextMaxLen: 140,
} as const;

export const RATIO_PRESETS: readonly RatioPreset[] = [
  { id: 'minor-second', ratio: 1.067, interval: '16:15' },
  { id: 'major-second', ratio: 1.125, interval: '9:8' },
  { id: 'minor-third', ratio: 1.2, interval: '6:5' },
  { id: 'major-third', ratio: 1.25, interval: '5:4' },
  { id: 'perfect-fourth', ratio: 1.333, interval: '4:3' },
  { id: 'augmented-fourth', ratio: 1.414, interval: '√2' },
  { id: 'perfect-fifth', ratio: 1.5, interval: '3:2' },
  { id: 'golden-ratio', ratio: 1.618, interval: 'φ' },
];

export const FONT_PAIRINGS: readonly FontPairing[] = [
  {
    id: 'editorial',
    displayStack:
      "'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif",
    bodyStack:
      "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    monoStack: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace",
  },
  {
    id: 'geometric',
    displayStack: "'Avenir Next', 'Century Gothic', 'Trebuchet MS', system-ui, sans-serif",
    bodyStack: "'Avenir Next', 'Segoe UI', system-ui, sans-serif",
    monoStack: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
  {
    id: 'humanist',
    displayStack: "Optima, Candara, 'Noto Sans', 'Segoe UI', system-ui, sans-serif",
    bodyStack: "Candara, 'Noto Sans', 'Segoe UI', system-ui, sans-serif",
    monoStack: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
  {
    id: 'neo-grotesque',
    displayStack: "'Helvetica Neue', Arial, system-ui, -apple-system, sans-serif",
    bodyStack: "'Helvetica Neue', Arial, system-ui, -apple-system, sans-serif",
    monoStack: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
  {
    id: 'mono-tech',
    displayStack: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace",
    bodyStack: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    monoStack: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace",
  },
];

export const EXPORT_FORMAT_IDS: readonly ExportFormatId[] = ['css', 'tailwind', 'scss', 'tokens'];
export const NAMING_PRESET_IDS: readonly NamingPresetId[] = ['semantic', 'tshirt', 'numeric'];
export const FONT_PAIRING_IDS: readonly FontPairingId[] = [
  'editorial',
  'geometric',
  'humanist',
  'neo-grotesque',
  'mono-tech',
];

export function createDefaultConfig(): TypeScaleConfig {
  return {
    desktopBasePx: 16,
    mobileBasePx: 16,
    desktopRatioPreset: 'major-third',
    desktopCustomRatio: 1.25,
    mobileRatioPreset: 'major-second',
    mobileCustomRatio: 1.125,
    fluidEnabled: true,
    minViewportPx: 360,
    maxViewportPx: 1280,
    rootRemPx: 16,
    stepsAbove: 6,
    stepsBelow: 2,
    namingPreset: 'semantic',
    fontPairing: 'editorial',
    roundPx: false,
  };
}

export function getFontPairing(id: FontPairingId): FontPairing {
  return FONT_PAIRINGS.find((p) => p.id === id) ?? FONT_PAIRINGS[0];
}

export function resolveRatio(preset: RatioPresetId, customRatio: number): number {
  if (preset === 'custom') return customRatio;
  const found = RATIO_PRESETS.find((r) => r.id === preset);
  return found ? found.ratio : customRatio;
}

export function clampNum(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatCssNum(value: number, maxDecimals = 3): string {
  const rounded = roundTo(value, maxDecimals);
  return rounded.toFixed(maxDecimals).replace(/\.?0+$/, '') || '0';
}

export function validateConfig(config: TypeScaleConfig): ValidationErrors {
  const errors: ValidationErrors = {};
  const desktopRatio = resolveRatio(config.desktopRatioPreset, config.desktopCustomRatio);
  const mobileRatio = resolveRatio(config.mobileRatioPreset, config.mobileCustomRatio);

  if (
    !Number.isFinite(config.desktopBasePx) ||
    config.desktopBasePx < BOUNDS.baseMinPx ||
    config.desktopBasePx > BOUNDS.baseMaxPx
  ) {
    errors.desktopBasePx = true;
  }
  if (
    !Number.isFinite(config.mobileBasePx) ||
    config.mobileBasePx < BOUNDS.baseMinPx ||
    config.mobileBasePx > BOUNDS.baseMaxPx
  ) {
    errors.mobileBasePx = true;
  }
  if (!Number.isFinite(desktopRatio) || desktopRatio < BOUNDS.ratioMin || desktopRatio > BOUNDS.ratioMax) {
    errors.desktopRatio = true;
  }
  if (!Number.isFinite(mobileRatio) || mobileRatio < BOUNDS.ratioMin || mobileRatio > BOUNDS.ratioMax) {
    errors.mobileRatio = true;
  }
  if (
    !Number.isFinite(config.minViewportPx) ||
    config.minViewportPx < BOUNDS.minViewportMinPx ||
    config.minViewportPx > BOUNDS.minViewportMaxPx
  ) {
    errors.minViewportPx = true;
  }
  if (
    !Number.isFinite(config.maxViewportPx) ||
    config.maxViewportPx < BOUNDS.maxViewportMinPx ||
    config.maxViewportPx > BOUNDS.maxViewportMaxPx
  ) {
    errors.maxViewportPx = true;
  }
  if (
    Number.isFinite(config.minViewportPx) &&
    Number.isFinite(config.maxViewportPx) &&
    config.minViewportPx >= config.maxViewportPx
  ) {
    errors.viewportOrder = true;
  }
  if (
    !Number.isInteger(config.stepsAbove) ||
    config.stepsAbove < BOUNDS.stepsAboveMin ||
    config.stepsAbove > BOUNDS.stepsAboveMax
  ) {
    errors.stepsAbove = true;
  }
  if (
    !Number.isInteger(config.stepsBelow) ||
    config.stepsBelow < BOUNDS.stepsBelowMin ||
    config.stepsBelow > BOUNDS.stepsBelowMax
  ) {
    errors.stepsBelow = true;
  }
  if (config.rootRemPx !== 16 && config.rootRemPx !== 10) {
    errors.rootRemPx = true;
  }
  return errors;
}

export function getStepName(index: number, preset: NamingPresetId, stepsAbove: number): string {
  if (preset === 'numeric') {
    return `step-${index}`;
  }
  if (preset === 'tshirt') {
    const map: Record<number, string> = {
      [-3]: '2xs',
      [-2]: 'xs',
      [-1]: 'sm',
      [0]: 'base',
      [1]: 'lg',
      [2]: 'xl',
      [3]: '2xl',
      [4]: '3xl',
      [5]: '4xl',
      [6]: '5xl',
      [7]: '6xl',
      [8]: '7xl',
    };
    return map[index] ?? `step-${index}`;
  }
  // Semantic preset: always anchors h1 cleanly inside visible range
  if (index === 0) return 'body';
  if (index === -1) return 'small';
  if (index === -2) return 'xs';
  if (index <= -3) return 'micro';

  const h1Index = Math.min(stepsAbove, 6);
  if (index === h1Index) return 'h1';
  if (index === h1Index + 1) return 'display';
  if (index >= h1Index + 2) return 'display-lg';
  const headingLevel = h1Index - index + 1;
  if (headingLevel >= 2 && headingLevel <= 6) {
    return `h${headingLevel}`;
  }
  return `step-${index}`;
}

/**
 * Optical line-height tightens smoothly as font size increases:
 * ~1.60 for body/small text (<= 16px) down to 1.05 for display sizes (>= 60px).
 */
export function computeLineHeight(px: number): number {
  if (!Number.isFinite(px) || px <= 16) return 1.6;
  if (px >= 60) return 1.05;
  const t = (px - 16) / (60 - 16);
  return roundTo(1.6 - 0.55 * Math.pow(t, 0.7), 2);
}

/**
 * Optical letter-spacing (em):
 * slightly open for tiny captions (< 16px), neutral at 16px, subtly tight for headings/display.
 */
export function computeLetterSpacingEm(px: number): number {
  if (!Number.isFinite(px) || Math.abs(px - 16) < 0.01) return 0;
  if (px < 16) {
    const open = ((16 - px) / 6) * 0.02;
    return roundTo(Math.min(0.025, open), 3);
  }
  const tight = ((px - 16) / 44) * 0.03;
  return roundTo(-Math.min(0.035, tight), 3);
}

/**
 * Recommended reading measure (ch) following classic typographic proportions:
 * ~65ch for body copy, narrower for large display headlines and compact captions.
 */
export function computeMeasureCh(px: number): number {
  if (!Number.isFinite(px)) return 65;
  if (px <= 14) return 60;
  if (px <= 18) return 65;
  return Math.max(16, Math.round(65 - Math.min(49, (px - 18) * 1.05)));
}

export function buildClampExpression(
  mobilePx: number,
  desktopPx: number,
  minViewportPx: number,
  maxViewportPx: number,
  rootRemPx: RootRemPx,
): { css: string; slopeVw: number; interceptRem: number } {
  const safeRoot = rootRemPx === 10 ? 10 : 16;
  const minVw = Math.min(minViewportPx, maxViewportPx - 1);
  const maxVw = Math.max(maxViewportPx, minVw + 1);
  const deltaPx = desktopPx - mobilePx;

  if (Math.abs(deltaPx) < 0.05) {
    const fixedRem = formatCssNum(desktopPx / safeRoot, 3);
    return {
      css: `${fixedRem}rem`,
      slopeVw: 0,
      interceptRem: roundTo(desktopPx / safeRoot, 3),
    };
  }

  const slopePxPerPx = deltaPx / (maxVw - minVw);
  const slopeVw = slopePxPerPx * 100;
  const interceptPx = mobilePx - slopePxPerPx * minVw;
  const interceptRem = interceptPx / safeRoot;

  const minBoundRem = formatCssNum(Math.min(mobilePx, desktopPx) / safeRoot, 3);
  const maxBoundRem = formatCssNum(Math.max(mobilePx, desktopPx) / safeRoot, 3);
  const interceptStr = `${formatCssNum(interceptRem, 3)}rem`;
  const slopeAbsStr = `${formatCssNum(Math.abs(slopeVw), 3)}vw`;
  const sign = slopeVw >= 0 ? '+' : '-';

  return {
    css: `clamp(${minBoundRem}rem, ${interceptStr} ${sign} ${slopeAbsStr}, ${maxBoundRem}rem)`,
    slopeVw: roundTo(slopeVw, 3),
    interceptRem: roundTo(interceptRem, 3),
  };
}

export function computeScale(config: TypeScaleConfig): ComputedScale {
  const errors = validateConfig(config);
  const hasErrors = Object.keys(errors).length > 0;

  const desktopBasePx = clampNum(config.desktopBasePx, BOUNDS.baseMinPx, BOUNDS.baseMaxPx);
  const mobileBasePx = clampNum(config.mobileBasePx, BOUNDS.baseMinPx, BOUNDS.baseMaxPx);
  const desktopRatio = clampNum(
    resolveRatio(config.desktopRatioPreset, config.desktopCustomRatio),
    BOUNDS.ratioMin,
    BOUNDS.ratioMax,
  );
  const mobileRatio = clampNum(
    resolveRatio(config.mobileRatioPreset, config.mobileCustomRatio),
    BOUNDS.ratioMin,
    BOUNDS.ratioMax,
  );
  const minViewportPx = clampNum(
    config.minViewportPx,
    BOUNDS.minViewportMinPx,
    BOUNDS.minViewportMaxPx,
  );
  const maxViewportPx = Math.max(
    minViewportPx + 1,
    clampNum(config.maxViewportPx, BOUNDS.maxViewportMinPx, BOUNDS.maxViewportMaxPx),
  );
  const rootRemPx: RootRemPx = config.rootRemPx === 10 ? 10 : 16;
  const stepsAbove = Math.round(clampNum(config.stepsAbove, BOUNDS.stepsAboveMin, BOUNDS.stepsAboveMax));
  const stepsBelow = Math.round(clampNum(config.stepsBelow, BOUNDS.stepsBelowMin, BOUNDS.stepsBelowMax));

  const stepsAscending: ScaleStep[] = [];
  for (let i = -stepsBelow; i <= stepsAbove; i++) {
    const rawDesktopPx = desktopBasePx * Math.pow(desktopRatio, i);
    const rawMobilePx = mobileBasePx * Math.pow(mobileRatio, i);
    const desktopPx = config.roundPx ? Math.round(rawDesktopPx) : roundTo(rawDesktopPx, 2);
    const mobilePx = config.roundPx ? Math.round(rawMobilePx) : roundTo(rawMobilePx, 2);
    const desktopRem = roundTo(desktopPx / rootRemPx, 3);
    const mobileRem = roundTo(mobilePx / rootRemPx, 3);
    const { css: clampCss, slopeVw, interceptRem } = buildClampExpression(
      mobilePx,
      desktopPx,
      minViewportPx,
      maxViewportPx,
      rootRemPx,
    );

    stepsAscending.push({
      index: i,
      name: getStepName(i, config.namingPreset, stepsAbove),
      desktopPx,
      mobilePx,
      desktopRem,
      mobileRem,
      lineHeight: computeLineHeight(desktopPx),
      letterSpacingEm: computeLetterSpacingEm(desktopPx),
      measureCh: computeMeasureCh(desktopPx),
      isBase: i === 0,
      clampCss,
      cssValue: config.fluidEnabled ? clampCss : `${formatCssNum(desktopRem, 3)}rem`,
      sizeDeltaRatio: roundTo(desktopPx / desktopBasePx, 2),
      fluidSlopeVw: slopeVw,
      fluidInterceptRem: interceptRem,
    });
  }

  const steps = [...stepsAscending].reverse();
  const allPx = stepsAscending.flatMap((s) =>
    config.fluidEnabled ? [s.desktopPx, s.mobilePx] : [s.desktopPx],
  );
  const minPx = Math.min(...allPx);
  const maxPx = Math.max(...allPx);
  const scaleRangeFactor = minPx > 0 ? roundTo(maxPx / minPx, 2) : 1;

  return {
    desktopRatio: roundTo(desktopRatio, 3),
    mobileRatio: roundTo(mobileRatio, 3),
    steps,
    stepsAscending,
    minPx: roundTo(minPx, 2),
    maxPx: roundTo(maxPx, 2),
    scaleRangeFactor,
    hasErrors,
    errors,
  };
}

export function generateCssExport(config: TypeScaleConfig, computed: ComputedScale): string {
  const modeLabel = config.fluidEnabled
    ? `Fluid clamp() (${config.minViewportPx}px → ${config.maxViewportPx}px)`
    : 'Static rem';
  const lines: string[] = [
    `/* Modular Type Scale — ${modeLabel} */`,
    `/* Desktop: ${config.desktopBasePx}px @ ${formatCssNum(computed.desktopRatio, 3)} | Mobile: ${config.mobileBasePx}px @ ${formatCssNum(computed.mobileRatio, 3)} | 1rem = ${config.rootRemPx}px */`,
    ':root {',
  ];

  if (config.rootRemPx === 10) {
    lines.push('  /* Optional: html { font-size: 62.5%; } sets 1rem = 10px */');
  }

  for (const step of computed.steps) {
    const pxNote = config.fluidEnabled
      ? `${formatCssNum(step.mobilePx, 2)}px → ${formatCssNum(step.desktopPx, 2)}px`
      : `${formatCssNum(step.desktopPx, 2)}px`;
    lines.push(`  --font-size-${step.name}: ${step.cssValue}; /* ${pxNote} */`);
  }

  lines.push('');
  for (const step of computed.steps) {
    lines.push(`  --line-height-${step.name}: ${formatCssNum(step.lineHeight, 2)};`);
  }

  lines.push('');
  for (const step of computed.steps) {
    const ls = step.letterSpacingEm === 0 ? '0' : `${formatCssNum(step.letterSpacingEm, 3)}em`;
    lines.push(`  --tracking-${step.name}: ${ls};`);
  }

  lines.push('');
  for (const step of computed.steps) {
    lines.push(`  --measure-${step.name}: ${step.measureCh}ch;`);
  }

  lines.push('}');
  return lines.join('\n');
}

export function generateTailwindV4Export(config: TypeScaleConfig, computed: ComputedScale): string {
  const modeLabel = config.fluidEnabled
    ? `Fluid clamp() (${config.minViewportPx}px → ${config.maxViewportPx}px)`
    : 'Static rem';
  const lines: string[] = [
    `/* Tailwind CSS v4 @theme tokens — ${modeLabel} */`,
    '@theme {',
  ];

  for (const step of computed.steps) {
    const ls = step.letterSpacingEm === 0 ? '0' : `${formatCssNum(step.letterSpacingEm, 3)}em`;
    lines.push(`  --text-${step.name}: ${step.cssValue};`);
    lines.push(`  --text-${step.name}--line-height: ${formatCssNum(step.lineHeight, 2)};`);
    lines.push(`  --text-${step.name}--letter-spacing: ${ls};`);
  }

  lines.push('}');
  return lines.join('\n');
}

export function generateScssExport(config: TypeScaleConfig, computed: ComputedScale): string {
  const lines: string[] = [
    `// Modular Type Scale SCSS Map`,
    `// Desktop: ${config.desktopBasePx}px @ ${formatCssNum(computed.desktopRatio, 3)} | Mobile: ${config.mobileBasePx}px @ ${formatCssNum(computed.mobileRatio, 3)} | 1rem = ${config.rootRemPx}px`,
    '$type-scale: (',
  ];

  for (const step of computed.steps) {
    const ls = step.letterSpacingEm === 0 ? '0' : `${formatCssNum(step.letterSpacingEm, 3)}em`;
    lines.push(`  '${step.name}': (`);
    lines.push(`    'size': ${step.cssValue},`);
    lines.push(`    'desktop-px': ${formatCssNum(step.desktopPx, 2)}px,`);
    lines.push(`    'mobile-px': ${formatCssNum(step.mobilePx, 2)}px,`);
    lines.push(`    'line-height': ${formatCssNum(step.lineHeight, 2)},`);
    lines.push(`    'letter-spacing': ${ls},`);
    lines.push(`    'measure': ${step.measureCh}ch,`);
    lines.push('  ),');
  }

  lines.push(');');
  return lines.join('\n');
}

export function generateDesignTokensJson(config: TypeScaleConfig, computed: ComputedScale): string {
  const fontSize: Record<string, unknown> = {};
  const lineHeight: Record<string, unknown> = {};
  const letterSpacing: Record<string, unknown> = {};
  const measure: Record<string, unknown> = {};

  for (const step of computed.steps) {
    fontSize[step.name] = {
      $type: 'dimension',
      $value: step.cssValue,
      $description: config.fluidEnabled
        ? `Fluid scale ${formatCssNum(step.mobilePx, 2)}px (${config.minViewportPx}px) to ${formatCssNum(step.desktopPx, 2)}px (${config.maxViewportPx}px)`
        : `${formatCssNum(step.desktopPx, 2)}px at ${config.rootRemPx}px root`,
    };
    lineHeight[step.name] = {
      $type: 'number',
      $value: step.lineHeight,
    };
    letterSpacing[step.name] = {
      $type: 'dimension',
      $value: step.letterSpacingEm === 0 ? '0em' : `${formatCssNum(step.letterSpacingEm, 3)}em`,
    };
    measure[step.name] = {
      $type: 'dimension',
      $value: `${step.measureCh}ch`,
    };
  }

  const doc = {
    $description: 'W3C Design Tokens generated by RunLumi Modular Type Scale Visualizer',
    typography: {
      fontSize,
      lineHeight,
      letterSpacing,
      measure,
    },
    meta: {
      fluid: config.fluidEnabled,
      rootRemPx: config.rootRemPx,
      desktopBasePx: config.desktopBasePx,
      desktopRatio: computed.desktopRatio,
      mobileBasePx: config.mobileBasePx,
      mobileRatio: computed.mobileRatio,
      minViewportPx: config.minViewportPx,
      maxViewportPx: config.maxViewportPx,
      namingPreset: config.namingPreset,
    },
  };

  return JSON.stringify(doc, null, 2);
}

export function generateExport(
  format: ExportFormatId,
  config: TypeScaleConfig,
  computed: ComputedScale,
): { code: string; filename: string; mimeType: string } {
  switch (format) {
    case 'css':
      return {
        code: generateCssExport(config, computed),
        filename: 'type-scale.css',
        mimeType: 'text/css',
      };
    case 'tailwind':
      return {
        code: generateTailwindV4Export(config, computed),
        filename: 'type-scale-tailwind.css',
        mimeType: 'text/css',
      };
    case 'scss':
      return {
        code: generateScssExport(config, computed),
        filename: 'type-scale.scss',
        mimeType: 'text/x-scss',
      };
    case 'tokens':
      return {
        code: generateDesignTokensJson(config, computed),
        filename: 'type-scale.tokens.json',
        mimeType: 'application/json',
      };
  }
}

export function getUtf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}
