export type ExportFormat = 'png' | 'jpeg' | 'webp';
export type BackgroundMode = 'transparent' | 'solid';
export type ScaleMode = 'preset' | 'custom';
export type SvgDimensionSource = 'explicit' | 'viewBox' | 'mixed' | 'missing';

export type Result<T, E extends string> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export type ViewBox = {
  minX: number;
  minY: number;
  width: number;
  height: number;
};

export type SvgSanitizeReport = {
  sanitizedSvg: string;
  removedScripts: number;
  removedForeignObjects: number;
  removedEventHandlers: number;
  removedUnsafeUrls: number;
  externalRefs: string[];
};

export type ParsedSvgInfo = {
  width: number;
  height: number;
  hasExplicitWidth: boolean;
  hasExplicitHeight: boolean;
  viewBox: ViewBox | null;
  dimensionSource: SvgDimensionSource;
  aspectRatio: number;
  sourceWidthRaw: string | null;
  sourceHeightRaw: string | null;
  normalizedSvg: string;
  byteSize: number;
  sanitize: SvgSanitizeReport;
};

export type ExportGeometryInput = {
  sourceWidth: number;
  sourceHeight: number;
  scaleMode: ScaleMode;
  scalePreset: number;
  targetWidth: number;
  targetHeight: number;
  padding: number;
  maxSide?: number;
};

export type ExportGeometry = {
  contentWidth: number;
  contentHeight: number;
  padding: number;
  canvasWidth: number;
  canvasHeight: number;
  drawX: number;
  drawY: number;
  drawWidth: number;
  drawHeight: number;
  effectiveScaleX: number;
  effectiveScaleY: number;
  wasClamped: boolean;
};

export const MAX_SVG_BYTES = 10 * 1024 * 1024;
export const MAX_CANVAS_SIDE = 4096;
export const MIN_DIMENSION = 1;
export const MIN_PADDING = 0;
export const MAX_PADDING = 200;
export const MIN_QUALITY_PCT = 50;
export const MAX_QUALITY_PCT = 100;
export const FALLBACK_SVG_WIDTH = 256;
export const FALLBACK_SVG_HEIGHT = 256;
export const SCALE_PRESETS = [1, 2, 3, 4, 8] as const;
export const ACCEPTED_FILE_TYPES = ['image/svg+xml', '.svg'] as const;

export const BUILTIN_SAMPLE_NAME = 'geometric-emblem.svg';

export const BUILTIN_SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256" fill="none">
  <defs>
    <linearGradient id="bg" x1="24" y1="16" x2="232" y2="240" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#1e1b4b"/>
      <stop offset="52%" stop-color="#312e81"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
    <linearGradient id="ring" x1="48" y1="48" x2="208" y2="208" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="50%" stop-color="#818cf8"/>
      <stop offset="100%" stop-color="#f472b6"/>
    </linearGradient>
    <linearGradient id="facetTop" x1="128" y1="54" x2="128" y2="128" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#e0f2fe"/>
      <stop offset="100%" stop-color="#38bdf8"/>
    </linearGradient>
    <linearGradient id="facetLeft" x1="68" y1="128" x2="128" y2="198" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#818cf8"/>
      <stop offset="100%" stop-color="#4f46e5"/>
    </linearGradient>
    <linearGradient id="facetRight" x1="188" y1="128" x2="128" y2="198" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#f472b6"/>
      <stop offset="100%" stop-color="#9333ea"/>
    </linearGradient>
  </defs>
  <rect x="16" y="16" width="224" height="224" rx="52" fill="url(#bg)"/>
  <rect x="20" y="20" width="216" height="216" rx="48" stroke="url(#ring)" stroke-opacity="0.45" stroke-width="3"/>
  <circle cx="128" cy="128" r="82" stroke="url(#ring)" stroke-width="2.5" stroke-dasharray="6 8" stroke-opacity="0.7"/>
  <polygon points="128,50 184,128 128,116" fill="url(#facetTop)"/>
  <polygon points="128,50 72,128 128,116" fill="#7dd3fc"/>
  <polygon points="72,128 128,206 128,116" fill="url(#facetLeft)"/>
  <polygon points="184,128 128,206 128,116" fill="url(#facetRight)"/>
  <polygon points="128,84 152,126 128,162 104,126" fill="#ffffff" fill-opacity="0.22"/>
  <circle cx="128" cy="126" r="10" fill="#ffffff"/>
  <circle cx="128" cy="126" r="4.5" fill="#312e81"/>
  <circle cx="58" cy="64" r="4" fill="#bae6fd" fill-opacity="0.85"/>
  <circle cx="200" cy="74" r="3" fill="#f9a8d4" fill-opacity="0.8"/>
  <circle cx="196" cy="192" r="4" fill="#a5b4fc" fill-opacity="0.85"/>
  <circle cx="62" cy="188" r="3" fill="#7dd3fc" fill-opacity="0.75"/>
