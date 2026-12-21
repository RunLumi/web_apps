export type FrameId =
  | 'macos-light'
  | 'macos-dark'
  | 'glass'
  | 'phone'
  | 'tablet'
  | 'plain';

export type AspectRatioId = 'auto' | '16:9' | 'og' | '4:3' | '1:1' | '9:16';

export type BackdropMode = 'gradient' | 'solid' | 'transparent';

export type GradientPresetId =
  | 'aurora'
  | 'sunset'
  | 'ocean'
  | 'matcha'
  | 'obsidian'
  | 'lavender'
  | 'citrus'
  | 'mono';

export type ExportFormat = 'image/png' | 'image/webp' | 'image/jpeg';

export type ExportScale = 1 | 2 | 3;

export type FrameSpec = {
  id: FrameId;
  hasUrlBar: boolean;
  isDarkChrome: boolean;
  coverFit: boolean;
  /** Chrome or bezel sizes expressed as fractions of the framed width/height. */
  chromeTopRatio: number;
  bezelXRatio: number;
  bezelTopRatio: number;
  bezelBottomRatio: number;
  /** Minimum outer aspect ratio width/height for realistic device proportions (optional). */
  preferredAspect: number | null;
  defaultInnerRadius: number;
};

export type AspectPreset = {
  id: AspectRatioId;
  width: number;
  height: number;
};

export type GradientStop = {
  x: number;
  y: number;
  radius: number;
  color: string;
};

export type GradientPreset = {
  id: GradientPresetId;
  angleDeg: number;
  baseStops: readonly [string, string, string];
  meshBlobs: readonly [GradientStop, GradientStop];
  captionTone: 'light' | 'dark';
  cssPreview: string;
};

export type MockupSettings = {
  frame: FrameId;
  aspect: AspectRatioId;
  backdropMode: BackdropMode;
  gradientId: GradientPresetId;
  solidHex: string;
  paddingPct: number;
  radiusPx: number;
  shadowPct: number;
  grainEnabled: boolean;
  scalePct: number;
  offsetXPct: number;
  offsetYPct: number;
  tiltDeg: number;
  urlText: string;
  headlineText: string;
  badgeText: string;
  exportScale: ExportScale;
  exportFormat: ExportFormat;
  qualityPct: number;
};

export type ShadowLayer = {
  blur: number;
  offsetY: number;
  alpha: number;
};

export type MockupLayout = {
  canvasWidth: number;
  canvasHeight: number;
  exportWidth: number;
  exportHeight: number;
  effectiveScale: number;
  wasCapped: boolean;
  paddingX: number;
  paddingY: number;
  captionBandHeight: number;
  captionCenterY: number;
  deviceX: number;
  deviceY: number;
  deviceWidth: number;
  deviceHeight: number;
  frameRadius: number;
  chromeTopHeight: number;
  bezelX: number;
  bezelTop: number;
  bezelBottom: number;
  screenX: number;
  screenY: number;
  screenWidth: number;
  screenHeight: number;
  screenRadius: number;
  drawX: number;
  drawY: number;
  drawWidth: number;
  drawHeight: number;
  screenshotScaleRatio: number;
  shadowLayers: ShadowLayer[];
};

export const DEMO_WIDTH = 1440;
export const DEMO_HEIGHT = 900;
export const DEMO_PHONE_WIDTH = 780;
export const DEMO_PHONE_HEIGHT = 1688;
export const DEMO_FILENAME = 'runlumi-dashboard-demo.png';

export const DEFAULT_URL_TEXT = 'runlumi.app/dashboard';
export const DEFAULT_SOLID_HEX = '#1E293B';

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_CANVAS_EDGE = 4800;
export const MIN_CANVAS_DIM = 320;
export const AUTO_BASE_LONG_EDGE = 1600;

export const MAX_URL_LENGTH = 90;
export const MAX_HEADLINE_LENGTH = 64;
export const MAX_BADGE_LENGTH = 28;

export const MIN_PADDING_PCT = 4;
export const MAX_PADDING_PCT = 24;
export const DEFAULT_PADDING_PCT = 10;

