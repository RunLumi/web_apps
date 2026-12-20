export const MIN_ENTRIES = 2;
export const MAX_ENTRIES = 50;
export const MIN_WEIGHT = 0.1;
export const MAX_WEIGHT = 1000;
export const MAX_LABEL_LENGTH = 60;
export const MAX_HASH_LENGTH = 4096;
export const HASH_PREFIX = 'wheel=';
export const DEFAULT_FULL_ROTATIONS = 6;
export const MIN_FULL_ROTATIONS = 4;
export const MAX_FULL_ROTATIONS = 9;
export const WHEEL_VIEWBOX_SIZE = 400;
export const WHEEL_CENTER = 200;
export const WHEEL_RADIUS = 178;

export const PRESET_IDS = ['food', 'movie', 'icebreaker', 'yesno', 'break'] as const;
export type PresetId = (typeof PRESET_IDS)[number];

/**
 * Harmonized, high-saturation accessible palette chosen to keep adjacent
 * slices distinct across common forms of color vision deficiency.
 */
export const WHEEL_PALETTE: readonly string[] = [
  '#2563eb',
  '#f59e0b',
  '#0d9488',
  '#e11d48',
  '#7c3aed',
  '#16a34a',
  '#ea580c',
  '#0284c7',
  '#db2777',
  '#65a30d',
  '#4f46e5',
  '#ca8a04',
];

export type WheelEntry = {
  id: string;
  label: string;
  weight: number;
};

export type ParseErrorCode =
  | 'empty'
  | 'tooFew'
  | 'tooMany'
  | 'invalidWeight'
  | 'labelTooLong';

export type ParseEntriesResult =
  | {
      ok: true;
      entries: WheelEntry[];
      totalWeight: number;
    }
  | {
      ok: false;
      error: ParseErrorCode;
      line?: number;
      value?: string;
    };

export type WheelSlice = {
  index: number;
  id: string;
  label: string;
  weight: number;
  probability: number;
  startAngle: number;
  endAngle: number;
  sweepAngle: number;
  midAngle: number;
  color: string;
  textColor: '#0f172a' | '#ffffff';
  path: string;
  displayLabel: string;
};

export type SpinPlan = {
  winnerIndex: number;
  winner: WheelSlice;
  startRotation: number;
  targetAngle: number;
  finalRotation: number;
  deltaRotation: number;
  fullRotations: number;
};

export type WheelShareState = {
  v: 1;
  entries: string[];
  removeAfterSpin: boolean;
};

export type SpinOptions = {
  fullRotations?: number;
};

const NUMERIC_WEIGHT_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;
const BASE64URL_RE = /^[A-Za-z0-9\-_]+$/;

export function normalizeAngle(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

export function easeOutCubic(t: number): number {
  const clamped = Math.min(Math.max(t, 0), 1);
  return 1 - Math.pow(1 - clamped, 3);
}

/**
 * Computes WCAG relative luminance of a #RRGGBB color and returns the higher
 * contrast foreground (#0f172a or #ffffff).
 */
export function pickTextColor(hex: string): '#0f172a' | '#ffffff' {
  const normalized = hex.startsWith('#') ? hex.slice(1) : hex;
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) {
    return '#ffffff';
  }

  const toLinear = (channelHex: string): number => {
    const srgb = parseInt(channelHex, 16) / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  };

  const r = toLinear(normalized.slice(0, 2));
  const g = toLinear(normalized.slice(2, 4));
  const b = toLinear(normalized.slice(4, 6));
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;

  // Contrast ratios against pure white (L=1) and dark slate #0f172a (L~0.0086).
  const whiteContrast = 1.05 / (luminance + 0.05);
  const darkContrast = (luminance + 0.05) / (0.0086 + 0.05);
  return whiteContrast >= darkContrast ? '#ffffff' : '#0f172a';
}

export function assignPaletteColor(index: number, count: number): string {
  const paletteSize = WHEEL_PALETTE.length;
  let colorIndex = index % paletteSize;
  // Prevent the final slice from matching slice 0 around the circle seam.
  if (count > 1 && index === count - 1 && colorIndex === 0) {
    colorIndex = 2;
  }
  return WHEEL_PALETTE[colorIndex];
}

