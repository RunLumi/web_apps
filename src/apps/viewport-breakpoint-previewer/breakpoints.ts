export type FrameworkId = 'tailwind' | 'bootstrap' | 'material' | 'custom';
export type TemplateId = 'dashboard' | 'editorial' | 'catalog' | 'pricing';
export type SnippetFormat = 'media' | 'container' | 'tailwind';
export type DprValue = 1 | 2 | 3;
export type Orientation = 'portrait' | 'landscape' | 'square';
export type DeviceKind = 'mobile' | 'tablet' | 'desktop';

export type BreakpointTier = {
  id: string;
  label: string;
  minWidth: number;
  color: string;
};

export type CustomBreakpointDraft = {
  id: string;
  label: string;
  minWidth: number;
};

export type DevicePreset = {
  id: string;
  width: number;
  height: number;
  dpr: DprValue;
  kind: DeviceKind;
};

export type ViewportRangeInfo = {
  tier: BreakpointTier;
  index: number;
  minWidth: number;
  maxWidth: number | null;
  minQuery: string;
  rangeQuery: string;
  isActive: boolean;
  isMatched: boolean;
  distancePx: number;
};

export type ActiveBreakpointSummary = {
  active: BreakpointTier;
  activeIndex: number;
  activeMaxWidth: number | null;
  activeRangeCss: string;
  prev: BreakpointTier | null;
  distanceToPrevPx: number | null;
  next: BreakpointTier | null;
  distanceToNextPx: number | null;
  tiers: ViewportRangeInfo[];
};

export type AspectRatioInfo = {
  gcd: number;
  exactLabel: string;
  displayLabel: string;
  decimal: number;
  isApproximate: boolean;
};

export type TemplateLayout = {
  template: TemplateId;
  width: number;
  /** Number of primary content cards/columns per row */
  columns: number;
  /** Whether a secondary sidebar is shown inline vs collapsed */
  sidebarMode: 'inline' | 'collapsed' | 'hidden';
  /** Number of KPI cards per row (dashboard) or filter items */
  kpiColumns: number;
  /** Reading measure cap in px (editorial) */
  readingMeasurePx: number;
  /** Horizontal canvas padding in px */
  paddingPx: number;
  /** Grid gap in px */
  gapPx: number;
  /** Hero aspect ratio label */
  heroAspect: string;
  /** Whether nav links appear inline in top header */
  navInline: boolean;
  /** Compact density indicator */
  density: 'compact' | 'comfortable' | 'spacious';
  /** Whether dashboard chart and table render side by side */
  splitAnalytics: boolean;
  /** Whether filter bar is inline vs stacked */
  inlineFilters: boolean;
};

export type DimensionErrors = {
  width: boolean;
  height: boolean;
};

export type CustomBreakpointErrors = {
  duplicateLabels: string[];
  invalidLabels: string[];
  outOfRangeIds: string[];
  duplicateWidths: number[];
};

export const WIDTH_MIN = 280;
export const WIDTH_MAX = 2000;
export const HEIGHT_MIN = 320;
export const HEIGHT_MAX = 1440;
export const CUSTOM_BP_MIN = 200;
export const CUSTOM_BP_MAX = 2400;
export const RULER_MAX = 1920;

export const DEFAULT_FRAMEWORK: FrameworkId = 'tailwind';
export const DEFAULT_TEMPLATE: TemplateId = 'dashboard';
export const DEFAULT_WIDTH = 1024;
export const DEFAULT_HEIGHT = 768;
export const DEFAULT_DPR: DprValue = 2;
export const DEFAULT_SNIPPET: SnippetFormat = 'media';

export const TIER_COLORS: readonly string[] = [
  '#64748b',
  '#2563eb',
  '#0891b2',
  '#16a34a',
  '#d97706',
  '#9333ea',
];

export const FRAMEWORK_ORDER: readonly FrameworkId[] = [
  'tailwind',
  'bootstrap',
  'material',
  'custom',
];

export const TEMPLATE_ORDER: readonly TemplateId[] = [
  'dashboard',
  'editorial',
  'catalog',
  'pricing',
];

