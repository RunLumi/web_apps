export type TokenCategory = 'color' | 'spacing' | 'radius' | 'typography' | 'shadow';

export type ExportFormat =
  | 'dtcg'
  | 'css'
  | 'tailwind-v4'
  | 'tailwind-v3'
  | 'scss'
  | 'typescript'
  | 'swift'
  | 'android-xml';

export type NamingCase = 'kebab' | 'camel' | 'snake' | 'pascal';
export type DimensionUnit = 'px' | 'rem';
export type PresetId = 'editorial-minimal' | 'developer-slate' | 'warm-botanical';
export type ThemeMode = 'light' | 'dark';

export type DesignToken = {
  id: string;
  name: string;
  category: TokenCategory;
  value: string;
  darkValue?: string;
  description?: string;
};

export type ExportOptions = {
  prefix: string;
  namingCase: NamingCase;
  unit: DimensionUnit;
  baseFontSize: number;
  resolveAliases: boolean;
};

export type ResolvedValue = {
  raw: string;
  value: string;
  isAlias: boolean;
  ref?: string;
  chain: string[];
  error?: 'cycle' | 'missing' | 'depth';
};

export type ContrastLevel = 'AAA' | 'AA' | 'AA-large' | 'fail';

export type ContrastPairResult = {
  id: string;
  fgName: string;
  bgName: string;
  fgHex: string;
  bgHex: string;
  ratio: number;
  level: ContrastLevel;
  mode: ThemeMode;
};

export type TokenSummary = {
  total: number;
  aliasCount: number;
  aliasFraction: number;
  cycleCount: number;
  missingRefCount: number;
  byCategory: Record<TokenCategory, number>;
  aliasByCategory: Record<TokenCategory, number>;
};

export type ImportErrorCode = 'empty' | 'invalid-json' | 'too-large' | 'too-many' | 'no-tokens' | 'max-depth';

export type ImportResult =
  | { ok: true; tokens: DesignToken[]; count: number; skipped: number }
  | { ok: false; error: ImportErrorCode };

export const TOKEN_CATEGORIES: readonly TokenCategory[] = [
  'color',
  'spacing',
  'radius',
  'typography',
  'shadow',
];

export const EXPORT_FORMATS: readonly ExportFormat[] = [
  'dtcg',
  'css',
  'tailwind-v4',
  'tailwind-v3',
  'scss',
  'typescript',
  'swift',
  'android-xml',
];

export const NAMING_CASES: readonly NamingCase[] = ['kebab', 'camel', 'snake', 'pascal'];

export const PRESET_IDS: readonly PresetId[] = [
  'editorial-minimal',
  'developer-slate',
  'warm-botanical',
];

export const BOUNDS = {
  maxTokens: 300,
  maxImportBytes: 262_144,
  maxImportDepth: 8,
  maxAliasDepth: 16,
  minBaseFontSize: 8,
  maxBaseFontSize: 32,
  maxPrefixLength: 24,
  maxNameLength: 64,
} as const;

export const DEFAULT_EXPORT_OPTIONS: ExportOptions = {
  prefix: 'ds',
  namingCase: 'kebab',
  unit: 'px',
  baseFontSize: 16,
  resolveAliases: false,
};

const DTCG_TYPES: Record<TokenCategory, string> = {
  color: 'color',
  spacing: 'dimension',
  radius: 'dimension',
  typography: 'dimension',
  shadow: 'shadow',
};

const FORMAT_META: Record<ExportFormat, { ext: string; mime: string }> = {
  dtcg: { ext: 'tokens.json', mime: 'application/json' },
  css: { ext: 'css', mime: 'text/css' },
  'tailwind-v4': { ext: 'css', mime: 'text/css' },
  'tailwind-v3': { ext: 'js', mime: 'text/javascript' },
  scss: { ext: 'scss', mime: 'text/plain' },
  typescript: { ext: 'ts', mime: 'text/plain' },
  swift: { ext: 'swift', mime: 'text/plain' },
  'android-xml': { ext: 'xml', mime: 'application/xml' },
};

export function getFormatMeta(format: ExportFormat): { ext: string; mime: string } {
  return FORMAT_META[format];
}

