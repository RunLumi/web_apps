/**
 * Pure TypeScript core for destructive PDF redaction:
 * - Sensitive pattern detection (email, phone, SSN/tax ID, Luhn-verified cards,
 *   mod-97 IBAN, API keys/Bearer tokens, IPv4, dates of birth, custom search/regex)
 * - Line-aware bounding box mapping in normalized top-left (0..1) coordinates
 * - Destructive RGBA pixel burn-in & post-burn verification
 * - Immutable undo/redo history stack
 * - Non-leaking redaction audit report (JSON / CSV / Markdown)
 *
 * Zero React, DOM, fetch, storage, pdf-lib, or pdfjs imports.
 */

export const MAX_PDF_BYTES = 30 * 1024 * 1024;
export const MAX_REDACTION_PAGES = 50;
export const MIN_BOX_SIZE = 0.004;
export const MAX_HISTORY = 60;
export const MAX_CUSTOM_PATTERN_LEN = 200;

export const DPI_OPTIONS = [144, 200, 240] as const;
export type DpiOption = (typeof DPI_OPTIONS)[number];
export const DEFAULT_DPI: DpiOption = 200;

export const REDACTION_CATEGORIES = [
  'email',
  'phone',
  'ssn',
  'card',
  'iban',
  'token',
  'ipv4',
  'dob',
  'custom',
  'manual',
] as const;
export type RedactionCategory = (typeof REDACTION_CATEGORIES)[number];

export type AutoRedactionCategory = Exclude<RedactionCategory, 'manual'>;

export const REDACTION_STYLE_IDS = ['black', 'white', 'slate', 'labeled'] as const;
export type RedactionStyleId = (typeof REDACTION_STYLE_IDS)[number];
export const DEFAULT_STYLE_ID: RedactionStyleId = 'black';

export type RedactionStylePreset = {
  id: RedactionStyleId;
  hex: string;
  rgba: readonly [number, number, number, number];
  borderHex: string;
  drawLabel: boolean;
  labelHex: string;
};

export const REDACTION_STYLE_PRESETS: Record<RedactionStyleId, RedactionStylePreset> = {
  black: {
    id: 'black',
    hex: '#000000',
    rgba: [0, 0, 0, 255],
    borderHex: '#ef4444',
    drawLabel: false,
    labelHex: '#ffffff',
  },
  white: {
    id: 'white',
    hex: '#ffffff',
    rgba: [255, 255, 255, 255],
    borderHex: '#64748b',
    drawLabel: false,
    labelHex: '#0f172a',
  },
  slate: {
    id: 'slate',
    hex: '#1e293b',
    rgba: [30, 41, 59, 255],
    borderHex: '#f59e0b',
    drawLabel: false,
    labelHex: '#f8fafc',
  },
  labeled: {
    id: 'labeled',
    hex: '#09090b',
    rgba: [9, 9, 11, 255],
    borderHex: '#dc2626',
    drawLabel: true,
    labelHex: '#f8fafc',
  },
};

export type NormalizedPoint = {
  x: number;
  y: number;
};

export type NormalizedRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type RedactionBox = NormalizedRect & {
  id: string;
  pageNumber: number;
  category: RedactionCategory;
  style: RedactionStyleId;
  enabled: boolean;
  source: 'auto' | 'manual';
};

export type ExtractedTextRun = {
  text: string;
  pageNumber: number;
  /** Normalized top-left coordinates in [0, 1]. */
  x: number;
  y: number;
  width: number;
  height: number;
};

export type SensitiveDetectionOptions = {
  email: boolean;
  phone: boolean;
  ssn: boolean;
  card: boolean;
  iban: boolean;
  token: boolean;
  ipv4: boolean;
  dob: boolean;
  customQuery: string;
  customIsRegex: boolean;
  customCaseSensitive: boolean;
};

export const DEFAULT_DETECTION_OPTIONS: SensitiveDetectionOptions = {
  email: true,
  phone: true,
  ssn: true,
  card: true,
  iban: true,
  token: true,
  ipv4: false,
  dob: false,
  customQuery: '',
  customIsRegex: false,
  customCaseSensitive: false,
};

export type SensitiveMatch = {
  id: string;
  pageNumber: number;
  category: AutoRedactionCategory;
  rect: NormalizedRect;
  /** Character length only — never exposes matched secret text. */
  length: number;
};

