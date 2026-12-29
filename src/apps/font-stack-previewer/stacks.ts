export type StackCategory = 'sans' | 'serif' | 'mono' | 'display';

export type SpecimenId = 'en-pangram' | 'vi-diacritics' | 'code' | 'metrics' | 'paragraph';

export type OutputFormat = 'css' | 'tailwind' | 'custom-prop';

export type PlatformId = 'apple' | 'windows' | 'linux' | 'android' | 'cross' | 'generic';

export type FontStack = {
  id: string;
  name: string;
  labelKey: string;
  descKey: string;
  category: StackCategory;
  tailwindToken: '--font-sans' | '--font-serif' | '--font-mono' | '--font-display';
  families: readonly string[];
  cssValue: string;
};

export type Specimen = {
  id: SpecimenId;
  labelKey: string;
  text: string;
  isCode?: boolean;
  isMetrics?: boolean;
};

export type CustomStackErrorCode =
  | 'empty'
  | 'too_long'
  | 'unsafe_chars'
  | 'unbalanced_quotes'
  | 'empty_family'
  | 'missing_comma'
  | 'invalid_family'
  | 'too_many_families';

export type ParsedCustomStack = {
  families: string[];
  cssValue: string;
  hasGenericFallback: boolean;
  genericFallback: string | null;
};

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: CustomStackErrorCode };

export const GENERIC_CSS_FAMILIES: readonly string[] = [
  'sans-serif',
  'serif',
  'monospace',
  'cursive',
  'fantasy',
  'system-ui',
  'ui-serif',
  'ui-sans-serif',
  'ui-monospace',
  'ui-rounded',
  'math',
  'emoji',
  'fangsong',
];

const GENERIC_SET = new Set(GENERIC_CSS_FAMILIES);

export const STACK_CATEGORIES: readonly StackCategory[] = ['sans', 'serif', 'mono', 'display'];

export const FONT_WEIGHT_OPTIONS: readonly number[] = [300, 400, 500, 600, 700, 800];

export const DEFAULT_TYPOGRAPHY = {
  fontSize: 22,
  fontWeight: 400,
  lineHeight: 1.5,
  letterSpacing: 0,
  tabularNums: true,
} as const;

export const MAX_CUSTOM_STACK_LENGTH = 500;
export const MAX_CUSTOM_FAMILIES = 20;

