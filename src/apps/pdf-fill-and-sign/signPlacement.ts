export const A4_WIDTH_PT = 595.28;
export const A4_HEIGHT_PT = 841.89;
export const LETTER_WIDTH_PT = 612;
export const LETTER_HEIGHT_PT = 792;

export const DEFAULT_DEMO_FILENAME = 'lumi-service-agreement.pdf';
export const DEFAULT_SIGNED_SUFFIX = '-signed';

export const MAX_PDF_BYTES_WARN = 20 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_STAMP_ITEMS = 60;

export const MIN_STAMP_SCALE = 0.35;
export const MAX_STAMP_SCALE = 2.6;
export const MIN_STROKE_WIDTH = 1.5;
export const MAX_STROKE_WIDTH = 8;

export const INK_COLORS = ['#0f172a', '#1d4ed8', '#15803d'] as const;
export type InkColor = (typeof INK_COLORS)[number];

export type SignatureMode = 'draw' | 'type' | 'upload';
export type SignatureSlot = 'signature' | 'initials';
export type SignatureFontStyle = 'script' | 'calligraphy' | 'serifItalic' | 'editorial';
export type StampKind = 'signature' | 'initials' | 'text' | 'date' | 'check';

export type FontStyleSpec = {
  id: SignatureFontStyle;
  fontFamily: string;
  fontStyle: 'italic' | 'normal';
  fontWeight: number;
  sizeFactor: number;
};

export const SIGNATURE_FONT_STYLES: readonly FontStyleSpec[] = [
  {
    id: 'script',
    fontFamily: '"Brush Script MT", "Segoe Script", "Apple Chancery", "Snell Roundhand", cursive',
    fontStyle: 'italic',
    fontWeight: 400,
    sizeFactor: 1.05,
  },
  {
    id: 'calligraphy',
    fontFamily: '"Lucida Handwriting", "Zapfino", "URW Chancery L", "Segoe Print", cursive',
    fontStyle: 'normal',
    fontWeight: 400,
    sizeFactor: 0.9,
  },
  {
    id: 'serifItalic',
    fontFamily: 'Georgia, "Palatino Linotype", "Book Antiqua", Palatino, serif',
    fontStyle: 'italic',
    fontWeight: 500,
    sizeFactor: 0.94,
  },
  {
    id: 'editorial',
    fontFamily: '"Times New Roman", "Liberation Serif", Times, Georgia, serif',
    fontStyle: 'italic',
    fontWeight: 700,
    sizeFactor: 0.96,
  },
];

export type PageSize = {
  widthPt: number;
  heightPt: number;
};

export type NormalizedPoint = {
  xPct: number;
  yPct: number;
};

export type PdfBoxRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type StampItem = {
  id: string;
  kind: StampKind;
  pageIndex: number;
  /** Horizontal center normalized to [0..1] from left edge */
  xPct: number;
  /** Vertical center normalized to [0..1] from top edge */
  yPct: number;
  /** Base width relative to page width before scale multiplier */
  widthPct: number;
  /** Width / Height ratio of the stamp box */
  aspectRatio: number;
  /** Scale multiplier between MIN_STAMP_SCALE and MAX_STAMP_SCALE */
  scale: number;
  /** Optional text content for text or date stamps */
  text?: string;
  /** Hex ink color */
  color: string;
  /** Base font size in PDF points for text/date stamps */
  fontSizePt?: number;
};

export type DemoFieldGuide = {
  id: string;
  kind: StampKind;
  /** Center X normalized [0..1] from left edge */
  xPct: number;
  /** Center Y normalized [0..1] from top edge */
  yPct: number;
  /** Width normalized [0..1] */
  widthPct: number;
  /** Height normalized [0..1] */
  heightPct: number;
  /** Short PDF box caption */
  key: 'check' | 'name' | 'date' | 'signature' | 'initials';
};

/**
 * Exact normalized geometry (center origin, top-left reference) matching the
 * boxes drawn by generateDemoAgreementPdf() on A4 (595.28 x 841.89 pt).
 */
