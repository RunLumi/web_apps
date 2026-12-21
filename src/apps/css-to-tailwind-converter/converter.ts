export type TailwindVersion = 'v4' | 'v3';
export type ColorMatchMode = 'nearest' | 'arbitrary';
export type OutputFormat = 'classes' | 'html' | 'jsx';
export type MatchStatus = 'exact' | 'nearest' | 'arbitrary' | 'unmapped';
export type PresetId = 'saas-card' | 'responsive-navbar' | 'primary-button' | 'form-input-group';

export type ValidationErrorCode =
  | 'empty'
  | 'too_large'
  | 'too_many_declarations'
  | 'invalid_rem_base'
  | 'no_declarations';

export interface ConvertOptions {
  version: TailwindVersion;
  prefix: string;
  remBase: number;
  logicalProperties: boolean;
  colorMode: ColorMatchMode;
  sortClasses: boolean;
  outputFormat: OutputFormat;
}

export const DEFAULT_OPTIONS: ConvertOptions = {
  version: 'v4',
  prefix: '',
  remBase: 16,
  logicalProperties: false,
  colorMode: 'nearest',
  sortClasses: true,
  outputFormat: 'classes',
};

export const MAX_INPUT_LENGTH = 50_000;
export const MAX_DECLARATIONS = 500;
export const MIN_REM_BASE = 8;
export const MAX_REM_BASE = 32;

export interface ColorMatchMeta {
  inputHex: string;
  matchedName: string;
  matchedHex: string;
  deltaE: number;
  alpha?: number;
}

export interface AuditEntry {
  id: number;
  selector: string;
  variants: string[];
  property: string;
  value: string;
  important: boolean;
  classes: string[];
  status: MatchStatus;
  color?: ColorMatchMeta;
  noteCode?:
    | 'shorthand_expanded'
    | 'nearest_palette'
    | 'arbitrary_value'
    | 'logical_mapped'
    | 'unsupported_rule'
    | 'unknown_property'
    | 'unsupported_value'
    | 'v4_syntax'
    | 'custom_property';
}

export interface RuleGroup {
  selector: string;
  variants: string[];
  classes: string[];
  formatted: string;
}

export interface ConversionStats {
  total: number;
  exact: number;
  nearest: number;
  arbitrary: number;
  unmapped: number;
  mapped: number;
  coverage: number;
  uniqueClasses: number;
}

export interface ConversionResult {
  ok: true;
  classes: string[];
  rawOutput: string;
  formattedOutput: string;
  htmlOutput: string;
  jsxOutput: string;
  rules: RuleGroup[];
  audit: AuditEntry[];
  stats: ConversionStats;
}

export interface ConversionError {
  ok: false;
  errorCode: ValidationErrorCode;
}

export type ConversionOutcome = ConversionResult | ConversionError;

export interface PresetDefinition {
  id: PresetId;
  css: string;
}

export const PRESETS: PresetDefinition[] = [
  {
    id: 'saas-card',
    css: `.card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 384px;
  padding: 24px;
  background-color: #ffffff;
  color: #0f172a;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
  transition: all 200ms ease-in-out;
}

.card:hover {
  border-color: #93c5fd;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

@media (min-width: 768px) {
  .card {
    padding: 32px;
  }
}`,
  },
  {
    id: 'responsive-navbar',
    css: `.navbar {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  background-color: #ffffff;
  border-bottom: 1px solid #e5e7eb;
  position: sticky;
  top: 0;
  z-index: 40;
}

@media (min-width: 768px) {
  .navbar {
    flex-direction: row;
    align-items: center;
    padding: 16px 32px;
  }
}

@media (prefers-color-scheme: dark) {
  .navbar {
    background-color: #0f172a;
    border-color: #334155;
  }
}`,
  },
  {
    id: 'primary-button',
    css: `.btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px 20px;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  color: #ffffff;
  background-color: #1d4ed8;
  border: 1px solid transparent;
  border-radius: 8px;
  cursor: pointer;
  user-select: none;
  transition: background-color 150ms ease;
}

.btn-primary:hover {
  background-color: #1e40af;
}

.btn-primary:focus-visible {
  outline: none;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}`,
  },
  {
    id: 'form-input-group',
    css: `.input {
  display: block;
  width: 100%;
  padding: 10px 14px;
  font-size: 14px;
  line-height: 20px;
  color: #111827;
  background-color: #f9fafb;
  border: 1px solid #d1d5db;
  border-radius: 6px;
}

.input::placeholder {
  color: #9ca3af;
}

.input:focus {
  border-color: #2563eb;
  background-color: #ffffff;
  outline: none;
}

.input:disabled {
  background-color: #f3f4f6;
  color: #6b7280;
  cursor: not-allowed;
}`,
  },
];

// Tailwind palette hex reference (covers core v3/v4 default families).
const PALETTE_DATA: Readonly<Record<string, readonly [string, string][]>> = {
  slate: [
    ['50', '#f8fafc'], ['100', '#f1f5f9'], ['200', '#e2e8f0'], ['300', '#cbd5e1'],
    ['400', '#94a3b8'], ['500', '#64748b'], ['600', '#475569'], ['700', '#334155'],
    ['800', '#1e293b'], ['900', '#0f172a'], ['950', '#020617'],
  ],
  gray: [
    ['50', '#f9fafb'], ['100', '#f3f4f6'], ['200', '#e5e7eb'], ['300', '#d1d5db'],
    ['400', '#9ca3af'], ['500', '#6b7280'], ['600', '#4b5563'], ['700', '#374151'],
    ['800', '#1f2937'], ['900', '#111827'], ['950', '#030712'],
  ],
  zinc: [
    ['50', '#fafafa'], ['100', '#f4f4f5'], ['200', '#e4e4e7'], ['300', '#d4d4d8'],
    ['400', '#a1a1aa'], ['500', '#71717a'], ['600', '#52525b'], ['700', '#3f3f46'],
    ['800', '#27272a'], ['900', '#18181b'], ['950', '#09090b'],
  ],
  neutral: [
    ['50', '#fafafa'], ['100', '#f5f5f5'], ['200', '#e5e5e5'], ['300', '#d4d4d4'],
    ['400', '#a3a3a3'], ['500', '#737373'], ['600', '#525252'], ['700', '#404040'],
    ['800', '#262626'], ['900', '#171717'], ['950', '#0a0a0a'],
  ],
  stone: [
    ['50', '#fafaf9'], ['100', '#f5f5f4'], ['200', '#e7e5e4'], ['300', '#d6d3d1'],
    ['400', '#a8a29e'], ['500', '#78716c'], ['600', '#57534e'], ['700', '#44403c'],
    ['800', '#292524'], ['900', '#1c1917'], ['950', '#0c0a09'],
  ],
  red: [
    ['50', '#fef2f2'], ['100', '#fee2e2'], ['200', '#fecaca'], ['300', '#fca5a5'],
    ['400', '#f87171'], ['500', '#ef4444'], ['600', '#dc2626'], ['700', '#b91c1c'],
    ['800', '#991b1b'], ['900', '#7f1d1d'], ['950', '#450a0a'],
  ],
  orange: [
    ['50', '#fff7ed'], ['100', '#ffedd5'], ['200', '#fed7aa'], ['300', '#fdba74'],
    ['400', '#fb923c'], ['500', '#f97316'], ['600', '#ea580c'], ['700', '#c2410c'],
    ['800', '#9a3412'], ['900', '#7c2d12'], ['950', '#431407'],
  ],
  amber: [
    ['50', '#fffbeb'], ['100', '#fef3c7'], ['200', '#fde68a'], ['300', '#fcd34d'],
    ['400', '#fbbf24'], ['500', '#f59e0b'], ['600', '#d97706'], ['700', '#b45309'],
    ['800', '#92400e'], ['900', '#78350f'], ['950', '#451a03'],
  ],
  yellow: [
    ['50', '#fefce8'], ['100', '#fef9c3'], ['200', '#fef08a'], ['300', '#fde047'],
    ['400', '#facc15'], ['500', '#eab308'], ['600', '#ca8a04'], ['700', '#a16207'],
    ['800', '#854d0e'], ['900', '#713f12'], ['950', '#422006'],
  ],
  lime: [
    ['50', '#f7fee7'], ['100', '#ecfccb'], ['200', '#d9f99d'], ['300', '#bef264'],
    ['400', '#a3e635'], ['500', '#84cc16'], ['600', '#65a30d'], ['700', '#4d7c0f'],
    ['800', '#3f6212'], ['900', '#365314'], ['950', '#1a2e05'],
  ],
  green: [
    ['50', '#f0fdf4'], ['100', '#dcfce7'], ['200', '#bbf7d0'], ['300', '#86efac'],
    ['400', '#4ade80'], ['500', '#22c55e'], ['600', '#16a34a'], ['700', '#15803d'],
    ['800', '#166534'], ['900', '#14532d'], ['950', '#052e16'],
  ],
  emerald: [
    ['50', '#ecfdf5'], ['100', '#d1fae5'], ['200', '#a7f3d0'], ['300', '#6ee7b7'],
    ['400', '#34d399'], ['500', '#10b981'], ['600', '#059669'], ['700', '#047857'],
    ['800', '#065f46'], ['900', '#064e3b'], ['950', '#022c22'],
  ],
  teal: [
    ['50', '#f0fdfa'], ['100', '#ccfbf1'], ['200', '#99f6e4'], ['300', '#5eead4'],
    ['400', '#2dd4bf'], ['500', '#14b8a6'], ['600', '#0d9488'], ['700', '#0f766e'],
    ['800', '#115e59'], ['900', '#134e4a'], ['950', '#042f2e'],
  ],
  cyan: [
    ['50', '#ecfeff'], ['100', '#cffafe'], ['200', '#a5f3fc'], ['300', '#67e8f9'],
    ['400', '#22d3ee'], ['500', '#06b6d4'], ['600', '#0891b2'], ['700', '#0e7490'],
    ['800', '#155e75'], ['900', '#164e63'], ['950', '#083344'],
  ],
  sky: [
    ['50', '#f0f9ff'], ['100', '#e0f2fe'], ['200', '#bae6fd'], ['300', '#7dd3fc'],
    ['400', '#38bdf8'], ['500', '#0ea5e9'], ['600', '#0284c7'], ['700', '#0369a1'],
    ['800', '#075985'], ['900', '#0c4a6e'], ['950', '#082f49'],
  ],
  blue: [
    ['50', '#eff6ff'], ['100', '#dbeafe'], ['200', '#bfdbfe'], ['300', '#93c5fd'],
    ['400', '#60a5fa'], ['500', '#3b82f6'], ['600', '#2563eb'], ['700', '#1d4ed8'],
    ['800', '#1e40af'], ['900', '#1e3a8a'], ['950', '#172554'],
  ],
  indigo: [
    ['50', '#eef2ff'], ['100', '#e0e7ff'], ['200', '#c7d2fe'], ['300', '#a5b4fc'],
    ['400', '#818cf8'], ['500', '#6366f1'], ['600', '#4f46e5'], ['700', '#4338ca'],
    ['800', '#3730a3'], ['900', '#312e81'], ['950', '#1e1b4b'],
  ],
  violet: [
    ['50', '#f5f3ff'], ['100', '#ede9fe'], ['200', '#ddd6fe'], ['300', '#c4b5fd'],
    ['400', '#a78bfa'], ['500', '#8b5cf6'], ['600', '#7c3aed'], ['700', '#6d28d9'],
    ['800', '#5b21b6'], ['900', '#4c1d95'], ['950', '#2e1065'],
  ],
  purple: [
    ['50', '#faf5ff'], ['100', '#f3e8ff'], ['200', '#e9d5ff'], ['300', '#d8b4fe'],
    ['400', '#c084fc'], ['500', '#a855f7'], ['600', '#9333ea'], ['700', '#7e22ce'],
    ['800', '#6b21a8'], ['900', '#581c87'], ['950', '#3b0764'],
  ],
  fuchsia: [
    ['50', '#fdf4ff'], ['100', '#fae8ff'], ['200', '#f5d0fe'], ['300', '#f0abfc'],
    ['400', '#e879f9'], ['500', '#d946ef'], ['600', '#c026d3'], ['700', '#a21caf'],
    ['800', '#86198f'], ['900', '#701a75'], ['950', '#4a044e'],
  ],
  pink: [
    ['50', '#fdf2f8'], ['100', '#fce7f3'], ['200', '#fbcfe8'], ['300', '#f9a8d4'],
    ['400', '#f472b6'], ['500', '#ec4899'], ['600', '#db2777'], ['700', '#be185d'],
    ['800', '#9d174d'], ['900', '#831843'], ['950', '#500724'],
  ],
  rose: [
    ['50', '#fff1f2'], ['100', '#ffe4e6'], ['200', '#fecdd3'], ['300', '#fda4af'],
    ['400', '#fb7185'], ['500', '#f43f5e'], ['600', '#e11d48'], ['700', '#be123c'],
    ['800', '#9f1239'], ['900', '#881337'], ['950', '#4c0519'],
  ],
};

interface PaletteSwatch {
  name: string;
  hex: string;
  lab: [number, number, number];
}

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const rl = srgbToLinear(r);
  const gl = srgbToLinear(g);
  const bl = srgbToLinear(b);
  let x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  let y = rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175;
  let z = (rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = f(x);
  y = f(y);
  z = f(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

export function deltaE76(a: [number, number, number], b: [number, number, number]): number {
  const dl = a[0] - b[0];
  const da = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dl * dl + da * da + db * db);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)].map((n) => n.toString(16).padStart(2, '0')).join('')
  );
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = Math.max(0, Math.min(1, s));
  const ln = Math.max(0, Math.min(1, l));
  if (sn === 0) {
    const v = Math.round(ln * 255);
    return [v, v, v];
  }
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const hue2rgb = (t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };
  return [
    Math.round(hue2rgb(hn + 1 / 3) * 255),
    Math.round(hue2rgb(hn) * 255),
    Math.round(hue2rgb(hn - 1 / 3) * 255),
  ];
}

const TAILWIND_SWATCHES: PaletteSwatch[] = [
  { name: 'black', hex: '#000000', lab: rgbToLab(0, 0, 0) },
  { name: 'white', hex: '#ffffff', lab: rgbToLab(255, 255, 255) },
];
const EXACT_HEX_MAP = new Map<string, string>([
  ['#000000', 'black'],
  ['#ffffff', 'white'],
]);

for (const [family, shades] of Object.entries(PALETTE_DATA)) {
  for (const [shade, hex] of shades) {
    const [r, g, b] = hexToRgb(hex);
    const name = `${family}-${shade}`;
    TAILWIND_SWATCHES.push({ name, hex, lab: rgbToLab(r, g, b) });
    if (!EXACT_HEX_MAP.has(hex)) {
      EXACT_HEX_MAP.set(hex, name);
    }
  }
}

