export const PRECISION_MIN = 0;
export const PRECISION_MAX = 5;
export const MAX_SVG_BYTES = 512 * 1024;

export type ExportFormat = 'minified' | 'pretty' | 'css';

export type OptimizeOptions = {
  removeXmlDeclAndDoctype: boolean;
  stripComments: boolean;
  stripMetadata: boolean;
  removeEditorNamespaces: boolean;
  collapseEmptyGroups: boolean;
  roundPrecision: boolean;
  precision: number;
  shortenHexColors: boolean;
  removeDefaultAttrs: boolean;
  minifyWhitespace: boolean;
  sanitizeSecurity: boolean;
  preserveViewBox: boolean;
};

export const DEFAULT_OPTIONS: OptimizeOptions = {
  removeXmlDeclAndDoctype: true,
  stripComments: true,
  stripMetadata: true,
  removeEditorNamespaces: true,
  collapseEmptyGroups: true,
  roundPrecision: true,
  precision: 2,
  shortenHexColors: true,
  removeDefaultAttrs: true,
  minifyWhitespace: true,
  sanitizeSecurity: true,
  preserveViewBox: true,
};

export type OptimizationCounts = {
  xmlDeclAndDoctype: number;
  comments: number;
  metadataTags: number;
  editorNodesAndAttrs: number;
  emptyGroups: number;
  numbersRounded: number;
  hexColorsShortened: number;
  defaultAttrsRemoved: number;
  securityThreatsRemoved: number;
  viewBoxAdjusted: number;
  viewBoxRemoved: number;
};

export type OptimizeErrorCode =
  | 'EMPTY_INPUT'
  | 'TOO_LARGE'
  | 'NOT_SVG'
  | 'UNCLOSED_SVG'
  | 'INVALID_PRECISION';

export type OptimizeSuccess = {
  minified: string;
  pretty: string;
  cssDataUri: string;
  previewDataUri: string;
  originalBytes: number;
  optimizedBytes: number;
  savedBytes: number;
  savingsPercent: number;
  savingsFraction: number;
  estimatedGzipOriginal: number;
  estimatedGzipOptimized: number;
  counts: OptimizationCounts;
  totalRemoved: number;
  hasViewBox: boolean;
  viewBoxValue: string;
  downloadName: string;
};

export type OptimizeResult =
  | { ok: true; value: OptimizeSuccess }
  | { ok: false; error: OptimizeErrorCode };

type Attr = {
  name: string;
  value: string;
  hasValue: boolean;
  quote: '"' | "'";
};

type Token =
  | { kind: 'pi'; raw: string }
  | { kind: 'doctype'; raw: string }
  | { kind: 'comment'; raw: string }
  | { kind: 'cdata'; raw: string }
  | { kind: 'text'; text: string }
  | { kind: 'open'; tag: string; attrs: Attr[] }
  | { kind: 'selfClose'; tag: string; attrs: Attr[] }
  | { kind: 'close'; tag: string };

const EDITOR_PREFIXES = new Set([
  'inkscape',
  'sodipodi',
  'sketch',
  'adobe',
  'rdf',
  'cc',
  'dc',
  'serif',
  'vectornator',
  'i',
  'x',
  'graph',
  'v',
  'osb',
]);

const METADATA_TAGS = new Set(['metadata', 'desc', 'title']);

const SECURITY_TAGS = new Set(['script', 'iframe', 'embed', 'object', 'applet']);

const URL_ATTRS = new Set(['href', 'xlink:href', 'src', 'action', 'formaction']);

const GEOMETRY_ATTRS = new Set([
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'width',
  'height',
  'dx',
  'dy',
  'stroke-width',
  'stroke-dashoffset',
  'font-size',
  'letter-spacing',
  'stddeviation',
  'viewbox',
  'points',
  'd',
  'transform',
  'gradienttransform',
  'patterntransform',
  'fx',
  'fy',
  'fr',
]);

const COLOR_ATTRS = new Set([
  'fill',
  'stroke',
  'stop-color',
  'flood-color',
  'lighting-color',
  'color',
  'style',
]);

