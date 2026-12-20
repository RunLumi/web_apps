export type Result<T, E = ColorErrorCode> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export type ColorErrorCode = 'INVALID_COLOR';

export type WcagGrade = 'AAA' | 'AA' | 'AA-large' | 'FAIL';

export type ThresholdId =
  | 'normalAa'
  | 'normalAaa'
  | 'largeAa'
  | 'largeAaa'
  | 'uiAa';

export type ApcaPolarity = 'dark-on-light' | 'light-on-dark' | 'neutral';

export type ApcaRating = 'fluent' | 'body' | 'large' | 'spot' | 'fail';

export type FixTarget = 'aa' | 'aaa';

export type FixDirection = 'darker' | 'lighter';

export type PresetId =
  | 'brand-blue'
  | 'classic-ink'
  | 'dark-surface'
  | 'translucent-hint'
  | 'amber-badge';

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Rgba extends Rgb {
  a: number;
}

export interface Hsl {
  h: number;
  s: number;
  l: number;
}

export interface Oklab {
  l: number;
  a: number;
  b: number;
}

export interface Oklch {
  l: number;
  c: number;
  h: number;
}

export interface ThresholdResult {
  id: ThresholdId;
  required: number;
  pass: boolean;
}

export interface FixSuggestion {
  id: 'aaDarker' | 'aaLighter' | 'aaaDarker' | 'aaaLighter';
  target: FixTarget;
  direction: FixDirection;
  requiredRatio: number;
  hex: string;
  oklch: Oklch;
  ratio: number;
  apcaLc: number;
  changed: boolean;
}

export interface ContrastAnalysis {
  fgInput: Rgba;
  bgInput: Rgba;
  backdropRgb: Rgb;
  fgOpacityPercent: number;
  effectiveFgAlpha: number;
  effectiveBgAlpha: number;
  fgHexRaw: string;
  bgHexRaw: string;
  backdropHex: string;
  effectiveBgRgb: Rgb;
  effectiveBgHex: string;
  effectiveFgRgb: Rgb;
  effectiveFgHex: string;
  fgLuminance: number;
  bgLuminance: number;
  ratio: number;
  grade: WcagGrade;
  thresholds: ThresholdResult[];
  apcaLc: number;
  apcaAbsLc: number;
  apcaPolarity: ApcaPolarity;
  apcaRating: ApcaRating;
  fgOklch: Oklch;
  bgOklch: Oklch;
  fgHsl: Hsl;
  bgHsl: Hsl;
  suggestions: {
    aaDarker: FixSuggestion | null;
    aaLighter: FixSuggestion | null;
    aaaDarker: FixSuggestion | null;
    aaaLighter: FixSuggestion | null;
  };
}

export interface SamplePreset {
  id: PresetId;
  fg: string;
  bg: string;
  opacity: number;
  backdrop: string;
}

export interface SavedPair {
  id: string;
  fgRaw: string;
  bgRaw: string;
  opacity: number;
  backdropRaw: string;
  effectiveFgHex: string;
  effectiveBgHex: string;
  ratio: number;
  grade: WcagGrade;
  apcaLc: number;
  normalAa: boolean;
  normalAaa: boolean;
}

export interface AuditReportLabels {
  title: string;
  foreground: string;
  background: string;
  backdrop: string;
  opacity: string;
  effectiveFg: string;
  effectiveBg: string;
  wcagRatio: string;
  wcagGrade: string;
  apcaLabel: string;
  luminance: string;
  thresholdsHeading: string;
  pass: string;
  fail: string;
  suggestionsHeading: string;
  none: string;
  alreadyPassing: string;
  thresholdNames: Record<ThresholdId, string>;
  suggestionNames: Record<'aaDarker' | 'aaLighter' | 'aaaDarker' | 'aaaLighter', string>;
}

export const MAX_SAVED_PAIRS = 8;

export const DEFAULT_FG = '#3b82f6';
export const DEFAULT_BG = '#ffffff';
export const DEFAULT_BACKDROP = '#ffffff';
export const DEFAULT_OPACITY = 100;