const NAMED_COLORS: Readonly<Record<string, string>> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#008000',
  blue: '#0000ff',
  yellow: '#ffff00',
  cyan: '#00ffff',
  aqua: '#00ffff',
  magenta: '#ff00ff',
  fuchsia: '#ff00ff',
  gray: '#808080',
  grey: '#808080',
  silver: '#c0c0c0',
  maroon: '#800000',
  olive: '#808000',
  lime: '#00ff00',
  purple: '#800080',
  teal: '#008080',
  navy: '#000080',
  orange: '#ffa500',
  pink: '#ffc0cb',
  brown: '#a52a2a',
  gold: '#ffd700',
  coral: '#ff7f50',
  crimson: '#dc143c',
  indigo: '#4b0082',
  violet: '#ee82ee',
  tomato: '#ff6347',
  turquoise: '#40e0d0',
  salmon: '#fa8072',
  skyblue: '#87ceeb',
  steelblue: '#4682b4',
  slategray: '#708090',
  slategrey: '#708090',
  rebeccapurple: '#663399',
  lightgray: '#d3d3d3',
  lightgrey: '#d3d3d3',
  darkgray: '#a9a9a9',
  darkgrey: '#a9a9a9',
  dimgray: '#696969',
  dimgrey: '#696969',
  whitesmoke: '#f5f5f5',
  ghostwhite: '#f8f8ff',
  snow: '#fffafa',
  ivory: '#fffff0',
  beige: '#f5f5dc',
  khaki: '#f0e68c',
  lavender: '#e6e6fa',
  plum: '#dda0dd',
  orchid: '#da70d6',
  chocolate: '#d2691e',
  sienna: '#a0522d',
  tan: '#d2b48c',
  wheat: '#f5deb3',
  mintcream: '#f5fffa',
  honeydew: '#f0fff0',
  azure: '#f0ffff',
  aliceblue: '#f0f8ff',
  cornflowerblue: '#6495ed',
  dodgerblue: '#1e90ff',
  royalblue: '#4169e1',
  midnightblue: '#191970',
  darkblue: '#00008b',
  darkred: '#8b0000',
  darkgreen: '#006400',
  seagreen: '#2e8b57',
  forestgreen: '#228b22',
  limegreen: '#32cd32',
  hotpink: '#ff69b4',
  deeppink: '#ff1493',
  firebrick: '#b22222',
  indianred: '#cd5c5c',
  peru: '#cd853f',
  sandybrown: '#f4a460',
  darkorange: '#ff8c00',
  orangered: '#ff4500',
};

export interface ParsedColor {
  keyword?: 'transparent' | 'current' | 'inherit';
  hex?: string;
  rgb?: [number, number, number];
  alpha: number;
}

export function parseCssColor(raw: string): ParsedColor | null {
  const s = raw.trim().toLowerCase();
  if (s === 'transparent') return { keyword: 'transparent', alpha: 0 };
  if (s === 'currentcolor' || s === 'current') return { keyword: 'current', alpha: 1 };
  if (s === 'inherit') return { keyword: 'inherit', alpha: 1 };

  if (s.startsWith('#')) {
    const h = s.slice(1);
    if (!/^[0-9a-f]+$/.test(h)) return null;
    if (h.length === 3) {
      const r = parseInt(h[0] + h[0], 16);
      const g = parseInt(h[1] + h[1], 16);
      const b = parseInt(h[2] + h[2], 16);
      return { hex: rgbToHex(r, g, b), rgb: [r, g, b], alpha: 1 };
    }
    if (h.length === 4) {
      const r = parseInt(h[0] + h[0], 16);
      const g = parseInt(h[1] + h[1], 16);
      const b = parseInt(h[2] + h[2], 16);
      const a = parseInt(h[3] + h[3], 16) / 255;
      return { hex: rgbToHex(r, g, b), rgb: [r, g, b], alpha: a };
    }
    if (h.length === 6) {
      const r = parseInt(h.slice(0, 2), 16);
      const g = parseInt(h.slice(2, 4), 16);
      const b = parseInt(h.slice(4, 6), 16);
      return { hex: rgbToHex(r, g, b), rgb: [r, g, b], alpha: 1 };
    }
    if (h.length === 8) {
      const r = parseInt(h.slice(0, 2), 16);
      const g = parseInt(h.slice(2, 4), 16);
      const b = parseInt(h.slice(4, 6), 16);
      const a = parseInt(h.slice(6, 8), 16) / 255;
      return { hex: rgbToHex(r, g, b), rgb: [r, g, b], alpha: a };
    }
    return null;
  }

  const rgbMatch = s.match(/^rgba?\(\s*([^)]+)\s*\)$/);
  if (rgbMatch) {
    const body = rgbMatch[1].replace(/\s*\/\s*/, ',');
    const parts = body.includes(',')
      ? body.split(',').map((p) => p.trim())
      : body.split(/\s+/).filter(Boolean);
    if (parts.length < 3 || parts.length > 4) return null;
    const parseChannel = (p: string) => {
      if (p.endsWith('%')) return (parseFloat(p) / 100) * 255;
      return parseFloat(p);
    };
    const r = parseChannel(parts[0]);
    const g = parseChannel(parts[1]);
    const b = parseChannel(parts[2]);
    let a = 1;
    if (parts[3] !== undefined) {
      a = parts[3].endsWith('%') ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]);
    }
    if ([r, g, b, a].some((n) => Number.isNaN(n))) return null;
    return {
      hex: rgbToHex(r, g, b),
      rgb: [Math.round(r), Math.round(g), Math.round(b)],
      alpha: Math.max(0, Math.min(1, a)),
    };
  }

  const hslMatch = s.match(/^hsla?\(\s*([^)]+)\s*\)$/);
  if (hslMatch) {
    const body = hslMatch[1].replace(/\s*\/\s*/, ',');
    const parts = body.includes(',')
      ? body.split(',').map((p) => p.trim())
      : body.split(/\s+/).filter(Boolean);
    if (parts.length < 3 || parts.length > 4) return null;
    const h = parseFloat(parts[0]);
    const sat = parseFloat(parts[1]) / 100;
    const lit = parseFloat(parts[2]) / 100;
    let a = 1;
    if (parts[3] !== undefined) {
      a = parts[3].endsWith('%') ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]);
    }
    if ([h, sat, lit, a].some((n) => Number.isNaN(n))) return null;
    const [r, g, b] = hslToRgb(h, sat, lit);
    return { hex: rgbToHex(r, g, b), rgb: [r, g, b], alpha: Math.max(0, Math.min(1, a)) };
  }

  const named = NAMED_COLORS[s];
  if (named) {
    return { hex: named, rgb: hexToRgb(named), alpha: 1 };
  }
  return null;
}

const OPACITY_STEPS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100];

function alphaSuffix(alpha: number): string {
  if (alpha >= 0.999) return '';
  const pct = alpha * 100;
  for (const step of OPACITY_STEPS) {
    if (Math.abs(pct - step) <= 0.6) {
      return `/${step}`;
    }
  }
  const trimmed = trimNum(Math.round(pct * 10) / 10);
  return `/[${trimmed}%]`;
}

export function matchTailwindColor(
  hex: string,
): { name: string; hex: string; deltaE: number; exact: boolean } {
  const norm = hex.toLowerCase();
  const exactName = EXACT_HEX_MAP.get(norm);
  if (exactName) {
    return { name: exactName, hex: norm, deltaE: 0, exact: true };
  }
  const [r, g, b] = hexToRgb(norm);
  const lab = rgbToLab(r, g, b);
  let best = TAILWIND_SWATCHES[0];
  let bestDist = Infinity;
  for (const swatch of TAILWIND_SWATCHES) {
    const d = deltaE76(lab, swatch.lab);
    if (d < bestDist) {
      bestDist = d;
      best = swatch;
    }
  }
  return {
    name: best.name,
    hex: best.hex,
    deltaE: Math.round(bestDist * 10) / 10,
    exact: false,
  };
}

function mapColorUtility(
  prefix: string,
  rawValue: string,
  options: ConvertOptions,
): { cls: string; status: MatchStatus; color?: ColorMatchMeta; noteCode?: AuditEntry['noteCode'] } | null {
  const parsed = parseCssColor(rawValue);
  if (!parsed) return null;
  if (parsed.keyword) {
    return { cls: `${prefix}-${parsed.keyword}`, status: 'exact' };
  }
  if (!parsed.hex) return null;
  const matched = matchTailwindColor(parsed.hex);
  const suffix = alphaSuffix(parsed.alpha);
  const colorMeta: ColorMatchMeta = {
    inputHex: parsed.hex,
    matchedName: matched.name,
    matchedHex: matched.hex,
    deltaE: matched.deltaE,
    alpha: parsed.alpha < 0.999 ? Math.round(parsed.alpha * 100) / 100 : undefined,
  };
  if (matched.exact) {
    return { cls: `${prefix}-${matched.name}${suffix}`, status: 'exact', color: colorMeta };
  }
  if (options.colorMode === 'nearest') {
    return {
      cls: `${prefix}-${matched.name}${suffix}`,
      status: 'nearest',
      color: colorMeta,
      noteCode: 'nearest_palette',
    };
  }
  return {
    cls: `${prefix}-[${parsed.hex}]${suffix}`,
    status: 'arbitrary',
    color: colorMeta,
    noteCode: 'arbitrary_value',
  };
}

function trimNum(n: number): string {
  if (Object.is(n, -0)) return '0';
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 1000) / 1000);
}

// Standard Tailwind 0.25rem spacing scale (unit in rem).
const SPACING_SCALE_MAP = new Map<number, string>([
  [0, '0'],
  [0.0625, 'px'],
  [0.125, '0.5'],
  [0.25, '1'],
  [0.375, '1.5'],
  [0.5, '2'],
  [0.625, '2.5'],
  [0.75, '3'],
  [0.875, '3.5'],
  [1, '4'],
  [1.25, '5'],
  [1.5, '6'],
  [1.75, '7'],
  [2, '8'],
  [2.25, '9'],
  [2.5, '10'],
  [2.75, '11'],
  [3, '12'],
  [3.5, '14'],
  [4, '16'],
  [5, '20'],
  [6, '24'],
  [7, '28'],
  [8, '32'],
  [9, '36'],
  [10, '40'],
  [11, '44'],
  [12, '48'],
  [13, '52'],
  [14, '56'],
  [15, '60'],
  [16, '64'],
  [18, '72'],
  [20, '80'],
  [24, '96'],
]);

function parseLengthPx(raw: string, remBase: number): { px: number; unit: string; num: number } | null {
  const s = raw.trim().toLowerCase();
  if (s === '0') return { px: 0, unit: 'px', num: 0 };
  const m = s.match(/^(-?\d*\.?\d+)(px|rem|em)$/);
  if (!m) return null;
  const num = parseFloat(m[1]);
  const unit = m[2];
  if (Number.isNaN(num)) return null;
  const px = unit === 'px' ? num : num * remBase;
  return { px, unit, num };
}

function sanitizeArbitrary(raw: string): string {
  return raw.trim().replace(/\s+/g, '_');
}

function mapSpacingToken(
  prefix: string,
  rawValue: string,
  options: ConvertOptions,
  allowNegative = true,
): { cls: string; status: MatchStatus; noteCode?: AuditEntry['noteCode'] } {
  const val = rawValue.trim().toLowerCase();
  if (val === 'auto') return { cls: `${prefix}-auto`, status: 'exact' };
  if (val === '0' || val === '0px' || val === '0rem') return { cls: `${prefix}-0`, status: 'exact' };
  if (val === '1px') return { cls: `${prefix}-px`, status: 'exact' };

  const parsed = parseLengthPx(val, options.remBase);
  if (parsed && (parsed.unit === 'px' || parsed.unit === 'rem')) {
    const isNeg = parsed.px < 0;
    if (isNeg && !allowNegative) {
      return {
        cls: `${prefix}-[${sanitizeArbitrary(rawValue)}]`,
        status: 'arbitrary',
        noteCode: 'arbitrary_value',
      };
    }
    const absRem = Math.abs(parsed.px) / options.remBase;
    const exactKey = Math.round(absRem * 10000) / 10000;
    const scaleToken = SPACING_SCALE_MAP.get(exactKey);
    if (scaleToken !== undefined) {
      const sign = isNeg ? '-' : '';
      return { cls: `${sign}${prefix}-${scaleToken}`, status: 'exact' };
    }
    if (options.version === 'v4' && Math.abs(exactKey * 4 - Math.round(exactKey * 4)) < 0.001) {
      const v4Token = Math.round(exactKey * 4);
      if (v4Token >= 0 && v4Token <= 256) {
        const sign = isNeg ? '-' : '';
        return { cls: `${sign}${prefix}-${v4Token}`, status: 'exact', noteCode: 'v4_syntax' };
      }
    }
  }

  return {
    cls: `${prefix}-[${sanitizeArbitrary(rawValue)}]`,
    status: 'arbitrary',
    noteCode: 'arbitrary_value',
  };
}

function mapSizeToken(
  prefix: string,
  rawValue: string,
  options: ConvertOptions,
  kind: 'w' | 'h' | 'min-w' | 'max-w' | 'min-h' | 'max-h' = 'w',
): { cls: string; status: MatchStatus; noteCode?: AuditEntry['noteCode'] } {
  const val = rawValue.trim().toLowerCase();
  const specialMap: Record<string, string> = {
    auto: 'auto',
    '100%': 'full',
    '100vw': 'screen',
    '100vh': 'screen',
    '100svh': 'svh',
    '100lvh': 'lvh',
    '100dvh': 'dvh',
    '100svw': 'svw',
    '100lvw': 'lvw',
    '100dvw': 'dvw',
    'min-content': 'min',
    'max-content': 'max',
    'fit-content': 'fit',
    '50%': '1/2',
    '33.3333%': '1/3',
    '33.333%': '1/3',
    '66.6667%': '2/3',
    '66.667%': '2/3',
    '25%': '1/4',
    '75%': '3/4',
    '20%': '1/5',
    '40%': '2/5',
    '60%': '3/5',
    '80%': '4/5',
    none: 'none',
  };
  if (val in specialMap && (kind === 'w' || kind === 'h' || val !== '100vw')) {
    if (val === 'none' && !kind.startsWith('max-')) {
      return { cls: `${prefix}-[none]`, status: 'arbitrary', noteCode: 'arbitrary_value' };
    }
    return { cls: `${prefix}-${specialMap[val]}`, status: 'exact' };
  }
  if (kind === 'max-w') {
    const parsed = parseLengthPx(val, options.remBase);
    if (parsed) {
      const maxWRem: Record<number, string> = {
        20: 'xs',
        24: 'sm',
        28: 'md',
        32: 'lg',
        36: 'xl',
        42: '2xl',
        48: '3xl',
        56: '4xl',
        64: '5xl',
        72: '6xl',
        80: '7xl',
      };
      const rem = parsed.px / options.remBase;
      if (maxWRem[rem]) return { cls: `${prefix}-${maxWRem[rem]}`, status: 'exact' };
    }
    if (val === '65ch') return { cls: `${prefix}-prose`, status: 'exact' };
  }
  return mapSpacingToken(prefix, rawValue, options, false);
}

