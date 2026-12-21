export type ColorPresetId =
  | 'green'
  | 'cyan'
  | 'yellow'
  | 'white'
  | 'pink'
  | 'red'
  | 'custom';

export type BackdropId = 'dust' | 'mirage' | 'night' | 'sky' | 'grid';

export type PresetId =
  | 'classic-cyan'
  | 'pro-green-dot'
  | 'crisp-t'
  | 'high-contrast-white'
  | 'valorant-thin'
  | 'shotgun-wide'
  | 'minimal-micro'
  | 'dynamic-spray';

export type ExportTabId = 'cs2' | 'valorant' | 'svg';

export type CrosshairConfig = {
  innerEnabled: boolean;
  innerLength: number;
  innerThickness: number;
  innerGap: number;
  opacity: number;
  outlineEnabled: boolean;
  outlineThickness: number;
  outlineOpacity: number;
  dotEnabled: boolean;
  dotSize: number;
  dotOpacity: number;
  tShape: boolean;
  colorPreset: ColorPresetId;
  customHex: string;
  outerEnabled: boolean;
  outerLength: number;
  outerThickness: number;
  outerGap: number;
  outerOpacity: number;
  movementError: boolean;
  firingError: boolean;
};

export type RgbColor = {
  r: number;
  g: number;
  b: number;
};

export type CrosshairRect = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  opacity: number;
};

export type CrosshairGeometry = {
  fillHex: string;
  outlineHex: string;
  outlines: CrosshairRect[];
  fills: CrosshairRect[];
  spreadOffset: number;
  effectiveGap: number;
  effectiveOuterGap: number;
};

export type BackdropMeta = {
  id: BackdropId;
  sampleHex: string;
  isBright: boolean;
};

export type ContrastStatus = 'excellent' | 'good' | 'caution' | 'poor';

export type MapContrastResult = {
  backdropId: BackdropId;
  sampleHex: string;
  fillRatio: number;
  outlineRatio: number;
  effectiveRatio: number;
  score: number;
  status: ContrastStatus;
  warning: boolean;
};

export type CrosshairPreset = {
  id: PresetId;
  config: CrosshairConfig;
};

export type DecodeShareCodeResult =
  | { ok: true; config: CrosshairConfig; rawStyle: number; checksumValid: true }
  | { ok: false; error: 'format' | 'dictionary' | 'checksum' };

export const CONFIG_BOUNDS = {
  innerLength: { min: 0, max: 20, step: 0.5 },
  innerThickness: { min: 0.5, max: 10, step: 0.5 },
  innerGap: { min: -10, max: 20, step: 0.5 },
  opacity: { min: 0, max: 1, step: 0.05 },
  outlineThickness: { min: 0.5, max: 3, step: 0.5 },
  outlineOpacity: { min: 0, max: 1, step: 0.05 },
  dotSize: { min: 1, max: 6, step: 0.5 },
  dotOpacity: { min: 0, max: 1, step: 0.05 },
  outerLength: { min: 0, max: 10, step: 0.5 },
  outerThickness: { min: 0.5, max: 10, step: 0.5 },
  outerGap: { min: 0, max: 40, step: 1 },
  outerOpacity: { min: 0, max: 1, step: 0.05 },
} as const;

export const COLOR_PALETTE: Readonly<Record<Exclude<ColorPresetId, 'custom'>, string>> = {
  green: '#00FF00',
  cyan: '#00FFFF',
  yellow: '#FFFF00',
  white: '#FFFFFF',
  pink: '#FF00FF',
  red: '#FF0000',
};

export const COLOR_PRESET_ORDER: readonly ColorPresetId[] = [
  'green',
  'cyan',
  'yellow',
  'white',
  'pink',
  'red',
  'custom',
];

export const BACKDROPS: readonly BackdropMeta[] = [
  { id: 'dust', sampleHex: '#D9BE93', isBright: true },
  { id: 'mirage', sampleHex: '#A8644C', isBright: false },
  { id: 'night', sampleHex: '#151C26', isBright: false },
  { id: 'sky', sampleHex: '#EBF2F8', isBright: true },
  { id: 'grid', sampleHex: '#2F353D', isBright: false },
];

export const CS2_SHARECODE_DICTIONARY =
  'ABCDEFGHJKLMNOPQRSTUVWXYZabcdefhijkmnopqrstuvwxyz23456789';

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const CS2_CODE_RE = /^CSGO-[A-Za-z0-9]{5}-[A-Za-z0-9]{5}-[A-Za-z0-9]{5}-[A-Za-z0-9]{5}-[A-Za-z0-9]{5}$/;