export type DetectionResult = {
  matches: SensitiveMatch[];
  countsByCategory: Record<RedactionCategory, number>;
  regexError: 'tooLong' | 'invalidRegex' | null;
};

export type HistoryState<T> = {
  past: T[];
  present: T;
  future: T[];
};

export type BurnInResult = {
  pixels: Uint8ClampedArray;
  pixelsErased: number;
  boxesApplied: number;
};

export type AuditEntry = {
  pageNumber: number;
  category: RedactionCategory;
  style: RedactionStyleId;
  source: 'auto' | 'manual';
  x: number;
  y: number;
  width: number;
  height: number;
};

export type AuditReport = {
  version: 1;
  mode: 'rasterized-burn-in';
  metadataStripped: true;
  textLayerRemoved: true;
  sourceFile: string;
  totalPages: number;
  redactedPages: number;
  totalBoxes: number;
  enabledBoxes: number;
  disabledBoxes: number;
  dpi: DpiOption;
  countsByCategory: Record<RedactionCategory, number>;
  entries: AuditEntry[];
};

export type AuditMetaInput = {
  sourceFile: string;
  totalPages: number;
  dpi: DpiOption;
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export function emptyCategoryCounts(): Record<RedactionCategory, number> {
  return {
    email: 0,
    phone: 0,
    ssn: 0,
    card: 0,
    iban: 0,
    token: 0,
    ipv4: 0,
    dob: 0,
    custom: 0,
    manual: 0,
  };
}

export function normalizeRect(rect: NormalizedRect, minSize = MIN_BOX_SIZE): NormalizedRect | null {
  const rawX1 = clamp(rect.x, 0, 1);
  const rawY1 = clamp(rect.y, 0, 1);
  const rawX2 = clamp(rect.x + rect.width, 0, 1);
  const rawY2 = clamp(rect.y + rect.height, 0, 1);
  const x = Math.min(rawX1, rawX2);
  const y = Math.min(rawY1, rawY2);
  const width = Math.abs(rawX2 - rawX1);
  const height = Math.abs(rawY2 - rawY1);
  if (width < minSize || height < minSize) return null;
  return {
    x: round4(x),
    y: round4(y),
    width: round4(width),
    height: round4(height),
  };
}

export function createBoxFromPoints(
  start: NormalizedPoint,
  end: NormalizedPoint,
  minSize = MIN_BOX_SIZE,
): NormalizedRect | null {
  const x1 = clamp(start.x, 0, 1);
  const y1 = clamp(start.y, 0, 1);
  const x2 = clamp(end.x, 0, 1);
  const y2 = clamp(end.y, 0, 1);
  return normalizeRect(
    {
      x: Math.min(x1, x2),
      y: Math.min(y1, y2),
      width: Math.abs(x2 - x1),
      height: Math.abs(y2 - y1),
    },
    minSize,
  );
}

export function expandRect(rect: NormalizedRect, padX: number, padY: number): NormalizedRect {
  const x = clamp(rect.x - padX, 0, 1);
  const y = clamp(rect.y - padY, 0, 1);
  const x2 = clamp(rect.x + rect.width + padX, 0, 1);
  const y2 = clamp(rect.y + rect.height + padY, 0, 1);
  return {
    x: round4(x),
    y: round4(y),
    width: round4(Math.max(0, x2 - x)),
    height: round4(Math.max(0, y2 - y)),
  };
}

export function rectIntersectionArea(a: NormalizedRect, b: NormalizedRect): number {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  if (x2 <= x1 || y2 <= y1) return 0;
  return (x2 - x1) * (y2 - y1);
}

export function rectOverlapRatio(a: NormalizedRect, b: NormalizedRect): number {
  const inter = rectIntersectionArea(a, b);
  if (inter <= 0) return 0;
  const areaA = a.width * a.height;
  const areaB = b.width * b.height;
  const denom = Math.min(areaA, areaB);
  return denom > 0 ? inter / denom : 0;
}

export function normalizeBoxToPdfRect(
  box: NormalizedRect,
  pageWidthPt: number,
  pageHeightPt: number,
): NormalizedRect {
  const clamped = normalizeRect(box, 0);
  if (!clamped || pageWidthPt <= 0 || pageHeightPt <= 0) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }
  const x = clamped.x * pageWidthPt;
  const width = clamped.width * pageWidthPt;
  const height = clamped.height * pageHeightPt;
  const y = pageHeightPt - (clamped.y + clamped.height) * pageHeightPt;
  return {
    x: round4(x),
    y: round4(y),
    width: round4(width),
    height: round4(height),
  };
}