export const MIN_RADIUS_PX = 0;
export const MAX_RADIUS_PX = 40;
export const DEFAULT_RADIUS_PX = 16;

export const MIN_SHADOW_PCT = 0;
export const MAX_SHADOW_PCT = 100;
export const DEFAULT_SHADOW_PCT = 62;

export const MIN_SCALE_PCT = 65;
export const MAX_SCALE_PCT = 115;
export const DEFAULT_SCALE_PCT = 100;

export const MIN_OFFSET_PCT = -20;
export const MAX_OFFSET_PCT = 20;
export const DEFAULT_OFFSET_X_PCT = 0;
export const DEFAULT_OFFSET_Y_PCT = 0;

export const MIN_TILT_DEG = -8;
export const MAX_TILT_DEG = 8;
export const DEFAULT_TILT_DEG = 0;

export const MIN_QUALITY_PCT = 40;
export const MAX_QUALITY_PCT = 100;
export const DEFAULT_QUALITY_PCT = 92;

export const ACCEPTED_IMAGE_MIMES: readonly string[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
];

export const ACCEPTED_IMAGE_EXTENSIONS: readonly string[] = [
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
];

export const EXPORT_SCALES: readonly ExportScale[] = [1, 2, 3];

export const EXPORT_FORMATS: readonly ExportFormat[] = [
  'image/png',
  'image/webp',
  'image/jpeg',
];

export const FRAME_PRESETS: readonly FrameSpec[] = [
  {
    id: 'macos-light',
    hasUrlBar: true,
    isDarkChrome: false,
    coverFit: false,
    chromeTopRatio: 0.048,
    bezelXRatio: 0,
    bezelTopRatio: 0,
    bezelBottomRatio: 0,
    preferredAspect: null,
    defaultInnerRadius: 14,
  },
  {
    id: 'macos-dark',
    hasUrlBar: true,
    isDarkChrome: true,
    coverFit: false,
    chromeTopRatio: 0.048,
    bezelXRatio: 0,
    bezelTopRatio: 0,
    bezelBottomRatio: 0,
    preferredAspect: null,
    defaultInnerRadius: 14,
  },
  {
    id: 'glass',
    hasUrlBar: false,
    isDarkChrome: false,
    coverFit: false,
    chromeTopRatio: 0,
    bezelXRatio: 0.022,
    bezelTopRatio: 0.022,
    bezelBottomRatio: 0.022,
    preferredAspect: null,
    defaultInnerRadius: 18,
  },
  {
    id: 'phone',
    hasUrlBar: false,
    isDarkChrome: true,
    coverFit: true,
    chromeTopRatio: 0,
    bezelXRatio: 0.044,
    bezelTopRatio: 0.026,
    bezelBottomRatio: 0.026,
    preferredAspect: 9 / 19.5,
    defaultInnerRadius: 34,
  },
  {
    id: 'tablet',
    hasUrlBar: false,
    isDarkChrome: true,
    coverFit: true,
    chromeTopRatio: 0,
    bezelXRatio: 0.036,
    bezelTopRatio: 0.042,
    bezelBottomRatio: 0.042,
    preferredAspect: 4 / 3,
    defaultInnerRadius: 20,
  },
  {
    id: 'plain',
    hasUrlBar: false,
    isDarkChrome: false,
    coverFit: false,
    chromeTopRatio: 0,
    bezelXRatio: 0,
    bezelTopRatio: 0,
    bezelBottomRatio: 0,
    preferredAspect: null,
    defaultInnerRadius: 16,
  },
];

export const ASPECT_PRESETS: readonly AspectPreset[] = [
  { id: 'auto', width: 0, height: 0 },
  { id: '16:9', width: 1600, height: 900 },
  { id: 'og', width: 1200, height: 630 },
  { id: '4:3', width: 1440, height: 1080 },
  { id: '1:1', width: 1200, height: 1200 },
  { id: '9:16', width: 1080, height: 1920 },
];