export function roundWeight(weight: number): number {
  const rounded = Math.round(weight * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatEntryLine(entry: Pick<WheelEntry, 'label' | 'weight'>): string {
  const w = roundWeight(entry.weight);
  return w === 1 ? entry.label : `${entry.label}:${w}`;
}

export function formatEntriesText(entries: readonly Pick<WheelEntry, 'label' | 'weight'>[]): string {
  return entries.map(formatEntryLine).join('\n');
}

export function formatProbability(probability: number): string {
  const pct = probability * 100;
  const rounded = Math.round(pct * 10) / 10;
  return `${Object.is(rounded, -0) ? 0 : rounded.toFixed(rounded % 1 === 0 ? 0 : 1)}%`;
}

export function truncateSliceLabel(label: string, sweepAngle: number): string {
  const maxChars =
    sweepAngle >= 60 ? 20 : sweepAngle >= 36 ? 16 : sweepAngle >= 22 ? 13 : sweepAngle >= 14 ? 10 : 7;
  if (label.length <= maxChars) return label;
  return `${label.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

function parseSingleLine(
  rawLine: string,
  lineNumber: number,
  index: number,
): { ok: true; entry: WheelEntry } | { ok: false; error: ParseErrorCode; line: number; value: string } {
  const trimmed = rawLine.trim();
  const colonIdx = trimmed.lastIndexOf(':');

  let label = trimmed;
  let weight = 1;

  if (colonIdx >= 0) {
    const possibleLabel = trimmed.slice(0, colonIdx).trim();
    const possibleWeightStr = trimmed.slice(colonIdx + 1).trim();

    if (NUMERIC_WEIGHT_RE.test(possibleWeightStr)) {
      const parsedWeight = Number(possibleWeightStr);
      if (
        !Number.isFinite(parsedWeight) ||
        parsedWeight < MIN_WEIGHT ||
        parsedWeight > MAX_WEIGHT
      ) {
        return {
          ok: false,
          error: 'invalidWeight',
          line: lineNumber,
          value: possibleWeightStr,
        };
      }
      label = possibleLabel;
      weight = roundWeight(parsedWeight);
    }
  }

  if (!label) {
    return {
      ok: false,
      error: 'invalidWeight',
      line: lineNumber,
      value: trimmed,
    };
  }

  if (label.length > MAX_LABEL_LENGTH) {
    return {
      ok: false,
      error: 'labelTooLong',
      line: lineNumber,
      value: label.slice(0, 20),
    };
  }

  return {
    ok: true,
    entry: {
      id: `entry-${index}-${lineNumber}`,
      label,
      weight,
    },
  };
}

export function parseEntries(raw: string, minEntries = MIN_ENTRIES): ParseEntriesResult {
  const lines = raw.split(/\r?\n/);
  const entries: WheelEntry[] = [];
  let totalWeight = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;

    if (entries.length >= MAX_ENTRIES) {
      return {
        ok: false,
        error: 'tooMany',
        line: i + 1,
      };
    }

    const parsed = parseSingleLine(trimmed, i + 1, entries.length);
    if (!parsed.ok) {
      return parsed;
    }

    entries.push(parsed.entry);
    totalWeight += parsed.entry.weight;
  }

  if (entries.length === 0) {
    return { ok: false, error: 'empty' };
  }

  if (entries.length < minEntries) {
    return { ok: false, error: 'tooFew' };
  }

  return {
    ok: true,
    entries,
    totalWeight,
  };
}

export function polarToCartesian(
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number,
): { x: number; y: number } {
  // 0° sits at 12 o'clock (pointer) and increases clockwise.
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function fmtCoord(value: number): string {
  return value.toFixed(3);
}

/**
 * Builds an SVG wedge path starting at 12 o'clock = 0° and sweeping clockwise.
 * Handles full 360° slices using two semicircular arcs so SVG never collapses them.
 */
export function buildSlicePath(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
): string {
  const sweep = endAngle - startAngle;
  if (sweep >= 359.9999) {
    const top = polarToCartesian(cx, cy, radius, 0);
    const bottom = polarToCartesian(cx, cy, radius, 180);
    return [
      `M ${fmtCoord(top.x)} ${fmtCoord(top.y)}`,
      `A ${fmtCoord(radius)} ${fmtCoord(radius)} 0 1 1 ${fmtCoord(bottom.x)} ${fmtCoord(bottom.y)}`,
      `A ${fmtCoord(radius)} ${fmtCoord(radius)} 0 1 1 ${fmtCoord(top.x)} ${fmtCoord(top.y)}`,
      'Z',
    ].join(' ');
  }

  const start = polarToCartesian(cx, cy, radius, startAngle);
  const end = polarToCartesian(cx, cy, radius, endAngle);
  const largeArc = sweep > 180 ? 1 : 0;

  return [
    `M ${fmtCoord(cx)} ${fmtCoord(cy)}`,
    `L ${fmtCoord(start.x)} ${fmtCoord(start.y)}`,
    `A ${fmtCoord(radius)} ${fmtCoord(radius)} 0 ${largeArc} 1 ${fmtCoord(end.x)} ${fmtCoord(end.y)}`,
    'Z',
  ].join(' ');
}

export function buildSlices(
  entries: readonly WheelEntry[],
  cx = WHEEL_CENTER,
  cy = WHEEL_CENTER,
  radius = WHEEL_RADIUS,
): WheelSlice[] {
  if (entries.length === 0) return [];

  const totalWeight = entries.reduce((sum, entry) => sum + entry.weight, 0);
  if (!(totalWeight > 0) || !Number.isFinite(totalWeight)) return [];

  const slices: WheelSlice[] = [];
  let cursor = 0;

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const isLast = i === entries.length - 1;
    const probability = entry.weight / totalWeight;
    const startAngle = cursor;
    // Pin final endAngle to 360 so floating-point drift never leaves a seam gap.
    const endAngle = isLast ? 360 : startAngle + probability * 360;
    const sweepAngle = endAngle - startAngle;
    const midAngle = startAngle + sweepAngle / 2;
    const color = assignPaletteColor(i, entries.length);
    const textColor = pickTextColor(color);

    slices.push({
      index: i,
      id: entry.id,
      label: entry.label,
      weight: entry.weight,
      probability,
      startAngle,
      endAngle,
      sweepAngle,
      midAngle,
      color,
      textColor,
      path: buildSlicePath(cx, cy, radius, startAngle, endAngle),
      displayLabel: truncateSliceLabel(entry.label, sweepAngle),
    });

    cursor = endAngle;
  }

  return slices;
}

/**
 * Returns the local wheel angle (0–360°) sitting directly underneath the fixed
 * 12 o'clock pointer after rotating the wheel clockwise by `rotationDeg`.
 */
export function getPointerAngle(rotationDeg: number): number {
  return normalizeAngle(-rotationDeg);
}

export function getSliceIndexAtRotation(slices: readonly WheelSlice[], rotationDeg: number): number {
  if (slices.length === 0) return -1;
  const pointerAngle = getPointerAngle(rotationDeg);
  for (let i = 0; i < slices.length; i += 1) {
    const slice = slices[i];
    if (pointerAngle >= slice.startAngle && pointerAngle < slice.endAngle) {
      return i;
    }
  }
  return slices.length - 1;
}

/**
 * Returns a cryptographically secure float in [0, 1) using Web Crypto Uint32.
 */
export function cryptoUnitFloat(): number {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('Cryptographically secure random generator is unavailable.');
  }
  const buffer = new Uint32Array(1);
  cryptoObj.getRandomValues(buffer);
  return buffer[0] / 0x1_0000_0000;
}

function clampUnitFloat(sample: number): number {
  if (!Number.isFinite(sample)) return 0;
  return Math.min(Math.max(sample, 0), 1 - Number.EPSILON);
}

/**
 * Computes a fair weighted spin result and exact clockwise ending rotation so
 * `getSliceIndexAtRotation(slices, plan.finalRotation) === plan.winnerIndex`
 * holds unconditionally.
 */
export function computeSpinPlan(
  slices: readonly WheelSlice[],
  currentRotation: number,
  options: SpinOptions = {},
  rng?: () => number,
): SpinPlan | null {
  if (slices.length === 0) return null;

  const draw = (): number => clampUnitFloat(rng ? rng() : cryptoUnitFloat());

  // Sample winner proportional to exact slice weight.
  const uWinner = draw();
  let cumulative = 0;
  let winnerIndex = slices.length - 1;
  for (let i = 0; i < slices.length; i += 1) {
    cumulative += slices[i].probability;
    if (uWinner < cumulative) {
      winnerIndex = i;
      break;
    }
  }

  const winner = slices[winnerIndex];
  // Pick an interior point safely away from slice borders so pointer alignment is unmistakable.
  const uOffset = draw();
  const margin = Math.min(winner.sweepAngle * 0.12, 2.5);
  const usableSweep = Math.max(0, winner.sweepAngle - margin * 2);
  const targetAngle =
    usableSweep > 0 ? winner.startAngle + margin + uOffset * usableSweep : winner.midAngle;

  const requestedTurns = options.fullRotations ?? DEFAULT_FULL_ROTATIONS;
  const fullRotations = Math.min(
    MAX_FULL_ROTATIONS,
    Math.max(MIN_FULL_ROTATIONS, Math.round(requestedTurns)),
  );

  const desiredMod = normalizeAngle(-targetAngle);
  const currentMod = normalizeAngle(currentRotation);
  let deltaMod = normalizeAngle(desiredMod - currentMod);
  if (deltaMod < 0.0001) {
    deltaMod += 360;
  }

  const deltaRotation = fullRotations * 360 + deltaMod;
  const finalRotation = currentRotation + deltaRotation;

  return {
    winnerIndex,
    winner,
    startRotation: currentRotation,
    targetAngle,
    finalRotation,
    deltaRotation,
    fullRotations,
  };
}

/**
 * Unbiased Fisher-Yates shuffle using CSPRNG (or injectable RNG for tests).
 */
export function shuffleEntries<T>(items: readonly T[], rng?: () => number): T[] {
  const result = items.slice();
  const draw = (): number => clampUnitFloat(rng ? rng() : cryptoUnitFloat());

  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(draw() * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(token: string): Uint8Array | null {
  if (!token || !BASE64URL_RE.test(token)) return null;
  const padded = token.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  try {
    const binary = atob(padded + '='.repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

/**
 * Encodes wheel entries and elimination mode into a URL-safe hash fragment
 * (`wheel=<base64url>` without the leading `#`, compatible with Controls `<Copy link>`).
 */
export function encodeWheelState(
  entries: readonly Pick<WheelEntry, 'label' | 'weight'>[],
  removeAfterSpin: boolean,
): string | null {
  if (entries.length < 1 || entries.length > MAX_ENTRIES) {
    return null;
  }

  const lines = entries.map(formatEntryLine);
  const payload: { v: 1; e: string[]; r?: 1 } = removeAfterSpin
    ? { v: 1, e: lines, r: 1 }
    : { v: 1, e: lines };

  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  const encoded = `${HASH_PREFIX}${bytesToBase64Url(bytes)}`;
  return encoded.length <= MAX_HASH_LENGTH ? encoded : null;
}

/**
 * Decodes and strictly validates a `#wheel=<base64url>` hash fragment.
 * Returns null for missing, oversized, corrupted, or out-of-bounds payloads.
 */
export function decodeWheelState(rawHash: string): WheelShareState | null {
  if (!rawHash || rawHash.length > MAX_HASH_LENGTH) {
    return null;
  }

  const stripped = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash;
  const wheelStart = stripped.indexOf(HASH_PREFIX);
  if (wheelStart === -1) return null;

  // Support standalone `#wheel=...` and reject unexpected trailing fragments after `&`.
  const afterPrefix = stripped.slice(wheelStart + HASH_PREFIX.length);
  const ampIdx = afterPrefix.indexOf('&');
  const token = ampIdx === -1 ? afterPrefix : afterPrefix.slice(0, ampIdx);

  const bytes = base64UrlToBytes(token);
  if (!bytes) return null;

  let parsed: unknown;
  try {
    const json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    parsed = JSON.parse(json);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }

  const record = parsed as Record<string, unknown>;
  if (record.v !== 1 || !Array.isArray(record.e)) {
    return null;
  }

  if (record.r !== undefined && record.r !== 0 && record.r !== 1) {
    return null;
  }

  if (record.e.length < MIN_ENTRIES || record.e.length > MAX_ENTRIES) {
    return null;
  }

  const lines: string[] = [];
  for (let i = 0; i < record.e.length; i += 1) {
    const item = record.e[i];
    if (typeof item !== 'string' || !item.trim()) {
      return null;
    }
    lines.push(item.trim());
  }

  const validation = parseEntries(lines.join('\n'), MIN_ENTRIES);
  if (!validation.ok) {
    return null;
  }

  return {
    v: 1,
    entries: validation.entries.map(formatEntryLine),
    removeAfterSpin: record.r === 1,
  };
}
