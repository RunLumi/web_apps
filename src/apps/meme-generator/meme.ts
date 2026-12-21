export type TemplateId =
  | 'two-panel-choice'
  | 'top-bottom-classic'
  | 'expanding-brain'
  | 'modern-caption-header'
  | 'comparison-split'
  | 'minimal-dark-poster';

export type FontFamilyId = 'impact' | 'sans' | 'serif' | 'mono';
export type TextAlignMode = 'left' | 'center' | 'right';
export type LayoutMode = 'classic-overlay' | 'header-top' | 'header-bottom';
export type CaptionBarTheme = 'light' | 'dark';
export type ExportFormat = 'png' | 'jpeg' | 'webp';
export type ExportScale = 1 | 2;

export type FileValidationError = 'empty' | 'too-large' | 'bad-type';

export type TextLayer = {
  id: string;
  text: string;
  xPct: number;
  yPct: number;
  widthPct: number;
  fontFamily: FontFamilyId;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  uppercase: boolean;
  autoShrink: boolean;
  colorHex: string;
  strokeColorHex: string;
  strokeWidth: number;
  shadow: boolean;
  pillBg: boolean;
  pillColorHex: string;
  pillOpacityPct: number;
  align: TextAlignMode;
  rotationDeg: number;
};

export type LayerSlotPreset = Omit<TextLayer, 'id' | 'text'> & {
  textKey: string;
};

export type TemplateSpec = {
  id: TemplateId;
  width: number;
  height: number;
  defaultLayoutMode: LayoutMode;
  defaultCaptionBarTheme: CaptionBarTheme;
  defaultCaptionBarPct: number;
  slots: LayerSlotPreset[];
};

export type CanvasLayout = {
  canvasWidth: number;
  canvasHeight: number;
  imageX: number;
  imageY: number;
  imageWidth: number;
  imageHeight: number;
  barX: number;
  barY: number;
  barWidth: number;
  barHeight: number;
};

export type ExportDimensions = {
  width: number;
  height: number;
  effectiveScale: number;
  wasCapped: boolean;
};

export type FittedTextMetrics = {
  fontSize: number;
  lines: string[];
  lineHeightPx: number;
  maxLineWidthPx: number;
  totalHeightPx: number;
  didShrink: boolean;
};

export type LayerBounds = {
  id: string;
  centerX: number;
  centerY: number;
  boxWidth: number;
  boxHeight: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
  rotatedWidth: number;
  rotatedHeight: number;
  rotationDeg: number;
};

export type SnapResult = {
  xPx: number;
  yPx: number;
  snappedX: boolean;
  snappedY: boolean;
};

export const TEMPLATE_IDS: readonly TemplateId[] = [
  'two-panel-choice',
  'top-bottom-classic',
  'expanding-brain',
  'modern-caption-header',
  'comparison-split',
  'minimal-dark-poster',
];

export const FONT_FAMILIES: readonly FontFamilyId[] = ['impact', 'sans', 'serif', 'mono'];
export const TEXT_ALIGN_MODES: readonly TextAlignMode[] = ['left', 'center', 'right'];
export const LAYOUT_MODES: readonly LayoutMode[] = [
  'classic-overlay',
  'header-top',
  'header-bottom',
];
export const CAPTION_BAR_THEMES: readonly CaptionBarTheme[] = ['light', 'dark'];
export const EXPORT_FORMATS: readonly ExportFormat[] = ['png', 'jpeg', 'webp'];
export const EXPORT_SCALES: readonly ExportScale[] = [1, 2];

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

export const MAX_LAYERS = 8;
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
export const MAX_TEXT_LENGTH = 280;
export const MIN_FONT_SIZE = 16;
export const MAX_FONT_SIZE = 160;
export const MIN_AUTO_FONT_SIZE = 12;
export const MIN_STROKE_WIDTH = 0;
export const MAX_STROKE_WIDTH = 12;
export const MIN_ROTATION_DEG = -45;
export const MAX_ROTATION_DEG = 45;
export const MIN_BOX_WIDTH_PCT = 15;
export const MAX_BOX_WIDTH_PCT = 96;
export const MIN_CAPTION_BAR_PCT = 10;
export const MAX_CAPTION_BAR_PCT = 40;
export const MIN_PILL_OPACITY_PCT = 20;
export const MAX_PILL_OPACITY_PCT = 100;
export const MIN_QUALITY_PCT = 40;
export const MAX_QUALITY_PCT = 100;
export const DEFAULT_QUALITY_PCT = 90;
export const DEFAULT_FILENAME_BASE = 'meme';
export const DEFAULT_LINE_HEIGHT_RATIO = 1.18;
export const SNAP_THRESHOLD_PX = 14;
export const MAX_EXPORT_DIMENSION = 4096;
export const MAX_LAYER_HEIGHT_FRACTION = 0.42;