export const GRADIENT_PRESETS: readonly GradientPreset[] = [
  {
    id: 'aurora',
    angleDeg: 135,
    baseStops: ['#312E81', '#5B21B6', '#0E7490'],
    meshBlobs: [
      { x: 0.18, y: 0.16, radius: 0.62, color: 'rgba(129, 140, 248, 0.58)' },
      { x: 0.86, y: 0.84, radius: 0.58, color: 'rgba(34, 211, 238, 0.46)' },
    ],
    captionTone: 'light',
    cssPreview: 'linear-gradient(135deg, #312E81 0%, #5B21B6 50%, #0E7490 100%)',
  },
  {
    id: 'sunset',
    angleDeg: 135,
    baseStops: ['#FF9A8B', '#FF6A88', '#FF99AC'],
    meshBlobs: [
      { x: 0.22, y: 0.18, radius: 0.6, color: 'rgba(254, 215, 170, 0.72)' },
      { x: 0.82, y: 0.8, radius: 0.62, color: 'rgba(190, 24, 93, 0.34)' },
    ],
    captionTone: 'dark',
    cssPreview: 'linear-gradient(135deg, #FF9A8B 0%, #FF6A88 52%, #FF99AC 100%)',
  },
  {
    id: 'ocean',
    angleDeg: 140,
    baseStops: ['#0F172A', '#0369A1', '#38BDF8'],
    meshBlobs: [
      { x: 0.82, y: 0.16, radius: 0.56, color: 'rgba(186, 230, 253, 0.52)' },
      { x: 0.14, y: 0.86, radius: 0.64, color: 'rgba(15, 118, 110, 0.42)' },
    ],
    captionTone: 'light',
    cssPreview: 'linear-gradient(140deg, #0F172A 0%, #0369A1 55%, #38BDF8 100%)',
  },
  {
    id: 'matcha',
    angleDeg: 130,
    baseStops: ['#D9F99D', '#86EFAC', '#CCFBF1'],
    meshBlobs: [
      { x: 0.16, y: 0.2, radius: 0.58, color: 'rgba(254, 249, 195, 0.78)' },
      { x: 0.86, y: 0.82, radius: 0.56, color: 'rgba(20, 184, 166, 0.36)' },
    ],
    captionTone: 'dark',
    cssPreview: 'linear-gradient(130deg, #D9F99D 0%, #86EFAC 52%, #CCFBF1 100%)',
  },
  {
    id: 'obsidian',
    angleDeg: 145,
    baseStops: ['#090D16', '#181C2B', '#272E44'],
    meshBlobs: [
      { x: 0.5, y: 0.08, radius: 0.68, color: 'rgba(99, 102, 241, 0.26)' },
      { x: 0.86, y: 0.9, radius: 0.5, color: 'rgba(56, 189, 248, 0.18)' },
    ],
    captionTone: 'light',
    cssPreview: 'linear-gradient(145deg, #090D16 0%, #181C2B 55%, #272E44 100%)',
  },
  {
    id: 'lavender',
    angleDeg: 135,
    baseStops: ['#E0E7FF', '#DDD6FE', '#FCE7F3'],
    meshBlobs: [
      { x: 0.2, y: 0.82, radius: 0.6, color: 'rgba(165, 180, 252, 0.58)' },
      { x: 0.82, y: 0.2, radius: 0.54, color: 'rgba(249, 168, 212, 0.5)' },
    ],
    captionTone: 'dark',
    cssPreview: 'linear-gradient(135deg, #E0E7FF 0%, #DDD6FE 50%, #FCE7F3 100%)',
  },
  {
    id: 'citrus',
    angleDeg: 135,
    baseStops: ['#FDE68A', '#FDBA74', '#FB7185'],
    meshBlobs: [
      { x: 0.15, y: 0.15, radius: 0.58, color: 'rgba(255, 251, 235, 0.68)' },
      { x: 0.88, y: 0.88, radius: 0.58, color: 'rgba(234, 88, 12, 0.34)' },
    ],
    captionTone: 'dark',
    cssPreview: 'linear-gradient(135deg, #FDE68A 0%, #FDBA74 52%, #FB7185 100%)',
  },
  {
    id: 'mono',
    angleDeg: 135,
    baseStops: ['#F8FAFC', '#E2E8F0', '#CBD5E1'],
    meshBlobs: [
      { x: 0.24, y: 0.12, radius: 0.62, color: 'rgba(255, 255, 255, 0.82)' },
      { x: 0.82, y: 0.86, radius: 0.54, color: 'rgba(148, 163, 184, 0.34)' },
    ],
    captionTone: 'dark',
    cssPreview: 'linear-gradient(135deg, #F8FAFC 0%, #E2E8F0 55%, #CBD5E1 100%)',
  },
];