/**
 * Validates a payment card candidate using the Luhn mod-10 checksum.
 * Strips spaces and hyphens; requires 13-19 digits and rejects all-identical digits.
 */
export function passesLuhn(raw: string): boolean {
  const digits = raw.replace(/[\s-]/g, '');
  if (!/^\d{13,19}$/.test(digits)) return false;
  if (/^(\d)\1+$/.test(digits)) return false;

  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = digits.charCodeAt(i) - 48;
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

/**
 * Validates an IBAN using ISO 13616 mod-97 arithmetic without big integers.
 */
export function isValidIbanMod97(raw: string): boolean {
  const cleaned = raw.replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(cleaned)) return false;

  const rearranged = cleaned.slice(4) + cleaned.slice(0, 4);
  let remainder = 0;
  for (let i = 0; i < rearranged.length; i += 1) {
    const code = rearranged.charCodeAt(i);
    if (code >= 48 && code <= 57) {
      remainder = (remainder * 10 + (code - 48)) % 97;
    } else if (code >= 65 && code <= 90) {
      const value = code - 55; // A=10..Z=35
      remainder = (remainder * 10 + Math.floor(value / 10)) % 97;
      remainder = (remainder * 10 + (value % 10)) % 97;
    } else {
      return false;
    }
  }
  return remainder === 1;
}

export function isValidIpv4(raw: string): boolean {
  const parts = raw.split('.');
  if (parts.length !== 4) return false;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return false;
    if (part.length > 1 && part.startsWith('0')) return false;
    const n = Number(part);
    if (n < 0 || n > 255) return false;
  }
  return true;
}

export function isValidDateCandidate(raw: string): boolean {
  const trimmed = raw.trim();
  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(trimmed);
  if (iso) {
    const year = Number(iso[1]);
    const month = Number(iso[2]);
    const day = Number(iso[3]);
    return year >= 1900 && year <= 2099 && month >= 1 && month <= 12 && day >= 1 && day <= 31;
  }
  const dmy = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(trimmed);
  if (dmy) {
    const a = Number(dmy[1]);
    const b = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (year < 1900 || year > 2099) return false;
    return (a >= 1 && a <= 31 && b >= 1 && b <= 12) || (a >= 1 && a <= 12 && b >= 1 && b <= 31);
  }
  return false;
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function compileCustomPattern(
  query: string,
  isRegex: boolean,
  caseSensitive: boolean,
): { regex: RegExp | null; error: 'tooLong' | 'invalidRegex' | null } {
  const trimmed = query.trim();
  if (!trimmed) return { regex: null, error: null };
  if (trimmed.length > MAX_CUSTOM_PATTERN_LEN) {
    return { regex: null, error: 'tooLong' };
  }
  const flags = caseSensitive ? 'g' : 'gi';
  try {
    const source = isRegex ? trimmed : escapeRegExp(trimmed);
    const regex = new RegExp(source, flags);
    return { regex, error: null };
  } catch {
    return { regex: null, error: 'invalidRegex' };
  }
}

type BuiltinRule = {
  category: Exclude<AutoRedactionCategory, 'custom'>;
  pattern: RegExp;
  validate?: (matched: string) => boolean;
};

const BUILTIN_RULES: readonly BuiltinRule[] = [
  {
    category: 'email',
    pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
  },
  {
    category: 'token',
    pattern:
      /\b(?:sk-(?:demo|live|test|proj)?-?[A-Za-z0-9_-]{8,}|pk_(?:live|test)_[A-Za-z0-9]{10,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})\b|Bearer\s+[A-Za-z0-9._-]{12,}/g,
  },
  {
    category: 'iban',
    pattern: /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,7}(?:\s?[A-Z0-9]{1,4})?\b/g,
    validate: isValidIbanMod97,
  },
  {
    category: 'card',
    pattern: /(?<!\d)(?:\d[ -]?){13,18}\d(?!\d)/g,
    validate: passesLuhn,
  },
  {
    category: 'ssn',
    pattern: /(?<!\d)(?:\d{3}-\d{2}-\d{4}|\d{3}\s\d{2}\s\d{4})(?!\d)/g,
  },
  {
    category: 'phone',
    pattern:
      /(?<!\d)(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\d{3}[\s.-])\d{3,4}[\s.-]\d{4}(?!\d)/g,
  },
  {
    category: 'ipv4',
    pattern: /(?<!\d)(?:\d{1,3}\.){3}\d{1,3}(?!\d)/g,
    validate: isValidIpv4,
  },
  {
    category: 'dob',
    pattern:
      /(?<!\d)(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4})(?!\d)/g,
    validate: isValidDateCandidate,
  },
];