export const DEFAULT_TEXT_COLOR = '#FFFFFF';
export const DEFAULT_STROKE_COLOR = '#111111';
export const DEFAULT_PILL_COLOR = '#0F172A';

const FONT_STACK_MAP: Record<FontFamilyId, string> = {
  impact: 'Impact, "Arial Narrow", "Haettenschweiler", "Franklin Gothic Heavy", sans-serif',
  sans: '"Inter", "Segoe UI", "Helvetica Neue", Arial, system-ui, sans-serif',
  serif: 'Georgia, "Times New Roman", "Cambria", "Liberation Serif", serif',
  mono: '"JetBrains Mono", "Cascadia Mono", "SFMono-Regular", Consolas, monospace',
};

export const TEMPLATE_SPECS: Readonly<Record<TemplateId, TemplateSpec>> = {
  'two-panel-choice': {
    id: 'two-panel-choice',
    width: 1000,
    height: 1000,
    defaultLayoutMode: 'classic-overlay',
    defaultCaptionBarTheme: 'light',
    defaultCaptionBarPct: 20,
    slots: [
      {
        textKey: 'sampleChoiceTop',
        xPct: 73,
        yPct: 25,
        widthPct: 46,
        fontFamily: 'sans',
        fontSize: 48,
        bold: true,
        italic: false,
        uppercase: false,
        autoShrink: true,
        colorHex: '#18181B',
        strokeColorHex: '#FFFFFF',
        strokeWidth: 0,
        shadow: false,
        pillBg: false,
        pillColorHex: '#FFFFFF',
        pillOpacityPct: 85,
        align: 'center',
        rotationDeg: 0,
      },
      {
        textKey: 'sampleChoiceBottom',
        xPct: 73,
        yPct: 75,
        widthPct: 46,
        fontFamily: 'sans',
        fontSize: 48,
        bold: true,
        italic: false,
        uppercase: false,
        autoShrink: true,
        colorHex: '#18181B',
        strokeColorHex: '#FFFFFF',
        strokeWidth: 0,
        shadow: false,
        pillBg: false,
        pillColorHex: '#FFFFFF',
        pillOpacityPct: 85,
        align: 'center',
        rotationDeg: 0,
      },
    ],
  },
  'top-bottom-classic': {
    id: 'top-bottom-classic',
    width: 1000,
    height: 750,
    defaultLayoutMode: 'classic-overlay',
    defaultCaptionBarTheme: 'light',
    defaultCaptionBarPct: 22,
    slots: [
      {
        textKey: 'sampleClassicTop',
        xPct: 50,
        yPct: 14,
        widthPct: 90,
        fontFamily: 'impact',
        fontSize: 66,
        bold: true,
        italic: false,
        uppercase: true,
        autoShrink: true,
        colorHex: '#FFFFFF',
        strokeColorHex: '#111111',
        strokeWidth: 6,
        shadow: true,
        pillBg: false,
        pillColorHex: '#0F172A',
        pillOpacityPct: 75,
        align: 'center',
        rotationDeg: 0,
      },
      {
        textKey: 'sampleClassicBottom',
        xPct: 50,
        yPct: 86,
        widthPct: 90,
        fontFamily: 'impact',
        fontSize: 66,
        bold: true,
        italic: false,
        uppercase: true,
        autoShrink: true,
        colorHex: '#FFFFFF',
        strokeColorHex: '#111111',
        strokeWidth: 6,
        shadow: true,
        pillBg: false,
        pillColorHex: '#0F172A',
        pillOpacityPct: 75,
        align: 'center',
        rotationDeg: 0,
      },
    ],
  },
  'expanding-brain': {
    id: 'expanding-brain',
    width: 1000,
    height: 1200,
    defaultLayoutMode: 'classic-overlay',
    defaultCaptionBarTheme: 'light',
    defaultCaptionBarPct: 18,
    slots: [
      {
        textKey: 'sampleBrain1',
        xPct: 27,
        yPct: 12.5,
        widthPct: 46,
        fontFamily: 'sans',
        fontSize: 38,
        bold: true,
        italic: false,
        uppercase: false,
        autoShrink: true,
        colorHex: '#1E293B',
        strokeColorHex: '#FFFFFF',
        strokeWidth: 0,
        shadow: false,
        pillBg: false,
        pillColorHex: '#FFFFFF',
        pillOpacityPct: 85,
        align: 'center',
        rotationDeg: 0,
      },
      {
        textKey: 'sampleBrain2',
        xPct: 27,
        yPct: 37.5,
        widthPct: 46,
        fontFamily: 'sans',
        fontSize: 38,
        bold: true,
        italic: false,
        uppercase: false,
        autoShrink: true,
        colorHex: '#1E293B',
        strokeColorHex: '#FFFFFF',
        strokeWidth: 0,
        shadow: false,
        pillBg: false,
        pillColorHex: '#FFFFFF',
        pillOpacityPct: 85,
        align: 'center',
        rotationDeg: 0,
      },
      {
        textKey: 'sampleBrain3',
        xPct: 27,
        yPct: 62.5,
        widthPct: 46,
        fontFamily: 'sans',
        fontSize: 38,
        bold: true,
        italic: false,
        uppercase: false,
        autoShrink: true,
        colorHex: '#1E293B',
        strokeColorHex: '#FFFFFF',
        strokeWidth: 0,
        shadow: false,
        pillBg: false,
        pillColorHex: '#FFFFFF',
        pillOpacityPct: 85,
        align: 'center',
        rotationDeg: 0,
      },
      {
        textKey: 'sampleBrain4',
        xPct: 27,
        yPct: 87.5,
        widthPct: 46,
        fontFamily: 'sans',
        fontSize: 38,
        bold: true,
        italic: false,
        uppercase: false,
        autoShrink: true,
        colorHex: '#1E293B',
        strokeColorHex: '#FFFFFF',
        strokeWidth: 0,
        shadow: false,
        pillBg: false,
        pillColorHex: '#FFFFFF',
        pillOpacityPct: 85,
        align: 'center',
        rotationDeg: 0,
      },
    ],
  },
  'modern-caption-header': {
    id: 'modern-caption-header',
    width: 1000,
    height: 820,
    defaultLayoutMode: 'header-top',
    defaultCaptionBarTheme: 'light',
    defaultCaptionBarPct: 24,
    slots: [
      {
        textKey: 'sampleHeaderCaption',
        xPct: 50,
        yPct: 10,
        widthPct: 90,
        fontFamily: 'sans',
        fontSize: 44,
        bold: true,
        italic: false,
        uppercase: false,
        autoShrink: true,
        colorHex: '#111827',
        strokeColorHex: '#FFFFFF',
        strokeWidth: 0,
        shadow: false,
        pillBg: false,
        pillColorHex: '#FFFFFF',
        pillOpacityPct: 90,
        align: 'left',
        rotationDeg: 0,
      },
    ],
  },
  'comparison-split': {
    id: 'comparison-split',
    width: 1200,
    height: 675,
    defaultLayoutMode: 'classic-overlay',
    defaultCaptionBarTheme: 'dark',
    defaultCaptionBarPct: 20,
    slots: [
      {
        textKey: 'sampleCompareLeft',
        xPct: 25,
        yPct: 14,
        widthPct: 42,
        fontFamily: 'sans',
        fontSize: 42,
        bold: true,
        italic: false,
        uppercase: true,
        autoShrink: true,
        colorHex: '#F8FAFC',
        strokeColorHex: '#0F172A',
        strokeWidth: 0,
        shadow: false,
        pillBg: true,
        pillColorHex: '#0F172A',
        pillOpacityPct: 78,
        align: 'center',
        rotationDeg: 0,
      },
      {
        textKey: 'sampleCompareRight',
        xPct: 75,
        yPct: 14,
        widthPct: 42,
        fontFamily: 'sans',
        fontSize: 42,
        bold: true,
        italic: false,
        uppercase: true,
        autoShrink: true,
        colorHex: '#0F172A',
        strokeColorHex: '#FFFFFF',
        strokeWidth: 0,
        shadow: false,
        pillBg: true,
        pillColorHex: '#FBBF24',
        pillOpacityPct: 95,
        align: 'center',
        rotationDeg: 0,
      },
    ],
  },
  'minimal-dark-poster': {
    id: 'minimal-dark-poster',
    width: 1000,
    height: 1000,
    defaultLayoutMode: 'classic-overlay',
    defaultCaptionBarTheme: 'dark',
    defaultCaptionBarPct: 20,
    slots: [
      {
        textKey: 'samplePosterTitle',
        xPct: 50,
        yPct: 76,
        widthPct: 82,
        fontFamily: 'serif',
        fontSize: 64,
        bold: true,
        italic: false,
        uppercase: true,
        autoShrink: true,
        colorHex: '#F8FAFC',
        strokeColorHex: '#000000',
        strokeWidth: 0,
        shadow: false,
        pillBg: false,
        pillColorHex: '#000000',
        pillOpacityPct: 75,
        align: 'center',
        rotationDeg: 0,
      },
      {
        textKey: 'samplePosterSubtitle',
        xPct: 50,
        yPct: 86,
        widthPct: 78,
        fontFamily: 'sans',
        fontSize: 28,
        bold: false,
        italic: false,
        uppercase: false,
        autoShrink: true,
        colorHex: '#CBD5E1',
        strokeColorHex: '#000000',
        strokeWidth: 0,
        shadow: false,
        pillBg: false,
        pillColorHex: '#000000',
        pillOpacityPct: 75,
        align: 'center',
        rotationDeg: 0,
      },
    ],
  },
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function getTemplateSpec(id: TemplateId): TemplateSpec {
  return TEMPLATE_SPECS[id];
}

export function buildCanvasFontCss(
  family: FontFamilyId,
  fontSizePx: number,
  bold: boolean,
  italic: boolean,
): string {
  const safeSize = Math.max(1, Math.round(fontSizePx * 10) / 10);
  const weight = bold ? '700' : family === 'impact' ? '700' : '400';
  const style = italic ? 'italic' : 'normal';
  return `${style} ${weight} ${safeSize}px ${FONT_STACK_MAP[family]}`;
}

export function isValidHexColor(raw: string): boolean {
  const trimmed = raw.trim();
  return /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed);
}