export const SAMPLE_PRESETS: readonly SamplePreset[] = [
  { id: 'brand-blue', fg: '#3b82f6', bg: '#ffffff', opacity: 100, backdrop: '#ffffff' },
  { id: 'classic-ink', fg: '#1e293b', bg: '#f8fafc', opacity: 100, backdrop: '#ffffff' },
  { id: 'dark-surface', fg: '#94a3b8', bg: '#0f172a', opacity: 100, backdrop: '#0f172a' },
  { id: 'translucent-hint', fg: '#000000', bg: '#ffffff', opacity: 50, backdrop: '#ffffff' },
  { id: 'amber-badge', fg: '#b45309', bg: '#fef3c7', opacity: 100, backdrop: '#ffffff' },
];

export const WCAG_THRESHOLDS: readonly { id: ThresholdId; required: number }[] = [
  { id: 'normalAa', required: 4.5 },
  { id: 'normalAaa', required: 7.0 },
  { id: 'largeAa', required: 3.0 },
  { id: 'largeAaa', required: 4.5 },
  { id: 'uiAa', required: 3.0 },
];

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function parseNumberOrPercent(token: string, maxNumber: number): number | null {
  const trimmed = token.trim();
  if (!trimmed) return null;
  if (trimmed.endsWith('%')) {
    const raw = trimmed.slice(0, -1);
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(raw)) return null;
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0 || num > 100) return null;
    return num / 100;
  }
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(trimmed)) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0 || num > maxNumber) return null;
  return num / maxNumber;
}

function parseAlpha(token: string): number | null {
  const trimmed = token.trim();
  if (!trimmed) return null;
  if (trimmed.endsWith('%')) {
    const raw = trimmed.slice(0, -1);
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(raw)) return null;
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0 || num > 100) return null;
    return num / 100;
  }
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(trimmed)) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0 || num > 1) return null;
  return num;
}

function parseHue(token: string): number | null {
  const trimmed = token.trim().toLowerCase();
  const match = trimmed.match(/^([+-]?(?:\d+\.?\d*|\.\d+))(deg|grad|rad|turn)?$/);
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return null;
  const unit = match[2] ?? 'deg';
  let deg = value;
  if (unit === 'grad') deg = value * 0.9;
  else if (unit === 'rad') deg = (value * 180) / Math.PI;
  else if (unit === 'turn') deg = value * 360;
  return ((deg % 360) + 360) % 360;
}

function parsePercentStrict(token: string): number | null {
  const trimmed = token.trim();
  if (!trimmed.endsWith('%')) return null;
  const raw = trimmed.slice(0, -1);
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(raw)) return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > 100) return null;
  return num / 100;
}

function parseHex(raw: string): Result<Rgba> {
  const stripped = raw.startsWith('#') ? raw.slice(1) : raw;
  if (/^[0-9a-fA-F]{3}$/.test(stripped)) {
    const r = Number.parseInt(stripped[0]! + stripped[0]!, 16) / 255;
    const g = Number.parseInt(stripped[1]! + stripped[1]!, 16) / 255;
    const b = Number.parseInt(stripped[2]! + stripped[2]!, 16) / 255;
    return { ok: true, value: { r, g, b, a: 1 } };
  }
  if (/^[0-9a-fA-F]{4}$/.test(stripped)) {
    const r = Number.parseInt(stripped[0]! + stripped[0]!, 16) / 255;
    const g = Number.parseInt(stripped[1]! + stripped[1]!, 16) / 255;
    const b = Number.parseInt(stripped[2]! + stripped[2]!, 16) / 255;
    const a = Number.parseInt(stripped[3]! + stripped[3]!, 16) / 255;
    return { ok: true, value: { r, g, b, a } };
  }
  if (/^[0-9a-fA-F]{6}$/.test(stripped)) {
    const r = Number.parseInt(stripped.slice(0, 2), 16) / 255;
    const g = Number.parseInt(stripped.slice(2, 4), 16) / 255;
    const b = Number.parseInt(stripped.slice(4, 6), 16) / 255;
    return { ok: true, value: { r, g, b, a: 1 } };
  }
  if (/^[0-9a-fA-F]{8}$/.test(stripped)) {
    const r = Number.parseInt(stripped.slice(0, 2), 16) / 255;
    const g = Number.parseInt(stripped.slice(2, 4), 16) / 255;
    const b = Number.parseInt(stripped.slice(4, 6), 16) / 255;
    const a = Number.parseInt(stripped.slice(6, 8), 16) / 255;
    return { ok: true, value: { r, g, b, a } };
  }
  return { ok: false, error: 'INVALID_COLOR' };
}