type SpanMapItem = {
  start: number;
  end: number;
  run: ExtractedTextRun;
};

type GroupedLine = {
  pageNumber: number;
  text: string;
  spans: SpanMapItem[];
};

/**
 * Groups nearby text runs on the same page & baseline into continuous lines so
 * patterns split across multiple PDF text operators (e.g., emails or cards)
 * still match cleanly and map accurately back to normalized rectangles.
 */
function groupRunsIntoLines(runs: readonly ExtractedTextRun[]): GroupedLine[] {
  const byPage = new Map<number, ExtractedTextRun[]>();
  for (const run of runs) {
    if (!run.text || !run.text.trim()) continue;
    const list = byPage.get(run.pageNumber) ?? [];
    list.push(run);
    byPage.set(run.pageNumber, list);
  }

  const lines: GroupedLine[] = [];

  for (const [pageNumber, pageRuns] of byPage.entries()) {
    const sorted = [...pageRuns].sort((a, b) => {
      const midA = a.y + a.height / 2;
      const midB = b.y + b.height / 2;
      const tol = Math.max(a.height, b.height, 0.008) * 0.55;
      if (Math.abs(midA - midB) <= tol) {
        return a.x - b.x;
      }
      return midA - midB;
    });

    const rowBuckets: ExtractedTextRun[][] = [];
    for (const run of sorted) {
      const mid = run.y + run.height / 2;
      const lastBucket = rowBuckets[rowBuckets.length - 1];
      if (!lastBucket) {
        rowBuckets.push([run]);
        continue;
      }
      const ref = lastBucket[0];
      const refMid = ref.y + ref.height / 2;
      const tol = Math.max(ref.height, run.height, 0.008) * 0.55;
      if (Math.abs(mid - refMid) <= tol) {
        lastBucket.push(run);
      } else {
        rowBuckets.push([run]);
      }
    }

    for (const bucket of rowBuckets) {
      bucket.sort((a, b) => a.x - b.x);
      let text = '';
      const spans: SpanMapItem[] = [];

      for (let i = 0; i < bucket.length; i += 1) {
        const run = bucket[i];
        if (i > 0) {
          const prev = bucket[i - 1];
          const gap = run.x - (prev.x + prev.width);
          const spaceThresh = Math.max(0.0018, Math.min(prev.height, run.height) * 0.22);
          if (gap > spaceThresh && !text.endsWith(' ') && !run.text.startsWith(' ')) {
            text += ' ';
          }
        }
        const start = text.length;
        text += run.text;
        const end = text.length;
        spans.push({ start, end, run });
      }

      if (text.trim().length > 0) {
        lines.push({ pageNumber, text, spans });
      }
    }
  }

  return lines;
}

function mapCharRangeToRect(spans: readonly SpanMapItem[], start: number, end: number): NormalizedRect | null {
  const xs1: number[] = [];
  const ys1: number[] = [];
  const xs2: number[] = [];
  const ys2: number[] = [];

  for (const span of spans) {
    if (span.end <= start || span.start >= end) continue;
    const len = Math.max(1, span.end - span.start);
    const localStart = Math.max(0, start - span.start);
    const localEnd = Math.min(len, end - span.start);
    const xStart = span.run.x + (localStart / len) * span.run.width;
    const xEnd = span.run.x + (localEnd / len) * span.run.width;
    xs1.push(xStart);
    xs2.push(xEnd);
    ys1.push(span.run.y);
    ys2.push(span.run.y + span.run.height);
  }

  if (xs1.length === 0) return null;
  const minX = xs1.reduce((acc, v) => Math.min(acc, v), xs1[0]);
  const minY = ys1.reduce((acc, v) => Math.min(acc, v), ys1[0]);
  const maxX = xs2.reduce((acc, v) => Math.max(acc, v), xs2[0]);
  const maxY = ys2.reduce((acc, v) => Math.max(acc, v), ys2[0]);

  return normalizeRect(
    {
      x: minX,
      y: minY,
      width: Math.max(MIN_BOX_SIZE, maxX - minX),
      height: Math.max(MIN_BOX_SIZE, maxY - minY),
    },
    MIN_BOX_SIZE,
  );
}