export function normalizeHexColor(raw: string, fallback = DEFAULT_TEXT_COLOR): string {
  const trimmed = raw.trim();
  const match = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(trimmed);
  if (!match) return fallback;
  const hex = match[1].toUpperCase();
  if (hex.length === 3) {
    return `#${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`;
  }
  return `#${hex}`;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const normalized = normalizeHexColor(hex, '#000000').slice(1);
  return {
    r: Number.parseInt(normalized.slice(0, 2), 16),
    g: Number.parseInt(normalized.slice(2, 4), 16),
    b: Number.parseInt(normalized.slice(4, 6), 16),
  };
}

export function hexToRgba(hex: string, opacityPct: number): string {
  const { r, g, b } = hexToRgb(hex);
  const alpha = Math.round(clamp(opacityPct, 0, 100)) / 100;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function srgbToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function computeCanvasLayout(
  imageWidth: number,
  imageHeight: number,
  layoutMode: LayoutMode,
  captionBarPct: number,
): CanvasLayout {
  const safeW = Math.max(1, Math.round(imageWidth));
  const safeH = Math.max(1, Math.round(imageHeight));
  const safePct = clamp(captionBarPct, MIN_CAPTION_BAR_PCT, MAX_CAPTION_BAR_PCT);

  if (layoutMode === 'classic-overlay') {
    return {
      canvasWidth: safeW,
      canvasHeight: safeH,
      imageX: 0,
      imageY: 0,
      imageWidth: safeW,
      imageHeight: safeH,
      barX: 0,
      barY: 0,
      barWidth: 0,
      barHeight: 0,
    };
  }

  const barHeight = Math.max(40, Math.round(safeH * (safePct / 100)));
  const canvasHeight = safeH + barHeight;

  if (layoutMode === 'header-top') {
    return {
      canvasWidth: safeW,
      canvasHeight,
      imageX: 0,
      imageY: barHeight,
      imageWidth: safeW,
      imageHeight: safeH,
      barX: 0,
      barY: 0,
      barWidth: safeW,
      barHeight,
    };
  }

  return {
    canvasWidth: safeW,
    canvasHeight,
    imageX: 0,
    imageY: 0,
    imageWidth: safeW,
    imageHeight: safeH,
    barX: 0,
    barY: safeH,
    barWidth: safeW,
    barHeight,
  };
}

export function computeExportDimensions(
  canvasWidth: number,
  canvasHeight: number,
  requestedScale: ExportScale,
  maxDimension = MAX_EXPORT_DIMENSION,
): ExportDimensions {
  const safeW = Math.max(1, Math.round(canvasWidth));
  const safeH = Math.max(1, Math.round(canvasHeight));
  const safeMax = Math.max(64, Math.round(maxDimension));
  const targetW = safeW * requestedScale;
  const targetH = safeH * requestedScale;
  const largest = Math.max(targetW, targetH);

  if (largest <= safeMax) {
    return {
      width: targetW,
      height: targetH,
      effectiveScale: requestedScale,
      wasCapped: false,
    };
  }

  const capFactor = safeMax / largest;
  const effectiveScale = Math.round(requestedScale * capFactor * 1000) / 1000;
  return {
    width: Math.max(1, Math.round(targetW * capFactor)),
    height: Math.max(1, Math.round(targetH * capFactor)),
    effectiveScale,
    wasCapped: true,
  };
}

export function getExportMime(format: ExportFormat): string {
  if (format === 'jpeg') return 'image/jpeg';
  if (format === 'webp') return 'image/webp';
  return 'image/png';
}

export function getExportExtension(format: ExportFormat): string {
  return format === 'jpeg' ? 'jpg' : format;
}

export function sanitizeFilename(rawName: string, format: ExportFormat): string {
  const stripped = rawName
    .replace(/\.(png|jpe?g|webp|gif|svg)$/i, '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9._\-\p{L}\p{N}]/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^[.\-]+|[.\-]+$/g, '')
    .slice(0, 64);
  const base = stripped.length > 0 ? stripped : DEFAULT_FILENAME_BASE;
  return `${base}.${getExportExtension(format)}`;
}

export function validateImageFileMeta(file: {
  name: string;
  type: string;
  size: number;
}): FileValidationError | null {
  if (file.size <= 0) return 'empty';
  if (file.size > MAX_UPLOAD_BYTES) return 'too-large';
  const normalizedType = file.type.toLowerCase();
  const lowerName = file.name.toLowerCase();
  const hasMime = ACCEPTED_IMAGE_MIMES.includes(normalizedType);
  const hasExt = ACCEPTED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!hasMime && !hasExt) return 'bad-type';
  return null;
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function splitLongWord(
  word: string,
  maxWidthPx: number,
  measureWidth: (s: string) => number,
): string[] {
  if (word.length <= 1 || measureWidth(word) <= maxWidthPx) return [word];
  const chunks: string[] = [];
  let current = '';
  for (const ch of Array.from(word)) {
    const candidate = current + ch;
    if (current.length > 0 && measureWidth(candidate) > maxWidthPx) {
      chunks.push(current);
      current = ch;
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export function wrapTextLines(
  rawText: string,
  maxWidthPx: number,
  measureWidth: (s: string) => number,
  uppercase = false,
): string[] {
  const safeMaxWidth = Math.max(10, maxWidthPx);
  const text = uppercase ? rawText.toUpperCase() : rawText;
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const trimmed = paragraph.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }

    const words = trimmed.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (measureWidth(candidate) <= safeMaxWidth) {
        currentLine = candidate;
        continue;
      }

      if (currentLine) {
        lines.push(currentLine);
        currentLine = '';
      }

      if (measureWidth(word) <= safeMaxWidth) {
        currentLine = word;
      } else {
        const broken = splitLongWord(word, safeMaxWidth, measureWidth);
        for (let i = 0; i < broken.length - 1; i++) {
          lines.push(broken[i]);
        }
        currentLine = broken[broken.length - 1] ?? '';
      }
    }

    if (currentLine) lines.push(currentLine);
  }

  return lines.length > 0 ? lines : [''];
}

export function fitTextToBox(params: {
  text: string;
  maxWidthPx: number;
  maxHeightPx: number;
  baseFontSize: number;
  minFontSize?: number;
  lineHeightRatio?: number;
  uppercase?: boolean;
  autoShrink: boolean;
  measureAtSize: (sizePx: number, line: string) => number;
}): FittedTextMetrics {
  const {
    text,
    maxWidthPx,
    maxHeightPx,
    baseFontSize,
    minFontSize = MIN_AUTO_FONT_SIZE,
    lineHeightRatio = DEFAULT_LINE_HEIGHT_RATIO,
    uppercase = false,
    autoShrink,
    measureAtSize,
  } = params;

  const safeWidth = Math.max(24, maxWidthPx);
  const safeHeight = Math.max(24, maxHeightPx);
  const startSize = Math.max(minFontSize, Math.round(baseFontSize));
  const floorSize = Math.max(8, Math.round(Math.min(minFontSize, startSize)));

  const evaluate = (sizePx: number): FittedTextMetrics => {
    const lines = wrapTextLines(text, safeWidth, (s) => measureAtSize(sizePx, s), uppercase);
    let maxLineWidthPx = 0;
    for (const line of lines) {
      const w = measureAtSize(sizePx, line);
      if (w > maxLineWidthPx) maxLineWidthPx = w;
    }
    const lineHeightPx = sizePx * lineHeightRatio;
    const totalHeightPx = lines.length * lineHeightPx;
    return {
      fontSize: sizePx,
      lines,
      lineHeightPx,
      maxLineWidthPx,
      totalHeightPx,
      didShrink: sizePx < startSize,
    };
  };

  if (!autoShrink) {
    return evaluate(startSize);
  }

  let current = evaluate(startSize);
  if (current.maxLineWidthPx <= safeWidth && current.totalHeightPx <= safeHeight) {
    return current;
  }

  // Step down cleanly by 2px (then 1px near floor) for crisp readable sizing.
  let size = startSize;
  while (size > floorSize) {
    size = size - floorSize > 8 ? size - 2 : size - 1;
    current = evaluate(Math.max(floorSize, size));
    if (current.maxLineWidthPx <= safeWidth && current.totalHeightPx <= safeHeight) {
      return current;
    }
  }

  return current;
}

export function computeLayerBoxBounds(
  layer: Pick<TextLayer, 'id' | 'xPct' | 'yPct' | 'widthPct' | 'rotationDeg' | 'pillBg'>,
  canvasWidth: number,
  canvasHeight: number,
  metrics: Pick<FittedTextMetrics, 'maxLineWidthPx' | 'totalHeightPx' | 'fontSize'>,
): LayerBounds {
  const centerX = (clamp(layer.xPct, 0, 100) / 100) * canvasWidth;
  const centerY = (clamp(layer.yPct, 0, 100) / 100) * canvasHeight;
  const maxBoxWidth = (clamp(layer.widthPct, MIN_BOX_WIDTH_PCT, MAX_BOX_WIDTH_PCT) / 100) * canvasWidth;
  const padX = layer.pillBg ? Math.round(metrics.fontSize * 0.45) : 14;
  const padY = layer.pillBg ? Math.round(metrics.fontSize * 0.28) : 10;

  const boxWidth = Math.max(48, Math.min(maxBoxWidth + padX * 2, Math.max(metrics.maxLineWidthPx + padX * 2, 72)));
  const boxHeight = Math.max(32, metrics.totalHeightPx + padY * 2);

  const rad = (clamp(layer.rotationDeg, MIN_ROTATION_DEG, MAX_ROTATION_DEG) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const rotatedWidth = boxWidth * cos + boxHeight * sin;
  const rotatedHeight = boxWidth * sin + boxHeight * cos;

  return {
    id: layer.id,
    centerX,
    centerY,
    boxWidth,
    boxHeight,
    left: centerX - boxWidth / 2,
    top: centerY - boxHeight / 2,
    right: centerX + boxWidth / 2,
    bottom: centerY + boxHeight / 2,
    rotatedWidth,
    rotatedHeight,
    rotationDeg: layer.rotationDeg,
  };
}

export function hitTestLayer(
  pointX: number,
  pointY: number,
  layers: readonly LayerBounds[],
): LayerBounds | null {
  // Check topmost layer first (last drawn).
  for (let i = layers.length - 1; i >= 0; i--) {
    const bounds = layers[i];
    const dx = pointX - bounds.centerX;
    const dy = pointY - bounds.centerY;
    const rad = (-bounds.rotationDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const localX = dx * cos - dy * sin;
    const localY = dx * sin + dy * cos;
    const halfW = bounds.boxWidth / 2;
    const halfH = bounds.boxHeight / 2;
    if (localX >= -halfW && localX <= halfW && localY >= -halfH && localY <= halfH) {
      return bounds;
    }
  }
  return null;
}

export function applyCenterSnap(
  xPx: number,
  yPx: number,
  canvasWidth: number,
  canvasHeight: number,
  thresholdPx = SNAP_THRESHOLD_PX,
): SnapResult {
  const centerX = canvasWidth / 2;
  const centerY = canvasHeight / 2;
  const safeThreshold = Math.max(0, thresholdPx);
  const snappedX = Math.abs(xPx - centerX) <= safeThreshold;
  const snappedY = Math.abs(yPx - centerY) <= safeThreshold;
  return {
    xPx: snappedX ? centerX : xPx,
    yPx: snappedY ? centerY : yPx,
    snappedX,
    snappedY,
  };
}

export function computeLayerDragUpdate(
  startCenterX: number,
  startCenterY: number,
  dx: number,
  dy: number,
  canvasWidth: number,
  canvasHeight: number,
  thresholdPx = SNAP_THRESHOLD_PX,
): { xPct: number; yPct: number; snappedX: boolean; snappedY: boolean } {
  const minX = canvasWidth * 0.02;
  const maxX = canvasWidth * 0.98;
  const minY = canvasHeight * 0.02;
  const maxY = canvasHeight * 0.98;
  const rawX = clamp(startCenterX + dx, minX, maxX);
  const rawY = clamp(startCenterY + dy, minY, maxY);
  const snapped = applyCenterSnap(rawX, rawY, canvasWidth, canvasHeight, thresholdPx);
  return {
    xPct: Math.round((snapped.xPx / canvasWidth) * 1000) / 10,
    yPct: Math.round((snapped.yPx / canvasHeight) * 1000) / 10,
    snappedX: snapped.snappedX,
    snappedY: snapped.snappedY,
  };
}

export function createBlankLayer(id: string, defaultText: string, index: number): TextLayer {
  const offsetY = clamp(50 + ((index % 3) - 1) * 12, 16, 84);
  return {
    id,
    text: defaultText.slice(0, MAX_TEXT_LENGTH),
    xPct: 50,
    yPct: offsetY,
    widthPct: 80,
    fontFamily: 'impact',
    fontSize: 56,
    bold: true,
    italic: false,
    uppercase: true,
    autoShrink: true,
    colorHex: DEFAULT_TEXT_COLOR,
    strokeColorHex: DEFAULT_STROKE_COLOR,
    strokeWidth: 5,
    shadow: true,
    pillBg: false,
    pillColorHex: DEFAULT_PILL_COLOR,
    pillOpacityPct: 80,
    align: 'center',
    rotationDeg: 0,
  };
}

export function buildTemplateLayers(
  templateId: TemplateId,
  resolveText: (textKey: string) => string,
  layoutMode: LayoutMode,
  captionBarPct: number,
): TextLayer[] {
  const spec = getTemplateSpec(templateId);
  const layout = computeCanvasLayout(spec.width, spec.height, layoutMode, captionBarPct);

  return spec.slots.map((slot, idx) => {
    let yPct = slot.yPct;
    if (templateId === 'modern-caption-header' && layoutMode === 'header-top') {
      yPct = Math.round(((layout.barHeight / 2) / layout.canvasHeight) * 1000) / 10;
    } else if (templateId === 'modern-caption-header' && layoutMode === 'header-bottom') {
      yPct = Math.round((((layout.barY + layout.barHeight / 2) / layout.canvasHeight)) * 1000) / 10;
    } else if (layoutMode === 'header-top') {
      const absY = layout.imageY + (slot.yPct / 100) * layout.imageHeight;
      yPct = Math.round((absY / layout.canvasHeight) * 1000) / 10;
    } else if (layoutMode === 'header-bottom') {
      const absY = (slot.yPct / 100) * layout.imageHeight;
      yPct = Math.round((absY / layout.canvasHeight) * 1000) / 10;
    }

    const { textKey, ...rest } = slot;
    return {
      ...rest,
      id: `layer-${templateId}-${idx + 1}`,
      text: resolveText(textKey),
      yPct,
    };
  });
}

export function countActiveWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