export const FONT_STACKS: readonly FontStack[] = [
  {
    id: 'system-ui',
    name: 'System UI',
    labelKey: 'stackSystemUi',
    descKey: 'descSystemUi',
    category: 'sans',
    tailwindToken: '--font-sans',
    families: ['system-ui', 'sans-serif'],
    cssValue: 'system-ui, sans-serif',
  },
  {
    id: 'neo-grotesque',
    name: 'Neo-Grotesque',
    labelKey: 'stackNeoGrotesque',
    descKey: 'descNeoGrotesque',
    category: 'sans',
    tailwindToken: '--font-sans',
    families: ['Inter', 'Roboto', 'Helvetica Neue', 'Arial Nova', 'Nimbus Sans', 'Arial', 'sans-serif'],
    cssValue: "Inter, Roboto, 'Helvetica Neue', 'Arial Nova', 'Nimbus Sans', Arial, sans-serif",
  },
  {
    id: 'geometric-humanist',
    name: 'Geometric Humanist',
    labelKey: 'stackGeometricHumanist',
    descKey: 'descGeometricHumanist',
    category: 'sans',
    tailwindToken: '--font-sans',
    families: ['Avenir', 'Montserrat', 'Corbel', 'URW Gothic', 'source-sans-pro', 'sans-serif'],
    cssValue: "Avenir, Montserrat, Corbel, 'URW Gothic', source-sans-pro, sans-serif",
  },
  {
    id: 'humanist',
    name: 'Humanist',
    labelKey: 'stackHumanist',
    descKey: 'descHumanist',
    category: 'sans',
    tailwindToken: '--font-sans',
    families: ['Seravek', 'Gill Sans Nova', 'Ubuntu', 'Calibri', 'DejaVu Sans', 'source-sans-pro', 'sans-serif'],
    cssValue: "Seravek, 'Gill Sans Nova', Ubuntu, Calibri, 'DejaVu Sans', source-sans-pro, sans-serif",
  },
  {
    id: 'rounded-sans',
    name: 'Rounded Sans',
    labelKey: 'stackRoundedSans',
    descKey: 'descRoundedSans',
    category: 'sans',
    tailwindToken: '--font-sans',
    families: [
      'ui-rounded',
      'Hiragino Maru Gothic ProN',
      'Quicksand',
      'Comfortaa',
      'Manjari',
      'Arial Rounded MT',
      'Arial Rounded MT Bold',
      'Calibri',
      'source-sans-pro',
      'sans-serif',
    ],
    cssValue:
      "ui-rounded, 'Hiragino Maru Gothic ProN', Quicksand, Comfortaa, Manjari, 'Arial Rounded MT', 'Arial Rounded MT Bold', Calibri, source-sans-pro, sans-serif",
  },
  {
    id: 'transitional',
    name: 'Transitional',
    labelKey: 'stackTransitional',
    descKey: 'descTransitional',
    category: 'serif',
    tailwindToken: '--font-serif',
    families: ['Charter', 'Bitstream Charter', 'Sitka Text', 'Cambria', 'serif'],
    cssValue: "Charter, 'Bitstream Charter', 'Sitka Text', Cambria, serif",
  },
  {
    id: 'old-style',
    name: 'Old Style',
    labelKey: 'stackOldStyle',
    descKey: 'descOldStyle',
    category: 'serif',
    tailwindToken: '--font-serif',
    families: ['Iowan Old Style', 'Palatino Linotype', 'URW Palladio L', 'P052', 'serif'],
    cssValue: "'Iowan Old Style', 'Palatino Linotype', 'URW Palladio L', P052, serif",
  },
  {
    id: 'didone-editorial',
    name: 'Didone / Editorial',
    labelKey: 'stackDidoneEditorial',
    descKey: 'descDidoneEditorial',
    category: 'serif',
    tailwindToken: '--font-serif',
    families: ['Didot', 'Bodoni MT', 'Noto Serif Display', 'URW Palladio L', 'P052', 'Sylfaen', 'serif'],
    cssValue: "Didot, 'Bodoni MT', 'Noto Serif Display', 'URW Palladio L', P052, Sylfaen, serif",
  },
  {
    id: 'slab-serif',
    name: 'Slab Serif',
    labelKey: 'stackSlabSerif',
    descKey: 'descSlabSerif',
    category: 'serif',
    tailwindToken: '--font-serif',
    families: ['Rockwell', 'Rockwell Nova', 'Roboto Slab', 'DejaVu Serif', 'Sitka Small', 'serif'],
    cssValue: "Rockwell, 'Rockwell Nova', 'Roboto Slab', 'DejaVu Serif', 'Sitka Small', serif",
  },
  {
    id: 'monospace-code',
    name: 'Monospace Code',
    labelKey: 'stackMonospaceCode',
    descKey: 'descMonospaceCode',
    category: 'mono',
    tailwindToken: '--font-mono',
    families: ['ui-monospace', 'Cascadia Code', 'Source Code Pro', 'Menlo', 'Consolas', 'DejaVu Sans Mono', 'monospace'],
    cssValue: "ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, Consolas, 'DejaVu Sans Mono', monospace",
  },
  {
    id: 'monospace-slab',
    name: 'Monospace Slab',
    labelKey: 'stackMonospaceSlab',
    descKey: 'descMonospaceSlab',
    category: 'mono',
    tailwindToken: '--font-mono',
    families: ['Nimbus Mono PS', 'Courier New', 'monospace'],
    cssValue: "'Nimbus Mono PS', 'Courier New', monospace",
  },
  {
    id: 'handwritten',
    name: 'Handwritten',
    labelKey: 'stackHandwritten',
    descKey: 'descHandwritten',
    category: 'display',
    tailwindToken: '--font-display',
    families: ['Segoe Print', 'Bradley Hand', 'Chilanka', 'TSCu_Comic', 'casual', 'cursive'],
    cssValue: "'Segoe Print', 'Bradley Hand', Chilanka, TSCu_Comic, casual, cursive",
  },
];