export const DEFAULT_CONFIG: CrosshairConfig = {
  innerEnabled: true,
  innerLength: 3,
  innerThickness: 1,
  innerGap: -2,
  opacity: 1,
  outlineEnabled: true,
  outlineThickness: 1,
  outlineOpacity: 0.8,
  dotEnabled: false,
  dotSize: 2,
  dotOpacity: 1,
  tShape: false,
  colorPreset: 'cyan',
  customHex: '#00FFAA',
  outerEnabled: false,
  outerLength: 2,
  outerThickness: 2,
  outerGap: 10,
  outerOpacity: 0.35,
  movementError: false,
  firingError: false,
};

export const CROSSHAIR_PRESETS: readonly CrosshairPreset[] = [
  {
    id: 'classic-cyan',
    config: {
      ...DEFAULT_CONFIG,
      innerEnabled: true,
      innerLength: 2.5,
      innerThickness: 1,
      innerGap: -2,
      opacity: 1,
      outlineEnabled: true,
      outlineThickness: 1,
      outlineOpacity: 0.8,
      dotEnabled: false,
      tShape: false,
      colorPreset: 'cyan',
      outerEnabled: false,
      movementError: false,
      firingError: false,
    },
  },
  {
    id: 'pro-green-dot',
    config: {
      ...DEFAULT_CONFIG,
      innerEnabled: false,
      innerLength: 0,
      innerThickness: 1,
      innerGap: 0,
      opacity: 1,
      outlineEnabled: true,
      outlineThickness: 1,
      outlineOpacity: 1,
      dotEnabled: true,
      dotSize: 3,
      dotOpacity: 1,
      tShape: false,
      colorPreset: 'green',
      outerEnabled: false,
      movementError: false,
      firingError: false,
    },
  },
  {
    id: 'crisp-t',
    config: {
      ...DEFAULT_CONFIG,
      innerEnabled: true,
      innerLength: 3,
      innerThickness: 1,
      innerGap: -1,
      opacity: 1,
      outlineEnabled: true,
      outlineThickness: 1,
      outlineOpacity: 0.9,
      dotEnabled: false,
      tShape: true,
      colorPreset: 'green',
      outerEnabled: false,
      movementError: false,
      firingError: false,
    },
  },
  {
    id: 'high-contrast-white',
    config: {
      ...DEFAULT_CONFIG,
      innerEnabled: true,
      innerLength: 3.5,
      innerThickness: 1.5,
      innerGap: -1.5,
      opacity: 1,
      outlineEnabled: true,
      outlineThickness: 1.5,
      outlineOpacity: 1,
      dotEnabled: true,
      dotSize: 2,
      dotOpacity: 1,
      tShape: false,
      colorPreset: 'white',
      outerEnabled: false,
      movementError: false,
      firingError: false,
    },
  },
  {
    id: 'valorant-thin',
    config: {
      ...DEFAULT_CONFIG,
      innerEnabled: true,
      innerLength: 4,
      innerThickness: 1,
      innerGap: 2,
      opacity: 1,
      outlineEnabled: false,
      outlineThickness: 1,
      outlineOpacity: 0.5,
      dotEnabled: false,
      tShape: false,
      colorPreset: 'cyan',
      outerEnabled: false,
      movementError: false,
      firingError: false,
    },
  },
  {
    id: 'shotgun-wide',
    config: {
      ...DEFAULT_CONFIG,
      innerEnabled: true,
      innerLength: 2,
      innerThickness: 3,
      innerGap: 8,
      opacity: 0.9,
      outlineEnabled: true,
      outlineThickness: 1,
      outlineOpacity: 0.75,
      dotEnabled: true,
      dotSize: 2,
      dotOpacity: 0.9,
      tShape: false,
      colorPreset: 'pink',
      outerEnabled: false,
      movementError: false,
      firingError: false,
    },
  },
  {
    id: 'minimal-micro',
    config: {
      ...DEFAULT_CONFIG,
      innerEnabled: true,
      innerLength: 1.5,
      innerThickness: 1,
      innerGap: -3,
      opacity: 0.95,
      outlineEnabled: true,
      outlineThickness: 0.5,
      outlineOpacity: 0.65,
      dotEnabled: false,
      tShape: false,
      colorPreset: 'yellow',
      outerEnabled: false,
      movementError: false,
      firingError: false,
    },
  },
  {
    id: 'dynamic-spray',
    config: {
      ...DEFAULT_CONFIG,
      innerEnabled: true,
      innerLength: 3,
      innerThickness: 1,
      innerGap: 1,
      opacity: 1,
      outlineEnabled: true,
      outlineThickness: 1,
      outlineOpacity: 0.65,
      dotEnabled: false,
      tShape: false,
      colorPreset: 'red',
      outerEnabled: true,
      outerLength: 2.5,
      outerThickness: 2,
      outerGap: 9,
      outerOpacity: 0.45,
      movementError: true,
      firingError: true,
    },
  },
];

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function roundToStep(value: number, step: number): number {
  if (step <= 0) return value;
  const inv = 1 / step;
  return Math.round(value * inv) / inv;
}