export const SNIPPET_ORDER: readonly SnippetFormat[] = ['media', 'container', 'tailwind'];

export const DPR_OPTIONS: readonly DprValue[] = [1, 2, 3];

export const FRAMEWORK_TIERS: Record<Exclude<FrameworkId, 'custom'>, readonly BreakpointTier[]> = {
  tailwind: [
    { id: 'base', label: 'base', minWidth: 0, color: TIER_COLORS[0] },
    { id: 'sm', label: 'sm', minWidth: 640, color: TIER_COLORS[1] },
    { id: 'md', label: 'md', minWidth: 768, color: TIER_COLORS[2] },
    { id: 'lg', label: 'lg', minWidth: 1024, color: TIER_COLORS[3] },
    { id: 'xl', label: 'xl', minWidth: 1280, color: TIER_COLORS[4] },
    { id: '2xl', label: '2xl', minWidth: 1536, color: TIER_COLORS[5] },
  ],
  bootstrap: [
    { id: 'xs', label: 'xs', minWidth: 0, color: TIER_COLORS[0] },
    { id: 'sm', label: 'sm', minWidth: 576, color: TIER_COLORS[1] },
    { id: 'md', label: 'md', minWidth: 768, color: TIER_COLORS[2] },
    { id: 'lg', label: 'lg', minWidth: 992, color: TIER_COLORS[3] },
    { id: 'xl', label: 'xl', minWidth: 1200, color: TIER_COLORS[4] },
    { id: 'xxl', label: 'xxl', minWidth: 1400, color: TIER_COLORS[5] },
  ],
  material: [
    { id: 'compact', label: 'compact', minWidth: 0, color: TIER_COLORS[0] },
    { id: 'medium', label: 'medium', minWidth: 600, color: TIER_COLORS[1] },
    { id: 'expanded', label: 'expanded', minWidth: 840, color: TIER_COLORS[2] },
    { id: 'large', label: 'large', minWidth: 1200, color: TIER_COLORS[3] },
    { id: 'extra-large', label: 'extra-large', minWidth: 1600, color: TIER_COLORS[5] },
  ],
};

export const DEFAULT_CUSTOM_BREAKPOINTS: readonly CustomBreakpointDraft[] = [
  { id: 'bp1', label: 'sm', minWidth: 640 },
  { id: 'bp2', label: 'md', minWidth: 768 },
  { id: 'bp3', label: 'lg', minWidth: 1024 },
  { id: 'bp4', label: 'xl', minWidth: 1280 },
  { id: 'bp5', label: '2xl', minWidth: 1536 },
];

export const DEVICE_PRESETS: readonly DevicePreset[] = [
  { id: 'compact-phone', width: 320, height: 568, dpr: 2, kind: 'mobile' },
  { id: 'iphone-se', width: 375, height: 667, dpr: 2, kind: 'mobile' },
  { id: 'modern-phone', width: 390, height: 844, dpr: 3, kind: 'mobile' },
  { id: 'large-phone', width: 430, height: 932, dpr: 3, kind: 'mobile' },
  { id: 'tablet-portrait', width: 768, height: 1024, dpr: 2, kind: 'tablet' },
  { id: 'tablet-landscape', width: 1024, height: 768, dpr: 2, kind: 'tablet' },
  { id: 'laptop', width: 1280, height: 800, dpr: 2, kind: 'desktop' },
  { id: 'desktop', width: 1440, height: 900, dpr: 1, kind: 'desktop' },
  { id: 'ultrawide', width: 1920, height: 1080, dpr: 1, kind: 'desktop' },
];

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function validateDimensions(width: number, height: number): DimensionErrors {
  return {
    width: !Number.isFinite(width) || width < WIDTH_MIN || width > WIDTH_MAX,
    height: !Number.isFinite(height) || height < HEIGHT_MIN || height > HEIGHT_MAX,
  };
}

export function hasDimensionErrors(errors: DimensionErrors): boolean {
  return errors.width || errors.height;
}