export const DEMO_AGREEMENT_GUIDES: readonly DemoFieldGuide[] = [
  {
    id: 'demo-guide-check',
    kind: 'check',
    xPct: 71 / A4_WIDTH_PT,
    yPct: 1 - 318 / A4_HEIGHT_PT,
    widthPct: 18 / A4_WIDTH_PT,
    heightPct: 18 / A4_HEIGHT_PT,
    key: 'check',
  },
  {
    id: 'demo-guide-name',
    kind: 'text',
    xPct: (62 + 286 / 2) / A4_WIDTH_PT,
    yPct: 1 - (232 + 34 / 2) / A4_HEIGHT_PT,
    widthPct: 286 / A4_WIDTH_PT,
    heightPct: 34 / A4_HEIGHT_PT,
    key: 'name',
  },
  {
    id: 'demo-guide-date',
    kind: 'date',
    xPct: (372 + 161 / 2) / A4_WIDTH_PT,
    yPct: 1 - (232 + 34 / 2) / A4_HEIGHT_PT,
    widthPct: 161 / A4_WIDTH_PT,
    heightPct: 34 / A4_HEIGHT_PT,
    key: 'date',
  },
  {
    id: 'demo-guide-signature',
    kind: 'signature',
    xPct: (62 + 286 / 2) / A4_WIDTH_PT,
    yPct: 1 - (130 + 68 / 2) / A4_HEIGHT_PT,
    widthPct: 286 / A4_WIDTH_PT,
    heightPct: 68 / A4_HEIGHT_PT,
    key: 'signature',
  },
  {
    id: 'demo-guide-initials',
    kind: 'initials',
    xPct: (372 + 161 / 2) / A4_WIDTH_PT,
    yPct: 1 - (130 + 68 / 2) / A4_HEIGHT_PT,
    widthPct: 161 / A4_WIDTH_PT,
    heightPct: 68 / A4_HEIGHT_PT,
    key: 'initials',
  },
];

export const DEFAULT_STAMP_DIMENSIONS: Record<
  StampKind,
  { widthPct: number; aspectRatio: number; fontSizePt?: number }
