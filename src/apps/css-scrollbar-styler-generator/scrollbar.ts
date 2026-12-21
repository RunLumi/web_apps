export type ScrollbarWidthMode = 'auto' | 'thin' | 'none';
export type ScrollbarGutterMode = 'auto' | 'stable' | 'stable both-edges';
export type CompatibilityMode = 'supports-guard' | 'universal';
export type ExportTab = 'cross-browser' | 'standard' | 'webkit' | 'tailwind';
export type PreviewBackdrop = 'light' | 'dark';

export type PresetId =
  | 'minimal-light'
  | 'obsidian-dark'
  | 'floating-pill'
  | 'thin-editorial'
  | 'ocean-glass'
  | 'high-contrast'
  | 'retro-os'
  | 'hidden';

export type ScrollbarConfig = {
  selector: string;
  compatibilityMode: CompatibilityMode;
  standardWidth: ScrollbarWidthMode;
  scrollbarGutter: ScrollbarGutterMode;
  webkitSize: number;
  thumbColor: string;
  thumbHoverColor: string;
  thumbActiveColor: string;
  trackColor: string;
  trackTransparent: boolean;
  thumbRadius: number;
  trackRadius: number;
  thumbBorderWidth: number;
  thumbBorderColor: string;
  thumbBorderMatchesTrack: boolean;
  hideButtons: boolean;
  styleCorner: boolean;
  tailwindUtilityName: string;
  presetId: PresetId | 'custom';
};

export type PresetDefinition = {
  id: PresetId;
  backdrop: PreviewBackdrop;
  values: Omit<ScrollbarConfig, 'selector' | 'compatibilityMode' | 'tailwindUtilityName' | 'presetId'>;
};

export type ContrastStatus = 'strong' | 'pass' | 'fail';

export type ContrastCheckResult = {
  ratio: number;
  status: ContrastStatus;
};

export type ContrastSummary = {
  thumbVsTrack: ContrastCheckResult;
  hoverVsTrack: ContrastCheckResult;
  activeVsTrack: ContrastCheckResult;
  effectiveTrackHex: string;
  allPass: boolean;
};

export type BrowserSupportState = 'full' | 'standard' | 'partial' | 'overlay';

export type BrowserSupportRow = {
  id: 'chrome' | 'edge' | 'firefox' | 'safari' | 'ios-safari';
  version: string;
  state: BrowserSupportState;
};

export type ValidationErrors = {
  selector?: 'invalidSelector';
  tailwindUtilityName?: 'invalidUtilityName';
  thumbColor?: 'invalidHexColor';
  thumbHoverColor?: 'invalidHexColor';
  thumbActiveColor?: 'invalidHexColor';
  trackColor?: 'invalidHexColor';
  thumbBorderColor?: 'invalidHexColor';
  webkitSize?: 'invalidSizeBounds';
  thumbRadius?: 'invalidRadiusBounds';
  trackRadius?: 'invalidRadiusBounds';
  thumbBorderWidth?: 'invalidBorderBounds';
};

export type GeneratedBundle = {
  crossBrowser: string;
  standard: string;
  webkit: string;
  tailwind: string;
  stats: Record<
    ExportTab,
    {
      bytes: number;
      gzipEstimate: number;
      lines: number;
    }
  >;
  contrast: ContrastSummary;
  browsers: BrowserSupportRow[];
  errors: ValidationErrors;
  isValid: boolean;
};

export const BOUNDS = {
  webkitSize: { min: 4, max: 24 },
  thumbRadius: { min: 0, max: 12 },
  trackRadius: { min: 0, max: 12 },
  thumbBorderWidth: { min: 0, max: 6 },
  selectorMaxLen: 64,
  utilityMaxLen: 40,
} as const;

export const BACKDROP_HEX: Record<PreviewBackdrop, string> = {
  light: '#ffffff',
  dark: '#0f172a',
};