export function validateCustomBreakpoints(
  drafts: readonly CustomBreakpointDraft[],
): CustomBreakpointErrors {
  const seenLabels = new Map<string, number>();
  const seenWidths = new Map<number, number>();
  const invalidLabels: string[] = [];
  const outOfRangeIds: string[] = [];

  for (const draft of drafts) {
    const cleanLabel = draft.label.trim();
    if (!cleanLabel || !/^[a-zA-Z0-9_-]{1,16}$/.test(cleanLabel)) {
      invalidLabels.push(draft.id);
    } else {
      const lower = cleanLabel.toLowerCase();
      seenLabels.set(lower, (seenLabels.get(lower) ?? 0) + 1);
    }

    if (
      !Number.isFinite(draft.minWidth) ||
      draft.minWidth < CUSTOM_BP_MIN ||
      draft.minWidth > CUSTOM_BP_MAX
    ) {
      outOfRangeIds.push(draft.id);
    } else {
      const rounded = Math.round(draft.minWidth);
      seenWidths.set(rounded, (seenWidths.get(rounded) ?? 0) + 1);
    }
  }

  const duplicateLabels: string[] = [];
  for (const [label, count] of seenLabels.entries()) {
    if (count > 1) duplicateLabels.push(label);
  }

  const duplicateWidths: number[] = [];
  for (const [w, count] of seenWidths.entries()) {
    if (count > 1) duplicateWidths.push(w);
  }

  return { duplicateLabels, invalidLabels, outOfRangeIds, duplicateWidths };
}

export function hasCustomBreakpointErrors(errors: CustomBreakpointErrors): boolean {
  return (
    errors.duplicateLabels.length > 0 ||
    errors.invalidLabels.length > 0 ||
    errors.outOfRangeIds.length > 0 ||
    errors.duplicateWidths.length > 0
  );
}

export function getFrameworkTiers(
  framework: FrameworkId,
  customDrafts: readonly CustomBreakpointDraft[] = DEFAULT_CUSTOM_BREAKPOINTS,
): BreakpointTier[] {
  if (framework !== 'custom') {
    return FRAMEWORK_TIERS[framework].map((tier) => ({ ...tier }));
  }

  const validDrafts: CustomBreakpointDraft[] = customDrafts.filter(
    (d) =>
      d.label.trim().length > 0 &&
      Number.isFinite(d.minWidth) &&
      d.minWidth >= CUSTOM_BP_MIN &&
      d.minWidth <= CUSTOM_BP_MAX,
  );

  const sorted: CustomBreakpointDraft[] = [...validDrafts].sort((a, b) => a.minWidth - b.minWidth);
  const deduped: CustomBreakpointDraft[] = [];
  const usedWidths = new Set<number>();
  for (const d of sorted) {
    const rounded = Math.round(d.minWidth);
    if (usedWidths.has(rounded)) continue;
    usedWidths.add(rounded);
    deduped.push({ id: d.id, label: d.label.trim(), minWidth: rounded });
  }

  const baseTier: BreakpointTier = {
    id: 'base',
    label: 'base',
    minWidth: 0,
    color: TIER_COLORS[0],
  };

  const extraTiers: BreakpointTier[] = deduped.map((d, idx) => ({
    id: d.id,
    label: d.label,
    minWidth: d.minWidth,
    color: TIER_COLORS[(idx + 1) % TIER_COLORS.length],
  }));

  return [baseTier, ...extraTiers];
}

export function formatRangeCss(minWidth: number, maxWidth: number | null): string {
  if (minWidth <= 0 && maxWidth !== null) {
    return `(max-width: ${maxWidth}px)`;
  }
  if (minWidth > 0 && maxWidth !== null) {
    return `(min-width: ${minWidth}px) and (max-width: ${maxWidth}px)`;
  }
  if (minWidth > 0) {
    return `(min-width: ${minWidth}px)`;
  }
  return '(all widths)';
}