> = {
  signature: { widthPct: 0.34, aspectRatio: 3.2 },
  initials: { widthPct: 0.16, aspectRatio: 2.0 },
  text: { widthPct: 0.34, aspectRatio: 7.5, fontSizePt: 13 },
  date: { widthPct: 0.2, aspectRatio: 4.8, fontSizePt: 12 },
  check: { widthPct: 0.036, aspectRatio: 1.0 },
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function roundTo(value: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export function clampNormalizedPoint(xPct: number, yPct: number): NormalizedPoint {
  return {
    xPct: clamp(xPct, 0, 1),
    yPct: clamp(yPct, 0, 1),
  };
}

export function fitImageAspectRatio(naturalWidth: number, naturalHeight: number): number {
  if (!Number.isFinite(naturalWidth) || !Number.isFinite(naturalHeight)) return 3.2;
  if (naturalWidth <= 0 || naturalHeight <= 0) return 3.2;
  return clamp(naturalWidth / naturalHeight, 0.35, 8);
}

export function clampStrokeWidth(width: number): number {
  return roundTo(clamp(width, MIN_STROKE_WIDTH, MAX_STROKE_WIDTH), 1);
}

export function clampStampScale(scale: number): number {
  return roundTo(clamp(scale, MIN_STAMP_SCALE, MAX_STAMP_SCALE), 2);
}

/**
 * Converts a top-left normalized center stamp placement into a bottom-left PDF point rectangle.
 * Clamps strictly inside the target page bounds so stamps never clip outside the visible page.
 */
export function normalizedToPdfRect(
  item: Pick<StampItem, 'xPct' | 'yPct' | 'widthPct' | 'aspectRatio' | 'scale'>,
  pageSize: PageSize,
): PdfBoxRect {
  const safeW = Number.isFinite(pageSize.widthPt) && pageSize.widthPt > 0 ? pageSize.widthPt : A4_WIDTH_PT;
  const safeH = Number.isFinite(pageSize.heightPt) && pageSize.heightPt > 0 ? pageSize.heightPt : A4_HEIGHT_PT;
  const safeAspect = clamp(item.aspectRatio, 0.25, 16);
  const safeScale = clamp(item.scale, MIN_STAMP_SCALE, MAX_STAMP_SCALE);
  const safeWidthPct = clamp(item.widthPct, 0.015, 0.98);

  const width = clamp(safeW * safeWidthPct * safeScale, 10, safeW);
  const height = clamp(width / safeAspect, 8, safeH);

  const norm = clampNormalizedPoint(item.xPct, item.yPct);
  const centerXPt = norm.xPct * safeW;
  const centerYPt = (1 - norm.yPct) * safeH;

  const x = clamp(centerXPt - width / 2, 0, Math.max(0, safeW - width));
  const y = clamp(centerYPt - height / 2, 0, Math.max(0, safeH - height));

  return {
    x: roundTo(x, 2),
    y: roundTo(y, 2),
    width: roundTo(width, 2),
    height: roundTo(height, 2),
  };
}

/**
 * Converts a bottom-left PDF point coordinate into a top-left normalized [0..1] point.
 */
export function pdfPointToNormalized(pdfX: number, pdfY: number, pageSize: PageSize): NormalizedPoint {
  const safeW = Number.isFinite(pageSize.widthPt) && pageSize.widthPt > 0 ? pageSize.widthPt : A4_WIDTH_PT;
  const safeH = Number.isFinite(pageSize.heightPt) && pageSize.heightPt > 0 ? pageSize.heightPt : A4_HEIGHT_PT;
  return clampNormalizedPoint(pdfX / safeW, 1 - pdfY / safeH);
}

export function computeFontSizePt(item: Pick<StampItem, 'fontSizePt' | 'scale'>): number {
  const base = Number.isFinite(item.fontSizePt) && (item.fontSizePt ?? 0) > 0 ? (item.fontSizePt as number) : 12;
  const safeScale = clamp(item.scale, MIN_STAMP_SCALE, MAX_STAMP_SCALE);
  return roundTo(clamp(base * safeScale, 6, 48), 1);
}

export function findDemoGuideForKind(kind: StampKind): DemoFieldGuide | undefined {
  return DEMO_AGREEMENT_GUIDES.find((guide) => guide.kind === kind);
}

export function createStampItem(
  kind: StampKind,
  pageIndex: number,
  id: string,
  options?: Partial<Pick<StampItem, 'xPct' | 'yPct' | 'widthPct' | 'aspectRatio' | 'scale' | 'text' | 'color' | 'fontSizePt'>>,
): StampItem {
  const defaults = DEFAULT_STAMP_DIMENSIONS[kind];
  const norm = clampNormalizedPoint(options?.xPct ?? 0.5, options?.yPct ?? 0.5);
  return {
    id,
    kind,
    pageIndex: Math.max(0, Math.floor(pageIndex)),
    xPct: roundTo(norm.xPct, 4),
    yPct: roundTo(norm.yPct, 4),
    widthPct: clamp(options?.widthPct ?? defaults.widthPct, 0.015, 0.9),
    aspectRatio: clamp(options?.aspectRatio ?? defaults.aspectRatio, 0.25, 16),
    scale: clampStampScale(options?.scale ?? 1),
    text: options?.text,
    color: options?.color && /^#[0-9a-fA-F]{6}$/.test(options.color) ? options.color : INK_COLORS[0],
    fontSizePt: options?.fontSizePt ?? defaults.fontSizePt,
  };
}

export function addStampItem(list: readonly StampItem[], item: StampItem): StampItem[] {
  if (list.length >= MAX_STAMP_ITEMS) return [...list];
  return [...list, item];
}

export function updateStampItem(
  list: readonly StampItem[],
  id: string,
  patch: Partial<Omit<StampItem, 'id'>>,
): StampItem[] {
  return list.map((item) => {
    if (item.id !== id) return item;
    const norm = clampNormalizedPoint(patch.xPct ?? item.xPct, patch.yPct ?? item.yPct);
    const nextColor =
      patch.color && /^#[0-9a-fA-F]{6}$/.test(patch.color) ? patch.color : item.color;
    return {
      ...item,
      ...patch,
      pageIndex: patch.pageIndex !== undefined ? Math.max(0, Math.floor(patch.pageIndex)) : item.pageIndex,
      xPct: roundTo(norm.xPct, 4),
      yPct: roundTo(norm.yPct, 4),
      widthPct: clamp(patch.widthPct ?? item.widthPct, 0.015, 0.9),
      aspectRatio: clamp(patch.aspectRatio ?? item.aspectRatio, 0.25, 16),
      scale: clampStampScale(patch.scale ?? item.scale),
      color: nextColor,
    };
  });
}

export function nudgeStampItem(
  list: readonly StampItem[],
  id: string,
  dxPct: number,
  dyPct: number,
): StampItem[] {
  const existing = list.find((item) => item.id === id);
  if (!existing) return [...list];
  return updateStampItem(list, id, {
    xPct: existing.xPct + dxPct,
    yPct: existing.yPct + dyPct,
  });
}

export function removeStampItem(list: readonly StampItem[], id: string): StampItem[] {
  return list.filter((item) => item.id !== id);
}

export function filterStampsByPage(list: readonly StampItem[], pageIndex: number): StampItem[] {
  return list.filter((item) => item.pageIndex === pageIndex);
}

export function countStampsByKind(list: readonly StampItem[]): Record<StampKind, number> {
  const counts: Record<StampKind, number> = {
    signature: 0,
    initials: 0,
    text: 0,
    date: 0,
    check: 0,
  };
  for (const item of list) {
    counts[item.kind] += 1;
  }
  return counts;
}

export function sanitizeOutputFilename(input: string, fallback = 'document-signed.pdf'): string {
  const cleaned = input
    .trim()
    .replace(/\.pdf$/i, '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);

  if (!cleaned) {
    return fallback.toLowerCase().endsWith('.pdf') ? fallback : `${fallback}.pdf`;
  }
  return `${cleaned}.pdf`;
}

export function buildSignedOutputFilename(sourceName: string): string {
  const base = sourceName.trim().replace(/\.pdf$/i, '');
  if (!base) return 'document-signed.pdf';
  const withSuffix = base.toLowerCase().endsWith(DEFAULT_SIGNED_SUFFIX)
    ? base
    : `${base}${DEFAULT_SIGNED_SUFFIX}`;
  return sanitizeOutputFilename(withSuffix, 'document-signed.pdf');
}

export function detectNonWinAnsiChars(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code === 0x09 || code === 0x0a || code === 0x0d) continue;
    if (code >= 0x20 && code <= 0x7e) continue;
    if (code >= 0xa0 && code <= 0xff) continue;
    return true;
  }
  return false;
}

export function hexToRgb01(hex: string): { r: number; g: number; b: number } {
  const match = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!match) return { r: 0.06, g: 0.09, b: 0.16 };
  const raw = match[1];
  const r = parseInt(raw.slice(0, 2), 16) / 255;
  const g = parseInt(raw.slice(2, 4), 16) / 255;
  const b = parseInt(raw.slice(4, 6), 16) / 255;
  return { r: roundTo(r, 4), g: roundTo(g, 4), b: roundTo(b, 4) };
}

export function formatIsoDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatCoordPair(xPct: number, yPct: number): string {
  const norm = clampNormalizedPoint(xPct, yPct);
  return `${Math.round(norm.xPct * 100)}%, ${Math.round(norm.yPct * 100)}%`;
}

export function computeInitialsFromName(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const first = parts[0].charAt(0);
  const last = parts[parts.length - 1].charAt(0);
  return `${first}${last}`.toUpperCase();
}