const DEFAULT_ATTR_VALUES: Record<string, string[]> = {
  'xml:space': ['preserve', 'default'],
  'fill-opacity': ['1', '1.0', '100%'],
  'stroke-opacity': ['1', '1.0', '100%'],
  'stop-opacity': ['1', '1.0', '100%'],
  opacity: ['1', '1.0', '100%'],
  'fill-rule': ['nonzero'],
  'clip-rule': ['nonzero'],
  'stroke-miterlimit': ['4', '4.0'],
  display: ['inline'],
  visibility: ['visible'],
  'font-style': ['normal'],
  'font-weight': ['normal'],
  'mix-blend-mode': ['normal'],
  'shape-rendering': ['auto'],
  'text-rendering': ['auto'],
  'image-rendering': ['auto'],
  'stroke-dasharray': ['none'],
  'clip-path': ['none'],
  mask: ['none'],
  filter: ['none'],
};

export const SAMPLE_BLOATED_SVG = `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">
<!-- Created with Inkscape (http://www.inkscape.org/) -->
<svg
  xmlns="http://www.w3.org/2000/svg"
  xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"
  xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"
  xmlns:sketch="http://www.bohemiancoding.com/sketch/ns"
  xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
  xmlns:cc="http://creativecommons.org/ns#"
  xmlns:dc="http://purl.org/dc/elements/1.1/"
  version="1.1"
  xml:space="preserve"
  width="320"
  height="200"
  viewBox="0.0000 0.0000 320.0000 200.0000"
  enable-background="new 0 0 320 200"
  inkscape:version="1.3.2"
  sodipodi:docname="mountain-badge.svg"
>
  <title>Mountain Horizon Badge</title>
  <desc>Exported from vector editor with metadata, comments, and high-precision floats.</desc>
  <metadata id="metadata-1">
    <rdf:RDF>
      <cc:Work rdf:about="">
        <dc:format>image/svg+xml</dc:format>
        <dc:type rdf:resource="http://purl.org/dc/dcmitype/StillImage" />
        <dc:title>Mountain Horizon Badge</dc:title>
      </cc:Work>
    </rdf:RDF>
  </metadata>
  <sodipodi:namedview id="namedview-1" pagecolor="#ffffff" bordercolor="#666666" inkscape:zoom="2.0" />

  <!-- Empty wrapper group left behind by editor -->
  <g id="empty-wrapper" inkscape:groupmode="layer" inkscape:label="Unused Layer">
    <g></g>
  </g>

  <defs>
    <linearGradient id="sky" x1="0.0000" y1="0.0000" x2="0.0000" y2="1.0000">
      <stop offset="0%" stop-color="#112233" stop-opacity="1" />
      <stop offset="100%" stop-color="#336699" stop-opacity="1" />
    </linearGradient>
    <linearGradient id="sun" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ffdd55" />
      <stop offset="100%" stop-color="#ff6600" />
    </linearGradient>
  </defs>

  <!-- Sky background -->
  <rect
    x="0.0000"
    y="0.0000"
    width="320.0000"
    height="200.0000"
    rx="20.0000"
    fill="url(#sky)"
    fill-opacity="1"
    stroke-opacity="1"
    opacity="1"
    inkscape:label="Background"
  />

  <!-- Sun disc -->
  <circle cx="238.4567" cy="64.1234" r="28.7891" fill="url(#sun)" fill-opacity="1" />

  <!-- Soft clouds -->
  <path
    d="M 48.1234 , 66.7891 C 48.1234 , 57.3456 56.8912 , 50.0000 66.4321 , 50.0000 C 71.2345 , 41.5678 82.6543 , 39.1234 91.4567 , 44.8912 C 98.7654 , 42.3456 108.1234 , 47.2345 109.8765 , 55.6789 C 115.6789 , 57.1234 119.5432 , 62.3456 118.4321 , 68.1234 Z"
    fill="#ffffff"
    fill-opacity="0.88"
    fill-rule="nonzero"
    sketch:type="MSShapeGroup"
  />

  <!-- Distant mountain range -->
  <path
    d="M 0.0000 , 152.3456 L 64.7891 , 96.4321 L 122.5432 , 138.6789 L 184.1234 , 78.9123 L 252.8765 , 134.5678 L 320.0000 , 108.2345 L 320.0000 , 200.0000 L 0.0000 , 200.0000 Z"
    fill="#224466"
    fill-opacity="1"
    stroke="none"
    stroke-miterlimit="4"
  />

  <!-- Foreground ridge -->
  <path
    d="M 0.0000 , 168.4321 L 88.2345 , 114.6789 L 160.0000 , 154.3210 L 236.5432 , 112.8765 L 320.0000 , 158.1234 L 320.0000 , 200.0000 L 0.0000 , 200.0000 Z"
    fill="#00aa88"
    fill-opacity="1"
    clip-rule="nonzero"
  />

  <!-- Snow cap highlight -->
  <path
    d="M 184.1234 , 78.9123 L 164.3210 , 98.4567 L 176.5432 , 95.1234 L 184.7891 , 102.6789 L 194.2345 , 94.8765 L 204.6543 , 96.3456 Z"
    fill="#eeffff"
    opacity="1"
  />

  <!-- Decorative border frame -->
  <rect
    x="6.0000"
    y="6.0000"
    width="308.0000"
    height="188.0000"
    rx="15.0000"
    fill="none"
    stroke="#ffffff"
    stroke-opacity="0.25"
    stroke-width="2.0000"
    visibility="visible"
  />
</svg>`;