export function matchActiveBreakpoint(
  width: number,
  tiers: readonly BreakpointTier[],
): ActiveBreakpointSummary {
  const safeTiers: BreakpointTier[] =
    tiers.length > 0
      ? [...tiers].sort((a, b) => a.minWidth - b.minWidth)
      : [{ id: 'base', label: 'base', minWidth: 0, color: TIER_COLORS[0] }];

  const safeWidth = Math.max(0, Math.round(Number.isFinite(width) ? width : 0));

  let activeIndex = 0;
  for (let i = 0; i < safeTiers.length; i++) {
    if (safeWidth >= safeTiers[i].minWidth) {
      activeIndex = i;
    }
  }

  const active = safeTiers[activeIndex];
  const prev = activeIndex > 0 ? safeTiers[activeIndex - 1] : null;
  const next = activeIndex < safeTiers.length - 1 ? safeTiers[activeIndex + 1] : null;
  const activeMaxWidth = next ? next.minWidth - 1 : null;

  const rangeInfos: ViewportRangeInfo[] = safeTiers.map((tier, index) => {
    const tierNext = index < safeTiers.length - 1 ? safeTiers[index + 1] : null;
    const maxWidth = tierNext ? tierNext.minWidth - 1 : null;
    const minQuery = tier.minWidth === 0 ? 'all' : `(min-width: ${tier.minWidth}px)`;
    const rangeQuery = formatRangeCss(tier.minWidth, maxWidth);
    const isActive = index === activeIndex;
    const isMatched = safeWidth >= tier.minWidth;
    let distancePx = 0;
    if (index > activeIndex) {
      distancePx = tier.minWidth - safeWidth;
    } else if (index < activeIndex && maxWidth !== null) {
      distancePx = maxWidth - safeWidth;
    } else {
      distancePx = safeWidth - tier.minWidth;
    }

    return {
      tier,
      index,
      minWidth: tier.minWidth,
      maxWidth,
      minQuery,
      rangeQuery,
      isActive,
      isMatched,
      distancePx,
    };
  });

  return {
    active,
    activeIndex,
    activeMaxWidth,
    activeRangeCss: formatRangeCss(active.minWidth, activeMaxWidth),
    prev,
    distanceToPrevPx: prev ? safeWidth - active.minWidth : null,
    next,
    distanceToNextPx: next ? next.minWidth - safeWidth : null,
    tiers: rangeInfos,
  };
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const temp = y;
    y = x % y;
    x = temp;
  }
  return x || 1;
}

const KNOWN_RATIOS: readonly { label: string; value: number }[] = [
  { label: '1:1', value: 1 },
  { label: '5:4', value: 5 / 4 },
  { label: '4:3', value: 4 / 3 },
  { label: '3:2', value: 3 / 2 },
  { label: '16:10', value: 16 / 10 },
  { label: '16:9', value: 16 / 9 },
  { label: '21:9', value: 21 / 9 },
  { label: '4:5', value: 4 / 5 },
  { label: '3:4', value: 3 / 4 },
  { label: '2:3', value: 2 / 3 },
  { label: '10:16', value: 10 / 16 },
  { label: '9:16', value: 9 / 16 },
  { label: '9:19.5', value: 9 / 19.5 },
  { label: '19.5:9', value: 19.5 / 9 },
  { label: '9:20', value: 9 / 20 },
  { label: '20:9', value: 20 / 9 },
  { label: '9:21', value: 9 / 21 },
];

export function computeAspectRatio(width: number, height: number): AspectRatioInfo {
  const safeW = Math.max(1, Math.round(Number.isFinite(width) ? width : 1));
  const safeH = Math.max(1, Math.round(Number.isFinite(height) ? height : 1));
  const divisor = gcd(safeW, safeH);
  const exactW = safeW / divisor;
  const exactH = safeH / divisor;
  const exactLabel = `${exactW}:${exactH}`;
  const decimal = safeW / safeH;

  // If exact GCD ratio is already clean (both sides <= 32), use it directly.
  if (exactW <= 32 && exactH <= 32) {
    return { gcd: divisor, exactLabel, displayLabel: exactLabel, decimal, isApproximate: false };
  }

  // Otherwise snap to a recognizable device ratio if within 1.5%.
  let bestLabel = exactLabel;
  let bestDiff = Number.POSITIVE_INFINITY;
  for (const candidate of KNOWN_RATIOS) {
    const diff = Math.abs(decimal - candidate.value) / candidate.value;
    if (diff < bestDiff) {
      bestDiff = diff;
      bestLabel = candidate.label;
    }
  }

  if (bestDiff <= 0.015) {
    return {
      gcd: divisor,
      exactLabel,
      displayLabel: bestLabel,
      decimal,
      isApproximate: true,
    };
  }

  // Fallback to normalized decimal ratio based on shorter side = 9 or 1
  if (safeW >= safeH) {
    const normalized = Math.round((safeW / safeH) * 100) / 100;
    return {
      gcd: divisor,
      exactLabel,
      displayLabel: `${normalized}:1`,
      decimal,
      isApproximate: true,
    };
  }
  const normalized = Math.round((safeH / safeW) * 100) / 100;
  return {
    gcd: divisor,
    exactLabel,
    displayLabel: `1:${normalized}`,
    decimal,
    isApproximate: true,
  };
}