/**
 * Scans extracted PDF text runs for sensitive entities and returns normalized
 * redaction rectangles without retaining original secret strings.
 */
export function findSensitiveMatches(
  runs: readonly ExtractedTextRun[],
  options: SensitiveDetectionOptions,
  padX = 0.004,
  padY = 0.003,
): DetectionResult {
  const counts = emptyCategoryCounts();
  const matches: SensitiveMatch[] = [];
  const lines = groupRunsIntoLines(runs);

  const customCompiled = compileCustomPattern(
    options.customQuery,
    options.customIsRegex,
    options.customCaseSensitive,
  );

  let matchCounter = 0;
  const pushMatch = (
    pageNumber: number,
    category: AutoRedactionCategory,
    rawRect: NormalizedRect | null,
    length: number,
  ) => {
    if (!rawRect) return;
    const padded = expandRect(rawRect, padX, padY);
    const finalRect = normalizeRect(padded, MIN_BOX_SIZE);
    if (!finalRect) return;

    // Avoid duplicate identical category detections covering the exact same span.
    const dup = matches.some(
      (m) =>
        m.pageNumber === pageNumber &&
        m.category === category &&
        rectOverlapRatio(m.rect, finalRect) > 0.85,
    );
    if (dup) return;

    matchCounter += 1;
    counts[category] += 1;
    matches.push({
      id: `auto-${pageNumber}-${category}-${matchCounter}`,
      pageNumber,
      category,
      rect: finalRect,
      length,
    });
  };

  for (const line of lines) {
    for (const rule of BUILTIN_RULES) {
      if (!options[rule.category]) continue;
      const re = new RegExp(rule.pattern.source, rule.pattern.flags);
      let found = re.exec(line.text);
      let guard = 0;
      while (found && guard < 500) {
        guard += 1;
        const candidate = found[0];
        if (!candidate) {
          re.lastIndex += 1;
          found = re.exec(line.text);
          continue;
        }
        const ok = rule.validate ? rule.validate(candidate) : true;
        if (ok) {
          const mapped = mapCharRangeToRect(line.spans, found.index, found.index + candidate.length);
          pushMatch(line.pageNumber, rule.category, mapped, candidate.length);
        }
        found = re.exec(line.text);
      }
    }

    if (customCompiled.regex) {
      const re = new RegExp(customCompiled.regex.source, customCompiled.regex.flags);
      let found = re.exec(line.text);
      let guard = 0;
      while (found && guard < 500) {
        guard += 1;
        const candidate = found[0];
        if (!candidate) {
          re.lastIndex += 1;
          found = re.exec(line.text);
          continue;
        }
        const mapped = mapCharRangeToRect(line.spans, found.index, found.index + candidate.length);
        pushMatch(line.pageNumber, 'custom', mapped, candidate.length);
        found = re.exec(line.text);
      }
    }
  }

  return {
    matches,
    countsByCategory: counts,
    regexError: customCompiled.error,
  };
}

export function mergeMatchesIntoBoxes(
  existing: readonly RedactionBox[],
  matches: readonly SensitiveMatch[],
  style: RedactionStyleId,
): { boxes: RedactionBox[]; addedCount: number } {
  const next = [...existing];
  let addedCount = 0;

  for (const match of matches) {
    const overlapsExisting = next.some(
      (b) => b.pageNumber === match.pageNumber && rectOverlapRatio(b, match.rect) > 0.78,
    );
    if (overlapsExisting) continue;
    next.push({
      id: `${match.id}-${next.length + 1}`,
      pageNumber: match.pageNumber,
      category: match.category,
      style,
      enabled: true,
      source: 'auto',
      x: match.rect.x,
      y: match.rect.y,
      width: match.rect.width,
      height: match.rect.height,
    });
    addedCount += 1;
  }

  return { boxes: next, addedCount };
}