export const SAMPLE_SECURITY_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Untrusted upload test with inline script and event handlers -->
<svg xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 280 140" width="280" height="140" onload="alert('loaded')">
  <title>Security Sanitizer Test</title>
  <script type="text/javascript">alert('xss')</script>
  <rect x="0.000" y="0.000" width="280.000" height="140.000" rx="16.000" fill="#112233" onclick="alert('clicked')" />
  <circle cx="70.1234" cy="70.5678" r="32.4321" fill="#00ccff" onmouseover="alert('hover')" />
  <a href="javascript:alert('nav')">
    <rect x="130.000" y="46.000" width="110.000" height="48.000" rx="10.000" fill="#ff5500" fill-opacity="1" />
  </a>
</svg>`;

function utf8ByteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).length;
  }
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

/**
 * Lightweight deterministic deflate/gzip size estimate using a sliding-window
 * back-reference scan (LZ-style heuristic). Clearly labeled as an estimate in UI.
 */
function estimateGzipBytes(input: string): number {
  const len = utf8ByteLength(input);
  if (len === 0) return 0;
  const headerOverhead = 20;
  const seen = new Map<string, number>();
  let estimatedBits = 0;
  let i = 0;
  while (i < input.length) {
    let bestLen = 0;
    const maxLook = Math.min(24, input.length - i);
    if (maxLook >= 4) {
      const probe = input.slice(i, i + 4);
      const prev = seen.get(probe);
      if (prev !== undefined && i - prev < 4096) {
        let match = 4;
        while (match < maxLook && input[prev + match] === input[i + match]) {
          match++;
        }
        bestLen = match;
      }
      seen.set(probe, i);
    }
    if (bestLen >= 4) {
      estimatedBits += 14;
      i += bestLen;
    } else {
      const code = input.charCodeAt(i);
      estimatedBits += code >= 32 && code <= 122 ? 6.2 : 8.5;
      i += 1;
    }
  }
  return Math.min(len + 18, Math.max(20, Math.round(headerOverhead + estimatedBits / 8)));
}

function parseAttributes(raw: string): Attr[] {
  const attrs: Attr[] = [];
  let i = 0;
  const n = raw.length;
  while (i < n) {
    while (i < n && /\s/.test(raw[i]!)) i++;
    if (i >= n) break;
    const nameStart = i;
    while (i < n && !/[\s=/>]/.test(raw[i]!)) i++;
    const name = raw.slice(nameStart, i);
    if (!name) {
      i++;
      continue;
    }
    while (i < n && /\s/.test(raw[i]!)) i++;
    if (raw[i] === '=') {
      i++;
      while (i < n && /\s/.test(raw[i]!)) i++;
      let quote: '"' | "'" = '"';
      let value = '';
      if (raw[i] === '"' || raw[i] === "'") {
        quote = raw[i] as '"' | "'";
        i++;
        const valStart = i;
        while (i < n && raw[i] !== quote) i++;
        value = raw.slice(valStart, i);
        if (i < n) i++;
      } else {
        const valStart = i;
        while (i < n && !/\s/.test(raw[i]!)) i++;
        value = raw.slice(valStart, i);
      }
      attrs.push({ name, value, hasValue: true, quote });
    } else {
      attrs.push({ name, value: '', hasValue: false, quote: '"' });
    }
  }
  return attrs;
}

function tokenizeSvg(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const n = input.length;

  while (i < n) {
    const lt = input.indexOf('<', i);
    if (lt === -1) {
      const text = input.slice(i);
      if (text) tokens.push({ kind: 'text', text });
      break;
    }
    if (lt > i) {
      tokens.push({ kind: 'text', text: input.slice(i, lt) });
    }

    if (input.startsWith('<!--', lt)) {
      const end = input.indexOf('-->', lt + 4);
      const stop = end === -1 ? n : end + 3;
      tokens.push({ kind: 'comment', raw: input.slice(lt, stop) });
      i = stop;
      continue;
    }

    if (input.startsWith('<![CDATA[', lt)) {
      const end = input.indexOf(']]>', lt + 9);
      const stop = end === -1 ? n : end + 3;
      tokens.push({ kind: 'cdata', raw: input.slice(lt, stop) });
      i = stop;
      continue;
    }

    if (input.startsWith('<?', lt)) {
      const end = input.indexOf('?>', lt + 2);
      const stop = end === -1 ? n : end + 2;
      tokens.push({ kind: 'pi', raw: input.slice(lt, stop) });
      i = stop;
      continue;
    }

    if (input.slice(lt, lt + 9).toUpperCase() === '<!DOCTYPE') {
      let j = lt + 9;
      let bracketDepth = 0;
      let quote: string | null = null;
      while (j < n) {
        const ch = input[j]!;
        if (quote) {
          if (ch === quote) quote = null;
        } else if (ch === '"' || ch === "'") {
          quote = ch;
        } else if (ch === '[') {
          bracketDepth++;
        } else if (ch === ']' && bracketDepth > 0) {
          bracketDepth--;
        } else if (ch === '>' && bracketDepth === 0) {
          j++;
          break;
        }
        j++;
      }
      tokens.push({ kind: 'doctype', raw: input.slice(lt, j) });
      i = j;
      continue;
    }

    if (input.startsWith('</', lt)) {
      const gt = input.indexOf('>', lt + 2);
      const stop = gt === -1 ? n : gt + 1;
      const tag = input.slice(lt + 2, gt === -1 ? n : gt).trim();
      tokens.push({ kind: 'close', tag });
      i = stop;
      continue;
    }

    // Start or self-closing tag (respect quotes inside attribute values)
    let j = lt + 1;
    let quote: string | null = null;
    while (j < n) {
      const ch = input[j]!;
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '>') {
        break;
      }
      j++;
    }
    if (j >= n) {
      tokens.push({ kind: 'text', text: input.slice(lt) });
      break;
    }
    let inner = input.slice(lt + 1, j);
    const trimmed = inner.trimEnd();
    const selfClose = trimmed.endsWith('/');
    if (selfClose) {
      inner = trimmed.slice(0, -1);
    }
    const match = /^([^\s/>]+)([\s\S]*)$/.exec(inner.trimStart());
    if (!match) {
      tokens.push({ kind: 'text', text: input.slice(lt, j + 1) });
      i = j + 1;
      continue;
    }
    const tag = match[1]!;
    const attrs = parseAttributes(match[2] ?? '');
    tokens.push(selfClose ? { kind: 'selfClose', tag, attrs } : { kind: 'open', tag, attrs });
    i = j + 1;
  }

  return tokens;
}

function localTagName(tag: string): string {
  const idx = tag.indexOf(':');
  return (idx === -1 ? tag : tag.slice(idx + 1)).toLowerCase();
}

function tagPrefix(tag: string): string | null {
  const idx = tag.indexOf(':');
  return idx === -1 ? null : tag.slice(0, idx).toLowerCase();
}

function isDangerousUrl(value: string): boolean {
  const cleaned = value.replace(/[\u0000-\u0020\u007f]+/g, '').toLowerCase();
  return (
    cleaned.startsWith('javascript:') ||
    cleaned.startsWith('vbscript:') ||
    cleaned.startsWith('data:text/html') ||
    cleaned.startsWith('data:application/xhtml')
  );
}

function formatRoundedNumber(num: number, precision: number): string {
  if (!Number.isFinite(num)) return String(num);
  const factor = Math.pow(10, precision);
  let rounded = Math.round((num + Number.EPSILON) * factor) / factor;
  if (Math.abs(rounded) < 1e-12) rounded = 0;
  if (precision === 0) return String(Math.round(rounded));
  const fixed = rounded.toFixed(precision);
  return fixed.replace(/(\.\d*?[1-9])0+$/u, '$1').replace(/\.0+$/u, '');
}

function roundNumericTokens(
  value: string,
  precision: number,
  counter: { count: number },
): string {
  return value.replace(/-?\d*\.\d+(?:[eE][+-]?\d+)?/g, (raw) => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return raw;
    const formatted = formatRoundedNumber(parsed, precision);
    if (formatted !== raw) counter.count += 1;
    return formatted;
  });
}

function minifyPathData(d: string): string {
  return d
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s*,\s*/g, ',')
    .replace(/\s+/g, ' ')
    .replace(/([a-zA-Z])\s+/g, '$1')
    .replace(/\s+([a-zA-Z])/g, '$1')
    .replace(/,(-)/g, '$1')
    .replace(/(\d)(-)/g, '$1 $2')
    .replace(/([a-zA-Z])\s+(-)/g, '$1$2')
    .trim();
}

function minifyPointsData(pts: string): string {
  return pts
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s*,\s*/g, ',')
    .replace(/\s+/g, ' ')
    .trim();
}

function shortenHexInText(text: string, counter: { count: number }): string {
  return text.replace(/#([0-9a-fA-F]{6})(?![0-9a-fA-F])/g, (full, hex: string) => {
    const h = hex.toLowerCase();
    if (h[0] === h[1] && h[2] === h[3] && h[4] === h[5]) {
      counter.count += 1;
      return `#${h[0]}${h[2]}${h[4]}`;
    }
    return full;
  });
}