export function getOrientation(width: number, height: number): Orientation {
  if (width > height) return 'landscape';
  if (height > width) return 'portrait';
  return 'square';
}

export function rotateDimensions(width: number, height: number): { width: number; height: number } {
  return {
    width: Math.round(clamp(height, WIDTH_MIN, WIDTH_MAX)),
    height: Math.round(clamp(width, HEIGHT_MIN, HEIGHT_MAX)),
  };
}

export function computePhysicalResolution(
  width: number,
  height: number,
  dpr: DprValue,
): { width: number; height: number; totalPixels: number; megapixels: number } {
  const pw = Math.round(width * dpr);
  const ph = Math.round(height * dpr);
  const totalPixels = pw * ph;
  return {
    width: pw,
    height: ph,
    totalPixels,
    megapixels: totalPixels / 1_000_000,
  };
}

export function computeFitScale(
  viewportWidth: number,
  availableWidth: number,
  mode: 'fit' | 'actual',
): number {
  if (mode === 'actual') return 1;
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) return 1;
  if (!Number.isFinite(availableWidth) || availableWidth <= 0) return 1;
  const raw = availableWidth / viewportWidth;
  return Math.min(1, Math.max(0.15, raw));
}

export function computeRulerPercent(px: number, rulerMax = RULER_MAX): number {
  return clamp((px / rulerMax) * 100, 0, 100);
}

export function rulerPositionToWidth(ratio: number, rulerMax = RULER_MAX): number {
  const safeRatio = clamp(ratio, 0, 1);
  return Math.round(clamp(safeRatio * rulerMax, WIDTH_MIN, WIDTH_MAX));
}

export function findMatchingPreset(
  width: number,
  height: number,
): { preset: DevicePreset; rotated: boolean } | null {
  for (const preset of DEVICE_PRESETS) {
    if (preset.width === width && preset.height === height) {
      return { preset, rotated: false };
    }
    if (preset.height === width && preset.width === height) {
      return { preset, rotated: true };
    }
  }
  return null;
}