function splitCssFunctionArgs(inner: string): { channels: string[]; alpha: string | null } | null {
  const trimmed = inner.trim();
  if (!trimmed) return null;

  if (trimmed.includes(',')) {
    if (trimmed.includes('/')) return null;
    const parts = trimmed.split(',').map((p) => p.trim());
    if (parts.length !== 3 && parts.length !== 4) return null;
    return { channels: parts.slice(0, 3), alpha: parts[3] ?? null };
  }

  const slashParts = trimmed.split('/');
  if (slashParts.length > 2) return null;
  const channelParts = slashParts[0]!.trim().split(/\s+/).filter(Boolean);
  if (channelParts.length !== 3) return null;
  const alpha = slashParts.length === 2 ? slashParts[1]!.trim() : null;
  if (slashParts.length === 2 && !alpha) return null;
  return { channels: channelParts, alpha };
}

function parseRgbFunction(inner: string, requireFourOrOptional: boolean): Result<Rgba> {
  const split = splitCssFunctionArgs(inner);
  if (!split) return { ok: false, error: 'INVALID_COLOR' };
  if (!requireFourOrOptional && split.alpha !== null) {
    // Allow rgba-style alpha in rgb() as CSS Color 4 permits
  }
  const hasPercent = split.channels.map((c) => c.endsWith('%'));
  const allPercent = hasPercent.every(Boolean);
  const nonePercent = hasPercent.every((p) => !p);
  if (!allPercent && !nonePercent) return { ok: false, error: 'INVALID_COLOR' };

  const r = parseNumberOrPercent(split.channels[0]!, 255);
  const g = parseNumberOrPercent(split.channels[1]!, 255);
  const b = parseNumberOrPercent(split.channels[2]!, 255);
  if (r === null || g === null || b === null) return { ok: false, error: 'INVALID_COLOR' };

  const a = split.alpha === null ? 1 : parseAlpha(split.alpha);
  if (a === null) return { ok: false, error: 'INVALID_COLOR' };

  return { ok: true, value: { r, g, b, a } };
}

export function hslToRgb(hsl: Hsl): Rgb {
  const h = ((hsl.h % 360) + 360) % 360;
  const s = clamp(hsl.s, 0, 1);
  const l = clamp(hsl.l, 0, 1);

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (h < 60) {
    r1 = c;
    g1 = x;
  } else if (h < 120) {
    r1 = x;
    g1 = c;
  } else if (h < 180) {
    g1 = c;
    b1 = x;
  } else if (h < 240) {
    g1 = x;
    b1 = c;
  } else if (h < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  return {
    r: clamp(r1 + m, 0, 1),
    g: clamp(g1 + m, 0, 1),
    b: clamp(b1 + m, 0, 1),
  };
}

export function rgbToHsl(rgb: Rgb): Hsl {
  const r = clamp(rgb.r, 0, 1);
  const g = clamp(rgb.g, 0, 1);
  const b = clamp(rgb.b, 0, 1);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const l = (max + min) / 2;

  if (delta < 1e-6) {
    return { h: 0, s: 0, l };
  }

  const s = delta / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max === r) {
    h = ((g - b) / delta) % 6;
  } else if (max === g) {
    h = (b - r) / delta + 2;
  } else {
    h = (r - g) / delta + 4;
  }
  h *= 60;
  if (h < 0) h += 360;
  return { h, s: clamp(s, 0, 1), l };
}