function parseSimpleLength(value: string): number | null {
  const m = /^\s*(\d+(?:\.\d+)?)(?:px)?\s*$/i.exec(value);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function isEditorAttr(name: string): boolean {
  const lower = name.toLowerCase();
  if (lower.startsWith('xmlns:')) {
    const ns = lower.slice(6);
    return EDITOR_PREFIXES.has(ns);
  }
  const idx = lower.indexOf(':');
  if (idx !== -1) {
    const prefix = lower.slice(0, idx);
    return EDITOR_PREFIXES.has(prefix);
  }
  return false;
}

function isDefaultAttr(tagLower: string, nameLower: string, value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  if (tagLower === 'svg') {
    if (nameLower === 'version' && (trimmed === '1.1' || trimmed === '1.0')) return true;
    if (nameLower === 'enable-background') return true;
    if ((nameLower === 'x' || nameLower === 'y') && (trimmed === '0' || trimmed === '0px')) {
      return true;
    }
  }
  const defaults = DEFAULT_ATTR_VALUES[nameLower];
  if (defaults && defaults.includes(trimmed)) return true;
  return false;
}

function dropSubtree(tokens: Token[], predicate: (tag: string) => boolean): {
  tokens: Token[];
  removed: number;
} {
  const out: Token[] = [];
  let removed = 0;
  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i]!;
    if (tok.kind === 'selfClose' && predicate(tok.tag)) {
      removed += 1;
      i += 1;
      continue;
    }
    if (tok.kind === 'open' && predicate(tok.tag)) {
      const target = tok.tag.toLowerCase();
      let depth = 1;
      removed += 1;
      i += 1;
      while (i < tokens.length && depth > 0) {
        const inner = tokens[i]!;
        if (inner.kind === 'open' && inner.tag.toLowerCase() === target) {
          depth += 1;
        } else if (inner.kind === 'close' && inner.tag.toLowerCase() === target) {
          depth -= 1;
        }
        i += 1;
      }
      continue;
    }
    out.push(tok);
    i += 1;
  }
  return { tokens: out, removed };
}