export function isValidHexColor(hex: string): boolean {
  return HEX_COLOR_RE.test(hex.trim());
}

export function normalizeHexColor(hex: string, fallback = '#00FFAA'): string {
  const trimmed = hex.trim();
  if (HEX_COLOR_RE.test(trimmed)) return trimmed.toUpperCase();
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  if (HEX_COLOR_RE.test(withHash)) return withHash.toUpperCase();
  return fallback.toUpperCase();
}

export function clampConfig(input: Partial<CrosshairConfig>): CrosshairConfig {
  const merged: CrosshairConfig = { ...DEFAULT_CONFIG, ...input };
  const colorPreset = COLOR_PRESET_ORDER.includes(merged.colorPreset)
    ? merged.colorPreset
    : DEFAULT_CONFIG.colorPreset;
  return {
    innerEnabled: Boolean(merged.innerEnabled),
    innerLength: roundToStep(
      clamp(merged.innerLength, CONFIG_BOUNDS.innerLength.min, CONFIG_BOUNDS.innerLength.max),
      CONFIG_BOUNDS.innerLength.step,
    ),
    innerThickness: roundToStep(
      clamp(
        merged.innerThickness,
        CONFIG_BOUNDS.innerThickness.min,
        CONFIG_BOUNDS.innerThickness.max,
      ),
      CONFIG_BOUNDS.innerThickness.step,
    ),
    innerGap: roundToStep(
      clamp(merged.innerGap, CONFIG_BOUNDS.innerGap.min, CONFIG_BOUNDS.innerGap.max),
      CONFIG_BOUNDS.innerGap.step,
    ),
    opacity: roundToStep(
      clamp(merged.opacity, CONFIG_BOUNDS.opacity.min, CONFIG_BOUNDS.opacity.max),
      CONFIG_BOUNDS.opacity.step,
    ),
    outlineEnabled: Boolean(merged.outlineEnabled),
    outlineThickness: roundToStep(
      clamp(
        merged.outlineThickness,
        CONFIG_BOUNDS.outlineThickness.min,
        CONFIG_BOUNDS.outlineThickness.max,
      ),
      CONFIG_BOUNDS.outlineThickness.step,
    ),
    outlineOpacity: roundToStep(
      clamp(
        merged.outlineOpacity,
        CONFIG_BOUNDS.outlineOpacity.min,
        CONFIG_BOUNDS.outlineOpacity.max,
      ),
      CONFIG_BOUNDS.outlineOpacity.step,
    ),
    dotEnabled: Boolean(merged.dotEnabled),
    dotSize: roundToStep(
      clamp(merged.dotSize, CONFIG_BOUNDS.dotSize.min, CONFIG_BOUNDS.dotSize.max),
      CONFIG_BOUNDS.dotSize.step,
    ),
    dotOpacity: roundToStep(
      clamp(merged.dotOpacity, CONFIG_BOUNDS.dotOpacity.min, CONFIG_BOUNDS.dotOpacity.max),
      CONFIG_BOUNDS.dotOpacity.step,
    ),
    tShape: Boolean(merged.tShape),
    colorPreset,
    customHex: normalizeHexColor(merged.customHex, DEFAULT_CONFIG.customHex),
    outerEnabled: Boolean(merged.outerEnabled),
    outerLength: roundToStep(
      clamp(merged.outerLength, CONFIG_BOUNDS.outerLength.min, CONFIG_BOUNDS.outerLength.max),
      CONFIG_BOUNDS.outerLength.step,
    ),
    outerThickness: roundToStep(
      clamp(
        merged.outerThickness,
        CONFIG_BOUNDS.outerThickness.min,
        CONFIG_BOUNDS.outerThickness.max,
      ),
      CONFIG_BOUNDS.outerThickness.step,
    ),
    outerGap: roundToStep(
      clamp(merged.outerGap, CONFIG_BOUNDS.outerGap.min, CONFIG_BOUNDS.outerGap.max),
      CONFIG_BOUNDS.outerGap.step,
    ),
    outerOpacity: roundToStep(
      clamp(merged.outerOpacity, CONFIG_BOUNDS.outerOpacity.min, CONFIG_BOUNDS.outerOpacity.max),
      CONFIG_BOUNDS.outerOpacity.step,
    ),
    movementError: Boolean(merged.movementError),
    firingError: Boolean(merged.firingError),
  };
}

