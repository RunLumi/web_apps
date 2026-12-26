import { formatNumber } from '../../lib/i18n/format.ts';
import type { LocaleId } from '../../lib/i18n/locales.ts';

export const MAX_SVG_BYTES = 500 * 1024;

export type ColorContext = 'fill' | 'stroke' | 'stop-color' | 'style' | 'other';

export type ColorTokenFormat = 'hex3' | 'hex4' | 'hex6' | 'hex8' | 'rgb' | 'rgba' | 'named';

export type ParsedColor = {
  key: string; // canonical lowercase #rrggbb
  r: number;
  g: number;
  b: number;
  alpha: number | null; // null if no explicit alpha channel, 0..1 otherwise
  format: ColorTokenFormat;
  raw: string;
};

export type DetectedColor = {
  key: string; // canonical lowercase #rrggbb
  count: number;
  rawTokens: string[];
  hasAlpha: boolean;
  contexts: ColorContext[];
};

export type ColorSpan = {
  start: number;
  end: number;
  parsed: ParsedColor;
  context: ColorContext;
};

export type ExtractResult =
  | {
      ok: true;
      colors: DetectedColor[];
      spans: ColorSpan[];
      totalOccurrences: number;
      byteLength: number;
    }
  | {
      ok: false;
      code: 'empty' | 'tooLarge' | 'invalidSvg';
      error: string;
      byteLength: number;
    };

export type RecolorResult =
  | {
      ok: true;
      svg: string;
      colors: DetectedColor[];
      totalOccurrences: number;
      replacedCount: number;
      changedColors: number;
      byteLength: number;
    }
  | {
      ok: false;
      code: 'empty' | 'tooLarge' | 'invalidSvg';
      error: string;
      byteLength: number;
    };

export const DEFAULT_SAMPLE_SVG = `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="badge-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#4f46e5" />
      <stop offset="100%" stop-color="#06b6d4" />
    </linearGradient>
  </defs>
  <rect x="16" y="16" width="168" height="168" rx="40" fill="url(#badge-grad)" stroke="#4f46e5" stroke-width="6" />
  <circle cx="100" cy="100" r="56" fill="none" stroke="#ffffff" stroke-width="6" stroke-opacity="0.85" />
  <path d="M100 54 L112 88 L146 100 L112 112 L100 146 L88 112 L54 100 L88 88 Z" fill="#f59e0b" stroke="#ffffff" stroke-width="3" stroke-linejoin="round" />
  <circle cx="100" cy="100" r="12" style="fill:#06b6d4;stroke:#f59e0b;stroke-width:3" />
</svg>`;

const COLOR_ATTRIBUTES = new Set([
  'fill',
  'stroke',
  'stop-color',
  'flood-color',
  'lighting-color',
  'color',
]);

const SKIP_KEYWORDS = new Set([
  'none',
  'transparent',
  'currentcolor',
  'inherit',
  'initial',
  'unset',
  'context-fill',
  'context-stroke',
  'auto',
  'revert',
]);