function makePresetTokens(id: PresetId): DesignToken[] {
  if (id === 'developer-slate') {
    return [
      { id: 'c-brand-600', category: 'color', name: 'brand.600', value: '#4f46e5', darkValue: '#818cf8', description: 'Primary indigo accent' },
      { id: 'c-brand-700', category: 'color', name: 'brand.700', value: '#4338ca', darkValue: '#a5b4fc', description: 'Primary hover accent' },
      { id: 'c-neutral-0', category: 'color', name: 'neutral.0', value: '#ffffff', darkValue: '#111827', description: 'Elevated card surface' },
      { id: 'c-neutral-50', category: 'color', name: 'neutral.50', value: '#f8fafc', darkValue: '#09090b', description: 'Canvas background' },
      { id: 'c-neutral-200', category: 'color', name: 'neutral.200', value: '#e2e8f0', darkValue: '#27272a', description: 'Hairline border' },
      { id: 'c-neutral-600', category: 'color', name: 'neutral.600', value: '#475569', darkValue: '#94a3b8', description: 'Muted secondary text' },
      { id: 'c-neutral-900', category: 'color', name: 'neutral.900', value: '#0f172a', darkValue: '#f8fafc', description: 'Primary ink text' },
      { id: 'c-red-600', category: 'color', name: 'red.600', value: '#e11d48', darkValue: '#fb7185', description: 'Destructive feedback' },
      { id: 'c-green-600', category: 'color', name: 'green.600', value: '#059669', darkValue: '#34d399', description: 'Success feedback' },
      { id: 'c-bg', category: 'color', name: 'bg', value: '{color.neutral.50}', description: 'Page background alias' },
      { id: 'c-surface', category: 'color', name: 'surface', value: '{color.neutral.0}', description: 'Card surface alias' },
      { id: 'c-border', category: 'color', name: 'border', value: '{color.neutral.200}', description: 'Default border alias' },
      { id: 'c-text', category: 'color', name: 'text', value: '{color.neutral.900}', description: 'Primary text alias' },
      { id: 'c-text-muted', category: 'color', name: 'text-muted', value: '{color.neutral.600}', description: 'Muted text alias' },
      { id: 'c-primary', category: 'color', name: 'primary', value: '{color.brand.600}', description: 'Interactive action alias' },
      { id: 'c-on-primary', category: 'color', name: 'on-primary', value: '#ffffff', darkValue: '#09090b', description: 'Text on primary button' },
      { id: 'c-danger', category: 'color', name: 'danger', value: '{color.red.600}', description: 'Alert error alias' },
      { id: 'c-success', category: 'color', name: 'success', value: '{color.green.600}', description: 'Alert success alias' },
      { id: 's-1', category: 'spacing', name: '1', value: '4px', description: 'Micro gap' },
      { id: 's-2', category: 'spacing', name: '2', value: '8px', description: 'Tight spacing' },
      { id: 's-3', category: 'spacing', name: '3', value: '12px', description: 'Control padding' },
      { id: 's-4', category: 'spacing', name: '4', value: '16px', description: 'Standard gap' },
      { id: 's-6', category: 'spacing', name: '6', value: '24px', description: 'Panel padding' },
      { id: 's-8', category: 'spacing', name: '8', value: '32px', description: 'Section gap' },
      { id: 'r-sm', category: 'radius', name: 'sm', value: '2px', description: 'Input sharp radius' },
      { id: 'r-md', category: 'radius', name: 'md', value: '6px', description: 'Button default radius' },
      { id: 'r-lg', category: 'radius', name: 'lg', value: '10px', description: 'Panel container radius' },
      { id: 'r-full', category: 'radius', name: 'full', value: '9999px', description: 'Badge pill radius' },
      { id: 't-xs', category: 'typography', name: 'xs', value: '11px', description: 'Badge label' },
      { id: 't-sm', category: 'typography', name: 'sm', value: '13px', description: 'Compact UI body' },
      { id: 't-base', category: 'typography', name: 'base', value: '15px', description: 'Default reading size' },
      { id: 't-lg', category: 'typography', name: 'lg', value: '18px', description: 'Card heading' },
      { id: 't-xl', category: 'typography', name: 'xl', value: '24px', description: 'Section display' },
      { id: 'sh-sm', category: 'shadow', name: 'sm', value: '0 1px 2px rgba(15, 23, 42, 0.08)', description: 'Subtle button lift' },
      { id: 'sh-md', category: 'shadow', name: 'md', value: '0 4px 10px rgba(15, 23, 42, 0.12)', description: 'Card elevation' },
      { id: 'sh-lg', category: 'shadow', name: 'lg', value: '0 16px 32px rgba(15, 23, 42, 0.18)', description: 'Popover elevation' },
    ];
  }

  if (id === 'warm-botanical') {
    return [
      { id: 'c-brand-600', category: 'color', name: 'brand.600', value: '#1f513f', darkValue: '#52b788', description: 'Botanical forest green' },
      { id: 'c-brand-700', category: 'color', name: 'brand.700', value: '#163d2f', darkValue: '#74c69d', description: 'Deep forest hover' },
      { id: 'c-neutral-0', category: 'color', name: 'neutral.0', value: '#fffdf9', darkValue: '#1c241d', description: 'Warm paper surface' },
      { id: 'c-neutral-50', category: 'color', name: 'neutral.50', value: '#f6f3eb', darkValue: '#111612', description: 'Linen canvas background' },
      { id: 'c-neutral-200', category: 'color', name: 'neutral.200', value: '#e2dcd0', darkValue: '#2d392e', description: 'Warm sand border' },
      { id: 'c-neutral-600', category: 'color', name: 'neutral.600', value: '#5c584e', darkValue: '#a8b3a8', description: 'Olive muted text' },
      { id: 'c-neutral-900', category: 'color', name: 'neutral.900', value: '#22211c', darkValue: '#f2f0e8', description: 'Espresso ink text' },
      { id: 'c-red-600', category: 'color', name: 'red.600', value: '#b4412e', darkValue: '#ee816b', description: 'Terracotta alert' },
      { id: 'c-green-600', category: 'color', name: 'green.600', value: '#2a6f4e', darkValue: '#6ee7b7', description: 'Sage positive state' },
      { id: 'c-bg', category: 'color', name: 'bg', value: '{color.neutral.50}', description: 'Page background alias' },
      { id: 'c-surface', category: 'color', name: 'surface', value: '{color.neutral.0}', description: 'Card surface alias' },
      { id: 'c-border', category: 'color', name: 'border', value: '{color.neutral.200}', description: 'Default border alias' },
      { id: 'c-text', category: 'color', name: 'text', value: '{color.neutral.900}', description: 'Primary text alias' },
      { id: 'c-text-muted', category: 'color', name: 'text-muted', value: '{color.neutral.600}', description: 'Muted text alias' },
      { id: 'c-primary', category: 'color', name: 'primary', value: '{color.brand.600}', description: 'Interactive action alias' },
      { id: 'c-on-primary', category: 'color', name: 'on-primary', value: '#fffdf9', darkValue: '#0e1711', description: 'Text on primary button' },
      { id: 'c-danger', category: 'color', name: 'danger', value: '{color.red.600}', description: 'Alert error alias' },
      { id: 'c-success', category: 'color', name: 'success', value: '{color.green.600}', description: 'Alert success alias' },
      { id: 's-1', category: 'spacing', name: '1', value: '4px', description: 'Micro gap' },
      { id: 's-2', category: 'spacing', name: '2', value: '8px', description: 'Element spacing' },
      { id: 's-3', category: 'spacing', name: '3', value: '14px', description: 'Control padding' },
      { id: 's-4', category: 'spacing', name: '4', value: '18px', description: 'Content spacing' },
      { id: 's-6', category: 'spacing', name: '6', value: '28px', description: 'Card padding' },
      { id: 's-8', category: 'spacing', name: '8', value: '40px', description: 'Airy section gap' },
      { id: 'r-sm', category: 'radius', name: 'sm', value: '6px', description: 'Soft badge corner' },
      { id: 'r-md', category: 'radius', name: 'md', value: '12px', description: 'Control rounded corner' },
      { id: 'r-lg', category: 'radius', name: 'lg', value: '20px', description: 'Organic card corner' },
      { id: 'r-full', category: 'radius', name: 'full', value: '9999px', description: 'Pill radius' },
      { id: 't-xs', category: 'typography', name: 'xs', value: '12px', description: 'Caption size' },
      { id: 't-sm', category: 'typography', name: 'sm', value: '14px', description: 'Secondary label' },
      { id: 't-base', category: 'typography', name: 'base', value: '16px', description: 'Body copy' },
      { id: 't-lg', category: 'typography', name: 'lg', value: '22px', description: 'Card title' },
      { id: 't-xl', category: 'typography', name: 'xl', value: '30px', description: 'Editorial display' },
      { id: 'sh-sm', category: 'shadow', name: 'sm', value: '0 1px 3px rgba(34, 33, 28, 0.06)', description: 'Gentle paper lift' },
      { id: 'sh-md', category: 'shadow', name: 'md', value: '0 6px 18px rgba(34, 33, 28, 0.08)', description: 'Warm card shadow' },
      { id: 'sh-lg', category: 'shadow', name: 'lg', value: '0 18px 36px rgba(34, 33, 28, 0.12)', description: 'Modal shadow' },
    ];
  }

  // Default: Editorial Minimal
  return [
    { id: 'c-brand-600', category: 'color', name: 'brand.600', value: '#2563eb', darkValue: '#60a5fa', description: 'Primary cobalt accent' },
    { id: 'c-brand-700', category: 'color', name: 'brand.700', value: '#1d4ed8', darkValue: '#93c5fd', description: 'Primary cobalt hover' },
    { id: 'c-neutral-0', category: 'color', name: 'neutral.0', value: '#ffffff', darkValue: '#0f172a', description: 'Surface white / slate' },
    { id: 'c-neutral-50', category: 'color', name: 'neutral.50', value: '#fafaf9', darkValue: '#09090b', description: 'Canvas background' },
    { id: 'c-neutral-200', category: 'color', name: 'neutral.200', value: '#e4e4e7', darkValue: '#27272a', description: 'Subtle divider border' },
    { id: 'c-neutral-600', category: 'color', name: 'neutral.600', value: '#52525b', darkValue: '#a1a1aa', description: 'Muted body ink' },
    { id: 'c-neutral-900', category: 'color', name: 'neutral.900', value: '#18181b', darkValue: '#f4f4f5', description: 'Primary ink' },
    { id: 'c-red-600', category: 'color', name: 'red.600', value: '#dc2626', darkValue: '#f87171', description: 'Error crimson' },
    { id: 'c-green-600', category: 'color', name: 'green.600', value: '#047857', darkValue: '#34d399', description: 'Success emerald' },
    { id: 'c-bg', category: 'color', name: 'bg', value: '{color.neutral.50}', description: 'Page background alias' },
    { id: 'c-surface', category: 'color', name: 'surface', value: '{color.neutral.0}', description: 'Card surface alias' },
    { id: 'c-border', category: 'color', name: 'border', value: '{color.neutral.200}', description: 'Default border alias' },
    { id: 'c-text', category: 'color', name: 'text', value: '{color.neutral.900}', description: 'Primary text alias' },
    { id: 'c-text-muted', category: 'color', name: 'text-muted', value: '{color.neutral.600}', description: 'Muted text alias' },
    { id: 'c-primary', category: 'color', name: 'primary', value: '{color.brand.600}', description: 'Interactive action alias' },
    { id: 'c-on-primary', category: 'color', name: 'on-primary', value: '#ffffff', darkValue: '#09090b', description: 'Text on primary button' },
    { id: 'c-danger', category: 'color', name: 'danger', value: '{color.red.600}', description: 'Alert error alias' },
    { id: 'c-success', category: 'color', name: 'success', value: '{color.green.600}', description: 'Alert success alias' },
    { id: 's-1', category: 'spacing', name: '1', value: '4px', description: 'Micro spacing' },
    { id: 's-2', category: 'spacing', name: '2', value: '8px', description: 'Tight spacing' },
    { id: 's-3', category: 'spacing', name: '3', value: '12px', description: 'Compact padding' },
    { id: 's-4', category: 'spacing', name: '4', value: '16px', description: 'Base grid step' },
    { id: 's-6', category: 'spacing', name: '6', value: '24px', description: 'Card padding' },
    { id: 's-8', category: 'spacing', name: '8', value: '32px', description: 'Section gap' },
    { id: 'r-sm', category: 'radius', name: 'sm', value: '4px', description: 'Small control radius' },
    { id: 'r-md', category: 'radius', name: 'md', value: '8px', description: 'Default control radius' },
    { id: 'r-lg', category: 'radius', name: 'lg', value: '14px', description: 'Card radius' },
    { id: 'r-full', category: 'radius', name: 'full', value: '9999px', description: 'Pill radius' },
    { id: 't-xs', category: 'typography', name: 'xs', value: '12px', description: 'Badge / metadata' },
    { id: 't-sm', category: 'typography', name: 'sm', value: '14px', description: 'Compact body' },
    { id: 't-base', category: 'typography', name: 'base', value: '16px', description: 'Base reading size' },
    { id: 't-lg', category: 'typography', name: 'lg', value: '20px', description: 'Subheading' },
    { id: 't-xl', category: 'typography', name: 'xl', value: '28px', description: 'Headline display' },
    { id: 'sh-sm', category: 'shadow', name: 'sm', value: '0 1px 2px rgba(24, 24, 27, 0.06)', description: 'Subtle lift' },
    { id: 'sh-md', category: 'shadow', name: 'md', value: '0 4px 12px rgba(24, 24, 27, 0.08)', description: 'Standard card shadow' },
    { id: 'sh-lg', category: 'shadow', name: 'lg', value: '0 12px 28px rgba(24, 24, 27, 0.12)', description: 'Floating surface shadow' },
  ];
}