export function resolveCrosshairHex(config: CrosshairConfig): string {
  if (config.colorPreset === 'custom') {
    return normalizeHexColor(config.customHex, DEFAULT_CONFIG.customHex);
  }
  return COLOR_PALETTE[config.colorPreset];
}

export function hexToRgb(hex: string): RgbColor {
  const safe = normalizeHexColor(hex, '#00FF00').slice(1);
  return {
    r: parseInt(safe.slice(0, 2), 16),
    g: parseInt(safe.slice(2, 4), 16),
    b: parseInt(safe.slice(4, 6), 16),
  };
}

export function rgbToHex(rgb: RgbColor): string {
  const toByte = (v: number): string =>
    Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0').toUpperCase();
  return `#${toByte(rgb.r)}${toByte(rgb.g)}${toByte(rgb.b)}`;
}

export function detectColorPresetFromHex(hex: string): ColorPresetId {
  const normalized = normalizeHexColor(hex, '#00FF00');
  for (const key of Object.keys(COLOR_PALETTE) as Exclude<ColorPresetId, 'custom'>[]) {
    if (COLOR_PALETTE[key] === normalized) return key;
  }
  return 'custom';
}

export function getPresetConfig(id: PresetId): CrosshairConfig {
  const found = CROSSHAIR_PRESETS.find((preset) => preset.id === id);
  return clampConfig(found ? found.config : DEFAULT_CONFIG);
}

/**
 * Pure geometry builder shared by the live preview stage and standalone SVG exporter.
 * Coordinates are centered at (0, 0) in logical crosshair pixels (scaled by `scale`).
 * Negative innerGap intentionally pulls opposing ticks inward to allow closed-dot crosses.
 */
export function buildCrosshairGeometry(
  rawConfig: CrosshairConfig,
  options?: { spreadOffset?: number; scale?: number },
): CrosshairGeometry {
  const config = clampConfig(rawConfig);
  const scale = clamp(options?.scale ?? 1, 0.25, 10);
  const spreadOffset = clamp(options?.spreadOffset ?? 0, 0, 24);
  const fillHex = resolveCrosshairHex(config);
  const outlineHex = '#000000';

  const outlines: CrosshairRect[] = [];
  const fills: CrosshairRect[] = [];

  const pushRect = (
    id: string,
    x: number,
    y: number,
    width: number,
    height: number,
    opacity: number,
  ): void => {
    if (width <= 0 || height <= 0 || opacity <= 0) return;
    if (config.outlineEnabled && config.outlineOpacity > 0 && config.outlineThickness > 0) {
      const ot = config.outlineThickness * scale;
      outlines.push({
        id: `${id}-outline`,
        x: x - ot,
        y: y - ot,
        width: width + ot * 2,
        height: height + ot * 2,
        fill: outlineHex,
        opacity: config.outlineOpacity,
      });
    }
    fills.push({
      id,
      x,
      y,
      width,
      height,
      fill: fillHex,
      opacity,
    });
  };

  // Scale CS-like logical gap units into crisp preview pixels.
  // Negative gap allows ticks to overlap or meet tightly around (0, 0).
  const innerOffset = Math.max(0, 4 + config.innerGap + spreadOffset);
  const outerOffset = Math.max(0, 4 + config.outerGap + spreadOffset * 1.45);

  if (config.outerEnabled && config.outerLength > 0 && config.outerOpacity > 0) {
    const len = config.outerLength * 2 * scale;
    const th = config.outerThickness * scale;
    const off = outerOffset * scale;
    if (!config.tShape) {
      pushRect('outer-top', -th / 2, -off - len, th, len, config.outerOpacity);
    }
    pushRect('outer-bottom', -th / 2, off, th, len, config.outerOpacity);
    pushRect('outer-left', -off - len, -th / 2, len, th, config.outerOpacity);
    pushRect('outer-right', off, -th / 2, len, th, config.outerOpacity);
  }

  if (config.innerEnabled && config.innerLength > 0 && config.opacity > 0) {
    const len = config.innerLength * 2 * scale;
    const th = config.innerThickness * scale;
    const off = innerOffset * scale;
    if (!config.tShape) {
      pushRect('inner-top', -th / 2, -off - len, th, len, config.opacity);
    }
    pushRect('inner-bottom', -th / 2, off, th, len, config.opacity);
    pushRect('inner-left', -off - len, -th / 2, len, th, config.opacity);
    pushRect('inner-right', off, -th / 2, len, th, config.opacity);
  }

  if (config.dotEnabled && config.dotSize > 0 && config.dotOpacity > 0) {
    const d = config.dotSize * scale;
    pushRect('center-dot', -d / 2, -d / 2, d, d, config.dotOpacity);
  }

  return {
    fillHex,
    outlineHex,
    outlines,
    fills,
    spreadOffset,
    effectiveGap: innerOffset,
    effectiveOuterGap: outerOffset,
  };
}