// Complete CSS/SVG named colors table mapped to lowercase #rrggbb
const NAMED_COLORS: Readonly<Record<string, string>> = {
  aliceblue: '#f0f8ff',
  antiquewhite: '#faebd7',
  aqua: '#00ffff',
  aquamarine: '#7fffd4',
  azure: '#f0ffff',
  beige: '#f5f5dc',
  bisque: '#ffe4c4',
  black: '#000000',
  blanchedalmond: '#ffebcd',
  blue: '#0000ff',
  blueviolet: '#8a2be2',
  brown: '#a52a2a',
  burlywood: '#deb887',
  cadetblue: '#5f9ea0',
  chartreuse: '#7fff00',
  chocolate: '#d2691e',
  coral: '#ff7f50',
  cornflowerblue: '#6495ed',
  cornsilk: '#fff8dc',
  crimson: '#dc143c',
  cyan: '#00ffff',
  darkblue: '#00008b',
  darkcyan: '#008b8b',
  darkgoldenrod: '#b8860b',
  darkgray: '#a9a9a9',
  darkgreen: '#006400',
  darkgrey: '#a9a9a9',
  darkkhaki: '#bdb76b',
  darkmagenta: '#8b008b',
  darkolivegreen: '#556b2f',
  darkorange: '#ff8c00',
  darkorchid: '#9932cc',
  darkred: '#8b0000',
  darksalmon: '#e9967a',
  darkseagreen: '#8fbc8f',
  darkslateblue: '#483d8b',
  darkslategray: '#2f4f4f',
  darkslategrey: '#2f4f4f',
  darkturquoise: '#00ced1',
  darkviolet: '#9400d3',
  deeppink: '#ff1493',
  deepskyblue: '#00bfff',
  dimgray: '#696969',
  dimgrey: '#696969',
  dodgerblue: '#1e90ff',
  firebrick: '#b22222',
  floralwhite: '#fffaf0',
  forestgreen: '#228b22',
  fuchsia: '#ff00ff',
  gainsboro: '#dcdcdc',
  ghostwhite: '#f8f8ff',
  gold: '#ffd700',
  goldenrod: '#daa520',
  gray: '#808080',
  green: '#008000',
  greenyellow: '#adff2f',
  grey: '#808080',
  honeydew: '#f0fff0',
  hotpink: '#ff69b4',
  indianred: '#cd5c5c',
  indigo: '#4b0082',
  ivory: '#fffff0',
  khaki: '#f0e68c',
  lavender: '#e6e6fa',
  lavenderblush: '#fff0f5',
  lawngreen: '#7cfc00',
  lemonchiffon: '#fffacd',
  lightblue: '#add8e6',
  lightcoral: '#f08080',
  lightcyan: '#e0ffff',
  lightgoldenrodyellow: '#fafad2',
  lightgray: '#d3d3d3',
  lightgreen: '#90ee90',
  lightgrey: '#d3d3d3',
  lightpink: '#ffb6c1',
  lightsalmon: '#ffa07a',
  lightseagreen: '#20b2aa',
  lightskyblue: '#87cefa',
  lightslategray: '#778899',
  lightslategrey: '#778899',
  lightsteelblue: '#b0c4de',
  lightyellow: '#ffffe0',
  lime: '#00ff00',
  limegreen: '#32cd32',
  linen: '#faf0e6',
  magenta: '#ff00ff',
  maroon: '#800000',
  mediumaquamarine: '#66cdaa',
  mediumblue: '#0000cd',
  mediumorchid: '#ba55d3',
  mediumpurple: '#9370db',
  mediumseagreen: '#3cb371',
  mediumslateblue: '#7b68ee',
  mediumspringgreen: '#00fa9a',
  mediumturquoise: '#48d1cc',
  mediumvioletred: '#c71585',
  midnightblue: '#191970',
  mintcream: '#f5fffa',
  mistyrose: '#ffe4e1',
  moccasin: '#ffe4b5',
  navajowhite: '#ffdead',
  navy: '#000080',
  oldlace: '#fdf5e6',
  olive: '#808000',
  olivedrab: '#6b8e23',
  orange: '#ffa500',
  orangered: '#ff4500',
  orchid: '#da70d6',
  palegoldenrod: '#eee8aa',
  palegreen: '#98fb98',
  paleturquoise: '#afeeee',
  palevioletred: '#db7093',
  papayawhip: '#ffefd5',
  peachpuff: '#ffdab9',
  peru: '#cd853f',
  pink: '#ffc0cb',
  plum: '#dda0dd',
  powderblue: '#b0e0e6',
  purple: '#800080',
  rebeccapurple: '#663399',
  red: '#ff0000',
  rosybrown: '#bc8f8f',
  royalblue: '#4169e1',
  saddlebrown: '#8b4513',
  salmon: '#fa8072',
  sandybrown: '#f4a460',
  seagreen: '#2e8b57',
  seashell: '#fff5ee',
  sienna: '#a0522d',
  silver: '#c0c0c0',
  skyblue: '#87ceeb',
  slateblue: '#6a5acd',
  slategray: '#708090',
  slategrey: '#708090',
  snow: '#fffafa',
  springgreen: '#00ff7f',
  steelblue: '#4682b4',
  tan: '#d2b48c',
  teal: '#008080',
  thistle: '#d8bfd8',
  tomato: '#ff6347',
  turquoise: '#40e0d0',
  violet: '#ee82ee',
  wheat: '#f5deb3',
  white: '#ffffff',
  whitesmoke: '#f5f5f5',
  yellow: '#ffff00',
  yellowgreen: '#9acd32',
};