function splitCssList(value: string): string[] {
  const out: string[] = [];
  let cur = '';
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (quote) {
      cur += ch;
      if (ch === quote && value[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '(') {
      depth++;
      cur += ch;
      continue;
    }
    if (ch === ')') {
      depth = Math.max(0, depth - 1);
      cur += ch;
      continue;
    }
    if (/\s/.test(ch) && depth === 0) {
      if (cur) {
        out.push(cur);
        cur = '';
      }
      continue;
    }
    cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

interface MappingOutcome {
  classes: string[];
  status: MatchStatus;
  color?: ColorMatchMeta;
  noteCode?: AuditEntry['noteCode'];
}

function worstStatus(statuses: MatchStatus[]): MatchStatus {
  if (statuses.includes('unmapped')) return 'unmapped';
  if (statuses.includes('arbitrary')) return 'arbitrary';
  if (statuses.includes('nearest')) return 'nearest';
  return 'exact';
}

function exactOrArbitrary(
  value: string,
  map: Readonly<Record<string, string>>,
  arbitraryPrefix?: string,
): MappingOutcome | null {
  const norm = value.trim().toLowerCase().replace(/\s+/g, ' ');
  if (norm in map) {
    return { classes: [map[norm]], status: 'exact' };
  }
  if (arbitraryPrefix) {
    return {
      classes: [`${arbitraryPrefix}-[${sanitizeArbitrary(value)}]`],
      status: 'arbitrary',
      noteCode: 'arbitrary_value',
    };
  }
  return null;
}

function expandBoxShorthand(
  base: 'p' | 'm' | 'scroll-p' | 'scroll-m',
  rawValue: string,
  options: ConvertOptions,
): MappingOutcome {
  const parts = splitCssList(rawValue);
  const allowNeg = base === 'm' || base === 'scroll-m';
  const left = options.logicalProperties && (base === 'p' || base === 'm') ? `${base}s` : `${base}l`;
  const right = options.logicalProperties && (base === 'p' || base === 'm') ? `${base}e` : `${base}r`;
  const logicalNote =
    options.logicalProperties && (base === 'p' || base === 'm') && parts.length >= 3
      ? 'logical_mapped'
      : undefined;

  if (parts.length === 1) {
    const r = mapSpacingToken(base, parts[0], options, allowNeg);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  }
  if (parts.length === 2) {
    const y = mapSpacingToken(`${base}y`, parts[0], options, allowNeg);
    const x = mapSpacingToken(`${base}x`, parts[1], options, allowNeg);
    return {
      classes: [y.cls, x.cls],
      status: worstStatus([y.status, x.status]),
      noteCode: 'shorthand_expanded',
    };
  }
  if (parts.length === 3) {
    const t = mapSpacingToken(`${base}t`, parts[0], options, allowNeg);
    const x = mapSpacingToken(`${base}x`, parts[1], options, allowNeg);
    const b = mapSpacingToken(`${base}b`, parts[2], options, allowNeg);
    return {
      classes: [t.cls, x.cls, b.cls],
      status: worstStatus([t.status, x.status, b.status]),
      noteCode: 'shorthand_expanded',
    };
  }
  if (parts.length === 4) {
    const [pt, pr, pb, pl] = parts;
    const classes: string[] = [];
    const statuses: MatchStatus[] = [];
    if (pt === pb && pr === pl) {
      const y = mapSpacingToken(`${base}y`, pt, options, allowNeg);
      const x = mapSpacingToken(`${base}x`, pr, options, allowNeg);
      classes.push(y.cls, x.cls);
      statuses.push(y.status, x.status);
    } else if (pr === pl) {
      const t = mapSpacingToken(`${base}t`, pt, options, allowNeg);
      const x = mapSpacingToken(`${base}x`, pr, options, allowNeg);
      const b = mapSpacingToken(`${base}b`, pb, options, allowNeg);
      classes.push(t.cls, x.cls, b.cls);
      statuses.push(t.status, x.status, b.status);
    } else {
      const t = mapSpacingToken(`${base}t`, pt, options, allowNeg);
      const r = mapSpacingToken(right, pr, options, allowNeg);
      const b = mapSpacingToken(`${base}b`, pb, options, allowNeg);
      const l = mapSpacingToken(left, pl, options, allowNeg);
      classes.push(t.cls, r.cls, b.cls, l.cls);
      statuses.push(t.status, r.status, b.status, l.status);
    }
    return {
      classes,
      status: worstStatus(statuses),
      noteCode: logicalNote ?? 'shorthand_expanded',
    };
  }
  return { classes: [], status: 'unmapped', noteCode: 'unsupported_value' };
}

function mapBorderWidth(prefix: string, rawWidth: string, options: ConvertOptions): MappingOutcome {
  const val = rawWidth.trim().toLowerCase();
  if (val === '0' || val === '0px') return { classes: [`${prefix}-0`], status: 'exact' };
  if (val === '1px') return { classes: [prefix], status: 'exact' };
  if (val === '2px') return { classes: [`${prefix}-2`], status: 'exact' };
  if (val === '4px') return { classes: [`${prefix}-4`], status: 'exact' };
  if (val === '8px') return { classes: [`${prefix}-8`], status: 'exact' };
  const parsed = parseLengthPx(val, options.remBase);
  if (parsed) {
    return {
      classes: [`${prefix}-[${sanitizeArbitrary(rawWidth)}]`],
      status: 'arbitrary',
      noteCode: 'arbitrary_value',
    };
  }
  return { classes: [], status: 'unmapped', noteCode: 'unsupported_value' };
}

function mapBorderShorthand(
  widthPrefix: string,
  colorPrefix: string,
  rawValue: string,
  options: ConvertOptions,
): MappingOutcome {
  const norm = rawValue.trim().toLowerCase();
  if (norm === 'none' || norm === '0') {
    return { classes: [`${widthPrefix}-0`], status: 'exact' };
  }
  const tokens = splitCssList(rawValue);
  const classes: string[] = [];
  const statuses: MatchStatus[] = [];
  let colorMeta: ColorMatchMeta | undefined;
  let handled = 0;

  for (const tok of tokens) {
    const tl = tok.toLowerCase();
    if (['solid', 'dashed', 'dotted', 'double', 'hidden', 'none'].includes(tl)) {
      if (tl !== 'solid' || widthPrefix !== 'border') {
        classes.push(`border-${tl}`);
        statuses.push('exact');
      }
      handled++;
      continue;
    }
    if (parseLengthPx(tl, options.remBase) || tl === 'thin' || tl === 'medium' || tl === 'thick') {
      const wVal = tl === 'thin' ? '1px' : tl === 'medium' ? '2px' : tl === 'thick' ? '4px' : tok;
      const wRes = mapBorderWidth(widthPrefix, wVal, options);
      if (wRes.classes.length) {
        classes.push(...wRes.classes);
        statuses.push(wRes.status);
        handled++;
        continue;
      }
    }
    const cRes = mapColorUtility(colorPrefix, tok, options);
    if (cRes) {
      classes.push(cRes.cls);
      statuses.push(cRes.status);
      colorMeta = cRes.color;
      handled++;
      continue;
    }
  }

  if (handled === 0 || classes.length === 0) {
    return { classes: [], status: 'unmapped', noteCode: 'unsupported_value' };
  }
  return {
    classes,
    status: worstStatus(statuses),
    color: colorMeta,
    noteCode: classes.length > 1 ? 'shorthand_expanded' : colorMeta && statuses.includes('nearest') ? 'nearest_palette' : undefined,
  };
}

function mapBorderRadiusToken(prefix: string, rawValue: string, options: ConvertOptions): MappingOutcome {
  const val = rawValue.trim().toLowerCase();
  if (val === '0' || val === '0px') return { classes: [`${prefix}-none`], status: 'exact' };
  if (val === '9999px' || val === '999px' || val === '50%') {
    return { classes: [`${prefix}-full`], status: 'exact' };
  }
  const parsed = parseLengthPx(val, options.remBase);
  if (parsed) {
    const px = parsed.px;
    const isV4 = options.version === 'v4';
    if (Math.abs(px - 2) < 0.01) return { classes: [`${prefix}-${isV4 ? 'xs' : 'sm'}`], status: 'exact', noteCode: isV4 ? 'v4_syntax' : undefined };
    if (Math.abs(px - 4) < 0.01) return { classes: [isV4 ? `${prefix}-sm` : prefix], status: 'exact', noteCode: isV4 ? 'v4_syntax' : undefined };
    if (Math.abs(px - 6) < 0.01) return { classes: [`${prefix}-md`], status: 'exact' };
    if (Math.abs(px - 8) < 0.01) return { classes: [`${prefix}-lg`], status: 'exact' };
    if (Math.abs(px - 12) < 0.01) return { classes: [`${prefix}-xl`], status: 'exact' };
    if (Math.abs(px - 16) < 0.01) return { classes: [`${prefix}-2xl`], status: 'exact' };
    if (Math.abs(px - 24) < 0.01) return { classes: [`${prefix}-3xl`], status: 'exact' };
    if (Math.abs(px - 32) < 0.01 && isV4) return { classes: [`${prefix}-4xl`], status: 'exact', noteCode: 'v4_syntax' };
  }
  return {
    classes: [`${prefix}-[${sanitizeArbitrary(rawValue)}]`],
    status: 'arbitrary',
    noteCode: 'arbitrary_value',
  };
}

function mapFontSize(rawValue: string, options: ConvertOptions): MappingOutcome {
  const val = rawValue.trim().toLowerCase();
  const parsed = parseLengthPx(val, options.remBase);
  if (parsed) {
    const map: Readonly<[number, string][]> = [
      [12, 'text-xs'],
      [14, 'text-sm'],
      [16, 'text-base'],
      [18, 'text-lg'],
      [20, 'text-xl'],
      [24, 'text-2xl'],
      [30, 'text-3xl'],
      [36, 'text-4xl'],
      [48, 'text-5xl'],
      [60, 'text-6xl'],
      [72, 'text-7xl'],
      [96, 'text-8xl'],
      [128, 'text-9xl'],
    ];
    for (const [px, cls] of map) {
      if (Math.abs(parsed.px - px) < 0.05) {
        return { classes: [cls], status: 'exact' };
      }
    }
  }
  return {
    classes: [`text-[${sanitizeArbitrary(rawValue)}]`],
    status: 'arbitrary',
    noteCode: 'arbitrary_value',
  };
}

function mapLineHeight(rawValue: string, options: ConvertOptions): MappingOutcome {
  const val = rawValue.trim().toLowerCase();
  const named: Readonly<Record<string, string>> = {
    '1': 'leading-none',
    '1.25': 'leading-tight',
    '1.375': 'leading-snug',
    '1.5': 'leading-normal',
    '1.625': 'leading-relaxed',
    '2': 'leading-loose',
  };
  if (val in named) return { classes: [named[val]], status: 'exact' };
  const parsed = parseLengthPx(val, options.remBase);
  if (parsed) {
    const pxMap: Readonly<[number, string][]> = [
      [12, 'leading-3'],
      [16, 'leading-4'],
      [20, 'leading-5'],
      [24, 'leading-6'],
      [28, 'leading-7'],
      [32, 'leading-8'],
      [36, 'leading-9'],
      [40, 'leading-10'],
    ];
    for (const [px, cls] of pxMap) {
      if (Math.abs(parsed.px - px) < 0.05) return { classes: [cls], status: 'exact' };
    }
  }
  return {
    classes: [`leading-[${sanitizeArbitrary(rawValue)}]`],
    status: 'arbitrary',
    noteCode: 'arbitrary_value',
  };
}

function mapBoxShadow(rawValue: string, options: ConvertOptions): MappingOutcome {
  const norm = rawValue.trim().toLowerCase().replace(/\s+/g, ' ');
  if (norm === 'none') return { classes: ['shadow-none'], status: 'exact' };
  const isV4 = options.version === 'v4';
  if (norm.includes('inset')) return { classes: ['shadow-inner'], status: 'exact' };
  if (/^0 1px 2px 0 /.test(norm)) {
    return { classes: [isV4 ? 'shadow-xs' : 'shadow-sm'], status: 'exact', noteCode: isV4 ? 'v4_syntax' : undefined };
  }
  if (/^0 1px 3px 0 /.test(norm)) {
    return { classes: [isV4 ? 'shadow-sm' : 'shadow'], status: 'exact', noteCode: isV4 ? 'v4_syntax' : undefined };
  }
  if (/^0 4px 6px -1px /.test(norm)) return { classes: ['shadow-md'], status: 'exact' };
  if (/^0 10px 15px -3px /.test(norm)) return { classes: ['shadow-lg'], status: 'exact' };
  if (/^0 20px 25px -5px /.test(norm)) return { classes: ['shadow-xl'], status: 'exact' };
  if (/^0 25px 50px -12px /.test(norm)) return { classes: ['shadow-2xl'], status: 'exact' };
  return {
    classes: [`shadow-[${sanitizeArbitrary(rawValue)}]`],
    status: 'arbitrary',
    noteCode: 'arbitrary_value',
  };
}

function mapTransform(rawValue: string, options: ConvertOptions): MappingOutcome {
  const norm = rawValue.trim().toLowerCase();
  if (norm === 'none') return { classes: ['transform-none'], status: 'exact' };
  const fns = [...rawValue.matchAll(/([a-zA-Z0-9]+)\(([^)]+)\)/g)];
  if (fns.length === 0) {
    return { classes: [], status: 'unmapped', noteCode: 'unsupported_value' };
  }
  const classes: string[] = [];
  const statuses: MatchStatus[] = [];
  for (const [, rawFn, rawArg] of fns) {
    const fn = rawFn.toLowerCase();
    const arg = rawArg.trim();
    if (fn === 'translatex' || fn === 'translatey') {
      const axis = fn === 'translatex' ? 'x' : 'y';
      const r = mapSpacingToken(`translate-${axis}`, arg, options, true);
      classes.push(r.cls);
      statuses.push(r.status);
    } else if (fn === 'translate') {
      const args = arg.split(',').map((a) => a.trim());
      const rx = mapSpacingToken('translate-x', args[0], options, true);
      classes.push(rx.cls);
      statuses.push(rx.status);
      if (args[1]) {
        const ry = mapSpacingToken('translate-y', args[1], options, true);
        classes.push(ry.cls);
        statuses.push(ry.status);
      }
    } else if (fn === 'scale' || fn === 'scalex' || fn === 'scaley') {
      const axis = fn === 'scalex' ? '-x' : fn === 'scaley' ? '-y' : '';
      const num = parseFloat(arg);
      if (!Number.isNaN(num)) {
        const pct = Math.round(num * 100);
        const std = [0, 50, 75, 90, 95, 100, 105, 110, 125, 150];
        if (std.includes(pct)) {
          classes.push(`scale${axis}-${pct}`);
          statuses.push('exact');
        } else {
          classes.push(`scale${axis}-[${trimNum(num)}]`);
          statuses.push('arbitrary');
        }
      } else {
        return { classes: [], status: 'unmapped', noteCode: 'unsupported_value' };
      }
    } else if (fn === 'rotate') {
      const degMatch = arg.match(/^(-?\d*\.?\d+)deg$/i);
      if (degMatch) {
        const deg = parseFloat(degMatch[1]);
        const absDeg = Math.abs(deg);
        const std = [0, 1, 2, 3, 6, 12, 45, 90, 180];
        if (std.includes(absDeg)) {
          classes.push(`${deg < 0 ? '-' : ''}rotate-${absDeg}`);
          statuses.push('exact');
        } else {
          classes.push(`rotate-[${sanitizeArbitrary(arg)}]`);
          statuses.push('arbitrary');
        }
      } else {
        classes.push(`rotate-[${sanitizeArbitrary(arg)}]`);
        statuses.push('arbitrary');
      }
    } else if (fn === 'skewx' || fn === 'skewy') {
      const axis = fn === 'skewx' ? 'x' : 'y';
      const degMatch = arg.match(/^(-?\d*\.?\d+)deg$/i);
      if (degMatch) {
        const deg = parseFloat(degMatch[1]);
        const absDeg = Math.abs(deg);
        if ([0, 1, 2, 3, 6, 12].includes(absDeg)) {
          classes.push(`${deg < 0 ? '-' : ''}skew-${axis}-${absDeg}`);
          statuses.push('exact');
        } else {
          classes.push(`skew-${axis}-[${sanitizeArbitrary(arg)}]`);
          statuses.push('arbitrary');
        }
      } else {
        classes.push(`skew-${axis}-[${sanitizeArbitrary(arg)}]`);
        statuses.push('arbitrary');
      }
    } else {
      return { classes: [], status: 'unmapped', noteCode: 'unsupported_value' };
    }
  }
  return {
    classes,
    status: worstStatus(statuses),
    noteCode: classes.length > 1 ? 'shorthand_expanded' : undefined,
  };
}

function mapDuration(rawValue: string): { token: string; status: MatchStatus } | null {
  const m = rawValue.trim().toLowerCase().match(/^(\d*\.?\d+)(ms|s)$/);
  if (!m) return null;
  const ms = m[2] === 's' ? Math.round(parseFloat(m[1]) * 1000) : Math.round(parseFloat(m[1]));
  const std = [0, 75, 100, 150, 200, 300, 500, 700, 1000];
  if (std.includes(ms)) return { token: String(ms), status: 'exact' };
  return { token: `[${ms}ms]`, status: 'arbitrary' };
}

function mapTiming(rawValue: string): { cls: string; status: MatchStatus } | null {
  const norm = rawValue.trim().toLowerCase();
  const map: Readonly<Record<string, string>> = {
    linear: 'ease-linear',
    ease: 'ease-in-out',
    'ease-in': 'ease-in',
    'ease-out': 'ease-out',
    'ease-in-out': 'ease-in-out',
  };
  if (norm in map) return { cls: map[norm], status: 'exact' };
  if (norm.startsWith('cubic-bezier(')) {
    return { cls: `ease-[${sanitizeArbitrary(norm)}]`, status: 'arbitrary' };
  }
  return null;
}

function mapTransitionShorthand(rawValue: string): MappingOutcome {
  const norm = rawValue.trim().toLowerCase();
  if (norm === 'none') return { classes: ['transition-none'], status: 'exact' };
  const tokens = splitCssList(rawValue);
  const classes: string[] = [];
  const statuses: MatchStatus[] = [];
  const propMap: Readonly<Record<string, string>> = {
    all: 'transition-all',
    color: 'transition-colors',
    'background-color': 'transition-colors',
    'border-color': 'transition-colors',
    opacity: 'transition-opacity',
    'box-shadow': 'transition-shadow',
    transform: 'transition-transform',
  };
  for (const tok of tokens) {
    const tl = tok.toLowerCase();
    if (tl in propMap) {
      classes.push(propMap[tl]);
      statuses.push('exact');
      continue;
    }
    const dur = mapDuration(tl);
    if (dur) {
      classes.push(`duration-${dur.token}`);
      statuses.push(dur.status);
      continue;
    }
    const ease = mapTiming(tl);
    if (ease) {
      classes.push(ease.cls);
      statuses.push(ease.status);
      continue;
    }
  }
  if (classes.length === 0) {
    return { classes: ['transition'], status: 'arbitrary', noteCode: 'arbitrary_value' };
  }
  return {
    classes,
    status: worstStatus(statuses),
    noteCode: classes.length > 1 ? 'shorthand_expanded' : undefined,
  };
}

function mapFilter(prefix: '' | 'backdrop-', rawValue: string, options: ConvertOptions): MappingOutcome {
  const norm = rawValue.trim().toLowerCase();
  if (norm === 'none') return { classes: [`${prefix}filter-none`], status: 'exact' };
  const fns = [...rawValue.matchAll(/([a-zA-Z0-9-]+)\(([^)]+)\)/g)];
  if (!fns.length) return { classes: [], status: 'unmapped', noteCode: 'unsupported_value' };
  const isV4 = options.version === 'v4';
  const classes: string[] = [];
  const statuses: MatchStatus[] = [];
  for (const [, rawFn, rawArg] of fns) {
    const fn = rawFn.toLowerCase();
    const arg = rawArg.trim().toLowerCase();
    if (fn === 'blur') {
      const p = parseLengthPx(arg, options.remBase);
      if (p) {
        const blurMap: Readonly<[number, string][]> = [
          [0, 'none'],
          [4, isV4 ? 'xs' : 'sm'],
          [8, isV4 ? 'sm' : ''],
          [12, 'md'],
          [16, 'lg'],
          [24, 'xl'],
          [40, '2xl'],
          [64, '3xl'],
        ];
        const hit = blurMap.find(([px]) => Math.abs(p.px - px) < 0.05);
        if (hit) {
          classes.push(hit[1] ? `${prefix}blur-${hit[1]}` : `${prefix}blur`);
          statuses.push('exact');
          continue;
        }
      }
      classes.push(`${prefix}blur-[${sanitizeArbitrary(arg)}]`);
      statuses.push('arbitrary');
    } else if (fn === 'grayscale') {
      const pct = arg.endsWith('%') ? parseFloat(arg) : parseFloat(arg) * 100;
      if (Math.abs(pct - 100) < 0.1 || arg === '') {
        classes.push(`${prefix}grayscale`);
        statuses.push('exact');
      } else if (Math.abs(pct) < 0.1) {
        classes.push(`${prefix}grayscale-0`);
        statuses.push('exact');
      } else {
        classes.push(`${prefix}grayscale-[${sanitizeArbitrary(arg)}]`);
        statuses.push('arbitrary');
      }
    } else if (fn === 'brightness' || fn === 'contrast' || fn === 'saturate' || fn === 'opacity') {
      const pct = Math.round(arg.endsWith('%') ? parseFloat(arg) : parseFloat(arg) * 100);
      classes.push(`${prefix}${fn}-${pct}`);
      statuses.push([0, 50, 75, 90, 95, 100, 105, 110, 125, 150, 200].includes(pct) ? 'exact' : 'arbitrary');
    } else {
      return { classes: [], status: 'unmapped', noteCode: 'unsupported_value' };
    }
  }
  return { classes, status: worstStatus(statuses) };
}

function mapOpacity(rawValue: string): MappingOutcome {
  const num = rawValue.trim().endsWith('%')
    ? parseFloat(rawValue)
    : parseFloat(rawValue) * 100;
  if (Number.isNaN(num)) return { classes: [], status: 'unmapped', noteCode: 'unsupported_value' };
  const pct = Math.max(0, Math.min(100, Math.round(num)));
  if (OPACITY_STEPS.includes(pct)) return { classes: [`opacity-${pct}`], status: 'exact' };
  return { classes: [`opacity-[${trimNum(pct / 100)}]`], status: 'arbitrary', noteCode: 'arbitrary_value' };
}

type PropHandler = (value: string, options: ConvertOptions) => MappingOutcome | null;

const DISPLAY_MAP: Readonly<Record<string, string>> = {
  block: 'block',
  'inline-block': 'inline-block',
  inline: 'inline',
  flex: 'flex',
  'inline-flex': 'inline-flex',
  grid: 'grid',
  'inline-grid': 'inline-grid',
  table: 'table',
  'inline-table': 'inline-table',
  'table-row': 'table-row',
  'table-cell': 'table-cell',
  'table-caption': 'table-caption',
  'table-column': 'table-column',
  'table-column-group': 'table-column-group',
  'table-footer-group': 'table-footer-group',
  'table-header-group': 'table-header-group',
  'table-row-group': 'table-row-group',
  'flow-root': 'flow-root',
  contents: 'contents',
  'list-item': 'list-item',
  none: 'hidden',
};

const JUSTIFY_MAP: Readonly<Record<string, string>> = {
  normal: 'justify-normal',
  'flex-start': 'justify-start',
  start: 'justify-start',
  'flex-end': 'justify-end',
  end: 'justify-end',
  center: 'justify-center',
  'space-between': 'justify-between',
  'space-around': 'justify-around',
  'space-evenly': 'justify-evenly',
  stretch: 'justify-stretch',
};

const ALIGN_ITEMS_MAP: Readonly<Record<string, string>> = {
  'flex-start': 'items-start',
  start: 'items-start',
  'flex-end': 'items-end',
  end: 'items-end',
  center: 'items-center',
  baseline: 'items-baseline',
  stretch: 'items-stretch',
};

const FONT_WEIGHT_MAP: Readonly<Record<string, string>> = {
  '100': 'font-thin',
  '200': 'font-extralight',
  '300': 'font-light',
  '400': 'font-normal',
  normal: 'font-normal',
  '500': 'font-medium',
  '600': 'font-semibold',
  '700': 'font-bold',
  bold: 'font-bold',
  '800': 'font-extrabold',
  '900': 'font-black',
};

const BORDER_STYLE_MAP: Readonly<Record<string, string>> = {
  solid: 'border-solid',
  dashed: 'border-dashed',
  dotted: 'border-dotted',
  double: 'border-double',
  hidden: 'border-hidden',
  none: 'border-none',
};

// Property registry: 150+ standard CSS properties.
const PROPERTY_HANDLERS: Readonly<Record<string, PropHandler>> = {
  display: (v) => exactOrArbitrary(v, DISPLAY_MAP),
  position: (v) =>
    exactOrArbitrary(v, {
      static: 'static',
      fixed: 'fixed',
      absolute: 'absolute',
      relative: 'relative',
      sticky: 'sticky',
    }),
  isolation: (v) => exactOrArbitrary(v, { isolate: 'isolate', auto: 'isolation-auto' }),
  visibility: (v) =>
    exactOrArbitrary(v, { visible: 'visible', hidden: 'invisible', collapse: 'collapse' }),
  overflow: (v) =>
    exactOrArbitrary(v, {
      auto: 'overflow-auto',
      hidden: 'overflow-hidden',
      clip: 'overflow-clip',
      visible: 'overflow-visible',
      scroll: 'overflow-scroll',
    }),
  'overflow-x': (v) =>
    exactOrArbitrary(v, {
      auto: 'overflow-x-auto',
      hidden: 'overflow-x-hidden',
      clip: 'overflow-x-clip',
      visible: 'overflow-x-visible',
      scroll: 'overflow-x-scroll',
    }),
  'overflow-y': (v) =>
    exactOrArbitrary(v, {
      auto: 'overflow-y-auto',
      hidden: 'overflow-y-hidden',
      clip: 'overflow-y-clip',
      visible: 'overflow-y-visible',
      scroll: 'overflow-y-scroll',
    }),
  'overflow-wrap': (v) =>
    exactOrArbitrary(v, { normal: 'break-normal', 'break-word': 'break-words', anywhere: 'break-all' }),
  'overscroll-behavior': (v) =>
    exactOrArbitrary(v, {
      auto: 'overscroll-auto',
      contain: 'overscroll-contain',
      none: 'overscroll-none',
    }),
  'overscroll-behavior-x': (v) =>
    exactOrArbitrary(v, {
      auto: 'overscroll-x-auto',
      contain: 'overscroll-x-contain',
      none: 'overscroll-x-none',
    }),
  'overscroll-behavior-y': (v) =>
    exactOrArbitrary(v, {
      auto: 'overscroll-y-auto',
      contain: 'overscroll-y-contain',
      none: 'overscroll-y-none',
    }),
  float: (v, o) =>
    exactOrArbitrary(v, {
      right: o.logicalProperties ? 'float-end' : 'float-right',
      left: o.logicalProperties ? 'float-start' : 'float-left',
      start: 'float-start',
      end: 'float-end',
      none: 'float-none',
    }),
  clear: (v, o) =>
    exactOrArbitrary(v, {
      left: o.logicalProperties ? 'clear-start' : 'clear-left',
      right: o.logicalProperties ? 'clear-end' : 'clear-right',
      both: 'clear-both',
      start: 'clear-start',
      end: 'clear-end',
      none: 'clear-none',
    }),
  'box-sizing': (v) =>
    exactOrArbitrary(v, { 'border-box': 'box-border', 'content-box': 'box-content' }),
  'box-decoration-break': (v) =>
    exactOrArbitrary(v, { clone: 'box-decoration-clone', slice: 'box-decoration-slice' }),
  'object-fit': (v) =>
    exactOrArbitrary(v, {
      contain: 'object-contain',
      cover: 'object-cover',
      fill: 'object-fill',
      none: 'object-none',
      'scale-down': 'object-scale-down',
    }),
  'object-position': (v) =>
    exactOrArbitrary(
      v,
      {
        bottom: 'object-bottom',
        center: 'object-center',
        left: 'object-left',
        'left bottom': 'object-left-bottom',
        'left top': 'object-left-top',
        right: 'object-right',
        'right bottom': 'object-right-bottom',
        'right top': 'object-right-top',
        top: 'object-top',
      },
      'object',
    ),
  'z-index': (v) => {
    const t = v.trim();
    if (['0', '10', '20', '30', '40', '50', 'auto'].includes(t)) {
      return { classes: [`z-${t}`], status: 'exact' };
    }
    return { classes: [`z-[${sanitizeArbitrary(t)}]`], status: 'arbitrary', noteCode: 'arbitrary_value' };
  },
  'aspect-ratio': (v) =>
    exactOrArbitrary(
      v.replace(/\s*\/\s*/g, '/'),
      { auto: 'aspect-auto', '1/1': 'aspect-square', '1': 'aspect-square', '16/9': 'aspect-video' },
      'aspect',
    ),
  'table-layout': (v) => exactOrArbitrary(v, { auto: 'table-auto', fixed: 'table-fixed' }),
  'caption-side': (v) => exactOrArbitrary(v, { top: 'caption-top', bottom: 'caption-bottom' }),
  'border-collapse': (v) =>
    exactOrArbitrary(v, { collapse: 'border-collapse', separate: 'border-separate' }),
  'border-spacing': (v, o) => {
    const r = mapSpacingToken('border-spacing', v, o, false);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'container-type': (v) =>
    exactOrArbitrary(v, { 'inline-size': '@container', normal: '@container-normal' }),
  columns: (v) => exactOrArbitrary(v, { auto: 'columns-auto' }, 'columns'),
  'break-before': (v) => exactOrArbitrary(v, { auto: 'break-before-auto', avoid: 'break-before-avoid', all: 'break-before-all', page: 'break-before-page' }),
  'break-inside': (v) => exactOrArbitrary(v, { auto: 'break-inside-auto', avoid: 'break-inside-avoid', 'avoid-page': 'break-inside-avoid-page', 'avoid-column': 'break-inside-avoid-column' }),
  'break-after': (v) => exactOrArbitrary(v, { auto: 'break-after-auto', avoid: 'break-after-avoid', all: 'break-after-all', page: 'break-after-page' }),
  inset: (v, o) => {
    const r = mapSpacingToken('inset', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'inset-inline': (v, o) => {
    const r = mapSpacingToken('inset-x', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'inset-block': (v, o) => {
    const r = mapSpacingToken('inset-y', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'inset-inline-start': (v, o) => {
    const r = mapSpacingToken('start', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'inset-inline-end': (v, o) => {
    const r = mapSpacingToken('end', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  top: (v, o) => {
    const r = mapSpacingToken('top', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  right: (v, o) => {
    const r = mapSpacingToken(o.logicalProperties ? 'end' : 'right', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: o.logicalProperties ? 'logical_mapped' : r.noteCode };
  },
  bottom: (v, o) => {
    const r = mapSpacingToken('bottom', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  left: (v, o) => {
    const r = mapSpacingToken(o.logicalProperties ? 'start' : 'left', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: o.logicalProperties ? 'logical_mapped' : r.noteCode };
  },
  width: (v, o) => {
    const r = mapSizeToken('w', v, o, 'w');
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'min-width': (v, o) => {
    const r = mapSizeToken('min-w', v, o, 'min-w');
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'max-width': (v, o) => {
    const r = mapSizeToken('max-w', v, o, 'max-w');
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  height: (v, o) => {
    const r = mapSizeToken('h', v, o, 'h');
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'min-height': (v, o) => {
    const r = mapSizeToken('min-h', v, o, 'min-h');
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'max-height': (v, o) => {
    const r = mapSizeToken('max-h', v, o, 'max-h');
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'inline-size': (v, o) => {
    const r = mapSizeToken('w', v, o, 'w');
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'block-size': (v, o) => {
    const r = mapSizeToken('h', v, o, 'h');
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'min-inline-size': (v, o) => {
    const r = mapSizeToken('min-w', v, o, 'min-w');
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'max-inline-size': (v, o) => {
    const r = mapSizeToken('max-w', v, o, 'max-w');
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'min-block-size': (v, o) => {
    const r = mapSizeToken('min-h', v, o, 'min-h');
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'max-block-size': (v, o) => {
    const r = mapSizeToken('max-h', v, o, 'max-h');
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  flex: (v) =>
    exactOrArbitrary(
      v,
      {
        '1': 'flex-1',
        '1 1 0%': 'flex-1',
        '1 1 auto': 'flex-auto',
        auto: 'flex-auto',
        '0 1 auto': 'flex-initial',
        initial: 'flex-initial',
        none: 'flex-none',
      },
      'flex',
    ),
  'flex-direction': (v) =>
    exactOrArbitrary(v, {
      row: 'flex-row',
      'row-reverse': 'flex-row-reverse',
      column: 'flex-col',
      'column-reverse': 'flex-col-reverse',
    }),
  'flex-wrap': (v) =>
    exactOrArbitrary(v, {
      wrap: 'flex-wrap',
      'wrap-reverse': 'flex-wrap-reverse',
      nowrap: 'flex-nowrap',
    }),
  'flex-grow': (v) => exactOrArbitrary(v, { '1': 'grow', '0': 'grow-0' }, 'grow'),
  'flex-shrink': (v) => exactOrArbitrary(v, { '1': 'shrink', '0': 'shrink-0' }, 'shrink'),
  'flex-basis': (v, o) => {
    const r = mapSizeToken('basis', v, o, 'w');
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  order: (v) => {
    const t = v.trim();
    if (t === '-9999') return { classes: ['order-first'], status: 'exact' };
    if (t === '9999') return { classes: ['order-last'], status: 'exact' };
    if (t === '0') return { classes: ['order-none'], status: 'exact' };
    if (/^([1-9]|1[0-2])$/.test(t)) return { classes: [`order-${t}`], status: 'exact' };
    return { classes: [`order-[${sanitizeArbitrary(t)}]`], status: 'arbitrary', noteCode: 'arbitrary_value' };
  },
  'justify-content': (v) => exactOrArbitrary(v, JUSTIFY_MAP),
  'justify-items': (v) =>
    exactOrArbitrary(v, {
      start: 'justify-items-start',
      end: 'justify-items-end',
      center: 'justify-items-center',
      stretch: 'justify-items-stretch',
    }),
  'justify-self': (v) =>
    exactOrArbitrary(v, {
      auto: 'justify-self-auto',
      start: 'justify-self-start',
      end: 'justify-self-end',
      center: 'justify-self-center',
      stretch: 'justify-self-stretch',
    }),
  'align-content': (v) =>
    exactOrArbitrary(v, {
      normal: 'content-normal',
      center: 'content-center',
      'flex-start': 'content-start',
      start: 'content-start',
      'flex-end': 'content-end',
      end: 'content-end',
      'space-between': 'content-between',
      'space-around': 'content-around',
      'space-evenly': 'content-evenly',
      baseline: 'content-baseline',
      stretch: 'content-stretch',
    }),
  'align-items': (v) => exactOrArbitrary(v, ALIGN_ITEMS_MAP),
  'align-self': (v) =>
    exactOrArbitrary(v, {
      auto: 'self-auto',
      'flex-start': 'self-start',
      start: 'self-start',
      'flex-end': 'self-end',
      end: 'self-end',
      center: 'self-center',
      stretch: 'self-stretch',
      baseline: 'self-baseline',
    }),
  'place-content': (v) =>
    exactOrArbitrary(v, {
      center: 'place-content-center',
      start: 'place-content-start',
      end: 'place-content-end',
      'space-between': 'place-content-between',
      'space-around': 'place-content-around',
      'space-evenly': 'place-content-evenly',
      baseline: 'place-content-baseline',
      stretch: 'place-content-stretch',
    }),
  'place-items': (v) =>
    exactOrArbitrary(v, {
      start: 'place-items-start',
      end: 'place-items-end',
      center: 'place-items-center',
      baseline: 'place-items-baseline',
      stretch: 'place-items-stretch',
    }),
  'place-self': (v) =>
    exactOrArbitrary(v, {
      auto: 'place-self-auto',
      start: 'place-self-start',
      end: 'place-self-end',
      center: 'place-self-center',
      stretch: 'place-self-stretch',
    }),
  gap: (v, o) => {
    const parts = splitCssList(v);
    if (parts.length === 2) {
      const y = mapSpacingToken('gap-y', parts[0], o, false);
      const x = mapSpacingToken('gap-x', parts[1], o, false);
      return { classes: [y.cls, x.cls], status: worstStatus([y.status, x.status]), noteCode: 'shorthand_expanded' };
    }
    const r = mapSpacingToken('gap', v, o, false);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'row-gap': (v, o) => {
    const r = mapSpacingToken('gap-y', v, o, false);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'column-gap': (v, o) => {
    const r = mapSpacingToken('gap-x', v, o, false);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'grid-template-columns': (v) => {
    const norm = v.trim().toLowerCase();
    if (norm === 'none') return { classes: ['grid-cols-none'], status: 'exact' };
    if (norm === 'subgrid') return { classes: ['grid-cols-subgrid'], status: 'exact' };
    const m = norm.match(/^repeat\(\s*(\d+)\s*,\s*minmax\(0\s*,\s*1fr\)\s*\)$/) || norm.match(/^repeat\(\s*(\d+)\s*,\s*1fr\s*\)$/);
    if (m) return { classes: [`grid-cols-${m[1]}`], status: 'exact' };
    return { classes: [`grid-cols-[${sanitizeArbitrary(v)}]`], status: 'arbitrary', noteCode: 'arbitrary_value' };
  },
  'grid-template-rows': (v) => {
    const norm = v.trim().toLowerCase();
    if (norm === 'none') return { classes: ['grid-rows-none'], status: 'exact' };
    if (norm === 'subgrid') return { classes: ['grid-rows-subgrid'], status: 'exact' };
    const m = norm.match(/^repeat\(\s*(\d+)\s*,\s*minmax\(0\s*,\s*1fr\)\s*\)$/) || norm.match(/^repeat\(\s*(\d+)\s*,\s*1fr\s*\)$/);
    if (m) return { classes: [`grid-rows-${m[1]}`], status: 'exact' };
    return { classes: [`grid-rows-[${sanitizeArbitrary(v)}]`], status: 'arbitrary', noteCode: 'arbitrary_value' };
  },
  'grid-column': (v) => {
    const norm = v.trim().toLowerCase();
    if (norm === 'auto') return { classes: ['col-auto'], status: 'exact' };
    if (norm === '1 / -1' || norm === '1/-1') return { classes: ['col-span-full'], status: 'exact' };
    const m = norm.match(/^span\s+(\d+)\s*\/\s*span\s+\1$/) || norm.match(/^span\s+(\d+)$/);
    if (m) return { classes: [`col-span-${m[1]}`], status: 'exact' };
    return { classes: [`col-[${sanitizeArbitrary(v)}]`], status: 'arbitrary', noteCode: 'arbitrary_value' };
  },
  'grid-column-start': (v) => exactOrArbitrary(v, { auto: 'col-start-auto' }, 'col-start'),
  'grid-column-end': (v) => exactOrArbitrary(v, { auto: 'col-end-auto' }, 'col-end'),
  'grid-row': (v) => {
    const norm = v.trim().toLowerCase();
    if (norm === 'auto') return { classes: ['row-auto'], status: 'exact' };
    if (norm === '1 / -1' || norm === '1/-1') return { classes: ['row-span-full'], status: 'exact' };
    const m = norm.match(/^span\s+(\d+)\s*\/\s*span\s+\1$/) || norm.match(/^span\s+(\d+)$/);
    if (m) return { classes: [`row-span-${m[1]}`], status: 'exact' };
    return { classes: [`row-[${sanitizeArbitrary(v)}]`], status: 'arbitrary', noteCode: 'arbitrary_value' };
  },
  'grid-row-start': (v) => exactOrArbitrary(v, { auto: 'row-start-auto' }, 'row-start'),
  'grid-row-end': (v) => exactOrArbitrary(v, { auto: 'row-end-auto' }, 'row-end'),
  'grid-auto-flow': (v) =>
    exactOrArbitrary(v, {
      row: 'grid-flow-row',
      column: 'grid-flow-col',
      dense: 'grid-flow-dense',
      'row dense': 'grid-flow-row-dense',
      'column dense': 'grid-flow-col-dense',
    }),
  'grid-auto-columns': (v) =>
    exactOrArbitrary(v, { auto: 'auto-cols-auto', 'min-content': 'auto-cols-min', 'max-content': 'auto-cols-max', 'minmax(0, 1fr)': 'auto-cols-fr' }, 'auto-cols'),
  'grid-auto-rows': (v) =>
    exactOrArbitrary(v, { auto: 'auto-rows-auto', 'min-content': 'auto-rows-min', 'max-content': 'auto-rows-max', 'minmax(0, 1fr)': 'auto-rows-fr' }, 'auto-rows'),
  padding: (v, o) => expandBoxShorthand('p', v, o),
  'padding-top': (v, o) => {
    const r = mapSpacingToken('pt', v, o, false);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'padding-right': (v, o) => {
    const r = mapSpacingToken(o.logicalProperties ? 'pe' : 'pr', v, o, false);
    return { classes: [r.cls], status: r.status, noteCode: o.logicalProperties ? 'logical_mapped' : r.noteCode };
  },
  'padding-bottom': (v, o) => {
    const r = mapSpacingToken('pb', v, o, false);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'padding-left': (v, o) => {
    const r = mapSpacingToken(o.logicalProperties ? 'ps' : 'pl', v, o, false);
    return { classes: [r.cls], status: r.status, noteCode: o.logicalProperties ? 'logical_mapped' : r.noteCode };
  },
  'padding-inline': (v, o) => {
    const r = mapSpacingToken('px', v, o, false);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'padding-inline-start': (v, o) => {
    const r = mapSpacingToken('ps', v, o, false);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'padding-inline-end': (v, o) => {
    const r = mapSpacingToken('pe', v, o, false);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'padding-block': (v, o) => {
    const r = mapSpacingToken('py', v, o, false);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'padding-block-start': (v, o) => {
    const r = mapSpacingToken('pt', v, o, false);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'padding-block-end': (v, o) => {
    const r = mapSpacingToken('pb', v, o, false);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  margin: (v, o) => expandBoxShorthand('m', v, o),
  'margin-top': (v, o) => {
    const r = mapSpacingToken('mt', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'margin-right': (v, o) => {
    const r = mapSpacingToken(o.logicalProperties ? 'me' : 'mr', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: o.logicalProperties ? 'logical_mapped' : r.noteCode };
  },
  'margin-bottom': (v, o) => {
    const r = mapSpacingToken('mb', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'margin-left': (v, o) => {
    const r = mapSpacingToken(o.logicalProperties ? 'ms' : 'ml', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: o.logicalProperties ? 'logical_mapped' : r.noteCode };
  },
  'margin-inline': (v, o) => {
    const r = mapSpacingToken('mx', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'margin-inline-start': (v, o) => {
    const r = mapSpacingToken('ms', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'margin-inline-end': (v, o) => {
    const r = mapSpacingToken('me', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'margin-block': (v, o) => {
    const r = mapSpacingToken('my', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'margin-block-start': (v, o) => {
    const r = mapSpacingToken('mt', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'margin-block-end': (v, o) => {
    const r = mapSpacingToken('mb', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'scroll-margin': (v, o) => expandBoxShorthand('scroll-m', v, o),
  'scroll-margin-top': (v, o) => {
    const r = mapSpacingToken('scroll-mt', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'scroll-margin-right': (v, o) => {
    const r = mapSpacingToken('scroll-mr', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'scroll-margin-bottom': (v, o) => {
    const r = mapSpacingToken('scroll-mb', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'scroll-margin-left': (v, o) => {
    const r = mapSpacingToken('scroll-ml', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'scroll-padding': (v, o) => expandBoxShorthand('scroll-p', v, o),
  'scroll-padding-top': (v, o) => {
    const r = mapSpacingToken('scroll-pt', v, o, false);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'scroll-padding-right': (v, o) => {
    const r = mapSpacingToken('scroll-pr', v, o, false);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'scroll-padding-bottom': (v, o) => {
    const r = mapSpacingToken('scroll-pb', v, o, false);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'scroll-padding-left': (v, o) => {
    const r = mapSpacingToken('scroll-pl', v, o, false);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'font-family': (v) => {
    const l = v.toLowerCase();
    if (l.includes('sans-serif') || l.includes('inter') || l.includes('system-ui')) {
      return { classes: ['font-sans'], status: 'exact' };
    }
    if (l.includes('monospace') || l.includes('mono') || l.includes('courier')) {
      return { classes: ['font-mono'], status: 'exact' };
    }
    if (l.includes('serif') || l.includes('georgia')) {
      return { classes: ['font-serif'], status: 'exact' };
    }
    return { classes: [`font-[${sanitizeArbitrary(v)}]`], status: 'arbitrary', noteCode: 'arbitrary_value' };
  },
  'font-size': (v, o) => mapFontSize(v, o),
  'font-weight': (v) => exactOrArbitrary(v, FONT_WEIGHT_MAP, 'font'),
  'font-style': (v) => exactOrArbitrary(v, { italic: 'italic', normal: 'not-italic' }),
  'font-variant-numeric': (v) =>
    exactOrArbitrary(v, {
      normal: 'normal-nums',
      'tabular-nums': 'tabular-nums',
      'oldstyle-nums': 'oldstyle-nums',
      'lining-nums': 'lining-nums',
      'proportional-nums': 'proportional-nums',
      'slashed-zero': 'slashed-zero',
    }),
  'line-height': (v, o) => mapLineHeight(v, o),
  'letter-spacing': (v) =>
    exactOrArbitrary(
      v,
      {
        '-0.05em': 'tracking-tighter',
        '-0.025em': 'tracking-tight',
        '0': 'tracking-normal',
        '0em': 'tracking-normal',
        '0.025em': 'tracking-wide',
        '0.05em': 'tracking-wider',
        '0.1em': 'tracking-widest',
      },
      'tracking',
    ),
  color: (v, o) => {
    const r = mapColorUtility('text', v, o);
    return r ? { classes: [r.cls], status: r.status, color: r.color, noteCode: r.noteCode } : null;
  },
  'text-align': (v, o) =>
    exactOrArbitrary(v, {
      left: o.logicalProperties ? 'text-start' : 'text-left',
      right: o.logicalProperties ? 'text-end' : 'text-right',
      center: 'text-center',
      justify: 'text-justify',
      start: 'text-start',
      end: 'text-end',
    }),
  'text-decoration': (v) =>
    exactOrArbitrary(v, {
      underline: 'underline',
      overline: 'overline',
      'line-through': 'line-through',
      none: 'no-underline',
    }),
  'text-decoration-line': (v) =>
    exactOrArbitrary(v, {
      underline: 'underline',
      overline: 'overline',
      'line-through': 'line-through',
      none: 'no-underline',
    }),
  'text-decoration-style': (v) =>
    exactOrArbitrary(v, {
      solid: 'decoration-solid',
      double: 'decoration-double',
      dotted: 'decoration-dotted',
      dashed: 'decoration-dashed',
      wavy: 'decoration-wavy',
    }),
  'text-decoration-color': (v, o) => {
    const r = mapColorUtility('decoration', v, o);
    return r ? { classes: [r.cls], status: r.status, color: r.color, noteCode: r.noteCode } : null;
  },
  'text-decoration-thickness': (v) =>
    exactOrArbitrary(v, { auto: 'decoration-auto', 'from-font': 'decoration-from-font', '0px': 'decoration-0', '1px': 'decoration-1', '2px': 'decoration-2', '4px': 'decoration-4', '8px': 'decoration-8' }, 'decoration'),
  'text-underline-offset': (v) =>
    exactOrArbitrary(v, { auto: 'underline-offset-auto', '0px': 'underline-offset-0', '1px': 'underline-offset-1', '2px': 'underline-offset-2', '4px': 'underline-offset-4', '8px': 'underline-offset-8' }, 'underline-offset'),
  'text-transform': (v) =>
    exactOrArbitrary(v, {
      uppercase: 'uppercase',
      lowercase: 'lowercase',
      capitalize: 'capitalize',
      none: 'normal-case',
    }),
  'text-overflow': (v) => exactOrArbitrary(v, { ellipsis: 'text-ellipsis', clip: 'text-clip' }),
  'text-indent': (v, o) => {
    const r = mapSpacingToken('indent', v, o, true);
    return { classes: [r.cls], status: r.status, noteCode: r.noteCode };
  },
  'text-wrap': (v) =>
    exactOrArbitrary(v, { wrap: 'text-wrap', nowrap: 'text-nowrap', balance: 'text-balance', pretty: 'text-pretty' }),
  'vertical-align': (v) =>
    exactOrArbitrary(v, {
      baseline: 'align-baseline',
      top: 'align-top',
      middle: 'align-middle',
      bottom: 'align-bottom',
      'text-top': 'align-text-top',
      'text-bottom': 'align-text-bottom',
      sub: 'align-sub',
      super: 'align-super',
    }),
  'white-space': (v) =>
    exactOrArbitrary(v, {
      normal: 'whitespace-normal',
      nowrap: 'whitespace-nowrap',
      pre: 'whitespace-pre',
      'pre-line': 'whitespace-pre-line',
      'pre-wrap': 'whitespace-pre-wrap',
      'break-spaces': 'whitespace-break-spaces',
    }),
  'word-break': (v) =>
    exactOrArbitrary(v, { normal: 'break-normal', 'break-all': 'break-all', 'keep-all': 'break-keep' }),
  hyphens: (v) =>
    exactOrArbitrary(v, { none: 'hyphens-none', manual: 'hyphens-manual', auto: 'hyphens-auto' }),
  'list-style': (v) => exactOrArbitrary(v, { none: 'list-none', disc: 'list-disc', decimal: 'list-decimal' }),
  'list-style-type': (v) => exactOrArbitrary(v, { none: 'list-none', disc: 'list-disc', decimal: 'list-decimal' }, 'list'),
  'list-style-position': (v) => exactOrArbitrary(v, { inside: 'list-inside', outside: 'list-outside' }),
  content: (v) =>
    v.trim() === 'none'
      ? { classes: ['content-none'], status: 'exact' }
      : { classes: [`content-[${sanitizeArbitrary(v)}]`], status: 'arbitrary', noteCode: 'arbitrary_value' },
  'caret-color': (v, o) => {
    const r = mapColorUtility('caret', v, o);
    return r ? { classes: [r.cls], status: r.status, color: r.color, noteCode: r.noteCode } : null;
  },
  'accent-color': (v, o) => {
    const r = mapColorUtility('accent', v, o);
    return r ? { classes: [r.cls], status: r.status, color: r.color, noteCode: r.noteCode } : null;
  },
  'tab-size': (v) => exactOrArbitrary(v, {}, 'tab'),
  'background-color': (v, o) => {
    const r = mapColorUtility('bg', v, o);
    return r ? { classes: [r.cls], status: r.status, color: r.color, noteCode: r.noteCode } : null;
  },
  background: (v, o) => {
    const c = mapColorUtility('bg', v, o);
    if (c) return { classes: [c.cls], status: c.status, color: c.color, noteCode: c.noteCode };
    if (v.trim().toLowerCase() === 'none') return { classes: ['bg-none'], status: 'exact' };
    return { classes: [`bg-[${sanitizeArbitrary(v)}]`], status: 'arbitrary', noteCode: 'arbitrary_value' };
  },
  'background-image': (v) => {
    if (v.trim().toLowerCase() === 'none') return { classes: ['bg-none'], status: 'exact' };
    return { classes: [`bg-[${sanitizeArbitrary(v)}]`], status: 'arbitrary', noteCode: 'arbitrary_value' };
  },
  'background-size': (v) => exactOrArbitrary(v, { auto: 'bg-auto', cover: 'bg-cover', contain: 'bg-contain' }, 'bg'),
  'background-position': (v) =>
    exactOrArbitrary(
      v,
      {
        bottom: 'bg-bottom',
        center: 'bg-center',
        left: 'bg-left',
        'left bottom': 'bg-left-bottom',
        'left top': 'bg-left-top',
        right: 'bg-right',
        'right bottom': 'bg-right-bottom',
        'right top': 'bg-right-top',
        top: 'bg-top',
      },
      'bg',
    ),
  'background-repeat': (v) =>
    exactOrArbitrary(v, {
      repeat: 'bg-repeat',
      'no-repeat': 'bg-no-repeat',
      'repeat-x': 'bg-repeat-x',
      'repeat-y': 'bg-repeat-y',
      round: 'bg-repeat-round',
      space: 'bg-repeat-space',
    }),
  'background-attachment': (v) =>
    exactOrArbitrary(v, { fixed: 'bg-fixed', local: 'bg-local', scroll: 'bg-scroll' }),
  'background-clip': (v) =>
    exactOrArbitrary(v, {
      'border-box': 'bg-clip-border',
      'padding-box': 'bg-clip-padding',
      'content-box': 'bg-clip-content',
      text: 'bg-clip-text',
    }),
  'background-origin': (v) =>
    exactOrArbitrary(v, {
      'border-box': 'bg-origin-border',
      'padding-box': 'bg-origin-padding',
      'content-box': 'bg-origin-content',
    }),
  'background-blend-mode': (v) =>
    exactOrArbitrary(v, {
      normal: 'bg-blend-normal',
      multiply: 'bg-blend-multiply',
      screen: 'bg-blend-screen',
      overlay: 'bg-blend-overlay',
      darken: 'bg-blend-darken',
      lighten: 'bg-blend-lighten',
    }),
  border: (v, o) => mapBorderShorthand('border', 'border', v, o),
  'border-top': (v, o) => mapBorderShorthand('border-t', 'border-t', v, o),
  'border-right': (v, o) =>
    mapBorderShorthand(o.logicalProperties ? 'border-e' : 'border-r', o.logicalProperties ? 'border-e' : 'border-r', v, o),
  'border-bottom': (v, o) => mapBorderShorthand('border-b', 'border-b', v, o),
  'border-left': (v, o) =>
    mapBorderShorthand(o.logicalProperties ? 'border-s' : 'border-l', o.logicalProperties ? 'border-s' : 'border-l', v, o),
  'border-inline-start': (v, o) => mapBorderShorthand('border-s', 'border-s', v, o),
  'border-inline-end': (v, o) => mapBorderShorthand('border-e', 'border-e', v, o),
  'border-width': (v, o) => mapBorderWidth('border', v, o),
  'border-top-width': (v, o) => mapBorderWidth('border-t', v, o),
  'border-right-width': (v, o) => mapBorderWidth(o.logicalProperties ? 'border-e' : 'border-r', v, o),
  'border-bottom-width': (v, o) => mapBorderWidth('border-b', v, o),
  'border-left-width': (v, o) => mapBorderWidth(o.logicalProperties ? 'border-s' : 'border-l', v, o),
  'border-style': (v) => exactOrArbitrary(v, BORDER_STYLE_MAP),
  'border-color': (v, o) => {
    const r = mapColorUtility('border', v, o);
    return r ? { classes: [r.cls], status: r.status, color: r.color, noteCode: r.noteCode } : null;
  },
  'border-top-color': (v, o) => {
    const r = mapColorUtility('border-t', v, o);
    return r ? { classes: [r.cls], status: r.status, color: r.color, noteCode: r.noteCode } : null;
  },
  'border-right-color': (v, o) => {
    const r = mapColorUtility(o.logicalProperties ? 'border-e' : 'border-r', v, o);
    return r ? { classes: [r.cls], status: r.status, color: r.color, noteCode: r.noteCode } : null;
  },
  'border-bottom-color': (v, o) => {
    const r = mapColorUtility('border-b', v, o);
    return r ? { classes: [r.cls], status: r.status, color: r.color, noteCode: r.noteCode } : null;
  },
  'border-left-color': (v, o) => {
    const r = mapColorUtility(o.logicalProperties ? 'border-s' : 'border-l', v, o);
    return r ? { classes: [r.cls], status: r.status, color: r.color, noteCode: r.noteCode } : null;
  },
  'border-radius': (v, o) => {
    const parts = splitCssList(v);
    if (parts.length === 1) return mapBorderRadiusToken('rounded', parts[0], o);
    if (parts.length === 4) {
      const [tl, tr, br, bl] = parts.map((p, idx) =>
        mapBorderRadiusToken(['rounded-tl', 'rounded-tr', 'rounded-br', 'rounded-bl'][idx], p, o),
      );
      return {
        classes: [...tl.classes, ...tr.classes, ...br.classes, ...bl.classes],
        status: worstStatus([tl.status, tr.status, br.status, bl.status]),
        noteCode: 'shorthand_expanded',
      };
    }
    return { classes: [`rounded-[${sanitizeArbitrary(v)}]`], status: 'arbitrary', noteCode: 'arbitrary_value' };
  },
  'border-top-left-radius': (v, o) => mapBorderRadiusToken(o.logicalProperties ? 'rounded-ss' : 'rounded-tl', v, o),
  'border-top-right-radius': (v, o) => mapBorderRadiusToken(o.logicalProperties ? 'rounded-se' : 'rounded-tr', v, o),
  'border-bottom-right-radius': (v, o) => mapBorderRadiusToken(o.logicalProperties ? 'rounded-ee' : 'rounded-br', v, o),
  'border-bottom-left-radius': (v, o) => mapBorderRadiusToken(o.logicalProperties ? 'rounded-es' : 'rounded-bl', v, o),
  'border-start-start-radius': (v, o) => mapBorderRadiusToken('rounded-ss', v, o),
  'border-start-end-radius': (v, o) => mapBorderRadiusToken('rounded-se', v, o),
  'border-end-start-radius': (v, o) => mapBorderRadiusToken('rounded-es', v, o),
  'border-end-end-radius': (v, o) => mapBorderRadiusToken('rounded-ee', v, o),
  outline: (v, o) => {
    const norm = v.trim().toLowerCase();
    if (norm === 'none' || norm === '0') {
      return {
        classes: [o.version === 'v4' ? 'outline-hidden' : 'outline-none'],
        status: 'exact',
        noteCode: o.version === 'v4' ? 'v4_syntax' : undefined,
      };
    }
    return mapBorderShorthand('outline', 'outline', v, o);
  },
  'outline-width': (v, o) => mapBorderWidth('outline', v, o),
  'outline-style': (v, o) =>
    exactOrArbitrary(v, {
      none: o.version === 'v4' ? 'outline-hidden' : 'outline-none',
      solid: 'outline',
      dashed: 'outline-dashed',
      dotted: 'outline-dotted',
      double: 'outline-double',
    }),
  'outline-color': (v, o) => {
    const r = mapColorUtility('outline', v, o);
    return r ? { classes: [r.cls], status: r.status, color: r.color, noteCode: r.noteCode } : null;
  },
  'outline-offset': (v) =>
    exactOrArbitrary(v, { '0': 'outline-offset-0', '0px': 'outline-offset-0', '1px': 'outline-offset-1', '2px': 'outline-offset-2', '4px': 'outline-offset-4', '8px': 'outline-offset-8' }, 'outline-offset'),
  opacity: (v) => mapOpacity(v),
  'box-shadow': (v, o) => mapBoxShadow(v, o),
  'mix-blend-mode': (v) =>
    exactOrArbitrary(v, {
      normal: 'mix-blend-normal',
      multiply: 'mix-blend-multiply',
      screen: 'mix-blend-screen',
      overlay: 'mix-blend-overlay',
      darken: 'mix-blend-darken',
      lighten: 'mix-blend-lighten',
      'color-dodge': 'mix-blend-color-dodge',
      'color-burn': 'mix-blend-color-burn',
      difference: 'mix-blend-difference',
      exclusion: 'mix-blend-exclusion',
    }),
  filter: (v, o) => mapFilter('', v, o),
  'backdrop-filter': (v, o) => mapFilter('backdrop-', v, o),
  fill: (v, o) => {
    if (v.trim().toLowerCase() === 'none') return { classes: ['fill-none'], status: 'exact' };
    const r = mapColorUtility('fill', v, o);
    return r ? { classes: [r.cls], status: r.status, color: r.color, noteCode: r.noteCode } : null;
  },
  stroke: (v, o) => {
    if (v.trim().toLowerCase() === 'none') return { classes: ['stroke-none'], status: 'exact' };
    const r = mapColorUtility('stroke', v, o);
    return r ? { classes: [r.cls], status: r.status, color: r.color, noteCode: r.noteCode } : null;
  },
  'stroke-width': (v) =>
    exactOrArbitrary(v, { '0': 'stroke-0', '1': 'stroke-1', '2': 'stroke-2', '1px': 'stroke-1', '2px': 'stroke-2' }, 'stroke'),
  transform: (v, o) => mapTransform(v, o),
  'transform-origin': (v) =>
    exactOrArbitrary(v, {
      center: 'origin-center',
      top: 'origin-top',
      'top right': 'origin-top-right',
      right: 'origin-right',
      'bottom right': 'origin-bottom-right',
      bottom: 'origin-bottom',
      'bottom left': 'origin-bottom-left',
      left: 'origin-left',
      'top left': 'origin-top-left',
    }),
  scale: (v, o) => mapTransform(`scale(${v})`, o),
  rotate: (v, o) => mapTransform(`rotate(${v})`, o),
  translate: (v, o) => {
    const parts = splitCssList(v);
    return mapTransform(`translate(${parts.join(', ')})`, o);
  },
  transition: (v) => mapTransitionShorthand(v),
  'transition-property': (v) =>
    exactOrArbitrary(v, {
      none: 'transition-none',
      all: 'transition-all',
      color: 'transition-colors',
      opacity: 'transition-opacity',
      'box-shadow': 'transition-shadow',
      transform: 'transition-transform',
    }),
  'transition-duration': (v) => {
    const d = mapDuration(v);
    return d ? { classes: [`duration-${d.token}`], status: d.status, noteCode: d.status === 'arbitrary' ? 'arbitrary_value' : undefined } : null;
  },
  'transition-timing-function': (v) => {
    const e = mapTiming(v);
    return e ? { classes: [e.cls], status: e.status, noteCode: e.status === 'arbitrary' ? 'arbitrary_value' : undefined } : null;
  },
  'transition-delay': (v) => {
    const d = mapDuration(v);
    return d ? { classes: [`delay-${d.token}`], status: d.status, noteCode: d.status === 'arbitrary' ? 'arbitrary_value' : undefined } : null;
  },
  animation: (v) => {
    const norm = v.trim().toLowerCase();
    if (norm === 'none') return { classes: ['animate-none'], status: 'exact' };
    if (norm.startsWith('spin')) return { classes: ['animate-spin'], status: 'exact' };
    if (norm.startsWith('ping')) return { classes: ['animate-ping'], status: 'exact' };
    if (norm.startsWith('pulse')) return { classes: ['animate-pulse'], status: 'exact' };
    if (norm.startsWith('bounce')) return { classes: ['animate-bounce'], status: 'exact' };
    return { classes: [`animate-[${sanitizeArbitrary(v)}]`], status: 'arbitrary', noteCode: 'arbitrary_value' };
  },
  'will-change': (v) =>
    exactOrArbitrary(v, {
      auto: 'will-change-auto',
      'scroll-position': 'will-change-scroll',
      contents: 'will-change-contents',
      transform: 'will-change-transform',
    }),
  cursor: (v) =>
    exactOrArbitrary(
      v,
      {
        auto: 'cursor-auto',
        default: 'cursor-default',
        pointer: 'cursor-pointer',
        wait: 'cursor-wait',
        text: 'cursor-text',
        move: 'cursor-move',
        help: 'cursor-help',
        'not-allowed': 'cursor-not-allowed',
        none: 'cursor-none',
        'context-menu': 'cursor-context-menu',
        progress: 'cursor-progress',
        cell: 'cursor-cell',
        crosshair: 'cursor-crosshair',
        'vertical-text': 'cursor-vertical-text',
        alias: 'cursor-alias',
        copy: 'cursor-copy',
        'no-drop': 'cursor-no-drop',
        grab: 'cursor-grab',
        grabbing: 'cursor-grabbing',
        'all-scroll': 'cursor-all-scroll',
        'col-resize': 'cursor-col-resize',
        'row-resize': 'cursor-row-resize',
        'ew-resize': 'cursor-ew-resize',
        'ns-resize': 'cursor-ns-resize',
        'zoom-in': 'cursor-zoom-in',
        'zoom-out': 'cursor-zoom-out',
      },
      'cursor',
    ),
  'pointer-events': (v) =>
    exactOrArbitrary(v, { none: 'pointer-events-none', auto: 'pointer-events-auto' }),
  'user-select': (v) =>
    exactOrArbitrary(v, {
      none: 'select-none',
      text: 'select-text',
      all: 'select-all',
      auto: 'select-auto',
    }),
  resize: (v) =>
    exactOrArbitrary(v, { none: 'resize-none', vertical: 'resize-y', horizontal: 'resize-x', both: 'resize' }),
  appearance: (v) =>
    exactOrArbitrary(v, { none: 'appearance-none', auto: 'appearance-auto' }),
  'scroll-behavior': (v) =>
    exactOrArbitrary(v, { auto: 'scroll-auto', smooth: 'scroll-smooth' }),
  'scroll-snap-type': (v) => {
    const norm = v.trim().toLowerCase();
    if (norm === 'none') return { classes: ['snap-none'], status: 'exact' };
    if (norm.includes('both')) return { classes: ['snap-both'], status: 'exact' };
    if (norm.startsWith('x')) return { classes: ['snap-x'], status: 'exact' };
    if (norm.startsWith('y')) return { classes: ['snap-y'], status: 'exact' };
    return null;
  },
  'scroll-snap-align': (v) =>
    exactOrArbitrary(v, { start: 'snap-start', end: 'snap-end', center: 'snap-center', none: 'snap-align-none' }),
  'scroll-snap-stop': (v) => exactOrArbitrary(v, { normal: 'snap-normal', always: 'snap-always' }),
  'touch-action': (v) =>
    exactOrArbitrary(v, {
      auto: 'touch-auto',
      none: 'touch-none',
      'pan-x': 'touch-pan-x',
      'pan-y': 'touch-pan-y',
      'pinch-zoom': 'touch-pinch-zoom',
      manipulation: 'touch-manipulation',
    }),
  // Extra modern layout & typography properties
  'clip-path': (v) => exactOrArbitrary(v, { none: 'clip-none' }),
  'mask-image': (v) => exactOrArbitrary(v, { none: 'mask-none' }),
  'border-inline': (v, o) => mapBorderShorthand('border-x', 'border-x', v, o),
  'border-block': (v, o) => mapBorderShorthand('border-y', 'border-y', v, o),
  'border-block-start': (v, o) => mapBorderShorthand('border-t', 'border-t', v, o),
  'border-block-end': (v, o) => mapBorderShorthand('border-b', 'border-b', v, o),
  'border-inline-width': (v, o) => mapBorderWidth('border-x', v, o),
  'border-block-width': (v, o) => mapBorderWidth('border-y', v, o),
  'border-inline-color': (v, o) => {
    const r = mapColorUtility('border-x', v, o);
    return r ? { classes: [r.cls], status: r.status, color: r.color, noteCode: r.noteCode } : null;
  },
  'border-block-color': (v, o) => {
    const r = mapColorUtility('border-y', v, o);
    return r ? { classes: [r.cls], status: r.status, color: r.color, noteCode: r.noteCode } : null;
  },
};

export const SUPPORTED_PROPERTY_COUNT: number = Object.keys(PROPERTY_HANDLERS).length;

// ---------------------------------------------------------------------------
// Pure CSS Parser (comments, strings, nested @media, pseudo-selectors)
// ---------------------------------------------------------------------------

interface ParsedDeclaration {
  selector: string;
  variants: string[];
  property: string;
  value: string;
  important: boolean;
  unsupportedRule?: boolean;
}

export function stripCssComments(input: string): string {
  let out = '';
  let i = 0;
  let quote: string | null = null;
  while (i < input.length) {
    const ch = input[i];
    const next = input[i + 1];
    if (quote) {
      out += ch;
      if (ch === '\\' && next !== undefined) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      out += ch;
      i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < input.length && !(input[i] === '*' && input[i + 1] === '/')) {
        i++;
      }
      i += 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function splitTopLevelDeclarations(block: string): string[] {
  const parts: string[] = [];
  let cur = '';
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < block.length; i++) {
    const ch = block[i];
    if (quote) {
      cur += ch;
      if (ch === quote && block[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '(') {
      depth++;
      cur += ch;
      continue;
    }
    if (ch === ')') {
      depth = Math.max(0, depth - 1);
      cur += ch;
      continue;
    }
    if (ch === ';' && depth === 0) {
      const trimmed = cur.trim();
      if (trimmed) parts.push(trimmed);
      cur = '';
      continue;
    }
    cur += ch;
  }
  const tail = cur.trim();
  if (tail) parts.push(tail);
  return parts;
}

function extractMediaVariants(prelude: string): string[] | null {
  const lower = prelude.trim().toLowerCase();
  if (!lower.startsWith('@media')) return null;
  const variants: string[] = [];
  if (/\bprint\b/.test(lower)) variants.push('print');
  if (/prefers-color-scheme\s*:\s*dark/.test(lower)) variants.push('dark');
  if (/prefers-reduced-motion\s*:\s*reduce/.test(lower)) variants.push('motion-reduce');
  if (/prefers-reduced-motion\s*:\s*no-preference/.test(lower)) variants.push('motion-safe');

  const minMatch = lower.match(/min-width\s*:\s*(\d*\.?\d+(?:px|rem|em))/);
  if (minMatch) {
    const raw = minMatch[1];
    const px = raw.endsWith('rem') || raw.endsWith('em') ? parseFloat(raw) * 16 : parseFloat(raw);
    const bp: Readonly<[number, string][]> = [
      [640, 'sm'],
      [768, 'md'],
      [1024, 'lg'],
      [1280, 'xl'],
      [1536, '2xl'],
    ];
    const hit = bp.find(([b]) => Math.abs(px - b) < 1);
    variants.push(hit ? hit[1] : `min-[${raw}]`);
  }

  const maxMatch = lower.match(/max-width\s*:\s*(\d*\.?\d+(?:px|rem|em))/);
  if (maxMatch) {
    const raw = maxMatch[1];
    const px = raw.endsWith('rem') || raw.endsWith('em') ? parseFloat(raw) * 16 : parseFloat(raw);
    const bp: Readonly<[number, string][]> = [
      [639, 'max-sm'],
      [640, 'max-sm'],
      [767, 'max-md'],
      [768, 'max-md'],
      [1023, 'max-lg'],
      [1024, 'max-lg'],
      [1279, 'max-xl'],
      [1280, 'max-xl'],
      [1535, 'max-2xl'],
      [1536, 'max-2xl'],
    ];
    const hit = bp.find(([b]) => Math.abs(px - b) < 1);
    variants.push(hit ? hit[1] : `max-[${raw}]`);
  }

  return variants;
}

const PSEUDO_MAP: readonly [RegExp, string][] = [
  [/::before(?![-\w])/gi, 'before'],
  [/::after(?![-\w])/gi, 'after'],
  [/::placeholder(?![-\w])/gi, 'placeholder'],
  [/::selection(?![-\w])/gi, 'selection'],
  [/::marker(?![-\w])/gi, 'marker'],
  [/::first-letter(?![-\w])/gi, 'first-letter'],
  [/::first-line(?![-\w])/gi, 'first-line'],
  [/:focus-visible(?![-\w])/gi, 'focus-visible'],
  [/:focus-within(?![-\w])/gi, 'focus-within'],
  [/:placeholder-shown(?![-\w])/gi, 'placeholder-shown'],
  [/:first-child(?![-\w])/gi, 'first'],
  [/:last-child(?![-\w])/gi, 'last'],
  [/:nth-child\(\s*odd\s*\)/gi, 'odd'],
  [/:nth-child\(\s*even\s*\)/gi, 'even'],
  [/:hover(?![-\w])/gi, 'hover'],
  [/:focus(?![-\w])/gi, 'focus'],
  [/:active(?![-\w])/gi, 'active'],
  [/:visited(?![-\w])/gi, 'visited'],
  [/:disabled(?![-\w])/gi, 'disabled'],
  [/:checked(?![-\w])/gi, 'checked'],
  [/:required(?![-\w])/gi, 'required'],
  [/:invalid(?![-\w])/gi, 'invalid'],
  [/:empty(?![-\w])/gi, 'empty'],
];

function extractSelectorVariants(selector: string): string[] {
  const variants: string[] = [];
  if (/(?:^|\s)\.dark(?:\s|>|$)/.test(selector) || /data-theme\s*=\s*["']?dark["']?/i.test(selector)) {
    variants.push('dark');
  }
  for (const [re, name] of PSEUDO_MAP) {
    if (re.test(selector)) {
      if (!variants.includes(name)) variants.push(name);
    }
    re.lastIndex = 0;
  }
  return variants;
}

function parseDeclarationText(
  raw: string,
): { property: string; value: string; important: boolean } | null {
  const colonIdx = raw.indexOf(':');
  if (colonIdx <= 0) return null;
  const property = raw.slice(0, colonIdx).trim().toLowerCase();
  if (!property || !/^[a-z0-9-]+$/.test(property) && !property.startsWith('--')) return null;
  let value = raw.slice(colonIdx + 1).trim();
  if (!value) return null;
  let important = false;
  if (/\s*!important$/i.test(value)) {
    important = true;
    value = value.replace(/\s*!important$/i, '').trim();
  }
  if (!value) return null;
  return { property, value, important };
}

function parseCssBlock(
  css: string,
  inheritedVariants: string[],
  out: ParsedDeclaration[],
): void {
  let i = 0;
  let buf = '';
  let quote: string | null = null;

  const flushDeclarations = (text: string, selector: string, variants: string[]) => {
    for (const stmt of splitTopLevelDeclarations(text)) {
      const decl = parseDeclarationText(stmt);
      if (decl) {
        out.push({ selector, variants, ...decl });
      }
    }
  };

  while (i < css.length) {
    const ch = css[i];
    if (quote) {
      buf += ch;
      if (ch === quote && css[i - 1] !== '\\') quote = null;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      buf += ch;
      i++;
      continue;
    }
    if (ch === '{') {
      let prelude = buf.trim();
      buf = '';
      const lastSemi = prelude.lastIndexOf(';');
      if (lastSemi !== -1) {
        const leadingDecls = prelude.slice(0, lastSemi + 1).trim();
        if (leadingDecls) {
          flushDeclarations(leadingDecls, 'inline', inheritedVariants);
        }
        prelude = prelude.slice(lastSemi + 1).trim();
      }
      let depth = 1;
      const start = i + 1;
      i++;
      let innerQuote: string | null = null;
      while (i < css.length && depth > 0) {
        const ic = css[i];
        if (innerQuote) {
          if (ic === innerQuote && css[i - 1] !== '\\') innerQuote = null;
          i++;
          continue;
        }
        if (ic === '"' || ic === "'") {
          innerQuote = ic;
          i++;
          continue;
        }
        if (ic === '{') depth++;
        else if (ic === '}') depth--;
        i++;
      }
      const body = css.slice(start, i - 1);
      const lowerPrelude = prelude.toLowerCase();

      if (lowerPrelude.startsWith('@keyframes') || lowerPrelude.startsWith('@font-face')) {
        out.push({
          selector: prelude,
          variants: inheritedVariants,
          property: prelude.split(/\s+/)[0].toLowerCase(),
          value: body.trim().slice(0, 60) + (body.trim().length > 60 ? '...' : ''),
          important: false,
          unsupportedRule: true,
        });
        continue;
      }

      if (lowerPrelude.startsWith('@media')) {
        const mediaVars = extractMediaVariants(prelude) ?? [];
        parseCssBlock(body, [...inheritedVariants, ...mediaVars], out);
        continue;
      }

      if (lowerPrelude.startsWith('@')) {
        parseCssBlock(body, inheritedVariants, out);
        continue;
      }

      const selVars = extractSelectorVariants(prelude);
      const mergedVars = [...inheritedVariants];
      for (const v of selVars) {
        if (!mergedVars.includes(v)) mergedVars.push(v);
      }
      if (body.includes('{')) {
        parseCssBlock(body, mergedVars, out);
      } else {
        flushDeclarations(body, prelude || 'default', mergedVars);
      }
      continue;
    }
    buf += ch;
    i++;
  }

  const tail = buf.trim();
  if (tail) {
    flushDeclarations(tail, 'inline', inheritedVariants);
  }
}

// ---------------------------------------------------------------------------
// Prefixing, Important, Variant Formatting & Canonical Sorting
// ---------------------------------------------------------------------------

export function sanitizePrefix(raw: string): string {
  return raw.trim().replace(/[^a-zA-Z0-9_:-]/g, '');
}

function formatToken(
  baseCls: string,
  variants: string[],
  important: boolean,
  options: ConvertOptions,
): string {
  const prefix = sanitizePrefix(options.prefix);
  const varPrefix = variants.length ? `${variants.join(':')}:` : '';

  let utility = baseCls;
  let neg = '';
  if (utility.startsWith('-')) {
    neg = '-';
    utility = utility.slice(1);
  }

  if (prefix) {
    if (prefix.endsWith(':')) {
      const imp = important ? '!' : '';
      return options.version === 'v4'
        ? `${prefix}${varPrefix}${neg}${utility}${imp}`
        : `${prefix}${varPrefix}${imp}${neg}${utility}`;
    }
    utility = `${prefix}${utility}`;
  }

  if (important) {
    return options.version === 'v4'
      ? `${varPrefix}${neg}${utility}!`
      : `${varPrefix}!${neg}${utility}`;
  }

  return `${varPrefix}${neg}${utility}`;
}

function classCategoryRank(token: string): number {
  const parts = token.split(':');
  const core = parts[parts.length - 1].replace(/^!/, '').replace(/!$/, '').replace(/^-/, '');
  const variantPenalty = parts.length > 1 ? 100 : 0;

  // Responsive / state ordering
  const variantOrder: Readonly<Record<string, number>> = {
    sm: 1, md: 2, lg: 3, xl: 4, '2xl': 5,
    dark: 6, hover: 7, focus: 8, 'focus-visible': 9, active: 10, disabled: 11,
  };
  let varRank = 0;
  if (parts.length > 1) {
    varRank = (variantOrder[parts[0]] ?? 20) * 10;
  }

  let cat = 80;
  if (/^(block|inline|flex|inline-flex|grid|inline-grid|table|hidden|contents|flow-root)$/.test(core)) cat = 1;
  else if (/^(static|fixed|absolute|relative|sticky|inset|top-|right-|bottom-|left-|start-|end-|z-)/.test(core)) cat = 2;
  else if (/^(flex-|grow|shrink|basis-|order-|grid-|col-|row-|auto-cols|auto-rows|justify-|items-|content-|self-|place-|gap-)/.test(core)) cat = 3;
  else if (/^(w-|min-w-|max-w-|h-|min-h-|max-h-|aspect-)/.test(core)) cat = 4;
  else if (/^(p-|px-|py-|pt-|pr-|pb-|pl-|ps-|pe-|m-|mx-|my-|mt-|mr-|mb-|ml-|ms-|me-|scroll-)/.test(core)) cat = 5;
  else if (/^(font-|text-|leading-|tracking-|underline|no-underline|overline|line-through|uppercase|lowercase|capitalize|normal-case|italic|not-italic|whitespace-|break-|align-|list-|indent-|hyphens-|decoration-)/.test(core)) cat = 6;
  else if (/^(bg-|fill-|stroke-)/.test(core)) cat = 7;
  else if (/^(border|rounded|outline|ring-)/.test(core)) cat = 8;
  else if (/^(opacity-|shadow|mix-blend-|blur|backdrop-|grayscale|brightness|contrast|saturate)/.test(core)) cat = 9;
  else if (/^(transform|origin-|scale|rotate|translate|skew|transition|duration-|ease-|delay-|animate-|will-change-)/.test(core)) cat = 10;
  else if (/^(cursor-|pointer-events-|select-|resize|appearance-|snap-|touch-|overflow|overscroll|object-|float-|clear-|visible|invisible|collapse|box-)/.test(core)) cat = 11;

  return variantPenalty + varRank + cat;
}

function dedupeAndSort(classes: string[], sortClasses: boolean): string[] {
  const unique = [...new Set(classes)];
  if (!sortClasses) return unique;
  return unique
    .map((cls, idx) => ({ cls, idx, rank: classCategoryRank(cls) }))
    .sort((a, b) => a.rank - b.rank || a.idx - b.idx)
    .map((item) => item.cls);
}

// ---------------------------------------------------------------------------
// Main Conversion API
// ---------------------------------------------------------------------------

export function convertCssToTailwind(
  rawCss: string,
  partialOptions: Partial<ConvertOptions> = {},
): ConversionOutcome {
  const options: ConvertOptions = { ...DEFAULT_OPTIONS, ...partialOptions };

  if (!rawCss || !rawCss.trim()) {
    return { ok: false, errorCode: 'empty' };
  }
  if (rawCss.length > MAX_INPUT_LENGTH) {
    return { ok: false, errorCode: 'too_large' };
  }
  if (
    !Number.isFinite(options.remBase) ||
    options.remBase < MIN_REM_BASE ||
    options.remBase > MAX_REM_BASE
  ) {
    return { ok: false, errorCode: 'invalid_rem_base' };
  }

  const cleaned = stripCssComments(rawCss);
  const parsed: ParsedDeclaration[] = [];
  parseCssBlock(cleaned, [], parsed);

  if (parsed.length === 0) {
    return { ok: false, errorCode: 'no_declarations' };
  }
  if (parsed.length > MAX_DECLARATIONS) {
    return { ok: false, errorCode: 'too_many_declarations' };
  }

  const audit: AuditEntry[] = [];
  const allTokens: string[] = [];
  const groupMap = new Map<string, { selector: string; variants: string[]; tokens: string[] }>();

  let exact = 0;
  let nearest = 0;
  let arbitrary = 0;
  let unmapped = 0;

  parsed.forEach((decl, idx) => {
    const groupKey = `${decl.selector}__${decl.variants.join(':')}`;
    if (!groupMap.has(groupKey)) {
      groupMap.set(groupKey, { selector: decl.selector, variants: decl.variants, tokens: [] });
    }
    const group = groupMap.get(groupKey)!;

    if (decl.unsupportedRule) {
      unmapped++;
      audit.push({
        id: idx + 1,
        selector: decl.selector,
        variants: decl.variants,
        property: decl.property,
        value: decl.value,
        important: decl.important,
        classes: [],
        status: 'unmapped',
        noteCode: 'unsupported_rule',
      });
      return;
    }

    if (decl.property.startsWith('--')) {
      unmapped++;
      audit.push({
        id: idx + 1,
        selector: decl.selector,
        variants: decl.variants,
        property: decl.property,
        value: decl.value,
        important: decl.important,
        classes: [],
        status: 'unmapped',
        noteCode: 'custom_property',
      });
      return;
    }

    const handler = PROPERTY_HANDLERS[decl.property];
    if (!handler) {
      unmapped++;
      audit.push({
        id: idx + 1,
        selector: decl.selector,
        variants: decl.variants,
        property: decl.property,
        value: decl.value,
        important: decl.important,
        classes: [],
        status: 'unmapped',
        noteCode: 'unknown_property',
      });
      return;
    }

    const result = handler(decl.value, options);
    if (!result || result.classes.length === 0) {
      unmapped++;
      audit.push({
        id: idx + 1,
        selector: decl.selector,
        variants: decl.variants,
        property: decl.property,
        value: decl.value,
        important: decl.important,
        classes: [],
        status: 'unmapped',
        noteCode: result?.noteCode ?? 'unsupported_value',
      });
      return;
    }

    const formattedClasses = result.classes.map((c) =>
      formatToken(c, decl.variants, decl.important, options),
    );
    allTokens.push(...formattedClasses);
    group.tokens.push(...formattedClasses);

    if (result.status === 'exact') exact++;
    else if (result.status === 'nearest') nearest++;
    else if (result.status === 'arbitrary') arbitrary++;
    else unmapped++;

    audit.push({
      id: idx + 1,
      selector: decl.selector,
      variants: decl.variants,
      property: decl.property,
      value: decl.value,
      important: decl.important,
      classes: formattedClasses,
      status: result.status,
      color: result.color,
      noteCode: result.noteCode,
    });
  });

  const classes = dedupeAndSort(allTokens, options.sortClasses);
  const rawOutput = classes.join(' ');
  const htmlOutput = `class="${rawOutput}"`;
  const jsxOutput = `className="${rawOutput}"`;
  const formattedOutput =
    options.outputFormat === 'jsx'
      ? jsxOutput
      : options.outputFormat === 'html'
        ? htmlOutput
        : rawOutput;

  const rules: RuleGroup[] = [...groupMap.values()]
    .map((g) => {
      const ruleClasses = dedupeAndSort(g.tokens, options.sortClasses);
      const joined = ruleClasses.join(' ');
      return {
        selector: g.selector,
        variants: g.variants,
        classes: ruleClasses,
        formatted:
          options.outputFormat === 'jsx'
            ? `className="${joined}"`
            : options.outputFormat === 'html'
              ? `class="${joined}"`
              : joined,
      };
    })
    .filter((g) => g.classes.length > 0);

  const total = audit.length;
  const mapped = exact + nearest + arbitrary;
  const coverage = total > 0 ? mapped / total : 0;

  return {
    ok: true,
    classes,
    rawOutput,
    formattedOutput,
    htmlOutput,
    jsxOutput,
    rules,
    audit,
    stats: {
      total,
      exact,
      nearest,
      arbitrary,
      unmapped,
      mapped,
      coverage,
      uniqueClasses: classes.length,
    },
  };
}

export interface ReportLabels {
  title: string;
  coverage: string;
  classes: string;
  audit: string;
  status: string;
  declaration: string;
  output: string;
  deltaE: string;
}

export function formatReport(result: ConversionResult, labels: ReportLabels): string {
  const lines: string[] = [
    `# ${labels.title}`,
    '',
    `${labels.coverage}: ${Math.round(result.stats.coverage * 100)}% (${result.stats.mapped}/${result.stats.total})`,
    `Exact: ${result.stats.exact} | Nearest: ${result.stats.nearest} | Arbitrary: ${result.stats.arbitrary} | Unmapped: ${result.stats.unmapped}`,
    '',
    `## ${labels.classes}`,
    result.formattedOutput,
    '',
    `## ${labels.audit}`,
    `| # | ${labels.declaration} | ${labels.output} | ${labels.status} |`,
    `| - | --- | --- | --- |`,
  ];
  for (const row of result.audit) {
    const decl = `${row.property}: ${row.value}${row.important ? ' !important' : ''}`;
    const out = row.classes.length ? row.classes.join(' ') : '-';
    const status = row.color && !row.status.startsWith('exact')
      ? `${row.status} (${labels.deltaE} ${row.color.deltaE})`
      : row.status;
    lines.push(`| ${row.id} | ${decl} | ${out} | ${status} |`);
  }
  return lines.join('\n') + '\n';
}