function fmtNum(value: number, decimals = 1): string {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(value * factor) / factor;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(decimals).replace(/0+$/, '');
}

function mapCs2ColorIndex(config: CrosshairConfig): number {
  switch (config.colorPreset) {
    case 'red':
      return 0;
    case 'green':
      return 1;
    case 'yellow':
      return 2;
    case 'cyan':
      return 4;
    case 'white':
    case 'pink':
    case 'custom':
    default:
      return 5;
  }
}

export function generateCs2Commands(rawConfig: CrosshairConfig): string {
  const config = clampConfig(rawConfig);
  const hex = resolveCrosshairHex(config);
  const rgb = hexToRgb(hex);
  const colorIdx = mapCs2ColorIndex(config);
  const alphaByte = Math.round(config.opacity * 255);
  const cs2Size = config.innerEnabled ? config.innerLength : 0;
  const lines = [
    'cl_crosshairstyle 4',
    `cl_crosshairsize ${fmtNum(cs2Size, 1)}`,
    `cl_crosshairthickness ${fmtNum(config.innerThickness, 1)}`,
    `cl_crosshairgap ${fmtNum(config.innerGap, 1)}`,
    `cl_crosshair_drawoutline ${config.outlineEnabled ? 1 : 0}`,
    `cl_crosshair_outlinethickness ${fmtNum(config.outlineThickness, 1)}`,
    `cl_crosshairdot ${config.dotEnabled ? 1 : 0}`,
    `cl_crosshair_t ${config.tShape ? 1 : 0}`,
    'cl_crosshairusealpha 1',
    `cl_crosshairalpha ${alphaByte}`,
    `cl_crosshaircolor ${colorIdx}`,
    `cl_crosshaircolor_r ${rgb.r}`,
    `cl_crosshaircolor_g ${rgb.g}`,
    `cl_crosshaircolor_b ${rgb.b}`,
    'cl_crosshairgap_useweaponvalue 0',
    `cl_crosshair_recoil ${config.firingError ? 1 : 0}`,
    'cl_crosshair_sniper_width 1',
  ];
  return lines.join('\n');
}

/**
 * Encodes a CrosshairConfig into a real 18-byte bit-packed CS2 share code
 * (`CSGO-xxxxx-xxxxx-xxxxx-xxxxx-xxxxx`) using Valve's 57-character dictionary
 * and modulo-256 byte checksum.
 */