function parseHslFunction(inner: string): Result<Rgba> {
  const split = splitCssFunctionArgs(inner);
  if (!split) return { ok: false, error: 'INVALID_COLOR' };

  const h = parseHue(split.channels[0]!);
  const s = parsePercentStrict(split.channels[1]!);
  const l = parsePercentStrict(split.channels[2]!);
  if (h === null || s === null || l === null) return { ok: false, error: 'INVALID_COLOR' };

  const a = split.alpha === null ? 1 : parseAlpha(split.alpha);
  if (a === null) return { ok: false, error: 'INVALID_COLOR' };

  const rgb = hslToRgb({ h, s, l });
  return { ok: true, value: { ...rgb, a } };
}

export function parseColor(raw: string): Result<Rgba> {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: 'INVALID_COLOR' };

  if (trimmed.startsWith('#') || /^[0-9a-fA-F]{3,4}$|^[0-9a-fA-F]{6}$|^[0-9a-fA-F]{8}$/.test(trimmed)) {
    return parseHex(trimmed);
  }

  const fnMatch = trimmed.match(/^(rgba?|hsla?)\(([^()]+)\)$/i);
  if (!fnMatch) return { ok: false, error: 'INVALID_COLOR' };

  const name = fnMatch[1]!.toLowerCase();
  const inner = fnMatch[2]!;

  if (name === 'rgb' || name === 'rgba') {
    return parseRgbFunction(inner, name === 'rgba');
  }
  if (name === 'hsl' || name === 'hsla') {
    return parseHslFunction(inner);
  }
  return { ok: false, error: 'INVALID_COLOR' };
}

export function rgbToHex(rgb: Rgb): string {
  const toByte = (v: number): string => {
    const n = Math.round(clamp(v, 0, 1) * 255);
    return n.toString(16).padStart(2, '0');
  };
  return `#${toByte(rgb.r)}${toByte(rgb.g)}${toByte(rgb.b)}`;
}

export function quantizeRgb(rgb: Rgb): Rgb {
  return {
    r: Math.round(clamp(rgb.r, 0, 1) * 255) / 255,
    g: Math.round(clamp(rgb.g, 0, 1) * 255) / 255,
    b: Math.round(clamp(rgb.b, 0, 1) * 255) / 255,
  };
}

export function compositeOver(fg: Rgb, alpha: number, bg: Rgb): Rgb {
  const a = clamp(alpha, 0, 1);
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
  };
}