export const DEFAULT_SETTINGS: MockupSettings = {
  frame: 'macos-light',
  aspect: '16:9',
  backdropMode: 'gradient',
  gradientId: 'aurora',
  solidHex: DEFAULT_SOLID_HEX,
  paddingPct: DEFAULT_PADDING_PCT,
  radiusPx: DEFAULT_RADIUS_PX,
  shadowPct: DEFAULT_SHADOW_PCT,
  grainEnabled: true,
  scalePct: DEFAULT_SCALE_PCT,
  offsetXPct: DEFAULT_OFFSET_X_PCT,
  offsetYPct: DEFAULT_OFFSET_Y_PCT,
  tiltDeg: DEFAULT_TILT_DEG,
  urlText: DEFAULT_URL_TEXT,
  headlineText: '',
  badgeText: '',
  exportScale: 2,
  exportFormat: 'image/png',
  qualityPct: DEFAULT_QUALITY_PCT,
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function getFrameSpec(id: FrameId): FrameSpec {
  return FRAME_PRESETS.find((f) => f.id === id) ?? FRAME_PRESETS[0];
}

export function getAspectPreset(id: AspectRatioId): AspectPreset {
  return ASPECT_PRESETS.find((a) => a.id === id) ?? ASPECT_PRESETS[0];
}

export function getGradientPreset(id: GradientPresetId): GradientPreset {
  return GRADIENT_PRESETS.find((g) => g.id === id) ?? GRADIENT_PRESETS[0];
}

export function isBrowserFrame(id: FrameId): boolean {
  return getFrameSpec(id).hasUrlBar;
}

export function shouldUseCoverFit(id: FrameId): boolean {
  return getFrameSpec(id).coverFit;
}

export function isValidHexColor(raw: string): boolean {
  const trimmed = raw.trim();
  return /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed);
}

export function normalizeHexColor(raw: string, fallback = DEFAULT_SOLID_HEX): string {
  const trimmed = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(trimmed)) {
    const expanded = trimmed
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return `#${expanded.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) {
    return `#${trimmed.toUpperCase()}`;
  }
  return fallback.toUpperCase();
}

export function hexLuminance(hex: string): number {
  const normalized = normalizeHexColor(hex, '#000000').slice(1);
  const r = parseInt(normalized.slice(0, 2), 16) / 255;
  const g = parseInt(normalized.slice(2, 4), 16) / 255;
  const b = parseInt(normalized.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function resolveCaptionTone(
  backdropMode: BackdropMode,
  gradientId: GradientPresetId,
  solidHex: string,
): 'light' | 'dark' {
  if (backdropMode === 'gradient') {
    return getGradientPreset(gradientId).captionTone;
  }
  if (backdropMode === 'solid') {
    return hexLuminance(solidHex) > 0.48 ? 'dark' : 'light';
  }
  return 'dark';
}

export function sanitizeUrlDisplay(raw: string): string {
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  return cleaned.slice(0, MAX_URL_LENGTH);
}

export function sanitizeCaptionText(raw: string, maxLength: number): string {
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}

export function validateImageFileMeta(
  fileName: string,
  mimeType: string,
  sizeBytes: number,
): { ok: true } | { ok: false; error: 'empty' | 'too_large' | 'unsupported_type' } {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: 'empty' };
  }
  if (sizeBytes > MAX_FILE_BYTES) {
    return { ok: false, error: 'too_large' };
  }
  const lowerName = fileName.toLowerCase();
  const hasAllowedExt = ACCEPTED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasAllowedMime = ACCEPTED_IMAGE_MIMES.includes(mimeType.toLowerCase());
  if (!hasAllowedMime && !hasAllowedExt) {
    return { ok: false, error: 'unsupported_type' };
  }
  return { ok: true };
}