export function encodeCs2ShareCode(rawConfig: CrosshairConfig): string {
  const config = clampConfig(rawConfig);
  const rgb = hexToRgb(resolveCrosshairHex(config));
  const colorIdx = mapCs2ColorIndex(config);
  const style = 4;
  const lengthRaw = config.innerEnabled ? config.innerLength : 0;
  const alphaByte = Math.round(config.opacity * 255);
  const gapSigned = Math.round(clamp(config.innerGap * 10, -128, 127)) & 0xff;
  const outlineRaw = Math.round(clamp(config.outlineThickness * 2, 0, 255)) & 0xff;
  const splitDistance = Math.round(clamp(config.outerGap, 0, 127)) & 0x7f;
  const innerSplitAlpha = Math.round(clamp(config.opacity * 10, 0, 15)) & 0x0f;
  const outerSplitAlpha = Math.round(clamp(config.outerOpacity * 10, 0, 15)) & 0x0f;
  const splitSizeRatio = Math.round(clamp(config.outerLength, 0, 15)) & 0x0f;
  const thicknessByte = Math.round(clamp(config.innerThickness * 10, 0, 255)) & 0xff;
  const lengthByte = Math.round(clamp(lengthRaw * 10, 0, 255)) & 0xff;

  const bytes = new Uint8Array(18);
  bytes[1] = 0x01;
  bytes[2] = gapSigned;
  bytes[3] = outlineRaw;
  bytes[4] = rgb.r & 0xff;
  bytes[5] = rgb.g & 0xff;
  bytes[6] = rgb.b & 0xff;
  bytes[7] = alphaByte & 0xff;
  bytes[8] = splitDistance | ((config.firingError ? 1 : 0) << 7);
  bytes[9] = gapSigned;
  bytes[10] = (colorIdx & 0x07) | ((config.outlineEnabled ? 1 : 0) << 3) | (innerSplitAlpha << 4);
  bytes[11] = outerSplitAlpha | (splitSizeRatio << 4);
  bytes[12] = thicknessByte;
  bytes[13] =
    ((style & 0x07) << 1) |
    ((config.dotEnabled ? 1 : 0) << 4) |
    (0 << 5) |
    (1 << 6) |
    ((config.tShape ? 1 : 0) << 7);
  bytes[14] = lengthByte;
  bytes[15] = Math.round(clamp(config.dotSize * 10, 0, 255)) & 0xff;
  bytes[16] = Math.round(clamp(config.outlineOpacity * 255, 0, 255)) & 0xff;
  bytes[17] =
    (config.innerEnabled ? 1 : 0) |
    ((config.outerEnabled ? 1 : 0) << 1) |
    ((config.movementError ? 1 : 0) << 2);

  let sum = 0;
  for (let i = 1; i < bytes.length; i += 1) {
    sum = (sum + bytes[i]) & 0xff;
  }
  bytes[0] = sum;

  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }

  let big = BigInt(`0x${hex}`);
  const base = BigInt(CS2_SHARECODE_DICTIONARY.length);
  let encoded = '';
  for (let i = 0; i < 25; i += 1) {
    const rem = Number(big % base);
    encoded += CS2_SHARECODE_DICTIONARY[rem];
    big /= base;
  }

  return `CSGO-${encoded.slice(0, 5)}-${encoded.slice(5, 10)}-${encoded.slice(10, 15)}-${encoded.slice(15, 20)}-${encoded.slice(20, 25)}`;
}

/**
 * Decodes and validates a bit-packed CS2 share code (`CSGO-xxxxx-xxxxx-xxxxx-xxxxx-xxxxx`).
 */
export function decodeCs2ShareCode(rawCode: string): DecodeShareCodeResult {
  const code = rawCode.trim();
  if (!CS2_CODE_RE.test(code)) {
    return { ok: false, error: 'format' };
  }

  const chars = code.slice(5).replaceAll('-', '');
  let big = 0n;
  const base = BigInt(CS2_SHARECODE_DICTIONARY.length);
  for (let i = chars.length - 1; i >= 0; i -= 1) {
    const idx = CS2_SHARECODE_DICTIONARY.indexOf(chars[i]);
    if (idx === -1) {
      return { ok: false, error: 'dictionary' };
    }
    big = big * base + BigInt(idx);
  }

  const hex = big.toString(16).padStart(36, '0');
  if (hex.length > 36) {
    return { ok: false, error: 'format' };
  }

  const bytes = new Uint8Array(18);
  for (let i = 0; i < 18; i += 1) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }

  let sum = 0;
  for (let i = 1; i < bytes.length; i += 1) {
    sum = (sum + bytes[i]) & 0xff;
  }
  if (bytes[0] !== sum) {
    return { ok: false, error: 'checksum' };
  }

  const rawGap = bytes[2] > 127 ? bytes[2] - 256 : bytes[2];
  const gap = rawGap / 10;
  const outlineThickness = bytes[3] / 2;
  const hexColor = rgbToHex({ r: bytes[4], g: bytes[5], b: bytes[6] });
  const opacity = Math.round((bytes[7] / 255) * 20) / 20;
  const splitDistance = bytes[8] & 0x7f;
  const firingError = Boolean((bytes[8] >> 7) & 1);
  const colorIdx = bytes[10] & 0x07;
  const outlineEnabled = Boolean((bytes[10] >> 3) & 1);
  const outerOpacity = Math.round(((bytes[11] & 0x0f) / 10) * 20) / 20;
  const outerLength = (bytes[11] >> 4) & 0x0f;
  const innerThickness = bytes[12] / 10;
  const rawStyle = (bytes[13] >> 1) & 0x07;
  const dotEnabled = Boolean((bytes[13] >> 4) & 1);
  const tShape = Boolean((bytes[13] >> 7) & 1);
  const innerLength = bytes[14] / 10;
  const dotSize = bytes[15] > 0 ? bytes[15] / 10 : DEFAULT_CONFIG.dotSize;
  const outlineOpacity =
    bytes[16] > 0 ? Math.round((bytes[16] / 255) * 20) / 20 : DEFAULT_CONFIG.outlineOpacity;
  const flags = bytes[17];
  const innerEnabled = flags > 0 ? Boolean(flags & 1) : innerLength > 0;
  const outerEnabled = flags > 0 ? Boolean((flags >> 1) & 1) : false;
  const movementError = flags > 0 ? Boolean((flags >> 2) & 1) : false;

  let colorPreset: ColorPresetId = detectColorPresetFromHex(hexColor);
  if (colorPreset === 'custom') {
    if (colorIdx === 0) colorPreset = 'red';
    else if (colorIdx === 1) colorPreset = 'green';
    else if (colorIdx === 2) colorPreset = 'yellow';
    else if (colorIdx === 4) colorPreset = 'cyan';
  }

  return {
    ok: true,
    rawStyle,
    checksumValid: true,
    config: clampConfig({
      innerEnabled,
      innerLength,
      innerThickness,
      innerGap: gap,
      opacity,
      outlineEnabled,
      outlineThickness: outlineThickness > 0 ? outlineThickness : 1,
      outlineOpacity,
      dotEnabled,
      dotSize,
      tShape,
      colorPreset,
      customHex: hexColor,
      outerEnabled,
      outerLength: outerLength > 0 ? outerLength : DEFAULT_CONFIG.outerLength,
      outerGap: splitDistance > 0 ? splitDistance : DEFAULT_CONFIG.outerGap,
      outerOpacity,
      movementError,
      firingError,
    }),
  };
}