export function getTemplateLayout(template: TemplateId, width: number): TemplateLayout {
  const w = Math.max(280, Math.round(width));

  if (template === 'dashboard') {
    const sidebarMode = w >= 1024 ? 'inline' : w >= 640 ? 'collapsed' : 'hidden';
    const kpiColumns = w >= 1200 ? 4 : w >= 640 ? 2 : 1;
    const splitAnalytics = w >= 960;
    return {
      template,
      width: w,
      columns: kpiColumns,
      sidebarMode,
      kpiColumns,
      readingMeasurePx: w,
      paddingPx: w >= 1024 ? 24 : w >= 640 ? 18 : 14,
      gapPx: w >= 1024 ? 16 : 12,
      heroAspect: w >= 1024 ? '16:6' : '16:9',
      navInline: w >= 768,
      density: w >= 1280 ? 'spacious' : w >= 768 ? 'comfortable' : 'compact',
      splitAnalytics,
      inlineFilters: w >= 768,
    };
  }

  if (template === 'editorial') {
    const sidebarMode = w >= 1024 ? 'inline' : 'hidden';
    const readingMeasurePx = w >= 1280 ? 700 : w >= 768 ? 640 : w - 28;
    return {
      template,
      width: w,
      columns: sidebarMode === 'inline' ? 2 : 1,
      sidebarMode,
      kpiColumns: w >= 768 ? 3 : 1,
      readingMeasurePx,
      paddingPx: w >= 1024 ? 32 : w >= 640 ? 24 : 16,
      gapPx: w >= 1024 ? 28 : 16,
      heroAspect: w >= 1024 ? '21:9' : w >= 640 ? '16:9' : '4:3',
      navInline: w >= 640,
      density: w >= 1024 ? 'spacious' : w >= 640 ? 'comfortable' : 'compact',
      splitAnalytics: w >= 1024,
      inlineFilters: w >= 640,
    };
  }

  if (template === 'catalog') {
    const columns = w >= 1280 ? 4 : w >= 960 ? 3 : w >= 560 ? 2 : 1;
    const sidebarMode = w >= 1024 ? 'inline' : 'hidden';
    return {
      template,
      width: w,
      columns,
      sidebarMode,
      kpiColumns: columns,
      readingMeasurePx: w,
      paddingPx: w >= 1024 ? 24 : w >= 640 ? 18 : 14,
      gapPx: w >= 1024 ? 16 : 12,
      heroAspect: '4:3',
      navInline: w >= 768,
      density: w >= 1280 ? 'spacious' : w >= 768 ? 'comfortable' : 'compact',
      splitAnalytics: false,
      inlineFilters: w >= 640,
    };
  }

  // pricing
  const columns = w >= 960 ? 3 : w >= 640 ? 2 : 1;
  return {
    template,
    width: w,
    columns,
    sidebarMode: 'hidden',
    kpiColumns: columns,
    readingMeasurePx: Math.min(w, 1120),
    paddingPx: w >= 1024 ? 28 : w >= 640 ? 20 : 14,
    gapPx: w >= 1024 ? 20 : 14,
    heroAspect: '16:9',
    navInline: w >= 768,
    density: w >= 1200 ? 'spacious' : w >= 768 ? 'comfortable' : 'compact',
    splitAnalytics: w >= 768,
    inlineFilters: w >= 640,
  };
}

export function getSnippetFileExtension(format: SnippetFormat): string {
  if (format === 'tailwind') return 'css';
  return 'css';
}