export const PRESETS: readonly PresetDefinition[] = [
  {
    id: 'minimal-light',
    backdrop: 'light',
    values: {
      standardWidth: 'thin',
      scrollbarGutter: 'auto',
      webkitSize: 10,
      thumbColor: '#64748b',
      thumbHoverColor: '#475569',
      thumbActiveColor: '#334155',
      trackColor: '#f1f5f9',
      trackTransparent: false,
      thumbRadius: 8,
      trackRadius: 8,
      thumbBorderWidth: 2,
      thumbBorderColor: '#f1f5f9',
      thumbBorderMatchesTrack: true,
      hideButtons: true,
      styleCorner: true,
    },
  },
  {
    id: 'obsidian-dark',
    backdrop: 'dark',
    values: {
      standardWidth: 'thin',
      scrollbarGutter: 'stable',
      webkitSize: 10,
      thumbColor: '#64748b',
      thumbHoverColor: '#94a3b8',
      thumbActiveColor: '#cbd5e1',
      trackColor: '#0f172a',
      trackTransparent: false,
      thumbRadius: 8,
      trackRadius: 0,
      thumbBorderWidth: 2,
      thumbBorderColor: '#0f172a',
      thumbBorderMatchesTrack: true,
      hideButtons: true,
      styleCorner: true,
    },
  },
  {
    id: 'floating-pill',
    backdrop: 'light',
    values: {
      standardWidth: 'thin',
      scrollbarGutter: 'stable',
      webkitSize: 12,
      thumbColor: '#4f46e5',
      thumbHoverColor: '#4338ca',
      thumbActiveColor: '#3730a3',
      trackColor: '#eef2ff',
      trackTransparent: false,
      thumbRadius: 10,
      trackRadius: 10,
      thumbBorderWidth: 3,
      thumbBorderColor: '#eef2ff',
      thumbBorderMatchesTrack: true,
      hideButtons: true,
      styleCorner: true,
    },
  },
  {
    id: 'thin-editorial',
    backdrop: 'light',
    values: {
      standardWidth: 'thin',
      scrollbarGutter: 'auto',
      webkitSize: 6,
      thumbColor: '#78716c',
      thumbHoverColor: '#57534e',
      thumbActiveColor: '#44403c',
      trackColor: '#fafaf9',
      trackTransparent: false,
      thumbRadius: 6,
      trackRadius: 0,
      thumbBorderWidth: 0,
      thumbBorderColor: '#fafaf9',
      thumbBorderMatchesTrack: true,
      hideButtons: true,
      styleCorner: true,
    },
  },
  {
    id: 'ocean-glass',
    backdrop: 'light',
    values: {
      standardWidth: 'thin',
      scrollbarGutter: 'stable',
      webkitSize: 11,
      thumbColor: '#0284c7',
      thumbHoverColor: '#0369a1',
      thumbActiveColor: '#075985',
      trackColor: '#e0f2fe',
      trackTransparent: false,
      thumbRadius: 10,
      trackRadius: 10,
      thumbBorderWidth: 2,
      thumbBorderColor: '#e0f2fe',
      thumbBorderMatchesTrack: true,
      hideButtons: true,
      styleCorner: true,
    },
  },
  {
    id: 'high-contrast',
    backdrop: 'light',
    values: {
      standardWidth: 'auto',
      scrollbarGutter: 'stable',
      webkitSize: 16,
      thumbColor: '#111827',
      thumbHoverColor: '#000000',
      thumbActiveColor: '#1d4ed8',
      trackColor: '#ffffff',
      trackTransparent: false,
      thumbRadius: 2,
      trackRadius: 0,
      thumbBorderWidth: 2,
      thumbBorderColor: '#ffffff',
      thumbBorderMatchesTrack: true,
      hideButtons: false,
      styleCorner: true,
    },
  },
  {
    id: 'retro-os',
    backdrop: 'light',
    values: {
      standardWidth: 'auto',
      scrollbarGutter: 'auto',
      webkitSize: 16,
      thumbColor: '#6b7280',
      thumbHoverColor: '#4b5563',
      thumbActiveColor: '#374151',
      trackColor: '#e5e7eb',
      trackTransparent: false,
      thumbRadius: 0,
      trackRadius: 0,
      thumbBorderWidth: 2,
      thumbBorderColor: '#ffffff',
      thumbBorderMatchesTrack: false,
      hideButtons: false,
      styleCorner: true,
    },
  },
  {
    id: 'hidden',
    backdrop: 'light',
    values: {
      standardWidth: 'none',
      scrollbarGutter: 'auto',
      webkitSize: 4,
      thumbColor: '#64748b',
      thumbHoverColor: '#475569',
      thumbActiveColor: '#334155',
      trackColor: '#f1f5f9',
      trackTransparent: true,
      thumbRadius: 0,
      trackRadius: 0,
      thumbBorderWidth: 0,
      thumbBorderColor: '#f1f5f9',
      thumbBorderMatchesTrack: true,
      hideButtons: true,
      styleCorner: true,
    },
  },
];