export function computeShadowLayers(shadowPct: number, canvasMinEdge: number): ShadowLayer[] {
  const strength = clamp(shadowPct, MIN_SHADOW_PCT, MAX_SHADOW_PCT) / 100;
  if (strength <= 0.001) return [];
  const unit = Math.max(240, canvasMinEdge) / 900;
  return [
    {
      blur: Math.round(unit * (14 + 34 * strength)),
      offsetY: Math.round(unit * (6 + 16 * strength)),
      alpha: Number((0.12 + 0.14 * strength).toFixed(3)),
    },
    {
      blur: Math.round(unit * (32 + 64 * strength)),
      offsetY: Math.round(unit * (16 + 34 * strength)),
      alpha: Number((0.16 + 0.2 * strength).toFixed(3)),
    },
    {
      blur: Math.round(unit * (4 + 8 * strength)),
      offsetY: Math.round(unit * (2 + 4 * strength)),
      alpha: Number((0.08 + 0.1 * strength).toFixed(3)),
    },
  ];
}

export function computeScreenshotScaleRatio(
  sourceWidth: number,
  sourceHeight: number,
  drawWidth: number,
  drawHeight: number,
): number {
  const safeSrcW = Math.max(1, sourceWidth);
  const safeSrcH = Math.max(1, sourceHeight);
  return Math.max(drawWidth / safeSrcW, drawHeight / safeSrcH);
}

