export type BuilderMode = 'spinner' | 'skeleton';

export type SpinnerId =
  | 'classic-ring'
  | 'dual-ring'
  | 'orbit-dot'
  | 'three-dot-bounce'
  | 'pulse-ripple'
  | 'bars-equalizer'
  | 'dashed-arc'
  | 'square-flip'
  | 'indeterminate-bar'
  | 'clock-hand';

export type SkeletonId =
  | 'product-card'
  | 'profile-header'
  | 'blog-article'
  | 'feed-list'
  | 'data-table'
  | 'kpi-grid';

export type EasingPresetId = 'linear' | 'ease' | 'ease-in-out' | 'cubic-smooth';
export type BackdropMode = 'light' | 'dark';
export type CodeTab = 'css' | 'html' | 'combined';
export type CssDialect = 'plain' | 'tailwind-v4';

export type PaletteSwatchId = 'ocean' | 'emerald' | 'indigo' | 'slate-dark';

export interface PaletteSwatch {
  id: PaletteSwatchId;
  primaryColor: string;
  trackColor: string;
  highlightColor: string;
  backdrop: BackdropMode;
}

export interface LoaderConfig {
  mode: BuilderMode;
  spinnerId: SpinnerId;
  skeletonId: SkeletonId;
  size: number;
  thickness: number;
  speed: number;
  easing: EasingPresetId;
  primaryColor: string;
  trackColor: string;
  highlightColor: string;
  radius: number;
  prefix: string;
  ariaLabel: string;
  respectReducedMotion: boolean;
  backdrop: BackdropMode;
  paused: boolean;
  simulateReducedMotion: boolean;
  cssDialect: CssDialect;
}

export interface ConfigErrors {
  prefix?: string;
  primaryColor?: string;
  trackColor?: string;
  highlightColor?: string;
  size?: string;
  thickness?: string;
  speed?: string;
  radius?: string;
  ariaLabel?: string;
}

export interface SizeMetrics {
  utf8Bytes: number;
  gzipBytes: number;
}

export interface GeneratedOutput {
  css: string;
  tailwindCss: string;
  html: string;
  tsx: string;
  combined: string;
  cssSize: SizeMetrics;
  htmlSize: SizeMetrics;
  combinedSize: SizeMetrics;
  ariaLabelEscaped: string;
  safePrefix: string;
}

export const BOUNDS = {
  size: { min: 16, max: 128 },
  thickness: { min: 1, max: 16 },
  speed: { min: 0.4, max: 3.0 },
  radius: { min: 0, max: 32 },
  prefixMaxLen: 24,
  ariaLabelMaxLen: 80,
} as const;

export const SPINNER_IDS: readonly SpinnerId[] = [
  'classic-ring',
  'dual-ring',
  'orbit-dot',
  'three-dot-bounce',
  'pulse-ripple',
  'bars-equalizer',
  'dashed-arc',
  'square-flip',
  'indeterminate-bar',
  'clock-hand',
];

export const SKELETON_IDS: readonly SkeletonId[] = [
  'product-card',
  'profile-header',
  'blog-article',
  'feed-list',
  'data-table',
  'kpi-grid',
];

export const EASING_CSS: Record<EasingPresetId, string> = {
  linear: 'linear',
  ease: 'ease',
  'ease-in-out': 'ease-in-out',
  'cubic-smooth': 'cubic-bezier(0.45, 0.05, 0.55, 0.95)',
};

export const PALETTE_SWATCHES: readonly PaletteSwatch[] = [
  {
    id: 'ocean',
    primaryColor: '#2563eb',
    trackColor: '#e2e8f0',
    highlightColor: '#f8fafc',
    backdrop: 'light',
  },
  {
    id: 'emerald',
    primaryColor: '#059669',
    trackColor: '#d1fae5',
    highlightColor: '#ecfdf5',
    backdrop: 'light',
  },
  {
    id: 'indigo',
    primaryColor: '#4f46e5',
    trackColor: '#e0e7ff',
    highlightColor: '#eef2ff',
    backdrop: 'light',
  },
  {
    id: 'slate-dark',
    primaryColor: '#38bdf8',
    trackColor: '#1e293b',
    highlightColor: '#334155',
    backdrop: 'dark',
  },
];