const utf8Encoder = new TextEncoder();

export function getByteLength(text: string): number {
  return utf8Encoder.encode(text).length;
}

/** Size in KB (1024 bytes) with the locale's decimal separator. */
export function formatKb(lang: LocaleId, bytes: number): string {
  const digits = bytes < 1024 ? 2 : 1;
  return formatNumber(lang, bytes / 1024, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: false,
  });
}

/** True when a color that is still listed holds an invalid replacement draft. */
export function hasListedInvalidDraft(
  invalidKeys: Readonly<Record<string, boolean>>,
  colors: readonly DetectedColor[],
): boolean {
  return colors.some((color) => invalidKeys[color.key]);
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function toHexByte(n: number): string {
  return clampByte(n).toString(16).padStart(2, '0');
}

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const m = hex.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
  if (!m) return null;
  const h = m[1].toLowerCase();
  if (h.length === 3 || h.length === 4) {
    return {
      r: parseInt(h[0] + h[0], 16),
      g: parseInt(h[1] + h[1], 16),
      b: parseInt(h[2] + h[2], 16),
    };
  }
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

function parseChannelValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed.endsWith('%')) {
    const pct = parseFiniteNumber(trimmed.slice(0, -1));
    return pct === null ? null : clampByte((pct / 100) * 255);
  }
  const num = parseFiniteNumber(trimmed);
  return num === null ? null : clampByte(num);
}

function parseAlphaValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed.endsWith('%')) {
    const pct = parseFiniteNumber(trimmed.slice(0, -1));
    return pct === null ? null : Math.max(0, Math.min(1, pct / 100));
  }
  const num = parseFiniteNumber(trimmed);
  return num === null ? null : Math.max(0, Math.min(1, num));
}

// Number('') is 0, so an empty channel must be rejected before converting.
function parseFiniteNumber(raw: string): number | null {
  if (raw.trim() === '') return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

function formatAlpha(alpha: number): string {
  return Number(alpha.toFixed(3)).toString();
}

export function parseColorToken(raw: string): ParsedColor | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (SKIP_KEYWORDS.has(lower)) return null;
  if (lower.startsWith('url(') || lower.startsWith('var(')) return null;

  // Hex formats: #rgb, #rgba, #rrggbb, #rrggbbaa
  if (lower.startsWith('#')) {
    const m = lower.match(/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
    if (!m) return null;
    const h = m[1];
    if (h.length === 3) {
      const r = parseInt(h[0] + h[0], 16);
      const g = parseInt(h[1] + h[1], 16);
      const b = parseInt(h[2] + h[2], 16);
      return { key: rgbToHex(r, g, b), r, g, b, alpha: null, format: 'hex3', raw: trimmed };
    }
    if (h.length === 4) {
      const r = parseInt(h[0] + h[0], 16);
      const g = parseInt(h[1] + h[1], 16);
      const b = parseInt(h[2] + h[2], 16);
      const a = parseInt(h[3] + h[3], 16) / 255;
      return { key: rgbToHex(r, g, b), r, g, b, alpha: a, format: 'hex4', raw: trimmed };
    }
    if (h.length === 6) {
      const r = parseInt(h.slice(0, 2), 16);
      const g = parseInt(h.slice(2, 4), 16);
      const b = parseInt(h.slice(4, 6), 16);
      return { key: rgbToHex(r, g, b), r, g, b, alpha: null, format: 'hex6', raw: trimmed };
    }
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const a = parseInt(h.slice(6, 8), 16) / 255;
    return { key: rgbToHex(r, g, b), r, g, b, alpha: a, format: 'hex8', raw: trimmed };
  }

  // rgb(...) and rgba(...) formats (legacy comma and modern space/slash syntax)
  const fnMatch = lower.match(/^(rgba?)\(\s*([^)]+)\s*\)$/);
  if (fnMatch) {
    const fnName = fnMatch[1];
    const body = fnMatch[2].trim();

    let channels: string[] = [];
    let alphaPart: string | null = null;

    if (body.includes(',')) {
      const parts = body.split(',').map((p) => p.trim());
      if (parts.length !== 3 && parts.length !== 4) return null;
      channels = parts.slice(0, 3);
      if (parts.length === 4) alphaPart = parts[3];
    } else {
      const slashParts = body.split('/');
      if (slashParts.length > 2) return null;
      channels = slashParts[0].trim().split(/\s+/);
      if (channels.length !== 3) return null;
      if (slashParts.length === 2) alphaPart = slashParts[1].trim();
    }

    const r = parseChannelValue(channels[0]);
    const g = parseChannelValue(channels[1]);
    const b = parseChannelValue(channels[2]);
    if (r === null || g === null || b === null) return null;

    let alpha: number | null = null;
    if (alphaPart !== null) {
      alpha = parseAlphaValue(alphaPart);
      if (alpha === null) return null;
    }

    return {
      key: rgbToHex(r, g, b),
      r,
      g,
      b,
      alpha,
      format: fnName === 'rgba' || alpha !== null ? 'rgba' : 'rgb',
      raw: trimmed,
    };
  }

  // Named colors
  const namedHex = NAMED_COLORS[lower];
  if (namedHex) {
    const rgb = hexToRgb(namedHex)!;
    return {
      key: namedHex,
      r: rgb.r,
      g: rgb.g,
      b: rgb.b,
      alpha: null,
      format: 'named',
      raw: trimmed,
    };
  }

  return null;
}