function collapseEmptyGroupTokens(tokens: Token[]): { tokens: Token[]; removed: number } {
  let current = tokens;
  let totalRemoved = 0;

  while (true) {
    const next: Token[] = [];
    let removedThisPass = 0;
    let i = 0;

    while (i < current.length) {
      const tok = current[i]!;
      if (tok.kind === 'selfClose' && localTagName(tok.tag) === 'g') {
        removedThisPass += 1;
        i += 1;
        continue;
      }
      if (tok.kind === 'open' && localTagName(tok.tag) === 'g') {
        let j = i + 1;
        while (j < current.length && current[j]!.kind === 'text') {
          const t = current[j] as { kind: 'text'; text: string };
          if (t.text.trim() === '') {
            j += 1;
          } else {
            break;
          }
        }
        const maybeClose = current[j];
        if (maybeClose && maybeClose.kind === 'close' && localTagName(maybeClose.tag) === 'g') {
          removedThisPass += 1;
          i = j + 1;
          continue;
        }
      }
      next.push(tok);
      i += 1;
    }

    totalRemoved += removedThisPass;
    current = next;
    if (removedThisPass === 0) break;
  }

  return { tokens: current, removed: totalRemoved };
}

function serializeAttr(attr: Attr): string {
  if (!attr.hasValue) return attr.name;
  const q = attr.quote;
  const val = attr.value;
  return `${attr.name}=${q}${val}${q}`;
}