export function getPreset(id: PresetId): PresetDefinition {
  const found = PRESETS.find((preset) => preset.id === id);
  return found ?? PRESETS[0];
}

export function createDefaultConfig(): ScrollbarConfig {
  const first = PRESETS[0];
  return {
    selector: '.custom-scroll',
    compatibilityMode: 'supports-guard',
    tailwindUtilityName: 'scrollbar-custom',
    presetId: first.id,
    ...first.values,
  };
}

export function applyPreset(current: ScrollbarConfig, id: PresetId): ScrollbarConfig {
  const preset = getPreset(id);
  return {
    ...current,
    ...preset.values,
    presetId: preset.id,
  };
}

const HEX_PATTERN = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const UTILITY_PATTERN = /^[a-z][a-z0-9-]{0,39}$/;
const SELECTOR_SAFE_PATTERN = /^[.#*:a-zA-Z\[][a-zA-Z0-9_\-.#:*[\]="'~|^$()\s>+,]*$/;
const FORBIDDEN_SELECTOR_CHARS = /[{};<>\\/`]/;

export function isValidHexColor(value: string): boolean {
  return HEX_PATTERN.test(value.trim());
}

export function normalizeHex6(value: string, fallback = '#64748b'): string {
  const trimmed = value.trim().toLowerCase();
  if (!HEX_PATTERN.test(trimmed)) return fallback;
  if (trimmed.length === 4) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return trimmed;
}

export function sanitizeSelector(raw: string): string {
  const compact = raw.replace(/\s+/g, ' ').trim();
  if (!compact || compact.length > BOUNDS.selectorMaxLen) return '';
  if (FORBIDDEN_SELECTOR_CHARS.test(compact)) return '';
  if (!SELECTOR_SAFE_PATTERN.test(compact)) return '';
  return compact;
}

export function isValidSelector(raw: string): boolean {
  return sanitizeSelector(raw).length > 0;
}

export function splitSelectors(sanitized: string): string[] {
  return sanitized
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

export function isValidUtilityName(raw: string): boolean {
  return UTILITY_PATTERN.test(raw.trim());
}

export function sanitizeUtilityName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[^a-z]+/, '')
    .slice(0, BOUNDS.utilityMaxLen);
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function validateConfig(config: ScrollbarConfig): ValidationErrors {
  const errors: ValidationErrors = {};

  if (!isValidSelector(config.selector)) {
    errors.selector = 'invalidSelector';
  }
  if (!isValidUtilityName(config.tailwindUtilityName)) {
    errors.tailwindUtilityName = 'invalidUtilityName';
  }
  if (!isValidHexColor(config.thumbColor)) {
    errors.thumbColor = 'invalidHexColor';
  }
  if (!isValidHexColor(config.thumbHoverColor)) {
    errors.thumbHoverColor = 'invalidHexColor';
  }
  if (!isValidHexColor(config.thumbActiveColor)) {
    errors.thumbActiveColor = 'invalidHexColor';
  }
  if (!config.trackTransparent && !isValidHexColor(config.trackColor)) {
    errors.trackColor = 'invalidHexColor';
  }
  if (!config.thumbBorderMatchesTrack && config.thumbBorderWidth > 0 && !isValidHexColor(config.thumbBorderColor)) {
    errors.thumbBorderColor = 'invalidHexColor';
  }
  if (
    !Number.isFinite(config.webkitSize) ||
    config.webkitSize < BOUNDS.webkitSize.min ||
    config.webkitSize > BOUNDS.webkitSize.max
  ) {
    errors.webkitSize = 'invalidSizeBounds';
  }
  if (
    !Number.isFinite(config.thumbRadius) ||
    config.thumbRadius < BOUNDS.thumbRadius.min ||
    config.thumbRadius > BOUNDS.thumbRadius.max
  ) {
    errors.thumbRadius = 'invalidRadiusBounds';
  }
  if (
    !Number.isFinite(config.trackRadius) ||
    config.trackRadius < BOUNDS.trackRadius.min ||
    config.trackRadius > BOUNDS.trackRadius.max
  ) {
    errors.trackRadius = 'invalidRadiusBounds';
  }
  if (
    !Number.isFinite(config.thumbBorderWidth) ||
    config.thumbBorderWidth < BOUNDS.thumbBorderWidth.min ||
    config.thumbBorderWidth > BOUNDS.thumbBorderWidth.max
  ) {
    errors.thumbBorderWidth = 'invalidBorderBounds';
  }

  return errors;
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHex6(hex, '#000000');
  const r = parseInt(normalized.slice(1, 3), 16);
  const g = parseInt(normalized.slice(3, 5), 16);
  const b = parseInt(normalized.slice(5, 7), 16);
  return [r, g, b];
}

function channelToLinear(channel: number): number {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function getRelativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export function classifyNonTextContrast(ratio: number): ContrastStatus {
  if (ratio >= 4.5) return 'strong';
  if (ratio >= 3) return 'pass';
  return 'fail';
}

export function evaluateContrast(config: ScrollbarConfig, backdrop: PreviewBackdrop): ContrastSummary {
  const effectiveTrackHex = config.trackTransparent
    ? BACKDROP_HEX[backdrop]
    : normalizeHex6(config.trackColor, BACKDROP_HEX[backdrop]);
  const thumbHex = normalizeHex6(config.thumbColor, '#64748b');
  const hoverHex = normalizeHex6(config.thumbHoverColor, '#475569');
  const activeHex = normalizeHex6(config.thumbActiveColor, '#334155');

  const thumbRatio = getContrastRatio(thumbHex, effectiveTrackHex);
  const hoverRatio = getContrastRatio(hoverHex, effectiveTrackHex);
  const activeRatio = getContrastRatio(activeHex, effectiveTrackHex);

  const thumbVsTrack: ContrastCheckResult = {
    ratio: thumbRatio,
    status: classifyNonTextContrast(thumbRatio),
  };
  const hoverVsTrack: ContrastCheckResult = {
    ratio: hoverRatio,
    status: classifyNonTextContrast(hoverRatio),
  };
  const activeVsTrack: ContrastCheckResult = {
    ratio: activeRatio,
    status: classifyNonTextContrast(activeRatio),
  };

  return {
    thumbVsTrack,
    hoverVsTrack,
    activeVsTrack,
    effectiveTrackHex,
    allPass:
      thumbVsTrack.status !== 'fail' &&
      hoverVsTrack.status !== 'fail' &&
      activeVsTrack.status !== 'fail',
  };
}

function getEffectiveTrackValue(config: ScrollbarConfig): string {
  return config.trackTransparent ? 'transparent' : normalizeHex6(config.trackColor, '#f1f5f9');
}

function getEffectiveThumbBorderColor(config: ScrollbarConfig): string {
  if (config.thumbBorderMatchesTrack) {
    return config.trackTransparent ? 'transparent' : normalizeHex6(config.trackColor, '#f1f5f9');
  }
  return normalizeHex6(config.thumbBorderColor, '#f1f5f9');
}

function getNormalizedConfig(config: ScrollbarConfig): ScrollbarConfig {
  const safeSel = sanitizeSelector(config.selector) || '.custom-scroll';
  const safeUtil = isValidUtilityName(config.tailwindUtilityName)
    ? config.tailwindUtilityName.trim()
    : 'scrollbar-custom';
  return {
    ...config,
    selector: safeSel,
    tailwindUtilityName: safeUtil,
    webkitSize: clampNumber(config.webkitSize, BOUNDS.webkitSize.min, BOUNDS.webkitSize.max),
    thumbRadius: clampNumber(config.thumbRadius, BOUNDS.thumbRadius.min, BOUNDS.thumbRadius.max),
    trackRadius: clampNumber(config.trackRadius, BOUNDS.trackRadius.min, BOUNDS.trackRadius.max),
    thumbBorderWidth: clampNumber(
      config.thumbBorderWidth,
      BOUNDS.thumbBorderWidth.min,
      BOUNDS.thumbBorderWidth.max,
    ),
    thumbColor: normalizeHex6(config.thumbColor, '#64748b'),
    thumbHoverColor: normalizeHex6(config.thumbHoverColor, '#475569'),
    thumbActiveColor: normalizeHex6(config.thumbActiveColor, '#334155'),
    trackColor: normalizeHex6(config.trackColor, '#f1f5f9'),
    thumbBorderColor: normalizeHex6(config.thumbBorderColor, '#f1f5f9'),
  };
}

function prefixPseudo(selectors: string[], pseudo: string): string {
  return selectors.map((sel) => `${sel}${pseudo}`).join(',\n');
}

export function generateStandardCss(rawConfig: ScrollbarConfig): string {
  const cfg = getNormalizedConfig(rawConfig);
  const trackVal = getEffectiveTrackValue(cfg);
  const lines: string[] = [`${cfg.selector} {`];

  if (cfg.standardWidth === 'none') {
    lines.push('  scrollbar-width: none;');
  } else {
    lines.push(`  scrollbar-width: ${cfg.standardWidth};`);
    lines.push(`  scrollbar-color: ${cfg.thumbColor} ${trackVal};`);
  }

  if (cfg.scrollbarGutter !== 'auto') {
    lines.push(`  scrollbar-gutter: ${cfg.scrollbarGutter};`);
  }

  lines.push('}');
  return lines.join('\n');
}

function buildWebkitBlocks(cfg: ScrollbarConfig, nestUnderAmpersand: boolean): string[] {
  const selectors = splitSelectors(cfg.selector);
  const makeSel = (pseudo: string): string =>
    nestUnderAmpersand ? `&${pseudo}` : prefixPseudo(selectors, pseudo);
  const trackVal = getEffectiveTrackValue(cfg);
  const borderColor = getEffectiveThumbBorderColor(cfg);

  if (cfg.standardWidth === 'none') {
    return [
      `${makeSel('::-webkit-scrollbar')} {\n  display: none;\n  width: 0;\n  height: 0;\n}`,
    ];
  }

  const blocks: string[] = [];

  blocks.push(
    `${makeSel('::-webkit-scrollbar')} {\n  width: ${cfg.webkitSize}px;\n  height: ${cfg.webkitSize}px;\n}`,
  );

  const trackProps = [`  background: ${trackVal};`];
  if (cfg.trackRadius > 0) {
    trackProps.push(`  border-radius: ${cfg.trackRadius}px;`);
  }
  blocks.push(`${makeSel('::-webkit-scrollbar-track')} {\n${trackProps.join('\n')}\n}`);

  const thumbProps = [`  background-color: ${cfg.thumbColor};`];
  if (cfg.thumbRadius > 0) {
    thumbProps.push(`  border-radius: ${cfg.thumbRadius}px;`);
  }
  if (cfg.thumbBorderWidth > 0) {
    thumbProps.push(`  border: ${cfg.thumbBorderWidth}px solid ${borderColor};`);
    thumbProps.push('  background-clip: content-box;');
  }
  blocks.push(`${makeSel('::-webkit-scrollbar-thumb')} {\n${thumbProps.join('\n')}\n}`);

  blocks.push(
    `${makeSel('::-webkit-scrollbar-thumb:hover')} {\n  background-color: ${cfg.thumbHoverColor};\n}`,
  );
  blocks.push(
    `${makeSel('::-webkit-scrollbar-thumb:active')} {\n  background-color: ${cfg.thumbActiveColor};\n}`,
  );

  if (cfg.hideButtons) {
    blocks.push(`${makeSel('::-webkit-scrollbar-button')} {\n  display: none;\n}`);
  }

  if (cfg.styleCorner) {
    blocks.push(`${makeSel('::-webkit-scrollbar-corner')} {\n  background: ${trackVal};\n}`);
  }

  return blocks;
}

export function generateWebkitCss(rawConfig: ScrollbarConfig): string {
  const cfg = getNormalizedConfig(rawConfig);
  const blocks = buildWebkitBlocks(cfg, false);
  if (cfg.scrollbarGutter !== 'auto') {
    return `${cfg.selector} {\n  scrollbar-gutter: ${cfg.scrollbarGutter};\n}\n\n${blocks.join('\n\n')}`;
  }
  return blocks.join('\n\n');
}

export function generateCrossBrowserCss(rawConfig: ScrollbarConfig): string {
  const cfg = getNormalizedConfig(rawConfig);
  const trackVal = getEffectiveTrackValue(cfg);
  const webkitBlocks = buildWebkitBlocks(cfg, false);

  if (cfg.standardWidth === 'none') {
    const standardLines = [`${cfg.selector} {`, '  scrollbar-width: none;'];
    if (cfg.scrollbarGutter !== 'auto') {
      standardLines.push(`  scrollbar-gutter: ${cfg.scrollbarGutter};`);
    }
    standardLines.push('}');
    return `${standardLines.join('\n')}\n\n${webkitBlocks.join('\n\n')}`;
  }

  if (cfg.compatibilityMode === 'universal') {
    const standardLines = [
      `${cfg.selector} {`,
      `  scrollbar-width: ${cfg.standardWidth};`,
      `  scrollbar-color: ${cfg.thumbColor} ${trackVal};`,
    ];
    if (cfg.scrollbarGutter !== 'auto') {
      standardLines.push(`  scrollbar-gutter: ${cfg.scrollbarGutter};`);
    }
    standardLines.push('}');
    return `${standardLines.join('\n')}\n\n${webkitBlocks.join('\n\n')}`;
  }

  const parts: string[] = [];
  if (cfg.scrollbarGutter !== 'auto') {
    parts.push(`${cfg.selector} {\n  scrollbar-gutter: ${cfg.scrollbarGutter};\n}`);
  }
  parts.push(webkitBlocks.join('\n\n'));
  parts.push(
    `@supports not (selector(::-webkit-scrollbar)) {\n  ${cfg.selector} {\n    scrollbar-width: ${cfg.standardWidth};\n    scrollbar-color: ${cfg.thumbColor} ${trackVal};\n  }\n}`,
  );
  return parts.join('\n\n');
}

function indentBlock(block: string, spaces: number): string {
  const pad = ' '.repeat(spaces);
  return block
    .split('\n')
    .map((line) => (line.length > 0 ? `${pad}${line}` : line))
    .join('\n');
}

export function generateTailwindV4Css(rawConfig: ScrollbarConfig): string {
  const cfg = getNormalizedConfig(rawConfig);
  const trackVal = getEffectiveTrackValue(cfg);
  const nestedWebkit = buildWebkitBlocks(cfg, true).map((block) => indentBlock(block, 2));

  const lines: string[] = [`@utility ${cfg.tailwindUtilityName} {`];

  if (cfg.scrollbarGutter !== 'auto') {
    lines.push(`  scrollbar-gutter: ${cfg.scrollbarGutter};`);
  }

  if (cfg.standardWidth === 'none') {
    lines.push('  scrollbar-width: none;');
    lines.push('');
    lines.push(...nestedWebkit);
  } else if (cfg.compatibilityMode === 'universal') {
    lines.push(`  scrollbar-width: ${cfg.standardWidth};`);
    lines.push(`  scrollbar-color: ${cfg.thumbColor} ${trackVal};`);
    lines.push('');
    lines.push(...nestedWebkit);
  } else {
    lines.push(...nestedWebkit);
    lines.push('');
    lines.push('  @supports not (selector(::-webkit-scrollbar)) {');
    lines.push(`    scrollbar-width: ${cfg.standardWidth};`);
    lines.push(`    scrollbar-color: ${cfg.thumbColor} ${trackVal};`);
    lines.push('  }');
  }

  lines.push('}');
  return lines.join('\n');
}

export function measureUtf8Bytes(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code <= 0x7f) {
      bytes += 1;
    } else if (code <= 0x7ff) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      bytes += 4;
      i += 1;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

/**
 * Deterministic lightweight gzip size estimate for short CSS snippets
 * using unique token density (accounts for DEFLATE header + Huffman overhead).
 */
export function estimateGzipBytes(text: string): number {
  const rawBytes = measureUtf8Bytes(text);
  if (rawBytes === 0) return 0;
  const tokens = text.split(/[\s:;,{}.()]+/).filter(Boolean);
  const uniqueTokens = new Set(tokens).size;
  const repetition = tokens.length > 0 ? 1 - uniqueTokens / tokens.length : 0;
  const ratio = Math.max(0.28, Math.min(0.72, 0.68 - repetition * 0.42));
  const overhead = 24;
  return Math.min(rawBytes, Math.round(rawBytes * ratio) + overhead);
}

export function getBrowserSupportMatrix(config: ScrollbarConfig): BrowserSupportRow[] {
  const hasGutter = config.scrollbarGutter !== 'auto';
  return [
    {
      id: 'chrome',
      version: config.compatibilityMode === 'supports-guard' ? '121+' : '121+*',
      state: 'full',
    },
    {
      id: 'edge',
      version: config.compatibilityMode === 'supports-guard' ? '121+' : '121+*',
      state: 'full',
    },
    {
      id: 'firefox',
      version: hasGutter ? '97+' : '64+',
      state: 'standard',
    },
    {
      id: 'safari',
      version: config.standardWidth === 'none' ? '18.2+' : '17+',
      state: 'partial',
    },
    {
      id: 'ios-safari',
      version: '15+',
      state: 'overlay',
    },
  ];
}

function measureCode(code: string): { bytes: number; gzipEstimate: number; lines: number } {
  return {
    bytes: measureUtf8Bytes(code),
    gzipEstimate: estimateGzipBytes(code),
    lines: code ? code.split('\n').length : 0,
  };
}

export function generateBundle(
  config: ScrollbarConfig,
  backdrop: PreviewBackdrop = 'light',
): GeneratedBundle {
  const errors = validateConfig(config);
  const crossBrowser = generateCrossBrowserCss(config);
  const standard = generateStandardCss(config);
  const webkit = generateWebkitCss(config);
  const tailwind = generateTailwindV4Css(config);

  return {
    crossBrowser,
    standard,
    webkit,
    tailwind,
    stats: {
      'cross-browser': measureCode(crossBrowser),
      standard: measureCode(standard),
      webkit: measureCode(webkit),
      tailwind: measureCode(tailwind),
    },
    contrast: evaluateContrast(config, backdrop),
    browsers: getBrowserSupportMatrix(config),
    errors,
    isValid: Object.keys(errors).length === 0,
  };
}