export function isValidReplacementValue(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.toLowerCase() === 'currentcolor') return true;
  return parseColorToken(trimmed) !== null;
}

export function normalizeReplacementValue(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.toLowerCase() === 'currentcolor') return 'currentColor';
  const parsed = parseColorToken(trimmed);
  if (!parsed) return null;
  if (parsed.alpha !== null && parsed.alpha < 1) {
    if (parsed.format === 'hex4' || parsed.format === 'hex8') {
      return `${parsed.key}${toHexByte(parsed.alpha * 255)}`;
    }
    return `rgba(${parsed.r}, ${parsed.g}, ${parsed.b}, ${formatAlpha(parsed.alpha)})`;
  }
  return parsed.key;
}

export function applyReplacementColor(original: ParsedColor, target: string): string {
  const trimmed = target.trim();
  if (trimmed.toLowerCase() === 'currentcolor') return 'currentColor';

  const parsedTarget = parseColorToken(trimmed);
  if (!parsedTarget) return original.raw;

  // If user explicitly supplied an alpha channel on the target, preserve their target alpha
  if (parsedTarget.alpha !== null) {
    if (parsedTarget.format === 'hex4' || parsedTarget.format === 'hex8') {
      return `${parsedTarget.key}${toHexByte(parsedTarget.alpha * 255)}`;
    }
    return `rgba(${parsedTarget.r}, ${parsedTarget.g}, ${parsedTarget.b}, ${formatAlpha(parsedTarget.alpha)})`;
  }

  // Otherwise preserve the original token's alpha channel when < 1
  if (original.alpha !== null && original.alpha < 1) {
    if (original.format === 'hex4' || original.format === 'hex8') {
      return `${parsedTarget.key}${toHexByte(original.alpha * 255)}`;
    }
    return `rgba(${parsedTarget.r}, ${parsedTarget.g}, ${parsedTarget.b}, ${formatAlpha(original.alpha)})`;
  }

  return parsedTarget.key;
}

function validateSvgInput(svg: string): { ok: true; byteLength: number } | { ok: false; code: 'empty' | 'tooLarge' | 'invalidSvg'; error: string; byteLength: number } {
  const byteLength = getByteLength(svg);
  if (svg.trim().length === 0) {
    return { ok: false, code: 'empty', error: 'SVG input is empty.', byteLength };
  }
  if (byteLength > MAX_SVG_BYTES) {
    return {
      ok: false,
      code: 'tooLarge',
      error: `SVG exceeds the 500 KB limit (${Math.ceil(byteLength / 1024)} KB).`,
      byteLength,
    };
  }
  if (!/<svg[\s>]/i.test(svg)) {
    return {
      ok: false,
      code: 'invalidSvg',
      error: 'Input does not contain a valid <svg> element.',
      byteLength,
    };
  }
  return { ok: true, byteLength };
}