function serializeMinified(tokens: Token[], minifyWhitespace: boolean): string {
  const parts: string[] = [];
  for (const tok of tokens) {
    if (tok.kind === 'pi' || tok.kind === 'doctype' || tok.kind === 'comment' || tok.kind === 'cdata') {
      parts.push(tok.raw);
    } else if (tok.kind === 'text') {
      if (minifyWhitespace) {
        if (tok.text.trim() === '') continue;
        parts.push(tok.text.replace(/\s+/g, ' ').trim());
      } else {
        parts.push(tok.text);
      }
    } else if (tok.kind === 'open') {
      const attrs = tok.attrs.map(serializeAttr).join(' ');
      parts.push(attrs ? `<${tok.tag} ${attrs}>` : `<${tok.tag}>`);
    } else if (tok.kind === 'selfClose') {
      const attrs = tok.attrs.map(serializeAttr).join(' ');
      parts.push(attrs ? `<${tok.tag} ${attrs}/>` : `<${tok.tag}/>`);
    } else if (tok.kind === 'close') {
      parts.push(`</${tok.tag}>`);
    }
  }
  return minifyWhitespace ? parts.join('').trim() : parts.join('');
}

function serializePretty(tokens: Token[]): string {
  const lines: string[] = [];
  let depth = 0;
  const indent = () => '  '.repeat(depth);

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]!;
    if (tok.kind === 'text') {
      const trimmed = tok.text.replace(/\s+/g, ' ').trim();
      if (!trimmed) continue;
      lines.push(`${indent()}${trimmed}`);
    } else if (tok.kind === 'pi' || tok.kind === 'doctype' || tok.kind === 'comment' || tok.kind === 'cdata') {
      lines.push(`${indent()}${tok.raw}`);
    } else if (tok.kind === 'selfClose') {
      const attrs = tok.attrs.map(serializeAttr).join(' ');
      lines.push(attrs ? `${indent()}<${tok.tag} ${attrs} />` : `${indent()}<${tok.tag} />`);
    } else if (tok.kind === 'open') {
      const attrs = tok.attrs.map(serializeAttr).join(' ');
      const openTag = attrs ? `<${tok.tag} ${attrs}>` : `<${tok.tag}>`;
      // Keep simple inline text elements on one line
      const next1 = tokens[i + 1];
      const next2 = tokens[i + 2];
      if (
        next1 &&
        next1.kind === 'text' &&
        next2 &&
        next2.kind === 'close' &&
        next2.tag.toLowerCase() === tok.tag.toLowerCase()
      ) {
        const text = next1.text.replace(/\s+/g, ' ').trim();
        lines.push(`${indent()}${openTag}${text}</${next2.tag}>`);
        i += 2;
        continue;
      }
      lines.push(`${indent()}${openTag}`);
      depth += 1;
    } else if (tok.kind === 'close') {
      depth = Math.max(0, depth - 1);
      lines.push(`${indent()}</${tok.tag}>`);
    }
  }

  return lines.join('\n').trim();
}