export const SPECIMENS: readonly Specimen[] = [
  {
    id: 'en-pangram',
    labelKey: 'specimenEn',
    text: 'The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs! 0123456789 — Il1O0',
  },
  {
    id: 'vi-diacritics',
    labelKey: 'specimenVi',
    text: 'Tiếng Việt đầy đủ dấu câu: Ăn quả nhớ kẻ trồng cây, uống nước nhớ nguồn. Ắ Ằ Ẳ Ẵ Ặ · Ấ Ầ Ẩ Ẫ Ậ · Đ đ · Ố Ồ Ổ Ỗ Ộ · Ớ Ờ Ở Ỡ Ợ · Ứ Ừ Ử Ữ Ự — “Chuẩn mực” & 0123456789.',
  },
  {
    id: 'code',
    labelKey: 'specimenCode',
    isCode: true,
    text: `const stack = ['Inter', 'Roboto', 'sans-serif'];\nfunction toCss(list: string[]): string {\n  const zeroCheck = 0O1 !== 10 ? '!=' : '===';\n  return \`font-family: \${list.join(', ')}; /* \${zeroCheck} */\`;\n}`,
  },
  {
    id: 'metrics',
    labelKey: 'specimenMetrics',
    isMetrics: true,
    text: '1,248.90  |  1,111.11  |  9,876.54  |  0.0042  |  18.6%  |  99.98%',
  },
  {
    id: 'paragraph',
    labelKey: 'specimenParagraph',
    text: 'Zero-download system font stacks render instantly on the very first paint. There are no external font requests blocking LCP, no invisible text flashes, and no layout shifts when a fallback swaps to a web font. Good typography starts with reliable rhythm, crisp diacritics, and predictable tabular numerals.',
  },
];

export type MetricRow = {
  labelKey: string;
  current: string;
  previous: string;
  delta: string;
};

export const METRIC_ROWS: readonly MetricRow[] = [
  { labelKey: 'metricRevenue', current: '$128,450.00', previous: '$111,110.25', delta: '+15.6%' },
  { labelKey: 'metricLatency', current: '18.42 ms', previous: '24.89 ms', delta: '-26.0%' },
  { labelKey: 'metricConversion', current: '4.18%', previous: '3.91%', delta: '+0.27%' },
  { labelKey: 'metricUsers', current: '89,402', previous: '81,119', delta: '+10.2%' },
];

const FAMILY_PLATFORM_MAP: Record<string, PlatformId> = {
  '-apple-system': 'apple',
  'helvetica neue': 'apple',
  avenir: 'apple',
  seravek: 'apple',
  'gill sans nova': 'apple',
  'hiragino maru gothic pron': 'apple',
  charter: 'apple',
  'iowan old style': 'apple',
  didot: 'apple',
  menlo: 'apple',
  'bradley hand': 'apple',
  'arial nova': 'windows',
  corbel: 'windows',
  calibri: 'windows',
  'arial rounded mt': 'windows',
  'arial rounded mt bold': 'windows',
  'sitka text': 'windows',
  'sitka small': 'windows',
  cambria: 'windows',
  'palatino linotype': 'windows',
  'bodoni mt': 'windows',
  sylfaen: 'windows',
  rockwell: 'windows',
  'rockwell nova': 'windows',
  'cascadia code': 'windows',
  consolas: 'windows',
  'segoe print': 'windows',
  'nimbus sans': 'linux',
  'urw gothic': 'linux',
  ubuntu: 'linux',
  'dejavu sans': 'linux',
  'bitstream charter': 'linux',
  'urw palladio l': 'linux',
  p052: 'linux',
  'dejavu serif': 'linux',
  'dejavu sans mono': 'linux',
  'nimbus mono ps': 'linux',
  chilanka: 'linux',
  tscu_comic: 'linux',
  roboto: 'android',
  'roboto slab': 'android',
  'noto serif display': 'android',
  casual: 'android',
  inter: 'cross',
  montserrat: 'cross',
  quicksand: 'cross',
  comfortaa: 'cross',
  manjari: 'cross',
  'source code pro': 'cross',
  'source-sans-pro': 'cross',
  arial: 'cross',
  'courier new': 'cross',
};

export function getFamilyPlatform(family: string): PlatformId {
  const key = family.trim().toLowerCase();
  if (GENERIC_SET.has(key)) return 'generic';
  return FAMILY_PLATFORM_MAP[key] ?? 'cross';
}

export function isGenericFamily(family: string): boolean {
  return GENERIC_SET.has(family.trim().toLowerCase());
}

export function formatFamilyToken(family: string): string {
  const trimmed = family.trim();
  if (isGenericFamily(trimmed)) return trimmed.toLowerCase();
  // A bare CSS-wide keyword would make the whole declaration invalid.
  if (/^(?:inherit|initial|unset|revert|revert-layer|default)$/i.test(trimmed)) return `'${trimmed}'`;
  // Safe identifier without spaces or special punctuation stays unquoted
  if (/^(?:-apple-system|[A-Za-z][A-Za-z0-9_-]*)$/.test(trimmed)) return trimmed;
  return `'${trimmed}'`;
}