export function createPreset(id: PresetId): DesignToken[] {
  return makePresetTokens(id).map((token) => ({ ...token }));
}

export function sanitizePrefix(raw: string): string {
  return raw
    .trim()
    .replace(/^-+/, '')
    .replace(/-+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, BOUNDS.maxPrefixLength);
}

export function sanitizeTokenName(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, BOUNDS.maxNameLength);
}

export function clampBaseFontSize(size: number): number {
  if (!Number.isFinite(size)) return 16;
  return Math.min(BOUNDS.maxBaseFontSize, Math.max(BOUNDS.minBaseFontSize, Math.round(size)));
}

export function splitNameSegments(input: string): string[] {
  return input
    .split(/[.\-_\s/]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function applyCase(segments: string[], namingCase: NamingCase): string {
  const clean = segments.filter(Boolean);
  if (clean.length === 0) return 'token';
  if (namingCase === 'kebab') return clean.map((s) => s.toLowerCase()).join('-');
  if (namingCase === 'snake') return clean.map((s) => s.toLowerCase()).join('_');
  if (namingCase === 'pascal') {
    return clean.map((s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()).join('');
  }
  return clean
    .map((s, i) =>
      i === 0 ? s.toLowerCase() : s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(),
    )
    .join('');
}

export function formatTokenIdentifier(
  category: TokenCategory,
  name: string,
  namingCase: NamingCase,
  prefix: string,
): string {
  const cleanPrefix = sanitizePrefix(prefix);
  const segs = [
    ...(cleanPrefix ? splitNameSegments(cleanPrefix) : []),
    category,
    ...splitNameSegments(name),
  ];
  return applyCase(segs, namingCase);
}

export function formatCssVarName(
  category: TokenCategory,
  name: string,
  options: Pick<ExportOptions, 'prefix' | 'namingCase'>,
): string {
  return `--${formatTokenIdentifier(category, name, options.namingCase, options.prefix)}`;
}

export function tokenKey(category: TokenCategory, name: string): string {
  return `${category}.${name}`;
}

export function extractAliasRef(raw: string): string | null {
  const trimmed = raw.trim();
  const match = /^\{([a-zA-Z0-9._-]+)\}$/.exec(trimmed);
  return match ? match[1] : null;
}

export function isAliasValue(raw: string): boolean {
  return extractAliasRef(raw) !== null;
}

function buildTokenMap(tokens: readonly DesignToken[]): Map<string, DesignToken> {
  const map = new Map<string, DesignToken>();
  for (const t of tokens) {
    map.set(tokenKey(t.category, t.name), t);
  }
  return map;
}

export function resolveTokenValue(
  token: DesignToken,
  tokens: readonly DesignToken[] | Map<string, DesignToken>,
  mode: ThemeMode = 'light',
): ResolvedValue {
  const map = tokens instanceof Map ? tokens : buildTokenMap(tokens);
  const raw = mode === 'dark' && token.darkValue?.trim() ? token.darkValue.trim() : token.value.trim();
  const chain: string[] = [tokenKey(token.category, token.name)];
  const visited = new Set<string>(chain);

  let current = raw;
  const firstRef = extractAliasRef(current);
  if (!firstRef) {
    return { raw, value: current, isAlias: false, chain };
  }

  for (let depth = 0; depth < BOUNDS.maxAliasDepth; depth++) {
    const ref = extractAliasRef(current);
    if (!ref) {
      return { raw, value: current, isAlias: true, ref: firstRef, chain };
    }
    if (visited.has(ref)) {
      return {
        raw,
        value: raw,
        isAlias: true,
        ref: firstRef,
        chain: [...chain, ref],
        error: 'cycle',
      };
    }
    const target = map.get(ref);
    if (!target) {
      return {
        raw,
        value: raw,
        isAlias: true,
        ref: firstRef,
        chain: [...chain, ref],
        error: 'missing',
      };
    }
    visited.add(ref);
    chain.push(ref);
    current =
      mode === 'dark' && target.darkValue?.trim()
        ? target.darkValue.trim()
        : target.value.trim();
    if (!extractAliasRef(current)) {
      return { raw, value: current, isAlias: true, ref: firstRef, chain };
    }
  }

  return {
    raw,
    value: raw,
    isAlias: true,
    ref: firstRef,
    chain,
    error: 'depth',
  };
}

function formatFloat(n: number, maxDecimals: number): string {
  const rounded = Number(n.toFixed(maxDecimals));
  return String(rounded);
}

export function convertDimension(
  value: string,
  targetUnit: DimensionUnit,
  baseFontSize: number,
): string {
  const trimmed = value.trim();
  const base = clampBaseFontSize(baseFontSize);
  const match = /^(-?\d+(?:\.\d+)?)(px|rem)$/i.exec(trimmed);
  if (!match) return trimmed;
  const num = Number(match[1]);
  const unit = match[2].toLowerCase() as DimensionUnit;
  if (!Number.isFinite(num)) return trimmed;
  if (num === 0) return targetUnit === 'rem' ? '0rem' : '0px';
  // Preserve pill sentinel values such as 9999px
  if (unit === 'px' && Math.abs(num) >= 999) return `${num}px`;
  if (unit === targetUnit) return `${formatFloat(num, 4)}${unit}`;
  if (unit === 'px' && targetUnit === 'rem') {
    return `${formatFloat(num / base, 4)}rem`;
  }
  return `${formatFloat(num * base, 2)}px`;
}

function formatOutputValue(
  category: TokenCategory,
  value: string,
  options: ExportOptions,
): string {
  if (category === 'spacing' || category === 'radius' || category === 'typography') {
    return convertDimension(value, options.unit, options.baseFontSize);
  }
  return value;
}

export function summarizeTokens(tokens: readonly DesignToken[]): TokenSummary {
  const map = buildTokenMap(tokens);
  const byCategory: Record<TokenCategory, number> = {
    color: 0,
    spacing: 0,
    radius: 0,
    typography: 0,
    shadow: 0,
  };
  const aliasByCategory: Record<TokenCategory, number> = {
    color: 0,
    spacing: 0,
    radius: 0,
    typography: 0,
    shadow: 0,
  };
  let aliasCount = 0;
  let cycleCount = 0;
  let missingRefCount = 0;

  for (const token of tokens) {
    byCategory[token.category] += 1;
    const res = resolveTokenValue(token, map, 'light');
    const darkRes = token.darkValue ? resolveTokenValue(token, map, 'dark') : null;
    if (res.isAlias || darkRes?.isAlias) {
      aliasCount += 1;
      aliasByCategory[token.category] += 1;
    }
    if (res.error === 'cycle' || darkRes?.error === 'cycle') cycleCount += 1;
    if (res.error === 'missing' || darkRes?.error === 'missing') missingRefCount += 1;
  }

  return {
    total: tokens.length,
    aliasCount,
    aliasFraction: tokens.length > 0 ? aliasCount / tokens.length : 0,
    cycleCount,
    missingRefCount,
    byCategory,
    aliasByCategory,
  };
}

// ---------------------------------------------------------------------------
// WCAG 2.1 Color Parsing & Contrast
// ---------------------------------------------------------------------------

export function parseColorToRgb(input: string): [number, number, number] | null {
  const s = input.trim();
  const hex3 = /^#([0-9a-f]{3})$/i.exec(s);
  if (hex3) {
    const h = hex3[1];
    return [
      parseInt(h[0] + h[0], 16),
      parseInt(h[1] + h[1], 16),
      parseInt(h[2] + h[2], 16),
    ];
  }
  const hex6 = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(s);
  if (hex6) {
    const h = hex6[1];
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  }
  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[\d.]+)?\s*\)$/i.exec(s);
  if (rgb) {
    const r = Math.min(255, Number(rgb[1]));
    const g = Math.min(255, Number(rgb[2]));
    const b = Math.min(255, Number(rgb[3]));
    return [r, g, b];
  }
  return null;
}

export function rgbToHex6(rgb: [number, number, number]): string {
  return (
    '#' +
    rgb
      .map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0'))
      .join('')
  );
}

export function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(fg: string, bg: string): number | null {
  const rgb1 = parseColorToRgb(fg);
  const rgb2 = parseColorToRgb(bg);
  if (!rgb1 || !rgb2) return null;
  const l1 = relativeLuminance(rgb1);
  const l2 = relativeLuminance(rgb2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function contrastLevel(ratio: number): ContrastLevel {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA-large';
  return 'fail';
}

const AUDIT_PAIR_DEFS: readonly { id: string; fg: string; bg: string }[] = [
  { id: 'text-bg', fg: 'text', bg: 'bg' },
  { id: 'text-surface', fg: 'text', bg: 'surface' },
  { id: 'muted-surface', fg: 'text-muted', bg: 'surface' },
  { id: 'on-primary', fg: 'on-primary', bg: 'primary' },
  { id: 'primary-surface', fg: 'primary', bg: 'surface' },
  { id: 'danger-surface', fg: 'danger', bg: 'surface' },
  { id: 'success-surface', fg: 'success', bg: 'surface' },
];

export function auditContrastPairs(
  tokens: readonly DesignToken[],
  mode: ThemeMode,
): ContrastPairResult[] {
  const map = buildTokenMap(tokens);
  const results: ContrastPairResult[] = [];
  for (const def of AUDIT_PAIR_DEFS) {
    const fgToken = map.get(tokenKey('color', def.fg));
    const bgToken = map.get(tokenKey('color', def.bg));
    if (!fgToken || !bgToken) continue;
    const fgRes = resolveTokenValue(fgToken, map, mode);
    const bgRes = resolveTokenValue(bgToken, map, mode);
    if (fgRes.error || bgRes.error) continue;
    const ratio = contrastRatio(fgRes.value, bgRes.value);
    if (ratio === null) continue;
    const fgRgb = parseColorToRgb(fgRes.value);
    const bgRgb = parseColorToRgb(bgRes.value);
    results.push({
      id: def.id,
      fgName: def.fg,
      bgName: def.bg,
      fgHex: fgRgb ? rgbToHex6(fgRgb) : fgRes.value,
      bgHex: bgRgb ? rgbToHex6(bgRgb) : bgRes.value,
      ratio: Math.round(ratio * 100) / 100,
      level: contrastLevel(ratio),
      mode,
    });
  }
  return results;
}

// ---------------------------------------------------------------------------
// 8 Export Format Generators
// ---------------------------------------------------------------------------

function setNested(
  root: Record<string, unknown>,
  path: string[],
  value: Record<string, unknown>,
): void {
  let curr = root;
  for (let i = 0; i < path.length - 1; i++) {
    const seg = path[i];
    if (typeof curr[seg] !== 'object' || curr[seg] === null || Array.isArray(curr[seg])) {
      curr[seg] = {};
    }
    curr = curr[seg] as Record<string, unknown>;
  }
  const leaf = path[path.length - 1];
  const existing = curr[leaf];
  if (typeof existing === 'object' && existing !== null && !Array.isArray(existing)) {
    curr[leaf] = { ...(existing as Record<string, unknown>), ...value };
  } else {
    curr[leaf] = value;
  }
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function toAndroidHex(color: string): string {
  const rgb = parseColorToRgb(color);
  if (!rgb) return color;
  return rgbToHex6(rgb).toUpperCase();
}

function toSwiftColorInit(color: string): string {
  const rgb = parseColorToRgb(color);
  if (!rgb) return `Color("${color}")`;
  const [r, g, b] = rgb.map((c) => formatFloat(c / 255, 3));
  return `Color(red: ${r}, green: ${g}, blue: ${b})`;
}

function swiftNumber(value: string, baseFontSize: number): string {
  const px = convertDimension(value, 'px', baseFontSize);
  const m = /^(-?\d+(?:\.\d+)?)px$/i.exec(px);
  if (!m) return `0 /* ${value} */`;
  return formatFloat(Number(m[1]), 2);
}

function cssValueForToken(
  token: DesignToken,
  map: Map<string, DesignToken>,
  mode: ThemeMode,
  options: ExportOptions,
): string {
  const raw =
    mode === 'dark' && token.darkValue?.trim() ? token.darkValue.trim() : token.value.trim();
  const ref = extractAliasRef(raw);
  if (ref && !options.resolveAliases) {
    const target = map.get(ref);
    if (target) {
      return `var(${formatCssVarName(target.category, target.name, options)})`;
    }
  }
  const resolved = resolveTokenValue(token, map, mode);
  return formatOutputValue(token.category, resolved.value, options);
}

function emitDtcg(tokens: readonly DesignToken[], options: ExportOptions): string {
  const map = buildTokenMap(tokens);
  const root: Record<string, unknown> = {};
  for (const token of tokens) {
    const entry: Record<string, unknown> = {
      $type: DTCG_TYPES[token.category],
      $value: options.resolveAliases
        ? formatOutputValue(token.category, resolveTokenValue(token, map, 'light').value, options)
        : formatOutputValue(token.category, token.value.trim(), options),
    };
    if (token.description?.trim()) entry.$description = token.description.trim();
    if (token.category === 'color' && token.darkValue?.trim()) {
      entry.$extensions = {
        mode: {
          dark: options.resolveAliases
            ? resolveTokenValue(token, map, 'dark').value
            : token.darkValue.trim(),
        },
      };
    }
    const path = [token.category, ...token.name.split('.').filter(Boolean)];
    setNested(root, path, entry);
  }
  return JSON.stringify(root, null, 2);
}

function emitCss(tokens: readonly DesignToken[], options: ExportOptions): string {
  const map = buildTokenMap(tokens);
  const lightLines: string[] = [];
  const darkLines: string[] = [];

  for (const token of tokens) {
    const varName = formatCssVarName(token.category, token.name, options);
    const lightVal = cssValueForToken(token, map, 'light', options);
    lightLines.push(`  ${varName}: ${lightVal};`);
    if (token.category === 'color' && token.darkValue?.trim()) {
      const darkVal = cssValueForToken(token, map, 'dark', options);
      darkLines.push(`  ${varName}: ${darkVal};`);
    }
  }

  const parts = [`:root {\n${lightLines.join('\n')}\n}`];
  if (darkLines.length > 0) {
    parts.push(`[data-theme="dark"] {\n${darkLines.join('\n')}\n}`);
  }
  return parts.join('\n\n');
}

function emitTailwindV4(tokens: readonly DesignToken[], options: ExportOptions): string {
  const map = buildTokenMap(tokens);
  const themeLines: string[] = [];
  const darkLines: string[] = [];
  const twPrefix: Record<TokenCategory, string> = {
    color: 'color',
    spacing: 'spacing',
    radius: 'radius',
    typography: 'text',
    shadow: 'shadow',
  };

  for (const token of tokens) {
    const cleanPrefix = sanitizePrefix(options.prefix);
    const segs = [
      ...(cleanPrefix ? splitNameSegments(cleanPrefix) : []),
      ...splitNameSegments(token.name),
    ];
    const key = `--${twPrefix[token.category]}-${applyCase(segs, 'kebab')}`;
    const resolved = resolveTokenValue(token, map, 'light');
    const lightVal = options.resolveAliases
      ? formatOutputValue(token.category, resolved.value, options)
      : (() => {
          const ref = extractAliasRef(token.value);
          const target = ref ? map.get(ref) : undefined;
          if (!target) return formatOutputValue(token.category, token.value.trim(), options);
          const tSegs = [
            ...(cleanPrefix ? splitNameSegments(cleanPrefix) : []),
            ...splitNameSegments(target.name),
          ];
          return `var(--${twPrefix[target.category]}-${applyCase(tSegs, 'kebab')})`;
        })();
    themeLines.push(`  ${key}: ${lightVal};`);

    if (token.category === 'color' && token.darkValue?.trim()) {
      const darkResolved = resolveTokenValue(token, map, 'dark');
      darkLines.push(`  ${key}: ${darkResolved.value};`);
    }
  }

  const parts = [`@theme {\n${themeLines.join('\n')}\n}`];
  if (darkLines.length > 0) {
    parts.push(`@layer theme {\n  [data-theme="dark"] {\n${darkLines.map((l) => '  ' + l).join('\n')}\n  }\n}`);
  }
  return parts.join('\n\n');
}

function emitTailwindV3(tokens: readonly DesignToken[], options: ExportOptions): string {
  const map = buildTokenMap(tokens);
  const sectionMap: Record<TokenCategory, string> = {
    color: 'colors',
    spacing: 'spacing',
    radius: 'borderRadius',
    typography: 'fontSize',
    shadow: 'boxShadow',
  };
  const extend: Record<string, Record<string, string>> = {};
  for (const cat of TOKEN_CATEGORIES) {
    const group = tokens.filter((t) => t.category === cat);
    if (group.length === 0) continue;
    const obj: Record<string, string> = {};
    for (const token of group) {
      const key = applyCase(splitNameSegments(token.name), options.namingCase);
      const val = formatOutputValue(
        token.category,
        resolveTokenValue(token, map, 'light').value,
        options,
      );
      obj[key] = val;
    }
    extend[sectionMap[cat]] = obj;
  }

  return `/** @type {import('tailwindcss').Config} */\nmodule.exports = {\n  theme: {\n    extend: ${JSON.stringify(extend, null, 2).replace(/\n/g, '\n    ')},\n  },\n};\n`;
}

function emitScss(tokens: readonly DesignToken[], options: ExportOptions): string {
  const map = buildTokenMap(tokens);
  const vars: string[] = [];
  const mapLines: string[] = [];
  for (const token of tokens) {
    const id = formatTokenIdentifier(token.category, token.name, options.namingCase, options.prefix);
    const val = formatOutputValue(
      token.category,
      resolveTokenValue(token, map, 'light').value,
      options,
    );
    vars.push(`$${id}: ${val};`);
    mapLines.push(`  "${id}": $${id},`);
  }
  return `${vars.join('\n')}\n\n$tokens: (\n${mapLines.join('\n')}\n);`;
}

function emitTypeScript(tokens: readonly DesignToken[], options: ExportOptions): string {
  const map = buildTokenMap(tokens);
  const buildMode = (mode: ThemeMode): Record<string, Record<string, string>> => {
    const out: Record<string, Record<string, string>> = {};
    for (const cat of TOKEN_CATEGORIES) {
      const group = tokens.filter((t) => t.category === cat);
      if (group.length === 0) continue;
      out[cat] = {};
      for (const token of group) {
        const key = applyCase(splitNameSegments(token.name), options.namingCase);
        out[cat][key] = formatOutputValue(
          token.category,
          resolveTokenValue(token, map, mode).value,
          options,
        );
      }
    }
    return out;
  };

  const payload = {
    light: buildMode('light'),
    dark: buildMode('dark'),
  };
  return `export const tokens = ${JSON.stringify(payload, null, 2)} as const;\n\nexport type Tokens = typeof tokens;\nexport type TokenTheme = keyof Tokens;\n`;
}

function emitSwift(tokens: readonly DesignToken[], options: ExportOptions): string {
  const map = buildTokenMap(tokens);
  const lines: string[] = ['import SwiftUI', '', 'public enum DesignTokens {'];

  const colors = tokens.filter((t) => t.category === 'color');
  if (colors.length > 0) {
    lines.push('  public enum LightColors {');
    for (const t of colors) {
      const key = applyCase(splitNameSegments(t.name), 'camel');
      lines.push(`    public static let ${key} = ${toSwiftColorInit(resolveTokenValue(t, map, 'light').value)}`);
    }
    lines.push('  }', '');
    lines.push('  public enum DarkColors {');
    for (const t of colors) {
      const key = applyCase(splitNameSegments(t.name), 'camel');
      lines.push(`    public static let ${key} = ${toSwiftColorInit(resolveTokenValue(t, map, 'dark').value)}`);
    }
    lines.push('  }', '');
  }

  for (const cat of ['spacing', 'radius', 'typography'] as const) {
    const group = tokens.filter((t) => t.category === cat);
    if (group.length === 0) continue;
    const enumName = cat.charAt(0).toUpperCase() + cat.slice(1);
    lines.push(`  public enum ${enumName} {`);
    for (const t of group) {
      const key = applyCase(splitNameSegments(t.name), 'camel');
      const safeKey = /^\d/.test(key) ? `s${key}` : key;
      lines.push(`    public static let ${safeKey}: CGFloat = ${swiftNumber(resolveTokenValue(t, map, 'light').value, options.baseFontSize)}`);
    }
    lines.push('  }', '');
  }

  lines.push('}');
  return lines.join('\n');
}

function emitAndroidXml(tokens: readonly DesignToken[], options: ExportOptions): string {
  const map = buildTokenMap(tokens);
  const colorLines: string[] = [];
  const darkLines: string[] = [];
  const dimenLines: string[] = [];

  for (const token of tokens) {
    const id = formatTokenIdentifier(token.category, token.name, 'snake', options.prefix);
    if (token.category === 'color') {
      colorLines.push(`  <color name="${escapeXml(id)}">${escapeXml(toAndroidHex(resolveTokenValue(token, map, 'light').value))}</color>`);
      if (token.darkValue?.trim()) {
        darkLines.push(`  <color name="${escapeXml(id)}">${escapeXml(toAndroidHex(resolveTokenValue(token, map, 'dark').value))}</color>`);
      }
    } else if (token.category === 'spacing' || token.category === 'radius') {
      const px = convertDimension(resolveTokenValue(token, map, 'light').value, 'px', options.baseFontSize);
      const val = px.replace(/px$/i, 'dp');
      dimenLines.push(`  <dimen name="${escapeXml(id)}">${escapeXml(val)}</dimen>`);
    } else if (token.category === 'typography') {
      const px = convertDimension(resolveTokenValue(token, map, 'light').value, 'px', options.baseFontSize);
      const val = px.replace(/px$/i, 'sp');
      dimenLines.push(`  <dimen name="${escapeXml(id)}">${escapeXml(val)}</dimen>`);
    }
  }

  const blocks = [
    `<!-- res/values/colors.xml -->\n<resources>\n${colorLines.join('\n')}\n</resources>`,
  ];
  if (darkLines.length > 0) {
    blocks.push(`<!-- res/values-night/colors.xml -->\n<resources>\n${darkLines.join('\n')}\n</resources>`);
  }
  if (dimenLines.length > 0) {
    blocks.push(`<!-- res/values/dimens.xml -->\n<resources>\n${dimenLines.join('\n')}\n</resources>`);
  }
  return blocks.join('\n\n');
}

export function exportTokens(
  tokens: readonly DesignToken[],
  format: ExportFormat,
  options: ExportOptions = DEFAULT_EXPORT_OPTIONS,
): string {
  const safeOptions: ExportOptions = {
    prefix: sanitizePrefix(options.prefix),
    namingCase: options.namingCase,
    unit: options.unit,
    baseFontSize: clampBaseFontSize(options.baseFontSize),
    resolveAliases: options.resolveAliases,
  };
  switch (format) {
    case 'dtcg':
      return emitDtcg(tokens, safeOptions);
    case 'css':
      return emitCss(tokens, safeOptions);
    case 'tailwind-v4':
      return emitTailwindV4(tokens, safeOptions);
    case 'tailwind-v3':
      return emitTailwindV3(tokens, safeOptions);
    case 'scss':
      return emitScss(tokens, safeOptions);
    case 'typescript':
      return emitTypeScript(tokens, safeOptions);
    case 'swift':
      return emitSwift(tokens, safeOptions);
    case 'android-xml':
      return emitAndroidXml(tokens, safeOptions);
  }
}

// ---------------------------------------------------------------------------
// W3C DTCG / Flat JSON Importer
// ---------------------------------------------------------------------------

function inferCategory(path: string[], dtcgType: string | undefined, value: string): TokenCategory {
  const t = dtcgType?.toLowerCase();
  if (t === 'color') return 'color';
  if (t === 'shadow') return 'shadow';
  const joined = path.join('.').toLowerCase();
  const head = path[0]?.toLowerCase() ?? '';
  if (head.includes('color') || parseColorToRgb(value) !== null) return 'color';
  if (head.includes('shadow') || joined.includes('shadow') || /\d+px\s+\d+px/.test(value)) return 'shadow';
  if (head.includes('radi') || joined.includes('radius')) return 'radius';
  if (head.includes('font') || head.includes('type') || head.includes('typo') || head.includes('text')) return 'typography';
  return 'spacing';
}

function stripCategoryPrefix(path: string[], category: TokenCategory): string {
  if (path.length <= 1) return sanitizeTokenName(path[0] ?? 'token') || 'token';
  const head = path[0].toLowerCase();
  const matches =
    head === category ||
    (category === 'color' && head === 'colors') ||
    (category === 'radius' && head === 'radii') ||
    (category === 'typography' && (head === 'font' || head === 'fontsize' || head === 'text')) ||
    (category === 'shadow' && head === 'shadows');
  const trimmed = matches ? path.slice(1) : path;
  return sanitizeTokenName(trimmed.join('.')) || 'token';
}

export function importTokensFromJson(rawJson: string): ImportResult {
  const text = rawJson.trim();
  if (!text) return { ok: false, error: 'empty' };
  if (text.length > BOUNDS.maxImportBytes) return { ok: false, error: 'too-large' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'invalid-json' };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'invalid-json' };
  }

  const collected: DesignToken[] = [];
  let skipped = 0;
  let exceededDepth = false;

  const walk = (node: Record<string, unknown>, path: string[], depth: number): void => {
    if (depth > BOUNDS.maxImportDepth) {
      exceededDepth = true;
      return;
    }
    if ('$value' in node) {
      const val = node.$value;
      if (typeof val !== 'string' && typeof val !== 'number') {
        skipped += 1;
        return;
      }
      const valueStr = String(val).trim();
      const dtcgType = typeof node.$type === 'string' ? node.$type : undefined;
      const category = inferCategory(path, dtcgType, valueStr);
      const name = stripCategoryPrefix(path, category);
      const description = typeof node.$description === 'string' ? node.$description.trim() : undefined;
      const ext = node.$extensions as { mode?: { dark?: unknown } } | undefined;
      const darkValue =
        category === 'color' && typeof ext?.mode?.dark === 'string'
          ? ext.mode.dark.trim()
          : undefined;
      collected.push({
        id: `imp-${collected.length + 1}-${category}-${name.replace(/\./g, '-')}`,
        category,
        name,
        value: valueStr,
        ...(darkValue ? { darkValue } : {}),
        ...(description ? { description } : {}),
      });
    }

    for (const [key, child] of Object.entries(node)) {
      if (key.startsWith('$')) continue;
      if (typeof child === 'string' || typeof child === 'number') {
        const valueStr = String(child).trim();
        const childPath = [...path, ...key.split('.')];
        const category = inferCategory(childPath, undefined, valueStr);
        const name = stripCategoryPrefix(childPath, category);
        collected.push({
          id: `imp-${collected.length + 1}-${category}-${name.replace(/\./g, '-')}`,
          category,
          name,
          value: valueStr,
        });
      } else if (typeof child === 'object' && child !== null && !Array.isArray(child)) {
        walk(child as Record<string, unknown>, [...path, key], depth + 1);
      } else {
        skipped += 1;
      }
    }
  };

  walk(parsed as Record<string, unknown>, [], 0);

  if (exceededDepth) return { ok: false, error: 'max-depth' };
  if (collected.length === 0) return { ok: false, error: 'no-tokens' };
  if (collected.length > BOUNDS.maxTokens) return { ok: false, error: 'too-many' };

  return { ok: true, tokens: collected, count: collected.length, skipped };
}

export function getPreviewTokens(
  tokens: readonly DesignToken[],
  mode: ThemeMode,
  options: Pick<ExportOptions, 'unit' | 'baseFontSize'>,
): Record<string, string> {
  const map = buildTokenMap(tokens);
  const get = (cat: TokenCategory, name: string, fallback: string): string => {
    const t = map.get(tokenKey(cat, name));
    if (!t) return fallback;
    const res = resolveTokenValue(t, map, mode);
    if (res.error) return fallback;
    return formatOutputValue(cat, res.value, {
      ...DEFAULT_EXPORT_OPTIONS,
      unit: options.unit,
      baseFontSize: options.baseFontSize,
    });
  };
  return {
    bg: get('color', 'bg', mode === 'dark' ? '#09090b' : '#fafaf9'),
    surface: get('color', 'surface', mode === 'dark' ? '#0f172a' : '#ffffff'),
    border: get('color', 'border', mode === 'dark' ? '#27272a' : '#e4e4e7'),
    text: get('color', 'text', mode === 'dark' ? '#f4f4f5' : '#18181b'),
    textMuted: get('color', 'text-muted', mode === 'dark' ? '#a1a1aa' : '#52525b'),
    primary: get('color', 'primary', mode === 'dark' ? '#60a5fa' : '#2563eb'),
    onPrimary: get('color', 'on-primary', mode === 'dark' ? '#09090b' : '#ffffff'),
    danger: get('color', 'danger', mode === 'dark' ? '#f87171' : '#dc2626'),
    success: get('color', 'success', mode === 'dark' ? '#34d399' : '#047857'),
    space2: get('spacing', '2', '8px'),
    space3: get('spacing', '3', '12px'),
    space4: get('spacing', '4', '16px'),
    space6: get('spacing', '6', '24px'),
    radiusSm: get('radius', 'sm', '4px'),
    radiusMd: get('radius', 'md', '8px'),
    radiusLg: get('radius', 'lg', '14px'),
    radiusFull: get('radius', 'full', '9999px'),
    fontXs: get('typography', 'xs', '12px'),
    fontSm: get('typography', 'sm', '14px'),
    fontBase: get('typography', 'base', '16px'),
    fontLg: get('typography', 'lg', '20px'),
    shadowSm: get('shadow', 'sm', '0 1px 2px rgba(0,0,0,0.06)'),
    shadowMd: get('shadow', 'md', '0 4px 12px rgba(0,0,0,0.08)'),
  };
}