export function svgToCssDataUri(svg: string): string {
  const compact = svg
    .replace(/\r?\n/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/"/g, "'")
    .trim();
  const encoded = compact
    .replace(/%/g, '%25')
    .replace(/#/g, '%23')
    .replace(/</g, '%3C')
    .replace(/>/g, '%3E')
    .replace(/\{/g, '%7B')
    .replace(/\}/g, '%7D');
  return `background-image: url("data:image/svg+xml,${encoded}");`;
}

export function svgToPreviewDataUri(svg: string): string {
  const ensured = /\sxmlns\s*=/i.test(svg)
    ? svg
    : svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(ensured)}`;
}

function runPasses(input: string, options: OptimizeOptions): {
  tokens: Token[];
  counts: OptimizationCounts;
  hasViewBox: boolean;
  viewBoxValue: string;
} {
  const counts: OptimizationCounts = {
    xmlDeclAndDoctype: 0,
    comments: 0,
    metadataTags: 0,
    editorNodesAndAttrs: 0,
    emptyGroups: 0,
    numbersRounded: 0,
    hexColorsShortened: 0,
    defaultAttrsRemoved: 0,
    securityThreatsRemoved: 0,
    viewBoxAdjusted: 0,
    viewBoxRemoved: 0,
  };

  let tokens = tokenizeSvg(input);

  // 1. Security sanitizer pass
  if (options.sanitizeSecurity) {
    const res = dropSubtree(tokens, (tag) => SECURITY_TAGS.has(localTagName(tag)));
    tokens = res.tokens;
    counts.securityThreatsRemoved += res.removed;
  }

  // 2. XML declaration / PI / DOCTYPE
  if (options.removeXmlDeclAndDoctype) {
    const kept: Token[] = [];
    for (const tok of tokens) {
      if (tok.kind === 'pi' || tok.kind === 'doctype') {
        counts.xmlDeclAndDoctype += 1;
      } else {
        kept.push(tok);
      }
    }
    tokens = kept;
  }

  // 3. Comments
  if (options.stripComments) {
    const kept: Token[] = [];
    for (const tok of tokens) {
      if (tok.kind === 'comment') {
        counts.comments += 1;
      } else {
        kept.push(tok);
      }
    }
    tokens = kept;
  }

  // 4. Metadata / desc / title
  if (options.stripMetadata) {
    const res = dropSubtree(tokens, (tag) => METADATA_TAGS.has(localTagName(tag)));
    tokens = res.tokens;
    counts.metadataTags += res.removed;
  }

  // 5. Editor prefixed elements (e.g. <sodipodi:namedview>, <inkscape:*>)
  if (options.removeEditorNamespaces) {
    const res = dropSubtree(tokens, (tag) => {
      const prefix = tagPrefix(tag);
      return prefix !== null && EDITOR_PREFIXES.has(prefix);
    });
    tokens = res.tokens;
    counts.editorNodesAndAttrs += res.removed;
  }

  // 6. Attribute-level passes
  const numCounter = { count: 0 };
  const hexCounter = { count: 0 };
  let hasViewBox = false;
  let viewBoxValue = '';
  let seenRootSvg = false;

  tokens = tokens.map((tok) => {
    if (tok.kind !== 'open' && tok.kind !== 'selfClose') return tok;
    const tagLower = localTagName(tok.tag);
    const isRootSvg = !seenRootSvg && tagLower === 'svg';
    if (isRootSvg) seenRootSvg = true;

    let attrs = tok.attrs.map((a) => ({ ...a }));

    // Security attributes
    if (options.sanitizeSecurity) {
      const filtered: Attr[] = [];
      for (const a of attrs) {
        const lower = a.name.toLowerCase();
        if (lower.startsWith('on')) {
          counts.securityThreatsRemoved += 1;
          continue;
        }
        if (URL_ATTRS.has(lower) && isDangerousUrl(a.value)) {
          counts.securityThreatsRemoved += 1;
          continue;
        }
        filtered.push(a);
      }
      attrs = filtered;
    }

    // Editor namespace declarations & prefixed attributes
    if (options.removeEditorNamespaces) {
      const filtered: Attr[] = [];
      for (const a of attrs) {
        if (isEditorAttr(a.name)) {
          counts.editorNodesAndAttrs += 1;
          continue;
        }
        filtered.push(a);
      }
      attrs = filtered;
    }

    // viewBox handling on root <svg>
    if (isRootSvg) {
      const vbIndex = attrs.findIndex((a) => a.name.toLowerCase() === 'viewbox');
      if (options.preserveViewBox) {
        if (vbIndex === -1) {
          const wAttr = attrs.find((a) => a.name.toLowerCase() === 'width');
          const hAttr = attrs.find((a) => a.name.toLowerCase() === 'height');
          const w = wAttr ? parseSimpleLength(wAttr.value) : null;
          const h = hAttr ? parseSimpleLength(hAttr.value) : null;
          if (w !== null && h !== null) {
            const vb = `0 0 ${formatRoundedNumber(w, options.roundPrecision ? options.precision : 4)} ${formatRoundedNumber(h, options.roundPrecision ? options.precision : 4)}`;
            attrs.push({ name: 'viewBox', value: vb, hasValue: true, quote: '"' });
            counts.viewBoxAdjusted += 1;
          }
        }
      } else if (vbIndex !== -1) {
        attrs.splice(vbIndex, 1);
        counts.viewBoxRemoved += 1;
      }
    }

    // Default / redundant attributes
    if (options.removeDefaultAttrs) {
      const filtered: Attr[] = [];
      for (const a of attrs) {
        const lower = a.name.toLowerCase();
        if (isDefaultAttr(tagLower, lower, a.value)) {
          counts.defaultAttrsRemoved += 1;
          continue;
        }
        filtered.push(a);
      }
      attrs = filtered;
    }

    // Hex color shortening & precision rounding & path minification
    attrs = attrs.map((a) => {
      const lower = a.name.toLowerCase();
      let val = a.value;

      if (options.shortenHexColors && COLOR_ATTRS.has(lower)) {
        val = shortenHexInText(val, hexCounter);
      }

      if (options.roundPrecision && GEOMETRY_ATTRS.has(lower)) {
        val = roundNumericTokens(val, options.precision, numCounter);
      }

      if (options.minifyWhitespace) {
        if (lower === 'd') {
          val = minifyPathData(val);
        } else if (lower === 'points') {
          val = minifyPointsData(val);
        } else if (lower === 'style') {
          val = val.replace(/\s*:\s*/g, ':').replace(/\s*;\s*/g, ';').replace(/;$/g, '').trim();
        } else {
          val = val.replace(/\s+/g, ' ').trim();
        }
      }

      return { ...a, value: val };
    });

    if (isRootSvg) {
      const vbAttr = attrs.find((a) => a.name.toLowerCase() === 'viewbox');
      if (vbAttr) {
        hasViewBox = true;
        viewBoxValue = vbAttr.value;
      }
    }

    return { ...tok, attrs };
  });

  counts.numbersRounded = numCounter.count;
  counts.hexColorsShortened = hexCounter.count;

  // 7. Collapse empty <g> groups iteratively
  if (options.collapseEmptyGroups) {
    const res = collapseEmptyGroupTokens(tokens);
    tokens = res.tokens;
    counts.emptyGroups = res.removed;
  }

  return { tokens, counts, hasViewBox, viewBoxValue };
}

export function optimizeSvg(input: string, options: OptimizeOptions = DEFAULT_OPTIONS): OptimizeResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: 'EMPTY_INPUT' };
  }

  const originalBytes = utf8ByteLength(input);
  if (originalBytes > MAX_SVG_BYTES) {
    return { ok: false, error: 'TOO_LARGE' };
  }

  if (
    !Number.isInteger(options.precision) ||
    options.precision < PRECISION_MIN ||
    options.precision > PRECISION_MAX
  ) {
    return { ok: false, error: 'INVALID_PRECISION' };
  }

  const rawTokens = tokenizeSvg(input);
  const rootOpenIndex = rawTokens.findIndex(
    (t) => (t.kind === 'open' || t.kind === 'selfClose') && localTagName(t.tag) === 'svg',
  );
  if (rootOpenIndex === -1) {
    return { ok: false, error: 'NOT_SVG' };
  }
  const rootToken = rawTokens[rootOpenIndex]!;
  if (rootToken.kind === 'open') {
    const hasClose = rawTokens.some(
      (t, idx) => idx > rootOpenIndex && t.kind === 'close' && localTagName(t.tag) === 'svg',
    );
    if (!hasClose) {
      return { ok: false, error: 'UNCLOSED_SVG' };
    }
  }

  const { tokens, counts, hasViewBox, viewBoxValue } = runPasses(input, options);
  const minified = serializeMinified(tokens, options.minifyWhitespace);
  const pretty = serializePretty(tokens);
  const cssDataUri = svgToCssDataUri(minified);

  // Always force security sanitization on the preview data URI (belt-and-suspenders)
  const previewSvg = options.sanitizeSecurity
    ? minified
    : serializeMinified(
        runPasses(input, { ...options, sanitizeSecurity: true }).tokens,
        true,
      );
  const previewDataUri = svgToPreviewDataUri(previewSvg);

  const optimizedBytes = utf8ByteLength(minified);
  const savedBytes = originalBytes - optimizedBytes;
  const savingsFraction = originalBytes > 0 ? savedBytes / originalBytes : 0;
  const savingsPercent = Math.round(savingsFraction * 1000) / 10;

  const estimatedGzipOriginal = estimateGzipBytes(input);
  const estimatedGzipOptimized = estimateGzipBytes(minified);

  const totalRemoved =
    counts.xmlDeclAndDoctype +
    counts.comments +
    counts.metadataTags +
    counts.editorNodesAndAttrs +
    counts.emptyGroups +
    counts.numbersRounded +
    counts.hexColorsShortened +
    counts.defaultAttrsRemoved +
    counts.securityThreatsRemoved +
    counts.viewBoxRemoved;

  return {
    ok: true,
    value: {
      minified,
      pretty,
      cssDataUri,
      previewDataUri,
      originalBytes,
      optimizedBytes,
      savedBytes,
      savingsPercent,
      savingsFraction,
      estimatedGzipOriginal,
      estimatedGzipOptimized,
      counts,
      totalRemoved,
      hasViewBox,
      viewBoxValue,
      downloadName: 'optimized.svg',
    },
  };
}