/**
 * Destructively overwrites RGBA pixels inside every enabled normalized redaction
 * box on a page buffer, guaranteeing 100% irreversible erasure at the pixel level.
 * Returns a fresh copied buffer so callers can safely compare before/after state.
 */
export function applyRedactionBoxesToRgba(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  boxes: readonly RedactionBox[],
  presets: Record<RedactionStyleId, RedactionStylePreset> = REDACTION_STYLE_PRESETS,
): BurnInResult {
  const pixels = new Uint8ClampedArray(source);
  if (width <= 0 || height <= 0 || pixels.length < width * height * 4) {
    return { pixels, pixelsErased: 0, boxesApplied: 0 };
  }

  let pixelsErased = 0;
  let boxesApplied = 0;

  for (const box of boxes) {
    if (!box.enabled) continue;
    const norm = normalizeRect(box, 0);
    if (!norm || norm.width <= 0 || norm.height <= 0) continue;

    const x0 = Math.max(0, Math.min(width, Math.floor(norm.x * width + 1e-9)));
    const y0 = Math.max(0, Math.min(height, Math.floor(norm.y * height + 1e-9)));
    const x1 = Math.max(0, Math.min(width, Math.ceil((norm.x + norm.width) * width - 1e-9)));
    const y1 = Math.max(0, Math.min(height, Math.ceil((norm.y + norm.height) * height - 1e-9)));
    if (x1 <= x0 || y1 <= y0) continue;

    const preset = presets[box.style] ?? REDACTION_STYLE_PRESETS.black;
    const [r, g, b, a] = preset.rgba;

    for (let py = y0; py < y1; py += 1) {
      let idx = (py * width + x0) * 4;
      for (let px = x0; px < x1; px += 1) {
        pixels[idx] = r;
        pixels[idx + 1] = g;
        pixels[idx + 2] = b;
        pixels[idx + 3] = a;
        idx += 4;
        pixelsErased += 1;
      }
    }
    boxesApplied += 1;
  }

  return { pixels, pixelsErased, boxesApplied };
}

/**
 * Verifies every single pixel inside a normalized box exactly equals expectedRgba.
 */
export function verifyRegionFullyErased(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  box: NormalizedRect,
  expectedRgba: readonly [number, number, number, number],
): boolean {
  const norm = normalizeRect(box, 0);
  if (!norm || width <= 0 || height <= 0) return false;

  const x0 = Math.max(0, Math.min(width, Math.floor(norm.x * width + 1e-9)));
  const y0 = Math.max(0, Math.min(height, Math.floor(norm.y * height + 1e-9)));
  const x1 = Math.max(0, Math.min(width, Math.ceil((norm.x + norm.width) * width - 1e-9)));
  const y1 = Math.max(0, Math.min(height, Math.ceil((norm.y + norm.height) * height - 1e-9)));
  if (x1 <= x0 || y1 <= y0) return false;

  for (let py = y0; py < y1; py += 1) {
    let idx = (py * width + x0) * 4;
    for (let px = x0; px < x1; px += 1) {
      if (
        pixels[idx] !== expectedRgba[0] ||
        pixels[idx + 1] !== expectedRgba[1] ||
        pixels[idx + 2] !== expectedRgba[2] ||
        pixels[idx + 3] !== expectedRgba[3]
      ) {
        return false;
      }
      idx += 4;
    }
  }
  return true;
}

/* -------------------------------------------------------------------------- */
/* Undo / Redo History                                                        */
/* -------------------------------------------------------------------------- */

export function createHistory<T>(initial: T): HistoryState<T> {
  return {
    past: [],
    present: initial,
    future: [],
  };
}

export function pushHistory<T>(
  history: HistoryState<T>,
  next: T,
  maxSteps = MAX_HISTORY,
): HistoryState<T> {
  const past = [...history.past, history.present];
  const trimmed = past.length > maxSteps ? past.slice(past.length - maxSteps) : past;
  return {
    past: trimmed,
    present: next,
    future: [],
  };
}

export function undoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

export function redoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  return {
    past: [...history.past, history.present],
    present: next,
    future: history.future.slice(1),
  };
}