</svg>`;

const UNIT_TO_PX: Record<string, number> = {
  '': 1,
  px: 1,
  pt: 96 / 72,
  mm: 96 / 25.4,
  cm: 96 / 2.54,
  in: 96,
};

const LENGTH_PATTERN = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)(px|pt|mm|cm|in)?\s*$/i;
const NUMBER_TOKEN_PATTERN = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g;
const CSS_URL_PATTERN = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi;
const DANGEROUS_BLOCK_NAMES = new Set(['script', 'foreignobject']);
const URL_ATTR_NAMES = new Set(['href', 'xlink:href', 'src', 'action', 'formaction']);

function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x80) {
      bytes += 1;
    } else if (code < 0x800) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        i += 1;
      } else {
        bytes += 3;
      }
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

export function parseLengthToPx(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const match = LENGTH_PATTERN.exec(raw);
  if (!match) return null;
  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  const unit = (match[2] ?? '').toLowerCase();
  const factor = UNIT_TO_PX[unit];
  if (factor === undefined) return null;
  const px = numeric * factor;
  return Number.isFinite(px) && px > 0 ? px : null;
}

export function parseViewBox(raw: string | null | undefined): ViewBox | null {
  if (!raw) return null;
  const cleaned = raw.trim().replaceAll(',', ' ');
  if (!/^[+\-\d.eE\s]+$/.test(cleaned)) return null;
  const tokens = cleaned.match(NUMBER_TOKEN_PATTERN);
  if (!tokens || tokens.length !== 4) return null;
  const minX = Number(tokens[0]);
  const minY = Number(tokens[1]);
  const width = Number(tokens[2]);
  const height = Number(tokens[3]);
  if (
    !Number.isFinite(minX) ||
    !Number.isFinite(minY) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }
  return { minX, minY, width, height };
}

function stripControlCharsAndSpace(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code > 0x20 && code !== 0x7f) {
      out += value[i];
    }
  }
  return out.toLowerCase();
}

function isUnsafeUrl(value: string): boolean {
  const normalized = stripControlCharsAndSpace(value);
  return (
    normalized.startsWith('javascript:') ||
    normalized.startsWith('vbscript:') ||
    normalized.startsWith('data:text/html')
  );
}

function isExternalReference(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith('#')) return false;
  const lower = stripControlCharsAndSpace(trimmed);
  if (lower.startsWith('data:image/')) return false;
  if (isUnsafeUrl(trimmed)) return false;
  return true;
}

function addUniqueRef(target: string[], ref: string): void {
  const cleaned = ref.trim();
  if (cleaned && !target.includes(cleaned)) {
    target.push(cleaned);
  }
}

function findTagEnd(markup: string, start: number): number {
  let quote = '';
  for (let i = start + 1; i < markup.length; i += 1) {
    const ch = markup[i];
    if (quote) {
      if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return i;
    }
  }
  return -1;
}

function readTagName(tagInner: string): { isClosing: boolean; name: string; nameEnd: number } {
  let idx = 0;
  let isClosing = false;
  if (tagInner[idx] === '/') {
    isClosing = true;
    idx += 1;
  }
  while (idx < tagInner.length && /\s/.test(tagInner[idx])) idx += 1;
  const start = idx;
  while (idx < tagInner.length && /[A-Za-z0-9:_-]/.test(tagInner[idx])) idx += 1;
  return { isClosing, name: tagInner.slice(start, idx), nameEnd: idx };
}

function sanitizeOpeningTag(
  rawTag: string,
  externalRefs: string[],
): { tag: string; removedEventHandlers: number; removedUnsafeUrls: number } {
  const inner = rawTag.slice(1, -1);
  const selfClosing = /\/\s*$/.test(inner);
  const body = selfClosing ? inner.replace(/\/\s*$/, '') : inner;
  const parsed = readTagName(body);
  if (!parsed.name) {
    return { tag: rawTag, removedEventHandlers: 0, removedUnsafeUrls: 0 };
  }

  let removedEventHandlers = 0;
  let removedUnsafeUrls = 0;
  const keptAttrs: string[] = [];

  let i = parsed.nameEnd;
  while (i < body.length) {
    while (i < body.length && /\s/.test(body[i])) i += 1;
    if (i >= body.length) break;

    const attrStart = i;
    while (i < body.length && !/[\s=/>]/.test(body[i])) i += 1;
    const attrName = body.slice(attrStart, i);
    if (!attrName) {
      i += 1;
      continue;
    }

    while (i < body.length && /\s/.test(body[i])) i += 1;
    let attrValue = '';
    let rawSegment = attrName;

    if (body[i] === '=') {
      i += 1;
      while (i < body.length && /\s/.test(body[i])) i += 1;
      if (body[i] === '"' || body[i] === "'") {
        const quote = body[i];
        i += 1;
        const valStart = i;
        while (i < body.length && body[i] !== quote) i += 1;
        attrValue = body.slice(valStart, i);
        if (i < body.length) i += 1;
        rawSegment = `${attrName}=${quote}${attrValue}${quote}`;
      } else {
        const valStart = i;
        while (i < body.length && !/\s/.test(body[i])) i += 1;
        attrValue = body.slice(valStart, i);
        rawSegment = `${attrName}=${attrValue}`;
      }
    }

    const lowerAttr = attrName.toLowerCase();
    if (/^on[a-z]+$/.test(lowerAttr)) {
      removedEventHandlers += 1;
      continue;
    }

    if (URL_ATTR_NAMES.has(lowerAttr)) {
      if (isUnsafeUrl(attrValue)) {
        removedUnsafeUrls += 1;
        continue;
      }
      if (isExternalReference(attrValue)) {
        addUniqueRef(externalRefs, attrValue);
      }
    } else if (attrValue.includes('url(') || attrValue.includes('URL(')) {
      CSS_URL_PATTERN.lastIndex = 0;
      let match = CSS_URL_PATTERN.exec(attrValue);
      while (match !== null) {
        const candidate = match[1] ?? match[2] ?? match[3] ?? '';
        if (isExternalReference(candidate)) {
          addUniqueRef(externalRefs, candidate);
        }
        match = CSS_URL_PATTERN.exec(attrValue);
      }
    }

    keptAttrs.push(rawSegment);
  }

  const attrsPart = keptAttrs.length > 0 ? ' ' + keptAttrs.join(' ') : '';
  const suffix = selfClosing ? '/>' : '>';
  return {
    tag: `<${parsed.name}${attrsPart}${suffix}`,
    removedEventHandlers,
    removedUnsafeUrls,
  };
}

export function sanitizeSvgMarkup(raw: string): SvgSanitizeReport {
  let out = '';
  let i = 0;
  let removedScripts = 0;
  let removedForeignObjects = 0;
  let removedEventHandlers = 0;
  let removedUnsafeUrls = 0;
  const externalRefs: string[] = [];

  let skipTag = '';
  let skipDepth = 0;
  let inStyle = false;
  let styleBuffer = '';

  while (i < raw.length) {
    const lt = raw.indexOf('<', i);
    if (lt === -1) {
      const rest = raw.slice(i);
      if (skipDepth === 0) {
        if (inStyle) {
          styleBuffer += rest;
        } else {
          out += rest;
        }
      }
      break;
    }

    if (lt > i) {
      const text = raw.slice(i, lt);
      if (skipDepth === 0) {
        if (inStyle) {
          styleBuffer += text;
        } else {
          out += text;
        }
      }
    }

    // XML comments
    if (raw.startsWith('<!--', lt)) {
      const endComment = raw.indexOf('-->', lt + 4);
      const endIdx = endComment === -1 ? raw.length : endComment + 3;
      if (skipDepth === 0 && !inStyle) {
        out += raw.slice(lt, endIdx);
      }
      i = endIdx;
      continue;
    }

    // CDATA sections
    if (raw.startsWith('<![CDATA[', lt)) {
      const endCdata = raw.indexOf(']]>', lt + 9);
      const endIdx = endCdata === -1 ? raw.length : endCdata + 3;
      if (skipDepth === 0) {
        const chunk = raw.slice(lt, endIdx);
        if (inStyle) {
          styleBuffer += chunk;
        } else {
          out += chunk;
        }
      }
      i = endIdx;
      continue;
    }

    // Processing instructions / doctype declarations
    if (raw.startsWith('<?', lt) || raw.startsWith('<!', lt)) {
      const gt = findTagEnd(raw, lt);
      const endIdx = gt === -1 ? raw.length : gt + 1;
      if (skipDepth === 0 && !inStyle) {
        out += raw.slice(lt, endIdx);
      }
      i = endIdx;
      continue;
    }

    const gt = findTagEnd(raw, lt);
    if (gt === -1) {
      if (skipDepth === 0 && !inStyle) {
        out += raw.slice(lt);
      }
      break;
    }

    const fullTag = raw.slice(lt, gt + 1);
    const inner = fullTag.slice(1, -1);
    const selfClosing = /\/\s*$/.test(inner);
    const parsed = readTagName(inner);
    const lowerName = parsed.name.toLowerCase();

    if (skipDepth > 0) {
      if (lowerName === skipTag) {
        if (parsed.isClosing) {
          skipDepth -= 1;
          if (skipDepth === 0) skipTag = '';
        } else if (!selfClosing) {
          skipDepth += 1;
        }
      }
      i = gt + 1;
      continue;
    }

    if (!parsed.isClosing && DANGEROUS_BLOCK_NAMES.has(lowerName)) {
      if (lowerName === 'script') removedScripts += 1;
      if (lowerName === 'foreignobject') removedForeignObjects += 1;
      if (!selfClosing) {
        skipTag = lowerName;
        skipDepth = 1;
      }
      i = gt + 1;
      continue;
    }

    if (parsed.isClosing) {
      if (lowerName === 'style' && inStyle) {
        CSS_URL_PATTERN.lastIndex = 0;
        let match = CSS_URL_PATTERN.exec(styleBuffer);
        while (match !== null) {
          const candidate = match[1] ?? match[2] ?? match[3] ?? '';
          if (isExternalReference(candidate)) {
            addUniqueRef(externalRefs, candidate);
          }
          match = CSS_URL_PATTERN.exec(styleBuffer);
        }
        out += styleBuffer + fullTag;
        styleBuffer = '';
        inStyle = false;
      } else {
        out += fullTag;
      }
      i = gt + 1;
      continue;
    }

    const cleaned = sanitizeOpeningTag(fullTag, externalRefs);
    removedEventHandlers += cleaned.removedEventHandlers;
    removedUnsafeUrls += cleaned.removedUnsafeUrls;
    out += cleaned.tag;

    if (lowerName === 'style' && !selfClosing) {
      inStyle = true;
      styleBuffer = '';
    }

    i = gt + 1;
  }

  if (inStyle && styleBuffer) {
    out += styleBuffer;
  }

  return {
    sanitizedSvg: out.trim(),
    removedScripts,
    removedForeignObjects,
    removedEventHandlers,
    removedUnsafeUrls,
    externalRefs,
  };
}

export function extractRootSvgTag(
  markup: string,
): { start: number; end: number; tag: string; selfClosing: boolean } | null {
  let i = 0;
  while (i < markup.length) {
    const lt = markup.indexOf('<', i);
    if (lt === -1) return null;
    if (markup.startsWith('<!--', lt)) {
      const endComment = markup.indexOf('-->', lt + 4);
      if (endComment === -1) return null;
      i = endComment + 3;
      continue;
    }
    if (markup.startsWith('<?', lt) || markup.startsWith('<!', lt)) {
      const gt = findTagEnd(markup, lt);
      if (gt === -1) return null;
      i = gt + 1;
      continue;
    }
    const gt = findTagEnd(markup, lt);
    if (gt === -1) return null;
    const tag = markup.slice(lt, gt + 1);
    const inner = tag.slice(1, -1);
    const parsed = readTagName(inner);
    if (!parsed.isClosing && parsed.name.toLowerCase() === 'svg') {
      return {
        start: lt,
        end: gt + 1,
        tag,
        selfClosing: /\/\s*$/.test(inner),
      };
    }
    return null;
  }
  return null;
}

function getTagAttr(tag: string, targetName: string): string | null {
  const inner = tag.slice(1, -1).replace(/\/\s*$/, '');
  const parsed = readTagName(inner);
  const targetLower = targetName.toLowerCase();

  let i = parsed.nameEnd;
  while (i < inner.length) {
    while (i < inner.length && /\s/.test(inner[i])) i += 1;
    if (i >= inner.length) break;

    const nameStart = i;
    while (i < inner.length && !/[\s=/>]/.test(inner[i])) i += 1;
    const name = inner.slice(nameStart, i);
    while (i < inner.length && /\s/.test(inner[i])) i += 1;

    let value = '';
    if (inner[i] === '=') {
      i += 1;
      while (i < inner.length && /\s/.test(inner[i])) i += 1;
      if (inner[i] === '"' || inner[i] === "'") {
        const quote = inner[i];
        i += 1;
        const valStart = i;
        while (i < inner.length && inner[i] !== quote) i += 1;
        value = inner.slice(valStart, i);
        if (i < inner.length) i += 1;
      } else {
        const valStart = i;
        while (i < inner.length && !/\s/.test(inner[i])) i += 1;
        value = inner.slice(valStart, i);
      }
    }

    if (name.toLowerCase() === targetLower) {
      return value;
    }
  }
  return null;
}

function setTagAttr(tag: string, targetName: string, targetValue: string): string {
  const inner = tag.slice(1, -1);
  const selfClosing = /\/\s*$/.test(inner);
  const body = selfClosing ? inner.replace(/\/\s*$/, '') : inner;
  const parsed = readTagName(body);
  const targetLower = targetName.toLowerCase();
  const attrs: string[] = [];
  let replaced = false;

  let i = parsed.nameEnd;
  while (i < body.length) {
    while (i < body.length && /\s/.test(body[i])) i += 1;
    if (i >= body.length) break;

    const nameStart = i;
    while (i < body.length && !/[\s=/>]/.test(body[i])) i += 1;
    const name = body.slice(nameStart, i);
    if (!name) {
      i += 1;
      continue;
    }
    while (i < body.length && /\s/.test(body[i])) i += 1;

    let segment = name;
    if (body[i] === '=') {
      i += 1;
      while (i < body.length && /\s/.test(body[i])) i += 1;
      if (body[i] === '"' || body[i] === "'") {
        const quote = body[i];
        i += 1;
        const valStart = i;
        while (i < body.length && body[i] !== quote) i += 1;
        const val = body.slice(valStart, i);
        if (i < body.length) i += 1;
        segment = `${name}=${quote}${val}${quote}`;
      } else {
        const valStart = i;
        while (i < body.length && !/\s/.test(body[i])) i += 1;
        segment = `${name}=${body.slice(valStart, i)}`;
      }
    }

    if (name.toLowerCase() === targetLower) {
      attrs.push(`${name}="${targetValue}"`);
      replaced = true;
    } else {
      attrs.push(segment);
    }
  }

  if (!replaced) {
    attrs.push(`${targetName}="${targetValue}"`);
  }

  const suffix = selfClosing ? '/>' : '>';
  return `<${parsed.name} ${attrs.join(' ')}${suffix}`;
}

export function validateSvgFileMeta(
  name: string,
  mimeType: string,
  size: number,
): Result<true, 'invalid_type' | 'empty' | 'too_large'> {
  const lowerName = name.trim().toLowerCase();
  const lowerType = mimeType.trim().toLowerCase();
  const looksLikeSvg =
    lowerType === 'image/svg+xml' ||
    ((lowerType === '' || lowerType === 'text/xml' || lowerType === 'application/xml') &&
      lowerName.endsWith('.svg'));

  if (!looksLikeSvg) {
    return { ok: false, error: 'invalid_type' };
  }
  if (!Number.isFinite(size) || size <= 0) {
    return { ok: false, error: 'empty' };
  }
  if (size > MAX_SVG_BYTES) {
    return { ok: false, error: 'too_large' };
  }
  return { ok: true, value: true };
}

export function parseAndSanitizeSvg(
  raw: string,
): Result<ParsedSvgInfo, 'empty' | 'too_large' | 'missing_svg_root' | 'invalid_markup'> {
  if (!raw || !raw.trim()) {
    return { ok: false, error: 'empty' };
  }
  const byteSize = utf8ByteLength(raw);
  if (byteSize > MAX_SVG_BYTES) {
    return { ok: false, error: 'too_large' };
  }

  const sanitize = sanitizeSvgMarkup(raw);
  const root = extractRootSvgTag(sanitize.sanitizedSvg);
  if (!root) {
    return { ok: false, error: 'missing_svg_root' };
  }
  if (!root.selfClosing && !/<\/svg\s*>/i.test(sanitize.sanitizedSvg.slice(root.end))) {
    return { ok: false, error: 'invalid_markup' };
  }

  const sourceWidthRaw = getTagAttr(root.tag, 'width');
  const sourceHeightRaw = getTagAttr(root.tag, 'height');
  const viewBox = parseViewBox(getTagAttr(root.tag, 'viewBox'));
  const explicitW = parseLengthToPx(sourceWidthRaw);
  const explicitH = parseLengthToPx(sourceHeightRaw);

  const hasExplicitWidth = explicitW !== null;
  const hasExplicitHeight = explicitH !== null;

  let width: number;
  let height: number;
  let dimensionSource: SvgDimensionSource;

  if (explicitW !== null && explicitH !== null) {
    width = explicitW;
    height = explicitH;
    dimensionSource = 'explicit';
  } else if (explicitW !== null && viewBox !== null) {
    width = explicitW;
    height = (explicitW * viewBox.height) / viewBox.width;
    dimensionSource = 'mixed';
  } else if (explicitH !== null && viewBox !== null) {
    height = explicitH;
    width = (explicitH * viewBox.width) / viewBox.height;
    dimensionSource = 'mixed';
  } else if (viewBox !== null) {
    width = viewBox.width;
    height = viewBox.height;
    dimensionSource = 'viewBox';
  } else if (explicitW !== null) {
    width = explicitW;
    height = explicitW;
    dimensionSource = 'missing';
  } else if (explicitH !== null) {
    width = explicitH;
    height = explicitH;
    dimensionSource = 'missing';
  } else {
    width = FALLBACK_SVG_WIDTH;
    height = FALLBACK_SVG_HEIGHT;
    dimensionSource = 'missing';
  }

  const roundedW = Math.max(MIN_DIMENSION, Math.round(width * 100) / 100);
  const roundedH = Math.max(MIN_DIMENSION, Math.round(height * 100) / 100);

  let updatedRoot = root.tag;
  if (!getTagAttr(updatedRoot, 'xmlns')) {
    updatedRoot = setTagAttr(updatedRoot, 'xmlns', 'http://www.w3.org/2000/svg');
  }
  updatedRoot = setTagAttr(updatedRoot, 'width', String(roundedW));
  updatedRoot = setTagAttr(updatedRoot, 'height', String(roundedH));

  const normalizedSvg =
    sanitize.sanitizedSvg.slice(0, root.start) +
    updatedRoot +
    sanitize.sanitizedSvg.slice(root.end);

  return {
    ok: true,
    value: {
      width: roundedW,
      height: roundedH,
      hasExplicitWidth,
      hasExplicitHeight,
      viewBox,
      dimensionSource,
      aspectRatio: roundedW / roundedH,
      sourceWidthRaw,
      sourceHeightRaw,
      normalizedSvg,
      byteSize,
      sanitize,
    },
  };
}

export function normalizeHexColor(raw: string, fallback = '#FFFFFF'): string {
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}

export function resolveBackgroundColor(
  format: ExportFormat,
  mode: BackgroundMode,
  color: string,
): string | null {
  if (format === 'jpeg') {
    return mode === 'solid' ? normalizeHexColor(color, '#FFFFFF') : '#FFFFFF';
  }
  return mode === 'solid' ? normalizeHexColor(color, '#FFFFFF') : null;
}

export function getLockedDimension(
  changed: 'width' | 'height',
  value: number,
  sourceWidth: number,
  sourceHeight: number,
): { width: number; height: number } {
  const safeValue = Math.max(MIN_DIMENSION, Math.min(MAX_CANVAS_SIDE, Math.round(value || 1)));
  if (sourceWidth <= 0 || sourceHeight <= 0 || !Number.isFinite(sourceWidth) || !Number.isFinite(sourceHeight)) {
    return { width: safeValue, height: safeValue };
  }
  const ratio = sourceWidth / sourceHeight;
  if (changed === 'width') {
    return {
      width: safeValue,
      height: Math.max(MIN_DIMENSION, Math.round(safeValue / ratio)),
    };
  }
  return {
    width: Math.max(MIN_DIMENSION, Math.round(safeValue * ratio)),
    height: safeValue,
  };
}

export function calculateExportGeometry(
  input: ExportGeometryInput,
): Result<ExportGeometry, 'invalid_source' | 'invalid_target' | 'padding_exceeds_max'> {
  const maxSide = Math.max(MIN_DIMENSION, Math.round(input.maxSide ?? MAX_CANVAS_SIDE));
  if (
    !Number.isFinite(input.sourceWidth) ||
    !Number.isFinite(input.sourceHeight) ||
    input.sourceWidth <= 0 ||
    input.sourceHeight <= 0
  ) {
    return { ok: false, error: 'invalid_source' };
  }

  const padding = Math.max(MIN_PADDING, Math.min(MAX_PADDING, Math.round(input.padding || 0)));
  if (padding * 2 >= maxSide) {
    return { ok: false, error: 'padding_exceeds_max' };
  }

  let rawW: number;
  let rawH: number;
  if (input.scaleMode === 'preset') {
    if (!Number.isFinite(input.scalePreset) || input.scalePreset <= 0) {
      return { ok: false, error: 'invalid_target' };
    }
    rawW = input.sourceWidth * input.scalePreset;
    rawH = input.sourceHeight * input.scalePreset;
  } else {
    if (
      !Number.isFinite(input.targetWidth) ||
      !Number.isFinite(input.targetHeight) ||
      input.targetWidth <= 0 ||
      input.targetHeight <= 0
    ) {
      return { ok: false, error: 'invalid_target' };
    }
    rawW = input.targetWidth;
    rawH = input.targetHeight;
  }

  const maxContent = maxSide - padding * 2;
  let factor = 1;
  let wasClamped = false;
  if (rawW > maxContent || rawH > maxContent) {
    factor = Math.min(maxContent / rawW, maxContent / rawH);
    wasClamped = true;
  }

  const contentWidth = Math.max(MIN_DIMENSION, Math.min(maxContent, Math.round(rawW * factor)));
  const contentHeight = Math.max(MIN_DIMENSION, Math.min(maxContent, Math.round(rawH * factor)));
  const canvasWidth = contentWidth + padding * 2;
  const canvasHeight = contentHeight + padding * 2;

  return {
    ok: true,
    value: {
      contentWidth,
      contentHeight,
      padding,
      canvasWidth,
      canvasHeight,
      drawX: padding,
      drawY: padding,
      drawWidth: contentWidth,
      drawHeight: contentHeight,
      effectiveScaleX: contentWidth / input.sourceWidth,
      effectiveScaleY: contentHeight / input.sourceHeight,
      wasClamped,
    },
  };
}

export function getCanvasMimeType(format: ExportFormat): 'image/png' | 'image/jpeg' | 'image/webp' {
  if (format === 'jpeg') return 'image/jpeg';
  if (format === 'webp') return 'image/webp';
  return 'image/png';
}

export function getFormatExtension(format: ExportFormat): 'png' | 'jpg' | 'webp' {
  if (format === 'jpeg') return 'jpg';
  if (format === 'webp') return 'webp';
  return 'png';
}

export function getFormatBadge(format: ExportFormat): 'PNG' | 'JPEG' | 'WebP' {
  if (format === 'jpeg') return 'JPEG';
  if (format === 'webp') return 'WebP';
  return 'PNG';
}

export function buildExportFilename(
  sourceName: string,
  width: number,
  height: number,
  format: ExportFormat,
): string {
  const withoutExt = sourceName.trim().replace(/\.svg$/i, '');
  const slug = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const base = slug || 'vector-export';
  const ext = getFormatExtension(format);
  return `${base}-${Math.round(width)}x${Math.round(height)}.${ext}`;
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDimensions(width: number, height: number): string {
  const w = Number.isInteger(width) ? String(width) : width.toFixed(1).replace(/\.0$/, '');
  const h = Number.isInteger(height) ? String(height) : height.toFixed(1).replace(/\.0$/, '');
  return `${w} × ${h} px`;
}

export function formatScaleFactor(scaleX: number, scaleY: number): string {
  const fx = scaleX.toFixed(2).replace(/\.?0+$/, '');
  const fy = scaleY.toFixed(2).replace(/\.?0+$/, '');
  if (Math.abs(scaleX - scaleY) < 0.01) {
    return `${fx}×`;
  }
  return `${fx}× / ${fy}×`;
}