export function generateSnippet(
  format: SnippetFormat,
  framework: FrameworkId,
  width: number,
  tiers: readonly BreakpointTier[],
  template: TemplateId,
): string {
  const safeTiers: BreakpointTier[] = [...tiers].sort((a, b) => a.minWidth - b.minWidth);
  const summary = matchActiveBreakpoint(width, safeTiers);
  const layout = getTemplateLayout(template, width);
  const fwLabel =
    framework === 'tailwind'
      ? 'Tailwind CSS v4'
      : framework === 'bootstrap'
        ? 'Bootstrap 5'
        : framework === 'material'
          ? 'Material 3 / CSS Common'
          : 'Custom';

  if (format === 'media') {
    const lines: string[] = [
      `/* ${fwLabel} — Active: ${summary.active.label} (${width}px) */`,
      `.layout-grid {`,
      `  display: grid;`,
      `  grid-template-columns: repeat(1, minmax(0, 1fr));`,
      `  gap: ${layout.gapPx}px;`,
      `}`,
      ``,
      `/* Exact active range */`,
      `@media ${summary.activeRangeCss} {`,
      `  .layout-grid {`,
      `    grid-template-columns: repeat(${layout.columns}, minmax(0, 1fr));`,
      `  }`,
      `}`,
      ``,
      `/* Mobile-first tier scale */`,
    ];

    for (const tier of safeTiers) {
      if (tier.minWidth === 0) continue;
      const tierLayout = getTemplateLayout(template, tier.minWidth);
      const marker = tier.id === summary.active.id ? ' /* active */' : '';
      lines.push(`@media (min-width: ${tier.minWidth}px) {${marker}`);
      lines.push(`  .layout-grid {`);
      lines.push(`    grid-template-columns: repeat(${tierLayout.columns}, minmax(0, 1fr));`);
      lines.push(`    padding-inline: ${tierLayout.paddingPx}px;`);
      lines.push(`  }`);
      lines.push(`}`);
    }

    return lines.join('\n');
  }

  if (format === 'container') {
    const lines: string[] = [
      `/* ${fwLabel} Container Queries — Active: ${summary.active.label} (${width}px) */`,
      `.preview-shell {`,
      `  container-type: inline-size;`,
      `  container-name: layout;`,
      `}`,
      ``,
      `.layout-grid {`,
      `  display: grid;`,
      `  grid-template-columns: repeat(1, minmax(0, 1fr));`,
      `  gap: ${layout.gapPx}px;`,
      `}`,
      ``,
    ];

    for (const tier of safeTiers) {
      if (tier.minWidth === 0) continue;
      const tierLayout = getTemplateLayout(template, tier.minWidth);
      const marker = tier.id === summary.active.id ? ' /* active */' : '';
      lines.push(`@container layout (min-width: ${tier.minWidth}px) {${marker}`);
      lines.push(`  .layout-grid {`);
      lines.push(`    grid-template-columns: repeat(${tierLayout.columns}, minmax(0, 1fr));`);
      lines.push(`    gap: ${tierLayout.gapPx}px;`);
      lines.push(`  }`);
      lines.push(`}`);
    }

    return lines.join('\n');
  }

  // Tailwind CSS snippet (including @theme custom breakpoints for v4!)
  const themeLines: string[] = [];
  if (framework === 'custom' || framework === 'bootstrap' || framework === 'material') {
    themeLines.push(`/* Tailwind CSS v4 @theme mapping (${fwLabel}) */`);
    themeLines.push(`@theme {`);
    for (const tier of safeTiers) {
      if (tier.minWidth === 0) continue;
      const rem = Number((tier.minWidth / 16).toFixed(4));
      themeLines.push(`  --breakpoint-${tier.label}: ${rem}rem; /* ${tier.minWidth}px */`);
    }
    themeLines.push(`}`);
    themeLines.push(``);
  } else {
    themeLines.push(`/* Tailwind CSS v4 utility classes — Active: ${summary.active.label} (${width}px) */`);
  }

  const classTokens: string[] = ['grid', 'grid-cols-1'];
  let prevCols = 1;
  for (const tier of safeTiers) {
    if (tier.minWidth === 0) continue;
    const tierLayout = getTemplateLayout(template, tier.minWidth);
    if (tierLayout.columns !== prevCols) {
      classTokens.push(`${tier.label}:grid-cols-${tierLayout.columns}`);
      prevCols = tierLayout.columns;
    }
  }
  const gapClass = layout.gapPx >= 20 ? 'gap-5' : layout.gapPx >= 16 ? 'gap-4' : 'gap-3';
  const padClass = layout.paddingPx >= 28 ? 'p-7' : layout.paddingPx >= 20 ? 'p-5' : 'p-4';
  classTokens.push(gapClass, padClass);

  const lines: string[] = [
    ...themeLines,
    `/* Markup classes for ${template} (${summary.active.label} = ${layout.columns} col) */`,
    `/* <div class="${classTokens.join(' ')}"> */`,
    ``,
    `@layer components {`,
    `  .layout-grid {`,
    `    display: grid;`,
    `    gap: ${layout.gapPx}px;`,
    `    padding: ${layout.paddingPx}px;`,
    `    grid-template-columns: repeat(${layout.columns}, minmax(0, 1fr));`,
    `  }`,
    `}`,
  ];

  return lines.join('\n');
}

export function computeScaleSummary(tiers: readonly BreakpointTier[]): {
  minThreshold: number;
  maxThreshold: number;
  totalTiers: number;
} {
  const widths: number[] = tiers.map((t) => t.minWidth);
  const minThreshold = widths.reduce((acc, v) => (v < acc ? v : acc), widths[0] ?? 0);
  const maxThreshold = widths.reduce((acc, v) => (v > acc ? v : acc), widths[0] ?? 0);
  return { minThreshold, maxThreshold, totalTiers: tiers.length };
}