export function canUndo<T>(history: HistoryState<T>): boolean {
  return history.past.length > 0;
}

export function canRedo<T>(history: HistoryState<T>): boolean {
  return history.future.length > 0;
}

/* -------------------------------------------------------------------------- */
/* Non-leaking Audit Report                                                   */
/* -------------------------------------------------------------------------- */

export function sanitizeReportBasename(filename: string): string {
  const withoutExt = filename.replace(/\.[^.]+$/, '').trim();
  const cleaned = withoutExt
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || 'document';
}

export function buildAuditReport(
  meta: AuditMetaInput,
  boxes: readonly RedactionBox[],
): AuditReport {
  const countsByCategory = emptyCategoryCounts();
  const redactedPageSet = new Set<number>();
  const entries: AuditEntry[] = [];
  let enabledBoxes = 0;
  let disabledBoxes = 0;

  const sorted = [...boxes].sort((a, b) => {
    if (a.pageNumber !== b.pageNumber) return a.pageNumber - b.pageNumber;
    if (a.y !== b.y) return a.y - b.y;
    return a.x - b.x;
  });

  for (const box of sorted) {
    if (box.enabled) {
      enabledBoxes += 1;
      countsByCategory[box.category] += 1;
      redactedPageSet.add(box.pageNumber);
      entries.push({
        pageNumber: box.pageNumber,
        category: box.category,
        style: box.style,
        source: box.source,
        x: round4(box.x),
        y: round4(box.y),
        width: round4(box.width),
        height: round4(box.height),
      });
    } else {
      disabledBoxes += 1;
    }
  }

  return {
    version: 1,
    mode: 'rasterized-burn-in',
    metadataStripped: true,
    textLayerRemoved: true,
    sourceFile: meta.sourceFile,
    totalPages: Math.max(0, meta.totalPages),
    redactedPages: redactedPageSet.size,
    totalBoxes: sorted.length,
    enabledBoxes,
    disabledBoxes,
    dpi: meta.dpi,
    countsByCategory,
    entries,
  };
}

export function formatAuditJson(report: AuditReport): string {
  return JSON.stringify(report, null, 2);
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatAuditCsv(report: AuditReport): string {
  const header = ['page', 'category', 'style', 'source', 'x', 'y', 'width', 'height'];
  const lines = [header.join(',')];
  for (const entry of report.entries) {
    lines.push(
      [
        entry.pageNumber,
        entry.category,
        entry.style,
        entry.source,
        entry.x.toFixed(4),
        entry.y.toFixed(4),
        entry.width.toFixed(4),
        entry.height.toFixed(4),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }
  return lines.join('\n');
}

export function formatAuditMarkdown(report: AuditReport): string {
  const lines: string[] = [
    '# PDF Redaction Audit Report',
    '',
    `- **Source file:** ${report.sourceFile}`,
    `- **Mode:** ${report.mode}`,
    `- **Metadata stripped:** ${report.metadataStripped ? 'Yes' : 'No'}`,
    `- **Text layer removed:** ${report.textLayerRemoved ? 'Yes' : 'No'}`,
    `- **Output DPI:** ${report.dpi}`,
    `- **Pages redacted:** ${report.redactedPages} / ${report.totalPages}`,
    `- **Applied redaction boxes:** ${report.enabledBoxes} (disabled: ${report.disabledBoxes})`,
    '',
    '## Summary by Category',
    '',
    '| Category | Count |',
    '| --- | ---: |',
  ];

  for (const cat of REDACTION_CATEGORIES) {
    const count = report.countsByCategory[cat];
    if (count > 0) {
      lines.push(`| ${cat} | ${count} |`);
    }
  }

  lines.push(
    '',
    '## Redacted Regions (Coordinates Only — No Original Text Retained)',
    '',
    '| Page | Category | Style | Source | X | Y | Width | Height |',
    '| ---: | --- | --- | --- | ---: | ---: | ---: | ---: |',
  );

  for (const entry of report.entries) {
    lines.push(
      `| ${entry.pageNumber} | ${entry.category} | ${entry.style} | ${entry.source} | ${entry.x.toFixed(4)} | ${entry.y.toFixed(4)} | ${entry.width.toFixed(4)} | ${entry.height.toFixed(4)} |`,
    );
  }

  return lines.join('\n');
}