// Rejects CSS injection characters: ; { } newlines, null bytes, angle brackets, backslashes, comments, url(, @, :
const UNSAFE_PATTERN = /[;{}\r\n\0<>\\@:]|\/\*|\*\/|\burl\s*\(/i;
// Safe individual family name characters (Unicode letters and combining marks, digits, spaces, hyphen, underscore, dot, plus)
// -apple-system is the one hyphen-led name allowed: Safari only honours it unquoted.
const SAFE_FAMILY_PATTERN = /^(?:-apple-system|[\p{L}\p{N}][\p{L}\p{M}\p{N} ._+-]*)$/u;

export function parseCustomFontStack(input: string): ParseResult<ParsedCustomStack> {
  const raw = input.trim();
  if (!raw) return { ok: false, error: 'empty' };
  if (raw.length > MAX_CUSTOM_STACK_LENGTH) return { ok: false, error: 'too_long' };
  if (UNSAFE_PATTERN.test(raw)) return { ok: false, error: 'unsafe_chars' };

  // Split by comma outside matching quotes
  const segments: { text: string; quoted: boolean }[] = [];
  let current = '';
  let quoted = false;
  let quote: '"' | "'" | null = null;
  // A quoted name must be a whole list entry; text beside it means a comma is missing.
  let missingComma = false;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      if (quoted || current.trim()) missingComma = true;
      quote = ch;
      quoted = true;
      continue;
    }
    if (ch === ',') {
      segments.push({ text: current, quoted });
      current = '';
      quoted = false;
      continue;
    }
    if (quoted && ch.trim()) missingComma = true;
    current += ch;
  }

  if (quote !== null) return { ok: false, error: 'unbalanced_quotes' };
  if (missingComma) return { ok: false, error: 'missing_comma' };
  segments.push({ text: current, quoted });

  if (segments.length > MAX_CUSTOM_FAMILIES) return { ok: false, error: 'too_many_families' };

  const families: string[] = [];
  for (const seg of segments) {
    const cleaned = seg.text.trim().replace(/\s+/g, ' ');
    if (!cleaned) return { ok: false, error: 'empty_family' };
    if (!SAFE_FAMILY_PATTERN.test(cleaned)) return { ok: false, error: 'invalid_family' };
    // A quoted generic ('serif') names an installed font, not the generic keyword: keep its quotes.
    if (isGenericFamily(cleaned)) families.push(seg.quoted ? `'${cleaned}'` : cleaned.toLowerCase());
    else families.push(cleaned);
  }

  const last = families[families.length - 1];
  const hasGenericFallback = isGenericFamily(last);
  // A stack of one CSS-wide keyword stays bare, so `font-family: inherit` keeps its meaning. In a list it must be quoted.
  const loneKeyword =
    families.length === 1 && /^(?:inherit|initial|unset|revert|revert-layer)$/i.test(last);
  const cssValue = loneKeyword
    ? last.toLowerCase()
    : families.map((family) => (family.startsWith("'") ? family : formatFamilyToken(family))).join(', ');

  return {
    ok: true,
    value: {
      families,
      cssValue,
      hasGenericFallback,
      genericFallback: hasGenericFallback ? last : null,
    },
  };
}

export function formatCssRule(cssValue: string): string {
  return `font-family: ${cssValue};`;
}

export function formatTailwindV4Theme(cssValue: string, token = '--font-sans'): string {
  const safeToken = token.startsWith('--') ? token : `--${token}`;
  return `@theme {\n  ${safeToken}: ${cssValue};\n}`;
}

export function formatCustomProperty(cssValue: string, propertyName = '--font-stack'): string {
  const safeProp = propertyName.startsWith('--') ? propertyName : `--${propertyName}`;
  return `:root {\n  ${safeProp}: ${cssValue};\n}`;
}

export function formatOutput(
  cssValue: string,
  mode: OutputFormat,
  tailwindToken = '--font-sans',
): string {
  switch (mode) {
    case 'css':
      return formatCssRule(cssValue);
    case 'tailwind':
      return formatTailwindV4Theme(cssValue, tailwindToken);
    case 'custom-prop':
      return formatCustomProperty(cssValue);
  }
}

export function getStackById(id: string): FontStack | undefined {
  return FONT_STACKS.find((stack) => stack.id === id);
}

export function filterStacksByCategory(category: StackCategory | 'all'): readonly FontStack[] {
  if (category === 'all') return FONT_STACKS;
  return FONT_STACKS.filter((stack) => stack.category === category);
}