function mapValorantColor(config: CrosshairConfig): { code: number; custom?: string } {
  switch (config.colorPreset) {
    case 'white':
      return { code: 0 };
    case 'green':
      return { code: 1 };
    case 'yellow':
      return { code: 4 };
    case 'cyan':
      return { code: 5 };
    case 'pink':
      return { code: 6 };
    case 'red':
      return { code: 7 };
    case 'custom': {
      const clean = normalizeHexColor(config.customHex, DEFAULT_CONFIG.customHex).slice(1);
      return { code: 8, custom: `${clean}FF` };
    }
  }
}

export function generateValorantCode(rawConfig: CrosshairConfig): string {
  const config = clampConfig(rawConfig);
  const parts: string[] = ['0', 'P'];
  const valColor = mapValorantColor(config);
  parts.push('c', String(valColor.code));
  if (valColor.custom) {
    parts.push('u', valColor.custom);
  }

  if (!config.outlineEnabled) {
    parts.push('h', '0');
  } else {
    parts.push('t', String(Math.round(clamp(config.outlineThickness, 1, 6))));
    parts.push('o', fmtNum(config.outlineOpacity, 2));
  }

  if (config.dotEnabled) {
    parts.push('d', '1');
    parts.push('z', fmtNum(clamp(config.dotSize, 1, 6), 1));
    parts.push('a', fmtNum(config.dotOpacity, 2));
  }

  if (!config.innerEnabled || config.innerLength <= 0) {
    parts.push('0b', '0');
  } else {
    const valGap = Math.round(clamp(config.innerGap, 0, 20));
    parts.push('0t', String(Math.round(clamp(config.innerThickness, 1, 10))));
    parts.push('0l', String(Math.round(clamp(config.innerLength * 2, 0, 20))));
    parts.push('0o', String(valGap));
    parts.push('0a', fmtNum(config.opacity, 2));
    parts.push('0f', config.firingError ? '1' : '0');
    if (config.movementError) {
      parts.push('0m', '1');
    }
  }

  if (!config.outerEnabled || config.outerLength <= 0) {
    parts.push('1b', '0');
  } else {
    parts.push('1t', String(Math.round(clamp(config.outerThickness, 1, 10))));
    parts.push('1l', String(Math.round(clamp(config.outerLength * 2, 0, 10))));
    parts.push('1o', String(Math.round(clamp(config.outerGap, 0, 40))));
    parts.push('1a', fmtNum(config.outerOpacity, 2));
    parts.push('1m', config.movementError ? '1' : '0');
    parts.push('1f', config.firingError ? '1' : '0');
  }

  return parts.join(';');
}