const PREFIX_PATTERN = /^[a-z][a-z0-9_-]{0,23}$/;
const HEX_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function createDefaultConfig(ariaLabel = 'Loading content…'): LoaderConfig {
  return {
    mode: 'spinner',
    spinnerId: 'classic-ring',
    skeletonId: 'product-card',
    size: 48,
    thickness: 4,
    speed: 1.0,
    easing: 'linear',
    primaryColor: '#2563eb',
    trackColor: '#e2e8f0',
    highlightColor: '#f8fafc',
    radius: 8,
    prefix: 'ui',
    ariaLabel,
    respectReducedMotion: true,
    backdrop: 'light',
    paused: false,
    simulateReducedMotion: false,
    cssDialect: 'plain',
  };
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function isValidHexColor(value: string): boolean {
  return HEX_PATTERN.test(value.trim());
}

export function normalizeHex6(value: string, fallback: string): string {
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

export function isValidPrefix(value: string): boolean {
  return PREFIX_PATTERN.test(value.trim());
}

export function sanitizePrefix(value: string): string {
  const trimmed = value.trim().toLowerCase();
  if (PREFIX_PATTERN.test(trimmed)) return trimmed;
  const cleaned = trimmed.replace(/[^a-z0-9_-]+/g, '').slice(0, BOUNDS.prefixMaxLen);
  if (cleaned && /^[a-z]/.test(cleaned)) return cleaned;
  return 'ui';
}

export function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function escapeJsxString(raw: string): string {
  return raw
    .replaceAll('\\', '\\\\')
    .replaceAll('"', '\\"')
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('\r', ' ')
    .replaceAll('\n', ' ');
}

export function sanitizeAriaLabel(raw: string): string {
  const compact = raw.replace(/\s+/g, ' ').trim();
  if (!compact) return 'Loading…';
  return compact.slice(0, BOUNDS.ariaLabelMaxLen);
}

export function validateConfig(config: LoaderConfig): ConfigErrors {
  const errors: ConfigErrors = {};
  if (!isValidPrefix(config.prefix)) errors.prefix = 'prefix';
  if (!isValidHexColor(config.primaryColor)) errors.primaryColor = 'primaryColor';
  if (!isValidHexColor(config.trackColor)) errors.trackColor = 'trackColor';
  if (!isValidHexColor(config.highlightColor)) errors.highlightColor = 'highlightColor';
  if (!Number.isFinite(config.size) || config.size < BOUNDS.size.min || config.size > BOUNDS.size.max) {
    errors.size = 'size';
  }
  if (
    !Number.isFinite(config.thickness) ||
    config.thickness < BOUNDS.thickness.min ||
    config.thickness > BOUNDS.thickness.max
  ) {
    errors.thickness = 'thickness';
  }
  if (!Number.isFinite(config.speed) || config.speed < BOUNDS.speed.min || config.speed > BOUNDS.speed.max) {
    errors.speed = 'speed';
  }
  if (!Number.isFinite(config.radius) || config.radius < BOUNDS.radius.min || config.radius > BOUNDS.radius.max) {
    errors.radius = 'radius';
  }
  if (config.ariaLabel.trim().length === 0 || config.ariaLabel.length > BOUNDS.ariaLabelMaxLen) {
    errors.ariaLabel = 'ariaLabel';
  }
  return errors;
}

/**
 * Pure TypeScript UTF-8 byte counter (no Node Buffer required).
 */
export function countUtf8Bytes(text: string): number {
  return new TextEncoder().encode(text).length;
}

/**
 * Deterministic pure-TS LZ77-style gzip size estimate for CSS/HTML snippets.
 * Produces consistent values in both Node 24 and browser environments without node:zlib.
 */
export function estimateGzipBytes(text: string): number {
  const raw = new TextEncoder().encode(text);
  if (raw.length === 0) return 20;

  const dict = new Map<string, number>();
  let compressedUnits = 0;
  let i = 0;
  const minMatch = 4;

  while (i < text.length) {
    let bestLen = 0;
    const maxLen = Math.min(32, text.length - i);
    for (let len = maxLen; len >= minMatch; len--) {
      const sub = text.slice(i, i + len);
      const prev = dict.get(sub);
      if (prev !== undefined && i - prev < 4096) {
        bestLen = len;
        break;
      }
    }
    if (bestLen >= minMatch) {
      compressedUnits += 2.2;
      for (let k = 0; k < Math.min(bestLen, 6); k++) {
        if (i + k + minMatch <= text.length) {
          dict.set(text.slice(i + k, i + k + minMatch), i + k);
        }
      }
      i += bestLen;
    } else {
      const chCode = text.charCodeAt(i);
      compressedUnits += chCode < 128 ? 0.72 : 1.35;
      if (i + minMatch <= text.length) {
        dict.set(text.slice(i, i + minMatch), i);
      }
      i += 1;
    }
  }

  const estimate = Math.round(18 + compressedUnits);
  return Math.max(20, Math.min(raw.length + 18, estimate));
}

export function measureSize(text: string): SizeMetrics {
  return {
    utf8Bytes: countUtf8Bytes(text),
    gzipBytes: estimateGzipBytes(text),
  };
}

/**
 * Shared cubic-bezier / named easing evaluation used by the live rAF preview
 * so browser previews match the generated CSS timing curves faithfully.
 */
export function evaluateEasing(easing: EasingPresetId, t: number): number {
  const x = clampNumber(t, 0, 1);
  if (x === 0) return 0;
  if (x === 1) return 1;
  if (easing === 'linear') return x;
  if (easing === 'ease-in-out') {
    return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
  }
  if (easing === 'cubic-smooth') {
    return cubicBezierAt(0.45, 0.05, 0.55, 0.95, x);
  }
  // CSS `ease` = cubic-bezier(0.25, 0.1, 0.25, 1)
  return cubicBezierAt(0.25, 0.1, 0.25, 1.0, x);
}

function cubicBezierAt(p1x: number, p1y: number, p2x: number, p2y: number, targetX: number): number {
  let lo = 0;
  let hi = 1;
  let u = targetX;
  for (let i = 0; i < 10; i++) {
    const x = bezierComponent(p1x, p2x, u);
    if (x < targetX) lo = u;
    else hi = u;
    u = (lo + hi) / 2;
  }
  return bezierComponent(p1y, p2y, u);
}

function bezierComponent(p1: number, p2: number, u: number): number {
  const inv = 1 - u;
  return 3 * inv * inv * u * p1 + 3 * inv * u * u * p2 + u * u * u;
}

function srOnlyCss(prefix: string): string {
  return `.${prefix}-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}`;
}

function buildSpinnerCss(cfg: NormalizedConfig): string {
  const { prefix: p, size, thickness, speed, easingCss, primary, track, radius, respectReducedMotion } = cfg;
  const maxThick = Math.max(1, Math.min(thickness, Math.floor(size / 2) - 1));
  const root = `.${p}-loader {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: ${primary};
}`;

  let core = '';
  let keyframes = '';
  let reduced = '';

  switch (cfg.spinnerId) {
    case 'classic-ring':
      core = `.${p}-spinner {
  width: ${size}px;
  height: ${size}px;
  border: ${maxThick}px solid ${track};
  border-block-start-color: ${primary};
  border-radius: 50%;
  box-sizing: border-box;
  animation: ${p}-spin ${speed}s ${easingCss} infinite;
}`;
      keyframes = `@keyframes ${p}-spin {
  to { transform: rotate(360deg); }
}`;
      reduced = `  .${p}-spinner { animation: none; border-inline-end-color: ${primary}; opacity: 0.85; }`;
      break;

    case 'dual-ring': {
      const innerSize = Math.max(8, Math.round(size * 0.62));
      const innerThick = Math.max(1, Math.round(maxThick * 0.8));
      core = `.${p}-spinner {
  position: relative;
  width: ${size}px;
  height: ${size}px;
}
.${p}-spinner::before,
.${p}-spinner::after {
  content: "";
  position: absolute;
  box-sizing: border-box;
  border-radius: 50%;
  border-style: solid;
  border-color: transparent;
}
.${p}-spinner::before {
  inset: 0;
  border-width: ${maxThick}px;
  border-block-start-color: ${primary};
  border-block-end-color: ${primary};
  animation: ${p}-spin ${speed}s ${easingCss} infinite;
}
.${p}-spinner::after {
  width: ${innerSize}px;
  height: ${innerSize}px;
  inset: 0;
  margin: auto;
  border-width: ${innerThick}px;
  border-inline-start-color: ${track};
  border-inline-end-color: ${primary};
  animation: ${p}-spin-rev ${roundTo(speed * 0.82)}s ${easingCss} infinite;
}`;
      keyframes = `@keyframes ${p}-spin {
  to { transform: rotate(360deg); }
}
@keyframes ${p}-spin-rev {
  to { transform: rotate(-360deg); }
}`;
      reduced = `  .${p}-spinner::before,
  .${p}-spinner::after { animation: none; opacity: 0.85; }`;
      break;
    }

    case 'orbit-dot': {
      const dotSize = Math.max(5, Math.min(18, Math.round(maxThick * 2.2)));
      core = `.${p}-spinner {
  position: relative;
  width: ${size}px;
  height: ${size}px;
  border: ${maxThick}px solid ${track};
  border-radius: 50%;
  box-sizing: border-box;
  animation: ${p}-spin ${speed}s ${easingCss} infinite;
}
.${p}-spinner::after {
  content: "";
  position: absolute;
  top: -${Math.round((dotSize + maxThick) / 2)}px;
  inset-inline-start: 50%;
  width: ${dotSize}px;
  height: ${dotSize}px;
  border-radius: 50%;
  background: ${primary};
  transform: translateX(-50%);
}`;
      keyframes = `@keyframes ${p}-spin {
  to { transform: rotate(360deg); }
}`;
      reduced = `  .${p}-spinner { animation: none; opacity: 0.9; }`;
      break;
    }

    case 'three-dot-bounce': {
      const dot = Math.max(6, Math.round(size * 0.24));
      const gap = Math.max(4, Math.round(size * 0.14));
      const lift = Math.max(6, Math.round(size * 0.28));
      core = `.${p}-spinner {
  display: inline-flex;
  align-items: center;
  gap: ${gap}px;
  height: ${size}px;
}
.${p}-dot {
  width: ${dot}px;
  height: ${dot}px;
  border-radius: 50%;
  background: ${primary};
  animation: ${p}-bounce ${speed}s ${easingCss} infinite;
}
.${p}-dot:nth-child(2) { animation-delay: ${roundTo(speed * 0.16)}s; }
.${p}-dot:nth-child(3) { animation-delay: ${roundTo(speed * 0.32)}s; }`;
      keyframes = `@keyframes ${p}-bounce {
  0%, 80%, 100% { transform: translateY(0); opacity: 0.45; }
  40% { transform: translateY(-${lift}px); opacity: 1; }
}`;
      reduced = `  .${p}-dot { animation: none; opacity: 0.85; }`;
      break;
    }

    case 'pulse-ripple':
      core = `.${p}-spinner {
  position: relative;
  width: ${size}px;
  height: ${size}px;
}
.${p}-ring {
  position: absolute;
  inset: 0;
  border: ${maxThick}px solid ${primary};
  border-radius: 50%;
  box-sizing: border-box;
  opacity: 0;
  animation: ${p}-ripple ${speed}s ${easingCss} infinite;
}
.${p}-ring:nth-child(2) {
  animation-delay: ${roundTo(speed * 0.5)}s;
}`;
      keyframes = `@keyframes ${p}-ripple {
  0% { transform: scale(0.18); opacity: 1; }
  100% { transform: scale(1); opacity: 0; }
}`;
      reduced = `  .${p}-ring { animation: none; opacity: 0.7; transform: scale(0.72); }`;
      break;

    case 'bars-equalizer': {
      const barWidth = Math.max(3, Math.round(size * 0.11));
      const gap = Math.max(3, Math.round(size * 0.08));
      const barRadius = Math.min(radius, Math.ceil(barWidth / 2));
      core = `.${p}-spinner {
  display: inline-flex;
  align-items: center;
  gap: ${gap}px;
  height: ${size}px;
}
.${p}-bar {
  width: ${barWidth}px;
  height: ${size}px;
  border-radius: ${barRadius}px;
  background: ${primary};
  transform-origin: center;
  animation: ${p}-eq ${speed}s ${easingCss} infinite;
}
.${p}-bar:nth-child(2) { animation-delay: ${roundTo(speed * 0.12)}s; }
.${p}-bar:nth-child(3) { animation-delay: ${roundTo(speed * 0.24)}s; }
.${p}-bar:nth-child(4) { animation-delay: ${roundTo(speed * 0.36)}s; }
.${p}-bar:nth-child(5) { animation-delay: ${roundTo(speed * 0.48)}s; }`;
      keyframes = `@keyframes ${p}-eq {
  0%, 100% { transform: scaleY(0.28); opacity: 0.55; }
  50% { transform: scaleY(1); opacity: 1; }
}`;
      reduced = `  .${p}-bar { animation: none; transform: scaleY(0.65); opacity: 0.85; }`;
      break;
    }

    case 'dashed-arc': {
      const maskInner = Math.max(10, Math.round(size / 2 - maxThick));
      core = `.${p}-spinner {
  width: ${size}px;
  height: ${size}px;
  border-radius: 50%;
  background: repeating-conic-gradient(
    from 0deg,
    ${primary} 0deg 22deg,
    transparent 22deg 45deg
  );
  -webkit-mask: radial-gradient(farthest-side, transparent ${maskInner}px, #000 ${maskInner + 1}px);
  mask: radial-gradient(farthest-side, transparent ${maskInner}px, #000 ${maskInner + 1}px);
  animation: ${p}-spin ${speed}s ${easingCss} infinite;
}`;
      keyframes = `@keyframes ${p}-spin {
  to { transform: rotate(360deg); }
}`;
      reduced = `  .${p}-spinner { animation: none; opacity: 0.85; }`;
      break;
    }

    case 'square-flip':
      core = `.${p}-spinner {
  width: ${size}px;
  height: ${size}px;
  border-radius: ${Math.min(radius, Math.round(size / 2))}px;
  background: ${primary};
  animation: ${p}-flip ${speed}s ${easingCss} infinite;
}`;
      keyframes = `@keyframes ${p}-flip {
  0% { transform: perspective(${size * 3}px) rotateX(0deg) rotateY(0deg); }
  50% { transform: perspective(${size * 3}px) rotateX(-180deg) rotateY(0deg); }
  100% { transform: perspective(${size * 3}px) rotateX(-180deg) rotateY(-180deg); }
}`;
      reduced = `  .${p}-spinner { animation: none; opacity: 0.85; }`;
      break;

    case 'indeterminate-bar': {
      const barWidth = Math.max(120, Math.round(size * 3.5));
      const barHeight = Math.max(4, Math.min(18, thickness * 1.5));
      core = `.${p}-spinner {
  position: relative;
  width: min(100%, ${barWidth}px);
  height: ${roundTo(barHeight)}px;
  overflow: hidden;
  border-radius: ${radius}px;
  background: ${track};
}
.${p}-spinner::before {
  content: "";
  position: absolute;
  inset-block: 0;
  inset-inline-start: -45%;
  width: 45%;
  border-radius: inherit;
  background: ${primary};
  animation: ${p}-indeterminate ${speed}s ${easingCss} infinite;
}`;
      keyframes = `@keyframes ${p}-indeterminate {
  0% { inset-inline-start: -45%; width: 45%; }
  50% { inset-inline-start: 35%; width: 55%; }
  100% { inset-inline-start: 100%; width: 30%; }
}`;
      reduced = `  .${p}-spinner::before { animation: none; inset-inline-start: 15%; width: 70%; opacity: 0.8; }`;
      break;
    }

    case 'clock-hand': {
      const handWidth = Math.max(2, Math.min(6, Math.round(maxThick * 0.75)));
      const minuteLen = Math.max(8, Math.round(size * 0.34));
      const hourLen = Math.max(6, Math.round(size * 0.22));
      core = `.${p}-spinner {
  position: relative;
  width: ${size}px;
  height: ${size}px;
  border: ${maxThick}px solid ${track};
  border-radius: 50%;
  box-sizing: border-box;
}
.${p}-spinner::before,
.${p}-spinner::after {
  content: "";
  position: absolute;
  bottom: 50%;
  inset-inline-start: 50%;
  width: ${handWidth}px;
  border-radius: 999px;
  background: ${primary};
  transform-origin: bottom center;
  margin-inline-start: -${roundTo(handWidth / 2)}px;
}
.${p}-spinner::before {
  height: ${minuteLen}px;
  animation: ${p}-spin ${speed}s ${easingCss} infinite;
}
.${p}-spinner::after {
  height: ${hourLen}px;
  opacity: 0.65;
  animation: ${p}-spin ${roundTo(speed * 4)}s ${easingCss} infinite;
}`;
      keyframes = `@keyframes ${p}-spin {
  to { transform: rotate(360deg); }
}`;
      reduced = `  .${p}-spinner::before,
  .${p}-spinner::after { animation: none; }`;
      break;
    }
  }

  const reducedBlock = respectReducedMotion
    ? `\n@media (prefers-reduced-motion: reduce) {\n${reduced}\n}`
    : '';

  return [root, srOnlyCss(p), core, keyframes].join('\n\n') + reducedBlock;
}

function buildSpinnerHtml(cfg: NormalizedConfig, escapedLabel: string): string {
  const p = cfg.prefix;
  let inner = `<span class="${p}-spinner" aria-hidden="true"></span>`;

  if (cfg.spinnerId === 'three-dot-bounce') {
    inner = `<span class="${p}-spinner" aria-hidden="true">
    <span class="${p}-dot"></span>
    <span class="${p}-dot"></span>
    <span class="${p}-dot"></span>
  </span>`;
  } else if (cfg.spinnerId === 'pulse-ripple') {
    inner = `<span class="${p}-spinner" aria-hidden="true">
    <span class="${p}-ring"></span>
    <span class="${p}-ring"></span>
  </span>`;
  } else if (cfg.spinnerId === 'bars-equalizer') {
    inner = `<span class="${p}-spinner" aria-hidden="true">
    <span class="${p}-bar"></span>
    <span class="${p}-bar"></span>
    <span class="${p}-bar"></span>
    <span class="${p}-bar"></span>
    <span class="${p}-bar"></span>
  </span>`;
  }

  return `<div class="${p}-loader" role="status" aria-live="polite">
  ${inner}
  <span class="${p}-sr-only">${escapedLabel}</span>
</div>`;
}

function buildSkeletonCss(cfg: NormalizedConfig): string {
  const { prefix: p, speed, easingCss, track, highlight, radius, respectReducedMotion } = cfg;
  const surfaceBg = cfg.backdrop === 'dark' ? '#0f172a' : '#ffffff';
  const surfaceBorder = cfg.backdrop === 'dark' ? '#1e293b' : '#e2e8f0';

  const base = `.${p}-skeleton {
  width: 100%;
  max-width: 480px;
  padding: 16px;
  border-radius: ${radius + 4}px;
  background: ${surfaceBg};
  border: 1px solid ${surfaceBorder};
  box-sizing: border-box;
}
.${p}-shimmer {
  display: block;
  border-radius: ${radius}px;
  background: linear-gradient(
    90deg,
    ${track} 25%,
    ${highlight} 50%,
    ${track} 75%
  );
  background-size: 200% 100%;
  animation: ${p}-shimmer ${speed}s ${easingCss} infinite;
}
.${p}-line { height: 12px; margin-block-end: 10px; }
.${p}-line--lg { height: 18px; }
.${p}-line--short { width: 42%; }
.${p}-line--mid { width: 68%; }
.${p}-line--full { width: 100%; }
.${p}-avatar { width: 48px; height: 48px; border-radius: 50%; flex-shrink: 0; }
.${p}-row { display: flex; align-items: center; gap: 12px; }
.${p}-grow { flex: 1; min-width: 0; }`;

  let layout = '';
  switch (cfg.skeletonId) {
    case 'product-card':
      layout = `.${p}-media { width: 100%; height: 160px; margin-block-end: 14px; }
.${p}-chip { width: 72px; height: 22px; border-radius: 999px; margin-block-end: 10px; }
.${p}-footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-block-start: 14px; }
.${p}-price { width: 84px; height: 20px; }
.${p}-btn { width: 112px; height: 36px; border-radius: ${radius}px; }`;
      break;
    case 'profile-header':
      layout = `.${p}-avatar--lg { width: 64px; height: 64px; }
.${p}-actions { display: flex; gap: 10px; margin-block-start: 14px; }
.${p}-btn { width: 96px; height: 32px; border-radius: ${radius}px; }`;
      break;
    case 'blog-article':
      layout = `.${p}-hero { width: 100%; height: 148px; margin-block-end: 14px; }
.${p}-byline { display: flex; align-items: center; gap: 10px; margin-block: 12px 16px; }
.${p}-avatar--sm { width: 32px; height: 32px; }`;
      break;
    case 'feed-list':
      layout = `.${p}-feed { display: flex; flex-direction: column; gap: 14px; }
.${p}-avatar--sm { width: 40px; height: 40px; }`;
      break;
    case 'data-table':
      layout = `.${p}-table { display: flex; flex-direction: column; gap: 10px; }
.${p}-tr { display: grid; grid-template-columns: 2fr 1.2fr 1fr 0.8fr; gap: 10px; align-items: center; }
.${p}-th { height: 14px; opacity: 0.9; }
.${p}-td { height: 12px; }`;
      break;
    case 'kpi-grid':
      layout = `.${p}-kpi-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.${p}-kpi-card { padding: 14px; border-radius: ${radius}px; border: 1px solid ${surfaceBorder}; }
.${p}-kpi-value { width: 62%; height: 24px; margin-block: 8px; }
.${p}-kpi-bar { width: 100%; height: 6px; margin-block-start: 10px; }`;
      break;
  }

  const keyframes = `@keyframes ${p}-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}`;

  const reducedBlock = respectReducedMotion
    ? `\n\n@media (prefers-reduced-motion: reduce) {\n  .${p}-shimmer { animation: none; background: ${track}; }\n}`
    : '';

  return [base, srOnlyCss(p), layout, keyframes].join('\n\n') + reducedBlock;
}

function buildSkeletonHtml(cfg: NormalizedConfig, escapedLabel: string): string {
  const p = cfg.prefix;
  let body = '';

  switch (cfg.skeletonId) {
    case 'product-card':
      body = `  <div class="${p}-shimmer ${p}-media" aria-hidden="true"></div>
  <div class="${p}-shimmer ${p}-chip" aria-hidden="true"></div>
  <div class="${p}-shimmer ${p}-line ${p}-line--lg ${p}-line--mid" aria-hidden="true"></div>
  <div class="${p}-shimmer ${p}-line ${p}-line--full" aria-hidden="true"></div>
  <div class="${p}-footer" aria-hidden="true">
    <div class="${p}-shimmer ${p}-price"></div>
    <div class="${p}-shimmer ${p}-btn"></div>
  </div>`;
      break;
    case 'profile-header':
      body = `  <div class="${p}-row" aria-hidden="true">
    <div class="${p}-shimmer ${p}-avatar ${p}-avatar--lg"></div>
    <div class="${p}-grow">
      <div class="${p}-shimmer ${p}-line ${p}-line--lg ${p}-line--mid"></div>
      <div class="${p}-shimmer ${p}-line ${p}-line--short"></div>
    </div>
  </div>
  <div class="${p}-shimmer ${p}-line ${p}-line--full" style="margin-block-start:14px" aria-hidden="true"></div>
  <div class="${p}-actions" aria-hidden="true">
    <div class="${p}-shimmer ${p}-btn"></div>
    <div class="${p}-shimmer ${p}-btn"></div>
  </div>`;
      break;
    case 'blog-article':
      body = `  <div class="${p}-shimmer ${p}-hero" aria-hidden="true"></div>
  <div class="${p}-shimmer ${p}-line ${p}-line--short" aria-hidden="true"></div>
  <div class="${p}-shimmer ${p}-line ${p}-line--lg ${p}-line--full" aria-hidden="true"></div>
  <div class="${p}-byline" aria-hidden="true">
    <div class="${p}-shimmer ${p}-avatar ${p}-avatar--sm"></div>
    <div class="${p}-shimmer ${p}-line ${p}-line--mid" style="margin-block-end:0"></div>
  </div>
  <div class="${p}-shimmer ${p}-line ${p}-line--full" aria-hidden="true"></div>
  <div class="${p}-shimmer ${p}-line ${p}-line--full" aria-hidden="true"></div>
  <div class="${p}-shimmer ${p}-line ${p}-line--mid" aria-hidden="true"></div>`;
      break;
    case 'feed-list':
      body = `  <div class="${p}-feed" aria-hidden="true">
    <div class="${p}-row">
      <div class="${p}-shimmer ${p}-avatar ${p}-avatar--sm"></div>
      <div class="${p}-grow">
        <div class="${p}-shimmer ${p}-line ${p}-line--mid"></div>
        <div class="${p}-shimmer ${p}-line ${p}-line--full" style="margin-block-end:0"></div>
      </div>
    </div>
    <div class="${p}-row">
      <div class="${p}-shimmer ${p}-avatar ${p}-avatar--sm"></div>
      <div class="${p}-grow">
        <div class="${p}-shimmer ${p}-line ${p}-line--short"></div>
        <div class="${p}-shimmer ${p}-line ${p}-line--full" style="margin-block-end:0"></div>
      </div>
    </div>
    <div class="${p}-row">
      <div class="${p}-shimmer ${p}-avatar ${p}-avatar--sm"></div>
      <div class="${p}-grow">
        <div class="${p}-shimmer ${p}-line ${p}-line--mid"></div>
        <div class="${p}-shimmer ${p}-line ${p}-line--short" style="margin-block-end:0"></div>
      </div>
    </div>
  </div>`;
      break;
    case 'data-table':
      body = `  <div class="${p}-table" aria-hidden="true">
    <div class="${p}-tr">
      <div class="${p}-shimmer ${p}-th"></div>
      <div class="${p}-shimmer ${p}-th"></div>
      <div class="${p}-shimmer ${p}-th"></div>
      <div class="${p}-shimmer ${p}-th"></div>
    </div>
    <div class="${p}-tr">
      <div class="${p}-shimmer ${p}-td"></div>
      <div class="${p}-shimmer ${p}-td"></div>
      <div class="${p}-shimmer ${p}-td"></div>
      <div class="${p}-shimmer ${p}-td"></div>
    </div>
    <div class="${p}-tr">
      <div class="${p}-shimmer ${p}-td"></div>
      <div class="${p}-shimmer ${p}-td"></div>
      <div class="${p}-shimmer ${p}-td"></div>
      <div class="${p}-shimmer ${p}-td"></div>
    </div>
    <div class="${p}-tr">
      <div class="${p}-shimmer ${p}-td"></div>
      <div class="${p}-shimmer ${p}-td"></div>
      <div class="${p}-shimmer ${p}-td"></div>
      <div class="${p}-shimmer ${p}-td"></div>
    </div>
    <div class="${p}-tr">
      <div class="${p}-shimmer ${p}-td"></div>
      <div class="${p}-shimmer ${p}-td"></div>
      <div class="${p}-shimmer ${p}-td"></div>
      <div class="${p}-shimmer ${p}-td"></div>
    </div>
  </div>`;
      break;
    case 'kpi-grid':
      body = `  <div class="${p}-kpi-grid" aria-hidden="true">
    <div class="${p}-kpi-card">
      <div class="${p}-shimmer ${p}-line ${p}-line--short"></div>
      <div class="${p}-shimmer ${p}-kpi-value"></div>
      <div class="${p}-shimmer ${p}-kpi-bar"></div>
    </div>
    <div class="${p}-kpi-card">
      <div class="${p}-shimmer ${p}-line ${p}-line--short"></div>
      <div class="${p}-shimmer ${p}-kpi-value"></div>
      <div class="${p}-shimmer ${p}-kpi-bar"></div>
    </div>
    <div class="${p}-kpi-card">
      <div class="${p}-shimmer ${p}-line ${p}-line--short"></div>
      <div class="${p}-shimmer ${p}-kpi-value"></div>
      <div class="${p}-shimmer ${p}-kpi-bar"></div>
    </div>
    <div class="${p}-kpi-card">
      <div class="${p}-shimmer ${p}-line ${p}-line--short"></div>
      <div class="${p}-shimmer ${p}-kpi-value"></div>
      <div class="${p}-shimmer ${p}-kpi-bar"></div>
    </div>
  </div>`;
      break;
  }

  return `<div class="${p}-skeleton" role="status" aria-live="polite">
${body}
  <span class="${p}-sr-only">${escapedLabel}</span>
</div>`;
}

export function generateTailwindUtilityCss(config: LoaderConfig): string {
  const cfg = normalizeConfig(config);
  const plain = cfg.mode === 'spinner' ? buildSpinnerCss(cfg) : buildSkeletonCss(cfg);
  const name = cfg.mode === 'spinner' ? `${cfg.prefix}-spinner-${cfg.spinnerId}` : `${cfg.prefix}-skeleton-${cfg.skeletonId}`;
  const header = `/* Tailwind v4 @utility export (${name}) */\n@utility ${name} {\n  --loader-primary: ${cfg.primary};\n  --loader-track: ${cfg.track};\n  --loader-highlight: ${cfg.highlight};\n  --loader-speed: ${cfg.speed}s;\n  --loader-radius: ${cfg.radius}px;\n}\n\n`;
  return header + plain;
}

export function generateReactTsx(config: LoaderConfig): string {
  const cfg = normalizeConfig(config);
  const escapedLabel = escapeJsxString(sanitizeAriaLabel(config.ariaLabel));
  const rawHtml = cfg.mode === 'spinner' ? buildSpinnerHtml(cfg, '__LABEL__') : buildSkeletonHtml(cfg, '__LABEL__');
  const jsxMarkup = rawHtml
    .replaceAll('class="', 'className="')
    .replaceAll('style="margin-block-start:14px"', 'style={{ marginBlockStart: 14 }}')
    .replaceAll('style="margin-block-end:0"', 'style={{ marginBlockEnd: 0 }}')
    .replaceAll('__LABEL__', '{label}')
    .split('\n')
    .map((line) => '    ' + line)
    .join('\n');

  const componentName = cfg.mode === 'spinner' ? 'LoadingSpinner' : 'SkeletonLoader';
  return `export function ${componentName}({ label = "${escapedLabel}" }: { label?: string }) {
  return (
${jsxMarkup}
  );
}`;
}

interface NormalizedConfig {
  mode: BuilderMode;
  spinnerId: SpinnerId;
  skeletonId: SkeletonId;
  size: number;
  thickness: number;
  speed: number;
  easingCss: string;
  primary: string;
  track: string;
  highlight: string;
  radius: number;
  prefix: string;
  respectReducedMotion: boolean;
  backdrop: BackdropMode;
}

function normalizeConfig(config: LoaderConfig): NormalizedConfig {
  return {
    mode: config.mode,
    spinnerId: config.spinnerId,
    skeletonId: config.skeletonId,
    size: Math.round(clampNumber(config.size, BOUNDS.size.min, BOUNDS.size.max)),
    thickness: roundTo(clampNumber(config.thickness, BOUNDS.thickness.min, BOUNDS.thickness.max), 1),
    speed: roundTo(clampNumber(config.speed, BOUNDS.speed.min, BOUNDS.speed.max), 2),
    easingCss: EASING_CSS[config.easing],
    primary: normalizeHex6(config.primaryColor, '#2563eb'),
    track: normalizeHex6(config.trackColor, '#e2e8f0'),
    highlight: normalizeHex6(config.highlightColor, '#f8fafc'),
    radius: Math.round(clampNumber(config.radius, BOUNDS.radius.min, BOUNDS.radius.max)),
    prefix: sanitizePrefix(config.prefix),
    respectReducedMotion: config.respectReducedMotion,
    backdrop: config.backdrop,
  };
}

export function generateOutput(config: LoaderConfig): GeneratedOutput {
  const cfg = normalizeConfig(config);
  const safeLabel = sanitizeAriaLabel(config.ariaLabel);
  const ariaLabelEscaped = escapeHtml(safeLabel);

  const plainCss = cfg.mode === 'spinner' ? buildSpinnerCss(cfg) : buildSkeletonCss(cfg);
  const tailwindCss = generateTailwindUtilityCss(config);
  const activeCss = config.cssDialect === 'tailwind-v4' ? tailwindCss : plainCss;
  const html = cfg.mode === 'spinner' ? buildSpinnerHtml(cfg, ariaLabelEscaped) : buildSkeletonHtml(cfg, ariaLabelEscaped);
  const tsx = generateReactTsx(config);

  const bg = cfg.backdrop === 'dark' ? '#0b1220' : '#f8fafc';
  const fg = cfg.backdrop === 'dark' ? '#e2e8f0' : '#0f172a';
  const combined = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${ariaLabelEscaped}</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 24px;
      background: ${bg};
      color: ${fg};
      font-family: system-ui, -apple-system, sans-serif;
    }
${plainCss
  .split('\n')
  .map((line) => (line ? '    ' + line : ''))
  .join('\n')}
  </style>
</head>
<body>
${html
  .split('\n')
  .map((line) => '  ' + line)
  .join('\n')}
</body>
</html>`;

  return {
    css: activeCss,
    tailwindCss,
    html,
    tsx,
    combined,
    cssSize: measureSize(activeCss),
    htmlSize: measureSize(html),
    combinedSize: measureSize(combined),
    ariaLabelEscaped,
    safePrefix: cfg.prefix,
  };
}