export function srgbToLinear(c: number): number {
  const v = clamp(c, 0, 1);
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

export function linearToSrgb(c: number): number {
  const v = clamp(c, 0, 1);
  return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
}

export function relativeLuminanceFromRgb(rgb: Rgb): number {
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatioFromLuminance(l1: number, l2: number): number {
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function contrastRatioRgb(fg: Rgb, bg: Rgb): number {
  return contrastRatioFromLuminance(
    relativeLuminanceFromRgb(fg),
    relativeLuminanceFromRgb(bg),
  );
}

export function wcagGrade(ratio: number): WcagGrade {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA-large';
  return 'FAIL';
}

export function evaluateThresholds(ratio: number): ThresholdResult[] {
  return WCAG_THRESHOLDS.map((item) => ({
    id: item.id,
    required: item.required,
    pass: ratio >= item.required,
  }));
}

/**
 * APCA-W3 0.0.98G-4g perceptual lightness contrast (Lc).
 * Positive Lc = dark text on light background (BoW).
 * Negative Lc = light text on dark background (WoB).
 */
export function apcaContrast(txtRgb: Rgb, bgRgb: Rgb): number {
  const mainTRC = 2.4;
  const sRco = 0.2126729;
  const sGco = 0.7151522;
  const sBco = 0.0721750;
  const normBG = 0.56;
  const normTXT = 0.57;
  const revTXT = 0.62;
  const revBG = 0.65;
  const blkThrs = 0.022;
  const blkClmp = 1.414;
  const scaleBoW = 1.14;
  const scaleWoB = 1.14;
  const loBoWoffset = 0.027;
  const loWoBoffset = 0.027;
  const deltaYmin = 0.0005;
  const loClip = 0.1;

  let yTxt =
    sRco * Math.pow(clamp(txtRgb.r, 0, 1), mainTRC) +
    sGco * Math.pow(clamp(txtRgb.g, 0, 1), mainTRC) +
    sBco * Math.pow(clamp(txtRgb.b, 0, 1), mainTRC);
  let yBg =
    sRco * Math.pow(clamp(bgRgb.r, 0, 1), mainTRC) +
    sGco * Math.pow(clamp(bgRgb.g, 0, 1), mainTRC) +
    sBco * Math.pow(clamp(bgRgb.b, 0, 1), mainTRC);

  if (yTxt < blkThrs) yTxt += Math.pow(blkThrs - yTxt, blkClmp);
  if (yBg < blkThrs) yBg += Math.pow(blkThrs - yBg, blkClmp);

  if (Math.abs(yBg - yTxt) < deltaYmin) return 0;

  if (yBg > yTxt) {
    const sapc = (Math.pow(yBg, normBG) - Math.pow(yTxt, normTXT)) * scaleBoW;
    return sapc < loClip ? 0 : (sapc - loBoWoffset) * 100;
  }

  const sapc = (Math.pow(yBg, revBG) - Math.pow(yTxt, revTXT)) * scaleWoB;
  return sapc > -loClip ? 0 : (sapc + loWoBoffset) * 100;
}

export function classifyApca(lc: number): { polarity: ApcaPolarity; rating: ApcaRating } {
  const abs = Math.abs(lc);
  const polarity: ApcaPolarity =
    lc > 0.5 ? 'dark-on-light' : lc < -0.5 ? 'light-on-dark' : 'neutral';
  let rating: ApcaRating = 'fail';
  if (abs >= 90) rating = 'fluent';
  else if (abs >= 75) rating = 'body';
  else if (abs >= 60) rating = 'large';
  else if (abs >= 45) rating = 'spot';
  return { polarity, rating };
}

export function linearRgbToOklab(r: number, g: number, b: number): Oklab {
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  return {
    l: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

export function oklabToLinearRgbUnclamped(lab: Oklab): Rgb {
  const l_ = lab.l + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
  const m_ = lab.l - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
  const s_ = lab.l - 0.0894841775 * lab.a - 1.291485548 * lab.b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  return {
    r: +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  };
}

export function oklabToOklch(lab: Oklab): Oklch {
  const c = Math.hypot(lab.a, lab.b);
  let h = (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return {
    l: lab.l,
    c,
    h: c < 1e-6 ? 0 : h,
  };
}

export function oklchToOklab(lch: Oklch): Oklab {
  const rad = (lch.h * Math.PI) / 180;
  return {
    l: lch.l,
    a: lch.c * Math.cos(rad),
    b: lch.c * Math.sin(rad),
  };
}

export function rgbToOklch(rgb: Rgb): Oklch {
  const lab = linearRgbToOklab(
    srgbToLinear(rgb.r),
    srgbToLinear(rgb.g),
    srgbToLinear(rgb.b),
  );
  return oklabToOklch(lab);
}

function isInLinearSrgbGamut(rgb: Rgb): boolean {
  const eps = 1e-6;
  return (
    rgb.r >= -eps &&
    rgb.r <= 1 + eps &&
    rgb.g >= -eps &&
    rgb.g <= 1 + eps &&
    rgb.b >= -eps &&
    rgb.b <= 1 + eps
  );
}

export function oklchToSrgbGamutMapped(lch: Oklch): Rgb {
  const clampedL = clamp(lch.l, 0, 1);
  if (clampedL <= 0.0001) return { r: 0, g: 0, b: 0 };
  if (clampedL >= 0.9999) return { r: 1, g: 1, b: 1 };

  const targetC = Math.max(0, lch.c);
  const direct = oklabToLinearRgbUnclamped(
    oklchToOklab({ l: clampedL, c: targetC, h: lch.h }),
  );
  if (isInLinearSrgbGamut(direct)) {
    return {
      r: linearToSrgb(direct.r),
      g: linearToSrgb(direct.g),
      b: linearToSrgb(direct.b),
    };
  }

  let lo = 0;
  let hi = targetC;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) * 0.5;
    const candidate = oklabToLinearRgbUnclamped(
      oklchToOklab({ l: clampedL, c: mid, h: lch.h }),
    );
    if (isInLinearSrgbGamut(candidate)) lo = mid;
    else hi = mid;
  }

  const mapped = oklabToLinearRgbUnclamped(
    oklchToOklab({ l: clampedL, c: lo, h: lch.h }),
  );
  return {
    r: linearToSrgb(mapped.r),
    g: linearToSrgb(mapped.g),
    b: linearToSrgb(mapped.b),
  };
}

export function oklchToHex(lch: Oklch): string {
  return rgbToHex(oklchToSrgbGamutMapped(lch));
}

export function formatOklchCss(lch: Oklch): string {
  const lPct = (clamp(lch.l, 0, 1) * 100).toFixed(1);
  const cVal = Math.max(0, lch.c).toFixed(3);
  const hVal = (((lch.h % 360) + 360) % 360).toFixed(1);
  return `oklch(${lPct}% ${cVal} ${hVal})`;
}

export function formatHslCss(hsl: Hsl): string {
  const h = Math.round(((hsl.h % 360) + 360) % 360);
  const s = Math.round(clamp(hsl.s, 0, 1) * 100);
  const l = Math.round(clamp(hsl.l, 0, 1) * 100);
  return `hsl(${h}, ${s}%, ${l}%)`;
}

function evalHexCandidate(
  lch: Oklch,
  bgRgb: Rgb,
  bgLum: number,
): { hex: string; rgb: Rgb; ratio: number; apcaLc: number } {
  const mapped = oklchToSrgbGamutMapped(lch);
  const hex = rgbToHex(mapped);
  const q = quantizeRgb(mapped);
  const ratio = contrastRatioFromLuminance(relativeLuminanceFromRgb(q), bgLum);
  const apcaLc = apcaContrast(q, bgRgb);
  return { hex, rgb: q, ratio, apcaLc };
}

export function suggestForegroundFix(
  fgRgb: Rgb,
  bgRgb: Rgb,
  target: FixTarget,
  direction: FixDirection,
): FixSuggestion | null {
  const requiredRatio = target === 'aaa' ? 7.0 : 4.5;
  const id: FixSuggestion['id'] =
    target === 'aa'
      ? direction === 'darker'
        ? 'aaDarker'
        : 'aaLighter'
      : direction === 'darker'
        ? 'aaaDarker'
        : 'aaaLighter';

  const bgLum = relativeLuminanceFromRgb(bgRgb);
  const fgLum = relativeLuminanceFromRgb(fgRgb);
  const currentRatio = contrastRatioFromLuminance(fgLum, bgLum);
  const currentOklch = rgbToOklch(fgRgb);

  if (currentRatio >= requiredRatio) {
    return {
      id,
      target,
      direction,
      requiredRatio,
      hex: rgbToHex(fgRgb),
      oklch: currentOklch,
      ratio: currentRatio,
      apcaLc: apcaContrast(fgRgb, bgRgb),
      changed: false,
    };
  }

  const extremeL = direction === 'lighter' ? 1 : 0;
  const extremeRgb: Rgb = direction === 'lighter' ? { r: 1, g: 1, b: 1 } : { r: 0, g: 0, b: 0 };
  const extremeRatio = contrastRatioFromLuminance(
    relativeLuminanceFromRgb(extremeRgb),
    bgLum,
  );
  if (extremeRatio < requiredRatio) {
    return null;
  }

  const startL = clamp(currentOklch.l, 0, 1);
  const maxC = Math.max(0, currentOklch.c);
  const extremeWithChroma = evalHexCandidate(
    { l: extremeL, c: maxC, h: currentOklch.h },
    bgRgb,
    bgLum,
  );

  if (extremeWithChroma.ratio >= requiredRatio) {
    let lo = startL;
    let hi = extremeL;
    for (let i = 0; i < 26; i++) {
      const mid = (lo + hi) * 0.5;
      const test = evalHexCandidate(
        { l: mid, c: maxC, h: currentOklch.h },
        bgRgb,
        bgLum,
      );
      if (test.ratio >= requiredRatio) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    const finalLch: Oklch = { l: hi, c: maxC, h: currentOklch.h };
    const finalRes = evalHexCandidate(finalLch, bgRgb, bgLum);
    if (finalRes.ratio >= requiredRatio) {
      return {
        id,
        target,
        direction,
        requiredRatio,
        hex: finalRes.hex,
        oklch: rgbToOklch(finalRes.rgb),
        ratio: finalRes.ratio,
        apcaLc: finalRes.apcaLc,
        changed: true,
      };
    }
  }

  // Gradually reduce chroma at extreme lightness to stay as close to the brand hue as possible
  let cLo = 0;
  let cHi = maxC;
  for (let i = 0; i < 20; i++) {
    const cMid = (cLo + cHi) * 0.5;
    const test = evalHexCandidate(
      { l: extremeL, c: cMid, h: currentOklch.h },
      bgRgb,
      bgLum,
    );
    if (test.ratio >= requiredRatio) {
      cLo = cMid;
    } else {
      cHi = cMid;
    }
  }
  const reducedRes = evalHexCandidate(
    { l: extremeL, c: cLo, h: currentOklch.h },
    bgRgb,
    bgLum,
  );
  if (reducedRes.ratio >= requiredRatio) {
    return {
      id,
      target,
      direction,
      requiredRatio,
      hex: reducedRes.hex,
      oklch: rgbToOklch(reducedRes.rgb),
      ratio: reducedRes.ratio,
      apcaLc: reducedRes.apcaLc,
      changed: true,
    };
  }

  return {
    id,
    target,
    direction,
    requiredRatio,
    hex: rgbToHex(extremeRgb),
    oklch: rgbToOklch(extremeRgb),
    ratio: extremeRatio,
    apcaLc: apcaContrast(extremeRgb, bgRgb),
    changed: true,
  };
}

export function analyzeContrast(
  fgRaw: string,
  bgRaw: string,
  fgOpacityPercent = 100,
  backdropRaw = '#ffffff',
): Result<ContrastAnalysis> {
  const fgParsed = parseColor(fgRaw);
  if (!fgParsed.ok) return fgParsed;

  const bgParsed = parseColor(bgRaw);
  if (!bgParsed.ok) return bgParsed;

  const backdropParsed = parseColor(backdropRaw);
  if (!backdropParsed.ok) return backdropParsed;

  const clampedOpacity = clamp(fgOpacityPercent, 0, 100);
  const backdropRgb = quantizeRgb(backdropParsed.value);
  const backdropHex = rgbToHex(backdropRgb);

  const effectiveBgAlpha = clamp(bgParsed.value.a, 0, 1);
  const effectiveBgRgb = quantizeRgb(
    compositeOver(bgParsed.value, effectiveBgAlpha, backdropRgb),
  );
  const effectiveBgHex = rgbToHex(effectiveBgRgb);

  const effectiveFgAlpha = clamp(fgParsed.value.a * (clampedOpacity / 100), 0, 1);
  const effectiveFgRgb = quantizeRgb(
    compositeOver(fgParsed.value, effectiveFgAlpha, effectiveBgRgb),
  );
  const effectiveFgHex = rgbToHex(effectiveFgRgb);

  const fgLuminance = relativeLuminanceFromRgb(effectiveFgRgb);
  const bgLuminance = relativeLuminanceFromRgb(effectiveBgRgb);
  const ratio = contrastRatioFromLuminance(fgLuminance, bgLuminance);
  const grade = wcagGrade(ratio);
  const thresholds = evaluateThresholds(ratio);

  const apcaLc = apcaContrast(effectiveFgRgb, effectiveBgRgb);
  const apcaAbsLc = Math.abs(apcaLc);
  const { polarity: apcaPolarity, rating: apcaRating } = classifyApca(apcaLc);

  const suggestions = {
    aaDarker: suggestForegroundFix(effectiveFgRgb, effectiveBgRgb, 'aa', 'darker'),
    aaLighter: suggestForegroundFix(effectiveFgRgb, effectiveBgRgb, 'aa', 'lighter'),
    aaaDarker: suggestForegroundFix(effectiveFgRgb, effectiveBgRgb, 'aaa', 'darker'),
    aaaLighter: suggestForegroundFix(effectiveFgRgb, effectiveBgRgb, 'aaa', 'lighter'),
  };

  return {
    ok: true,
    value: {
      fgInput: fgParsed.value,
      bgInput: bgParsed.value,
      backdropRgb,
      fgOpacityPercent: clampedOpacity,
      effectiveFgAlpha,
      effectiveBgAlpha,
      fgHexRaw: rgbToHex(fgParsed.value),
      bgHexRaw: rgbToHex(bgParsed.value),
      backdropHex,
      effectiveBgRgb,
      effectiveBgHex,
      effectiveFgRgb,
      effectiveFgHex,
      fgLuminance,
      bgLuminance,
      ratio,
      grade,
      thresholds,
      apcaLc,
      apcaAbsLc,
      apcaPolarity,
      apcaRating,
      fgOklch: rgbToOklch(effectiveFgRgb),
      bgOklch: rgbToOklch(effectiveBgRgb),
      fgHsl: rgbToHsl(effectiveFgRgb),
      bgHsl: rgbToHsl(effectiveBgRgb),
      suggestions,
    },
  };
}

export function buildAuditReport(
  analysis: ContrastAnalysis,
  fgInputRaw: string,
  bgInputRaw: string,
  labels: AuditReportLabels,
): string {
  const lcSign = analysis.apcaLc > 0 ? '+' : '';
  const lines: string[] = [
    labels.title,
    '='.repeat(Math.min(48, Math.max(24, labels.title.length))),
    `${labels.foreground}: ${fgInputRaw.trim()}`,
    `${labels.opacity}: ${Math.round(analysis.effectiveFgAlpha * 100)}%`,
    `${labels.background}: ${bgInputRaw.trim()}`,
    `${labels.backdrop}: ${analysis.backdropHex}`,
    `${labels.effectiveFg}: ${analysis.effectiveFgHex}`,
    `${labels.effectiveBg}: ${analysis.effectiveBgHex}`,
    '',
    `${labels.wcagRatio}: ${analysis.ratio.toFixed(2)}:1`,
    `${labels.wcagGrade}: ${analysis.grade}`,
    `${labels.apcaLabel}: Lc ${lcSign}${analysis.apcaLc.toFixed(1)}`,
    `${labels.luminance}: ${analysis.fgLuminance.toFixed(4)} / ${analysis.bgLuminance.toFixed(4)}`,
    '',
    labels.thresholdsHeading,
  ];

  for (const t of analysis.thresholds) {
    const status = t.pass ? labels.pass : labels.fail;
    lines.push(`- ${labels.thresholdNames[t.id]} (${t.required.toFixed(1)}:1): ${status}`);
  }

  lines.push('', labels.suggestionsHeading);
  const suggestionList: (FixSuggestion | null)[] = [
    analysis.suggestions.aaDarker,
    analysis.suggestions.aaLighter,
    analysis.suggestions.aaaDarker,
    analysis.suggestions.aaaLighter,
  ];
  const ids: readonly ('aaDarker' | 'aaLighter' | 'aaaDarker' | 'aaaLighter')[] = [
    'aaDarker',
    'aaLighter',
    'aaaDarker',
    'aaaLighter',
  ];

  ids.forEach((id, i) => {
    const s = suggestionList[i] ?? null;
    if (!s) {
      lines.push(`- ${labels.suggestionNames[id]}: ${labels.none}`);
    } else if (!s.changed) {
      lines.push(`- ${labels.suggestionNames[id]}: ${s.hex} (${labels.alreadyPassing}, ${s.ratio.toFixed(2)}:1)`);
    } else {
      lines.push(`- ${labels.suggestionNames[id]}: ${s.hex} (${s.ratio.toFixed(2)}:1, Lc ${s.apcaLc > 0 ? '+' : ''}${s.apcaLc.toFixed(1)})`);
    }
  });

  return lines.join('\n');
}