function mapAttrToContext(attrName: string): ColorContext {
  if (attrName === 'fill') return 'fill';
  if (attrName === 'stroke') return 'stroke';
  if (attrName === 'stop-color') return 'stop-color';
  return 'other';
}

function scanCssDeclarations(
  source: string,
  baseOffset: number,
  spans: ColorSpan[],
  contextOverride?: ColorContext,
): void {
  const declRe = /(^|[;\s{])(fill|stroke|stop-color|flood-color|lighting-color|color)\s*:\s*([^;}"'<>]+)/gi;
  let match: RegExpExecArray | null;
  while ((match = declRe.exec(source)) !== null) {
    const rawValue = match[3];
    const valueStart = match.index + match[0].length - rawValue.length;

    // Strip trailing !important cleanly without altering it
    const importantIdx = rawValue.search(/\s*!important\s*$/i);
    const core = importantIdx >= 0 ? rawValue.slice(0, importantIdx) : rawValue;
    const leadWs = core.length - core.trimStart().length;
    const trimmed = core.trim();
    const parsed = parseColorToken(trimmed);
    if (!parsed) continue;

    spans.push({
      start: baseOffset + valueStart + leadWs,
      end: baseOffset + valueStart + leadWs + trimmed.length,
      parsed,
      context: contextOverride ?? 'style',
    });
  }
}

function scanTagAttributes(svg: string, attrStart: number, attrEnd: number, spans: ColorSpan[]): void {
  let i = attrStart;
  while (i < attrEnd) {
    while (i < attrEnd && /\s/.test(svg[i])) i++;
    if (i >= attrEnd || svg[i] === '/' || svg[i] === '>') break;

    const nameStart = i;
    while (i < attrEnd && !/[\s=/>]/.test(svg[i])) i++;
    const attrName = svg.slice(nameStart, i).toLowerCase();

    while (i < attrEnd && /\s/.test(svg[i])) i++;
    if (i >= attrEnd || svg[i] !== '=') continue;
    i++; // skip '='

    while (i < attrEnd && /\s/.test(svg[i])) i++;
    if (i >= attrEnd) break;

    let valStart: number;
    let valEnd: number;
    const quote = svg[i];
    if (quote === '"' || quote === "'") {
      i++;
      valStart = i;
      while (i < attrEnd && svg[i] !== quote) i++;
      valEnd = i;
      if (i < attrEnd) i++; // skip closing quote
    } else {
      valStart = i;
      while (i < attrEnd && !/[\s/>]/.test(svg[i])) i++;
      valEnd = i;
    }

    if (!attrName) continue;

    if (COLOR_ATTRIBUTES.has(attrName)) {
      const rawVal = svg.slice(valStart, valEnd);
      const leadWs = rawVal.length - rawVal.trimStart().length;
      const trimmed = rawVal.trim();
      const parsed = parseColorToken(trimmed);
      if (parsed) {
        spans.push({
          start: valStart + leadWs,
          end: valStart + leadWs + trimmed.length,
          parsed,
          context: mapAttrToContext(attrName),
        });
      }
    } else if (attrName === 'style') {
      const styleVal = svg.slice(valStart, valEnd);
      scanCssDeclarations(styleVal, valStart, spans, 'style');
    }
  }
}

function collectColorSpans(svg: string): ColorSpan[] {
  const spans: ColorSpan[] = [];
  const len = svg.length;
  let i = 0;

  while (i < len) {
    const lt = svg.indexOf('<', i);
    if (lt === -1) break;

    // Skip XML comments <!-- ... -->
    if (svg.startsWith('<!--', lt)) {
      const end = svg.indexOf('-->', lt + 4);
      i = end === -1 ? len : end + 3;
      continue;
    }

    // Skip CDATA sections <![CDATA[ ... ]]>
    if (svg.startsWith('<![CDATA[', lt)) {
      const end = svg.indexOf(']]>', lt + 9);
      i = end === -1 ? len : end + 3;
      continue;
    }

    // Skip processing instructions <? ... ?> or doctype <! ... >
    if (svg[lt + 1] === '?' || svg[lt + 1] === '!') {
      const end = svg.indexOf('>', lt + 2);
      i = end === -1 ? len : end + 1;
      continue;
    }

    // Skip closing tags </...>
    if (svg[lt + 1] === '/') {
      const end = svg.indexOf('>', lt + 2);
      i = end === -1 ? len : end + 1;
      continue;
    }

    // Read opening/self-closing tag name
    let p = lt + 1;
    while (p < len && !/[\s/>]/.test(svg[p])) p++;
    const tagName = svg.slice(lt + 1, p).toLowerCase();

    // Find matching '>' outside quotes
    let quote: string | null = null;
    let gt = p;
    while (gt < len) {
      const ch = svg[gt];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '>') {
        break;
      }
      gt++;
    }
    if (gt >= len) break;

    const isSelfClosing = svg[gt - 1] === '/';

    // Never extract/replace colors inside <script> blocks
    if (tagName === 'script') {
      if (isSelfClosing) {
        i = gt + 1;
        continue;
      }
      const closeIdx = svg.slice(gt + 1).search(/<\/script\s*>/i);
      if (closeIdx === -1) break;
      const closeEnd = svg.indexOf('>', gt + 1 + closeIdx);
      i = closeEnd === -1 ? len : closeEnd + 1;
      continue;
    }

    // Scan tag attributes for color attributes & inline style=""
    scanTagAttributes(svg, p, isSelfClosing ? gt - 1 : gt, spans);

    // Handle inline <style>...</style> CSS declarations safely (skipping comments)
    if (tagName === 'style' && !isSelfClosing) {
      const contentStart = gt + 1;
      const closeIdx = svg.slice(contentStart).search(/<\/style\s*>/i);
      const contentEnd = closeIdx === -1 ? len : contentStart + closeIdx;
      const styleContent = svg.slice(contentStart, contentEnd);

      // Scan CSS outside /* ... */ comments
      let ci = 0;
      while (ci < styleContent.length) {
        const cStart = styleContent.indexOf('/*', ci);
        if (cStart === -1) {
          scanCssDeclarations(styleContent.slice(ci), contentStart + ci, spans, 'style');
          break;
        }
        if (cStart > ci) {
          scanCssDeclarations(styleContent.slice(ci, cStart), contentStart + ci, spans, 'style');
        }
        const cEnd = styleContent.indexOf('*/', cStart + 2);
        ci = cEnd === -1 ? styleContent.length : cEnd + 2;
      }

      if (closeIdx === -1) break;
      const closeEnd = svg.indexOf('>', contentEnd);
      i = closeEnd === -1 ? len : closeEnd + 1;
      continue;
    }

    i = gt + 1;
  }

  return spans;
}

function summarizeSpans(spans: ColorSpan[]): DetectedColor[] {
  const map = new Map<
    string,
    {
      count: number;
      rawTokens: Set<string>;
      hasAlpha: boolean;
      contexts: Set<ColorContext>;
    }
  >();

  for (const span of spans) {
    const key = span.parsed.key;
    let entry = map.get(key);
    if (!entry) {
      entry = { count: 0, rawTokens: new Set(), hasAlpha: false, contexts: new Set() };
      map.set(key, entry);
    }
    entry.count += 1;
    entry.rawTokens.add(span.parsed.raw);
    if (span.parsed.alpha !== null && span.parsed.alpha < 1) {
      entry.hasAlpha = true;
    }
    entry.contexts.add(span.context);
  }

  return Array.from(map.entries())
    .map(([key, entry]) => ({
      key,
      count: entry.count,
      rawTokens: Array.from(entry.rawTokens),
      hasAlpha: entry.hasAlpha,
      contexts: Array.from(entry.contexts),
    }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

export function extractSvgColors(svg: string): ExtractResult {
  const check = validateSvgInput(svg);
  if (!check.ok) return check;

  const spans = collectColorSpans(svg);
  const colors = summarizeSpans(spans);

  return {
    ok: true,
    colors,
    spans,
    totalOccurrences: spans.length,
    byteLength: check.byteLength,
  };
}

export function applySvgRecolor(
  svg: string,
  replacements: Record<string, string>,
): RecolorResult {
  const extracted = extractSvgColors(svg);
  if (!extracted.ok) return extracted;

  // Normalize keys to lowercase canonical #rrggbb
  const normalizedMap: Record<string, string> = {};
  for (const [k, v] of Object.entries(replacements)) {
    const parsedKey = parseColorToken(k);
    if (!parsedKey) continue;
    if (typeof v !== 'string' || !isValidReplacementValue(v)) continue;
    normalizedMap[parsedKey.key] = v.trim();
  }

  let output = '';
  let cursor = 0;
  let replacedCount = 0;
  const changedKeys = new Set<string>();

  for (const span of extracted.spans) {
    output += svg.slice(cursor, span.start);
    const target = normalizedMap[span.parsed.key];
    if (target) {
      const replacement = applyReplacementColor(span.parsed, target);
      output += replacement;
      if (replacement !== span.parsed.raw) {
        replacedCount += 1;
        changedKeys.add(span.parsed.key);
      }
    } else {
      output += svg.slice(span.start, span.end);
    }
    cursor = span.end;
  }
  output += svg.slice(cursor);

  return {
    ok: true,
    svg: output,
    colors: extracted.colors,
    totalOccurrences: extracted.totalOccurrences,
    replacedCount,
    changedColors: changedKeys.size,
    byteLength: extracted.byteLength,
  };
}

export function buildCurrentColorMap(colors: readonly DetectedColor[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const color of colors) {
    map[color.key] = 'currentColor';
  }
  return map;
}

export function toGrayscaleHex(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  // Rec. 709 relative luminance
  const lum = clampByte(0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b);
  return rgbToHex(lum, lum, lum);
}

export function buildGrayscaleMap(colors: readonly DetectedColor[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const color of colors) {
    map[color.key] = toGrayscaleHex(color.key);
  }
  return map;
}

export function invertHex(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  return rgbToHex(255 - rgb.r, 255 - rgb.g, 255 - rgb.b);
}

export function buildInvertMap(colors: readonly DetectedColor[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const color of colors) {
    map[color.key] = invertHex(color.key);
  }
  return map;
}

export function buildSwapMap(
  currentMap: Record<string, string>,
  colors: readonly DetectedColor[],
  colorKeyA: string,
  colorKeyB: string,
): Record<string, string> {
  const a = colorKeyA.toLowerCase();
  const b = colorKeyB.toLowerCase();
  if (!a || !b || a === b) return { ...currentMap };

  const exists = new Set(colors.map((c) => c.key));
  if (!exists.has(a) || !exists.has(b)) return { ...currentMap };

  const next = { ...currentMap };
  const valA = currentMap[a] ?? a;
  const valB = currentMap[b] ?? b;

  if (valB === a) delete next[a];
  else next[a] = valB;

  if (valA === b) delete next[b];
  else next[b] = valA;

  return next;
}

/**
 * Defense-in-depth sanitizer used only when rendering the preview Blob URL inside <img>.
 * Removes script tags, foreignObject blocks, inline on* event handlers, and javascript: hrefs.
 */
export function sanitizeSvgForPreview(svg: string): string {
  let cleaned = svg.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '');
  cleaned = cleaned.replace(/<script\b[^>]*\/\s*>/gi, '');
  cleaned = cleaned.replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject\s*>/gi, '');
  cleaned = cleaned.replace(/<foreignObject\b[^>]*\/\s*>/gi, '');

  // Strip inline event handler attributes (on*) and javascript: URLs inside opening tags
  cleaned = cleaned.replace(/<[a-zA-Z](?:"[^"]*"|'[^']*'|[^>"'])*>/g, (tag) => {
    let safeTag = tag.replace(/\s+on[a-zA-Z0-9_-]*\s*=\s*(?:"[^"]*"|'[^']*'|[^\s/>]+)/gi, '');
    safeTag = safeTag.replace(
      /\s+(xlink:)?href\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*'|javascript:[^\s/>]+)/gi,
      '',
    );
    return safeTag;
  });

  // Ensure standalone preview Blob has the SVG XML namespace so <img> renders pasted snippets
  cleaned = cleaned.replace(/<svg\b((?:"[^"]*"|'[^']*'|[^>"'])*)>/i, (full, attrs: string) => {
    if (/\bxmlns\s*=/i.test(attrs)) return full;
    return `<svg xmlns="http://www.w3.org/2000/svg"${attrs}>`;
  });

  return cleaned;
}