export function generateSvgOverlay(rawConfig: CrosshairConfig, size = 128): string {
  const safeSize = Math.round(clamp(size, 64, 512));
  const half = safeSize / 2;
  const geom = buildCrosshairGeometry(rawConfig, { spreadOffset: 0, scale: 1 });

  const rectToXml = (r: CrosshairRect): string =>
    `  <rect x="${fmtNum(r.x, 2)}" y="${fmtNum(r.y, 2)}" width="${fmtNum(r.width, 2)}" height="${fmtNum(r.height, 2)}" fill="${r.fill}" fill-opacity="${fmtNum(r.opacity, 2)}" shape-rendering="crispEdges" />`;

  const body = [...geom.outlines.map(rectToXml), ...geom.fills.map(rectToXml)].join('\n');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${safeSize}" height="${safeSize}" viewBox="${-half} ${-half} ${safeSize} ${safeSize}">`,
    body,
    '</svg>',
  ].join('\n');
}

/**
 * Computes WCAG 2.1 relative luminance (0.0 to 1.0) from an sRGB hex color.
 */
export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const linearize = (channel: number): number => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

/**
 * Computes WCAG 2.1 contrast ratio (1.0 to 21.0) between two sRGB hex colors.
 */
export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

function blendHex(fgHex: string, bgHex: string, alpha: number): string {
  const a = clamp(alpha, 0, 1);
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  return rgbToHex({
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
  });
}

function classifyContrast(effectiveRatio: number): { status: ContrastStatus; score: number } {
  if (effectiveRatio >= 7) return { status: 'excellent', score: 100 };
  if (effectiveRatio >= 4.5) {
    const score = Math.round(80 + ((effectiveRatio - 4.5) / 2.5) * 19);
    return { status: 'good', score: Math.min(99, score) };
  }
  if (effectiveRatio >= 2.5) {
    const score = Math.round(45 + ((effectiveRatio - 2.5) / 2) * 34);
    return { status: 'caution', score: Math.min(79, score) };
  }
  const score = Math.round(((effectiveRatio - 1) / 1.5) * 44);
  return { status: 'poor', score: Math.max(0, Math.min(44, score)) };
}

/**
 * Evaluates crosshair legibility across all 5 tactical lighting backdrops.
 * Factors in core color alpha blending and black outline edge contrast.
 */
export function analyzeContrastAllMaps(rawConfig: CrosshairConfig): MapContrastResult[] {
  const config = clampConfig(rawConfig);
  const fillHex = resolveCrosshairHex(config);
  const coreAlpha = config.innerEnabled
    ? config.opacity
    : config.dotEnabled
      ? config.dotOpacity
      : config.outerEnabled
        ? config.outerOpacity
        : 0;

  return BACKDROPS.map((backdrop) => {
    const blendedFill = blendHex(fillHex, backdrop.sampleHex, coreAlpha);
    const fillRatio = getContrastRatio(blendedFill, backdrop.sampleHex);

    const hasOutline = config.outlineEnabled && config.outlineOpacity > 0;
    const blendedOutline = hasOutline
      ? blendHex('#000000', backdrop.sampleHex, config.outlineOpacity)
      : backdrop.sampleHex;
    const outlineRatio = hasOutline ? getContrastRatio(blendedOutline, backdrop.sampleHex) : 1;

    // Outline significantly improves real in-game figure/ground separation when strong.
    const effectiveRatio = hasOutline
      ? Math.round(Math.max(fillRatio, outlineRatio * 0.92 + fillRatio * 0.08) * 100) / 100
      : fillRatio;

    const { status, score } = classifyContrast(effectiveRatio);
    const warning = fillRatio < 2.2 && (!hasOutline || outlineRatio < 4.5);

    return {
      backdropId: backdrop.id,
      sampleHex: backdrop.sampleHex,
      fillRatio,
      outlineRatio,
      effectiveRatio,
      score,
      status,
      warning,
    };
  });
}

export function buildExportFileContent(
  config: CrosshairConfig,
  tab: ExportTabId,
): { text: string; filename: string; mimeType: string } {
  if (tab === 'cs2') {
    return {
      text: generateCs2Commands(config),
      filename: 'cs2-crosshair.cfg',
      mimeType: 'text/plain',
    };
  }
  if (tab === 'valorant') {
    return {
      text: generateValorantCode(config),
      filename: 'valorant-crosshair.txt',
      mimeType: 'text/plain',
    };
  }
  return {
    text: generateSvgOverlay(config, 128),
    filename: 'crosshair-overlay.svg',
    mimeType: 'image/svg+xml',
  };
}