export function computeMockupLayout(
  sourceWidth: number,
  sourceHeight: number,
  settings: Pick<
    MockupSettings,
    | 'frame'
    | 'aspect'
    | 'paddingPct'
    | 'radiusPx'
    | 'shadowPct'
    | 'scalePct'
    | 'offsetXPct'
    | 'offsetYPct'
    | 'headlineText'
    | 'badgeText'
    | 'exportScale'
  >,
): MockupLayout {
  const srcW = Math.max(1, Math.round(Number.isFinite(sourceWidth) ? sourceWidth : DEMO_WIDTH));
  const srcH = Math.max(1, Math.round(Number.isFinite(sourceHeight) ? sourceHeight : DEMO_HEIGHT));
  const spec = getFrameSpec(settings.frame);
  const aspectPreset = getAspectPreset(settings.aspect);
  const paddingRatio = clamp(settings.paddingPct, MIN_PADDING_PCT, MAX_PADDING_PCT) / 100;
  const scaleRatio = clamp(settings.scalePct, MIN_SCALE_PCT, MAX_SCALE_PCT) / 100;
  const offsetXRatio = clamp(settings.offsetXPct, MIN_OFFSET_PCT, MAX_OFFSET_PCT) / 100;
  const offsetYRatio = clamp(settings.offsetYPct, MIN_OFFSET_PCT, MAX_OFFSET_PCT) / 100;

  const hasHeadline = sanitizeCaptionText(settings.headlineText, MAX_HEADLINE_LENGTH).length > 0;
  const hasBadge = sanitizeCaptionText(settings.badgeText, MAX_BADGE_LENGTH).length > 0;
  const hasCaption = hasHeadline || hasBadge;

  // Determine natural outer aspect ratio of the framed device.
  const screenAspect = spec.preferredAspect ?? srcW / srcH;
  const innerWidthFrac = Math.max(0.5, 1 - spec.bezelXRatio * 2);
  const chromeTopEstimate = spec.chromeTopRatio;
  const innerHeightFrac = Math.max(
    0.5,
    1 - chromeTopEstimate - spec.bezelTopRatio - spec.bezelBottomRatio,
  );
  // outerW / outerH based on fitting inner viewport aspect inside frame chrome/bezels
  const frameOuterAspect = (screenAspect * innerHeightFrac) / innerWidthFrac;

  let canvasWidth: number;
  let canvasHeight: number;

  if (aspectPreset.id === 'auto') {
    const baseScreenW = spec.id === 'phone' ? 520 : spec.id === 'tablet' ? 960 : 1200;
    const baseOuterW = baseScreenW / innerWidthFrac;
    const baseOuterH = baseOuterW / frameOuterAspect;
    const padBase = Math.round(Math.min(baseOuterW, baseOuterH) * paddingRatio * 1.65);
    const captionEst = hasCaption
      ? hasHeadline && hasBadge
        ? Math.round(Math.max(baseOuterW, baseOuterH) * 0.115)
        : Math.round(Math.max(baseOuterW, baseOuterH) * 0.08)
      : 0;
    const rawW = Math.max(MIN_CANVAS_DIM, baseOuterW + padBase * 2);
    const rawH = Math.max(MIN_CANVAS_DIM, baseOuterH + padBase * 2 + captionEst);
    const normalizeScale = AUTO_BASE_LONG_EDGE / Math.max(rawW, rawH);
    canvasWidth = Math.max(MIN_CANVAS_DIM, Math.round(rawW * normalizeScale));
    canvasHeight = Math.max(MIN_CANVAS_DIM, Math.round(rawH * normalizeScale));
  } else {
    canvasWidth = aspectPreset.width;
    canvasHeight = aspectPreset.height;
  }

  const canvasMinEdge = Math.min(canvasWidth, canvasHeight);
  const paddingX = Math.round(canvasWidth * paddingRatio);
  const paddingY = Math.round(canvasHeight * paddingRatio);

  const captionBandHeight = hasCaption
    ? Math.round(canvasHeight * (hasHeadline && hasBadge ? 0.16 : 0.115))
    : 0;
  const captionCenterY = Math.round(paddingY * 0.65 + captionBandHeight * 0.46);

  const availW = Math.max(120, canvasWidth - paddingX * 2);
  const availH = Math.max(120, canvasHeight - paddingY * 2 - captionBandHeight);

  // Fit device outer box inside available area.
  let deviceWidth: number;
  let deviceHeight: number;
  if (availW / availH > frameOuterAspect) {
    deviceHeight = availH;
    deviceWidth = deviceHeight * frameOuterAspect;
  } else {
    deviceWidth = availW;
    deviceHeight = deviceWidth / frameOuterAspect;
  }

  deviceWidth = Math.max(60, Math.round(deviceWidth * scaleRatio));
  deviceHeight = Math.max(60, Math.round(deviceHeight * scaleRatio));

  const bezelX = Math.round(deviceWidth * spec.bezelXRatio);
  const bezelTop = Math.round(deviceHeight * spec.bezelTopRatio);
  const bezelBottom = Math.round(deviceHeight * spec.bezelBottomRatio);
  const chromeTopHeight = spec.hasUrlBar
    ? Math.max(26, Math.round(Math.min(deviceWidth * spec.chromeTopRatio, 54)))
    : 0;

  // Keep screen aspect exact for non-cover frames by syncing outer height to chrome height.
  if (!spec.coverFit && spec.hasUrlBar) {
    const exactScreenW = Math.max(40, deviceWidth - bezelX * 2);
    const exactScreenH = Math.max(40, Math.round(exactScreenW / (srcW / srcH)));
    const candidateH = exactScreenH + chromeTopHeight + bezelTop + bezelBottom;
    const maxAllowedH = Math.round(availH * scaleRatio);
    if (candidateH > maxAllowedH) {
      const shrink = maxAllowedH / candidateH;
      deviceWidth = Math.max(60, Math.round(deviceWidth * shrink));
      deviceHeight = maxAllowedH;
    } else {
      deviceHeight = candidateH;
    }
  }

  const finalChromeTop = spec.hasUrlBar
    ? Math.max(26, Math.round(Math.min(deviceWidth * spec.chromeTopRatio, 54)))
    : 0;
  const finalBezelX = Math.round(deviceWidth * spec.bezelXRatio);
  const finalBezelTop = Math.round(deviceHeight * spec.bezelTopRatio);
  const finalBezelBottom = Math.round(deviceHeight * spec.bezelBottomRatio);

  const stageTop = paddingY + captionBandHeight;
  const stageCenterY = stageTop + availH / 2;
  const deviceX = Math.round((canvasWidth - deviceWidth) / 2 + canvasWidth * offsetXRatio);
  const deviceY = Math.round(stageCenterY - deviceHeight / 2 + canvasHeight * offsetYRatio);

  const screenX = deviceX + finalBezelX;
  const screenY = deviceY + finalChromeTop + finalBezelTop;
  const screenWidth = Math.max(20, deviceWidth - finalBezelX * 2);
  const screenHeight = Math.max(20, deviceHeight - finalChromeTop - finalBezelTop - finalBezelBottom);

  const baseRadius = clamp(settings.radiusPx, MIN_RADIUS_PX, MAX_RADIUS_PX);
  const frameRadius = Math.round(baseRadius * (spec.id === 'phone' ? 1.55 : 1));
  const screenRadius = Math.max(
    0,
    spec.id === 'phone'
      ? Math.round(frameRadius - finalBezelX * 0.72)
      : spec.id === 'tablet'
        ? Math.round(frameRadius * 0.7)
        : spec.id === 'glass'
          ? Math.max(0, Math.round(frameRadius - finalBezelX * 0.65))
          : spec.hasUrlBar
            ? 0
            : frameRadius,
  );

  // Compute screenshot draw rect inside the screen viewport.
  let drawWidth = screenWidth;
  let drawHeight = screenHeight;
  let drawX = screenX;
  let drawY = screenY;
  const srcRatio = srcW / srcH;
  const dstRatio = screenWidth / screenHeight;

  if (spec.coverFit) {
    if (srcRatio > dstRatio) {
      drawHeight = screenHeight;
      drawWidth = Math.round(screenHeight * srcRatio);
      drawX = Math.round(screenX - (drawWidth - screenWidth) / 2);
    } else {
      drawWidth = screenWidth;
      drawHeight = Math.round(screenWidth / srcRatio);
      drawY = Math.round(screenY - (drawHeight - screenHeight) / 2);
    }
  } else {
    if (srcRatio > dstRatio) {
      drawWidth = screenWidth;
      drawHeight = Math.round(screenWidth / srcRatio);
      drawY = Math.round(screenY + (screenHeight - drawHeight) / 2);
    } else {
      drawHeight = screenHeight;
      drawWidth = Math.round(screenHeight * srcRatio);
      drawX = Math.round(screenX + (screenWidth - drawWidth) / 2);
    }
  }

  const desiredLong = Math.max(canvasWidth, canvasHeight) * settings.exportScale;
  const wasCapped = desiredLong > MAX_CANVAS_EDGE;
  const effectiveScale = wasCapped
    ? Number((MAX_CANVAS_EDGE / Math.max(canvasWidth, canvasHeight)).toFixed(4))
    : settings.exportScale;
  const exportWidth = Math.max(1, Math.round(canvasWidth * effectiveScale));
  const exportHeight = Math.max(1, Math.round(canvasHeight * effectiveScale));

  const shadowLayers = computeShadowLayers(settings.shadowPct, canvasMinEdge);
  const screenshotScaleRatio = Number(
    computeScreenshotScaleRatio(srcW, srcH, drawWidth * effectiveScale, drawHeight * effectiveScale).toFixed(2),
  );

  return {
    canvasWidth,
    canvasHeight,
    exportWidth,
    exportHeight,
    effectiveScale,
    wasCapped,
    paddingX,
    paddingY,
    captionBandHeight,
    captionCenterY,
    deviceX,
    deviceY,
    deviceWidth,
    deviceHeight,
    frameRadius,
    chromeTopHeight: finalChromeTop,
    bezelX: finalBezelX,
    bezelTop: finalBezelTop,
    bezelBottom: finalBezelBottom,
    screenX,
    screenY,
    screenWidth,
    screenHeight,
    screenRadius,
    drawX,
    drawY,
    drawWidth,
    drawHeight,
    screenshotScaleRatio,
    shadowLayers,
  };
}

export function getFormatExtension(format: ExportFormat): string {
  if (format === 'image/webp') return 'webp';
  if (format === 'image/jpeg') return 'jpg';
  return 'png';
}

export function buildExportFilename(
  sourceFilename: string,
  frame: FrameId,
  exportScale: number,
  format: ExportFormat,
): string {
  const cleaned = sourceFilename
    .replace(/^.*[\\/]/, '')
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const base = cleaned || 'mockup';
  const ext = getFormatExtension(format);
  const scaleTag = `${Math.max(1, Math.round(exportScale))}x`;
  return `${base}-${frame}-${scaleTag}.${ext}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
